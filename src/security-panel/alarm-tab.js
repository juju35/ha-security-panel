// The Alarm tab: how Alarmo arms (its modes and delays, its areas, its behaviour, MQTT), who may (the codes) and whom it
// tells (notifications and actions). For administrators, where Alarmo is installed; everything is written through Alarmo.
import { SEC_ALARM_EVENTS, SEC_ALARM_MODES, secActionEntities, secActionsOf, secAreaModes, secAutomation, secAutomationSave, secModesSave, secMqttSave, secNotifyEntity, secUserSave } from "./alarm.js";
import { secEsc } from "./core.js";
import { SECURITY_MODES } from "./model.js";
import { secMdi } from "./sensors.js";

const SEC_ALARM_VIEWS = ["modes", "codes", "notifications"];
const SEC_MODE_TONES = { armed_home: "warn", armed_away: "bad", armed_night: "vio", armed_vacation: "info", armed_custom_bypass: "info" };
const SEC_EVENT_TONES = { triggered: "bad", arm_failure: "warn", disarmed: "ok" };
const SEC_ACTION_NAMES = { turn_on: "ac_on", turn_off: "ac_off", open_cover: "open_it", close_cover: "close", lock: "lock", unlock: "unlock" };
const secFriendly = (hass, id) => hass.states[id]?.attributes?.friendly_name || id;

/** What the panel's element gains for this tab, over the forms of the Sensors tab. */
export const SecAlarmTab = (Base) =>
  class extends Base {
    constructor() {
      super();
      this._aView = "modes";
    }

    /** What Alarmo has under an id: "m:area/mode", "a:area", "u:user", "n:automation", "x:master", "x:mqtt". */
    _lookup(id) {
      const { data } = this._alarm;
      const [, kind, key] = /^([manux]):(.*)$/.exec(id) || [];
      if (!kind || !data) return super._lookup(id);
      if (kind === "m") {
        const [area, mode] = key.split("/");
        return data.areas[area] && (data.areas[area].modes?.[mode] || {});
      }
      if (kind === "n") return data.automations[key] && secAutomation(data.automations[key]);
      return { a: data.areas, u: data.users, x: data.config }[kind][key];
    }

    /** The codes typed do not outlive their form, nor the page. */
    _dropCodes(id) {
      for (const [key, draft] of Object.entries(this._drafts)) {
        if (!key.startsWith("u:") || (id && id !== key)) continue;
        delete draft.code;
        delete draft.old_code;
      }
    }

    // ----- rendering -----

    _tab_alarm() {
      const views = SEC_ALARM_VIEWS.map((v) => `<button class="b${v === this._aView ? " on" : ""}" aria-pressed="${v === this._aView}" data-act="t-view" data-arg="${v}">${this._e(`av_${v}`)}</button>`).join("");
      return `<div><div class="bar">${views}</div>${this[`_view_${this._aView}`]()}</div>`;
    }

    /** A row that unfolds on its form: { tone, icon, name, text, on (its switch, applied at once), chip, body }. */
    _formRow(id, { tone, icon, name, text, on, chip = "", body }) {
      const open = this._sOpen.has(id);
      return (
        `<div class="t row ${tone}"><button class="hit" data-act="t-open" data-arg="${secEsc(id)}" aria-expanded="${open}"><span class="i">${secMdi(icon)}</span><span class="x"><b>${secEsc(name)}</b><span>${secEsc(text)}</span></span></button>` +
        `${chip}${on === undefined ? "" : this._knob("t-on", id, on, name)}<span class="chev${open ? " o" : ""}" data-act="t-open" data-arg="${secEsc(id)}" aria-hidden="true">${secMdi("mdi:chevron-right")}</span>${open ? `<div class="more">${body()}</div>` : ""}</div>`
      );
    }

    /** A switch applied at once. */
    _knob(act, arg, on, label) {
      return `<button class="sw" role="switch" aria-checked="${!!on}" aria-label="${secEsc(label)}" data-act="${act}" data-arg="${secEsc(arg)}"${this._saving ? " disabled" : ""}></button>`;
    }

    _newButton(act, key) {
      return `<button class="b" data-act="${act}">${secMdi("mdi:plus")}${this._e(key)}</button>`;
    }

    _removeButton(id) {
      return `<button class="b bad" data-act="t-remove" data-arg="${secEsc(id)}"${this._saving ? " disabled" : ""}>${this._e("al_delete")}</button>`;
    }

    _card(title, body, end = "") {
      return `<div class="c"><div class="h">${title}${end}</div>${body}</div>`;
    }

    _columns(left, right) {
      return `<div class="cols half"><div class="col">${left}</div><div class="col">${right}</div></div>`;
    }

    // ----- modes, areas, behaviour, MQTT -----

    _area() {
      const { areas } = this._alarm.data;
      return areas[this._aArea] || Object.values(areas)[0];
    }

    _seconds(v) {
      return `${Number(v) || 0} ${this._t("al_sec")}`;
    }

    _modeRow(area, mode) {
      const id = `m:${area.area_id}/${mode}`;
      const m = area.modes?.[mode] || {};
      const line = { exit: this._seconds(m.exit_time), entry: this._seconds(m.entry_time), trigger: m.trigger_time ? this._seconds(m.trigger_time) : this._t("am_unlimited") };
      const delay = (f, label, hint) => this._input(id, f, this._t(label), { type: "number", unit: this._t("al_sec"), hint: this._t(hint) });
      return this._formRow(id, {
        tone: m.enabled ? SEC_MODE_TONES[mode] : "idle",
        icon: SECURITY_MODES.find((x) => x.state === mode).icon,
        name: this._t(`al_${mode}`),
        text: m.enabled ? this._t("am_line", line) : this._t("am_off"),
        on: !!m.enabled,
        body: () => delay("exit_time", "al_use_exit_delay", "am_exit_hint") + delay("entry_time", "al_use_entry_delay", "am_entry_hint") + delay("trigger_time", "am_trigger", "am_trigger_hint") + this._formEnd(id, "", "t-save"),
      });
    }

    _areaRow(area) {
      const { sensors, entities, areas } = this._alarm.data;
      const id = `a:${area.area_id}`;
      const st = this._hass.states[entities.find((e) => e.area_id === area.area_id)?.entity_id];
      const known = st && st.state !== "unavailable" && st.state !== "unknown";
      const n = Object.values(sensors).filter((s) => s.area === area.area_id).length;
      return this._formRow(id, {
        tone: !known ? "idle" : st.state === "disarmed" ? "ok" : st.state === "triggered" ? "bad" : "warn",
        icon: "mdi:home",
        name: area.name,
        text: `${this._t("ar_line", { n })} · ${this._t(known ? `a_${st.state}` : "unavailable")}`,
        body: () => this._input(id, "name", this._t("al_name")) + this._formEnd(id, Object.keys(areas).length > 1 ? this._removeButton(id) : "", "t-save"),
      });
    }

    _view_modes() {
      const { areas, config } = this._alarm.data;
      const area = this._area();
      const all = Object.values(areas);
      const pick = all.length > 1 ? `<div class="bar">${all.map((a) => `<button class="b${a === area ? " on" : ""}" aria-pressed="${a === area}" data-act="t-area" data-arg="${secEsc(a.area_id)}">${secEsc(a.name)}</button>`).join("")}</div>` : "";
      const modes = area ? this._card(this._e("av_modes"), `${pick}<div class="list">${SEC_ALARM_MODES.map((m) => this._modeRow(area, m)).join("")}</div>`) : "";
      const own = (f, label) => this._field(this._t(label), this._t(`${label}_hint`), this._knob("t-config", f, config[f], this._t(label)));
      const master = !!config.master?.enabled;
      const behaviour =
        this._field(this._t("be_master"), this._t("be_master_hint"), this._knob("t-master", "", master, this._t("be_master"))) +
        (master ? this._input("x:master", "name", this._t("be_master_name")) + (this._drafts["x:master"] ? this._formEnd("x:master", "", "t-save") : "") : "") +
        own("disarm_after_trigger", "be_disarm") +
        own("ignore_blocking_sensors_after_trigger", "be_ignore");
      const mqtt = config.mqtt || {};
      const topics = mqtt.enabled
        ? ["state", "command", "event"].map((k) => this._input("x:mqtt", `${k}_topic`, this._t(`mq_${k}`))).join("") + this._switch("x:mqtt", "require_code", this._t("mq_code"), this._t("mq_code_hint"), this._val("x:mqtt", "require_code") !== false) + this._formEnd("x:mqtt", "", "t-save")
        : "";
      return this._columns(
        modes,
        this._card(this._e("ar_areas"), `<div class="list">${all.map((a) => this._areaRow(a)).join("")}</div>`, this._newButton("t-new-area", "ar_add")) +
          this._card(this._e("be_title"), `<div class="more flat">${behaviour}</div>`) +
          this._card("MQTT", `<p class="note top">${this._e("mq_hint")}</p>${topics ? `<div class="more flat">${topics}</div>` : ""}`, this._knob("t-mqtt", "", mqtt.enabled, "MQTT")),
      );
    }

    // ----- codes -----

    _userForm(id) {
      const { areas, config } = this._alarm.data;
      const fresh = id === "u:new";
      const type = config.code_format === "text" ? "password" : "pin";
      const limits = Object.values(areas).map((a) => [a.area_id, a.name]);
      return (
        this._input(id, "name", this._t("al_name")) +
        this._input(id, "code", this._t("code"), { type, hint: fresh ? "" : this._t("us_keep") }) +
        // Alarmo asks for the current code to change it
        (!fresh && this._drafts[id]?.code ? this._input(id, "old_code", this._t("us_old"), { type }) : "") +
        ["arm", "disarm"].map((k) => this._switch(id, `can_${k}`, this._t(`us_${k}`))).join("") +
        this._switch(id, "is_override_code", this._t("us_override"), this._t("us_override_hint")) +
        (limits.length > 1 ? this._choices(id, "area_limit", this._t("ar_areas"), this._t("us_areas_hint"), limits) : "")
      );
    }

    _view_codes() {
      const { config, users, areas } = this._alarm.data;
      const asked = (f, label, hint = "") => this._field(this._t(label), hint, this._knob("t-config", f, config[f], this._t(label)));
      const format = config.code_format === "text" ? "text" : "number";
      const formats = ["number", "text"].map((f) => `<button class="b${f === format ? " on" : ""}" aria-pressed="${f === format}" data-act="t-format" data-arg="${f}">${this._e(`co_${f}`)}</button>`).join("");
      const use = asked("code_arm_required", "co_arm") + asked("code_disarm_required", "co_disarm") + asked("code_mode_change_required", "co_change", this._t("co_change_hint")) + this._field(this._t("co_format"), this._t("co_format_hint"), `<span class="chips">${formats}</span>`);
      const rows = Object.values(users).map((u) => {
        const id = `u:${u.user_id}`;
        const rights = u.can_arm && u.can_disarm ? "us_r_both" : u.can_arm ? "us_r_arm" : u.can_disarm ? "us_r_disarm" : "us_r_none";
        const where = (u.area_limit || []).map((a) => areas[a]?.name).filter(Boolean).join(", ") || this._t("us_all_areas");
        return this._formRow(id, {
          tone: u.enabled ? "ok" : "idle",
          icon: u.is_override_code ? "mdi:account-key" : "mdi:account",
          name: u.name,
          text: `${this._t(rights)} · ${where}`,
          chip: u.is_override_code ? `<span class="chip warn wide">${this._e("us_over")}</span>` : "",
          on: !!u.enabled,
          body: () => this._userForm(id) + this._formEnd(id, this._removeButton(id), "t-save"),
        });
      });
      return this._columns(this._card(this._e("co_title"), `<div class="more flat">${use}</div>`), this._card(this._e("us_title"), `<div class="list">${rows.join("")}</div>`, this._newButton("t-new-user", "us_new")));
    }

    // ----- notifications and actions -----

    /** Whom Alarmo can tell: the notify services and the notify entities; the one saved stays, even when it is not loaded. */
    _targets(id) {
      const { states, services } = this._hass;
      const all = [...Object.keys(services?.notify || {}).map((s) => `notify.${s}`), ...Object.keys(states).filter((e) => e.startsWith("notify."))];
      const now = this._val(id, "target");
      const named = [...new Set(all)].map((s) => [s, states[s] ? `${secFriendly(this._hass, s)} (${s})` : s]).sort((a, b) => a[1].localeCompare(b[1]));
      return [...(now && !all.includes(now) ? [[now, `${now} (${this._t("unavailable")})`]] : []), ...(named.length ? named : [["", this._t("nt_none")]])];
    }

    _automationForm(id, type) {
      const { areas } = this._alarm.data;
      const where = Object.values(areas).map((a) => [a.area_id, a.name]);
      const chosen = this._val(id, "modes") || [];
      const modes = SEC_ALARM_MODES.filter((m) => chosen.includes(m) || Object.values(areas).some((a) => secAreaModes(a).includes(m))).map((m) => [m, this._t(`al_${m}`)]);
      const common =
        this._input(id, "name", this._t("al_name")) +
        this._select(id, "event", this._t("nt_event"), SEC_ALARM_EVENTS.map((e) => [e, this._t(`nt_e_${e}`)])) +
        (where.length > 1 ? this._select(id, "area", this._t("al_area"), [["0", this._t("us_all_areas")], ...where]) : "") +
        this._choices(id, "modes", this._t("av_modes"), this._t("nt_modes_hint"), modes);
      if (type === "notification")
        return common + this._select(id, "target", this._t("nt_to"), this._targets(id)) + this._input(id, "title", this._t("nt_title")) + this._input(id, "message", this._t("nt_message"), { most: 1000, hint: this._t("nt_message_hint"), cls: "under" });
      const entity = this._val(id, "entity_id") || "";
      const entities = secActionEntities(this._hass).map((e) => [e, `${secFriendly(this._hass, e)} (${e})`]);
      entities.sort((a, b) => a[1].localeCompare(b[1]));
      if (entity && !this._hass.states[entity]) entities.unshift([entity, `${entity} (${this._t("unavailable")})`]);
      const stored = this._stored(id);
      const actions = [...new Set([...secActionsOf(entity), ...(stored.entity_id === entity && stored.action ? [stored.action] : [])])];
      return common + this._select(id, "entity_id", this._t("ac_entity"), [["", this._t("nt_none")], ...entities]) + (entity ? this._select(id, "action", this._t("ac_action"), actions.map((a) => [a, SEC_ACTION_NAMES[a] ? this._t(SEC_ACTION_NAMES[a]) : a])) : "");
    }

    _automationRow(a, type) {
      const id = `n:${a.automation_id}`;
      const f = secAutomation(a);
      const event = this._t(`nt_e_${f.event}`);
      const what = SEC_ACTION_NAMES[f.action] ? this._t(SEC_ACTION_NAMES[f.action]) : f.action;
      const to = type === "notification" ? (this._hass.states[f.target] ? secFriendly(this._hass, f.target) : f.target.replace(/^notify\./, "")) : [f.entity_id && secFriendly(this._hass, f.entity_id), what].filter(Boolean).join(" · ");
      const where = f.area === "0" ? "" : this._alarm.data.areas[f.area]?.name;
      const test = type === "notification" ? `<button class="b" data-act="t-test" data-arg="${secEsc(id)}">${this._e("nt_test")}</button>` : "";
      return this._formRow(id, {
        tone: a.enabled ? SEC_EVENT_TONES[f.event] || "info" : "idle",
        icon: type === "notification" ? "mdi:bell" : "mdi:flash",
        name: a.name || event,
        text: [event, to, where].filter(Boolean).join(" · "),
        on: !!a.enabled,
        body: () => this._automationForm(id, type) + this._formEnd(id, test + this._removeButton(id), "t-save"),
      });
    }

    _view_notifications() {
      const all = Object.values(this._alarm.data.automations);
      const card = (type, title, add, none) => {
        const rows = all.filter((a) => (a.type === "notification") === (type === "notification")).map((a) => this._automationRow(a, type));
        return this._card(this._e(title), rows.length ? `<div class="list">${rows.join("")}</div>` : `<p class="note top">${this._e(none)}</p>`, this._newButton(`t-new-${type}`, add));
      };
      return this._columns(card("notification", "av_notifications", "nt_new", "nt_empty"), card("action", "ac_title", "ac_new", "ac_empty"));
    }

    // ----- what is pressed -----

    /** A dialog for something new, `draft` being what its form starts with. */
    _newDialog(id, title, draft, body) {
      this._drafts[id] = draft;
      this._dlg = { kind: "form", title: this._t(title), id, body };
    }

    _formDialog(d) {
      const ready = !this._saving && !!this._writesOf(d.id);
      return `<h2>${secEsc(d.title)}</h2>${d.body()}<div class="end"><button class="b" data-act="cancel">${this._e("cancel")}</button><button class="b on" data-act="confirm"${ready ? "" : " disabled"}>${this._e("al_save")}</button></div>`;
    }

    /** What saving a form writes; null while something is missing. */
    _writesOf(id) {
      const { data } = this._alarm;
      const draft = this._drafts[id] || {};
      const key = id.slice(2);
      const name = String(this._val(id, "name") ?? "").trim();
      if (id.startsWith("m:")) {
        const [area, mode] = key.split("/");
        return [["area", secModesSave(data.areas[area], mode, draft)]];
      }
      if (id.startsWith("a:")) return name ? [["area", { ...(key === "new" ? {} : { area_id: key }), name }]] : null;
      if (id === "x:master") return name ? [["config", { master: { enabled: true, name } }]] : null;
      if (id === "x:mqtt") return [["config", secMqttSave(data.config.mqtt, draft)]];
      if (id.startsWith("u:")) {
        const user = secUserSave(data.users[key], draft);
        return user && [["users", user]];
      }
      const stored = data.automations[key];
      const type = stored ? (stored.type === "notification" ? "notification" : "action") : key.split(":")[1];
      const f = { ...this._stored(id), ...draft };
      const to = type === "notification" ? secFriendly(this._hass, f.target || "").replace(/^notify\./, "") : secFriendly(this._hass, f.entity_id || "");
      const automation = secAutomationSave(this._hass, type, f, stored, `${this._t(`nt_e_${f.event}`)} · ${to}`);
      return automation && [["automations", automation]];
    }

    async _saveForm(id) {
      const writes = this._writesOf(id);
      if (!writes) return;
      if ((await this._write(id, writes)) && this._dlg?.id === id) this._dlg = null;
      this._render();
    }

    _onAlarm(act, arg) {
      const { data } = this._alarm;
      const now = (writes) => this._write("", writes, { keep: true });
      if (act === "t-view") {
        this._dropCodes();
        this._aView = arg;
      } else if (act === "t-area") this._aArea = arg;
      else if (act === "t-open") {
        this._dropCodes(arg);
        this._sOpen.delete(arg) || this._sOpen.add(arg);
      } else if (act === "t-save") this._saveForm(arg);
      else if (act === "t-on") {
        const enabled = !this._stored(arg).enabled;
        const key = arg.slice(2);
        if (arg.startsWith("m:")) {
          const [area, mode] = key.split("/");
          now([["area", secModesSave(data.areas[area], mode, { enabled })]]);
        } else now([arg.startsWith("u:") ? ["users", { user_id: key, enabled }] : ["automations", { automation_id: key, enabled }]]);
      } else if (act === "t-config") now([["config", { [arg]: !data.config[arg] }]]);
      else if (act === "t-format") now([["config", { code_format: arg }]]);
      else if (act === "t-mqtt") now([["config", secMqttSave(data.config.mqtt, { enabled: !data.config.mqtt?.enabled })]]);
      else if (act === "t-master") this._master();
      else if (act === "t-remove") this._removal(arg);
      else if (act === "t-test") this._tryNotification(arg);
      else if (act === "t-new-area") this._newDialog("a:new", "ar_add", { name: "" }, () => this._input("a:new", "name", this._t("al_name")));
      else if (act === "t-new-user") this._newDialog("u:new", "us_new", { can_arm: true, can_disarm: true }, () => this._userForm("u:new"));
      else if (act.startsWith("t-new-")) {
        const type = act.slice(6);
        const id = `n:new:${type}`;
        const draft = { event: "triggered", area: "0", modes: [], target: type === "notification" ? this._targets(id)[0][0] : "" };
        this._newDialog(id, type === "notification" ? "nt_new" : "ac_new", draft, () => this._automationForm(id, type));
      }
      this._render();
    }

    /** Turned off, the master alarm takes with it what was set for every area: said before. */
    _master() {
      const { areas, config, automations } = this._alarm.data;
      const { enabled, name } = config.master || {};
      const run = () => this._write("", [["config", { master: { enabled: !enabled, name: name || "master" } }]], { keep: true });
      // Alarmo deletes those without an area, and with several areas nothing starts those of "all areas" (0) any more
      const lost = (t) => (Object.keys(areas).length > 1 ? !t.area : (t.area ?? null) === null);
      const every = Object.values(automations).some((a) => (a.triggers || []).some(lost));
      if (enabled && every) this._dlg = { kind: "confirm", title: this._t("be_off_ask"), notes: [this._t("be_off_note")], run };
      else run();
    }

    _removal(id) {
      const { sensors, areas, users, automations, config } = this._alarm.data;
      const key = id.slice(2);
      const [path, field, item] = { a: ["area", "area_id", areas[key]], u: ["users", "user_id", users[key]], n: ["automations", "automation_id", automations[key]] }[id[0]];
      const notes = id[0] === "a" ? [this._t("ar_gone", { n: Object.values(sensors).filter((s) => s.area === key).length })] : [];
      if (id[0] === "a" && config.master?.enabled && Object.keys(areas).length === 2) notes.push(this._t("ar_master"));
      this._dlg = { kind: "confirm", title: this._t("al_delete_ask", { name: item.name || key }), notes, run: () => this._write(id, [[path, { [field]: key, remove: true }]]) };
    }

    /** The message as it is in the form, sent now; Alarmo alone fills in its {{words}}. */
    async _tryNotification(id) {
      const target = this._val(id, "target") || "";
      if (!target) return;
      const title = this._val(id, "title") || "";
      const message = String(this._val(id, "message") || "").replace(/\{\{[^}]*\}\}/g, "…") || this._t("f_alarm");
      const entity = secNotifyEntity(this._hass, target, this._alarm.data.automations[id.slice(2)]);
      const [domain, service] = entity ? ["notify", "send_message"] : target.split(".");
      if (await this._call(domain, service, { ...(entity ? { entity_id: entity } : {}), message, ...(title ? { title } : {}) })) this._say(this._t("nt_sent"));
    }
  };
