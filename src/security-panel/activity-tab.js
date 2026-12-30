// The Activity tab: the last 24 hours on a timeline, one line per thing, or the last 7 days, one line per day; under it
// the moments, and at their side what is still open and the numbers of the period.
import { secEsc, secClock, secDay, secDayName, secDuration, secLang } from "./core.js";
import { secKindIcon } from "./activity.js";
import { secDayStart, secLineId, secMoments, secSpans, secSummary } from "./moments.js";
import { secSensorRows } from "./alarm.js";
import { secMdi } from "./sensors.js";

const SEC_HOUR = 3600000;
const SEC_LANE_GROUPS = ["alarm", "people", "openings", "detectors"];
// What the 7 days show: the time armed under what was open, or what is filtered
const SEC_DAY_LAYERS = { all: ["alarm", "openings", "detectors"] };

/** What the panel's element gains for this tab. */
export const SecActivityTab = (Base) =>
  class extends Base {
    constructor() {
      super();
      this._aPick = null;
      this._aDay = null;
    }

    /** One line per thing that has something to show in the period, the alarm first. */
    _lanes(model, start, now) {
      const rows = this._activity || [];
      const doors = this._doorOf(model);
      const lanes = [];
      for (const [entity, { item, group }] of this._sources) {
        // A lock and its door are one line: the door's
        if (doors.has(entity) || !this._hass.states[entity]) continue;
        const lines = rows.filter((e) => e.entity === entity);
        const st = this._placeOf(entity, this._hass.states[entity].state);
        const rings = entity.startsWith("event.") || item.kind === "doorbell";
        const before = this._placeOf(entity, this._before?.[entity]);
        // Nothing in the logbook: as it is now, but only since when that is known
        const since = before === st ? start : Math.max(start, Date.parse(this._hass.states[entity].last_changed) || now);
        const spans = rings ? lines.map((e) => ({ from: e.t, to: e.t, cls: "info", line: secLineId(e) })) : lines.length ? secSpans(entity, item, lines, before, start, now) : secSpans(entity, item, [], st, since, now);
        if (!spans.length && group !== "alarm" && !entity.startsWith("person.")) continue;
        const icon = group === "alarm" ? "mdi:shield-home" : rings ? "mdi:doorbell-video" : entity.startsWith("person.") ? "mdi:account" : secKindIcon(entity.startsWith("lock.") ? "lock" : item.kind);
        // A lock that may stay unlocked keeps its bar, not its warning
        const fine = model.fine.some((l) => l.entity === entity);
        const tone = spans.at(-1)?.to === now && !rings && !fine ? spans.at(-1).cls : "idle";
        lanes.push({ entity, name: item.name, group, spans, icon, tone, rings });
      }
      const at = (l) => SEC_LANE_GROUPS.indexOf(l.group) + (l.rings ? 9 : 0);
      return lanes.sort((a, b) => at(a) - at(b) || (a.group === "alarm" ? 0 : a.name.localeCompare(b.name)));
    }

    /** The locks said with their door, as in the Sensors tab: lock -> door. */
    _doorOf(model) {
      return new Map(secSensorRows(model, null, this._hass).filter((r) => r.lock).map((r) => [r.lock.entity, r.item.entity]));
    }

    _spanText(s) {
      if (s.zone) return s.zone;
      return s.cls === "ok" ? this._t("home") : s.cls === "vio" ? this._t(`a_${s.state}`) : "";
    }

    _timeline(lanes, start, now, momentOf) {
      const x = (t) => ((Math.max(t, start) - start) / (now - start)) * 100;
      const bar = (l, s) => {
        const w = x(s.to) - x(s.from);
        const id = momentOf.get(s.line);
        const text = this._spanText(s);
        const clock = secClock(this._hass, s.from) + (l.rings ? "" : ` – ${secClock(this._hass, s.to)}`);
        const label = [l.name, text || this._t(l.rings ? "e_rang" : s.cls === "bad" ? "e_detected" : "open"), clock].join(", ");
        const at = `left:min(${x(s.from).toFixed(2)}%, 100% - 5px);width:${w.toFixed(2)}%`;
        return `<button class="span ${s.cls}${l.rings ? " tick" : ""}${id && id === this._aPick ? " on" : ""}" style="${at}" title="${secEsc(label)}" aria-label="${secEsc(label)}"${id ? ` data-act="a-bar" data-arg="${secEsc(id)}"` : " disabled"}>${w > 7 ? secEsc(text) : ""}</button>`;
      };
      const rows = lanes.map((l) => `<div class="lane"><span class="${l.tone}">${secMdi(l.icon)}<b>${secEsc(l.name)}</b></span><div class="track">${l.spans.map((s) => bar(l, s)).join("")}</div></div>`);
      const ticks = [];
      for (let t = secDayStart(this._hass, start), n = 0; t < now; t += 3 * SEC_HOUR, n++) if (t > start && x(t) < 98) ticks.push(`<span class="${n % 2 ? "odd" : ""}" style="left:${x(t).toFixed(2)}%">${secEsc(secClock(this._hass, t))}</span>`);
      return `${rows.join("")}<div class="lane axis"><span></span><div>${ticks.join("")}</div></div>`;
    }

    /** The last 7 days, today first: { key, start, end, label }. */
    _days(now) {
      const out = [];
      let start = secDayStart(this._hass, now);
      let end = now;
      for (let i = 0; i < 7; i++) {
        const label = i ? new Intl.DateTimeFormat(secLang(this._hass), { weekday: "short", day: "numeric", timeZone: this._hass.locale?.time_zone === "server" ? this._hass.config?.time_zone : undefined }).format(start) : this._t("today");
        out.push({ key: secDay(this._hass, start), start, end, label });
        end = start;
        start = secDayStart(this._hass, start - 1);
      }
      return out;
    }

    _week(days, lanes, filter, picked) {
      const layers = SEC_DAY_LAYERS[filter] || [filter];
      const shown = lanes.filter((l) => layers.includes(l.group) && !l.rings);
      // The main alarm alone: with areas, the others would be drawn over it
      const drawn = shown.filter((l) => l.group !== "alarm" || l === shown.find((o) => o.group === "alarm"));
      const rows = days.map((d) => {
        const len = Math.max(23 * SEC_HOUR, secDayStart(this._hass, d.start + 30 * SEC_HOUR) - d.start);
        const x = (t) => ((t - d.start) / len) * 100;
        const bars = drawn.flatMap((l) => l.spans.filter((s) => s.to > d.start && s.from < d.start + len).map((s) => `<i class="span ${s.cls}" style="left:min(${x(Math.max(s.from, d.start)).toFixed(2)}%, 100% - 4px);width:${(x(Math.min(s.to, d.start + len)) - x(Math.max(s.from, d.start))).toFixed(2)}%"></i>`));
        const n = (this._activity || []).filter((e) => e.key === "e_opened" && !e.entity.startsWith("lock.") && e.t >= d.start && e.t < d.start + len).length;
        return `<button class="lane day-row" aria-pressed="${d.key === picked}" data-act="a-day" data-arg="${d.key}" aria-label="${secEsc(`${d.label}, ${this._t("f_openings")} : ${n}`)}"><b>${secEsc(d.label)}</b><span class="track">${bars.join("")}</span><span class="n">${n}</span></button>`;
      });
      const hours = [0, 6, 12, 18].map((h) => `<span style="left:${(h / 24) * 100}%">${secEsc(secClock(this._hass, days[0].start + h * SEC_HOUR))}</span>`).join("");
      return `<div class="lane day-row axis"><b></b><div>${hours}</div><span class="n" title="${this._e("f_openings")}">${secMdi("mdi:door-open")}</span></div>${rows.join("")}`;
    }

    /** What happened in a moment, in a line: the words of its lines, of the others first with their name. */
    _momentText(m) {
      const word = (e) => (e.key ? this._t(e.key) : e.text);
      if (m.kind === "opening") return m.lines.map(word).join(", ");
      if (m.kind === "one") return word(m.lines[0]);
      const others = new Map();
      for (const e of m.lines.filter((l) => l.group !== "people")) others.set(e.item.name, [...(others.get(e.item.name) || []), word(e)]);
      const places = m.lines.filter((l) => l.group === "people" && l.text).map((l) => l.text);
      return [...new Set(places), ...[...others].map(([name, words]) => `${name} ${words.join(", ")}`)].join(" · ");
    }

    _guardedAt(lanes, t) {
      const armed = lanes.some((l) => l.group === "alarm" && l.spans.some((s) => s.cls === "vio" && s.from <= t && t <= s.to));
      if (armed) return true;
      const people = lanes.filter((l) => l.entity.startsWith("person."));
      if (!people.length) return false;
      return people.every((l) => !l.spans.some((s) => s.cls === "ok" && s.from <= t && t <= s.to));
    }

    _moment(m, now, guarded = false) {
      const moves = m.kind === "home" || m.kind === "away";
      const on = m.id === this._aPick;
      const main = m.main;
      const icon = m.kind === "opening" ? secKindIcon(main.item.kind || "lock", !!m.open) : main.icon;
      const tone = m.kind === "opening" ? (m.open || m.lines.at(-1).tone === "bad" ? m.lines.at(-1).tone : "ok") : main.tone;
      const took = m.open ? now - m.open : m.lasted;
      const end = took >= 60000 ? secDuration(this._lang, took) : "";
      const verb = moves ? ` ${this._e(m.kind === "home" ? "e_home" : "e_away")}` : "";
      const isGuarded = guarded && main?.group !== "alarm" && main?.group !== "people";
      const gbadge = isGuarded ? `<ha-icon class="gbadge" icon="mdi:shield-lock" title="${this._e("tl_guarded")}"></ha-icon>` : "";
      const more = on && m.lines.length > 1 ? `<div class="steps">${m.lines.map((e) => this._eventRow(e)).join("")}</div>` : "";
      return (
        `<div class="mo${on ? " on" : ""}${isGuarded ? " guarded" : ""}" data-moment="${secEsc(m.id)}"><button data-act="a-pick" data-arg="${secEsc(m.id)}" aria-expanded="${on}"><time>${secEsc(secClock(this._hass, m.t))}</time><span class="i ${tone}">${secMdi(icon)}</span>` +
        `<span class="x"><b>${secEsc(m.name)}${verb}${gbadge}</b><small>${secEsc(this._momentText(m))}</small></span><span class="end ${m.open ? "warn" : "idle"}">${secEsc(end)}</span></button>${more}</div>`
      );
    }

    _momentsCard(moments, title, now, lanes = []) {
      let last = null;
      const [today, yesterday] = [secDay(this._hass, now), secDay(this._hass, secDayStart(this._hass, now) - 1)];
      const html = moments.map((m) => {
        const d = secDay(this._hass, m.t);
        // Over 24 hours, the evening of the day before is under its own name
        const head = !title && d !== last ? `<div class="day">${secEsc(d === today ? this._t("today") : d === yesterday ? this._t("yesterday") : secDayName(this._hass, m.t))}</div>` : "";
        last = d;
        return head + this._moment(m, now, lanes.length ? this._guardedAt(lanes, m.t) : false);
      });
      const none = `<div class="empty">${this._e(this._activity ? "no_activity" : "loading")}</div>`;
      return `<div class="c"><div class="h">${title ? secEsc(title) : this._e("tl_what")}<small>${moments.length || ""}</small></div>${html.join("") || none}</div>`;
    }

    _numbers(rows, lanes) {
      const n = secSummary(rows, lanes);
      // Over a day, in hours: "4 days" would round too much
      const time = (ms) => (ms < 24 * SEC_HOUR ? secDuration(this._lang, ms) : new Intl.NumberFormat(this._lang, { style: "unit", unit: "hour", maximumFractionDigits: 0 }).format(ms / SEC_HOUR));
      const has = (id) => [...this._sources.keys()].some((k) => k.startsWith(id));
      const hasDoorbell = [...this._sources.entries()].some(([k, { item }]) => k.startsWith("event.") || item.kind === "doorbell");
      const list = [
        [n.openings, this._t("f_openings")],
        ...(n.longest?.ms >= 60000 ? [[time(n.longest.ms), `${this._t("tl_longest")} · ${n.longest.name}`]] : []),
        ...(n.armed === null ? [] : [[time(n.armed), this._t("tl_armed")]]),
        ...(has("person.") ? [[n.home, this._t("tl_arrivals")]] : []),
        ...(hasDoorbell ? [[n.rang, this._t("doorbells")]] : []),
      ];
      return `<div class="c"><div class="h">${this._e("tl_sum")}</div><div class="nums">${list.map(([v, k]) => `<div><b>${secEsc(v)}</b><span>${secEsc(k)}</span></div>`).join("")}</div></div>`;
    }

    _tab_activity(model) {
      const now = Date.now();
      const rows = this._activity || [];
      const week = this._hours > 24;
      const groups = ["all", ...["openings", "alarm", "detectors", "people"].filter((g) => rows.some((e) => e.group === g))];
      const filter = groups.includes(this._filter) ? this._filter : "all";
      const chip = (act, arg, label, on) => `<button class="b${on ? " on" : ""}" aria-pressed="${on}" data-act="${act}" data-arg="${arg}">${this._e(label)}</button>`;
      const pills = groups.length > 2 ? groups.map((g) => chip("filter", g, `f_${g}`, g === filter)).join("") : "";
      const bar = `<div class="bar"><span class="pills">${pills}</span><span class="sp"></span>${chip("hours", 24, "d_24h", !week)}${chip("hours", 168, "d_7d", week)}</div>`;
      const days = week ? this._days(now) : [];
      const start = week ? days.at(-1).start : now - 24 * SEC_HOUR;
      const lanes = this._activity ? this._lanes(model, start, now) : [];
      const moments = secMoments(rows, this._doorOf(model), this._before);
      const momentOf = new Map(moments.flatMap((m) => m.lines.map((e) => [secLineId(e), m.id])));
      const day = week && (days.find((d) => d.key === this._aDay) || days[0]);
      const shown = moments.filter((m) => (filter === "all" || m.lines.some((e) => e.group === filter)) && (day ? secDay(this._hass, m.t) === day.key : m.t >= start));
      const legend = [["warn", "open"], ["vio", "tl_armed"], ...(week ? [] : [["ok", "home"]])].map(([c, k]) => `<span class="${c}">${this._e(k)}</span>`).join("");
      const mine = lanes.filter((l) => filter === "all" || l.group === filter);
      const drawn = week ? this._week(days, lanes, filter, day.key) : this._timeline(mine, start, now, momentOf);
      const top = lanes.length ? `<div class="c tl"><div class="h">${this._e(week ? "tl_7" : "tl_24")}<span class="legend">${legend}</span></div>${drawn}</div>` : "";
      const still = model.open.length ? `<div class="c still"><div class="h">${this._e("tl_still")}<small class="warn">${model.open.length}</small></div><div class="list">${model.open.map((i) => this._openRow(i)).join("")}</div></div>` : "";
      const title = day ? (day === days[0] ? this._t("today") : secDayName(this._hass, day.start)) : "";
      const period = rows.filter((e) => e.t >= start);
      return `<div class="act">${bar}${top}<div class="cols"><div class="col">${this._momentsCard(shown, title, now, lanes)}</div><div class="col">${still}${this._activity ? this._numbers(period, lanes) : ""}</div></div></div>`;
    }

    _onActivity(act, arg) {
      // A bar of the overview: its moment, in this tab
      if (act === "a-bar" && this._tab !== "activity") {
        this._filter = "all";
        this._aDay = secDay(this._hass, Number(arg.split("@")[1]));
        this._aPick = arg;
        this._go("activity");
      } else if (act === "a-day") {
        this._aDay = arg;
        this._aPick = null;
      } else this._aPick = this._aPick === arg ? null : arg;
      this._render();
      // From the timeline, its moment may be further down
      if (act === "a-bar" && this._aPick) [...(this.shadowRoot.querySelectorAll?.("[data-moment]") || [])].find((el) => el.dataset.moment === arg)?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
    }
  };
