// The Sensors tab: what is still open first, then one tile per door, window, lock and detector, by type or by room, with
// its state and its button. For an administrator of a home with Alarmo, the tile also says what the alarm makes of it and
// opens its options in a panel at the side (over the page where it is narrow); the groups follow.
import { SECURITY_ALERT_KINDS } from "./model.js";
import { SecAlarm, SEC_ALARM_FLAGS, SEC_ALARM_MODES, SEC_ALARM_TYPES, secAlarmNew, secAreaModes, secBlocks, secGroupSave, secGroupsEdited, secGroupsLeft, secGroupsOf, secOtherSensors, secSensorRows, secSensorSave } from "./alarm.js";
import { secEsc } from "./core.js";
import { secKindIcon } from "./activity.js";

const SEC_FILTERS = {
  all: () => true,
  close: (r) => r.card === "openings" && [r.item, r.lock].some((i) => i?.open && !i.fine),
  openings: (r) => r.card === "openings" && r.item.kind !== "lock",
  locks: (r) => r.lock || r.item.kind === "lock",
  motion: (r) => r.item.kind === "motion",
  alerts: (r) => ["smoke", "co", "gas", "leak"].includes(r.item.kind),
};
const SEC_FILTER_NAMES = { all: "f_all", close: "sf_close", openings: "f_openings", locks: "k_locks", motion: "k_motion", alerts: "sf_alerts" };
const SEC_OTHERS_SHOWN = 40;
// By type or by room: kept in this browser
const SEC_BY_KEY = "security-panel-sensors-by";
const SEC_BY = { type: "sb_type", room: "sb_room" };
const SEC_TYPES = {
  k_door: (r) => r.card === "openings" && r.item.kind !== "window",
  k_window: (r) => r.card === "openings" && r.item.kind === "window",
  f_detectors: (r) => r.card === "detectors",
};
export const secMdi = (icon) => `<ha-icon icon="${secEsc(icon)}"></ha-icon>`;

/** What the panel's element gains for this tab. */
export const SecSensorsTab = (Base) =>
  class extends Base {
    constructor() {
      super();
      this._alarm = new SecAlarm(() => {
        this._forget();
        this._render();
      });
      this._sFilter = "all";
      this._sQuery = "";
      this._sOpen = new Set();
      try {
        this._sBy = localStorage.getItem(SEC_BY_KEY);
      } catch (_err) {
        // No storage: by type
      }
      this._drafts = {};
    }

    /** What was edited or unfolded and is no longer in the alarm. */
    _forget() {
      // "+…": a sensor that is not in the alarm, its panel open to add it
      const gone = (id) => !id.includes(":new") && !id.startsWith("+") && !this._lookup(id);
      for (const id of Object.keys(this._drafts)) if (gone(id)) delete this._drafts[id];
      for (const id of this._sOpen) if (gone(id)) this._sOpen.delete(id);
    }

    _sensorRows(model) {
      return secSensorRows(model, this._alarm.data, this._hass);
    }

    // ----- the form of a sensor or of a group: what is stored, under what was changed -----

    /** What Alarmo has under an id: a sensor (its entity), a group ("g:…"). */
    _lookup(id) {
      const { sensors, groups } = this._alarm.data || { sensors: {}, groups: {} };
      return id.startsWith("g:") ? groups[id.slice(2)] : sensors[id];
    }

    _stored(id) {
      return this._lookup(id) || {};
    }

    _val(id, f) {
      return this._drafts[id]?.[f] ?? this._stored(id)[f];
    }

    _edit(id, change) {
      this._drafts[id] = { ...this._drafts[id], ...change };
      this._render();
    }

    /** The fields follow what is stored or edited, but for the one being typed in. */
    _syncFields(root) {
      for (const el of root.querySelectorAll("[data-field]")) {
        const value = String(this._val(el.dataset.arg, el.dataset.field) ?? "");
        if (el !== root.activeElement && el.value !== value) el.value = value;
      }
      const search = root.querySelector("input[data-search=tab]");
      if (search && search !== root.activeElement) search.value = this._sQuery;
    }

    // ----- rendering -----

    _tab_sensors(model) {
      const all = this._sensorRows(model);
      const { data, error } = this._alarm;
      const q = this._sQuery.trim().toLowerCase();
      const has = Object.keys(SEC_FILTERS).filter((f) => f === "all" || all.some(SEC_FILTERS[f]));
      const filter = has.includes(this._sFilter) ? this._sFilter : "all";
      const count = Object.fromEntries(has.map((f) => [f, all.filter(SEC_FILTERS[f]).length]));
      const pills = has.map((f) => `<button class="b${f === filter ? " on" : ""}" aria-pressed="${f === filter}" data-act="s-filter" data-arg="${f}">${this._e(SEC_FILTER_NAMES[f])}${count[f] ? ` · ${count[f]}` : ""}</button>`).join("");
      const rooms = all.some((r) => r.item.area);
      const by = rooms && this._sBy === "room" ? "room" : "type";
      const choice = rooms ? `<span class="seg" role="group" aria-label="${this._e("sb_by")}">${Object.keys(SEC_BY).map((k) => `<button aria-pressed="${k === by}" data-act="s-by" data-arg="${k}">${this._e(SEC_BY[k])}</button>`).join("")}</span>` : "";
      const bar = `<div class="bar"><span class="pills">${pills}</span><label class="search">${secMdi("mdi:magnify")}<input type="search" data-search="tab" placeholder="${this._e("al_search")}" aria-label="${this._e("al_search")}"></label>${choice}</div>`;
      const failed = error && !data ? `<p class="note">${this._e("error", { error })} <button class="b" data-act="s-retry">${this._e("retry")}</button></p>` : "";
      const said = (r) => [r.item.name, r.item.area, r.id, r.lock?.name, r.lock?.entity].some((v) => v?.toLowerCase().includes(q));
      const rows = this._ordered(all).filter((r) => SEC_FILTERS[filter](r) && (!q || said(r)));
      const whole = data && filter === "all" && !q;
      const hot = rows.filter(SEC_FILTERS.close);
      const close = hot.length ? this._sensorCard(this._e("sf_close"), hot, hot, "", "close") : "";
      const rest = filter === "close" ? "" : by === "room" ? this._byRoom(rows) : this._byType(rows, whole);
      const reset = filter !== "all" || q ? `<br><button class="b" data-act="s-reset">${this._e("f_all")}</button>` : "";
      const cards = close + rest || `<div class="c empty">${this._e("al_no_match")}${reset}</div>`;
      const picked = all.find((r) => this._isPicked(r));
      return `<div>${bar}${failed}<div class="split${picked ? " on" : ""}"><div class="lists">${cards}${whole ? this._groupsCard() : ""}</div>${picked ? this._side(picked) : ""}</div></div>`;
    }

    /** A card of tiles: `shown` among the rows it is about, whose state it says at its top. */
    _sensorCard(title, rows, shown, end = "", cls = "") {
      const [tone, text] = this._cardState(rows);
      return `<div class="c group ${cls}"><div class="h">${title}<span class="views">${rows.length ? `<small class="${tone}">${secEsc(text)}</small>` : ""}${end}</span></div><div class="tiles s">${shown.map((r) => this._sensorTile(r, cls === "close")).join("")}</div></div>`;
    }

    /** Doors, windows, detectors; what is open is in its own card, above. */
    _byType(rows, whole) {
      const other = whole ? `<button class="b" data-act="s-others">${secMdi("mdi:plus")}${this._e("al_other")}</button>` : "";
      const cards = Object.entries(SEC_TYPES).map(([key, of]) => {
        const list = rows.filter(of);
        const shown = list.filter((r) => !SEC_FILTERS.close(r));
        const end = key === "f_detectors" ? other : "";
        return shown.length || end ? this._sensorCard(this._e(key), list, shown, end, key === "f_detectors" ? "" : "half") : "";
      });
      const [doors, windows, detectors] = cards;
      return (doors || windows ? `<div class="halves">${doors}${windows}</div>` : "") + detectors;
    }

    /** A card per room, by name, each one whole: what is open is in it too. */
    _byRoom(rows) {
      const rooms = new Map();
      for (const r of rows) rooms.set(r.item.area || "", [...(rooms.get(r.item.area || "") || []), r]);
      // The room is the card's title: not said again on each tile
      const bare = (r) => ({ ...r, item: { ...r.item, area: null }, lock: r.lock && { ...r.lock, area: null } });
      const names = [...rooms.keys()].sort((a, b) => !a - !b || a.localeCompare(b));
      return names.length ? `<div class="rooms">${names.map((n) => `<div class="room">${this._sensorCard(n ? secEsc(n) : this._e("sb_none"), rooms.get(n), rooms.get(n).map(bare))}</div>`).join("")}</div>` : "";
    }

    /** What a card says of its rows: an alert, what is open, what does not answer; else that all is well. */
    _cardState(rows) {
      const openings = rows.filter((r) => r.card === "openings");
      const detectors = rows.filter((r) => r.card === "detectors");
      const alerts = detectors.filter((r) => r.item.on && (r.alert || SECURITY_ALERT_KINDS.includes(r.item.kind))).length;
      const open = openings.filter(SEC_FILTERS.close).length;
      const silent = openings.filter((r) => r.item.open === null || r.lock?.open === null).length;
      const off = detectors.filter((r) => r.item.on === null).length;
      if (alerts) return ["bad", this._t("n_alert", { n: alerts })];
      if (open) return ["warn", this._t("n_open", { n: open })];
      if (silent) return ["warn", this._t("n_silent", { n: silent })];
      if (off) return ["warn", this._t("n_offline", { n: off })];
      const fine = openings.filter((r) => r.item.fine || r.lock?.fine).length;
      if (fine) return ["ok", this._t("n_unlocked", { n: fine })];
      return ["ok", this._t(openings.length ? "all_closed" : "all_clear")];
    }

    /** What needs an eye first, then by name; as it was while a row is unfolded, so that nothing moves under a finger. */
    _ordered(rows) {
      const active = (r) => (r.card === "detectors" ? r.item.on : SEC_FILTERS.close(r));
      const silent = (r) => (r.item.open ?? r.item.on ?? null) === null || r.lock?.open === null;
      const rank = (r) => (active(r) ? 0 : silent(r) ? 1 : this._alarm.data && !r.sensor ? 3 : 2);
      const sorted = [...rows].sort((a, b) => rank(a) - rank(b) || a.item.name.localeCompare(b.item.name));
      if (this._sOrder && [...this._sOpen].some((id) => !id.includes(":") || id.startsWith("g:"))) {
        const at = (r) => (this._sOrder.indexOf(r.id) + 1 || Infinity);
        sorted.sort((a, b) => (at(a) === at(b) ? 0 : at(a) - at(b)));
      } else this._sOrder = sorted.map((r) => r.id);
      return sorted;
    }

    /** The state of a row: { tone, icon, text, note, end }; a door and its lock said together. */
    _rowState({ item, lock, card, alert }) {
      if (card === "detectors") {
        const d = this._detectorParts(item, alert || SECURITY_ALERT_KINDS.includes(item.kind));
        return { ...d, end: item.on === false ? secMdi("mdi:check") : "" };
      }
      const a = this._openParts(item);
      // Its state is on its line already: no chip to say it twice
      if (!lock) return { ...a, end: a.end.startsWith("<span") ? "" : a.end };
      const b = this._openParts(lock);
      const worst = ["bad", "warn", "idle", "ok"].find((t) => a.tone === t || b.tone === t);
      const text = item.open === false && lock.open === false ? this._t("closed_locked") : `${a.text} · ${b.text}`;
      return { ...a, tone: worst, text, note: a.note || b.note, end: [a, b].map((p) => (p.end.startsWith("<button") ? p.end : "")).join("") };
    }

    _isPicked(r) {
      return (!!r.sensor && this._sOpen.has(r.sensor)) || this._sOpen.has(`+${r.id}`);
    }

    _sensorTile(row, hot = false) {
      const { data } = this._alarm;
      const { item, sensor, addable } = row;
      const s = sensor && data.sensors[sensor];
      const { tone, icon, text, note, end } = this._rowState(row);
      const picked = this._isPicked(row);
      const tags = data ? this._sensorTags(row, s) : "";
      const button = end.startsWith("<button") ? end : "";
      const add = addable && !button ? `<button class="b" data-act="s-add" data-arg="${secEsc(addable)}" aria-label="${this._e("al_add")} · ${secEsc(item.name)}">${secMdi("mdi:plus")}${this._e("al_add")}</button>` : "";
      const act = data ? `data-act="s-open" data-arg="${secEsc(s ? sensor : `+${row.id}`)}" aria-expanded="${picked}"` : `data-act="more" data-arg="${secEsc(item.entity)}"`;
      return (
        `<div class="t row ${tone}${hot ? " hot" : ""}${picked ? " picked" : ""}"><button class="hit" ${act}><span class="i">${secMdi(icon)}</span>` +
        `<span class="x"><b>${secEsc(item.name)}</b><span>${secEsc(text)}${note ? ` <i>· ${secEsc(note)}</i>` : ""}</span>${tags}</span></button>` +
        `${button}${add}${button || add ? "" : data ? secMdi("mdi:chevron-right") : end}</div>`
      );
    }

    /** The panel at the side: the state of the sensor picked and its options in the alarm, or how to put it in. */
    _side(row) {
      const { item, sensor, addable } = row;
      const s = sensor && this._alarm.data?.sensors[sensor];
      const { tone, icon, text, note } = this._rowState(row);
      const id = s && this._sOpen.has(sensor) ? sensor : `+${row.id}`;
      const where = [note, item.area && item.area !== note ? item.area : ""].filter(Boolean).join(" · ");
      const more = `<button class="b" data-act="more" data-arg="${secEsc(item.entity)}">${this._e("cam_details")}</button>`;
      const add = addable ? `<button class="b on" data-act="s-add" data-arg="${secEsc(addable)}"${this._saving ? " disabled" : ""}>${secMdi("mdi:plus")}${this._e("al_add")}</button>` : "";
      return (
        `<section class="c side" aria-label="${secEsc(item.name)}"><div class="h">${secEsc(item.name)}<button class="x-close" data-act="s-open" data-arg="${secEsc(id)}" aria-label="${this._e("close")}">${secMdi("mdi:close")}</button></div>` +
        `<div class="t ${tone}"><span class="i">${secMdi(icon)}</span><span class="x"><b>${secEsc(text)}</b>${where ? `<span><i>${secEsc(where)}</i></span>` : ""}${s ? this._sensorTags(row, s, true) : ""}</span></div>` +
        `${s ? this._sensorForm(row, s) : `<p class="note">${this._e(addable ? "al_not_in_hint" : "al_not_in")}</p><div class="more"><div class="end">${more}${add}</div></div>`}</section>`
      );
    }

    _chevron(id, open) {
      return `<span class="chev${open ? " o" : ""}" data-act="s-open" data-arg="${secEsc(id)}" aria-hidden="true">${secMdi("mdi:chevron-right")}</span>`;
    }

    /** Whether it keeps the alarm from arming, and the modes it watches in; its delay and its groups are in its options. */
    _sensorTags(row, s, short = false) {
      const { areas } = this._alarm.data;
      const tag = (text, cls = "") => `<em class="tag ${cls}">${secEsc(text)}</em>`;
      if (!s) return `<span class="tags">${tag(this._t("al_not_in"))}</span>`;
      const tags = [
        ...(secBlocks(s, areas[s.area], this._hass.states[row.sensor]) ? [tag(this._t("al_blocks"), "w")] : []),
        ...(s.enabled === false ? [tag(this._t("al_disabled"))] : []),
        ...(short ? [] : s.always_on ? [tag(this._t("al_always_on"))] : (s.modes || []).map((m) => tag(this._t(`al_${m}`)))),
      ];
      return `<span class="tags">${tags.join("")}</span>`;
    }

    // ----- fields -----

    _field(label, hint, control, cls = "") {
      return `<div class="opt ${cls}"><div><b>${secEsc(label)}</b>${hint ? `<small>${secEsc(hint)}</small>` : ""}</div>${control}</div>`;
    }

    _switch(id, f, label, hint = "", on = !!this._val(id, f)) {
      return this._field(label, hint, `<button class="sw" role="switch" aria-checked="${on}" aria-label="${secEsc(label)}" data-act="s-switch" data-arg="${secEsc(id)}" data-f="${f}"></button>`);
    }

    /** Several of a few: [value, label], pressed when chosen. */
    _choices(id, f, label, hint, options, cls) {
      const chosen = this._val(id, f) || [];
      const chip = ([v, name]) => `<button class="b${chosen.includes(v) ? " on" : ""}" aria-pressed="${chosen.includes(v)}" data-act="s-choice" data-arg="${secEsc(id)}" data-f="${f}" data-v="${secEsc(v)}">${secEsc(name)}</button>`;
      return this._field(label, hint, `<span class="chips">${options.map(chip).join("")}</span>`, cls);
    }

    _select(id, f, label, options) {
      const value = this._val(id, f);
      return this._field(label, "", `<select class="in" data-field="${f}" data-arg="${secEsc(id)}" aria-label="${secEsc(label)}">${options.map(([v, name]) => `<option value="${secEsc(v)}"${v === value ? " selected" : ""}>${secEsc(name)}</option>`).join("")}</select>`);
    }

    _input(id, f, label, { type = "text", unit = "", least = 0, most = 100, hint = "", cls = "" } = {}) {
      const secret = type === "password" || type === "pin";
      const kind = type === "number" ? `type="number" inputmode="numeric" min="${least}"` : secret ? `type="password" autocomplete="new-password"${type === "pin" ? ' inputmode="numeric"' : ""}` : `type="text" maxlength="${most}"`;
      // A code is never written in the page: the field alone holds it
      return this._field(label, hint, `<span class="unit"><input class="in" ${kind} data-field="${f}" data-arg="${secEsc(id)}"${secret ? "" : ` value="${secEsc(this._val(id, f) ?? "")}"`} aria-label="${secEsc(label)}">${secEsc(unit)}</span>`, cls);
    }

    _formEnd(id, remove, save) {
      const idle = this._saving || !Object.keys(this._drafts[id] || {}).length;
      return `<div class="end">${remove}<button class="b on" data-act="${save}" data-arg="${secEsc(id)}"${idle ? " disabled" : ""}>${this._e("al_save")}</button></div>`;
    }

    _sensorForm({ item }, s) {
      const id = s.entity_id;
      const { areas } = this._alarm.data;
      const area = areas[this._val(id, "area")];
      const modes = (f) => {
        const chosen = [...(s[f] || []), ...(this._val(id, f) || [])];
        return SEC_ALARM_MODES.filter((m) => secAreaModes(area).includes(m) || chosen.includes(m)).map((m) => [m, this._t(`al_${m}`)]);
      };
      const hints = { use_entry_delay: "al_use_entry_delay_hint", arm_on_close: "al_arm_on_close_hint", auto_bypass: "al_auto_bypass_hint", always_on: "al_always_on_hint" };
      const flags = SEC_ALARM_FLAGS.map((f) => {
        const own = this._switch(id, f, this._t(`al_${f}`), hints[f] ? this._t(hints[f]) : "");
        return f === "auto_bypass" && this._val(id, f) ? own + this._choices(id, "auto_bypass_modes", this._t("al_bypassed_in"), "", modes("auto_bypass_modes")) : own;
      }).join("");
      const left =
        this._choices(id, "modes", this._t("al_modes"), "", modes("modes")) +
        this._groupField(id, s) +
        (Object.keys(areas).length > 1 ? this._select(id, "area", this._t("al_area"), Object.values(areas).map((a) => [a.area_id, a.name])) : "") +
        this._select(id, "type", this._t("al_type"), SEC_ALARM_TYPES.map((t) => [t, this._t(`al_ty_${t}`)])) +
        this._switch(id, "enabled", this._t("al_enabled"), this._t("al_enabled_hint"), this._val(id, "enabled") !== false);
      const remove = `<button class="b" data-act="more" data-arg="${secEsc(item.entity)}">${this._e("cam_details")}</button><button class="b bad" data-act="s-remove" data-arg="${secEsc(id)}"${this._saving ? " disabled" : ""}>${this._e("al_remove")}</button>`;
      return `<div class="more"><div class="two"><div>${left}</div><div>${flags}</div></div>${this._formEnd(id, remove, "s-save")}</div>`;
    }

    /** What leaving these groups does to them, in words. */
    _leaving(id, ids) {
      const { deleted, lowered } = secGroupsLeft(id, ids, this._alarm.data.groups);
      return [...deleted.map((g) => this._t("al_group_gone", { name: g.name || g.group_id })), ...lowered.map(({ g, n }) => this._t("al_group_lowered", { name: g.name || g.group_id, n }))];
    }

    _groupField(id, s) {
      const { groups } = this._alarm.data;
      const mine = secGroupsEdited(s, this._drafts[id], groups);
      const name = (g) => groups[g]?.name || g;
      const chips = mine.map((g) => `<button class="b on" data-act="s-ungroup" data-arg="${secEsc(id)}" data-v="${secEsc(g)}" aria-label="${this._e("al_group_leave", { name: name(g) })}">${secEsc(name(g))}${secMdi("mdi:close")}</button>`).join("");
      const label = this._e(!Array.isArray(s.groups) && mine.length ? "al_group_change" : "al_group_add");
      const others = Object.keys(groups).filter((g) => !mine.includes(g));
      // Before Alarmo 1.10.20, a sensor is in one group: a new one is made with sensors that have none
      const fresh = Array.isArray(s.groups) || !secGroupsOf(s).length;
      const add = others.length || fresh ? `<select class="in" data-group="${secEsc(id)}" aria-label="${label}"><option value="">+ ${this._e("al_add")}</option>${others.map((g) => `<option value="${secEsc(g)}">${secEsc(name(g))}</option>`).join("")}${fresh ? `<option value="new">${this._e("al_group_new")}</option>` : ""}</select>` : "";
      const notes = this._leaving(id, secGroupsOf(s).filter((g) => !mine.includes(g)));
      return this._field(this._t("al_groups"), this._t("al_groups_hint"), `<span class="chips">${chips}${add}</span>`) + notes.map((n) => `<p class="note" role="status">${secEsc(n)}</p>`).join("");
    }

    // ----- groups -----

    _groupsCard() {
      const { groups } = this._alarm.data;
      const rows = Object.values(groups).map((g) => {
        const id = `g:${g.group_id}`;
        const open = this._sOpen.has(id);
        const line = this._t("al_group_line", { events: g.event_count, timeout: g.timeout, n: (g.entities || []).length });
        const remove = `<button class="b bad" data-act="s-gremove" data-arg="${secEsc(id)}"${this._saving ? " disabled" : ""}>${this._e("al_delete")}</button>`;
        return (
          `<div class="t row info"><button class="hit" data-act="s-open" data-arg="${secEsc(id)}" aria-expanded="${open}"><span class="i">${secMdi("mdi:code-braces")}</span><span class="x"><b>${secEsc(g.name || g.group_id)}</b><span>${secEsc(line)}</span></span></button>` +
          `${this._chevron(id, open)}${open ? `<div class="more">${this._groupForm(id)}${this._formEnd(id, remove, "s-gsave")}</div>` : ""}</div>`
        );
      });
      return `<div class="c group"><div class="h">${this._e("al_groups")}<button class="b" data-act="s-gnew">${secMdi("mdi:plus")}${this._e("al_group_new")}</button></div><div class="list">${rows.join("")}</div>${rows.length ? "" : `<p class="note">${this._e("al_groups_hint")}</p>`}</div>`;
    }

    _groupForm(id) {
      const { sensors } = this._alarm.data;
      const mine = this._val(id, "entities") || [];
      const free = (s) => Array.isArray(s.groups) || !secGroupsOf(s).length || mine.includes(s.entity_id) || `g:${secGroupsOf(s)[0]}` === id;
      const options = Object.values(sensors).filter(free).map((s) => [s.entity_id, this._hass.states[s.entity_id]?.attributes?.friendly_name || s.entity_id]);
      options.sort((a, b) => a[1].localeCompare(b[1]));
      return (
        this._input(id, "name", this._t("al_name")) +
        this._input(id, "event_count", this._t("al_events"), { type: "number", least: 2 }) +
        this._input(id, "timeout", this._t("al_window"), { type: "number", unit: this._t("al_sec") }) +
        this._choices(id, "entities", this._t("tab_sensors"), this._t("al_group_min"), options, "under")
      );
    }

    /** The dialogs of this tab: a new group, and the other sensors of the home. */
    _sensorDialog(d) {
      const end = (more = "") => `<div class="end"><button class="b" data-act="cancel">${this._e("cancel")}</button>${more}</div>`;
      if (d.kind === "group") return `<h2>${this._e("al_group_new")}</h2>${this._groupForm("g:new")}${end(`<button class="b on" data-act="confirm"${this._saving ? " disabled" : ""}>${this._e("al_save")}</button>`)}`;
      const all = secOtherSensors(this._hass, this._sensorRows(this._model()), d.query);
      const rows = all.slice(0, SEC_OTHERS_SHOWN).map((s) => this._tile({ tone: "idle", icon: secKindIcon(s.type === "environmental" ? "other" : s.type), name: s.name, text: s.area || s.entity, act: "s-add", arg: s.entity, end: secMdi("mdi:plus") }));
      return `<h2>${this._e("al_other")}</h2><label class="search">${secMdi("mdi:magnify")}<input type="search" data-search="others" placeholder="${this._e("al_search")}" aria-label="${this._e("al_search")}"></label><div class="list pick">${rows.join("") || `<div class="empty">${this._e("al_no_match")}</div>`}</div>${end()}`;
    }

    // ----- what is pressed, chosen and typed -----

    _onSensors(act, arg, { f, v }) {
      const toggled = (list) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
      if (act === "s-filter") this._sFilter = arg;
      else if (act === "s-reset") {
        this._sFilter = "all";
        this._sQuery = "";
        // Safari leaves the focus in the search box, which is then not drawn again
        const search = this.shadowRoot.querySelector("input[data-search=tab]");
        if (search) search.value = "";
      }
      else if (act === "s-retry") this._alarm.load(this._hass);
      else if (act === "s-by") {
        this._sBy = arg;
        try {
          localStorage.setItem(SEC_BY_KEY, arg);
        } catch (_err) {
          // No storage: until the page is left
        }
      } else if (act === "s-open") {
        if (!this._sOpen.delete(arg)) this._pick(arg);
      }
      else if (act === "s-switch") {
        const on = f === "enabled" ? this._val(arg, f) === false : !this._val(arg, f);
        // Alarmo bypasses in the modes listed, none at first: those the sensor watches
        const listed = f === "auto_bypass" && on && !this._val(arg, "auto_bypass_modes")?.length;
        this._edit(arg, { [f]: on, ...(listed ? { auto_bypass_modes: [...(this._val(arg, "modes") || [])] } : {}) });
      } else if (act === "s-choice") this._edit(arg, { [f]: toggled(this._val(arg, f) || []) });
      else if (act === "s-ungroup") this._group(arg, v, false);
      else if (act === "s-add") this._addSensor(arg);
      else if (act === "s-save") {
        const { sensors, groups } = this._alarm.data;
        const save = secSensorSave(sensors[arg], this._drafts[arg], groups);
        this._write(arg, [["sensors", save.sensor], ...save.groups.map((g) => ["sensor_groups", g])]);
      } else if (act === "s-remove") {
        const { sensors, groups } = this._alarm.data;
        const ids = secGroupsOf(sensors[arg]);
        const lowered = secGroupsLeft(arg, ids, groups).lowered.map(({ g, n }) => ["sensor_groups", { group_id: g.group_id, event_count: n }]);
        const name = this._hass.states[arg]?.attributes?.friendly_name || arg;
        this._dlg = { kind: "confirm", title: this._t("al_remove_ask", { name }), notes: this._leaving(arg, ids), run: () => this._write(arg, [["sensors", { entity_id: arg, remove: true }], ...lowered]) };
      } else if (act === "s-gsave") this._saveGroup(arg);
      else if (act === "s-gremove") {
        const g = this._stored(arg);
        this._dlg = { kind: "confirm", title: this._t("al_delete_ask", { name: g.name || g.group_id }), run: () => this._write(arg, [["sensor_groups", { group_id: g.group_id, remove: true }]]) };
      } else if (act === "s-gnew") this._newGroup([]);
      else if (act === "s-others") this._dlg = { kind: "others", query: "" };
      this._render();
    }

    /** One sensor at a time in the panel at the side; what was edited in the last one stays for when it is back. */
    _pick(id) {
      if (!id.startsWith("g:")) for (const other of this._sOpen) if (!other.includes(":")) this._sOpen.delete(other);
      this._sOpen.add(id);
    }

    _onSensorField(el, type) {
      const { field, arg, search, group } = el?.dataset || {};
      if (field) this._edit(arg, { [field]: el.value });
      else if (search === "tab") {
        this._sQuery = el.value;
        this._render();
      } else if (search === "others" && this._dlg) {
        this._dlg.query = el.value;
        this._render();
      } else if (group && type === "change" && el.value) {
        const { value } = el;
        el.value = "";
        if (value === "new") this._newGroup([group]);
        else this._group(group, value, true);
      }
    }

    /** A group joined or left, in the form of a sensor. */
    _group(id, g, join) {
      const { gAdd = [], gRm = [] } = this._drafts[id] || {};
      const stored = secGroupsOf(this._stored(id)).includes(g);
      const without = (list) => list.filter((x) => x !== g);
      if (join) this._edit(id, { gAdd: stored ? gAdd : [...without(gAdd), g], gRm: without(gRm) });
      else this._edit(id, { gAdd: without(gAdd), gRm: stored ? [...without(gRm), g] : gRm });
    }

    _newGroup(entities) {
      this._drafts["g:new"] = { name: "", entities, event_count: 2, timeout: 60 };
      this._dlg = { kind: "group" };
      this._render();
    }

    async _saveGroup(id) {
      const group = secGroupSave({ ...this._stored(id), ...this._drafts[id] });
      if (!group) return this._say(this._t(String(this._val(id, "name") || "").trim() ? "al_group_min" : "al_group_name"));
      if (id !== "g:new") group.group_id = id.slice(2);
      if ((await this._write(id, [["sensor_groups", group]])) && this._dlg?.kind === "group") this._dlg = null;
      this._render();
    }

    /** In the alarm with the options Alarmo gives its type, then opened at the side: they are the user's to check. */
    async _addSensor(entity) {
      const { areas } = this._alarm.data;
      const area = Object.values(areas)[0];
      if (!area) return;
      const entry = secAlarmNew(entity, this._hass.states[entity]?.attributes?.device_class, area);
      if (!(await this._write(entity, [["sensors", entry]]))) return;
      if (this._dlg?.kind === "others") this._dlg = null;
      this._pick(entity);
      this._render();
    }

    _say(message) {
      this._fire("hass-notification", { message });
    }

    /** One write at a time; its form is folded once it is done, and stays as it is when Alarmo refuses. */
    async _write(id, writes, { keep = false } = {}) {
      if (this._saving) return false;
      this._saving = true;
      this._render();
      try {
        await this._alarm.write(this._hass, writes);
        // A switch of a folded row leaves a form under way as it is
        if (!keep) {
          delete this._drafts[id];
          this._sOpen.delete(id);
        }
        this._say(this._t("al_saved"));
        return true;
      } catch (err) {
        this._say(this._t("error", { error: err?.body?.message || err?.message || String(err) }));
        return false;
      } finally {
        this._saving = false;
        this._render();
      }
    }
  };
