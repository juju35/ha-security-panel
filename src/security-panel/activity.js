// The activity: the logbook of the entities of the panel (Home Assistant's own command, which only gives what the user
// may see), as lines { t, entity, item, group, icon, tone, key }.
import { SECURITY_ALERT_KINDS } from "./model.js";

/** The entities whose changes are listed, by entity id: { item, group }. */
export const secActivitySources = (inv) => {
  const out = new Map();
  const add = (list, group) => {
    for (const i of list || []) if (!out.has(i.entity)) out.set(i.entity, { item: i, group });
  };
  add(inv?.alarms, "alarm");
  add(inv?.locks, "openings");
  add(inv?.openings, "openings");
  add((inv?.detectors || []).filter((d) => SECURITY_ALERT_KINDS.includes(d.kind)), "detectors");
  add(inv?.doorbells, "people");
  add(inv?.people, "people");
  return out;
};

export const SECURITY_KIND_ICONS = {
  door: ["mdi:door-closed", "mdi:door-open"],
  window: ["mdi:window-closed-variant", "mdi:window-open-variant"],
  garage: ["mdi:garage-variant", "mdi:garage-open-variant"],
  gate: ["mdi:gate", "mdi:gate-open"],
  shutter: ["mdi:window-shutter", "mdi:window-shutter-open"],
  opening: ["mdi:package-variant-closed", "mdi:package-variant"],
  lock: ["mdi:lock", "mdi:lock-open-variant"],
  smoke: ["mdi:smoke-detector-variant", "mdi:smoke-detector-variant-alert"],
  co: ["mdi:molecule-co", "mdi:molecule-co"],
  gas: ["mdi:gas-cylinder", "mdi:gas-cylinder"],
  leak: ["mdi:water-check", "mdi:water-alert"],
  motion: ["mdi:motion-sensor-off", "mdi:motion-sensor"],
  tamper: ["mdi:shield-check", "mdi:shield-alert"],
  other: ["mdi:check-circle-outline", "mdi:alert-circle-outline"],
};
/** The icon of a kind, at rest or active (open, detected). */
export const secKindIcon = (kind, on = false) => (SECURITY_KIND_ICONS[kind] || SECURITY_KIND_ICONS.opening)[on ? 1 : 0];

/** What a logbook state means: { key (the string of what happened), icon, tone }, or null when it says nothing. */
export const secEvent = (entity, item, state) => {
  const domain = entity.split(".")[0];
  const kind = domain === "lock" ? "lock" : item.kind;
  if (domain === "event") return state === "unavailable" || state === "unknown" ? null : { key: "e_rang", icon: "mdi:doorbell-video", tone: "info" };
  if (item.kind === "doorbell") return state === "on" ? { key: "e_rang", icon: "mdi:doorbell-video", tone: "info" } : null;
  if (state === "unavailable") return { key: "e_unavailable", icon: "mdi:lan-disconnect", tone: "idle" };
  if (domain === "alarm_control_panel") {
    if (["arming", "pending", "disarming", "unknown"].includes(state)) return null;
    const tone = state === "triggered" ? "bad" : state === "disarmed" ? "idle" : "ok";
    return { key: `a_${state}`, icon: state === "triggered" ? "mdi:shield-alert" : state === "disarmed" ? "mdi:shield-off" : "mdi:shield-lock", tone };
  }
  if (domain === "lock") {
    const key = { locked: "e_locked", unlocked: "e_unlocked", open: "e_opened", jammed: "e_jammed" }[state];
    return key ? { key, icon: secKindIcon("lock", state !== "locked"), tone: state === "locked" ? "ok" : state === "jammed" ? "bad" : "warn" } : null;
  }
  if (domain === "person") {
    if (state === "unknown") return null;
    const home = state === "home";
    // A zone of the home (Work, School) is not "left" twice: only its name is shown
    return { key: home ? "e_home" : state === "not_home" ? "e_away" : "", text: home || state === "not_home" ? "" : state, icon: home ? "mdi:home-account" : "mdi:account-arrow-right", tone: home ? "ok" : "idle" };
  }
  if (domain === "cover" ? !["open", "closed"].includes(state) : !["on", "off"].includes(state)) return null;
  const on = state === "on" || state === "open";
  if (SECURITY_ALERT_KINDS.includes(kind)) return { key: on ? "e_detected" : "e_clear", icon: secKindIcon(kind, on), tone: on ? "bad" : "ok" };
  return { key: on ? "e_opened" : "e_closed", icon: secKindIcon(kind, on), tone: on ? "warn" : "ok" };
};

/** A person's state without the name of the zone they are in (Work, School): away, as anywhere else but home. */
export const secHomeOrAway = (state) => (["home", "unavailable", "unknown"].includes(state) ? state : "not_home");

/** The lines of raw logbook (or history) entries, the latest first; the same state twice in a row is one line. */
export const secActivity = (sources, entries) => {
  const last = new Map();
  const out = [];
  for (const e of [...entries].sort((a, b) => a.t - b.t)) {
    const src = sources.get(e.entity);
    if (!src || (last.get(e.entity) === e.state && !e.entity.startsWith("event."))) continue;
    const before = last.get(e.entity);
    last.set(e.entity, e.state);
    const what = secEvent(e.entity, src.item, e.state);
    if (!what) continue;
    // A detector back from unavailable with nothing detected: back online, not "back to clear"
    if (before === "unavailable" && what.key === "e_clear") what.key = "e_back";
    out.push({ ...e, ...what, item: src.item, group: src.group });
  }
  return out.reverse();
};

/** The entries of the last `hours`, from the logbook, else from the history when the logbook is not loaded. */
export const secFetchActivity = async (hass, sources, hours, now = Date.now()) => {
  const ids = [...sources.keys()].filter((id) => hass.states?.[id]);
  if (!ids.length) return [];
  const start = new Date(now - hours * 3600000).toISOString();
  const end = new Date(now).toISOString();
  try {
    const rows = await hass.callWS({ type: "logbook/get_events", start_time: start, end_time: end, entity_ids: ids });
    return (rows || []).filter((r) => r.entity_id && r.state !== undefined).map((r) => ({ t: r.when * 1000, entity: r.entity_id, state: r.state }));
  } catch (_err) {
    const res = await hass.callWS({ type: "history/history_during_period", start_time: start, end_time: end, entity_ids: ids, minimal_response: true, no_attributes: true });
    // The first row of each entity is its state when the period starts, not a change
    return Object.entries(res || {}).flatMap(([entity, rows]) => rows.slice(1).map((r) => ({ t: (r.lc ?? r.lu) * 1000, entity, state: r.s })));
  }
};
