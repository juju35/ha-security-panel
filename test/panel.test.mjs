// The sidebar panel: languages, what the states say, the plan, the activity, what each tab shows and what it does.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { filmed, inventory, lens, lensEntities, many, mockWS, NOW, scenarios, states } from "../scripts/mock-states.mjs";
import { defined_elements, lib } from "./load.mjs";

const i18n = new URL("../custom_components/security_panel/frontend/i18n/", import.meta.url);
const placeholders = (s) => (String(s).match(/\{\w+\}/g) || []).sort();
Date.now = () => NOW;

/** A panel fed with a home, ready to be read. */
const panel = async ({ st = states, inv = inventory, user = { is_admin: true }, answers = {} } = {}) => {
  const calls = [];
  const el = new lib.SecurityPanel();
  el.hass = {
    states: st,
    language: "en",
    locale: { language: "en", time_format: "24" },
    user,
    callWS: async (msg) => {
      calls.push(msg);
      if (answers[msg.type]) return answers[msg.type](msg);
      return msg.type === "security_panel/inventory" ? inv : mockWS(msg) || {};
    },
    callService: async (domain, service, data) => calls.push({ service: `${domain}.${service}`, ...data }),
  };
  await new Promise((r) => setTimeout(r, 5));
  calls.length = 0;
  const body = (tab) => {
    el._tab = tab;
    return el._bodyHtml(el._model());
  };
  return { el, calls, body };
};
const services = (calls) => calls.filter((c) => c.service);
const click = (el, act, arg) => el._onClick({ composedPath: () => [{ dataset: { act, arg } }] });

test("every language file has one string per English key, with its placeholders", () => {
  const files = readdirSync(i18n).map((f) => f.replace(/\.json$/, ""));
  assert.deepEqual([...files].sort(), [...lib.SECURITY_LANGS].sort());
  for (const lang of files) {
    const strings = JSON.parse(readFileSync(new URL(`${lang}.json`, i18n), "utf8"));
    assert.deepEqual(Object.keys(strings).sort(), Object.keys(lib.SECURITY_PANEL_EN).sort(), lang);
    for (const [k, v] of Object.entries(strings)) {
      assert.ok(v.trim(), `${lang}.${k} is empty`);
      // The singular form may write its "one" in letters
      if (k !== "hero_open_one") assert.deepEqual(placeholders(v), placeholders(lib.SECURITY_PANEL_EN[k]), `${lang}.${k}`);
    }
  }
});

test("the panel and its camera elements are defined under names of their own", () => {
  for (const name of ["security-panel", "sp-camera-wall", "sp-camera-stream", "sp-camera-still", "sp-frigate-player"]) assert.ok(defined_elements.has(name), name);
  assert.ok(![...defined_elements.keys()].some((n) => n.startsWith("hc-") || n.startsWith("home-camera")));
});

test("model: what is open, the latest first, and the status", () => {
  const m = lib.secModel(inventory, states);
  assert.equal(m.status, "open");
  assert.deepEqual(m.open.map((i) => i.entity), ["binary_sensor.bathroom_window", "cover.garage_door"]);
  assert.equal(lib.secModel(inventory, scenarios.closed).status, "ok");
  assert.equal(lib.secModel(inventory, scenarios.alert).status, "alert");
  assert.equal(lib.secModel(inventory, scenarios.alarm).status, "alarm");
  assert.equal(lib.secModel({ openings: [], locks: [] }, {}).status, "empty");
});

test("model: a sensor that does not answer is never said closed", () => {
  const st = { ...scenarios.closed, "binary_sensor.office_window": { ...states["binary_sensor.office_window"], state: "unavailable" } };
  const m = lib.secModel(inventory, st);
  assert.equal(m.status, "silent");
  assert.deepEqual(m.silent.map((i) => i.entity), ["binary_sensor.office_window"]);
  const missing = { ...scenarios.closed };
  delete missing["lock.front_door"];
  assert.equal(lib.secModel(inventory, missing).status, "silent");
});

test("model: a jammed or unlocked lock is open, a motion is not an alert", () => {
  const lock = (state) => lib.secModel(inventory, { ...scenarios.closed, "lock.front_door": { ...states["lock.front_door"], state } });
  for (const state of ["unlocked", "unlocking", "jammed", "open"]) assert.equal(lock(state).status, "open", state);
  const motion = { ...scenarios.closed, "binary_sensor.hallway_motion": { ...states["binary_sensor.hallway_motion"], state: "on" } };
  assert.equal(lib.secModel(inventory, motion).status, "ok");
});

test("modes: those the alarm supports only", () => {
  assert.deepEqual(lib.secModes(states["alarm_control_panel.home"]).map((m) => m.key), ["disarm", "home", "away", "night"]);
  assert.deepEqual(lib.secModes({ attributes: { supported_features: 2 } }).map((m) => m.key), ["disarm", "away"]);
});

test("plan: what closes by itself, what is left by hand, and the alarm", () => {
  const plan = lib.secPlan(lib.secModel(inventory, states), "away");
  assert.deepEqual(plan.auto.map((i) => [i.entity, i.act]), [["cover.garage_door", "close"]]);
  assert.deepEqual(plan.hand.map((i) => i.entity), ["binary_sensor.bathroom_window"]);
  assert.equal(plan.arm.service, "alarm_arm_away");
  assert.equal(lib.secPlan(lib.secModel(inventory, states), "night").arm.key, "night");
  // No night mode: home; already armed: left as it is
  const alarm = (state, supported_features) => ({ ...states, "alarm_control_panel.home": { ...states["alarm_control_panel.home"], state, attributes: { supported_features } } });
  assert.equal(lib.secPlan(lib.secModel(inventory, alarm("disarmed", 3)), "night").arm.key, "home");
  assert.equal(lib.secPlan(lib.secModel(inventory, alarm("armed_home", 7)), "away").arm, null);
});

test("plan: a lock that asks for a code is left by hand", () => {
  const st = (attributes) => ({ ...scenarios.closed, "lock.front_door": { ...states["lock.front_door"], state: "unlocked", attributes } });
  assert.deepEqual(lib.secPlan(lib.secModel(inventory, st({})), "away").auto.map((i) => i.act), ["lock"]);
  assert.deepEqual(lib.secPlan(lib.secModel(inventory, st({ code_format: "^\\d{4}$" })), "away").hand.map((i) => i.entity), ["lock.front_door"]);
});

test("locks: with the setting, an unlocked one is fine while someone is home and the alarm is disarmed (#48)", () => {
  const inv = { ...inventory, settings: { ...inventory.settings, locks_at_home: true } };
  const st = (lock, more = {}) => ({ ...scenarios.closed, "alarm_control_panel.home": { ...states["alarm_control_panel.home"], state: "disarmed" }, "lock.front_door": { ...states["lock.front_door"], state: lock }, ...more });
  const away = Object.fromEntries(inventory.people.map((p) => [p.entity, { ...states[p.entity], state: "not_home" }]));
  const alarm = (state) => ({ "alarm_control_panel.home": { ...states["alarm_control_panel.home"], state } });
  const status = (...a) => lib.secModel(inv, st(...a)).status;
  for (const word of ["unlocked", "unlocking", "locking", "open"]) assert.equal(status(word), "ok", word);
  assert.equal(lib.secBadge(inv, st("unlocked")), null);
  // Off by default, everybody gone, the alarm on or silent, the lock jammed or silent: as before
  assert.equal(lib.secModel(inventory, st("unlocked")).status, "open");
  assert.equal(status("unlocked", away), "open");
  for (const state of ["armed_home", "arming", "unavailable"]) assert.equal(status("unlocked", alarm(state)), "open", state);
  assert.equal(status("jammed"), "open");
  assert.equal(status("unavailable"), "silent");
  // Another alarm than the main one, always armed or silent (the cameras'), changes nothing
  const two = { ...inv, alarms: [...inv.alarms, { entity: "alarm_control_panel.cameras", name: "Cameras" }] };
  for (const state of ["armed_away", "unavailable"]) assert.equal(lib.secModel(two, st("unlocked", { "alarm_control_panel.cameras": { state } })).status, "ok", state);
  // No alarm at all: someone home is enough
  assert.equal(lib.secModel({ ...inv, alarms: [] }, st("unlocked")).status, "ok");
  // A window left open still is
  assert.deepEqual(lib.secModel(inv, st("unlocked", { "binary_sensor.office_window": { ...states["binary_sensor.office_window"], state: "on" } })).open.map((i) => i.entity), ["binary_sensor.office_window"]);
  // Leaving and going to bed lock it all the same
  for (const mode of ["away", "night"]) assert.deepEqual(lib.secPlan(lib.secModel(inv, st("unlocked")), mode).auto.map((i) => [i.entity, i.act]), [["lock.front_door", "lock"]]);
});

test("locks: a fine one is said unlocked with its button, without a warning; its setting is for homes with a lock and a person", async () => {
  const st = { ...scenarios.closed, "alarm_control_panel.home": { ...states["alarm_control_panel.home"], state: "disarmed" }, "lock.front_door": { ...states["lock.front_door"], state: "unlocked" } };
  const inv = { ...inventory, settings: { ...inventory.settings, locks_at_home: true } };
  const { el, body } = await panel({ st, inv });
  assert.match(body("overview"), /Everything is closed<\/b><span>1 unlocked · Someone is home/);
  assert.match(el._bannerHtml(el._model()), /class="pill ok"[\s\S]*1 unlocked/);
  assert.doesNotMatch(el._tabsHtml(el._model()), /class="badge/);
  const sensors = body("sensors");
  assert.match(sensors, /class="[^"]*\bok\b[^"]*"[\s\S]*Unlocked for[\s\S]*data-act="lock" data-arg="lock.front_door"/);
  assert.match(sensors, /1 unlocked/);
  assert.doesNotMatch(sensors, /class="[^"]*\bwarn\b/);
  assert.match(body("settings"), /data-set="locks_at_home" checked/);
  // On the timeline, a lock without a door sensor keeps its bar, without the warning on its name
  const lane = async (of) => {
    const alone = { ...of, openings: of.openings.filter((o) => o.entity !== "binary_sensor.front_door") };
    const p = await panel({ st, inv: alone });
    // Unlocked since before the period: nothing in the logbook
    p.el._activity = [];
    const l = p.el._lanes(p.el._model(), NOW - 864e5, NOW).find((x) => x.entity === "lock.front_door");
    return [l.tone, l.spans.at(-1).cls];
  };
  assert.deepEqual(await lane(inv), ["idle", "warn"]);
  assert.deepEqual(await lane(inventory), ["warn", "warn"]);
  for (const more of [{ people: [] }, { locks: [] }]) assert.doesNotMatch((await panel({ st, inv: { ...inv, ...more } })).body("settings"), /locks_at_home/);
  const before = await panel({ st });
  assert.match(before.body("overview"), /One thing still open/);
});

test("badge: the count in amber, red for an alert, nothing when all is closed", () => {
  assert.deepEqual(lib.secBadge(inventory, states), { text: "2", level: "warn" });
  assert.equal(lib.secBadge(inventory, scenarios.closed), null);
  assert.deepEqual(lib.secBadge(inventory, scenarios.alert), { text: "!", level: "alarm" });
});

test("activity: the latest first, one line per change", () => {
  const sources = lib.secActivitySources(inventory);
  const e = (min, entity, state) => ({ t: NOW - min * 60000, entity, state });
  const rows = lib.secActivity(sources, [e(9, "binary_sensor.front_door", "off"), e(5, "binary_sensor.front_door", "on"), e(4, "binary_sensor.front_door", "on"), e(3, "lock.front_door", "locking"), e(2, "lock.front_door", "locked"), e(1, "light.kitchen", "on")]);
  assert.deepEqual(rows.map((r) => r.key), ["e_locked", "e_opened", "e_closed"]);
  // Back from unavailable: not "back to clear"
  const smoke = lib.secActivity(sources, [e(9, "binary_sensor.kitchen_smoke", "unavailable"), e(5, "binary_sensor.kitchen_smoke", "off")]);
  assert.deepEqual(smoke.map((r) => r.key), ["e_back", "e_unavailable"]);
});

test("overview: the answer, what is open with its duration and its button", async () => {
  const { el, body } = await panel();
  const html = body("overview");
  assert.match(html, /2 things still open/);
  assert.match(html, /Bathroom window<\/b><span>Open for 38 min/);
  assert.match(html, /data-act="close" data-arg="cover\.garage_door"/);
  // The latest moments, and the timeline of the day: the alarm, what is open, what moved last
  assert.match(html, /Latest activity[\s\S]*Front door<\/b><small>unlocked, opened, closed, locked/);
  assert.equal(html.match(/class="mo"/g).length, 4);
  const lanes = [...html.split("The last 24 hours")[1].matchAll(/class="lane">.*?<b>(.*?)<\/b>/g)].map((m) => m[1]);
  assert.deepEqual(lanes, ["Home alarm", "Bathroom window", "Garage door", "Front door"]);
  assert.match(html, /2 of 3 home/);
  assert.deepEqual(Object.values(el._walls).map((w) => w.cameras.length), [1, 2]);
});

test("overview: everything closed says so; without any opening it does not claim it", async () => {
  const closed = await panel({ st: scenarios.closed });
  assert.match(closed.body("overview"), /Everything is closed/);
  const inv = { ...inventory, openings: [], locks: [] };
  const none = await panel({ inv });
  assert.doesNotMatch(none.body("overview"), /Everything is closed/);
  assert.doesNotMatch(none.el._bannerHtml(none.el._model()), /All closed/);
});

test("overview: a hidden camera is left out, its tab still has it", async () => {
  const st = { ...states, "switch.garden_privacy": { ...states["switch.garden_privacy"], state: "on" } };
  const { el, body } = await panel({ st });
  body("overview");
  assert.deepEqual(Object.values(el._walls).flatMap((w) => w.cameras.map((c) => c.camera)), ["camera.driveway", "camera.front_door"]);
  body("cameras");
  assert.equal(el._walls.all.cameras.length, 3);
});

/** The mock home with a fourth camera, and the cameras chosen for the overview. */
const chosen = (overview_cameras, extra = {}) => ({
  ...inventory,
  cameras: [...inventory.cameras, { ...inventory.cameras[0], camera: "camera.street", name: "Street", ...extra }],
  settings: { ...inventory.settings, overview_cameras },
});
const street = { ...states, "camera.street": { ...states["camera.driveway"], entity_id: "camera.street" } };
const onOverview = (el) => Object.values(el._walls).map((w) => w.cameras.map((c) => c.camera.slice(7)));

test("overview: the cameras chosen, each at its place, the others filled in", async () => {
  const show = async (list, st = street) => {
    const { el, body } = await panel({ inv: chosen(list), st });
    body("overview");
    return onOverview(el);
  };
  assert.deepEqual(await show(undefined), [["driveway"], ["front_door", "garden"]]);
  assert.deepEqual(await show(["camera.street", "camera.garden", "camera.driveway"]), [["street"], ["garden", "driveway"]]);
  assert.deepEqual(await show(["", "camera.driveway", ""]), [["front_door"], ["driveway", "garden"]]);
  // Offline, it keeps its place; private or gone, it leaves it
  const off = { ...street, "camera.street": { ...street["camera.street"], state: "unavailable" } };
  assert.deepEqual(await show(["camera.street"], off), [["street"], ["driveway", "front_door"]]);
  const hidden = { ...street, "switch.garden_privacy": { ...states["switch.garden_privacy"], state: "on" } };
  assert.deepEqual(await show(["camera.garden"], hidden), [["driveway"], ["front_door", "street"]]);
  assert.deepEqual(await show(["camera.gone"]), [["driveway"], ["front_door", "garden"]]);
});

test("settings: a camera chosen for a place, swapped with the one it had", async () => {
  const { el, calls, body } = await panel({ inv: chosen(["camera.driveway", "camera.gone", "camera.garden"]), st: street });
  const pick = (place, value) => {
    el._onChange({ composedPath: () => [{ dataset: { place }, value }] });
    return calls.at(-1);
  };
  assert.deepEqual(pick("0", "camera.garden"), { type: "security_panel/update_settings", overview_cameras: ["camera.garden", "", "camera.driveway"] });
  await new Promise((r) => setTimeout(r, 5));
  el._inv = chosen(["camera.driveway", "", "camera.garden"]);
  assert.match(body("settings"), /data-place="0".*?value="camera.driveway" selected/);
  assert.deepEqual(pick("0", "").overview_cameras, ["", "", "camera.garden"]);
});

test("settings: two places chosen before the first answer are both kept; a refused one goes back", async () => {
  const waiting = [];
  const saved = (msg) => ({ settings: { ...inventory.settings, overview_cameras: msg.overview_cameras } });
  const { el, calls } = await panel({ inv: chosen([]), st: street, answers: { "security_panel/update_settings": (msg) => new Promise((ok, no) => waiting.push({ ok: () => ok(saved(msg)), no: () => no(new Error("no")) })) } });
  const pick = (place, value) => el._onChange({ composedPath: () => [{ dataset: { place }, value }] });
  const settle = () => new Promise((r) => setTimeout(r, 5));
  pick("0", "camera.garden");
  assert.deepEqual(el._chosenCameras(el._model()), ["camera.garden", "", ""], "shown at once");
  pick("1", "camera.street");
  assert.deepEqual(calls.at(-1).overview_cameras, ["camera.garden", "camera.street", ""]);
  waiting[0].ok();
  await settle();
  assert.deepEqual(el._chosenCameras(el._model()), ["camera.garden", "camera.street", ""], "the first answer does not undo the second choice");
  waiting[1].ok();
  await settle();
  pick("2", "camera.driveway");
  waiting[2].no();
  await settle();
  assert.deepEqual(el._chosenCameras(el._model()), ["camera.garden", "camera.street", ""]);
});

test("settings: the cameras of the overview, only when there is a choice, their names escaped", async () => {
  const bad = await panel({ inv: chosen([], { name: '"><img src=x>', area: "<b>" }), st: street });
  assert.doesNotMatch(bad.body("settings"), /<img src=x|<b>"|· <b>/);
  const two = await panel({ inv: { ...inventory, cameras: inventory.cameras.slice(0, 2) } });
  assert.doesNotMatch(two.body("settings"), /data-place/);
  const off = await panel({ inv: { ...inventory, settings: { ...inventory.settings, show_cameras: false } } });
  assert.doesNotMatch(off.body("settings"), /data-place/);
});

test("tabs: the settings for administrators, and only what the home has", async () => {
  const { el } = await panel({ user: { is_admin: false }, inv: { ...inventory, cameras: [], detectors: [] } });
  assert.deepEqual(el._tabs(el._model()), ["overview", "sensors", "activity"]);
  el._tab = "settings";
  assert.equal(el._current(el._model()), "overview");
});

test("names from Home Assistant are escaped", async () => {
  const inv = { ...inventory, openings: [{ ...inventory.openings[0], name: '<img src=x onerror="a">' }] };
  const { body } = await panel({ inv });
  for (const tab of ["overview", "sensors", "activity"]) assert.doesNotMatch(body(tab), /<img src=x/);
});

test("locks and covers: locking at once, unlocking, opening and closing confirmed", async () => {
  const { el, calls } = await panel();
  click(el, "unlock", "lock.front_door");
  assert.equal(services(calls).length, 0);
  assert.match(el._dialogHtml(), /Unlock Front door\?/);
  el._confirm();
  assert.deepEqual(services(calls), [{ service: "lock.unlock", entity_id: "lock.front_door" }]);
  click(el, "close", "cover.garage_door");
  click(el, "cancel");
  assert.equal(services(calls).length, 1);
  click(el, "lock", "lock.side_door");
  assert.equal(services(calls)[1].service, "lock.lock");
});

test("alarm: the code asked where the alarm wants one, never without it", async () => {
  const { el, calls } = await panel();
  click(el, "mode", "away");
  assert.deepEqual(services(calls), [{ service: "alarm_control_panel.alarm_arm_away", entity_id: "alarm_control_panel.home" }]);
  // The mode it is already in: nothing to do, nor to ask
  click(el, "mode", "disarm");
  assert.equal(el._dlg, null);
  el._hass = { ...el._hass, states: scenarios.alarm };
  click(el, "mode", "disarm");
  assert.match(el._dialogHtml(), /type="password"/);
  el._confirm();
  assert.equal(services(calls).length, 1);
  el.shadowRoot.querySelector = (sel) => (sel.includes("input.code") ? { value: "1234" } : null);
  el._confirm();
  assert.deepEqual(services(calls)[1], { service: "alarm_control_panel.alarm_disarm", entity_id: "alarm_control_panel.home", code: "1234" });
});

test("leaving: closes first, arms once everything asked is closed", async () => {
  const { el, calls } = await panel();
  click(el, "plan", "away");
  assert.match(el._dialogHtml(), /To close by hand[\s\S]*Bathroom window[\s\S]*The panel will do[\s\S]*Garage door[\s\S]*Arm away/);
  assert.equal(services(calls).length, 0);
  el._confirm();
  el._planStep(el._model());
  assert.deepEqual(services(calls).map((c) => c.service), ["cover.close_cover"]);
  assert.match(el._dialogHtml(), /Waiting for everything to close/);
  el._hass = { ...el._hass, states: scenarios.closed };
  el._planStep(el._model());
  assert.deepEqual(services(calls).map((c) => c.service), ["cover.close_cover", "alarm_control_panel.alarm_arm_away"]);
  assert.equal(el._dlg, null);
});

test("leaving: what is already closing is waited for too, and not asked again", async () => {
  const { el, calls } = await panel();
  const garage = (state) => ({ ...states, "cover.garage_door": { ...states["cover.garage_door"], state } });
  el._hass = { ...el._hass, states: garage("closing") };
  click(el, "plan", "away");
  assert.match(el._dialogHtml(), /Garage door.*Closing/s);
  el._confirm();
  el._planStep(el._model());
  assert.deepEqual(services(calls), []);
  assert.ok(el._dlg.running);
  el._hass = { ...el._hass, states: garage("closed") };
  el._planStep(el._model());
  assert.deepEqual(services(calls).map((c) => c.service), ["alarm_control_panel.alarm_arm_away"]);
});

test("leaving: a lock that jams on the way is said once, and holds the alarm back", async () => {
  const { el } = await panel();
  click(el, "plan", "away");
  const garage = el._planOf(el._dlg).auto[0];
  el._dlg = { ...el._dlg, running: true, auto: [{ ...garage, entity: "lock.side_door", kind: "lock", name: "Side door", act: "lock" }] };
  el._hass = { ...el._hass, states: { ...states, "lock.side_door": { ...states["lock.side_door"], state: "jammed" } } };
  const html = el._dialogHtml();
  assert.equal(html.match(/Side door/g).length, 1);
  assert.match(html, /Jammed/);
});

test("leaving: a door that stops answering on the way holds the alarm back", async () => {
  const { el, calls } = await panel();
  click(el, "plan", "away");
  el._confirm();
  const garage = (state) => ({ ...states, "cover.garage_door": { ...states["cover.garage_door"], state } });
  el._hass = { ...el._hass, states: garage("unavailable") };
  el._planStep(el._model());
  assert.deepEqual(services(calls).map((c) => c.service), ["cover.close_cover"]);
  assert.ok(el._dlg.running);
  el._hass = { ...el._hass, states: garage("closed") };
  el._planStep(el._model());
  assert.equal(services(calls)[1].service, "alarm_control_panel.alarm_arm_away");
});

test("cameras: the HD / SD switch follows what the wall plays, from the first display", async () => {
  const { el, body } = await panel();
  // A Tapo camera, which has a quality select of its own
  const camera = el._inv.cameras[0].camera;
  const select = `select.${camera.split(".")[1]}_stream_quality`;
  const entities = { [camera]: { entity_id: camera, device_id: "d", platform: "tapo_cameras" }, [select]: { entity_id: select, device_id: "d", platform: "tapo_cameras" } };
  el._hass = { ...el._hass, entities, states: { ...el._hass.states, [select]: { entity_id: select, state: "sd", attributes: { options: ["hd", "sd"] } } } };
  body("cameras");
  const wall = { dataset: { keep: "all" }, quality: "sd", setConfig() {} };
  el.shadowRoot.querySelector = (sel) => (sel.startsWith("sp-camera-wall") ? wall : null);
  el.shadowRoot.querySelectorAll = (sel) => (sel === "sp-camera-wall" ? [wall] : []);
  el._feedWalls();
  assert.match(body("cameras"), /aria-checked="true" data-act="quality" data-arg="sd"/);
});

test("the options changed elsewhere: read again while open, no longer once closed", async () => {
  const { el } = await panel();
  let changed;
  let off = 0;
  let read = 0;
  el._load = () => read++;
  const subscribeMessage = async (cb) => {
    changed = cb;
    return () => off++;
  };
  el._hass = { ...el._hass, connection: { subscribeMessage } };
  el._subscribe();
  el._subscribe();
  await new Promise((r) => setTimeout(r, 0));
  changed({});
  assert.equal(read, 1);
  el.disconnectedCallback();
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(off, 1);
});

test("the page is drawn again for its own entities only", async () => {
  const { el } = await panel();
  let drawn = 0;
  el._render = () => drawn++;
  const next = (id, state) => ({ ...el.hass, states: { ...el.hass.states, [id]: { entity_id: id, state, attributes: {} } } });
  el.hass = next("sensor.power", "412");
  assert.equal(drawn, 0);
  el.hass = next("lock.side_door", "unlocked");
  el.hass = next("sensor.hallway_smoke_battery", "9");
  el.hass = next("switch.garden_privacy", "on");
  assert.equal(drawn, 3);
});

test("activity: the days in Home Assistant's time zone, like the clock", async () => {
  const { el, body } = await panel();
  el._hass = { ...el._hass, locale: { ...el._hass.locale, time_zone: "server" }, config: { time_zone: "Pacific/Auckland" } };
  // 21:43 UTC is already the next morning there: the whole evening is today
  const html = body("activity");
  assert.match(html, /Today<\/div><div class="mo" data-moment="lock.front_door@\d+"><button[^>]*><time>10:15/);
  assert.match(html, /Yesterday/);
  // Its week too: midnight there, 11:00 UTC
  assert.equal(new Date(lib.secDayStart(el._hass, NOW)).toISOString(), "2026-12-02T11:00:00.000Z");
});

test("activity: a day of 23 or 25 hours starts at its own midnight", () => {
  const paris = { locale: { time_zone: "server" }, config: { time_zone: "Europe/Paris" } };
  const start = (t) => new Date(lib.secDayStart(paris, Date.parse(t))).toISOString();
  assert.equal(start("2026-03-29T12:00:00Z"), "2026-03-28T23:00:00.000Z");
  assert.equal(start("2026-10-25T12:00:00Z"), "2026-10-24T22:00:00.000Z");
});

const at = (min) => NOW - min * 60000;
const linesOf = (list) => lib.secActivity(lib.secActivitySources(inventory), list.map(([min, entity, state]) => ({ t: at(min), entity, state })));

test("activity: the spans, from the state at the start; unknown, nothing is drawn", () => {
  const spans = (list, before) => lib.secSpans("binary_sensor.front_door", { kind: "door" }, linesOf(list.map(([m, s]) => [m, "binary_sensor.front_door", s])), before, at(100), NOW).map((s) => [(NOW - s.from) / 60000, (NOW - s.to) / 60000]);
  assert.deepEqual(spans([[60, "on"], [50, "off"], [10, "on"]], "off"), [[60, 50], [10, 0]]);
  assert.deepEqual(spans([[50, "off"]], "on"), [[100, 50]]);
  assert.deepEqual(spans([[50, "off"]], undefined), []);
  assert.deepEqual(spans([[60, "on"], [40, "unavailable"], [20, "off"]], "off"), [[60, 40]]);
});

test("activity: the moments: a door and its lock, someone's return, what stays alone", () => {
  const doors = new Map([["lock.front_door", "binary_sensor.front_door"]]);
  const [door, lock] = ["binary_sensor.front_door", "lock.front_door"];
  const of = (list, before) => lib.secMoments(linesOf(list), doors, before).map((m) => [m.kind, m.name, m.lines.length, !!m.open, Math.round(m.lasted / 60000)]);
  assert.deepEqual(of([[28, lock, "unlocked"], [27, door, "on"], [26, door, "off"], [25, lock, "locked"]]), [["opening", "Front door", 4, false, 1]]);
  // Shut much later: the same opening; not shut: still open
  assert.deepEqual(of([[90, door, "on"], [40, door, "off"], [10, door, "on"]]), [["opening", "Front door", 1, true, 0], ["opening", "Front door", 2, false, 50]]);
  // Two who come home, with the door and the alarm; an opening that lasts keeps its own moment
  const home = [[62, door, "on"], [61, door, "off"], [60, "person.sam", "home"], [59, "person.alex", "home"], [58, "alarm_control_panel.home", "disarmed"], [57, "cover.garage_door", "open"]];
  assert.deepEqual(of(home), [["opening", "Garage door", 1, true, 0], ["home", "Sam, Alex", 5, false, 0]]);
  // An alarm that goes off is never put away with someone's move
  assert.equal(of([[60, "person.sam", "home"], [59, "alarm_control_panel.home", "triggered"]]).length, 2);
  // From work to school is not leaving home; a place without knowing where from, neither
  assert.deepEqual(of([[60, "person.sam", "School"]], { "person.sam": "Work" }).map((m) => m[0]), ["one"]);
  assert.deepEqual(of([[60, "person.sam", "Work"]], {}).map((m) => m[0]), ["one"]);
  assert.deepEqual(of([[60, "person.sam", "Work"]], { "person.sam": "home" }).map((m) => m[0]), ["away"]);
});

test("activity: the timeline and its moments, the filters, the week", async () => {
  const { el, body } = await panel();
  const html = body("activity");
  assert.match(html, /The last 24 hours/);
  assert.match(html, /Still open<small class="warn">2</);
  const [, id] = html.match(/data-act="a-bar" data-arg="(binary_sensor\.bathroom_window@\d+)"/);
  click(el, "a-bar", id);
  assert.match(body("activity"), new RegExp(`class="mo on" data-moment="${id}"`));
  assert.match(body("activity"), /class="steps"|aria-expanded="true"/);
  click(el, "filter", "alarm");
  assert.equal(body("activity").match(/class="lane"/g).length, 1);
  click(el, "filter", "all");
  click(el, "hours", "168");
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(body("activity").match(/data-act="a-day"/g).length, 7);
  click(el, "a-day", "2026-11-30");
  assert.match(body("activity"), /<div class="h">Monday/);
});

test("activity: without a line in the logbook, open since its last change and no longer", async () => {
  const id = "binary_sensor.office_window";
  const { el } = await panel({ st: { ...states, [id]: { ...states[id], state: "on", last_changed: new Date(at(5)).toISOString() } } });
  const lane = () => el._lanes(el._model(), at(1440), NOW).find((l) => l.entity === id).spans.map((s) => Math.round((s.to - s.from) / 60000));
  assert.deepEqual(lane(), [5]);
  // The recorder had it open at the start: a restart of Home Assistant changed the date, not the window
  el._before = { ...el._before, [id]: "on" };
  assert.deepEqual(lane(), [1440]);
});

test("activity: the place of people is not on the timeline of the other users when it is hidden", async () => {
  const inv = { ...inventory, settings: { ...inventory.settings, people_admin_only: true } };
  assert.match((await panel({ inv })).body("activity"), /Work/);
  assert.doesNotMatch((await panel({ inv, user: { is_admin: false } })).body("activity"), /Work/);
});

test("leaving: cancelled while closing, the alarm is not armed", async () => {
  const { el, calls } = await panel();
  click(el, "plan", "away");
  el._confirm();
  click(el, "cancel");
  el._hass = { ...el._hass, states: scenarios.closed };
  el._planStep(el._model());
  assert.deepEqual(services(calls).map((c) => c.service), ["cover.close_cover"]);
});

test("an action refused by Home Assistant is said", async () => {
  const { el } = await panel();
  el._hass.callService = async () => {
    throw new Error("no code");
  };
  await el._call("lock", "lock", {});
  assert.equal(el.events.at(-1).detail.message, "Error: no code");
});

test("a panel for administrators only says so", async () => {
  const { body } = await panel({
    answers: {
      "security_panel/inventory": () => {
        throw Object.assign(new Error("Unauthorized"), { code: "unauthorized" });
      },
    },
  });
  assert.match(body("overview"), /for administrators/);
});

/** The scene of a tab, in a home where all is well but for `more`. */
const scene = (tab, more = {}) => lib.secSceneSvg({ night: false, tab, tone: "ok", locked: true, nodes: {}, alert: null, triggered: false, screen: "OK", cameras: [], doorbell: false, ...more });

test("scene: one picture per tab, the shield when there is nothing to draw", () => {
  const nodes = { door: "ok", window: "ok" };
  const drawn = ["overview", "sensors", "cameras", "alarm", "activity", "settings"].map((tab) => scene(tab, { nodes, cameras: [true] }));
  assert.equal(new Set(drawn).size, 6);
  for (const svg of drawn) assert.doesNotMatch(svg, /undefined|NaN|\[object/);
  assert.match(scene("sensors"), /class="shield ok"/);
});

test("scene: each thing in the state it has now", () => {
  const sensors = (nodes) => scene("sensors", { nodes });
  assert.notEqual(sensors({ window: "ok" }), sensors({ window: "warn" }));
  assert.notEqual(sensors({ garage: "ok" }), sensors({ garage: "warn" }));
  assert.ok(sensors({ window: "ok", leak: "ok" }).length > sensors({ window: "ok" }).length);
  // A picture for each camera that films, none for one that is offline
  assert.equal(scene("cameras", { cameras: [true, false, true] }).match(/class="led"/g).length, 2);
  assert.match(scene("overview", { tone: "bad", triggered: true }), /class="flash"/);
  assert.doesNotMatch(scene("overview"), /class="flash"/);
});

test("top bar: the picture of the tab shown, with what is open and what rings", async () => {
  const { el } = await panel();
  const banner = (tab) => {
    el._tab = tab;
    return el._bannerHtml(el._model());
  };
  assert.match(banner("overview"), /class="shield warn"/);
  assert.doesNotMatch(banner("sensors"), /class="shield/);
  const alarm = await panel({ st: scenarios.alarm });
  assert.match(alarm.el._bannerHtml(alarm.el._model()), /class="flash"/);
});

test("durations in words", () => {
  assert.equal(lib.secDuration("en", 38 * 60000), "38 min");
  assert.equal(lib.secDuration("en", 84 * 60000), "1 hr 24 min");
  assert.equal(lib.secDuration("en", 3 * 86400000), "3 days");
});

test("phones: the header is drawn up to the screen's edges, taller when chosen", () => {
  const set = {};
  const host = (width) => ({ clientWidth: width, parentElement: {}, style: { setProperty: (k, v) => { set[k] = v; } }, toggleAttribute: (k, v) => { set[k] = v; } });
  const before = globalThis.getComputedStyle;
  globalThis.getComputedStyle = () => ({ paddingTop: "47px", paddingRight: "84px", paddingLeft: "0px" });
  try {
    lib.secPhone(host(382), "tall");
    assert.deepEqual(set, { "--ph-t": "47px", "--ph-r": "84px", "--ph-l": "0px", "ph-tall": true });
    lib.secPhone(host(382), "normal");
    assert.equal(set["ph-tall"], false);
    lib.secPhone(host(1200), "tall");
    assert.equal(set["ph-tall"], false);
  } finally {
    globalThis.getComputedStyle = before;
  }
});

/** A camera wall fed with `cams`, and one of its tiles, without a page. */
const wall = (cam, { full = false, st = {}, config = {} } = {}) => {
  const Wall = defined_elements.get("sp-camera-wall");
  const el = Object.create(Wall.prototype);
  const calls = [];
  const log = [];
  const tile = { _cam: cam, _hd: false, _stream: {}, classList: { contains: () => false, remove() {} }, querySelector: () => null };
  Object.assign(el, { _config: { fullscreen_quality: "hd", ...config }, _hass: { states: st, callService: async (_domain, _service, data) => calls.push([data.entity_id, data.option]) } });
  el._fullscreen = () => full;
  el._frigateSource = (_cam, hd) => (hd ? "main" : "sub");
  el._toggleFullscreen = () => log.push("full");
  el._syncTiles = () => {};
  tile._zoom = { moved: false, toggle: (x, y) => log.push(["zoom", x, y]) };
  return { el, tile, calls, log, set: (v) => { full = v; } };
};

test("cameras: fullscreen in HD, its own switch, and the panel's stream on the way out", () => {
  const { el, tile, set } = wall({ camera: "camera.a_hd", sd: "camera.a_sd" });
  el._pickStream(tile);
  assert.equal(tile._entity, "camera.a_sd");
  set(true);
  el._pickStream(tile, true);
  assert.deepEqual([tile._entity, tile._stream.frigate, tile._keepSound], ["camera.a_hd", "main", true]);
  el._pickQuality(tile, "sd");
  assert.equal(tile._entity, "camera.a_sd");
  set(false);
  tile._pick = null;
  el._pickStream(tile, true);
  assert.equal(tile._entity, "camera.a_sd");
});

test("cameras: a camera with a quality select of its own gets it back after fullscreen", () => {
  const id = "select.a_stream_quality";
  const { el, tile, calls } = wall({ camera: "camera.a", quality: id }, { full: true, st: { [id]: { state: "sd" } } });
  el._fullQuality(tile, true);
  el._fullQuality(tile, true);
  el._fullQuality(tile, false);
  el._fullQuality(tile, false);
  assert.deepEqual(calls, [[id, "hd"], [id, "sd"]]);
  // Already in HD, or unavailable: left alone
  for (const state of ["hd", "unavailable"]) {
    const w = wall({ camera: "camera.a", quality: id }, { full: true, st: { [id]: { state } } });
    w.el._fullQuality(w.tile, true);
    w.el._fullQuality(w.tile, false);
    assert.deepEqual(w.calls, []);
  }
});

test("cameras: one tap opens fullscreen, two zoom in, the end of a drag does nothing, the keyboard does not wait", async () => {
  const { el, tile, log } = wall({ camera: "camera.a" });
  const tap = (detail = 1) => el._tapImage(tile, { type: "click", detail, clientX: 3, clientY: 4 });
  const later = () => new Promise((r) => setTimeout(r, 320));
  tap();
  assert.deepEqual(log, []);
  await later();
  tap();
  tap(2);
  await later();
  assert.deepEqual(log.splice(0), ["full", ["zoom", 3, 4]]);
  tile._zoom.moved = true;
  tap();
  await later();
  assert.deepEqual(log, []);
  tap(0);
  assert.deepEqual(log, ["full"]);
});

test("zoom: on the point tapped, never a gap at the edges, five times at most, and back", () => {
  const box = { offsetLeft: 0, offsetTop: 0, offsetWidth: 400, offsetHeight: 200, style: {} };
  const tile = { addEventListener() {}, clientWidth: 400, clientHeight: 200, classList: { toggle() {}, add() {}, remove() {} }, getBoundingClientRect: () => ({ left: 0, top: 0 }) };
  let shown;
  const zoom = new lib.HcTileZoom(tile, box, { full: () => false, changed: (k) => { shown = k; }, gesture() {} });
  zoom.toggle(0, 0);
  assert.equal(box.style.transform, "translate(0.00px, 0.00px) scale(2.5000)");
  zoom._zoomAt(9, 400, 200);
  assert.equal(shown, 5);
  zoom._pan(-9999, -9999);
  assert.equal(box.style.transform, "translate(-1600.00px, -800.00px) scale(5.0000)");
  zoom.toggle(10, 10);
  assert.deepEqual([shown, box.style.transform], [1, ""]);
});

test("cameras: Events with Frigate cameras, Recordings with a folder, nothing to choose without them", async () => {
  const plainHome = await panel();
  assert.doesNotMatch(plainHome.body("cameras"), /data-act="view"/);
  // (the day of the mock home, not today)
  const answers = { "frigate/events/get": (msg) => mockWS({ ...msg, after: 0 }), "media_source/browse_media": mockWS };
  const { el, calls, body } = await panel({ inv: filmed, st: scenarios.filmed, answers });
  el._tab = "cameras";
  el._feedView();
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(calls.filter((c) => c.type === "frigate/events/get").length, 1);
  assert.match(body("cameras"), /aria-pressed="true" data-act="view" data-arg="live">Live<.*Events · 6<.*Recordings</);
  assert.match(body("cameras"), /<sp-camera-wall/);
  el._feedView();
  assert.equal(calls.filter((c) => c.type === "frigate/events/get").length, 1, "not asked again at once");
  click(el, "view", "events");
  assert.match(body("cameras"), /<sp-frigate-timeline data-keep/);
  assert.deepEqual(el._walls, {}, "no camera plays behind");
  click(el, "view", "recordings");
  assert.match(body("cameras"), /<sp-recordings data-keep/);
  // The folder taken away while it is shown: back to live
  el._inv = inventory;
  el._hass = { ...el._hass, states };
  assert.match(body("cameras"), /<sp-camera-wall/);
});

test("settings: the folders of the recordings, but for the Tapo cameras, and the fading of what is over the images", async () => {
  const { el, calls, body } = await panel({ inv: { ...filmed, settings: { ...filmed.settings, recordings: { "camera.front_door": '"><img src=x>' } } } });
  el._hass = { ...el._hass, entities: { "camera.garden": { entity_id: "camera.garden", platform: "tapo_cameras", device_id: "g" } }, devices: { g: { primary_config_entry: "E" } } };
  const html = body("settings");
  assert.deepEqual([...html.matchAll(/data-recordings="([^"]+)"/g)].map((m) => m[1]), ["camera.driveway", "camera.front_door"]);
  assert.doesNotMatch(html, /<img src=x/);
  el._onChange({ composedPath: () => [{ dataset: { recordings: "camera.driveway" }, value: " /media/drive " }] });
  assert.equal(calls.at(-1).recordings["camera.driveway"], "/media/drive");
  click(el, "overlay", "5");
  assert.equal(calls.at(-1).overlay_timeout, 5);
  body("overview");
  assert.equal(el._walls.main.overlay_timeout, 5);
});

test("settings: the player and the SD stream of the Frigate cameras, given to every wall; nothing without Frigate", async () => {
  const { el, calls, body } = await panel({ inv: filmed, st: scenarios.filmed });
  const wall = () => el._walls.all.frigate;
  const source = (hd) => {
    const cam = lib.hcCamera(el._hass, "camera.front_door", 0, lib.hcFrigateConf({ frigate: wall() }));
    return defined_elements.get("sp-camera-wall").prototype._frigateSource(cam, hd)?.stream ?? null;
  };
  assert.match(body("settings"), /data-arg="auto" aria-pressed="true"/);
  body("cameras");
  assert.deepEqual([source(true), source(false)], [null, "front_door_sub"]);
  click(el, "frigate-player", "frigate");
  assert.equal(calls.at(-1).frigate_player, "frigate");
  el._onChange({ composedPath: () => [{ dataset: { frigateSd: "1" }, value: ' {camera}_low"><img src=x> ' }] });
  assert.equal(calls.at(-1).frigate_sd_stream, '{camera}_low"><img src=x>');
  assert.doesNotMatch(body("settings"), /<img src=x/);
  el._onChange({ composedPath: () => [{ dataset: { frigateSd: "1" }, value: "{camera}_low" }] });
  assert.match(body("cameras"), /data-act="quality"/);
  assert.deepEqual([source(true), source(false)], ["front_door", "front_door_low"]);
  body("overview");
  for (const w of Object.values(el._walls)) assert.deepEqual(w.frigate, { player: "frigate", sd_stream: "{camera}_low" });
  // Home Assistant's player only: no SD stream of Frigate, so no HD / SD for it
  click(el, "frigate-player", "home_assistant");
  assert.doesNotMatch(body("settings"), /data-frigate-sd/);
  body("cameras");
  assert.deepEqual([source(true), source(false)], [null, null]);
  const none = await panel();
  assert.doesNotMatch(none.body("settings"), /frigate-player/);
});

test("cameras: what is over the images fades out, and the tap that brings it back does nothing else", async () => {
  const classes = new Set();
  const on = {};
  const tile = { addEventListener: (type, fn) => { on[type] = fn; }, classList: { add: (...c) => { for (const x of c) classes.add(x); }, remove: (c) => classes.delete(c), contains: (c) => classes.has(c) } };
  let after = 10;
  const idle = new lib.HcTileIdle(tile, { after: () => after, busy: () => false });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  idle.wake();
  await wait(25);
  assert.deepEqual([...classes].sort(), ["idle", "locked"]);
  on.pointerdown({ type: "pointerdown", pointerType: "touch" });
  assert.deepEqual([idle.revealed, classes.has("idle"), classes.has("locked")], [true, false, true], "shown, not to be pressed yet");
  const { el, tile: t, log } = wall({ camera: "camera.a" });
  el._tapImage(t, { type: "click", detail: 1 }, true);
  await wait(320);
  assert.deepEqual(log, []);
  after = 0;
  idle.stop();
  idle.wake();
  await wait(20);
  assert.equal(classes.size, 0, "never, by default");
});

test("events: one request per Frigate, the latest first, a failed one gives none; objects by group, named", async () => {
  const asked = [];
  const callWS = async (msg) => {
    asked.push(msg);
    if (msg.instance_id === "broken") throw new Error("unknown instance");
    return msg.instance_id === "nas" ? JSON.stringify([{ id: "n", start_time: 300 }]) : [{ id: "a", start_time: 100 }, { id: "b", start_time: 500 }];
  };
  const events = await lib.hcFetchEvents({ callWS }, [{ name: "door", instance: "frigate" }, { name: "drive", instance: "frigate" }, { name: "garden", instance: "nas" }, { name: "attic", instance: "broken" }], { after: 50.7 });
  assert.deepEqual(events.map((e) => [e.id, e.instance]), [["b", "frigate"], ["n", "nas"], ["a", "frigate"]]);
  assert.deepEqual([asked.length, asked[0].cameras, asked[0].after], [3, ["door", "drive"], 50]);
  assert.deepEqual(["person", "dog", "car", "garbage_can"].map(lib.hcLabelGroup), ["person", "animal", "vehicle", "other"]);
  const t = (key) => lib.SECURITY_PANEL_EN[key] ?? key;
  assert.deepEqual([lib.hcLabelName(t, "dog"), lib.hcLabelName(t, "garbage_can")], ["Dog", "Garbage can"]);
  assert.equal(lib.hcDuration("en", t, { start_time: 0 }), "in progress");
});

test("overview: every camera when chosen, the small ones in their light stream; three by default", async () => {
  const { el, calls, body } = await panel({ inv: many, st: scenarios.many });
  body("overview");
  assert.deepEqual([el._walls.main.cameras.length, el._walls.more.cameras.length, el._walls.more.columns], [1, 10, 3]);
  assert.deepEqual([el._walls.main.quality, el._walls.more.quality], [undefined, "sd"]);
  assert.match(body("settings"), /data-act="shown" data-arg="1" aria-pressed="true"/);
  click(el, "shown", "0");
  assert.equal(calls.at(-1).overview_all, false);
  body("overview");
  assert.deepEqual([el._walls.more.cameras.length, el._walls.more.quality], [2, undefined]);
  // Three cameras: nothing to choose
  const few = await panel();
  assert.doesNotMatch(few.body("settings"), /data-act="shown"/);
});

test("cameras: all in fullscreen from two cameras on, as many columns as make them the largest", async () => {
  const { body } = await panel();
  assert.match(body("cameras"), /data-act="wall"/);
  const one = await panel({ inv: { ...inventory, cameras: inventory.cameras.slice(0, 1) } });
  assert.doesNotMatch(one.body("cameras"), /data-act="wall"/);
  assert.deepEqual([[1920, 1080, 11], [1920, 1080, 4], [390, 844, 11], [390, 844, 2], [1920, 1080, 1]].map((a) => lib.hcWallColumns(...a)), [4, 2, 2, 1, 1]);
});

test("recordings: from every camera to one, at the same moment", async () => {
  const { el, calls, body } = await panel({ inv: many, st: scenarios.many });
  const heard = {};
  el.shadowRoot.addEventListener = (type, fn) => { heard[type] = fn; };
  el._tab = "cameras";
  el._view = "recordings";
  el._heard = false;
  el._feedView();
  assert.match(body("cameras"), /<sp-recordings data-keep/);
  // A button of the player is not one of the panel's
  el._onClick({ composedPath: () => [{ dataset: { act: "shown", arg: "0" } }, { nodeName: "SP-RECORDINGS" }] });
  assert.ok(!calls.some((c) => c.type === "security_panel/update_settings"));
  heard["sp-recordings-all"]();
  assert.match(body("cameras"), /<sp-recordings-all data-keep/);
  heard["sp-recordings-camera"]({ detail: { key: "camera.gate", day: "2026-12-02", at: 5 } });
  assert.match(body("cameras"), /<sp-recordings data-keep/);
  const opened = [];
  el.shadowRoot.querySelector = (sel) => (sel.startsWith("sp-recordings") ? { setup() {}, open: (v) => opened.push(v) } : null);
  el._feedView();
  el._feedView();
  assert.deepEqual(opened, [{ key: "camera.gate", day: "2026-12-02", at: 5 }], "once");
});

test("recordings for administrators only: no view for the others", async () => {
  const inv = { ...filmed, settings: { ...filmed.settings, recordings_admin_only: true } };
  const admin = await panel({ inv, st: scenarios.filmed });
  assert.match(admin.body("cameras"), /data-arg="recordings"/);
  assert.match(admin.body("settings"), /data-set="recordings_admin_only" checked/);
  const other = await panel({ inv, st: scenarios.filmed });
  other.el._hass = { ...other.el._hass, user: { is_admin: false } };
  assert.doesNotMatch(other.body("cameras"), /data-arg="recordings"/);
});

test("location of people for administrators only: home or away for the others, without a click", async () => {
  const inv = { ...inventory, settings: { ...inventory.settings, people_admin_only: true } };
  const st = { ...states, "person.robin": { ...states["person.robin"], state: "Work" } };
  const people = (p) => p.body("overview").split('class="tiles p"')[1].split('class="c ')[0];
  const admin = await panel({ inv, st });
  assert.match(admin.body("settings"), /data-set="people_admin_only" checked/);
  assert.match(people(admin), /data-act="more" data-arg="person.robin".*Work/s);
  const other = await panel({ inv, st, user: { is_admin: false } });
  assert.doesNotMatch(people(other), /data-act|Work/);
  assert.match(people(other), /Robin<\/b><span>Away/);
  // Off, as before: every user opens them
  assert.match(people(await panel({ st, user: { is_admin: false } })), /data-act="more" data-arg="person.robin"/);
});

test("a person's place without its name", () => {
  assert.deepEqual(["home", "not_home", "Work", "unavailable", "unknown"].map(lib.secHomeOrAway), ["home", "not_home", "not_home", "unavailable", "unknown"]);
});

test("the tabs: what is looked at first, what is set up last", () => {
  assert.deepEqual(lib.SECURITY_TABS, ["overview", "cameras", "sensors", "activity", "alarm", "settings"]);
});

test("while Frigate is unavailable, its native camera plays in its place, under the same name", () => {
  const hass = {
    entities: {
      "camera.door": { entity_id: "camera.door", platform: "frigate", area_id: "hall" },
      "camera.tapo": { entity_id: "camera.tapo", platform: "tapo_cameras", area_id: "hall" },
    },
    devices: {},
    states: {
      "camera.door": { state: "unavailable", attributes: { friendly_name: "Door" } },
      "camera.tapo": { state: "idle", attributes: { friendly_name: "Tapo" } },
    },
  };
  const fc = lib.hcFrigateConf({ frigate: { player: "frigate" } });
  const read = () => {
    const c = lib.hcCamera(hass, { camera: "camera.door", sd: "camera.door_sd" }, 0, fc);
    return [c.key, c.name, c.camera, c.sd, c.down, c.player, c.sdStream];
  };
  assert.deepEqual(read(), ["door", "Door", "camera.tapo", null, true, "home_assistant", null]);
  hass.states["camera.tapo"].state = "unavailable";
  assert.deepEqual(read().slice(2, 5), ["camera.door", "camera.door_sd", true], "neither: Frigate's, said unavailable");
  hass.states["camera.tapo"].state = "idle";
  hass.states["camera.door"].state = "streaming";
  assert.deepEqual(read().slice(2, 6), ["camera.door", "camera.door_sd", false, "frigate"]);
});

test("Frigate unavailable: its native camera is found all the same, its sensors watch, and a stream is not played twice", () => {
  const entity = (id, platform, name, extra = {}) => ({ entity_id: id, platform, name, area_id: "hall", ...extra });
  const home = (state) => ({
    devices: {},
    entities: {
      "camera.gate": entity("camera.gate", "frigate", "Gate"),
      "camera.tapo": entity("camera.tapo", "tapo_cameras", "Tapo hall", { device_id: "t" }),
      "binary_sensor.tapo_motion": entity("binary_sensor.tapo_motion", "tapo_cameras", null, { device_id: "t" }),
      "camera.other": entity("camera.other", "reolink", "Other"),
    },
    states: {
      "camera.gate": { state, attributes: state === "unavailable" ? {} : { camera_name: "tapo_hall", client_id: "frigate" } },
      "camera.tapo": { state: "idle", attributes: {} },
      "camera.other": { state: "idle", attributes: {} },
      "binary_sensor.tapo_motion": { state: "on", attributes: { device_class: "motion" } },
      "binary_sensor.gate_motion": { state, attributes: { device_class: "motion" } },
    },
  });
  const read = (hass, cam = "camera.gate", listed) => lib.hcCamera(hass, cam, 0, undefined, listed);
  // Opened while Frigate is down, nothing to tell by: not said missing for good, found once it is back
  const hass = home("unavailable");
  assert.equal(read(hass).camera, "camera.gate");
  hass.states = home("streaming").states;
  assert.deepEqual([read(hass).camera, read(hass).native], ["camera.gate", "camera.tapo"]);
  // Down again, another registry: the pair is remembered
  const down = home("unavailable");
  assert.equal(read(down).camera, "camera.tapo");
  // The motion sensor given (the panel's) went with Frigate
  const given = { camera: "camera.gate", motion: ["binary_sensor.gate_motion"] };
  assert.deepEqual([...read(down, given).motion], ["binary_sensor.tapo_motion"]);
  assert.deepEqual([...read(down, { ...given, motion: false }).motion], []);
  assert.deepEqual([...read(home("streaming"), given).motion], ["binary_sensor.gate_motion"]);
  // Its native camera is shown beside it
  const both = read(down, "camera.gate", new Set(["camera.gate", "camera.tapo"]));
  assert.deepEqual([both.camera, both.down], ["camera.gate", true]);
});

test("a dual lens camera counts as one: named after the camera, both its lenses given to its wall", async () => {
  const { el, body } = await panel({ inv: lens, st: scenarios.lens });
  Object.assign(el._hass, { entities: lensEntities, devices: { garden_camera: { primary_config_entry: "tapo" } } });
  const model = el._model();
  assert.deepEqual(model.cameras.map((c) => [c.camera, c.second?.camera]), [["camera.driveway", undefined], ["camera.front_door", undefined], ["camera.garden", "camera.garden_telephoto"]]);
  body("overview");
  assert.deepEqual(onOverview(el), [["driveway"], ["front_door", "garden", "garden_telephoto"]]);
  body("cameras");
  assert.equal(el._walls.all.cameras.length, 4);
  assert.doesNotMatch(body("settings"), /garden_telephoto/, "one place on the overview, one memory card");
});

test("Reolink FR: localized streams, dual-lens, auto_tracking, cry and private camera not offline", async () => {
  const plain = (v) => JSON.parse(JSON.stringify(v));
  const reg = {
    "camera.salon_net": ["salon", "main"],
    "camera.salon_fluide": ["salon", "sub"],
    "camera.salon_equilibre": ["salon", "ext"],
    "camera.salon_instantanes_net": ["salon", "snapshots_main"],
    "switch.salon_suivi_automatique": ["salon", "auto_tracking"],
    "binary_sensor.salon_pleurs_de_bebe": ["salon", "cry"],
    "switch.salon_notifications_push": ["salon", "push_notifications"],
    "switch.salon_mode_prive": ["salon", "privacy_mode"],
    "camera.jardin_net": ["jardin", "main_lens_0"],
    "camera.jardin_fluide": ["jardin", "sub_lens_0"],
    "camera.jardin_net_2": ["jardin", "main_lens_1"],
    "camera.jardin_fluide_2": ["jardin", "sub_lens_1"],
    "camera.jardin_instantanes_net": ["jardin", "snapshots_main_lens_0"],
    "light.jardin_projecteur": ["jardin", "floodlight"],
    "siren.jardin_sirene": ["jardin", "siren"],
    "switch.jardin_suivi_automatique": ["jardin", "auto_tracking"],
    "switch.jardin_notifications_push": ["jardin", "push_notifications"],
  };
  const hass = {
    devices: { salon: { name: "Salon" }, jardin: { name: "Jardin" } },
    entities: Object.fromEntries(Object.entries(reg).map(([id, [device_id, translation_key]]) => [id, { entity_id: id, device_id, platform: "reolink", translation_key }])),
    states: Object.fromEntries(Object.keys(reg).map((id) => [id, { state: "idle", attributes: { supported_features: 2 } }])),
  };
  const salon = lib.hcCamera(hass, "camera.salon_net", 0);
  assert.equal(salon.sd, "camera.salon_fluide");
  assert.equal(salon.track, "switch.salon_suivi_automatique");
  assert.deepEqual(plain(salon.sound), ["binary_sensor.salon_pleurs_de_bebe"]);
  assert.equal(lib.hcSoundKind(hass, "binary_sensor.salon_pleurs_de_bebe"), "baby_cry");
  assert.equal(salon.notify, null, "the switch of the Reolink app's own alerts is not offered");
  assert.equal(lib.hcStreamRank("camera.jardin_ext"), null);
  assert.equal(lib.hcStreamRank("camera.salon_equilibre", "ext"), 2);

  const l0 = lib.hcCamera(hass, "camera.jardin_net", 0);
  const l1 = lib.hcCamera(hass, "camera.jardin_net_2", 1);
  assert.equal(l0.sd, "camera.jardin_fluide");
  assert.equal(l1.sd, "camera.jardin_fluide_2");
  const [paired, ...rest] = lib.hcPairLenses(hass, [l1, l0]);
  assert.equal(rest.length, 0);
  assert.deepEqual(plain(paired.lenses.map((c) => c.camera)), ["camera.jardin_net", "camera.jardin_net_2"]);
  assert.equal(paired.light, "light.jardin_projecteur");
  assert.equal(paired.notify, null);

  // Reolink marks camera entities unavailable while privacy_mode is on: do not count it as offline
  const st = {
    ...states,
    "camera.garden": { ...states["camera.garden"], state: "unavailable" },
    "switch.garden_privacy": { ...states["switch.garden_privacy"], state: "on" },
  };
  const p = await panel({ st });
  assert.equal(p.el._model().cameras.find((c) => c.camera === "camera.garden").private, true);
  const fam = p.el._families(p.el._model()).join("");
  assert.doesNotMatch(fam, /1 offline/);
  assert.match(fam, /2 online/, "private: no fault, but not said online");
  // Truly offline (privacy off + camera unavailable) still warns
  const pOff = await panel({ st: { ...st, "switch.garden_privacy": { ...states["switch.garden_privacy"], state: "off" } } });
  assert.match(pOff.el._families(pOff.el._model()).join(""), /1 offline/);
});

test("two cameras of one device with the same translation keys: each keeps its own SD stream", () => {
  const reg = { "camera.gate_main": "main", "camera.gate_sub": "sub", "camera.yard_main": "main", "camera.yard_sub": "sub" };
  const hass = {
    entities: Object.fromEntries(Object.entries(reg).map(([id, translation_key]) => [id, { entity_id: id, device_id: "nvr", translation_key }])),
    states: Object.fromEntries(Object.keys(reg).map((id) => [id, { state: "idle", attributes: {} }])),
  };
  assert.equal(lib.hcCamera(hass, "camera.gate_main", 0).sd, "camera.gate_sub");
  assert.equal(lib.hcCamera(hass, "camera.yard_main", 0).sd, "camera.yard_sub");
});

test("a translation key that names no stream, or a snapshot's, shared on the device: the streams are still paired", () => {
  const reg = { "camera.salon_net": "main", "camera.salon_fluide": "sub", "camera.salon_a": "snapshots_main", "camera.salon_b": "snapshots_main", "camera.salon_c": "camera", "camera.salon_d": "camera" };
  const hass = {
    entities: Object.fromEntries(Object.entries(reg).map(([id, translation_key]) => [id, { entity_id: id, device_id: "salon", translation_key }])),
    states: Object.fromEntries(Object.keys(reg).map((id) => [id, { state: "idle", attributes: {} }])),
  };
  assert.equal(lib.hcCamera(hass, "camera.salon_net", 0).sd, "camera.salon_fluide");
});

test("Reolink storage discovery passes sensor to hcRecSources", () => {
  const ent = (id, key) => ({ entity_id: id, device_id: "d", platform: "reolink", translation_key: key });
  const hass = {
    devices: { d: { name: "Door", primary_config_entry: "e1" } },
    entities: {
      "camera.door": ent("camera.door", "main"),
      "sensor.door_sd_storage": ent("sensor.door_sd_storage", "sd_storage"),
    },
    states: {
      "camera.door": { entity_id: "camera.door", state: "idle", attributes: {} },
      "sensor.door_sd_storage": { entity_id: "sensor.door_sd_storage", state: "78", attributes: { unit_of_measurement: "%" } },
    },
  };
  const cam = lib.hcCamera(hass, "camera.door", 0);
  assert.equal(lib.hcStorage(hass, {}, "camera.door"), "sensor.door_sd_storage");
  assert.equal(lib.hcStorage(hass, { storage: false }, "camera.door"), null);
  assert.equal(cam.storage, "sensor.door_sd_storage");
  const [src] = lib.hcRecSources(hass, [{ key: "door", name: "Door", storage: cam.storage, recordings: { path: "media-source://reolink/RES|e1|0|sub" } }], () => {});
  assert.equal(src.storage, "sensor.door_sd_storage");
});

test("Reolink Lot 3-4: visitor doorbell, sleeping battery camera, guard, patrol, AI zones, charging and manual record", async () => {
  const bellInv = {
    alarms: [],
    locks: [],
    openings: [],
    detectors: [],
    people: [],
    cameras: [
      { camera: "camera.argus", name: "Argus", area: "Garden", sd: null, privacy: null, ptz: null, motion: [], battery: "sensor.argus_battery", sleep: "binary_sensor.argus_sleep" },
    ],
    doorbells: [
      { entity: "binary_sensor.doorbell_visitor", name: "Front bell", area: "Entry", kind: "doorbell" },
    ],
  };
  const bellStates = {
    "camera.argus": { state: "unavailable", attributes: {} },
    "sensor.argus_battery": { state: "15", attributes: { device_class: "battery", unit_of_measurement: "%" } },
    "binary_sensor.argus_sleep": { state: "on", attributes: {} },
    "binary_sensor.doorbell_visitor": { state: "off", attributes: {} },
  };
  const sources = lib.secActivitySources(bellInv);
  const rows = lib.secActivity(sources, [
    { t: 1000, entity: "binary_sensor.doorbell_visitor", state: "off" },
    { t: 2000, entity: "binary_sensor.doorbell_visitor", state: "on" },
    { t: 3000, entity: "binary_sensor.doorbell_visitor", state: "off" },
    { t: 4000, entity: "binary_sensor.doorbell_visitor", state: "on" },
  ]);
  assert.deepEqual(rows.map((r) => [r.t, r.key]), [[4000, "e_rang"], [2000, "e_rang"]]);
  assert.equal(lib.secSummary(rows, []).rang, 2);

  const { el, body } = await panel({ inv: bellInv, st: bellStates });
  const m = el._model();
  assert.equal(m.cameras[0].online, false);
  assert.equal(m.cameras[0].asleep, true);
  assert.match(el._families(m).join(""), /0 online/);
  assert.match(body("overview"), /Argus · Battery 15 %/);

  // panel.hass watches controls_from, battery and sleep entities
  const batInv = {
    ...inventory,
    cameras: [{ ...inventory.cameras[0], controls_from: "camera.native", battery: "sensor.cam_bat", sleep: "binary_sensor.cam_sleep" }],
  };
  const pBat = await panel({ inv: batInv });
  let drawn = 0;
  pBat.el._render = () => drawn++;
  const next = (id, state) => ({ ...pBat.el.hass, states: { ...pBat.el.hass.states, [id]: { entity_id: id, state, attributes: {} } } });
  pBat.el.hass = next("camera.native", "idle");
  pBat.el.hass = next("sensor.cam_bat", "12");
  pBat.el.hass = next("binary_sensor.cam_sleep", "on");
  assert.equal(drawn, 3);

  // Dual-lens camera propagates asleep only when neither lens is online
  const pPair = await panel({ inv: lens, st: scenarios.lens });
  Object.assign(pPair.el._hass, { entities: lensEntities, devices: { garden_camera: { primary_config_entry: "tapo" } } });
  const paired = pPair.el._pairLenses([
    { ...inventory.cameras[2], online: false, private: false, asleep: true },
    { ...inventory.cameras[2], camera: "camera.garden_telephoto", online: false, private: false, asleep: false },
  ]).find((c) => c.camera === "camera.garden");
  assert.equal(paired.asleep, true);
  const pairedAwake = pPair.el._pairLenses([
    { ...inventory.cameras[2], online: false, private: false, asleep: true },
    { ...inventory.cameras[2], camera: "camera.garden_telephoto", online: true, private: false, asleep: false },
  ]).find((c) => c.camera === "camera.garden");
  assert.equal(pairedAwake.asleep, false);

  const reg = {
    "camera.gate": { translation_key: "main" },
    "button.gate_ptz_left": { translation_key: "ptz_left" },
    "button.gate_ptz_stop": { translation_key: "ptz_stop" },
    "button.gate_guard_go_to": { translation_key: "guard_go_to" },
    "switch.gate_ptz_patrol": { translation_key: "ptz_patrol" },
    "switch.gate_manual_record": { translation_key: "manual_record" },
    "binary_sensor.gate_visitor": { translation_key: "visitor" },
    "binary_sensor.gate_motion": { translation_key: "motion" },
    "binary_sensor.gate_intrusion_person": { translation_key: "intrusion_person" },
    "binary_sensor.gate_intrusion_person_2": { translation_key: "intrusion_person_2" },
    "binary_sensor.gate_crossline_vehicle_3": { translation_key: "crossline_vehicle_3" },
    "binary_sensor.gate_linger_dog_cat_1": { translation_key: "linger_dog_cat_1" },
    "binary_sensor.gate_package": { translation_key: "package" },
    "select.gate_play_quick_reply_message": { translation_key: "play_quick_reply_message" },
    "sensor.gate_battery": { translation_key: "battery" },
    "sensor.gate_battery_state": { translation_key: "battery_state" },
    "binary_sensor.gate_sleep": { translation_key: "sleep" },
  };
  const hass = {
    entities: Object.fromEntries(Object.entries(reg).map(([id, e]) => [id, { entity_id: id, device_id: "g", platform: "reolink", ...e }])),
    states: Object.fromEntries(Object.keys(reg).map((id) => [id, { state: id === "sensor.gate_battery" ? "12" : id === "sensor.gate_battery_state" ? "charging" : "off", attributes: id === "sensor.gate_battery" ? { device_class: "battery" } : id.startsWith("binary_sensor.") ? { device_class: "motion" } : {} }])),
  };
  const cam = lib.hcCamera(hass, "camera.gate", 0);
  assert.equal(cam.ptz.guard, "button.gate_guard_go_to");
  assert.equal(cam.ptz.patrol, "switch.gate_ptz_patrol");
  assert.equal(cam.mrec, "switch.gate_manual_record");
  assert.equal(cam.batteryState, "sensor.gate_battery_state");
  assert.deepEqual(
    [...lib.hcDetect(hass, {}, "camera.gate")],
    [
      "binary_sensor.gate_visitor",
      "binary_sensor.gate_intrusion_person",
      "binary_sensor.gate_intrusion_person_2",
      "binary_sensor.gate_crossline_vehicle_3",
      "binary_sensor.gate_linger_dog_cat_1",
      "binary_sensor.gate_package",
    ],
  );
  assert.equal(lib.hcDetectKind(hass, "binary_sensor.gate_visitor"), "visitor");
  assert.equal(lib.hcDetectKind(hass, "binary_sensor.gate_intrusion_person"), "intrusion");
  assert.equal(lib.hcDetectKind(hass, "binary_sensor.gate_intrusion_person_2"), "intrusion");
  assert.equal(lib.hcDetectKind(hass, "binary_sensor.gate_crossline_vehicle_3"), "crossline");
  assert.equal(lib.hcDetectKind(hass, "binary_sensor.gate_linger_dog_cat_1"), "linger");
  assert.equal(lib.hcDetectKind(hass, "binary_sensor.gate_package"), "package");
  assert.equal(lib.hcReply(hass, {}, "camera.gate"), "select.gate_play_quick_reply_message");
  assert.equal(lib.hcBattery(hass, {}, "camera.gate"), "sensor.gate_battery");
  assert.equal(lib.hcBatteryState(hass, {}, "camera.gate"), "sensor.gate_battery_state");
  assert.equal(lib.hcBatteryState(hass, { battery_state: false }, "camera.gate"), null);
  assert.equal(lib.hcManualRecord(hass, {}, "camera.gate"), "switch.gate_manual_record");
  assert.equal(lib.hcManualRecord(hass, { manual_record: false }, "camera.gate"), null);
  assert.equal(lib.hcSleep(hass, {}, "camera.gate"), "binary_sensor.gate_sleep");
});

test("Reolink Lot 5-6: day/night, floodlight mode, AI sub-types, pre-siren, weak Wi-Fi, auto quick reply and doorbell chime", () => {
  const reg = {
    "camera.yard": { translation_key: "main" },
    "select.yard_day_night_mode": { translation_key: "day_night_mode" },
    "select.yard_floodlight_mode": { translation_key: "floodlight_mode" },
    "select.yard_auto_quick_reply_message": { translation_key: "auto_quick_reply_message" },
    "switch.yard_doorbell_button_sound": { translation_key: "doorbell_button_sound" },
    "button.yard_pre_siren": { translation_key: "pre_siren" },
    "sensor.yard_wifi_signal": { translation_key: "wifi_signal" },
    "sensor.yard_animal_type": { translation_key: "animal_type" },
    "sensor.yard_vehicle_type": { translation_key: "vehicle_type" },
  };
  const hass = {
    entities: Object.fromEntries(Object.entries(reg).map(([id, e]) => [id, { entity_id: id, device_id: "y", platform: "reolink", ...e }])),
    states: {
      "sensor.yard_animal_type": { state: "dog", attributes: {} },
      "sensor.yard_vehicle_type": { state: "motorcycle", attributes: {} },
      "sensor.yard_wifi_signal": { state: "-85", attributes: { unit_of_measurement: "dBm" } },
    },
  };
  const cam = lib.hcCamera(hass, "camera.yard", 0);
  assert.equal(lib.hcDayNight(hass, {}, "camera.yard"), "select.yard_day_night_mode");
  assert.equal(lib.hcDayNight(hass, { day_night: false }, "camera.yard"), null);
  assert.equal(lib.hcFloodlightMode(hass, {}, "camera.yard"), "select.yard_floodlight_mode");
  assert.equal(lib.hcFloodlightMode(hass, { floodlight_mode: false }, "camera.yard"), null);
  assert.equal(lib.hcPreSiren(hass, {}, "camera.yard"), "button.yard_pre_siren");
  assert.equal(lib.hcPreSiren(hass, { pre_siren: false }, "camera.yard"), null);
  assert.equal(lib.hcWifiSignal(hass, {}, "camera.yard"), "sensor.yard_wifi_signal");
  assert.equal(lib.hcWifiSignal(hass, { wifi_signal: false }, "camera.yard"), null);
  assert.equal(lib.hcAutoReply(hass, {}, "camera.yard"), "select.yard_auto_quick_reply_message");
  assert.equal(lib.hcDoorbellChime(hass, {}, "camera.yard"), "switch.yard_doorbell_button_sound");
  assert.deepEqual(lib.hcDetectTypes(hass, {}, "camera.yard"), { animal: "sensor.yard_animal_type", vehicle: "sensor.yard_vehicle_type" });
  assert.deepEqual(lib.hcDetectSub(hass, cam.detectTypes, "pet"), { key: "dog", text: "dog", icon: "mdi:dog" });
  assert.deepEqual(lib.hcDetectSub(hass, cam.detectTypes, "vehicle"), { key: "motorcycle", text: "motorcycle", icon: "mdi:motorbike" });
  hass.states["sensor.yard_animal_type"].state = "unknown";
  assert.equal(lib.hcDetectSub(hass, cam.detectTypes, "animal"), null);
  assert.equal(cam.dayNight, "select.yard_day_night_mode");
  assert.equal(cam.floodlightMode, "select.yard_floodlight_mode");
  assert.equal(cam.preSiren, "button.yard_pre_siren");
  assert.equal(cam.wifiSignal, "sensor.yard_wifi_signal");
  assert.equal(cam.autoReply, "select.yard_auto_quick_reply_message");
  assert.equal(cam.chime, "switch.yard_doorbell_button_sound");
});

test("UX polish: guarded activity moments, room sheet camera, sensor pill counts, empty reset and moving room", async () => {
  const { el, body } = await panel();
  const sensors = body("sensors");
  assert.match(sensors, /data-act="s-filter" data-arg="openings">Openings · \d+/);
  assert.match(sensors, /data-act="s-filter" data-arg="locks">Locks · \d+/);
  el._sFilter = "motion";
  el._sQuery = "nonexistent";
  const empty = el._bodyHtml(el._model());
  assert.match(empty, /data-act="s-reset"/);
  click(el, "s-reset");
  assert.equal(el._sFilter, "all");
  assert.equal(el._sQuery, "");

  // Activity: opening during armed_away (790..900 min ago) is marked guarded
  const actHtml = body("activity");
  assert.match(actHtml, /class="mo guarded"[\s\S]*class="gbadge"/);

  // Room sheet shows camera matching room area
  const camInv = {
    ...inventory,
    cameras: [...inventory.cameras.map((c) => (c.camera === "camera.driveway" ? { ...c, area: "Entrance" } : c))],
  };
  const pCam = await panel({ inv: camInv });
  const sheet = pCam.el._placeSheet(pCam.el._model(), { key: "entrance", name: "Entrance", rows: [] }, true, "");
  assert.match(sheet, /Driveway/);
  // Nothing plays there: not said live
  assert.doesNotMatch(sheet, /Live/);
  assert.match(sheet, /data-act="tab" data-arg="cameras"/);

  // Privacy camera whose stream is still reported idle must show calm idle tone, not ok
  const privInv = {
    ...inventory,
    cameras: inventory.cameras.map((c) => (c.camera === "camera.garden" ? { ...c, area: "Garden" } : c)),
  };
  const privSt = { ...states, "switch.garden_privacy": { ...states["switch.garden_privacy"], state: "on" } };
  const pPriv = await panel({ inv: privInv, st: privSt });
  const privSheet = pPriv.el._placeSheet(pPriv.el._model(), { key: "garden", name: "Garden", rows: [] }, true, "");
  assert.match(privSheet, /class="t idle"[\s\S]*Garden[\s\S]*Private/);

  // House card adds .moving class to an ok room with active motion sensor
  const movSt = { ...scenarios.closed, "binary_sensor.hallway_motion": { ...states["binary_sensor.hallway_motion"], state: "on" } };
  const pMov = await panel({ st: movSt });
  pMov.el._drawer = ({ floors: f }) => ({ svg: "<svg></svg>", ratio: 1, places: f.flatMap((fl) => fl.rooms.map((r) => ({ room: r, left: 0, top: 0, width: 10, height: 10 }))) });
  const rows = lib.secSensorRows(pMov.el._model(), null, pMov.el._hass);
  const house = lib.secPlaces(pMov.el._hass, rows, pMov.el._inv.settings);
  assert.match(pMov.el._houseCard(pMov.el._model(), house), /class="rm ok moving"/);
});

test("cameras: the wall opens in Home Assistant's app for the Mac, where `:fullscreen` is an error", () => {
  const el = Object.create(defined_elements.get("sp-camera-wall").prototype);
  el.getRootNode = () => ({});
  el.matches = () => {
    throw new SyntaxError("':fullscreen' is not a valid selector.");
  };
  assert.equal(el._wallFull(), false);
  el.getRootNode = () => ({ webkitFullscreenElement: el });
  assert.equal(el._wallFull(), true);
  el.matches = () => true;
  assert.equal(el._wallFull(), true);
});

// A page of Home Assistant's app for the Mac knows no `:fullscreen`: the whole rule is lost, unless it is in an `:is()`
test("no style is lost where `:fullscreen` is unknown", () => {
  const code = readFileSync(new URL("../custom_components/security_panel/frontend/security-panel.js", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  assert.ok(!code.includes(":not(:fullscreen)"), "in a :not()");
  assert.deepEqual(code.match(/[\w\])][^{};()\n]*,[^{};()\n]*:fullscreen[^{};()]*\{/g), null, "in a list with others");
});
