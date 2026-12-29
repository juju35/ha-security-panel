// What the activity says beyond its lines: how long each thing was open, armed or home (the spans of the timeline), and
// the lines that go together (the moments): a door with its lock, someone's return with the door and the alarm.
import { SECURITY_ALERT_KINDS } from "./model.js";
import { secDay } from "./core.js";

const SEC_MIN = 60000;
// The lines of a door this close are one moment
const SEC_NEAR_MS = 5 * SEC_MIN;
const secDomain = (entity) => entity.split(".")[0];

/** What a state is on the timeline: { cls, zone? }; null when there is nothing to draw (closed, disarmed, away). */
export const secSpanOf = (entity, item, state) => {
  const domain = secDomain(entity);
  if (!state || state === "unavailable" || state === "unknown" || domain === "event" || item.kind === "doorbell") return null;
  if (domain === "alarm_control_panel") return state === "triggered" ? { cls: "bad" } : state.startsWith("armed") ? { cls: "vio" } : null;
  if (domain === "person") return state === "home" ? { cls: "ok" } : state === "not_home" ? null : { cls: "info", zone: state };
  if (domain === "lock") return ["unlocked", "open", "jammed"].includes(state) ? { cls: "warn" } : null;
  if (!["on", "open", "opening", "closing"].includes(state)) return null;
  return { cls: SECURITY_ALERT_KINDS.includes(item.kind) ? "bad" : "warn" };
};

/** An id for a line, the same from one reading to the next. */
export const secLineId = (e) => `${e.entity}@${e.t}`;

/**
 * The spans of an entity between two dates: { from, to, state, cls, zone?, line }, `line` being the change that opened it
 * (or closed it, when it was already so at the start). `before`: its state at the start, when it is known.
 */
export const secSpans = (entity, item, lines, before, start, now) => {
  const out = [];
  let from = start;
  let state = before;
  let line = null;
  const push = (to, closing) => {
    const span = secSpanOf(entity, item, state);
    if (span && to > from) out.push({ ...span, from, to, state, line: line || closing || null });
  };
  for (const e of [...lines].sort((a, b) => a.t - b.t)) {
    if (e.state === state) continue;
    push(Math.max(from, e.t), secLineId(e));
    [from, state, line] = [Math.max(start, e.t), e.state, secLineId(e)];
  }
  push(now, null);
  return out;
};

/** The start of the day of a date, in Home Assistant's time zone, a day of 23 or 25 hours included. */
export const secDayStart = (hass, t) => {
  const zone = hass?.locale?.time_zone === "server" ? hass?.config?.time_zone : undefined;
  const parts = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23", timeZone: zone }).formatToParts(t);
  const [h, m, s] = ["hour", "minute", "second"].map((k) => Number(parts.find((p) => p.type === k).value));
  const day = secDay(hass, t);
  const at = t - ((h * 60 + m) * 60 + s) * 1000 - (t % 1000);
  if (secDay(hass, at) !== day) return at + 60 * SEC_MIN;
  return secDay(hass, at - 1) === day ? at - 60 * SEC_MIN : at;
};

const secIsHome = (e) => secDomain(e.entity) === "person" && e.state === "home";
const secIsAway = (e) => secDomain(e.entity) === "person" && !["home", "unavailable", "unknown"].includes(e.state);
const secIsOpening = (e) => e.group === "openings" && secDomain(e.entity) !== "lock";
const secOpens = (e) => secIsOpening(e) && ["on", "open"].includes(e.state);
const secShuts = (e) => secIsOpening(e) && ["off", "closed"].includes(e.state);

/**
 * The lines gathered in moments, the latest first: { id, t, kind, name, lines, open, lasted }. `doorOf`: a lock's door,
 * when they are one; `before`: the states when the period starts. The lines of a thing are one moment when they are close, or when the last one shuts what was open;
 * someone who comes or goes takes the short opening of a door and the change of the alarm that go with it.
 */
export const secMoments = (rows, doorOf = new Map(), before = {}) => {
  const lines = [...rows].sort((a, b) => a.t - b.t);
  const last = new Map();
  const moments = [];
  const were = new Map(Object.entries(before));
  for (const e of lines) {
    const person = secDomain(e.entity) === "person";
    // From one place to another (Work, then School), or a place without knowing where from: not someone leaving home
    const left = secIsAway(e) && (were.get(e.entity) === "home" || (!were.has(e.entity) && e.state === "not_home"));
    const move = person && (secIsHome(e) ? "home" : left ? "away" : null);
    if (person) were.set(e.entity, e.state);
    const thing = move ? `person:${move}` : doorOf.get(e.entity) || e.entity;
    const m = last.get(thing);
    const near = m && e.t - m.lines.at(-1).t <= SEC_NEAR_MS;
    const joins = m && (move ? near : e.group === "openings" && (near || (m.open && secShuts(e))));
    const into = joins ? m : { t: e.t, thing, kind: move || (e.group === "openings" ? "opening" : "one"), lines: [], open: null, lasted: 0 };
    if (!joins) {
      moments.push(into);
      last.set(thing, into);
    }
    into.lines.push(e);
    if (secOpens(e)) into.open ??= e.t;
    else if (secShuts(e) && into.open) {
      into.lasted = Math.max(into.lasted, e.t - into.open);
      into.open = null;
    } else if (secIsOpening(e) && e.state === "unavailable") into.open = null;
  }
  const moves = moments.filter((m) => m.kind === "home" || m.kind === "away");
  const taken = new Set();
  const gap = (m, e) => Math.min(...m.lines.filter((l) => l.group === "people").map((l) => Math.abs(l.t - e.t)));
  for (const m of moments) {
    const short = m.kind === "opening" && !m.open && m.lasted <= SEC_NEAR_MS;
    const alarm = m.kind === "one" && secDomain(m.lines[0].entity) === "alarm_control_panel" && m.lines[0].state !== "triggered";
    if (!short && !alarm) continue;
    const [move] = moves.filter((v) => gap(v, m.lines[0]) <= SEC_NEAR_MS).sort((a, b) => gap(a, m.lines[0]) - gap(b, m.lines[0]));
    if (!move) continue;
    move.lines.push(...m.lines);
    taken.add(m);
  }
  return moments
    .filter((m) => !taken.has(m))
    .map(({ thing: _thing, ...m }) => {
      const all = m.lines.sort((a, b) => a.t - b.t);
      const who = all.filter((l) => l.group === "people");
      const t = m.kind === "home" || m.kind === "away" ? who[0].t : all[0].t;
      const door = all.find(secIsOpening) || all[0];
      return { ...m, t, id: secLineId(all[0]), name: m.kind === "home" || m.kind === "away" ? [...new Set(who.map((l) => l.item.name))].join(", ") : door.item.name, main: m.kind === "opening" ? door : who[0] || all[0] };
    })
    .sort((a, b) => b.t - a.t);
};

/** The numbers of a period: openings, the longest one, the time armed, the returns, the rings. */
export const secSummary = (rows, lanes) => {
  const spans = lanes.filter((l) => l.group === "openings" && secDomain(l.entity) !== "lock").flatMap((l) => l.spans.map((s) => ({ ms: s.to - s.from, name: l.name })));
  const alarm = lanes.find((l) => l.group === "alarm");
  return {
    openings: rows.filter(secOpens).length,
    longest: spans.sort((a, b) => b.ms - a.ms)[0] || null,
    armed: alarm ? alarm.spans.filter((s) => s.cls === "vio").reduce((n, s) => n + s.to - s.from, 0) : null,
    home: rows.filter(secIsHome).length,
    rang: rows.filter((e) => e.key === "e_rang").length,
  };
};

/** The state of each entity when a period starts, from the recorder; nothing where it cannot be read. */
export const secFetchBefore = async (hass, sources, start) => {
  const ids = [...sources.keys()].filter((id) => hass.states?.[id] && !id.startsWith("event.") && sources.get(id)?.item?.kind !== "doorbell");
  if (!ids.length) return {};
  try {
    const res = await hass.callWS({ type: "history/history_during_period", start_time: new Date(start).toISOString(), end_time: new Date(start + 1000).toISOString(), entity_ids: ids, minimal_response: true, no_attributes: true });
    return Object.fromEntries(ids.filter((id) => res?.[id]?.[0]?.s !== undefined).map((id) => [id, res[id][0].s]));
  } catch (_err) {
    return {};
  }
};
