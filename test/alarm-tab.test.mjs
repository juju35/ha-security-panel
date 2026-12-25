// The Alarm tab: what it writes to Alarmo, what it says before deleting, who has it, and the codes that stay out of the page.
import assert from "node:assert/strict";
import { test } from "node:test";
import { alarmo, inventory, NOW, states } from "../scripts/mock-states.mjs";
import { lib } from "./load.mjs";

Date.now = () => NOW;
const HOSTILE = '"><img src=x onerror=alert(1)>';
const areas = alarmo["alarmo/areas"];
const automations = alarmo["alarmo/automations"];
const services = { notify: { phone: {} } };

/** The Alarm tab of a home, and what it writes. */
const tab = async ({ answers = {}, admin = true, components = ["alarmo"], refuse = false, st = states } = {}) => {
  const posts = [];
  const asked = [];
  const calls = [];
  const el = new lib.SecurityPanel();
  el.hass = {
    states: st,
    services,
    language: "en",
    locale: { language: "en" },
    user: { is_admin: admin },
    config: { components },
    callWS: async ({ type }) => {
      asked.push(type);
      return type === "security_panel/inventory" ? inventory : structuredClone({ ...alarmo, ...answers }[type] || {});
    },
    callApi: async (_method, path, body) => {
      posts.push([path.replace("alarmo/", ""), body]);
      return refuse ? { success: false, error: "refused" } : { success: true };
    },
    callService: async (...args) => calls.push(args),
  };
  const settle = () => new Promise((r) => setTimeout(r, 5));
  await settle();
  el._tab = "alarm";
  const click = (act, arg, more) => {
    el._onClick({ composedPath: () => [{ dataset: { act, arg, ...more } }] });
    return settle();
  };
  const type = (arg, field, value) => el._onSensorField({ dataset: { arg, field }, value }, "input");
  const said = () => (el.events || []).filter((e) => e.type === "hass-notification").map((e) => e.detail.message);
  return { el, posts, asked, calls, click, type, said, body: () => el._bodyHtml(el._model()), dialog: () => el._dialogHtml(), tabs: () => el._tabs(el._model()) };
};

test("only an administrator of a home with Alarmo has the tab, and Alarmo is asked nothing for the others", async () => {
  assert.ok((await tab()).tabs().includes("alarm"));
  for (const who of [{ admin: false }, { components: [] }]) {
    const t = await tab(who);
    assert.ok(!t.tabs().includes("alarm"));
    assert.deepEqual(t.asked.filter((a) => a.startsWith("alarmo/")), []);
  }
});

test("modes: every mode of the area goes with the one changed, a delay left empty in Alarmo stays empty", () => {
  const area = { ...areas.house, modes: { ...areas.house.modes, armed_night: { enabled: true, exit_time: null, entry_time: 30, trigger_time: null } } };
  const { area_id, modes } = lib.secModesSave(area, "armed_away", { exit_time: "45", entry_time: "" });
  assert.equal(area_id, "house");
  assert.deepEqual(Object.keys(modes), Object.keys(area.modes));
  assert.deepEqual(modes.armed_away, { enabled: true, exit_time: 45, entry_time: 0, trigger_time: 180 });
  assert.deepEqual(modes.armed_night, { enabled: true, exit_time: null, entry_time: 30, trigger_time: null });
  assert.equal(lib.secModesSave({ area_id: "x" }, "armed_home", { enabled: true }).modes.armed_home.enabled, true);
  assert.equal(lib.secModesSave(area, "armed_away", { exit_time: "-5" }).modes.armed_away.exit_time, 0);
});

test("modes: the switch applies at once and leaves a form under way, the delays wait for Save", async () => {
  const { click, posts, type, el } = await tab();
  await click("t-open", "m:house/armed_away");
  type("m:house/armed_away", "exit_time", "90");
  assert.equal(posts.length, 0);
  await click("t-on", "m:house/armed_vacation");
  assert.equal(posts[0][1].modes.armed_vacation.enabled, true);
  assert.equal(posts[0][1].modes.armed_away.exit_time, 60, "the form not saved stays out of it");
  assert.equal(el._drafts["m:house/armed_away"].exit_time, "90");
  await click("t-save", "m:house/armed_away");
  assert.equal(posts[1][1].modes.armed_away.exit_time, 90);
  assert.equal(el._sOpen.size, 0);
});

test("areas: a new one, a new name, and what goes with one deleted is said before", async () => {
  const { click, posts, type, dialog } = await tab();
  await click("t-new-area");
  assert.match(dialog(), /data-act="confirm" disabled/);
  type("a:new", "name", " Attic ");
  await click("confirm");
  assert.deepEqual(posts, [["area", { name: "Attic" }]]);
  assert.equal(dialog(), "");
  type("a:garage", "name", "Shed");
  await click("t-save", "a:garage");
  assert.deepEqual(posts[1], ["area", { area_id: "garage", name: "Shed" }]);
  await click("t-remove", "a:garage");
  assert.equal(posts.length, 2, "nothing before the answer");
  assert.match(dialog(), /sensors in the alarm \(2\)/);
  assert.match(dialog(), /master alarm goes too/);
  await click("confirm");
  assert.deepEqual(posts[2], ["area", { area_id: "garage", remove: true }]);
});

test("areas: the last one cannot be deleted", async () => {
  const { click, body } = await tab({ answers: { "alarmo/areas": { house: areas.house } } });
  await click("t-open", "a:house");
  assert.doesNotMatch(body(), /data-act="t-remove"/);
});

test("behaviour: the master alarm asks first when something set for every area would be lost", async () => {
  const some = await tab();
  await some.click("t-master");
  assert.equal(some.posts.length, 0);
  assert.match(some.dialog(), /Turn off the master alarm/);
  await some.click("confirm");
  assert.deepEqual(some.posts, [["config", { master: { enabled: false, name: "Home" } }]]);
  const none = await tab({ answers: { "alarmo/automations": { 3: automations[3] } } });
  await none.click("t-master");
  assert.equal(none.posts.length, 1);
  await none.click("t-config", "disarm_after_trigger");
  assert.deepEqual(none.posts[1], ["config", { disarm_after_trigger: true }]);
});

test("MQTT: the payloads set in Alarmo go back with the topics, an empty topic is Alarmo's own", () => {
  const stored = { enabled: true, state_topic: "home/alarm", command_topic: "", event_topic: "alarmo/event", require_code: true, state_payload: { disarmed: "OFF" }, command_payload: {} };
  assert.deepEqual(lib.secMqttSave(stored, { state_topic: " ", require_code: false }), {
    mqtt: { enabled: true, state_topic: "alarmo/state", command_topic: "alarmo/command", event_topic: "alarmo/event", require_code: false, state_payload: { disarmed: "OFF" } },
  });
});

test("codes: the hashes Alarmo sends are not kept, and a code typed is neither in the page nor kept after", async () => {
  const { el, click, type, body, posts } = await tab();
  assert.ok(Object.values(el._alarm.data.users).every((u) => !("code" in u)));
  await click("t-view", "codes");
  await click("t-open", "u:1");
  assert.doesNotMatch(body(), /data-field="old_code"/);
  type("u:1", "code", "4321");
  assert.match(body(), /data-field="old_code"/, "Alarmo wants the current one");
  assert.doesNotMatch(body(), /4321|aGFzaGVk/);
  type("u:1", "old_code", "1234");
  await click("t-save", "u:1");
  assert.deepEqual(posts[0][1], { user_id: "1", name: "Alex", can_arm: true, can_disarm: true, is_override_code: false, area_limit: [], code: "4321", old_code: "1234" });
  for (const leave of [() => click("t-open", "u:1"), () => click("t-view", "modes"), () => click("tab", "sensors"), () => el.disconnectedCallback()]) {
    type("u:1", "code", "9999");
    await leave();
    assert.doesNotMatch(JSON.stringify(el._drafts), /9999/);
  }
});

test("codes: a user without a new code keeps the one it has, a new user needs one", async () => {
  assert.ok(!("code" in lib.secUserSave({ user_id: "1", name: "Alex" }, { name: "Al" })));
  assert.equal(lib.secUserSave(undefined, { name: "Al" }), null);
  assert.equal(lib.secUserSave(undefined, { name: " ", code: "1" }), null);
  const { click, type, dialog, posts, el } = await tab();
  await click("t-new-user");
  type("u:new", "name", "Sam");
  type("u:new", "code", "2468");
  assert.doesNotMatch(dialog(), /2468/);
  await click("cancel");
  assert.equal(el._drafts["u:new"], undefined);
  await click("t-new-user");
  type("u:new", "name", "Sam");
  type("u:new", "code", "2468");
  await click("confirm");
  assert.deepEqual(posts, [["users", { name: "Sam", can_arm: true, can_disarm: true, is_override_code: false, area_limit: [], code: "2468", enabled: true }]]);
});

test("codes: refused by Alarmo, the form stays and says why", async () => {
  const { click, type, said, el } = await tab({ refuse: true });
  await click("t-new-user");
  type("u:new", "name", "Alex");
  type("u:new", "code", "1");
  await click("confirm");
  assert.match(said().at(-1), /refused/);
  assert.equal(el._dlg.kind, "form");
});

test("notifications: what the form does not show goes back as it was", () => {
  const stored = { ...automations[1], triggers: [...automations[1].triggers, { event: "pending", area: 0, modes: [] }], actions: [...automations[1].actions, { service: "notify.tv" }] };
  const f = { ...lib.secAutomation(stored), message: "Alarm!" };
  const save = lib.secAutomationSave({ states: {}, services }, "notification", f, stored, "x");
  assert.equal(save.automation_id, "1");
  assert.deepEqual(save.triggers, stored.triggers);
  assert.deepEqual(save.actions[0].data, { title: "Home", message: "Alarm!", data: { push: { sound: "alarm" } } });
  assert.deepEqual(save.actions[1], { service: "notify.tv" });
  const other = lib.secAutomationSave({ states: {}, services }, "notification", { ...f, target: "notify.tv" }, stored, "x");
  assert.ok(!other.actions[0].data.data, "the push options are of the phone");
});

test("notifications: a notify entity goes through notify.send_message, even when it is not loaded", () => {
  const hass = { states: { "notify.bot": {} }, services };
  const f = { event: "triggered", area: "0", modes: [], target: "notify.bot", title: "", message: "Hi" };
  const save = lib.secAutomationSave(hass, "notification", f, undefined, "Triggered · Bot");
  assert.deepEqual(save, { type: "notification", name: "Triggered · Bot", triggers: [{ event: "triggered", area: 0, modes: [] }], actions: [{ service: "notify.send_message", entity_id: "notify.bot", data: { title: "", message: "Hi" } }], enabled: true });
  const stored = { ...save, automation_id: "9" };
  assert.equal(lib.secAutomation(stored).target, "notify.bot");
  assert.equal(lib.secAutomationSave({ states: {}, services }, "notification", lib.secAutomation(stored), stored, "").actions[0].entity_id, "notify.bot");
  assert.equal(lib.secAutomationSave(hass, "notification", { ...f, target: "" }, undefined, ""), null);
});

test("actions: each domain has its own, and one of another domain does not follow a new entity", () => {
  const f = { event: "armed", area: "house", modes: ["armed_away"], entity_id: "lock.door", action: "turn_on" };
  const save = (more, stored) => lib.secAutomationSave({ states: {} }, "action", { ...f, ...more }, stored, "x")?.actions[0].service;
  assert.equal(save({}), "lock.lock");
  assert.equal(save({ entity_id: "cover.garage", action: "open_cover" }), "cover.open_cover");
  assert.equal(save({ entity_id: "light.hall", action: "turn_off" }), "light.turn_off");
  assert.equal(save({ entity_id: "light.hall", action: "toggle" }, { actions: [{ service: "light.toggle", entity_id: "light.hall" }] }), "light.toggle", "set in Alarmo");
  assert.equal(save({ entity_id: "" }), undefined);
});

test("notifications: Try it sends the message of the form, without Alarmo's words", async () => {
  const { click, type, calls, posts, body } = await tab();
  await click("t-view", "notifications");
  await click("t-open", "n:1");
  type("n:1", "message", "Open: {{open_sensors|lang=en}}");
  await click("t-test", "n:1");
  assert.deepEqual(calls, [["notify", "phone", { message: "Open: …", title: "Home" }]]);
  assert.equal(posts.length, 0);
  await click("t-on", "n:2");
  assert.deepEqual(posts, [["automations", { automation_id: "2", enabled: false }]]);
  await click("t-remove", "n:1");
  await click("confirm");
  assert.deepEqual(posts[1], ["automations", { automation_id: "1", remove: true }]);
  assert.match(body(), /Hallway light/);
});

test("nothing Alarmo sends is taken for HTML", async () => {
  const answers = {
    "alarmo/areas": { [HOSTILE]: { ...areas.house, area_id: HOSTILE, name: HOSTILE }, garage: areas.garage },
    "alarmo/users": { [HOSTILE]: { user_id: HOSTILE, name: HOSTILE, enabled: true, area_limit: [HOSTILE] } },
    "alarmo/automations": { [HOSTILE]: { ...automations[1], automation_id: HOSTILE, name: HOSTILE, actions: [{ service: `notify.${HOSTILE}`, data: { title: HOSTILE, message: HOSTILE } }] }, a: { ...automations[3], automation_id: "a", actions: [{ service: `light.${HOSTILE}`, entity_id: `light.${HOSTILE}` }] } },
    "alarmo/config": { ...alarmo["alarmo/config"], master: { enabled: true, name: HOSTILE }, mqtt: { enabled: true, state_topic: HOSTILE } },
  };
  const { click, body, dialog, el } = await tab({ answers });
  for (const id of [`m:${HOSTILE}/armed_away`, `a:${HOSTILE}`, `u:${HOSTILE}`, `n:${HOSTILE}`, "n:a"]) el._sOpen.add(id);
  for (const view of ["modes", "codes", "notifications"]) {
    await click("t-view", view);
    assert.doesNotMatch(body(), /<img src=x/);
  }
  for (const id of [`a:${HOSTILE}`, `u:${HOSTILE}`, `n:${HOSTILE}`]) {
    await click("t-remove", id);
    assert.doesNotMatch(dialog(), /<img src=x/);
  }
});
