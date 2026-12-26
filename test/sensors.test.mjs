// The Sensors tab: its rows, what Alarmo makes of them, what is written to Alarmo, and who may do so.
import assert from "node:assert/strict";
import { test } from "node:test";
import { alarmo, inventory, NOW, scenarios, states } from "../scripts/mock-states.mjs";
import { lib } from "./load.mjs";

Date.now = () => NOW;
const WINDOW = "binary_sensor.bathroom_window";
const data = { areas: alarmo["alarmo/areas"], sensors: alarmo["alarmo/sensors"], groups: alarmo["alarmo/sensor_groups"] };
const rowsOf = (hass = {}, inv = inventory, d = data) => lib.secSensorRows(lib.secModel(inv, hass.states || states), d, { states, ...hass });
const row = (rows, id) => rows.find((r) => r.id === id);

/** The panel of a home with Alarmo, or without (`components: []`), and what it writes. */
const panel = async ({ answers = alarmo, components = ["alarmo"], admin = true, refuse = false, inv = inventory, st = states } = {}) => {
  const posts = [];
  const asked = [];
  const el = new lib.SecurityPanel();
  el.hass = {
    states: st,
    language: "en",
    locale: { language: "en" },
    user: { is_admin: admin },
    config: { components },
    callWS: async ({ type }) => {
      asked.push(type);
      return type === "security_panel/inventory" ? inv : structuredClone(answers[type] || {});
    },
    callApi: async (method, path, body) => {
      posts.push([method, path, body]);
      return refuse ? { success: false, error: "refused" } : { success: true };
    },
    callService: async () => {},
  };
  const settle = () => new Promise((r) => setTimeout(r, 5));
  await settle();
  el._tab = "sensors";
  const body = () => el._bodyHtml(el._model());
  const click = (act, arg, more) => {
    el._onClick({ composedPath: () => [{ dataset: { act, arg, ...more } }] });
    return settle();
  };
  const said = () => (el.events || []).filter((e) => e.type === "hass-notification").map((e) => e.detail.message);
  return { el, posts, asked, body, click, said };
};

test("blocks: Alarmo's own rule, a bypass only counting in its modes", () => {
  const s = data.sensors[WINDOW];
  const area = data.areas.house;
  const [on, off, gone] = ["on", "off", "unavailable"].map((state) => ({ state }));
  assert.equal(lib.secBlocks(s, area, on), true);
  assert.equal(lib.secBlocks(s, area, off), false);
  assert.equal(lib.secBlocks({ ...s, enabled: false }, area, on), false);
  assert.equal(lib.secBlocks({ ...s, allow_open: true }, area, on), false);
  assert.equal(lib.secBlocks({ ...s, auto_bypass: true, auto_bypass_modes: [] }, area, on), true);
  assert.equal(lib.secBlocks({ ...s, auto_bypass: true, auto_bypass_modes: ["armed_away"] }, area, on), true);
  assert.equal(lib.secBlocks({ ...s, auto_bypass: true, auto_bypass_modes: s.modes }, area, on), false);
  assert.equal(lib.secBlocks({ ...s, modes: ["armed_vacation"] }, area, on), false, "a mode the area does not offer");
  assert.equal(lib.secBlocks(s, area, gone), false);
  assert.equal(lib.secBlocks({ ...s, trigger_unavailable: true }, area, gone), true);
  assert.equal(lib.secBlocks({ ...s, trigger_unavailable: true }, area, undefined), true);
});

test("rows: a door and its lock together only when there is no doubt", () => {
  const rows = rowsOf();
  assert.equal(row(rows, "binary_sensor.front_door").lock.entity, "lock.front_door");
  assert.equal(row(rows, "lock.front_door"), undefined);
  // Another name: two rows
  const other = { ...inventory, locks: [{ ...inventory.locks[0], name: "Smart lock" }] };
  assert.equal(row(rowsOf({}, other), "binary_sensor.front_door").lock, undefined);
  assert.ok(row(rowsOf({}, other), "lock.front_door"));
  // …unless they are on the same device, where a second door brings the doubt back
  const device = (...ids) => ({ entities: Object.fromEntries(ids.map((id) => [id, { device_id: "d1" }])) });
  assert.equal(row(rowsOf(device("lock.front_door", "binary_sensor.front_door"), other), "binary_sensor.front_door").lock.name, "Smart lock");
  assert.equal(row(rowsOf(device("lock.front_door", "binary_sensor.front_door", "binary_sensor.kitchen_door"), other), "binary_sensor.front_door").lock, undefined);
  // Both in the alarm: each one has its options
  const both = { ...data, sensors: { ...data.sensors, "lock.front_door": { ...data.sensors[WINDOW], entity_id: "lock.front_door" } } };
  assert.equal(row(rowsOf({}, inventory, both), "lock.front_door").sensor, "lock.front_door");
});

test("rows: a motorised door is watched by its own contact, and what only the alarm knows shows too", () => {
  const { "cover.garage_door": cover, ...sensors } = data.sensors;
  const contact = { state: "off", entity_id: "binary_sensor.garage_contact", attributes: { device_class: "garage_door", friendly_name: "Garage contact" } };
  const shock = { state: "on", entity_id: "binary_sensor.shock", attributes: { device_class: "vibration", friendly_name: "Shock" } };
  const hass = { states: { ...states, [contact.entity_id]: contact, [shock.entity_id]: shock }, entities: { "cover.garage_door": { device_id: "g" }, [contact.entity_id]: { device_id: "g" } } };
  assert.equal(row(rowsOf(hass, inventory, { ...data, sensors }), "cover.garage_door").addable, contact.entity_id);
  const known = { ...sensors, [contact.entity_id]: { ...cover, entity_id: contact.entity_id }, [shock.entity_id]: { ...cover, entity_id: shock.entity_id, type: "tamper" }, "binary_sensor.gone": { ...cover, entity_id: "binary_sensor.gone" } };
  const rows = rowsOf(hass, inventory, { ...data, sensors: known });
  assert.equal(row(rows, "cover.garage_door").sensor, contact.entity_id);
  assert.equal(row(rows, contact.entity_id), undefined);
  assert.deepEqual([row(rows, "binary_sensor.shock").card, row(rows, "binary_sensor.shock").item.on], ["detectors", true]);
  assert.equal(row(rows, "binary_sensor.gone").item.open, null, "a sensor that is gone is not said closed");
});

test("a sensor disabled in Home Assistant is left out, unless it keeps the alarm from arming; one that is gone stays", async () => {
  const gone = (id, more) => [id, { ...data.sensors[WINDOW], entity_id: id, ...more }];
  const sensors = { ...data.sensors, ...Object.fromEntries([gone("binary_sensor.off_window"), gone("binary_sensor.off_blocks", { trigger_unavailable: true }), gone("binary_sensor.renamed")]) };
  const registry = { "binary_sensor.off_window": { disabled_by: "user" }, "binary_sensor.off_blocks": { disabled_by: "device" }, "binary_sensor.renamed": null };
  const answers = { ...alarmo, "alarmo/sensors": sensors, "config/entity_registry/get_entries": registry };
  const { body } = await panel({ answers });
  assert.doesNotMatch(body(), /binary_sensor\.off_window/);
  assert.match(body(), /<b>binary_sensor\.off_blocks</);
  assert.match(body(), /<b>binary_sensor\.renamed</);
});

test("a sensor that is not in the alarm has the color of its state", async () => {
  const { body } = await panel();
  assert.match(body(), /<div class="t row ok"><button class="hit" data-act="s-open" data-arg="\+binary_sensor\.office_window"/);
});

test("saving a sensor: every option, its groups as they are now, and no group left waiting for too many", () => {
  const s = data.sensors[WINDOW];
  const groups = { 1: { ...data.groups[1], entities: [WINDOW, "a", "b"], event_count: 3 }, 2: { group_id: "2", name: "Night", entities: ["a", "b"], event_count: 2 } };
  assert.deepEqual(lib.secSensorSave(s, { gRm: ["1"], gAdd: ["2", "deleted"], modes: ["armed_home"] }, groups), {
    sensor: { entity_id: WINDOW, enabled: true, type: "window", area: "house", modes: ["armed_home"], use_exit_delay: false, use_entry_delay: false, arm_on_close: false, auto_bypass: false, allow_open: false, trigger_unavailable: false, always_on: false, auto_bypass_modes: [], groups: ["2"] },
    groups: [{ group_id: "1", event_count: 2 }],
  });
  // Before Alarmo 1.10.20: one group, under its former name
  const { groups: _g, ...old } = s;
  const { sensor } = lib.secSensorSave({ ...old, group: "1" }, { gAdd: ["2"] }, groups);
  assert.equal(sensor.group, "2");
  assert.ok(!("groups" in sensor));
});

test("a new sensor starts as in Alarmo's editor; a group needs a name and two sensors", () => {
  const area = data.areas.house;
  const door = lib.secAlarmNew("binary_sensor.x", "door", area);
  assert.deepEqual([door.type, door.modes, door.use_entry_delay, door.always_on], ["door", ["armed_home", "armed_away", "armed_night"], true, false]);
  const motion = lib.secAlarmNew("binary_sensor.x", "motion", area);
  assert.deepEqual([motion.modes, motion.allow_open], [["armed_away"], true]);
  assert.equal(lib.secAlarmNew("binary_sensor.x", "smoke", area).always_on, true);
  assert.equal(lib.secGroupSave({ name: " ", entities: ["a", "b"] }), null);
  assert.equal(lib.secGroupSave({ name: "A", entities: ["a", "a"] }), null);
  assert.deepEqual(lib.secGroupSave({ name: " A ", entities: ["a", "b"], event_count: "9", timeout: "-4" }), { name: "A", entities: ["a", "b"], timeout: 0, event_count: 2 });
});

test("the tab with Alarmo: what blocks, what is not in the alarm, the filters", async () => {
  const { body, click } = await panel();
  assert.match(body(), /Closed and locked/);
  assert.equal(body().match(/class="tag w"/g).length, 2);
  assert.match(body(), /Not in the alarm/);
  assert.match(body(), /Perimeter/);
  await click("s-filter", "locks");
  assert.equal(body().match(/class="t row/g).length, 2);
  assert.doesNotMatch(body(), /data-act="s-gnew"/);
});

test("what is open is first; by room, it is in its room too", async () => {
  const { body, click } = await panel();
  const cards = () => [...body().matchAll(/<div class="h">([^<]*)</g)].map((m) => m[1]);
  assert.deepEqual(cards(), ["To close", "Doors", "Windows", "Detectors", "Sensor groups"]);
  assert.equal(body().match(/<b>Garage door</g).length, 1);
  await click("s-by", "room");
  assert.deepEqual(cards().slice(0, 4), ["To close", "Bathroom", "Bedroom", "Entrance"]);
  assert.equal(body().match(/<b>Garage door</g).length, 2);
  assert.match(body(), /Garage<span class="views"><small class="warn">1 open</);
  await click("s-filter", "close");
  assert.deepEqual(cards(), ["To close"]);
  // Everything closed: no such card, and no choice where no sensor has a room
  const calm = await panel({ st: scenarios.closed, inv: { ...inventory, ...Object.fromEntries(["openings", "locks", "detectors"].map((k) => [k, inventory[k].map((i) => ({ ...i, area: null }))])) } });
  assert.doesNotMatch(calm.body(), /To close|data-act="s-by"/);
});

test("the panel at the side: one sensor at a time, and how to put in the alarm one that is not", async () => {
  const { el, posts, body, click } = await panel();
  assert.doesNotMatch(body(), /class="c side"/);
  await click("s-open", WINDOW);
  assert.match(body(), /class="c side" aria-label="Bathroom window"/);
  await click("s-open", "+binary_sensor.office_window");
  assert.match(body(), /class="c side" aria-label="Office window"/);
  assert.doesNotMatch(body(), /data-act="s-save"/);
  await click("s-add", "binary_sensor.office_window");
  assert.equal(posts[0][2].entity_id, "binary_sensor.office_window");
  await click("s-open", WINDOW);
  el._onKey({ key: "Escape" });
  assert.doesNotMatch(body(), /class="c side"/);
});

test("without Alarmo, or for a user who is not an administrator: the rows alone, and nothing asked of Alarmo", async () => {
  for (const who of [{ components: [] }, { admin: false }]) {
    const { body, asked } = await panel(who);
    assert.match(body(), /Closed and locked/);
    assert.doesNotMatch(body(), /data-act="s-(open|add|gnew|others)"|in the alarm|Blocks arming/);
    assert.ok(!asked.some((t) => t.startsWith("alarmo")));
  }
});

test("a row unfolded, edited, saved; refused, it keeps what was edited", async () => {
  const { el, posts, body, click } = await panel();
  await click("s-open", WINDOW);
  assert.match(body(), /data-act="s-save"[^>]* disabled/);
  await click("s-switch", WINDOW, { f: "auto_bypass" });
  await click("s-choice", WINDOW, { f: "modes", v: "armed_home" });
  assert.equal(posts.length, 0, "nothing before Save");
  await click("s-save", WINDOW);
  assert.deepEqual(posts[0].slice(0, 2), ["POST", "alarmo/sensors"]);
  assert.deepEqual([posts[0][2].modes, posts[0][2].auto_bypass_modes], [["armed_away", "armed_night", "armed_home"], ["armed_away", "armed_night"]]);
  assert.ok(!el._sOpen.has(WINDOW));
  const no = await panel({ refuse: true });
  await no.click("s-open", WINDOW);
  await no.click("s-switch", WINDOW, { f: "allow_open" });
  await no.click("s-save", WINDOW);
  assert.deepEqual(no.said(), ["Error: refused"]);
  assert.equal(no.el._drafts[WINDOW].allow_open, true);
});

test("removing asks first, and says what becomes of the group", async () => {
  const pair = structuredClone(alarmo);
  pair["alarmo/sensor_groups"][1].entities = [WINDOW, "binary_sensor.bedroom_window"];
  const { el, posts, click } = await panel({ answers: pair });
  await click("s-remove", WINDOW);
  assert.match(el._dialogHtml(), /Remove Bathroom window from the alarm\?.*Perimeter will be deleted/);
  assert.equal(posts.length, 0);
  await click("confirm");
  assert.deepEqual(posts, [["POST", "alarmo/sensors", { entity_id: WINDOW, remove: true }]]);
});

test("a group: created from its dialog, which stays until it is right", async () => {
  const { el, posts, click, said } = await panel();
  await click("s-gnew");
  el._onSensorField({ value: "Night", dataset: { field: "name", arg: "g:new" } }, "input");
  await click("confirm");
  assert.match(said()[0], /at least 2/);
  assert.equal(el._dlg.kind, "group");
  for (const v of [WINDOW, "binary_sensor.side_door"]) await click("s-choice", "g:new", { f: "entities", v });
  await click("confirm");
  assert.deepEqual(posts, [["POST", "alarmo/sensor_groups", { name: "Night", entities: [WINDOW, "binary_sensor.side_door"], timeout: 60, event_count: 2 }]]);
  assert.equal(el._dlg, null);
});

test("what Alarmo stores is escaped, in the rows, the forms and the dialogs", async () => {
  const bad = structuredClone(alarmo);
  const evil = '"><img src=x onerror=a>';
  bad["alarmo/sensor_groups"][1].name = evil;
  bad["alarmo/areas"].house.name = evil;
  bad["alarmo/sensors"][WINDOW].type = evil;
  bad["alarmo/sensors"][evil] = { ...bad["alarmo/sensors"][WINDOW], entity_id: evil };
  const { el, body, click } = await panel({ answers: bad });
  for (const id of [WINDOW, evil, "g:1"]) await click("s-open", id);
  assert.doesNotMatch(body(), /<img src=x/);
  await click("s-gnew");
  assert.doesNotMatch(el._dialogHtml(), /<img src=x/);
  await click("s-gremove", "g:1");
  assert.doesNotMatch(el._dialogHtml(), /<img src=x/);
});

test("the former addresses lead to the tab", async () => {
  const { el } = await panel();
  for (const old of ["openings", "detectors"]) {
    el._tab = "overview";
    el.route = { path: `/${old}` };
    assert.equal(el._tab, "sensors");
  }
});
