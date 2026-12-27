// Where the sensors are: the rooms of Home Assistant as places, on the floors of the house cut open, and what each room
// is drawn as (picked in the settings, else told by its name, else by the icon of its area). Nothing is drawn here
// (security-houses).

import { roomTold } from "./room-names.js";

const SEC_OUTSIDE_ICONS = /tree|flower|grass|gate|pool|fence|outdoor|patio|balcony|mailbox|greenhouse|sprout|umbrella|grill|parking|road|shed/;
const SEC_OUTSIDE_NAMES = /exterieur|exterior|esterno|outdoor|outside|dehors|terras|terrac|terraz|\btaras|jardi|garden|garten|giardin|gradin|gradina|zahrad|\bvrt\b|ogrod|tuin|\bhave\b|tradgard|\bkert|\bdarz|balco|balko|patio|\byard|backyard|courtyard|piscin|\bpool|aussen|buiten|udendors|utomhus|varanda|veranda|quintal|zewnatrz|zewnetrz|\bbasta|dvorist|napolj|spolj|venk|vonku|kulter|driveway|\ballee\b|carport|\bshed\b|\babri|\bgate|portail|εξωτερ|κηπ|βεραντ|μπαλκον|улиц|(?<![а-я])сад(?![а-я])|терас|балкон|двор|надвор|градин|башт/;
// Drawn upstairs, under the ground, else on the ground floor, when Home Assistant doesn't say
const SEC_LEVELS = { bedroom: 1, baby: 1, kids: 1, teen: 1, guest: 1, bathroom: 1, toilet: 1, laundry: -1, cellar: -1 };
const SEC_ROOMS_A_LEVEL = 4;

const secPlain = (name) => (name || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** What a room is, picked or told; nothing when it is not known. */
const secRoomKnown = (area, name, chosen, language) => chosen?.[area?.area_id] || roomTold(name, area?.icon, language);
/** What a room is drawn as: the illustration picked for its area, else what its name or its icon tells. */
export const secRoomKind = (area, name, chosen, language) => secRoomKnown(area, name, chosen, language) || "living";

const secIsOutside = (area, name) => SEC_OUTSIDE_ICONS.test(area?.icon || "") || (!area?.icon && SEC_OUTSIDE_NAMES.test(secPlain(name)));

/** Where a room can be put, and what the settings keep of it; nothing is kept of one that goes by itself. */
export const SEC_PLACES = { inside: false, basement: true, outside: "outside" };
// Named outside, but held by the house
const SEC_ON_THE_HOUSE = ["balcony", "veranda"];
// Drawn as one of these, a room is outside by itself
const SEC_OPEN_AIR = ["facade", "garden", "pool", "terrace"];
// Where a room can really be, by what it is drawn as: these are never inside, those can be under the ground, or out of the house
const SEC_NEVER_IN = ["facade", "garden", "terrace"];
const SEC_UNDER = ["bedroom", "kids", "teen", "guest", "games", "cinema", "gym", "office", "bathroom", "toilet", "laundry", "corridor", "garage", "workshop", "cellar", "pool"];
const SEC_OUT = ["facade", "garden", "terrace", "pool", "kitchen", "office", "guest", "gym", "toilet", "garage", "workshop"];
/** The places of a room that can be chosen, all of them when nothing tells what it is (no `kind`); `now`: where it goes by itself, always one of them. */
export const secChoices = (kind, now) => Object.keys(SEC_PLACES).filter((to) => !kind || to === now || (to === "inside" ? !SEC_NEVER_IN.includes(kind) : (to === "basement" ? SEC_UNDER : SEC_OUT).includes(kind)));
/** What the settings say of the place of a room (`said`), unless it can't be there: it then goes by itself. */
export const secSaid = (kind, said) => (secChoices(kind).some((to) => SEC_PLACES[to] === said) ? said : undefined);
/**
 * Where the rooms are drawn: `levels`, from top to bottom ({ name, under, rooms }), and those `outside`, with what the
 * settings say. `of(room)` gives its { id, kind, loose (on no floor), basement (one of SEC_PLACES) }; `order`: the ids, the
 * first on the left; `out`: the rooms that are outside by themselves. A garden is
 * outside and a cellar on no floor in the basement by themselves, an attic is over every floor.
 */
export const secPlace = (levels, order, of, out = []) => {
  const outside = [...out];
  const moved = [[], []];
  const placed = levels
    .map((l) => ({
      ...l,
      rooms: l.rooms.filter((r) => {
        const { kind, loose, basement } = of(r);
        if (basement === "outside" || (basement === undefined && SEC_OPEN_AIR.includes(kind))) {
          outside.push(r);
          return false;
        }
        const under = basement ?? (l.under || (kind === "cellar" && !!loose));
        if (under !== l.under) moved[under ? 1 : 0].push(r);
        return under === l.under;
      }),
    }))
    .filter((l) => l.rooms.length);
  for (const [n, rooms] of moved.entries()) {
    if (!rooms.length) continue;
    const under = n === 1;
    const near = under ? placed.find((l) => l.under) : placed.findLast((l) => !l.under);
    if (near) near.rooms.push(...rooms);
    else placed[under ? "push" : "unshift"]({ name: "", under, rooms });
  }
  const rank = new Map(order.map((id, n) => [id, n]));
  const at = (r) => rank.get(of(r).id) ?? order.length;
  for (const own of [outside, ...placed.map((l) => l.rooms)]) own.sort((a, b) => at(a) - at(b));
  const high = placed.filter((l) => !l.under).flatMap((l) => l.rooms);
  const attic = placed.flatMap((l) => l.rooms).length > 1 && high.find((r) => of(r).kind === "attic");
  if (!attic) return { levels: placed, outside };
  const rest = placed.map((l) => ({ ...l, rooms: l.rooms.filter((r) => r !== attic) })).filter((l) => l.rooms.length);
  return { levels: [{ name: "", attic: true, under: false, rooms: [attic] }, ...rest], outside };
};
/** The ids of every level, `id` one place to the left (-1) or to the right (1) on its own, over those left out (`hidden`). */
export const secMove = (levels, id, by, hidden = []) => levels.flatMap((ids) => {
  const from = ids.indexOf(id);
  let to = from + by;
  while (hidden.includes(ids[to])) to += by;
  if (from < 0 || to < 0 || to >= ids.length) return ids;
  const next = [...ids];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
});
const secRoomId = (r) => r.area?.area_id || r.key;
const secPlaceSaid = (r, settings) => secSaid(r.known && r.kind, settings.house_basement?.[secRoomId(r)]);
/** The levels, from top to bottom: Home Assistant's floors by their level, else by what their rooms are. */
const secLevels = (hass, rooms, settings, out) => {
  const guess = (r) => SEC_LEVELS[r.kind] ?? 0;
  const floors = new Map();
  const loose = [];
  for (const r of rooms) {
    const floor = hass?.floors?.[r.area?.floor_id];
    if (!floor) loose.push(r);
    else if (floors.has(floor.floor_id)) floors.get(floor.floor_id).rooms.push(r);
    else floors.set(floor.floor_id, { name: floor.name || "", level: floor.level, rooms: [r] });
  }
  const levels = [...floors.values()];
  for (const f of levels) f.level ??= f.rooms.reduce((sum, r) => sum + guess(r), 0) / f.rooms.length;
  // A room on no floor goes on the one that suits it, else on the closest to the ground
  const known = levels.length > 0;
  for (const r of loose) {
    let f = levels.find((x) => Math.round(x.level) === guess(r));
    if (!f && known) f = levels.reduce((a, b) => (Math.abs(b.level) < Math.abs(a.level) ? b : a));
    if (f) f.rooms.push(r);
    else levels.push({ name: "", level: guess(r), rooms: [r] });
  }
  // Everything upstairs: that is the ground floor
  if (!known && !levels.some((f) => f.level === 0)) for (const f of levels) if (f.level === 1) f.level = 0;
  return secPlace(
    levels.sort((a, b) => b.level - a.level).map(({ name, level, rooms: own }) => ({ name, under: level <= -0.5, rooms: own })),
    settings.house_order || [],
    (r) => ({ id: secRoomId(r), kind: r.kind, loose: loose.includes(r), basement: secPlaceSaid(r, settings) }),
    out,
  );
};
/** A crowded level is spread over rows: every room is drawn, wide enough for its label. */
const secRows = (f) => {
  const n = Math.ceil(f.rooms.length / SEC_ROOMS_A_LEVEL);
  const cut = (k) => Math.round((k * f.rooms.length) / n);
  return Array.from({ length: n }, (_, k) => ({ under: f.under, rooms: f.rooms.slice(cut(k), cut(k + 1)) }));
};

/**
 * The rows of the sensors (secSensorRows) by place: { rooms, others, levels, floors }, a place being { key, name, area,
 * kind, known (is it told, or picked), rows }; `settings`: what was picked for each area (house_rooms, house_basement, house_order, house_hidden). `rooms`: those of the house, on its
 * `levels`; `floors`: their rows, without the rooms left out; `others`: outside, then what is in no room (its key is "").
 */
export const secPlaces = (hass, rows, settings = {}) => {
  const areas = new Map(Object.values(hass?.areas || {}).map((a) => [a.name, a]));
  const places = new Map();
  for (const row of rows) {
    const key = row.item.area || "";
    if (!places.has(key)) places.set(key, { key, name: key, area: areas.get(key), kind: secRoomKind(areas.get(key), key, settings.house_rooms, hass?.language), known: !!secRoomKnown(areas.get(key), key, settings.house_rooms, hass?.language), rows: [] });
    places.get(key).rows.push(row);
  }
  const all = [...places.values()].sort((a, b) => !a.key - !b.key || a.name.localeCompare(b.name));
  const nowhere = all.filter((p) => !p.key);
  // Outside by what they are, unless the settings put them in the house
  const out = all.filter((p) => p.key && secPlaceSaid(p, settings) === undefined && !SEC_ON_THE_HOUSE.includes(p.kind) && secIsOutside(p.area, p.name));
  const { levels, outside } = secLevels(hass, all.filter((p) => p.key && !out.includes(p)), settings, out);
  const others = [...outside, ...nowhere];
  const rooms = all.filter((p) => !others.includes(p));
  // Left out once placed: a floor stays where it is without them
  const shown = levels.map((l) => ({ ...l, rooms: l.rooms.filter((r) => !settings.house_hidden?.includes(secRoomId(r))) }));
  return { rooms, others, levels, floors: shown.flatMap(secRows) };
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
