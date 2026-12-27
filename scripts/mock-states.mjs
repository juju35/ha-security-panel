// The mock home of the tests and of the README captures: an alarm, two locks, four doors, five windows, a garage door,
// three cameras, detectors, three people and an evening of activity. Neutral names, a fixed time.
import { PICTURES } from "./mock-cameras.mjs";

export const NOW = Date.parse("2026-12-02T21:43:00Z");
const MIN = 60000;
const at = (min) => new Date(NOW - min * MIN).toISOString();

export const states = {};
const add = (entity, name, state, minutes, attributes = {}) => {
  states[entity] = { entity_id: entity, state, attributes: { friendly_name: name, ...attributes }, last_changed: at(minutes), last_updated: at(minutes) };
  return { entity, name, area: null };
};
const item = (area, kind, entity, name, state, minutes, attributes) => ({ ...add(entity, name, state, minutes, attributes), area, ...(kind ? { kind } : {}) });
const camera = (key, name, picture, extra = {}) => {
  add(`camera.${key}`, name, "streaming", 600, { supported_features: 2, entity_picture: PICTURES[picture] });
  return { camera: `camera.${key}`, name, area: null, sd: null, privacy: null, ptz: null, motion: [], ...extra };
};

add("sensor.hallway_smoke_battery", "Hallway smoke battery", "14", 900, { device_class: "battery", unit_of_measurement: "%" });
add("switch.garden_privacy", "Garden privacy", "off", 900);

export const inventory = {
  alarms: [item(null, null, "alarm_control_panel.home", "Home alarm", "disarmed", 300, { supported_features: 7, code_format: "number", code_arm_required: false })],
  locks: [item("Entrance", null, "lock.front_door", "Front door", "locked", 25, { supported_features: 0 }), item("Garage", null, "lock.side_door", "Side door", "locked", 190)],
  openings: [
    item("Bathroom", "window", "binary_sensor.bathroom_window", "Bathroom window", "on", 38, { device_class: "window" }),
    item("Bedroom", "window", "binary_sensor.bedroom_window", "Bedroom window", "off", 500, { device_class: "window" }),
    item("Entrance", "door", "binary_sensor.front_door", "Front door", "off", 26, { device_class: "door" }),
    item("Garage", "garage", "cover.garage_door", "Garage door", "open", 84, { device_class: "garage", supported_features: 11 }),
    item("Garage", "door", "binary_sensor.side_door", "Side door", "off", 191, { device_class: "door" }),
    item("Kitchen", "door", "binary_sensor.kitchen_door", "Patio door", "off", 240, { device_class: "door" }),
    item("Kitchen", "window", "binary_sensor.kitchen_window", "Kitchen window", "off", 420, { device_class: "window" }),
    item("Living room", "window", "binary_sensor.living_room_window", "Living room window", "off", 700, { device_class: "window" }),
    item("Office", "window", "binary_sensor.office_window", "Office window", "off", 800, { device_class: "window" }),
    item("Laundry", "door", "binary_sensor.laundry_door", "Laundry door", "off", 260, { device_class: "door" }),
  ],
  detectors: [
    item("Bedroom", "smoke", "binary_sensor.bedroom_smoke", "Bedroom smoke", "off", 9000, { device_class: "smoke" }),
    { ...item("Hallway", "smoke", "binary_sensor.hallway_smoke", "Hallway smoke", "off", 9000, { device_class: "smoke" }), battery: "sensor.hallway_smoke_battery" },
    item("Kitchen", "smoke", "binary_sensor.kitchen_smoke", "Kitchen smoke", "off", 9000, { device_class: "smoke" }),
    item("Laundry", "co", "binary_sensor.boiler_co", "Boiler", "off", 9000, { device_class: "carbon_monoxide" }),
    item("Bathroom", "leak", "binary_sensor.bathroom_leak", "Under the bath", "off", 9000, { device_class: "moisture" }),
    item("Kitchen", "leak", "binary_sensor.dishwasher_leak", "Dishwasher", "off", 9000, { device_class: "moisture" }),
    item("Laundry", "leak", "binary_sensor.washer_leak", "Washing machine", "off", 9000, { device_class: "moisture" }),
    item("Hallway", "motion", "binary_sensor.hallway_motion", "Hallway motion", "off", 2, { device_class: "motion" }),
    item("Living room", "motion", "binary_sensor.living_room_motion", "Living room motion", "off", 12, { device_class: "motion" }),
  ],
  cameras: [camera("driveway", "Driveway", "drive"), camera("front_door", "Front door", "door"), camera("garden", "Garden", "garden", { privacy: "switch.garden_privacy" })],
  doorbells: [add("event.doorbell", "Doorbell", at(176), 176, { device_class: "doorbell" })],
  people: [add("person.alex", "Alex", "home", 303), add("person.robin", "Robin", "Work", 400), add("person.sam", "Sam", "home", 85)],
  settings: { show_house: true, house: "juju35", house_rooms: { bedroom: "guest" }, show_cameras: true, show_people: true, sidebar_badge: true, admin_only: false, overview_cameras: ["camera.driveway", "", ""] },
};

// The floors and the rooms of the home, as Home Assistant keeps them; the lights that are on this evening
export const floors = { first: { floor_id: "first", name: "First floor", level: 1 }, ground: { floor_id: "ground", name: "Ground floor", level: 0 }, basement: { floor_id: "basement", name: "Basement", level: -1 } };
const ROOMS = { Bathroom: "first", Bedroom: "first", Office: "first", Entrance: "ground", Garage: "ground", Hallway: "ground", Kitchen: "ground", "Living room": "ground", Laundry: "basement" };
const areaId = (name) => name.toLowerCase().replace(" ", "_");
export const areas = Object.fromEntries(Object.entries(ROOMS).map(([name, floor_id]) => [areaId(name), { area_id: areaId(name), name, floor_id, icon: null }]));
export const entities = Object.fromEntries(["Kitchen", "Living room", "Office"].map((name) => [`light.${areaId(name)}`, { entity_id: `light.${areaId(name)}`, area_id: areaId(name) }]));
for (const id of Object.keys(entities)) add(id, id, "on", 60);

const log = (minutes, entity_id, state) => ({ when: (NOW - minutes * MIN) / 1000, entity_id, state });
export const logbook = [
  log(38, "binary_sensor.bathroom_window", "on"),
  log(25, "lock.front_door", "locked"),
  log(26, "binary_sensor.front_door", "off"),
  log(27, "binary_sensor.front_door", "on"),
  log(28, "lock.front_door", "unlocked"),
  log(84, "cover.garage_door", "open"),
  log(85, "person.sam", "home"),
  log(176, "event.doorbell", at(176)),
  log(190, "lock.side_door", "locked"),
  log(191, "binary_sensor.side_door", "off"),
  log(194, "binary_sensor.side_door", "on"),
  log(300, "alarm_control_panel.home", "disarmed"),
  log(302, "binary_sensor.front_door", "off"),
  log(303, "binary_sensor.front_door", "on"),
  log(303, "person.alex", "home"),
  log(305, "binary_sensor.kitchen_door", "off"),
  log(352, "binary_sensor.kitchen_door", "on"),
  log(400, "person.robin", "Work"),
  log(790, "alarm_control_panel.home", "armed_away"),
  log(792, "binary_sensor.front_door", "off"),
  log(793, "binary_sensor.front_door", "on"),
  log(793, "person.alex", "not_home"),
  log(795, "person.sam", "not_home"),
  log(796, "person.robin", "not_home"),
  log(840, "binary_sensor.bathroom_window", "off"),
  log(872, "binary_sensor.bathroom_window", "on"),
  log(900, "alarm_control_panel.home", "disarmed"),
  log(1350, "alarm_control_panel.home", "armed_night"),
];
// The six days before, much alike: the night, everyone out, a window or a door for a while
const DAY = 1440;
for (let d = 1; d < 7; d++) {
  const back = d * DAY;
  const shift = (d * 17) % 60;
  logbook.push(
    ...[[300 - shift, "disarmed"], [790 + shift, "armed_away"], [900 - shift, "disarmed"], [1350 - shift, "armed_night"]].map(([min, state]) => log(back + min, "alarm_control_panel.home", state)),
    ...[[299 - shift, "home"], [793 + shift, "not_home"]].flatMap(([min, state]) => ["person.alex", "person.sam"].map((id) => log(back + min, id, state))),
    log(back + 296 - shift, "binary_sensor.front_door", "off"),
    log(back + 298 - shift, "binary_sensor.front_door", "on"),
    log(back + 100 + shift, d % 2 ? "binary_sensor.kitchen_door" : "binary_sensor.bedroom_window", "off"),
    log(back + 150 + 2 * shift, d % 2 ? "binary_sensor.kitchen_door" : "binary_sensor.bedroom_window", "on"),
  );
}
/** The states before the first line of the logbook. */
const before = { "alarm_control_panel.home": "disarmed", "person.alex": "home", "person.sam": "home", "person.robin": "home" };

const change = (id, state, minutes) => ({ [id]: { ...states[id], state, last_changed: at(minutes), last_updated: at(minutes) } });
/** Other evenings of the same home: everything closed, and a leak with the alarm set off. */
export const scenarios = {
  closed: { ...states, ...change("binary_sensor.bathroom_window", "off", 4), ...change("cover.garage_door", "closed", 3) },
  alert: { ...states, ...change("cover.garage_door", "closed", 70), ...change("binary_sensor.bathroom_window", "off", 30), ...change("binary_sensor.dishwasher_leak", "on", 3) },
  alarm: { ...states, ...change("alarm_control_panel.home", "triggered", 1), ...change("cover.garage_door", "closed", 70), ...change("binary_sensor.bathroom_window", "off", 30), ...change("binary_sensor.side_door", "on", 1) },
};

// ── The alarm of the same home, as Alarmo tells it: an alarm per area under the master one ──
add("alarm_control_panel.house", "House alarm", "disarmed", 300);
add("alarm_control_panel.garage", "Garage alarm", "disarmed", 300);
add("light.hallway", "Hallway light", "off", 90);
add("notify.phone", "Phone", "unknown", 90);
const mode = (enabled, exit_time = 60) => ({ enabled, exit_time, entry_time: 30, trigger_time: 180 });
const alarmArea = (area_id, name) => ({ area_id, name, modes: { armed_away: mode(true), armed_home: mode(true, 0), armed_night: mode(true, 0), armed_vacation: mode(false), armed_custom_bypass: mode(false) } });
const PERIMETER = ["binary_sensor.front_door", "binary_sensor.kitchen_door", "binary_sensor.kitchen_window", "binary_sensor.bathroom_window", "binary_sensor.bedroom_window", "binary_sensor.living_room_window"];
const watched = (entity_id, type, modes, more = {}) => ({
  entity_id, type, modes, area: "house", enabled: true, use_exit_delay: false, use_entry_delay: false, arm_on_close: false, allow_open: false, auto_bypass: false, auto_bypass_modes: [], trigger_unavailable: false, always_on: false, entry_delay: null, delay_on: null,
  groups: PERIMETER.includes(entity_id) ? ["1"] : [],
  ...more,
});
const delayed = { use_exit_delay: true, use_entry_delay: true };
const automation = (automation_id, name, type, trigger, action) => ({ automation_id, name, type, enabled: true, triggers: [trigger], actions: [action] });
export const alarmo = {
  "alarmo/areas": { house: alarmArea("house", "House"), garage: alarmArea("garage", "Garage") },
  "alarmo/sensors": Object.fromEntries(
    [
      ...["bathroom", "bedroom", "kitchen", "living_room"].map((w) => watched(`binary_sensor.${w}_window`, "window", ["armed_away", "armed_night"])),
      watched("binary_sensor.front_door", "door", ["armed_away", "armed_night"], delayed),
      watched("binary_sensor.kitchen_door", "door", ["armed_away", "armed_night"]),
      watched("binary_sensor.side_door", "door", ["armed_away"], { ...delayed, area: "garage" }),
      watched("cover.garage_door", "door", ["armed_away"], { ...delayed, area: "garage" }),
      watched("binary_sensor.hallway_motion", "motion", ["armed_away"], { ...delayed, allow_open: true }),
      ...["bedroom_smoke", "hallway_smoke", "kitchen_smoke", "boiler_co", "washer_leak"].map((e) => watched(`binary_sensor.${e}`, "environmental", ["armed_away", "armed_home", "armed_night"], { always_on: true })),
    ].map((s) => [s.entity_id, s]),
  ),
  "alarmo/sensor_groups": { 1: { group_id: "1", name: "Perimeter", entities: PERIMETER, timeout: 300, event_count: 2 } },
  "alarmo/config": { code_arm_required: false, code_disarm_required: true, code_mode_change_required: true, code_format: "number", disarm_after_trigger: false, ignore_blocking_sensors_after_trigger: false, trigger_time: 180, master: { enabled: true, name: "Home" }, mqtt: { enabled: false, state_topic: "alarmo/state", command_topic: "alarmo/command", event_topic: "alarmo/event", require_code: true, state_payload: {}, command_payload: {} } },
  "alarmo/users": Object.fromEntries([["1", "Alex", {}], ["2", "Robin", { is_override_code: true }], ["3", "Guest", { enabled: false, can_arm: false, area_limit: ["house"] }]].map(([user_id, name, more]) => [user_id, { user_id, name, enabled: true, code: "aGFzaGVk", can_arm: true, can_disarm: true, is_override_code: false, code_format: "number", code_length: 4, area_limit: [], ...more }])),
  "alarmo/automations": Object.fromEntries(
    [
      automation("1", "Alarm triggered", "notification", { event: "triggered", area: 0, modes: [] }, { service: "notify.phone", data: { title: "Home", message: "Opened: {{open_sensors}}", data: { push: { sound: "alarm" } } } }),
      automation("2", "Failed to arm", "notification", { event: "arm_failure", area: 0, modes: [] }, { service: "notify.phone", data: { title: "", message: "Still open: {{open_sensors}}" } }),
      automation("3", "Hallway light", "action", { event: "pending", area: "house", modes: ["armed_away"] }, { service: "light.turn_on", entity_id: "light.hallway" }),
    ].map((a) => [a.automation_id, a]),
  ),
  "alarmo/entities": [{ entity_id: "alarm_control_panel.home", area_id: 0 }, { entity_id: "alarm_control_panel.house", area_id: "house" }, { entity_id: "alarm_control_panel.garage", area_id: "garage" }],
};

// ── The same home filmed by Frigate, with recordings of its front door: a folder per day, a file and its picture each ──
const FILMED = Object.keys(states).filter((id) => id.startsWith("camera."));
scenarios.filmed = { ...states, ...Object.fromEntries(FILMED.map((id) => [id, { ...states[id], attributes: { ...states[id].attributes, camera_name: id.slice(7), client_id: "frigate" } }])) };
export const filmed = { ...inventory, settings: { ...inventory.settings, recordings: { "camera.front_door": "/media/front_door" } } };
/** A home with eleven cameras, all on the overview, six of them with recordings. */
const MORE = [["back_door", "Back door", "door"], ["garage", "Garage", "drive"], ["gate", "Gate", "drive"], ["patio", "Patio", "garden"], ["pool", "Pool", "garden"], ["side_door", "Side door", "door"], ["street", "Street", "drive"], ["terrace", "Terrace", "garden"]];
const RECORDED = ["driveway", "front_door", "garden", "gate", "pool", "street"];
export const many = {
  ...inventory,
  cameras: [...inventory.cameras, ...MORE.map(([key, name]) => ({ ...inventory.cameras[0], camera: `camera.${key}`, name }))],
  settings: { ...inventory.settings, overview_all: true, recordings: Object.fromEntries(RECORDED.map((k) => [`camera.${k}`, `/media/${k}`])) },
};
scenarios.many = { ...states, ...Object.fromEntries(MORE.map(([key, name, picture]) => [`camera.${key}`, { ...states["camera.driveway"], entity_id: `camera.${key}`, attributes: { ...states["camera.driveway"].attributes, friendly_name: name, entity_picture: PICTURES[picture] } }])) };
/** The camera of the garden has two lenses (Tapo Cameras: a telephoto camera on the same device). */
export const lens = { ...inventory, cameras: [...inventory.cameras, { ...inventory.cameras.find((c) => c.camera === "camera.garden"), camera: "camera.garden_telephoto" }] };
const TELE = PICTURES.garden.replace(encodeURIComponent('viewBox="0 0 260 150"'), encodeURIComponent('viewBox="140 76 104 60"'));
scenarios.lens = { ...states, "camera.garden_telephoto": { ...states["camera.garden"], entity_id: "camera.garden_telephoto", attributes: { ...states["camera.garden"].attributes, entity_picture: `${TELE}#` } } };
export const lensEntities = Object.fromEntries(["camera.garden", "camera.garden_telephoto"].map((id) => [id, { entity_id: id, device_id: "garden_camera", platform: "tapo_cameras", ...(id.endsWith("telephoto") ? { translation_key: "telephoto" } : {}) }]));
const EVENTS = [
  ["e1", "front_door", "person", 4, 18, 0.92],
  ["e2", "driveway", "car", 47, 6, 0.81],
  ["e3", "garden", "cat", 80, 42, 0.95],
  ["e4", "front_door", "person", 126, 31, 0.88],
  ["e5", "driveway", "person", 156, 72, 0.9],
  ["e6", "garden", "dog", 216, 9, 0.77],
].map(([id, camera, label, ago, length, score]) => ({ id, camera, label, start_time: (NOW - ago * MIN) / 1000, end_time: (NOW - ago * MIN) / 1000 + length, has_clip: true, data: { top_score: score } }));
const CLIPS = ["07-48-10_07-49-02", "12-15-30_12-16-05", "17-40-00_17-42-30", "21-05-12_21-05-52"];
// Every camera but the pool's filmed the evening's visitor
const POOL = ["14-10-00_14-52-00", "16-05-00_16-25-00"];
const picture = (key) => scenarios.many[`camera.${key}`].attributes.entity_picture;
/** What Home Assistant answers about the events and the recordings. */
/** What the logbook has more on the evening of an alert or an alarm: the same home closed, then what set it off. */
const CLOSED = [log(30, "binary_sensor.bathroom_window", "off"), log(70, "cover.garage_door", "closed")];
const LATER = { alert: [log(3, "binary_sensor.dishwasher_leak", "on"), ...CLOSED], alarm: [log(1, "alarm_control_panel.home", "triggered"), log(1, "binary_sensor.side_door", "on"), ...CLOSED] };
export const mockWS = (msg, scenario) => {
  if (msg.type === "logbook/get_events") return [...(LATER[scenario] || []), ...logbook].filter((e) => e.when * 1000 >= Date.parse(msg.start_time));
  if (msg.type === "history/history_during_period") {
    // The state of each entity when the period starts
    const start = Date.parse(msg.start_time) / 1000;
    const last = (id) => logbook.filter((e) => e.entity_id === id && e.when <= start).sort((a, b) => b.when - a.when)[0]?.state || before[id];
    return Object.fromEntries(msg.entity_ids.filter(last).map((id) => [id, [{ s: last(id), lu: start }]]));
  }
  const [root, key] = /^media-source:\/\/media_source\/local\/(\w+)/.exec(msg.media_content_id) || [];
  if (msg.type === "frigate/events/get") return EVENTS.filter((e) => msg.cameras.includes(e.camera) && e.start_time >= msg.after && (!msg.before || e.start_time < msg.before));
  if (msg.type === "auth/sign_path") return { path: picture(EVENTS.find((e) => msg.path.includes(e.id)).camera) };
  if (msg.type === "media_source/resolve_media") return { url: picture(key) };
  if (msg.type !== "media_source/browse_media") return null;
  if (msg.media_content_id === root) return { children: [0, 1, 2].map((n) => new Date(NOW - n * 864e5).toISOString().slice(0, 10)).map((title) => ({ title, media_content_id: `${root}/${title}`, can_expand: true, media_class: "directory" })) };
  return { children: (key === "pool" ? POOL : CLIPS).flatMap((f) => [["mp4", "video"], ["jpg", "image"]].map(([ext, kind]) => ({ title: `${f}.${ext}`, media_content_id: `${msg.media_content_id}/${f}.${ext}`, can_play: true, media_class: kind }))) };
};
