// What the states say about the home: pure functions of the inventory (security_panel/inventory) and the states, used
// by the panel and by the sidebar badge. No import here: the badge assembles this file alone.

const SEC_DEAD = ["unavailable", "unknown"];
/** An entity with nothing to say: missing, unavailable or unknown. */
export const secDead = (st) => !st || SEC_DEAD.includes(st.state);

// The features of alarm_control_panel, its actions and the state each one leads to
export const SECURITY_MODES = [
  { key: "disarm", bit: 0, state: "disarmed", icon: "mdi:shield-off", service: "alarm_disarm" },
  { key: "home", bit: 1, state: "armed_home", icon: "mdi:shield-home", service: "alarm_arm_home" },
  { key: "away", bit: 2, state: "armed_away", icon: "mdi:shield-lock", service: "alarm_arm_away" },
  { key: "night", bit: 4, state: "armed_night", icon: "mdi:shield-moon", service: "alarm_arm_night" },
  { key: "vacation", bit: 32, state: "armed_vacation", icon: "mdi:shield-airplane", service: "alarm_arm_vacation" },
  { key: "custom_bypass", bit: 16, state: "armed_custom_bypass", icon: "mdi:shield", service: "alarm_arm_custom_bypass" },
];

/** The modes an alarm offers, disarm first. */
export const secModes = (st) => {
  const features = Number(st?.attributes?.supported_features) || 0;
  return SECURITY_MODES.filter((m) => !m.bit || features & m.bit);
};

const secSince = (st) => {
  const t = Date.parse(st?.last_changed || "");
  return Number.isFinite(t) ? t : null;
};

// CoverEntityFeature
const SEC_COVER_OPEN = 1;
const SEC_COVER_CLOSE = 2;

/** An opening with its state: open (true, false, null when it does not say), word (the string key of its state). */
export const secOpening = (item, st) => {
  const out = { ...item, st, since: secSince(st), open: null, word: "unavailable", canOpen: false, canClose: false };
  if (secDead(st)) return out;
  if (item.entity.startsWith("cover.")) {
    const f = Number(st.attributes?.supported_features) || 0;
    const moving = st.state === "opening" || st.state === "closing";
    out.open = st.state !== "closed";
    out.word = moving || st.state === "open" ? st.state : "closed";
    out.canOpen = !!(f & SEC_COVER_OPEN) && !out.open;
    out.canClose = !!(f & SEC_COVER_CLOSE) && out.open && !moving;
    return out;
  }
  out.open = st.state === "on";
  out.word = out.open ? "open" : "closed";
  return out;
};

/** A lock with its state; `open` like an opening: anything but locked. */
export const secLock = (item, st) => {
  const out = { ...item, kind: "lock", st, since: secSince(st), open: null, word: "unavailable", code: st?.attributes?.code_format || null };
  if (secDead(st)) return out;
  out.open = st.state !== "locked";
  out.word = ["locked", "unlocked", "locking", "unlocking", "jammed", "open", "opening"].includes(st.state) ? st.state : "unlocked";
  return out;
};

// The kinds whose detection is an alert (a motion or an occupancy is not one)
export const SECURITY_ALERT_KINDS = ["smoke", "co", "gas", "leak", "tamper"];

/** A detector with its state: on (true, false, null when it does not say). */
export const secDetector = (item, st) => ({ ...item, st, since: secSince(st), on: secDead(st) ? null : st.state === "on" });

// A lock that may stay unlocked for now (`fine`): the setting is on, someone is home and the main alarm, if
// any, is disarmed: not the others, as that of the cameras may watch all day. A jammed one is never fine, and an alarm
// that does not answer may be watching.
const secFineLocks = (inv, alarm, locks, people) => {
  const fine = !!inv?.settings?.locks_at_home && people.some((p) => p.st.state === "home") && (!alarm || alarm.st?.state === "disarmed");
  return fine ? locks.map((l) => (l.open && l.word !== "jammed" ? { ...l, fine: true } : l)) : locks;
};

const secByOpen = (a, b) => (b.word === "jammed") - (a.word === "jammed") || (b.since || 0) - (a.since || 0);

/**
 * The whole picture. `status`: alarm (triggered), alert (a detector), open (something still open), ok, empty (nothing to
 * to watch). `open`: the openings and locks still open, the latest first, but for the locks that may stay unlocked while
 * someone is home (`fine`).
 */
export const secModel = (inv, states) => {
  const read = (list, fn) => (list || []).map((i) => fn(i, states?.[i.entity]));
  const alarm = inv?.alarms?.length ? { ...inv.alarms[0], st: states?.[inv.alarms[0].entity] } : null;
  const openings = read(inv?.openings, secOpening);
  const detectors = read(inv?.detectors, secDetector);
  // The native camera of a Frigate one (controls_from) plays while Frigate is unavailable; a private camera (Reolink) turns unavailable on purpose
  const films = (id) => !!states?.[id] && states[id].state !== "unavailable";
  const hidden = (c) => !!(c.privacy && (c.privacy.startsWith("camera.") ? states?.[c.privacy]?.state === "off" : states?.[c.privacy]?.state === "on"));
  const cameras = (inv?.cameras || []).map((c) => {
    const online = films(c.camera) || films(c.controls_from);
    const asleep = !online && !!c.sleep && states?.[c.sleep]?.state === "on";
    return { ...c, st: states?.[c.camera], online, private: hidden(c), asleep };
  });
  const people = (inv?.people || []).map((p) => ({ ...p, st: states?.[p.entity] })).filter((p) => p.st);
  const locks = secFineLocks(inv, alarm, read(inv?.locks, secLock), people);
  const fine = locks.filter((l) => l.fine).sort(secByOpen);
  const open = [...locks, ...openings].filter((i) => i.open && !i.fine).sort(secByOpen);
  // A sensor or a lock that does not answer: the home cannot be said closed
  const silent = [...locks, ...openings].filter((i) => i.open === null);
  const alerts = detectors.filter((d) => d.on && SECURITY_ALERT_KINDS.includes(d.kind));
  const triggered = (inv?.alarms || []).filter((a) => states?.[a.entity]?.state === "triggered");
  const any = alarm || openings.length || locks.length || detectors.length || cameras.length;
  const status = triggered.length ? "alarm" : alerts.length ? "alert" : open.length ? "open" : silent.length ? "silent" : any ? "ok" : "empty";
  return { alarm, openings, locks, detectors, cameras, people, open, fine, silent, alerts, triggered, status };
};

/**
 * Leaving (`away`) or going to bed (`night`): what the panel can do by itself (lock, close, arm) and what is left to
 * close by hand, the locks unlocked while someone is home included. A lock that asks for a code is left to its own
 * button. Nothing here acts: the plan is shown first.
 */
export const secPlan = (model, mode) => {
  const auto = [];
  const hand = [];
  for (const i of [...model.open, ...model.fine]) {
    if (i.kind === "lock") {
      if (i.word === "locking") auto.push({ ...i, act: "lock", moving: true });
      else if (i.code || i.word === "jammed") hand.push(i);
      else auto.push({ ...i, act: "lock" });
    } else if (i.canClose) auto.push({ ...i, act: "close" });
    else if (i.word === "closing") auto.push({ ...i, act: "close", moving: true });
    else hand.push(i);
  }
  hand.push(...model.silent);
  const st = model.alarm?.st;
  const offered = secDead(st) ? [] : secModes(st);
  const arm = offered.find((m) => m.key === mode) || (mode === "night" ? offered.find((m) => m.key === "home") : undefined);
  const arms = arm && st.state === "disarmed" ? arm : null;
  // Already closing: nothing to ask it, but the alarm waits for it too
  return { auto: arms || auto.some((i) => !i.moving) ? auto : [], hand, arm: arms };
};

/** The sidebar badge: the things still open (amber), red while a detector or the alarm is on; null when all is fine. */
export const secBadge = (inv, states) => {
  const m = secModel(inv, states);
  const n = m.open.length > 99 ? "99+" : String(m.open.length);
  if (m.status === "alarm" || m.status === "alert") return { text: m.open.length ? n : "!", level: "alarm" };
  return m.open.length ? { text: n, level: "warn" } : null;
};
