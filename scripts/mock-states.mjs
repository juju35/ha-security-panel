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
  people: [add("person.alex", "Alex", "home", 150), add("person.robin", "Robin", "not_home", 400), add("person.sam", "Sam", "home", 85)],
  settings: { show_cameras: true, show_people: true, sidebar_badge: true, admin_only: false, overview_cameras: ["camera.driveway", "", ""] },
};

const log = (minutes, entity_id, state) => ({ when: (NOW - minutes * MIN) / 1000, entity_id, state });
export const logbook = [
  log(38, "binary_sensor.bathroom_window", "on"),
  log(25, "lock.front_door", "locked"),
  log(26, "binary_sensor.front_door", "off"),
  log(27, "binary_sensor.front_door", "on"),
  log(28, "lock.front_door", "unlocked"),
  log(84, "cover.garage_door", "open"),
  log(85, "person.sam", "home"),
  log(150, "person.alex", "home"),
  log(176, "event.doorbell", at(176)),
  log(190, "lock.side_door", "locked"),
  log(191, "binary_sensor.side_door", "off"),
  log(194, "binary_sensor.side_door", "on"),
  log(300, "alarm_control_panel.home", "disarmed"),
  log(400, "person.robin", "not_home"),
  log(760, "alarm_control_panel.home", "armed_night"),
  log(1290, "alarm_control_panel.home", "disarmed"),
];

const change = (id, state, minutes) => ({ [id]: { ...states[id], state, last_changed: at(minutes), last_updated: at(minutes) } });
/** Other evenings of the same home: everything closed, and a leak with the alarm set off. */
export const scenarios = {
  closed: { ...states, ...change("binary_sensor.bathroom_window", "off", 4), ...change("cover.garage_door", "closed", 3) },
  alert: { ...states, ...change("cover.garage_door", "closed", 70), ...change("binary_sensor.bathroom_window", "off", 30), ...change("binary_sensor.dishwasher_leak", "on", 3) },
  alarm: { ...states, ...change("alarm_control_panel.home", "triggered", 1), ...change("cover.garage_door", "closed", 70), ...change("binary_sensor.bathroom_window", "off", 30), ...change("binary_sensor.side_door", "on", 1) },
};
