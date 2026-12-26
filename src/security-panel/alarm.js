// Alarmo's side of the panel: its configuration, read and written through its own API, and what it means for a sensor
// (what keeps the alarm from arming, its groups, the options of a new one). Pure functions but for SecAlarm.
import { secDead, secDetector, secLock, secOpening } from "./model.js";

/** The modes of Alarmo, and the string of each one's name. */
export const SEC_ALARM_MODES = ["armed_home", "armed_away", "armed_night", "armed_vacation", "armed_custom_bypass"];
export const SEC_ALARM_TYPES = ["door", "window", "motion", "tamper", "environmental", "other"];
/** The options of a sensor that are a switch, in the order of its form. */
export const SEC_ALARM_FLAGS = ["use_exit_delay", "use_entry_delay", "arm_on_close", "auto_bypass", "allow_open", "trigger_unavailable", "always_on"];
// What Alarmo calls open; a cover on its way is neither open nor closed for it
const SEC_ALARM_OPEN = ["on", "open", "unlocked"];

/** The modes an area offers. */
export const secAreaModes = (area) => SEC_ALARM_MODES.filter((m) => area?.modes?.[m]?.enabled);

/** Whether a sensor, as it is now, keeps its area from arming in one of the modes it watches (Alarmo's own rule). */
export const secBlocks = (s, area, st) => {
  if (s.enabled === false) return false;
  const open = SEC_ALARM_OPEN.includes(st?.state);
  if (!(open || ((!st || st.state === "unavailable") && s.trigger_unavailable)) || (open && s.allow_open)) return false;
  return secAreaModes(area).some((m) => (s.always_on || (s.modes || []).includes(m)) && !(s.auto_bypass && (s.auto_bypass_modes || []).includes(m)));
};

const SEC_CLASS_TYPES = {
  door: ["door", "garage_door", "lock", "opening"],
  window: ["window"],
  environmental: ["carbon_monoxide", "gas", "heat", "moisture", "smoke", "safety"],
  motion: ["motion", "moving", "occupancy", "presence"],
  tamper: ["sound", "vibration", "tamper"],
};
/** Alarmo's type of a sensor, from its device class. */
export const secAlarmType = (cls) => Object.keys(SEC_CLASS_TYPES).find((t) => SEC_CLASS_TYPES[t].includes(cls)) || "other";

/** What a sensor put in the alarm starts with: what Alarmo's own editor gives its type. */
export const secAlarmNew = (entity, cls, area) => {
  const type = secAlarmType(cls);
  const delay = type === "door" || type === "motion";
  const skipped = { motion: ["armed_home", "armed_night", "armed_custom_bypass"], door: ["armed_custom_bypass"], window: ["armed_custom_bypass"], other: SEC_ALARM_MODES }[type] || [];
  return {
    entity_id: entity,
    type,
    area: area.area_id,
    enabled: true,
    modes: secAreaModes(area).filter((m) => !skipped.includes(m)),
    use_exit_delay: delay || type === "other",
    use_entry_delay: delay || type === "other",
    allow_open: type === "motion",
    always_on: type === "environmental",
  };
};

// ----- groups: `groups` (a list) from Alarmo 1.10.20, `group` (one at most) before -----

export const secGroupsOf = (s) => (Array.isArray(s.groups) ? s.groups : s.group ? [s.group] : []);

/**
 * The groups of a sensor once edited. The form keeps what it changed (`gAdd`, `gRm`), not a copy of the list: a group
 * joined elsewhere meanwhile stays, one deleted meanwhile is left out.
 */
export const secGroupsEdited = (s, draft, groups) => {
  const add = draft?.gAdd || [];
  const rm = draft?.gRm || [];
  const all = [...new Set([...secGroupsOf(s), ...add])].filter((g) => !rm.includes(g) && groups[g]);
  return Array.isArray(s.groups) ? all : all.slice(-1);
};

/** What Alarmo does to the groups a sensor leaves: deleted under two sensors; else more events than sensors never come. */
export const secGroupsLeft = (entity, ids, groups) => {
  const out = { deleted: [], lowered: [] };
  for (const g of ids.map((id) => groups[id]).filter(Boolean)) {
    const n = (g.entities || []).filter((e) => e !== entity).length;
    if (n < 2) out.deleted.push(g);
    else if (Number(g.event_count) > n) out.lowered.push({ g, n });
  }
  return out;
};

const secGroupField = (s, ids) => (Array.isArray(s.groups) ? { groups: ids } : { group: ids[0] ?? null });

/** What is written to save the form of a sensor: the sensor, then the groups it leaves with too many events. */
export const secSensorSave = (stored, draft, groups) => {
  const { gAdd: _a, gRm: _r, ...fields } = draft || {};
  const s = { ...stored, ...fields };
  const ids = secGroupsEdited(stored, draft, groups);
  const left = secGroupsLeft(s.entity_id, secGroupsOf(stored).filter((g) => !ids.includes(g)), groups);
  const sensor = {
    entity_id: s.entity_id,
    enabled: s.enabled !== false,
    type: s.type,
    area: s.area,
    modes: s.modes || [],
    ...Object.fromEntries(SEC_ALARM_FLAGS.map((f) => [f, !!s[f]])),
    auto_bypass_modes: s.auto_bypass ? s.auto_bypass_modes || [] : [],
    ...secGroupField(stored, ids),
  };
  return { sensor, groups: left.lowered.map(({ g, n }) => ({ group_id: g.group_id, event_count: n })) };
};

/** A group as written: at least two events, and never more than its sensors; null without a name or two sensors. */
export const secGroupSave = (g) => {
  const name = String(g.name || "").trim();
  const entities = [...new Set(g.entities || [])];
  if (!name || entities.length < 2) return null;
  const n = (v, least) => Math.max(least, Math.round(Number(v)) || 0);
  return { name, entities, timeout: n(g.timeout, 0), event_count: Math.min(n(g.event_count, 2), entities.length) };
};

// ----- the areas, the codes and the automations, as Alarmo wants them written -----

/** Seconds typed: a whole number, or `empty` when there is none. */
const secSeconds = (v, empty) => (v === "" || v === null || v === undefined || !Number.isFinite(Number(v)) ? empty : Math.max(0, Math.round(Number(v))));

/** The modes of an area, all of them (Alarmo replaces the whole map): as stored, but for `patch` in one of them. */
export const secModesSave = (area, mode, patch) => {
  const one = (m, p) => {
    // A delay left empty in Alarmo stays so; one cleared here is 0
    const delay = (f) => (f in p ? secSeconds(p[f], 0) : secSeconds(m[f], null));
    return { enabled: !!(p.enabled ?? m.enabled), exit_time: delay("exit_time"), entry_time: delay("entry_time"), trigger_time: delay("trigger_time") };
  };
  const stored = { [mode]: {}, ...area.modes };
  return { area_id: area.area_id, modes: Object.fromEntries(Object.entries(stored).map(([k, m]) => [k, one(m || {}, k === mode ? patch : {})])) };
};

const SEC_TOPICS = { state_topic: "alarmo/state", command_topic: "alarmo/command", event_topic: "alarmo/event" };
/** MQTT as written: every topic, and the payloads set in Alarmo, which this panel does not show. */
export const secMqttSave = (stored, patch) => {
  const m = { ...stored, ...patch };
  const topics = Object.fromEntries(Object.entries(SEC_TOPICS).map(([f, usual]) => [f, String(m[f] || "").trim() || usual]));
  const payloads = Object.fromEntries(["state_payload", "command_payload"].filter((f) => Object.keys(m[f] || {}).length).map((f) => [f, m[f]]));
  return { mqtt: { enabled: !!m.enabled, ...topics, require_code: m.require_code !== false, ...payloads } };
};

/** A user as written; null without a name, or without a code for a new one. A code only when it is typed. */
export const secUserSave = (stored, draft) => {
  const u = { ...stored, ...draft };
  const name = String(u.name || "").trim();
  const code = String(draft?.code || "");
  if (!name || !(stored?.user_id || code)) return null;
  const rights = { name, can_arm: !!u.can_arm, can_disarm: !!u.can_disarm, is_override_code: !!u.is_override_code, area_limit: u.area_limit || [] };
  if (!stored?.user_id) return { ...rights, code, enabled: true };
  return { ...rights, user_id: stored.user_id, ...(code ? { code, old_code: String(draft.old_code || "") } : {}) };
};

export const SEC_ALARM_EVENTS = ["triggered", "untriggered", "armed", "disarmed", "arm_failure", "arming", "pending"];
/** What an action can do to an entity, by domain; `turn_on` and `turn_off` for the others. */
const SEC_ACTIONS = { cover: ["close_cover", "open_cover"], lock: ["lock", "unlock"], scene: ["turn_on"] };
const SEC_ACTION_DOMAINS = ["switch", "light", "siren", "input_boolean", "script", "scene", "fan", "cover", "lock"];
export const secActionsOf = (entity) => SEC_ACTIONS[entity.split(".")[0]] || ["turn_on", "turn_off"];
export const secActionEntities = (hass) => Object.keys(hass.states).filter((id) => SEC_ACTION_DOMAINS.includes(id.split(".")[0]));

/** An automation as its form shows it: its first trigger and its first action. */
export const secAutomation = (a) => {
  const [tr = {}] = a.triggers || [];
  const [ac = {}] = a.actions || [];
  const entity = ac.entity_id || "";
  return {
    name: a.name || "",
    enabled: a.enabled,
    event: tr.event || "triggered",
    area: tr.area ? String(tr.area) : "0",
    modes: tr.modes || [],
    // A notify entity is called through notify.send_message: the form shows the entity itself
    target: ac.service === "notify.send_message" ? entity || ac.service : ac.service || "",
    title: ac.data?.title || "",
    message: ac.data?.message || "",
    entity_id: entity,
    action: ac.service?.split(".")[1] || "",
  };
};

/** The notify entity a target names; "" for a notify service. One not loaded now stays what it was saved as. */
export const secNotifyEntity = (hass, target, stored) => {
  if (!target.startsWith("notify.") || hass.services?.notify?.[target.slice(7)]) return "";
  if (hass.states[target]) return target;
  const [old] = stored?.actions || [];
  return old?.service === "notify.send_message" && old.entity_id === target ? target : "";
};

/**
 * An automation as written, null when it has nobody to tell or nothing to act on. Alarmo replaces the triggers and the
 * actions with those it is sent: the ones the form does not show go back as they were, and so do the other data of the
 * first action (push buttons, a sound…) while it calls the same thing.
 */
export const secAutomationSave = (hass, type, f, stored, usual) => {
  const trigger = { event: f.event, area: f.area === "0" ? 0 : f.area, modes: f.modes || [] };
  let action;
  if (type === "notification") {
    if (!f.target) return null;
    const entity = secNotifyEntity(hass, f.target, stored);
    action = { ...(entity ? { service: "notify.send_message", entity_id: entity } : { service: f.target }), data: { title: f.title || "", message: f.message || "" } };
  } else {
    if (!f.entity_id) return null;
    const known = [...secActionsOf(f.entity_id), ...(stored?.actions?.[0]?.entity_id === f.entity_id ? [stored.actions[0].service.split(".")[1]] : [])];
    action = { service: `${f.entity_id.split(".")[0]}.${known.includes(f.action) ? f.action : known[0]}`, entity_id: f.entity_id };
  }
  const [old] = stored?.actions || [];
  if (old?.data && old.service === action.service && (old.entity_id || "") === (action.entity_id || "")) action.data = { ...old.data, ...action.data };
  return {
    type,
    name: String(f.name || "").trim() || usual,
    triggers: [trigger, ...(stored?.triggers || []).slice(1)],
    actions: [action, ...(stored?.actions || []).slice(1)],
    ...(stored ? { automation_id: stored.automation_id } : { enabled: true }),
  };
};

// ----- the rows of the Sensors tab -----

const SEC_CLASS_KINDS = { garage_door: "garage", carbon_monoxide: "co", moisture: "leak", occupancy: "motion", presence: "motion", moving: "motion", vibration: "tamper", sound: "tamper", lock: "opening" };
const SEC_OPENING_CLASSES = ["door", "garage_door", "window", "opening"];

const secClassOf = (hass, id) => hass?.states?.[id]?.attributes?.device_class;
const secDeviceOf = (hass, id) => hass?.entities?.[id]?.device_id || null;
const secAreaOf = (hass, id) => {
  const e = hass?.entities?.[id];
  return hass?.areas?.[e?.area_id || hass?.devices?.[e?.device_id]?.area_id]?.name || null;
};

/** The door of a lock, only when there is no doubt: alone on the same device, else the same name in the same area. */
const secDoorOf = (hass, lock, doors) => {
  const device = secDeviceOf(hass, lock.entity);
  const same = device ? doors.filter((d) => secDeviceOf(hass, d.entity) === device) : [];
  const near = same.length ? same : doors.filter((d) => d.area && d.area === lock.area && d.name.toLowerCase() === lock.name.toLowerCase());
  return near.length === 1 ? near[0] : null;
};

/**
 * One row per thing of the home: { id, card, item, lock?, sensor (its entity in the alarm), addable }. A door and its
 * lock make one row, a motorised door is watched by the contact of its own device, and what only the alarm knows
 * (`data`, Alarmo's configuration, null without it) has its row too; but for an entity disabled in Home Assistant, unless
 * it keeps the alarm from arming.
 */
export const secSensorRows = (model, data, hass) => {
  const sensors = data?.sensors || {};
  const doors = model.openings.filter((o) => ["door", "garage", "gate"].includes(o.kind));
  const pairs = new Map();
  for (const lock of model.locks) {
    const door = secDoorOf(hass, lock, doors);
    if (door) pairs.set(door, [...(pairs.get(door) || []), lock]);
  }
  const lockOf = (door) => {
    const [lock, more] = pairs.get(door) || [];
    return lock && !more && !(sensors[door.entity] && sensors[lock.entity]) ? lock : undefined;
  };
  const contactOf = (item) => {
    const device = item.entity.startsWith("cover.") && secDeviceOf(hass, item.entity);
    if (!device) return undefined;
    const ids = Object.keys(hass.entities).filter((id) => id.startsWith("binary_sensor.") && hass.entities[id].device_id === device && SEC_OPENING_CLASSES.includes(secClassOf(hass, id)));
    return ids.find((id) => sensors[id]) || ids[0];
  };
  const row = (card, item, lock) => {
    const contact = data ? contactOf(item) : undefined;
    const sensor = [item.entity, lock?.entity, contact].find((id) => id && sensors[id]) || null;
    const addable = data && !sensor ? [item.entity, contact].find((id) => id?.startsWith("binary_sensor.")) || null : null;
    return { id: item.entity, card, item, lock, sensor, addable };
  };
  const joined = new Set();
  const rows = model.openings.map((o) => {
    const lock = lockOf(o);
    if (lock) joined.add(lock);
    return row("openings", o, lock);
  });
  rows.push(...model.locks.filter((l) => !joined.has(l)).map((l) => row("openings", l)), ...model.detectors.map((d) => row("detectors", d)));
  const known = new Set(rows.flatMap((r) => [r.sensor, r.item.entity, r.lock?.entity]));
  for (const s of Object.values(sensors)) {
    const id = s.entity_id;
    const st = hass?.states?.[id];
    if (known.has(id) || (!st && data.disabled?.includes(id) && !secBlocks(s, data.areas?.[s.area], st))) continue;
    const cls = secClassOf(hass, id);
    const opening = s.type === "door" || s.type === "window";
    const kind = SEC_CLASS_KINDS[cls] || (["door", "window", "opening", "smoke", "gas", "motion", "tamper"].includes(cls) ? cls : { environmental: "other" }[s.type] || s.type);
    const item = { entity: id, name: st?.attributes?.friendly_name || id, area: secAreaOf(hass, id), kind };
    const read = id.startsWith("lock.") ? secLock : opening ? secOpening : secDetector;
    rows.push({ id, card: opening || id.startsWith("lock.") ? "openings" : "detectors", item: read(item, st), sensor: id, addable: null, alert: s.type === "environmental" || s.type === "tamper" });
  }
  return rows;
};

/** The other binary sensors that could join the alarm, those Alarmo suggests first. */
export const secOtherSensors = (hass, rows, query) => {
  const known = new Set(rows.flatMap((r) => [r.sensor, r.addable, r.item.entity]));
  const q = query.trim().toLowerCase();
  return Object.values(hass?.states || {})
    .filter((st) => st.entity_id?.startsWith("binary_sensor.") && !known.has(st.entity_id))
    .map((st) => ({ entity: st.entity_id, name: st.attributes?.friendly_name || st.entity_id, area: secAreaOf(hass, st.entity_id), type: secAlarmType(st.attributes?.device_class), dead: secDead(st) }))
    .filter((s) => !q || `${s.name} ${s.area || ""} ${s.entity}`.toLowerCase().includes(q))
    .sort((a, b) => (a.type === "other") - (b.type === "other") || a.name.localeCompare(b.name));
};

/** Among the sensors of the alarm, those disabled in Home Assistant: they have no state, as one that is gone. */
const secDisabledOf = async (hass, sensors) => {
  const ids = Object.values(sensors || {}).map((s) => s.entity_id).filter((id) => !hass.states?.[id]);
  if (!ids.length) return [];
  try {
    const entries = await hass.callWS({ type: "config/entity_registry/get_entries", entity_ids: ids });
    return ids.filter((id) => entries?.[id]?.disabled_by);
  } catch (_err) {
    // Not known: they are shown, as unavailable
    return [];
  }
};

/** Alarmo's configuration, kept up to date: `data` (null until read), `error`. For administrators, where it is installed. */
export class SecAlarm {
  constructor(changed) {
    this._changed = changed;
    this.data = null;
    this.error = null;
    this._asked = 0;
  }

  static available(hass) {
    return !!hass?.user?.is_admin && !!hass.config?.components?.includes?.("alarmo");
  }

  async load(hass) {
    if (!SecAlarm.available(hass)) return;
    const n = ++this._asked;
    let data = this.data;
    let error = null;
    try {
      const [areas, sensors, groups, config, users, automations, entities] = await Promise.all(["areas", "sensors", "sensor_groups", "config", "users", "automations", "entities"].map((what) => hass.callWS({ type: `alarmo/${what}` })));
      // Alarmo sends the codes too, hashed: they are not kept
      const known = Object.fromEntries(Object.entries(users || {}).map(([id, { code: _c, ...u }]) => [id, u]));
      data = { areas: areas || {}, sensors: sensors || {}, groups: groups || {}, config: config || {}, users: known, automations: automations || {}, disabled: await secDisabledOf(hass, sensors), entities: Array.isArray(entities) ? entities : [] };
    } catch (err) {
      error = err?.message || String(err);
    }
    // Asked again meanwhile: that answer is the one to wait for
    if (n !== this._asked) return;
    Object.assign(this, { data, error });
    this._changed();
  }

  subscribe(hass) {
    if (this._sub || !SecAlarm.available(hass) || !hass.connection?.subscribeMessage) return;
    this._sub = hass.connection.subscribeMessage(() => this.load(hass), { type: "alarmo_config_updated" });
    this._sub.catch(() => {
      this._sub = null;
    });
  }

  unsubscribe() {
    this._sub?.then((off) => off()).catch(() => {});
    this._sub = null;
  }

  /** Writes to Alarmo, in order ([path, data]), then reads it again; throws the first refusal. */
  async write(hass, writes) {
    try {
      for (const [path, data] of writes) {
        const res = await hass.callApi("POST", `alarmo/${path}`, data);
        if (res?.success === false) throw new Error(res.error || "error");
      }
    } finally {
      await this.load(hass);
    }
  }
}
