// The Sensors tab: one row per door, window, lock and detector, with its state and its button. For an administrator of
// a home with Alarmo, the row also says what the alarm makes of it, and unfolds on its options; the groups follow.
import { SECURITY_ALERT_KINDS } from "./model.js";
import { SecAlarm, SEC_ALARM_FLAGS, SEC_ALARM_MODES, SEC_ALARM_TYPES, secAlarmNew, secAreaModes, secBlocks, secGroupSave, secGroupsEdited, secGroupsLeft, secGroupsOf, secOtherSensors, secSensorRows, secSensorSave } from "./alarm.js";
import { secEsc } from "./core.js";
import { secKindIcon } from "./activity.js";

const SEC_FILTERS = {
  all: () => true,
  close: (r) => r.card === "openings" && (r.item.open || r.lock?.open),
  openings: (r) => r.card === "openings" && r.item.kind !== "lock",
  locks: (r) => r.lock || r.item.kind === "lock",
  motion: (r) => r.item.kind === "motion",
  alerts: (r) => ["smoke", "co", "gas", "leak"].includes(r.item.kind),
};
const SEC_FILTER_NAMES = { all: "f_all", close: "sf_close", openings: "f_openings", locks: "k_locks", motion: "k_motion", alerts: "sf_alerts" };
const SEC_OTHERS_SHOWN = 40;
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
      this._drafts = {};
    }

    /** What was edited or unfolded and is no longer in the alarm. */
    _forget() {
      const gone = (id) => !id.includes(":new") && !this._lookup(id);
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
      const count = { all: all.length, close: model.open.length };
      const pills = has.map((f) => `<button class="b${f === filter ? " on" : ""}" aria-pressed="${f === filter}" data-act="s-filter" data-arg="${f}">${this._e(SEC_FILTER_NAMES[f])}${count[f] ? ` · ${count[f]}` : ""}</button>`).join("");
      const bar = `<div class="bar"><span class="pills">${pills}</span><label class="search">${secMdi("mdi:magnify")}<input type="search" data-search="tab" placeholder="${this._e("al_search")}" aria-label="${this._e("al_search")}"></label></div>`;
      const failed = error && !data ? `<p class="note">${this._e("error", { error })} <button class="b" data-act="s-retry">${this._e("retry")}</button></p>` : "";
      const said = (r) => [r.item.name, r.item.area, r.id, r.lock?.name, r.lock?.entity].some((v) => v?.toLowerCase().includes(q));
      // An unfolded row stays, whatever becomes of it, and the order waits for the last one to be folded
      const rows = this._ordered(all).filter((r) => (SEC_FILTERS[filter](r) && (!q || said(r))) || this._sOpen.has(r.sensor));
      const card = (key, end) => {
        const list = rows.filter((r) => r.card === key);
        if (!list.length && !end) return "";
        const [tone, text] = this._cardState(model, key);
        return `<div class="c group"><div class="h">${this._e(`f_${key}`)}<span class="views">${list.length ? `<small class="${tone}">${secEsc(text)}</small>` : ""}${end}</span></div><div class="${data ? "list" : "tiles w"}">${list.map((r) => this._sensorRow(r)).join("")}</div></div>`;
      };
      const whole = data && filter === "all" && !q;
      const cards = card("openings", "") + card("detectors", whole ? `<button class="b" data-act="s-others">${secMdi("mdi:plus")}${this._e("al_other")}</button>` : "");
      return `<div>${bar}${failed}${cards || `<div class="c empty">${this._e("al_no_match")}</div>`}${whole ? this._groupsCard() : ""}</div>`;
    }

    _cardState(model, key) {
      if (key === "openings") {
        if (model.open.length) return ["warn", this._t("n_open", { n: model.open.length })];
        return model.silent.length ? ["warn", this._t("n_silent", { n: model.silent.length })] : ["ok", this._t("all_closed")];
      }
      const off = model.detectors.filter((d) => d.on === null).length;
      return model.alerts.length ? ["bad", this._t("n_alert", { n: model.alerts.length })] : off ? ["warn", this._t("n_offline", { n: off })] : ["ok", this._t("all_clear")];
    }

    /** What needs an eye first, then by name; as it was while a row is unfolded, so that nothing moves under a finger. */
    _ordered(rows) {
      const active = (r) => (r.item.open ?? r.item.on) || r.lock?.open;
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

    _sensorRow(row) {
      const { data } = this._alarm;
      const { item, sensor, addable } = row;
      const s = sensor && data.sensors[sensor];
      const { tone, icon, text, note, end } = this._rowState(row);
      const open = !!s && this._sOpen.has(sensor);
      const blocks = !!s && secBlocks(s, data.areas[s.area], this._hass.states[sensor]);
      const calm = data && !s && tone === "ok" && item.kind !== "lock";
      const tags = s ? this._sensorTags(s, blocks) : "";
      const chip = blocks ? `<span class="chip warn wide">${this._e("al_blocks")}</span>` : calm ? `<span class="chip idle wide">${this._e("al_not_in")}</span>` : "";
      const add = addable ? `<button class="b" data-act="s-add" data-arg="${secEsc(addable)}" aria-label="${this._e("al_add")} · ${secEsc(item.name)}">${secMdi("mdi:plus")}${this._e("al_add")}</button>` : "";
      const act = s ? `data-act="s-open" data-arg="${secEsc(sensor)}" aria-expanded="${open}"` : `data-act="more" data-arg="${secEsc(item.entity)}"`;
      return (
        `<div class="t row ${calm ? "idle" : tone}"><button class="hit" ${act}><span class="i">${secMdi(icon)}</span>` +
        `<span class="x"><b>${secEsc(item.name)}</b><span>${secEsc(text)}${note ? ` <i>· ${secEsc(note)}</i>` : ""}</span>${tags}</span></button>` +
        `${chip}${calm && !end.startsWith("<button") ? "" : end}${add}${s ? this._chevron(sensor, open) : ""}${open ? this._sensorForm(row, s) : ""}</div>`
      );
    }

    _chevron(id, open) {
      return `<span class="chev${open ? " o" : ""}" data-act="s-open" data-arg="${secEsc(id)}" aria-hidden="true">${secMdi("mdi:chevron-right")}</span>`;
    }

    _sensorTags(s, blocks) {
      const { groups } = this._alarm.data;
      const tag = (text, cls = "") => `<em class="tag ${cls}">${secEsc(text)}</em>`;
      const modes = s.modes || [];
      const tags = [
        ...(blocks ? [tag(this._t("al_blocks"), "w")] : []),
        ...(s.enabled === false ? [tag(this._t("al_disabled"), "k")] : []),
        ...(s.always_on ? [tag(this._t("al_always_on"))] : modes.map((m) => tag(this._t(`al_${m}`)))),
        ...(modes.length && !s.always_on ? [tag(this._t(s.use_entry_delay ? "al_use_entry_delay" : "al_immediate"))] : []),
        ...secGroupsOf(s).filter((g) => groups[g]).map((g) => tag(groups[g].name || g, "g")),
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
      else if (act === "s-retry") this._alarm.load(this._hass);
      else if (act === "s-open") this._sOpen.delete(arg) || this._sOpen.add(arg);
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

    /** In the alarm with the options Alarmo gives its type, then unfolded: they are the user's to check. */
    async _addSensor(entity) {
      const { areas } = this._alarm.data;
      const area = Object.values(areas)[0];
      if (!area) return;
      const entry = secAlarmNew(entity, this._hass.states[entity]?.attributes?.device_class, area);
      if (!(await this._write(entity, [["sensors", entry]]))) return;
      if (this._dlg?.kind === "others") this._dlg = null;
      this._sOpen.add(entity);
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
