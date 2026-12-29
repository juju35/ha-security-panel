// The Overview tab: the house and its rooms, the sensors of a room, what stands for the house without it, its settings.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { areas, entities, floors, inventory, mockWS, NOW, scenarios, states } from "../scripts/mock-states.mjs";
import { lib } from "./load.mjs";

const { hmHouseSvg, hmRoomSvg, hmYardSvg } = await import(new URL("../custom_components/security_panel/frontend/security-houses.js", import.meta.url));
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
  if (houses) Object.assign(el, { _drawer: hmHouseSvg, _drawYard: hmYardSvg });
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
  const [house, yard] = html.split('data-slot="yard"');
  assert.equal(roomOf(house, "Garden"), undefined);
  assert.match(roomOf(yard, "Garden"), /Side door|Garden/);
  assert.match(html.split("tiles beside")[1], /data-arg=""[\s\S]*?No room/);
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

test("places: what a room is drawn as: picked, else told by its name in the panel's languages, else by its icon", () => {
  const kinds = {
    bathroom: ["Salle de bain", "Bad", "Badkamer", "Ванная", "Μπάνιο", "Salle de bain / WC"], toilet: ["Toilettes", "WC", "Gäste-WC", "Toaleta", "Туалет", "Τουαλέτα"], bedroom: ["Chambre", "Schlafzimmer", "Sypialnia", "Спальня"], guest: ["Chambre d'amis"], baby: ["Chambre bébé"], kids: ["Kinderzimmer"],
    kitchen: ["Cuisine", "Cuisine / salle à manger", "Cozinha / sala de jantar", "Küche", "Kuchyň", "Кухня"], office: ["Bureau", "Arbeitszimmer", "Pracovna"], garage: ["Garage", "Garaż", "Гараж"], cellar: ["Cave", "Keller"], laundry: ["Buanderie", "Laundry"], hall: ["Entrée", "Entrance"], corridor: ["Couloir", "Flur", "Коридор"], lounge: ["Séjour"], open_plan: ["Pièce de vie", "Cuisine ouverte", "Wohnküche", "Salon / cuisine", "Salon et cuisine", "Open space"], living: ["Salon", "Living room", "Whatever"],
  };
  for (const [kind, names] of Object.entries(kinds)) for (const name of names) assert.equal(lib.secRoomKind(undefined, name), kind, name);
  assert.equal(lib.secRoomKind({ icon: "mdi:car" }, "Whatever"), "garage");
  assert.deepEqual(["es", "pt", "pt-BR"].map((language) => lib.secRoomKind(undefined, "Oficina", undefined, language)), ["office", "workshop", "workshop"]);
  assert.equal(lib.secRoomKind({ area_id: "x", icon: "mdi:car" }, "Bureau", { x: "gym" }), "gym");
});

test("an attic is under the roof of a house open there, else a room over every floor", async () => {
  const attic = { ...inventory.openings.find((o) => o.area === "Bathroom"), area: "Attic", name: "Skylight" };
  const more = { ...areas, attic: { area_id: "attic", name: "Attic", floor_id: "ground" } };
  for (const [house, loft] of Object.entries({ juju35: true, country: true, chalet: true, coastal: false, modern: false, apartment: false, cabin: false })) {
    const { body } = await home({ inv: { ...settings({ house }), openings: [...inventory.openings, attic] }, hass: { areas: more } });
    const rooms = [...body().matchAll(/<button class="(rm[^"]*)" style="[^"]*?top:([\d.]+)%[^"]*"[^>]*data-arg="([^"]*)"/g)].map(([, cls, top, name]) => ({ cls, top: Number(top), name }));
    const [mine] = rooms.filter((r) => r.name === "Attic");
    assert.equal(/ loft\b/.test(mine.cls), loft, house);
    assert.match(mine.cls, /warn/, house);
    assert.ok(rooms.every((r) => r === mine || r.top > mine.top), house);
    assert.equal(rooms.filter((r) => / loft\b/.test(r.cls)).length, loft ? 1 : 0, house);
  }
});

test("settings: every room with its picture and how it was found; one picked is saved by area, and undone", async () => {
  const inv = settings({ house_rooms: { office: "gym" } });
  const { el, body, calls, click } = await home({ inv, hass: { areas: { ...areas, kitchen: { ...areas.kitchen, name: "Zblurg" } } } });
  const html = body("settings");
  const row = (name) => html.match(new RegExp(`<div class="il-row" (?:(?!<div class="il-row" ).)*?<b>${name}</b>.*?(?=<div class="il-row" |$)`))[0];
  assert.match(row("Office"), />Gym · change</);
  assert.match(row("Bathroom"), />Bathroom · change</);
  assert.doesNotMatch(row("Bathroom"), /st unknown/);
  click("il-open", "bathroom");
  assert.match(el._dialogHtml(), /data-arg="" aria-pressed="true"/, "automatic so far");
  click("il-pick", "laundry");
  assert.match(el._dialogHtml(), /data-arg="laundry" aria-pressed="true"/);
  const saved = () => calls.filter((c) => c.type === "security_panel/update_settings").at(-1)?.house_rooms;
  assert.equal(saved(), undefined, "nothing is saved before Apply");
  el._saveRoom(el._dlg);
  assert.deepEqual(saved(), { office: "gym", bathroom: "laundry" });
  click("il-open", "office");
  click("il-pick", "");
  el._saveRoom(el._dlg);
  assert.equal("office" in saved(), false);
  click("il-auto");
  assert.deepEqual(saved(), {});
});

test("a cellar on no floor is in the basement; a room is put there or out of it, ordered and left out", async () => {
  const row = (name) => ({ item: { area: name } });
  const hass = { floors: { g: { floor_id: "g", level: 0, name: "Ground" } }, areas: { k: { area_id: "k", name: "Kitchen", floor_id: "g" }, l: { area_id: "l", name: "Living room", floor_id: "g" }, c: { area_id: "c", name: "Cellar" } } };
  const drawn = (more) => lib.secPlaces(hass, ["Kitchen", "Living room", "Cellar"].map(row), more).floors.map((f) => `${f.under ? "_" : ""}${f.rooms.map((r) => r.name).join(", ")}`).join(" / ");
  assert.equal(drawn(), "Kitchen, Living room / _Cellar");
  assert.equal(drawn({ house_basement: { k: true, c: false } }), "Kitchen, Living room, Cellar", "a kitchen can't be there");
  assert.equal(drawn({ house_basement: { k: true, c: false }, house_rooms: { k: "gym" } }), "Living room, Cellar / _Kitchen");
  // A terrace is outside, never in the house, a pool can be brought in, a room sent out, both sorted
  const green = { ...hass, areas: { ...hass.areas, t: { area_id: "t", name: "Terrace", floor_id: "g" } } };
  const out = (more) => {
    const { rooms, others } = lib.secPlaces(green, ["Kitchen", "Terrace", ""].map(row), more);
    return [rooms, others].map((own) => own.map((r) => r.name).join(", "));
  };
  assert.deepEqual(out(), ["Kitchen", "Terrace, "]);
  assert.deepEqual(out({ house_basement: { t: false } }), ["Kitchen", "Terrace, "]);
  assert.deepEqual(out({ house_basement: { t: false }, house_rooms: { t: "pool" } }), ["Kitchen, Terrace", ""]);
  const balcony = { ...hass, areas: { b: { area_id: "b", name: "Balcony", floor_id: "g" } } };
  assert.deepEqual(lib.secPlaces(balcony, [row("Balcony")]).others, [], "part of the house");
  assert.deepEqual(out({ house_basement: { k: "outside" }, house_order: ["k", "t"] }), ["", "Kitchen, Terrace, "]);
  assert.equal(drawn({ house_order: ["l"] }), "Living room, Kitchen / _Cellar");
  assert.equal(drawn({ house_hidden: ["k", "c"] }), "Living room");
  assert.deepEqual(lib.secMove([["a", "b"], ["c"]], "b", 1), ["a", "b", "c"]);
  // A floor without a level goes by its rooms: one left out does not send the others under the ground
  const plain = { floors: { g: { floor_id: "g", level: null } }, areas: Object.fromEntries(["Kitchen", "Laundry", "Living room"].map((n) => [n, { area_id: n, name: n, floor_id: "g" }])) };
  const under = (house_hidden) => lib.secPlaces(plain, ["Kitchen", "Laundry", "Living room"].map(row), { house_hidden }).floors.map((f) => f.under);
  assert.deepEqual([under([]), under(["Kitchen", "Living room"]), under(["Kitchen", "Laundry", "Living room"])], [[false], [false], []]);
  assert.deepEqual(lib.secMove([["a", "b"], ["c"]], "b", -1), ["b", "a", "c"]);
  assert.deepEqual(lib.secMove([["a", "h", "b"]], "a", 1, ["h"]), ["b", "h", "a"], "over the one left out");
});

test("settings: a room in the basement, moved, left out: saved at once, its alerts still listed", async () => {
  const { el, body, calls, click } = await home({ st: scenarios.alert });
  const saved = (key) => calls.filter((c) => c.type === "security_panel/update_settings" && key in c).at(-1)?.[key];
  const pressed = (place) => new RegExp(`data-arg="${place}:kitchen" aria-pressed="true"`);
  assert.match(body("settings"), pressed("inside"));
  // Only the places such a room can have, no buttons with a single one
  const places = (id) => [...body("settings").matchAll(new RegExp(`data-arg="(\\w+):${id}"`, "g"))].map((m) => m[1]).join();
  assert.deepEqual(["kitchen", "garage", "bathroom", "entrance"].map(places), ["inside,outside", "inside,basement,outside", "inside,basement", ""]);
  click("il-place", "basement:garage");
  assert.deepEqual(saved("house_basement"), { garage: true });
  assert.equal(saved("house_rooms"), undefined);
  assert.match(body("settings"), /<div class="sub-h">Basement<\/div>/);
  assert.match(body("settings"), /data-arg="basement:garage" aria-pressed="true"/);
  click("il-place", "inside:garage");
  click("il-place", "outside:kitchen");
  assert.deepEqual(saved("house_basement"), { kitchen: "outside" });
  assert.equal(roomOf(body().split('data-slot="yard"')[0], "Kitchen"), undefined);
  assert.ok(roomOf(body().split('data-slot="yard"')[1], "Kitchen"));
  assert.match(body("settings"), /<div class="sub-h">Outdoors<\/div>[\s\S]*data-arg="outside:kitchen" aria-pressed="true"/);
  const sent = calls.length;
  click("il-place", "outside:kitchen");
  assert.equal(calls.length, sent, "the place it has changes nothing");
  click("il-place", "inside:kitchen");
  assert.deepEqual(saved("house_basement"), {}, "nothing is kept of where it goes by itself");
  const [first] = body("settings").match(/data-act="il-right" data-arg="\w+"[^>]*aria-label="[^"]*">/) || [];
  const id = first.match(/data-arg="(\w+)"/)[1];
  click("il-right", id);
  assert.ok(saved("house_order").indexOf(id) > 0);
  click("il-show", "kitchen");
  assert.deepEqual(saved("house_hidden"), ["kitchen"]);
  assert.match(body("settings"), /<div class="sub-h">Left out<\/div>[\s\S]*data-act="il-show" data-arg="kitchen"/);
  assert.equal(roomOf(body(), "Kitchen"), undefined);
  assert.match(body(), /Dishwasher/, "the leak is still said");
  click("il-show", "kitchen");
  assert.deepEqual(saved("house_hidden"), []);
});

test("settings: a room whose name says nothing is told as such; the search narrows the pictures", async () => {
  const odd = { ...areas, kitchen: { ...areas.kitchen, name: "<b>Zblurg" } };
  const { el, body } = await home({ hass: { areas: odd }, inv: { ...inventory, openings: inventory.openings.map((o) => ({ ...o, area: o.area === "Kitchen" ? "<b>Zblurg" : o.area })) } });
  const html = body("settings");
  assert.match(html, /&lt;b&gt;Zblurg<\/b><button (?:(?!<\/button>).)*<\/button><span class="st unknown"/);
  assert.doesNotMatch(html, /<b>Zblurg/);
  el._onIllustration("il-open", "kitchen");
  const kinds = () => [...el._dialogHtml().matchAll(/data-act="il-pick" data-arg="(\w+)"/g)].map((m) => m[1]);
  assert.deepEqual(kinds(), Object.values(lib.SECURITY_ILLUSTRATIONS).flat());
  el._searchRoom("BATHR");
  assert.deepEqual(kinds(), ["bathroom"]);
  el._searchRoom("<zzz>");
  assert.deepEqual(kinds(), []);
  assert.doesNotMatch(el._dialogHtml(), /<zzz>/);
});

test("illustrations: the same as the integration's, each one drawn, by day and by night", () => {
  const python = readFileSync(new URL("../custom_components/security_panel/const.py", import.meta.url), "utf8");
  const kinds = Object.values(lib.SECURITY_ILLUSTRATIONS).flat();
  assert.deepEqual([...python.match(/ILLUSTRATIONS: Final = \(([^)]*)\)/)[1].matchAll(/"(\w+)"/g)].map((m) => m[1]), kinds);
  assert.deepEqual([...python.match(/HOUSES: Final = \(([^)]*)\)/)[1].matchAll(/"(\w+)"/g)].map((m) => m[1]), lib.SECURITY_HOUSES);
  for (const type of kinds) {
    const [day, night] = [false, true].map((n) => hmRoomSvg({ type, on: true, night: n, w: 260, h: 156, u: "t" }));
    assert.notEqual(day, night, type);
    assert.doesNotMatch(day + night, /NaN|undefined/, type);
  }
});

test("a room shows the whole of its picture, narrow or wide: no piece of furniture is cut", () => {
  // The lounge is 548 wide and needs 260 of height, the bedroom 618 and 284
  for (const [type, wide, high] of [["lounge", 548, 260], ["bedroom", 618, 284], ["kids", 628, 284]])
    for (const w of [120, 182, 260, 400, 804]) {
      const scale = Number(hmRoomSvg({ type, on: true, w, h: 146, u: "t" }).match(/scale\(([\d.]+)\) translate/)[1]);
      assert.ok(Math.abs(scale - Math.min(146 / high, w / wide)) < 0.001, `${type} ${w}: ${scale}`);
    }
});

test("the name of an illustration, in every language, tells that illustration", () => {
  // The same word for two rooms in a language, or for a room of another language
  const shared = ["lounge living"];
  const folder = new URL("../custom_components/security_panel/frontend/i18n/", import.meta.url);
  for (const file of readdirSync(folder)) {
    const texts = JSON.parse(readFileSync(new URL(file, folder), "utf8"));
    for (const kind of Object.values(lib.SECURITY_ILLUSTRATIONS).flat()) {
      const told = lib.roomTold(texts[`il_${kind}`], null, file.split(".")[0]);
      assert.ok(told === kind || shared.includes(`${kind} ${told}`), `${file} ${texts[`il_${kind}`]}: ${told}`);
    }
  }
});

test("places: outside is not in the house; without floors the bedrooms are upstairs, the cellar under", () => {
  const row = (area) => ({ item: { area } });
  const of = (names, hass = {}) => lib.secPlaces(hass, names.map(row));
  const out = ["Jardin", "Terrasse", "Garten", "Allée", "Garden shed", "Терраса", "Сад"];
  assert.deepEqual(of([...out, "Salon"]).rooms.map((p) => p.name), ["Salon"]);
  assert.deepEqual(of(["Salle à manger", "Salle de jeux", "Office"]).others, []);
  const levels = (p) => p.floors.map((f) => [f.under, ...f.rooms.map((r) => r.name)]);
  assert.deepEqual(levels(of(["Chambre", "Salon", "Cave"])), [[false, "Chambre"], [false, "Salon"], [true, "Cave"]]);
  assert.deepEqual(levels(of(["Chambre", "Salle de bain"])), [[false, "Chambre", "Salle de bain"]], "one floor: the ground");
  // Six rooms on a floor: two rows of three
  assert.deepEqual(of(["A1", "A2", "A3", "A4", "A5", "A6"]).floors.map((f) => f.rooms.length), [3, 3]);
});

test("with a dark theme, the whole house is darkened, not only its sky", () => {
  const draw = (style, night) => hmHouseSvg({ floors: [{ rooms: [{ type: "living", on: true }] }], style, night, u: "t", label: "" }).svg;
  const walls = (svg) => new Set(svg.match(/#[0-9a-f]{6}\b/gi));
  const room = walls(hmRoomSvg({ type: "living", on: true, night: false, w: 260, h: 156, u: "t" }) + hmRoomSvg({ type: "living", on: true, night: true, w: 260, h: 156, u: "t" }));
  for (const style of lib.SECURITY_HOUSES) {
    const [day, night] = [draw(style, false), draw(style, true)];
    assert.doesNotMatch(day + night, /NaN|undefined|filter:/, style);
    assert.notEqual(day, night, style);
    // The house of the site has night colours of its own; the others are darkened, wall by wall
    if (style === "juju35") continue;
    const outside = [...walls(day)].filter((c) => !room.has(c));
    const kept = outside.filter((c) => walls(night).has(c));
    assert.ok(outside.length > 10 && kept.length < outside.length / 4, `${style}: ${kept.length} colours of ${outside.length} stay the same`);
  }
});

// Where each kind of room can really be, on every floor and with every setting, against the table written out here
const TABLE = {
  "living lounge open_plan dining baby hall attic balcony veranda": ["inside"],
  "bedroom kids teen games cinema bathroom laundry corridor cellar": ["inside", "basement"],
  kitchen: ["inside", "outside"],
  "office guest gym toilet garage workshop pool": ["inside", "basement", "outside"],
  "facade garden terrace": ["outside"],
  // A room nothing tells
  "": ["inside", "basement", "outside"],
};
const SAYS = { inside: false, basement: true, outside: "outside" };
/** Runs `check` for each case: the levels of the floors, the one the room is on (null: none), its kind, what the settings say, where it can be. */
const everyPlace = (check) => {
  let n = 0;
  for (const levels of [[], [0], [1, 0], [0, -1], [-1]])
    for (const on of [...levels.keys(), null])
      for (const [kinds, can] of Object.entries(TABLE))
        for (const kind of kinds.split(" "))
          for (const said of [undefined, false, true, "outside"]) {
            const at = `floors ${levels}, on ${on}, ${kind || "unknown"}, said ${said}`;
            check({ levels, on, kind, said, at, can, told: can.find((to) => SAYS[to] === said) });
            n++;
          }
  assert.equal(n, 1320);
};
/** The places offered: those of the table and the one it goes to by itself, no choice with a single one. */
const offered = (can, auto) => {
  const all = Object.keys(SAYS).filter((to) => can.includes(to) || to === auto);
  return all.length > 1 ? all : [];
};

test("a room goes only where such a room can be, whatever its floor and the settings", () => {
  const el = new lib.SecurityPanel();
  Object.assign(el, { _roomFocus() {}, _setting: (key, value) => (el._inv.settings[key] = value) });
  el._roomPlaces = (settings = el._inv.settings) => lib.secPlaces(el._hass, ["Zorg", "Living room"].map((area) => ({ item: { area } })), settings);
  everyPlace(({ levels, on, kind, said, at, can, told }) => {
    const areas = { x: { area_id: "x", name: "Zorg", floor_id: on === null ? null : `f${on}` }, o: { area_id: "o", name: "Living room", floor_id: levels.length ? "f0" : null } };
    el._hass = { areas, floors: Object.fromEntries(levels.map((level, i) => [`f${i}`, { floor_id: `f${i}`, name: `F${i}`, level }])), language: "en", states: {} };
    el._inv = { settings: { house_rooms: kind ? { x: kind } : {}, house_basement: said === undefined ? {} : { x: said } } };
    const auto = el._roomWhere("x", el._roomAutos());
    const now = el._roomWhere("x");
    assert.equal(now, told || auto, at);
    const buttons = [...el._roomsSettings().matchAll(/data-arg="(\w+):x" aria-pressed="(\w+)"/g)];
    assert.deepEqual(buttons.map((m) => m[1]), offered(can, auto), at);
    assert.equal(buttons.filter((m) => m[2] === "true").map((m) => m[1]).join(), buttons.length ? now : "", at);
    for (const to of offered(can, auto)) {
      el._onIllustration("il-place", `${to}:x`);
      assert.equal(el._roomWhere("x"), to, at);
    }
  });
});

test("a room dragged by its handle: saved in its new order, nothing drawn again meanwhile", async () => {
  assert.deepEqual(lib.secDeal(["a", "b", "x", "c"], ["c", "a", "b"]), ["c", "a", "x", "b"]);
  const { el, body, calls } = await home();
  const rows = body("settings").match(/<div class="il-row" data-room="\w+"><span class="rgrip"/g);
  assert.equal(rows.length, Object.keys(areas).length);
  const [first, second] = el._roomIds().find((ids) => ids.length > 1);
  const all = el._roomIds().flat();
  const sent = () => calls.filter((c) => "house_order" in c);
  const model = el._model;
  let drawn = 0;
  el._model = () => (drawn++, model.call(el));
  el._dragging = true;
  el._render();
  assert.equal(drawn, 0);
  el._roomDrop([first]);
  assert.equal(sent().length, 0, "put back where it was");
  assert.equal(el._dragging, false);
  el._roomDrop([second, first]);
  assert.deepEqual(sent().at(-1).house_order, all.map((id) => (id === first ? second : id === second ? first : id)));
  el._roomDrag({ target: { closest: () => null } });
  assert.equal(el._dragging, false, "not on a handle");
});

/** Rows laid out by hand (100 px and a gap of 6), to drag without a browser. */
const dragged = (names, start, ROW) => {
  let scroll = 0;
  const list = { children: [], insertBefore(el, ref) {
    this.children = this.children.filter((x) => x !== el);
    this.children.splice(ref ? this.children.indexOf(ref) : this.children.length, 0, el);
  } };
  const target = () => Object.assign(new EventTarget(), { setPointerCapture() {} });
  for (const name of names) {
    const at = () => list.children.indexOf(el);
    const el = { dataset: { room: name }, style: {}, parentElement: list, classList: { add() {}, remove() {} }, scrollIntoView() {},
      get previousElementSibling() { return list.children[at() - 1] || null; },
      get nextElementSibling() { return list.children[at() + 1] || null; },
      getBoundingClientRect() {
        const top = at() * 106 - scroll + Number(/-?[\d.]+/.exec(el.style.transform || "")?.[0] || 0);
        return { top, bottom: top + 100, height: 100 };
      } };
    list.children.push(el);
  }
  const item = list.children[0];
  const grip = Object.assign(target(), { closest: (sel) => (sel === ROW ? item : grip) });
  const page = target();
  globalThis.window = page;
  const got = [];
  const took = start({ target: grip, button: 0, clientY: 20, pointerId: 1, preventDefault() {} }, (rows) => got.push(rows.map((r) => r.dataset?.room ?? r).join()));
  const fire = (on, type, more) => on.dispatchEvent(Object.assign(new Event(type), more));
  return { got, took, item, move: (clientY) => fire(grip, "pointermove", { clientY }), drop: () => fire(grip, "lostpointercapture"), cancel: () => fire(grip, "pointercancel"), key: (key) => fire(page, "keydown", { key }), scroll: (by) => { scroll += by; fire(page, "scroll"); } };
};
test("a room dragged: past every row it crosses, under the pointer when the page scrolls, Escape to give up", () => {
  const { window } = globalThis;
  const start = () => dragged(["a", "b", "c", "d"], (ev, done) => lib.secDragRow(ev, ".il-row", done), ".il-row");
  let d = start();
  assert.equal(d.took, true);
  d.move(330);
  d.drop();
  assert.deepEqual(d.got, ["b,c,d,a"], "in one move, past every row");
  d.move(20);
  assert.equal(d.got.length, 1, "put down: it follows no more");
  d = start();
  d.move(130);
  d.scroll(200);
  assert.equal(d.item.getBoundingClientRect().top, 110, "under the pointer though the page scrolled");
  d.drop();
  assert.deepEqual(d.got, ["b,c,d,a"]);
  for (const end of ["key", "cancel"]) {
    d = start();
    d.move(330);
    d.key("a");
    assert.equal(d.got.length, 0);
    d[end]("Escape");
    assert.deepEqual(d.got, ["a,b,c,d"], "back where it was");
    assert.equal(d.item.style.transform, "");
  }
  globalThis.window = window;
});

test("garage: the car chosen is drawn in it, the one of the drawing without; its picker writes the setting", async () => {
  const { el, calls, body } = await home({ inv: settings({ house_cars: { garage: { model: "renault-espace" } } }) });
  const drawn = () => {
    body();
    return el._arts.get("house").svg;
  };
  assert.match(drawn(), /<image[^>]*renault-espace\.svg/);
  assert.match(body("settings"), /<security-panel-car-picker[^>]*data-keep="car:garage"/);
  el._setCar("garage", { car: "bmw-x5", paint: "aa3322" });
  assert.deepEqual(calls.at(-1), { type: "security_panel/update_settings", house_cars: { garage: { model: "bmw-x5", paint: "aa3322" } } });
  el._setCar("garage", {});
  assert.deepEqual(calls.at(-1).house_cars, {});
  assert.doesNotMatch(drawn(), /<image/);
});

test("a short building has the same rooms, without the floors of the neighbours", () => {
  const draw = (style, short) => hmHouseSvg({ floors: [{ rooms: [{ type: "living" }, { type: "kitchen" }] }, { rooms: [{ type: "bedroom" }] }], style, short, w: 1040, u: "t", label: "" });
  const room = (d) => d.places.map((p) => [p.left, p.width, (p.height * 1040) / d.ratio].map((v) => v.toFixed(1)));
  const [full, short] = [draw("apartment", false), draw("apartment", true)];
  assert.ok(1040 / full.ratio - 1040 / short.ratio > 200);
  assert.ok(Math.abs(full.spare - (1 / full.ratio - 1 / short.ratio)) < 1e-9, "what it saves, for house-fit.js");
  assert.deepEqual(room(short), room(full));
  assert.equal(draw("chalet", true).svg, draw("chalet", false).svg, "the other houses have none");
});

test("the building goes without its neighbours' floors when the whole of it does not fit on the screen", () => {
  const kept = [globalThis.innerWidth, globalThis.innerHeight];
  let drawn = 0;
  // 800 px wide, 160 px more when whole; the garden under it ends 100 px lower
  const p = Object.assign(Object.create(lib.SecurityPanel.prototype), { _tab: "overview", _render: () => (drawn += 1), _arts: new Map([["house", { spare: 0.2 }]]) });
  const house = () => 900 - (p._short ? 160 : 0);
  const cut = (bottom) => ({ parentElement: { getBoundingClientRect: () => ({ width: 800, bottom }) } });
  Object.defineProperty(p, "shadowRoot", { value: { querySelector: (q) => (q.includes('"house"') ? cut(house()) : cut(house() + 100)) } });
  const at = (width, height) => {
    Object.assign(globalThis, { innerWidth: width, innerHeight: height });
    p._fitHouse();
    return !!p._short;
  };
  try {
    assert.equal(at(1440, 1000), false, "it fits");
    assert.equal(at(1440, 999), true, "the garden would be out");
    assert.equal(at(1440, 999), true);
    assert.equal(at(1440, 1010), true, "not back for a scrollbar");
    assert.equal(at(1440, 1024), false);
    assert.equal(drawn, 2, "drawn again when it changes, only then");
    assert.equal(at(390, 700), false, "a phone keeps it whole");
  } finally {
    Object.assign(globalThis, { innerWidth: kept[0], innerHeight: kept[1] });
  }
});
