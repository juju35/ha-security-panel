// Where the sensors are: the rooms of Home Assistant as places, on the floors of the house cut open, and what each room
// is drawn as (picked in the settings, else told by its name, else by the icon of its area). Nothing is drawn here
// (security-houses).

import { roomTold } from "./room-names.js";

const SEC_OUTSIDE_ICONS = /tree|flower|grass|gate|pool|fence|outdoor|patio|balcony|mailbox|greenhouse|sprout|umbrella|grill|parking|road|shed/;
const SEC_OUTSIDE_NAMES = /exterieur|exterior|esterno|outdoor|outside|dehors|terras|terrac|terraz|\btaras|jardi|garden|garten|giardin|gradin|gradina|zahrad|\bvrt\b|ogrod|tuin|\bhave\b|tradgard|\bkert|\bdarz|balco|balko|patio|\byard|backyard|courtyard|piscin|\bpool|aussen|buiten|udendors|utomhus|varanda|veranda|quintal|zewnatrz|zewnetrz|\bbasta|dvorist|napolj|spolj|venk|vonku|kulter|driveway|\ballee\b|carport|\bshed\b|\babri|\bgate|portail|εξωτερ|κηπ|βεραντ|μπαλκον|улиц|(?<![а-я])сад(?![а-я])|терас|балкон|двор|надвор|градин|башт/;
// Drawn upstairs, under the ground, else on the ground floor, when Home Assistant doesn't say
const SEC_LEVELS = { bedroom: 1, baby: 1, kids: 1, teen: 1, guest: 1, bathroom: 1, toilet: 1, attic: 1, laundry: -1, cellar: -1 };
const SEC_ROOMS_A_LEVEL = 4;

const secPlain = (name) => (name || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** What a room is drawn as: the illustration picked for its area, else what its name or its icon tells. */
export const secRoomKind = (area, name, chosen) => chosen?.[area?.area_id] || roomTold(name, area?.icon) || "living";

const secIsOutside = (area, name) => SEC_OUTSIDE_ICONS.test(area?.icon || "") || (!area?.icon && SEC_OUTSIDE_NAMES.test(secPlain(name)));

/** The levels, from top to bottom: Home Assistant's floors by their level, else by what their rooms are. */
const secFloors = (hass, rooms) => {
  const guess = (r) => SEC_LEVELS[r.kind] ?? 0;
  const floors = new Map();
  const loose = [];
  // An attic is over every floor; the houses open under their roof draw it there
  const attic = rooms.length > 1 && rooms.find((r) => r.kind === "attic");
  for (const r of rooms) {
    if (r === attic) continue;
    const floor = hass?.floors?.[r.area?.floor_id];
    if (!floor) loose.push(r);
    else if (floors.has(floor.floor_id)) floors.get(floor.floor_id).rooms.push(r);
    else floors.set(floor.floor_id, { level: floor.level, rooms: [r] });
  }
  const levels = [...floors.values()];
  for (const f of levels) f.level ??= f.rooms.reduce((sum, r) => sum + guess(r), 0) / f.rooms.length;
  // A room on no floor goes on the one that suits it, else on the closest to the ground
  const known = levels.length > 0;
  for (const r of loose) {
    let f = levels.find((x) => Math.round(x.level) === guess(r));
    if (!f && known) f = levels.reduce((a, b) => (Math.abs(b.level) < Math.abs(a.level) ? b : a));
    if (f) f.rooms.push(r);
    else levels.push({ level: guess(r), rooms: [r] });
  }
  // Everything upstairs: that is the ground floor
  if (!known && !levels.some((f) => f.level === 0)) for (const f of levels) if (f.level === 1) f.level = 0;
  if (attic) levels.push({ level: Number.MAX_VALUE, rooms: [attic] });
  // A crowded level is spread over rows: every room is drawn, wide enough for its label
  return levels
    .sort((a, b) => b.level - a.level)
    .flatMap((f) => {
      const n = Math.ceil(f.rooms.length / SEC_ROOMS_A_LEVEL);
      const cut = (k) => Math.round((k * f.rooms.length) / n);
      return Array.from({ length: n }, (_, k) => ({ under: f.level <= -0.5, rooms: f.rooms.slice(cut(k), cut(k + 1)) }));
    });
};

/**
 * The rows of the sensors (secSensorRows) by place: { rooms, others, floors }, a place being { key, name, area, kind,
 * rows }; `chosen`: the illustrations picked, by area. `rooms`: those of the house, on its `floors`; `others`: outside, then what is in no room (its key is "").
 */
export const secPlaces = (hass, rows, chosen) => {
  const areas = new Map(Object.values(hass?.areas || {}).map((a) => [a.name, a]));
  const places = new Map();
  for (const row of rows) {
    const key = row.item.area || "";
    if (!places.has(key)) places.set(key, { key, name: key, area: areas.get(key), kind: secRoomKind(areas.get(key), key, chosen), rows: [] });
    places.get(key).rows.push(row);
  }
  const all = [...places.values()].sort((a, b) => !a.key - !b.key || a.name.localeCompare(b.name));
  const others = all.filter((p) => !p.key || secIsOutside(p.area, p.name));
  const rooms = all.filter((p) => !others.includes(p));
  return { rooms, others, floors: rooms.length ? secFloors(hass, rooms) : [] };
};

/** The lights of each area, by its id: a room is lit when one of them is on. */
export const secLights = (hass) => {
  const out = new Map();
  for (const [id, e] of Object.entries(hass?.entities || {})) {
    if (!id.startsWith("light.") || e.hidden) continue;
    const area = e.area_id || hass.devices?.[e.device_id]?.area_id;
    if (area) out.set(area, [...(out.get(area) || []), id]);
  }
  return out;
};
