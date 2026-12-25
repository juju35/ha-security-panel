// The Overview tab: the house and its rooms, the sensors of a room, what stands for the house without it, its settings.
import assert from "node:assert/strict";
import { test } from "node:test";
import { areas, entities, floors, inventory, mockWS, NOW, scenarios, states } from "../scripts/mock-states.mjs";
import { lib } from "./load.mjs";

const { hmHouseSvg } = await import(new URL("../custom_components/security_panel/frontend/security-houses.js", import.meta.url));
Date.now = () => NOW;

/** The panel with the houses' file loaded (or not), its Overview and its Settings as text. */
const home = async ({ st = states, inv = inventory, houses = true, hass = {} } = {}) => {
  const el = new lib.SecurityPanel();
  const calls = [];
  const callWS = async (msg) => {
    calls.push(msg);
    return msg.type === "security_panel/inventory" ? inv : mockWS(msg) || {};
  };
  el.hass = { states: st, language: "en", locale: { language: "en", time_format: "24" }, user: { is_admin: true }, areas, floors, entities, devices: {}, callWS, callService: async () => {}, ...hass };
  await new Promise((r) => setTimeout(r, 5));
  if (houses) el._drawer = hmHouseSvg;
  const body = (tab = "overview") => {
    el._tab = tab;
    return el._bodyHtml(el._model());
  };
  const click = (act, arg) => el._onClick({ composedPath: () => [{ dataset: { act, arg } }] });
  return { el, calls, body, click };
};
const roomOf = (html, name) => html.match(new RegExp(`<button class="rm[^>]*data-arg="${name}".*?</button>`))?.[0];
const sheet = (html) => html.split("data-sheet>")[1]?.split('<div class="c ')[0];
const settings = (more) => ({ ...inventory, settings: { ...inventory.settings, ...more } });

test("house: a room per area with sensors, on its floor, what is open said in its room", async () => {
  const { body, el } = await home();
  const html = body();
  assert.equal(html.match(/class="rm /g).length, 9);
  assert.match(roomOf(html, "Bathroom"), /class="rm warn".*Open for 38 min/);
  assert.match(roomOf(html, "Kitchen"), /class="rm ok"/);
  assert.match(html, /To close<small class="warn">2/);
  assert.match(html, /Hallway smoke · Battery 14 %/);
  // The drawing is not written with the page: only its key, the same as long as nothing changes in it
  assert.doesNotMatch(html, /<svg/);
  const key = (h) => h.match(/data-slot="house" data-keep="([^"]*)"/)[1];
  assert.equal(key(body()), key(html));
  el._hass = { ...el._hass, states: { ...states, "light.kitchen": { ...states["light.kitchen"], state: "off" } } };
  assert.notEqual(key(body()), key(html), "a light turned off");
  assert.deepEqual(el._houseLights.sort(), Object.keys(entities).sort());
});

test("house: a room picked shows its sensors, picked again what is left to close", async () => {
  const { body, click } = await home();
  click("o-room", "Kitchen");
  const html = body();
  assert.match(roomOf(html, "Kitchen"), /aria-pressed="true"/);
  assert.match(sheet(html), /Kitchen<button class="b" data-act="o-room" data-arg="Kitchen">To close · 2/);
  assert.equal(sheet(html).match(/class="t /g).length, 4);
  click("o-room", "Kitchen");
  assert.equal(sheet(body()), undefined);
});

test("house: an alert opens its room by itself, what is open elsewhere stays listed", async () => {
  const st = { ...scenarios.alert, "cover.garage_door": states["cover.garage_door"] };
  const html = (await home({ st })).body();
  assert.match(roomOf(html, "Kitchen"), /class="rm bad".*Water leaks · 3 min/);
  assert.match(sheet(html), /Kitchen<small class="bad">1 in alert/);
  assert.match(sheet(html), /^[\s\S]*?Dishwasher[\s\S]*?Patio door/);
  assert.match(html, /To close<small class="warn">1<\/small>[\s\S]*?Garage door/);
});

test("house: a sensor that does not answer is never a room all closed", async () => {
  const st = { ...scenarios.closed, "binary_sensor.office_window": { ...states["binary_sensor.office_window"], state: "unavailable" } };
  const html = (await home({ st })).body();
  assert.match(roomOf(html, "Office"), /class="rm warn".*Unavailable/);
  assert.match(html, /To check<small class="idle">1/);
});

test("house: what is outside or in no room is under it", async () => {
  const moved = { "binary_sensor.side_door": "Garden", "binary_sensor.office_window": null };
  const inv = { ...inventory, openings: inventory.openings.map((o) => (o.entity in moved ? { ...o, area: moved[o.entity] } : o)) };
  const { body, click } = await home({ inv });
  const html = body();
  assert.equal(roomOf(html, "Garden"), undefined);
  assert.match(html.split("tiles beside")[1], /data-arg="Garden"[\s\S]*?data-arg=""[\s\S]*?No room/);
  click("o-room", "");
  assert.match(sheet(body()), /No room[\s\S]*Office window/);
});

test("without the house: a tile per family, and nothing lost of what is open", async () => {
  const gone = async (options) => (await home(options)).body();
  const off = await gone({ inv: settings({ show_house: false }) });
  const nowhere = await gone({ inv: { ...inventory, openings: inventory.openings.map((o) => ({ ...o, area: null })), locks: [], detectors: [] } });
  const failed = await home();
  failed.el._housesFailed = true;
  for (const html of [off, nowhere, failed.body()]) {
    assert.doesNotMatch(html, /class="cut/);
    assert.match(html, /Doors · \d/);
    assert.match(html, /To close<small class="warn">2/);
  }
  assert.match(off, /Smoke · 3/);
  assert.match((await home({ houses: false })).body(), /class="cut wait"/, "not there yet");
});

test("settings: the types of house, the one chosen, none when the house is not shown", async () => {
  const { body, calls, click } = await home({ inv: settings({ house: "chalet" }) });
  const html = body("settings");
  assert.deepEqual([...html.matchAll(/data-act="house" data-arg="(\w+)"/g)].map((m) => m[1]), lib.SECURITY_HOUSES);
  assert.match(html, /data-arg="chalet" aria-pressed="true"/);
  click("house", "modern");
  assert.deepEqual(calls.at(-1), { type: "security_panel/update_settings", house: "modern" });
  assert.doesNotMatch((await home({ inv: settings({ show_house: false }) })).body("settings"), /data-act="house"/);
});

test("a bar of the timeline opens its moment in the Activity tab", async () => {
  const { el, body, click } = await home();
  const id = body().match(/data-act="a-bar" data-arg="([^"]+)"/)[1];
  click("a-bar", id);
  assert.equal(el._tab, "activity");
  assert.match(body("activity"), new RegExp(`class="mo on" data-moment="${id}"`));
});

test("places: what a room is drawn as, by its icon, else its name in the panel's languages", () => {
  const kinds = {
    bathroom: ["Salle de bain", "Bad", "Badkamer", "Ванная", "Μπάνιο", "WC"], bedroom: ["Chambre d'amis", "Schlafzimmer", "Sypialnia", "Спальня"], kids: ["Chambre bébé", "Kinderzimmer"], kitchen: ["Cuisine", "Küche", "Kuchyň", "Кухня"],
    office: ["Bureau", "Arbeitszimmer", "Pracovna"], garage: ["Garage", "Garaż", "Гараж"], cellar: ["Buanderie", "Cave", "Keller", "Laundry"], hall: ["Entrée", "Couloir", "Flur", "Коридор"], living: ["Salon", "Séjour", "Living room", "Whatever"],
  };
  for (const [kind, names] of Object.entries(kinds)) for (const name of names) assert.equal(lib.secRoomKind(undefined, name), kind, name);
  assert.equal(lib.secRoomKind({ icon: "mdi:sofa" }, "Bureau"), "living");
  assert.equal(lib.secRoomKind({ icon: "mdi:car" }, "Whatever"), "garage");
});

test("places: outside is not in the house; without floors the bedrooms are upstairs, the cellar under", () => {
  const row = (area) => ({ item: { area } });
  const of = (names, hass = {}) => lib.secPlaces(hass, names.map(row));
  const out = ["Jardin", "Terrasse", "Garten", "Allée", "Garden shed", "Балкон", "Сад"];
  assert.deepEqual(of([...out, "Salon"]).rooms.map((p) => p.name), ["Salon"]);
  assert.deepEqual(of(["Salle à manger", "Salle de jeux", "Office"]).others, []);
  const levels = (p) => p.floors.map((f) => [f.under, ...f.rooms.map((r) => r.name)]);
  assert.deepEqual(levels(of(["Chambre", "Salon", "Cave"])), [[false, "Chambre"], [false, "Salon"], [true, "Cave"]]);
  assert.deepEqual(levels(of(["Chambre", "Salle de bain"])), [[false, "Chambre", "Salle de bain"]], "one floor: the ground");
  // Six rooms on a floor: two rows of three
  assert.deepEqual(of(["A1", "A2", "A3", "A4", "A5", "A6"]).floors.map((f) => f.rooms.length), [3, 3]);
});

test("at night, the walls and the rooms without light are dark, the lit windows are not", () => {
  const floors = [{ under: false, rooms: [{ type: "bedroom", on: false }, { type: "living", on: true }] }];
  const draw = (style, night) => hmHouseSvg({ floors, style, night, lived: night, u: "t", label: "" }).svg;
  for (const style of ["chalet", "coastal", "country", "modern", "apartment", "cabin"]) {
    assert.equal(draw(style, true).split('fill="#101a3a" opacity=".55"').length, 2, `${style}: one dark room`);
    assert.doesNotMatch(draw(style, false), /#101a3a/, `${style}: day`);
  }
  assert.match(draw("apartment", false), /#e4d5b8/);
  assert.doesNotMatch(draw("apartment", true), /#e4d5b8/, "the stone");
  assert.match(draw("apartment", true), /#ffe2a0/, "a lit window");
});
