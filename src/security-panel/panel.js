// The <security-panel> element: the banner, the tabs and the tab shown, each drawn as an HTML string and patched in
// place (hcMorph), so that a new state never restarts a camera, an animation or a form. Clicks are handled once on the
// shadow root through data-act attributes.
import { ccWatchCars } from "./catalogue.js";
import { SECURITY_ALERT_KINDS, secDead, secModel, secModes, secPlan } from "./model.js";
import { SECURITY_TABS, secAgo, secClock, secDuration, secEsc, secLang, secLoadStrings, secT } from "./core.js";
import { secActivity, secActivitySources, secFetchActivity, secHomeOrAway, secKindIcon } from "./activity.js";
import { hcMorph } from "./camera/helpers.js";
import { hcHidden, hcStorage } from "./camera/entity-discovery.js";
import { HC_FRIGATE_DEFAULTS, HC_PLAYERS, hcCamera, hcFrigateConf } from "./camera/frigate.js";
import { hcPairLenses } from "./camera/dual-lens.js";
import { HC_EVENTS_MS, hcFetchEvents, hcStartOfDay } from "./camera/events.js";
import { hcRecAuto, hcRecConf, hcRecSources } from "./camera/recordings-source.js";
import { SecActivityTab } from "./activity-tab.js";
import { SecAlarmTab } from "./alarm-tab.js";
import { SecOverviewTab } from "./overview-tab.js";
import { secFetchBefore } from "./moments.js";
import { SecSensorsTab } from "./sensors.js";
import { secSceneSvg } from "./scene.js";
import { SECURITY_PANEL_STYLE } from "./styles.js";
import { securityPanelFold } from "./fold.js";
import { SECURITY_PHONE_CSS, secPhoneWatch } from "./phone.js";

const SEC_TAB_ICONS = {
  overview: "mdi:view-dashboard-outline",
  sensors: "mdi:motion-sensor",
  cameras: "mdi:cctv",
  alarm: "mdi:shield-home",
  activity: "mdi:history",
  settings: "mdi:cog",
};
// The tabs of the former versions, still in a link or a dashboard
const SEC_OLD_TABS = { openings: "sensors", detectors: "sensors" };
/** A camera of the inventory, as a camera of a wall. */
const secCameraEntry = (c) => ({ camera: c.camera, name: c.name, privacy: c.privacy, ptz: c.ptz, motion: c.motion, controls_from: c.controls_from });
/** …and both its lenses, for a dual lens camera: a wall puts them on one tile. */
const secCameraEntries = (c) => [c, c.second].filter(Boolean).map(secCameraEntry);
/** A phone: three pictures side by side would be too small. */
const secNarrow = () => typeof matchMedia === "function" && matchMedia("(max-width: 600px)").matches;
/** The clock of the user's profile: 12 or 24 hours, else as the language writes it. */
const secHour12 = (hass) => ({ 12: true, 24: false })[hass?.locale?.time_format];
const SEC_TONES = { ok: "ok", empty: "idle", open: "warn", silent: "warn", alert: "bad", alarm: "bad" };
const SEC_DETECTOR_KINDS = ["smoke", "co", "gas", "leak", "tamper", "motion"];
// The logbook is read again this long after a change (it writes with a delay), and at most this often
const SEC_ACTIVITY_WAIT_MS = 4000;
const SEC_ACTIVITY_EVERY_MS = 20000;
const SEC_TICK_MS = 30000;

const secIcon = (icon) => `<ha-icon icon="${secEsc(icon)}"></ha-icon>`;

export class SecurityPanel extends SecOverviewTab(SecActivityTab(SecAlarmTab(SecSensorsTab(HTMLElement)))) {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    // A car of the catalogue came, or could not: the same function every time, drawn again once
    this._carDrawn = () => this._render();
    ccWatchCars(this.shadowRoot, this._carDrawn);
    this.shadowRoot.addEventListener("car-changed", (ev) => this._setCar(ev.target.dataset.keep.slice(4), ev.detail.value));
    this._tab = "overview";
    this._inv = null;
    this._err = null;
    this._dlg = null;
    this._activity = null;
    this._hours = 24;
    this._filter = "all";
    this.shadowRoot.addEventListener("click", (ev) => this._onClick(ev));
    this.shadowRoot.addEventListener("pointerdown", (ev) => this._roomDrag(ev));
    this.shadowRoot.addEventListener("change", (ev) => this._onChange(ev));
    this.shadowRoot.addEventListener("input", (ev) => {
      const el = ev.composedPath()[0];
      if (el?.dataset?.search === "rooms") this._searchRoom(el.value);
      else this._onSensorField(el, "input");
    });
    this.shadowRoot.addEventListener("keydown", (ev) => this._onKey(ev));
  }

  set panel(p) {
    this._panel = p;
  }

  set narrow(n) {
    this._narrow = n;
    this._render();
  }

  set route(r) {
    const path = (r?.path || "").split("/").filter(Boolean)[0];
    const tab = SEC_OLD_TABS[path] || path;
    if (SECURITY_TABS.includes(tab)) this._tab = tab;
    this._render();
  }

  set hass(h) {
    const first = !this._hass;
    const before = this._hass?.states;
    this._hass = h;
    const lang = secLang(h);
    if (lang !== this._lang) {
      this._lang = lang;
      secLoadStrings(lang).then((s) => {
        if (lang !== this._lang) return;
        this._strings = s;
        this._render();
      });
    }
    if (first) {
      this._load();
      this._alarm.load(h);
      if (this.isConnected) this._subscribe();
    }
    this.classList.toggle("night", !!h?.themes?.darkMode);
    if (this._watched?.some((id) => before?.[id]?.state !== h.states[id]?.state)) this._activitySoon();
    // Home Assistant sends every state of the home: the page is drawn again only for its own entities. The camera
    // walls follow more of them (motion, sound, lamps) and skip what does not concern them.
    if (first || !this._ids || [...this._ids, ...(this._houseLights || []), ...Object.keys(this._alarm.data?.sensors || {}), ...(this._alarm.data?.entities || []).map((e) => e.entity_id)].some((id) => before[id] !== h.states[id]) || h.themes !== this._themes) this._render();
    else this._feedWalls();
    this._themes = h.themes;
  }

  get hass() {
    return this._hass;
  }

  connectedCallback() {
    // The house goes by the height of the window
    this._onHeight ??= () => this._fitHouse();
    globalThis.addEventListener?.("resize", this._onHeight);
    this._timer ??= setInterval(() => document.visibilityState !== "hidden" && this._render(), SEC_TICK_MS);
    this._subscribe();
    // Back on the page: what changed in the alarm meanwhile was not heard
    if (this._alarm.data) this._alarm.load(this._hass);
    this._render();
  }

  /** The options changed (from their page, another window or another user): what is watched is read again. */
  _subscribe() {
    if (this._hass) this._alarm.subscribe(this._hass);
    if (this._sub || !this._hass?.connection?.subscribeMessage) return;
    this._sub = this._hass.connection.subscribeMessage(
      () => {
        this._load();
        // The sidebar badge counts with the same options
        window.dispatchEvent(new CustomEvent("security-panel-settings"));
      },
      { type: "security_panel/subscribe" },
    );
    this._sub.catch(() => {
      this._sub = null;
    });
  }

  disconnectedCallback() {
    globalThis.removeEventListener?.("resize", this._onHeight);
    this._dragging = false;
    clearInterval(this._timer);
    clearTimeout(this._actTimer);
    this._timer = this._actTimer = null;
    this._sub?.then((off) => off()).catch(() => {});
    this._sub = null;
    this._alarm.unsubscribe();
    this._fold?.detach();
    this._fold = null;
    // A code typed or a plan under way does not outlive the page
    this._dlg = null;
    this._dropCodes();
  }

  _t(key, vars) {
    return secT(this._strings, key, vars);
  }

  /** A translated string, escaped. */
  _e(key, vars) {
    return secEsc(this._t(key, vars));
  }

  async _load() {
    this._err = null;
    try {
      this._inv = await this._hass.callWS({ type: "security_panel/inventory" });
      this._sources = secActivitySources(this._inv);
      this._watched = [...this._sources.keys()];
      const { alarms, locks, openings, detectors, cameras, people } = this._inv;
      this._ids = [...alarms, ...locks, ...openings, ...detectors, ...people].flatMap((i) => (i.battery ? [i.entity, i.battery] : [i.entity]));
      for (const c of cameras) {
        this._ids.push(c.camera, ...(c.privacy ? [c.privacy] : []), ...(c.controls_from ? [c.controls_from] : []), ...(c.battery ? [c.battery] : []), ...(c.sleep ? [c.sleep] : []));
      }
      this._fetchActivity();
    } catch (err) {
      this._err = err?.code === "unauthorized" ? "denied" : err?.message || String(err);
    }
    this._render();
  }

  // ----- activity -----

  _activitySoon() {
    if (this._actTimer) return;
    const wait = Math.max(SEC_ACTIVITY_WAIT_MS, SEC_ACTIVITY_EVERY_MS - (Date.now() - (this._actAt || 0)));
    this._actTimer = setTimeout(() => {
      this._actTimer = null;
      this._fetchActivity();
    }, wait);
  }

  async _fetchActivity() {
    this._actAt = Date.now();
    const hours = this._hours;
    let rows = this._activity;
    try {
      const start = this._actAt - hours * 3600000;
      const [entries, states] = await Promise.all([secFetchActivity(this._hass, this._sources, hours, this._actAt), secFetchBefore(this._hass, this._sources, start)]);
      if (hours !== this._hours) return;
      this._before = Object.fromEntries(Object.entries(states).map(([id, state]) => [id, this._placeOf(id, state)]));
      rows = secActivity(this._sources, entries.map((e) => ({ ...e, state: this._placeOf(e.entity, e.state) })));
    } catch (_err) {
      rows ||= [];
    }
    if (hours !== this._hours) return;
    this._activity = rows;
    this._render();
  }

  // ----- actions -----

  _go(tab) {
    this._tab = tab;
    history.replaceState(null, "", `/${this._panel?.url_path || "security-panel"}/${tab}`);
    this._render();
  }

  _navigate(path) {
    history.pushState(null, "", path);
    window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
  }

  _fire(type, detail) {
    this.dispatchEvent(new CustomEvent(type, { bubbles: true, composed: true, detail }));
  }

  /** An action of Home Assistant; what it refuses is said in its own notification. */
  async _call(domain, service, data) {
    try {
      await this._hass.callService(domain, service, data);
      return true;
    } catch (err) {
      this._fire("hass-notification", { message: this._t("error", { error: err?.message || String(err) }) });
      return false;
    }
  }

  /** Whether an alarm action asks for a code: the alarm has one, and wants it to arm (always, to disarm). */
  _needsCode(st, mode) {
    return !!st?.attributes?.code_format && (mode.key === "disarm" || st.attributes.code_arm_required !== false);
  }

  _mode(key) {
    const alarm = this._model().alarm;
    const mode = secModes(alarm?.st).find((m) => m.key === key);
    if (!mode || mode.state === alarm.st.state) return;
    if (this._needsCode(alarm.st, mode)) this._dlg = { kind: "code", title: this._t(`m_${key}`), number: alarm.st.attributes.code_format === "number", run: (code) => this._arm(mode, code) };
    else this._arm(mode);
    this._render();
  }

  _arm(mode, code) {
    return this._call("alarm_control_panel", mode.service, { entity_id: this._model().alarm.entity, ...(code ? { code } : {}) });
  }

  /** A button of a lock or a cover: what opens or moves is confirmed first. */
  _act(act, id) {
    const m = this._model();
    const item = [...m.locks, ...m.openings].find((i) => i.entity === id);
    if (!item) return;
    const lock = act === "lock" || act === "unlock";
    const run = (code) => this._call(lock ? "lock" : "cover", lock ? act : `${act}_cover`, { entity_id: id, ...(code ? { code } : {}) });
    if (act === "lock" && !item.code) run();
    else this._dlg = { kind: item.code ? "code" : "confirm", title: act === "lock" ? `${this._t("lock")} · ${item.name}` : this._t(`ask_${act}`, { name: item.name }), number: /^\^?\\d/.test(item.code || ""), run };
    this._render();
  }

  /** The plan accepted: everything the panel can close and lock, then the alarm once they are (see _planStep). */
  _planRun(code) {
    const { auto, arm } = this._planOf(this._dlg);
    this._dlg = { ...this._dlg, running: true, auto, arm, code };
    for (const i of auto) if (!i.moving) this._call(i.act === "lock" ? "lock" : "cover", i.act === "lock" ? "lock" : "close_cover", { entity_id: i.entity });
    this._render();
  }

  _planOf(dlg) {
    const plan = secPlan(this._model(), dlg.mode);
    if (!dlg.running) return plan;
    // What was asked to close stays in its own list, also when it jams or stops answering on the way
    const asked = new Set(dlg.auto.map((i) => i.entity));
    return { auto: dlg.auto, hand: plan.hand.filter((i) => !asked.has(i.entity)), arm: dlg.arm };
  }

  /** The alarm is armed when what was asked to close is closed: an alarm armed too early would refuse, or ring. */
  _planStep(model) {
    const d = this._dlg;
    if (d?.kind !== "plan" || !d.running) return;
    // Known closed, not just no longer open: one that stops answering on the way holds the alarm back
    if (!d.auto.every((i) => this._isClosed(model, i.entity))) return;
    this._dlg = null;
    if (d.arm) this._arm(d.arm, d.code);
  }

  _isClosed(model, id) {
    return [...model.locks, ...model.openings].find((i) => i.entity === id)?.open === false;
  }

  /** Shown at once: on a slow connection, a second choice made before the answer adds to the first one. */
  async _setting(key, value) {
    const before = this._inv.settings;
    const mine = { ...before, [key]: value };
    this._inv = { ...this._inv, settings: mine };
    this._render();
    try {
      const res = await this._hass.callWS({ type: "security_panel/update_settings", [key]: value });
      // Changed again meanwhile: that answer is the one to wait for
      if (this._inv.settings === mine) this._inv = { ...this._inv, settings: res.settings };
      window.dispatchEvent(new CustomEvent("security-panel-settings"));
    } catch (err) {
      if (this._inv.settings === mine) this._inv = { ...this._inv, settings: before };
      this._fire("hass-notification", { message: this._t("error", { error: err?.message || String(err) }) });
    }
    this._render();
  }

  _onClick(ev) {
    const path = ev.composedPath();
    // The players have buttons of their own, which this panel hears too
    if (path.some((n) => /^SP-/.test(n?.nodeName))) return;
    const el = path.find((n) => n?.dataset?.act);
    if (!el) return;
    const { act, arg } = el.dataset;
    if (act.startsWith("s-")) this._onSensors(act, arg, el.dataset);
    else if (act.startsWith("t-")) this._onAlarm(act, arg);
    else if (act.startsWith("a-")) this._onActivity(act, arg);
    else if (act.startsWith("il-")) this._onIllustration(act, arg);
    else if (act === "o-room") this._onOverview(arg);
    else if (act === "tab") {
      // From another tab, all of them: a filter left there would hide some
      if (this._tab !== arg) {
        this._sFilter = "all";
        this._dropCodes();
      }
      this._go(arg);
    } else if (act === "sensors") {
      this._sFilter = arg;
      this._go("sensors");
    } else if (act === "menu") this._fire("hass-toggle-menu");
    else if (act === "retry") this._load();
    else if (act === "more") this._fire("hass-more-info", { entityId: arg });
    else if (act === "mode") {
      // A phone shows the active mode alone: a first tap opens the others
      if (this._narrowModes() && !this._modesOpen) this._modesOpen = true;
      else {
        this._modesOpen = false;
        this._mode(arg);
      }
      this._render();
    } else if (["lock", "unlock", "open", "close"].includes(act)) this._act(act, arg);
    else if (act === "plan") {
      this._dlg = { kind: "plan", mode: arg };
      this._render();
    } else if (act === "cancel" || (act === "veil" && ev.composedPath()[0] === el)) {
      if (this._dlg?.kind === "form") delete this._drafts[this._dlg.id];
      this._dlg = null;
      this._render();
    } else if (act === "confirm") this._confirm();
    else if (act === "filter" || act === "hours") {
      if (act === "filter") this._filter = arg;
      else if (this._hours !== Number(arg)) {
        this._hours = Number(arg);
        this._activity = null;
        this._fetchActivity();
      }
      this._render();
    } else if (act === "quality") {
      const wall = this.shadowRoot.querySelector("sp-camera-wall");
      if (wall) wall.quality = arg;
      this._render();
    } else if (act === "view") {
      this._view = arg;
      this._render();
    } else if (act === "house") this._setting("house", arg);
    else if (act === "phone") this._setting("phone_header", arg);
    else if (act === "wall") this.shadowRoot.querySelector("sp-camera-wall")?.toggleWall();
    else if (act === "shown") this._setting("overview_all", arg === "1");
    else if (act === "overlay") this._setting("overlay_timeout", Number(arg));
    else if (act === "frigate-player") this._setting("frigate_player", arg);
    else if (act === "options") this._navigate("/config/integrations/integration/security_panel");
    else if (act === "integrations") this._navigate("/config/integrations/dashboard");
  }

  _confirm() {
    const d = this._dlg;
    if (!d) return;
    const code = this.shadowRoot.querySelector(".ask input.code")?.value || "";
    if (d.kind === "plan") {
      const { arm } = this._planOf(d);
      if (arm && !code && this._needsCode(this._model().alarm.st, arm)) return;
      this._planRun(code);
      return;
    }
    if (d.kind === "group") this._saveGroup("g:new");
    if (d.kind === "form") this._saveForm(d.id);
    if (d.kind === "room") this._saveRoom(d);
    if (["group", "others", "form"].includes(d.kind) || (d.kind === "code" && !code)) return;
    this._dlg = null;
    d.run?.(code);
    this._render();
  }

  _narrowModes() {
    return secNarrow() && !this.hasAttribute("pf-folded");
  }

  _onChange(ev) {
    const el = ev.composedPath()[0];
    if (el?.dataset?.group) this._onSensorField(el, "change");
    else if (el?.dataset?.set) this._setting(el.dataset.set, el.checked);
    else if (el?.dataset?.place) this._placeCamera(Number(el.dataset.place), el.value);
    else if (el?.dataset?.frigateSd) this._setting("frigate_sd_stream", el.value.trim());
    else if (el?.dataset?.recordings) this._setting("recordings", { ...this._inv.settings?.recordings, [el.dataset.recordings]: el.value.trim() });
  }

  _onKey(ev) {
    if (!this._dlg) {
      const picked = ev.key === "Escape" && this._tab === "sensors" && [...this._sOpen].find((id) => !id.includes(":"));
      if (picked) this._onSensors("s-open", picked, {});
      return;
    }
    if (ev.key === "Tab") {
      // The keyboard stays in the dialog, from its last control back to its first
      const all = [...this.shadowRoot.querySelectorAll(".ask input, .ask button:not(:disabled)")];
      const at = all.indexOf(this.shadowRoot.activeElement);
      const to = ev.shiftKey ? (at <= 0 ? all.at(-1) : null) : at < 0 || at === all.length - 1 ? all[0] : null;
      if (!to) return;
      ev.preventDefault();
      to.focus();
    } else if (ev.key === "Escape") {
      this._dlg = null;
      this._render();
    } else if (ev.key === "Enter" && ev.composedPath()[0]?.localName === "input" && this._dlg.kind !== "room" && !this._dlg.running) this._confirm();
  }

  // ----- rendering -----

  _model() {
    const model = secModel(this._inv, this._hass?.states);
    return { ...model, everyLens: model.cameras, cameras: this._pairLenses(model.cameras) };
  }

  /** The two lenses of a camera count as one, the second kept beside the first (`second`). */
  _pairLenses(cameras) {
    const own = new Map(cameras.map((c) => [c.camera, c]));
    const pairs = hcPairLenses(this._hass, cameras.map((c, i) => hcCamera(this._hass, secCameraEntry(c), i)));
    return pairs.map((cam) => {
      const [first, second] = (cam.lenses || [cam]).map((lens) => own.get(lens.asked));
      return second
        ? {
            ...first,
            name: cam.name,
            online: first.online || second.online,
            private: first.private || second.private,
            asleep: (first.asleep || second.asleep) && !(first.online || second.online),
            second,
          }
        : first;
    });
  }

  _render() {
    // A room being dragged (settings): drawn once it is put down
    if (!this._hass || !this._strings || this._dragging) return;
    this._phone?.();
    const root = this.shadowRoot;
    const model = this._model();
    this._planStep(model);
    if (!root.querySelector(".body")) {
      this._banner = null;
      root.innerHTML = `<style>${SECURITY_PANEL_STYLE}${SECURITY_PHONE_CSS}</style><div class="banner"></div><nav class="tabs" role="tablist"></nav><div class="body"></div><div class="dlg"></div>`;
    }
    const box = root.querySelector(".body");
    if (!box) return;
    const hadDialog = !!root.querySelector(".ask");
    if (this._dlg && !hadDialog) this._focusBack = root.activeElement;
    // The picture is long: read again only when something in the bar changes
    const banner = this._bannerHtml(model);
    if (banner !== this._banner) hcMorph(root.querySelector(".banner"), banner);
    this._banner = banner;
    // Many modes reach the doorbell and the keypad of the scene: left out on a page of usual width
    root.querySelector(".banner").classList.toggle("many", secModes(model.alarm?.st).length > 4);
    hcMorph(root.querySelector(".tabs"), this._tabsHtml(model));
    hcMorph(box, this._bodyHtml(model));
    hcMorph(root.querySelector(".dlg"), this._dialogHtml());
    // A box follows its setting, also when saving it failed
    for (const el of root.querySelectorAll("input[data-set]")) el.checked = !!this._inv.settings?.[el.dataset.set];
    const chosen = this._chosenCameras(model);
    for (const el of root.querySelectorAll("select[data-place]")) if (el.value !== chosen[el.dataset.place]) el.value = chosen[el.dataset.place];
    for (const el of root.querySelectorAll("input[data-recordings]")) if (el !== root.activeElement) el.value = this._inv.settings?.recordings?.[el.dataset.recordings] || "";
    this._syncFields(root);
    if (this._dlg && !hadDialog) (root.querySelector(".ask input:not([type=search])") || root.querySelector(".ask .x-close") || root.querySelector(".ask .end .b"))?.focus();
    // Closed: the keyboard goes back to the button that opened it
    if (!this._dlg && hadDialog) {
      if (this._focusBack?.isConnected) this._focusBack.focus({ preventScroll: true });
      this._focusBack = null;
    }
    this._feedWalls();
    this._feedArts();
    this._feedCars();
    this._feedView();
    if (!this._fold && this.isConnected) this._attachFold();
    this._fitHouse();
  }

  /** The camera walls of the page: their cameras when they change, and every new state. */
  _feedWalls() {
    for (const wall of this.shadowRoot.querySelectorAll("sp-camera-wall")) {
      const config = this._walls?.[wall.dataset.keep];
      if (!config || !wall.setConfig) continue;
      const sig = JSON.stringify(config);
      wall.strings = this._strings;
      wall.hass = this._hass;
      if (sig === wall._panelSig) continue;
      wall._panelSig = sig;
      wall.setConfig(config);
    }
    // The wall knows the quality once fed (this browser's choice, or the cameras' own selects): the switch follows it
    const quality = this.shadowRoot.querySelector('sp-camera-wall[data-keep="all"]')?.quality;
    if (!quality || quality === this._quality) return;
    this._quality = quality;
    this._render();
  }

  _attachFold() {
    this._fold = securityPanelFold(this, {
      top: ".banner",
      tabs: ".tabs",
      tab: ".tab",
      key: (b) => b.dataset.arg,
      icons: SEC_TAB_ICONS,
      name: ".banner .ttl .tn",
      sub: ".banner .sub",
      icon: ".banner .ico",
      status: ".banner .ttl .pill",
      acts: ".banner .hbtn",
      actsMenu: true,
      badgeColors: true,
      accent: "var(--sp-accent)",
      menu: () => ({ hass: this._hass, narrow: this._narrow, show: true }),
    });
  }

  _tone(model) {
    return SEC_TONES[model.status];
  }

  _bannerHtml(model) {
    const { alarm, status } = model;
    const tone = this._tone(model);
    const watched = model.openings.length + model.locks.length;
    const pill = status === "empty" ? "" : `<span class="pill ${tone}">${this._e(status === "ok" && !watched ? "all_clear" : `st_${status}`)}</span>`;
    const state = alarm ? (secDead(alarm.st) ? this._t("unavailable") : this._t(`a_${alarm.st.state}`)) : this._t("no_alarm");
    const what = model.open.length ? this._t("sub_open", { n: model.open.length }) : model.silent.length ? this._t("n_silent", { n: model.silent.length }) : model.fine.length ? this._t("n_unlocked", { n: model.fine.length }) : watched ? this._t("sub_ok") : "";
    const modes = alarm && !secDead(alarm.st) ? secModes(alarm.st) : [];
    const current = modes.find((m) => m.state === alarm.st.state) || (["arming", "pending", "triggered"].includes(alarm?.st?.state) ? modes[0] : null);
    const button = (m) => {
      const on = m === current;
      const busy = on && m.state !== alarm.st.state;
      return `<button class="hbtn${on ? ` on ${busy ? (alarm.st.state === "triggered" ? "bad" : "warn") : "ok"}` : ""}${busy ? " busy" : ""}" data-act="mode" data-arg="${m.key}" title="${this._e(`m_${m.key}`)}" aria-label="${this._e(`m_${m.key}`)}" aria-pressed="${on}">${secIcon(m.icon)}</button>`;
    };
    const any = (list) => (list.length ? (list.some((o) => o.open !== false && !o.fine) ? "warn" : "ok") : null);
    const kinds = (...k) => model.openings.filter((o) => k.includes(o.kind));
    const detectors = (...k) => model.detectors.filter((d) => k.includes(d.kind));
    const alertOf = (...k) => (detectors(...k).length ? (detectors(...k).some((d) => d.on) ? "bad" : "ok") : null);
    const smoke = alertOf("smoke", "co", "gas");
    const leak = alertOf("leak");
    const motion = detectors("motion");
    const armed = String(alarm?.st?.state).startsWith("armed_");
    const scene = secSceneSvg({
      night: !!this._hass?.themes?.darkMode,
      tab: this._current(model),
      tone,
      locked: (status === "ok" && !model.fine.length) || armed,
      nodes: {
        door: any([...kinds("door", "gate"), ...model.locks]),
        window: any(kinds("window", "shutter", "opening")),
        garage: any(kinds("garage")),
        motion: motion.length ? (motion.some((d) => d.on) ? "info" : "ok") : null,
        smoke,
        leak,
      },
      alert: smoke === "bad" ? "smoke" : leak === "bad" ? "leak" : null,
      triggered: status === "alarm",
      screen: tone === "bad" ? "!" : model.open.length ? String(model.open.length) : armed ? "" : "OK",
      cameras: model.cameras.map((c) => c.online),
      doorbell: !!this._inv?.doorbells?.length,
    });
    return (
      scene +
      `<div class="head">${this._narrow ? `<button class="menu" data-act="menu" aria-label="Menu">${secIcon("mdi:menu")}</button>` : ""}` +
      `<div class="ico ${tone}">${secIcon("mdi:shield-home")}</div>` +
      `<div class="htext"><div class="ttl"><span class="tn">${this._e("title")}</span>${pill}</div><div class="sub">${secEsc([state, what].filter(Boolean).join(" · "))}</div></div>` +
      `<div class="modes${this._modesOpen ? " open" : ""}">${modes.map(button).join("")}</div></div>`
    );
  }

  /** The tabs with something to show; the settings are for administrators. */
  _tabs(model) {
    const has = {
      overview: true,
      sensors: model.openings.length + model.locks.length + model.detectors.length || this._alarm.data,
      cameras: model.cameras.length,
      alarm: this._alarm.data,
      activity: this._watched?.length,
      settings: this._hass?.user?.is_admin,
    };
    return SECURITY_TABS.filter((t) => has[t]);
  }

  _tabsHtml(model) {
    // A detector in alert comes before what is only open
    const counts = { sensors: model.alerts.length ? [model.alerts.length, "bad"] : [model.open.length, "warn"] };
    const shown = this._current(model);
    return this._tabs(model)
      .map((t) => {
        const [n, tone] = counts[t] || [];
        return `<button class="tab${t === shown ? " on" : ""}" role="tab" aria-selected="${t === shown}" data-act="tab" data-arg="${t}">${this._e(`tab_${t}`)}${n ? `<span class="badge ${tone}">${n}</span>` : ""}</button>`;
      })
      .join("");
  }

  _current(model) {
    return this._tabs(model).includes(this._tab) ? this._tab : "overview";
  }

  _bodyHtml(model) {
    if (this._err) {
      const denied = this._err === "denied";
      return `<div class="c empty">${denied ? this._e("denied") : this._e("error", { error: this._err })}${denied ? "" : `<br><button class="b" data-act="retry">${this._e("retry")}</button>`}</div>`;
    }
    if (!this._inv) return `<div class="c empty">${this._e("loading")}</div>`;
    const tab = this._current(model);
    if (model.status === "empty" && tab === "overview") return `<div class="c empty">${this._e("nothing")}${this._hass.user?.is_admin ? `<br><button class="b" data-act="integrations">${this._e("open_integrations")}</button>` : ""}</div>`;
    return this[`_tab_${tab}`](model);
  }

  /** The answer, and what to do before leaving or going to bed. */
  _hero(model) {
    const { status, open, silent, fine } = model;
    const tone = this._tone(model);
    const watched = model.openings.length + model.locks.length;
    const [title, sub, icon] = {
      ok: watched ? [this._t("hero_ok"), fine.length ? `${this._t("n_unlocked", { n: fine.length })} · ${this._t("someone_home")}` : this._t("hero_ok_sub"), "mdi:shield-check"] : [this._t("all_clear"), this._t("hero_none_sub"), "mdi:shield-check"],
      silent: [this._t("n_silent", { n: silent.length }), this._t("hero_silent_sub"), "mdi:lan-disconnect"],
      open: [this._t("hero_open", { n: open.length }), this._t("hero_open_sub"), "mdi:door-open"],
      alert: [this._t("hero_alert"), this._t("hero_alert_sub"), "mdi:alert"],
      alarm: [this._t("a_triggered"), this._t("hero_alarm_sub"), "mdi:shield-alert"],
    }[status];
    const plan = watched || model.alarm ? `<div class="acts"><button class="b on" data-act="plan" data-arg="away">${secIcon("mdi:exit-run")}${this._e("leaving")}</button><button class="b" data-act="plan" data-arg="night">${secIcon("mdi:weather-night")}${this._e("bed")}</button></div>` : "";
    return `<div class="c hero"><div class="big ${tone}">${secIcon(icon)}</div><div><b>${secEsc(title)}</b><span>${secEsc(sub)}</span></div>${plan}</div>`;
  }

  /** A tile per family: the locks, each kind of opening, the cameras. */
  _families(model) {
    const families = [
      ["locks", "mdi:lock", model.locks, "locked"],
      ...["door", "window", "garage", "gate", "shutter", "opening"].map((k) => [k, secKindIcon(k), model.openings.filter((o) => o.kind === k), "closed"]),
    ]
      .filter(([, , list]) => list.length)
      .map(([k, ic, list, word]) => {
        const n = list.filter((i) => i.open).length;
        const off = list.filter((i) => i.open === null).length;
        const text = n ? this._t(k === "locks" ? "n_unlocked" : "n_open", { n }) : off ? this._t("n_silent", { n: off }) : this._t(`all_${word}`);
        const warn = off || list.some((i) => i.open && !i.fine);
        return this._tile({ tone: warn ? "warn" : "ok", icon: n && k !== "locks" ? secKindIcon(k, true) : ic, name: `${this._t(`k_${k}`)} · ${list.length}`, text, end: n || off ? "" : secIcon("mdi:check"), act: "sensors", arg: k === "locks" ? "locks" : "openings" });
      });
    if (model.cameras.length) {
      const off = model.cameras.filter((c) => !c.online && !c.private && !c.asleep).length;
      // Made private or asleep (Reolink), cameras are unavailable on purpose: no fault, but not online either
      const dark = model.cameras.filter((c) => !c.online && (c.private || c.asleep)).length;
      families.push(this._tile({ tone: off ? "warn" : "ok", icon: "mdi:cctv", name: `${this._t("cameras")} · ${model.cameras.length}`, text: off ? this._t("n_offline", { n: off }) : dark ? this._t("n_online", { n: model.cameras.length - dark }) : this._t("all_online"), end: off ? "" : secIcon("mdi:check"), act: "tab", arg: "cameras" }));
    }
    return families;
  }

  /** A tile: icon, name, state; a button when `act` is given, else a plain box whose `end` can hold a button. */
  _tile({ tone, icon, img, name, text, note, end = "", act, arg }) {
    const tag = act ? "button" : "div";
    return (
      `<${tag} class="t ${tone}"${act ? ` data-act="${act}" data-arg="${secEsc(arg)}"` : ""}>` +
      `<span class="i">${img ? `<img src="${secEsc(img)}" alt="">` : secIcon(icon)}</span>` +
      `<span class="x"><b>${secEsc(name)}</b><span>${secEsc(text)}${note ? ` <i>· ${secEsc(note)}</i>` : ""}</span></span>${end}</${tag}>`
    );
  }

  /** The low battery of an entity's device, as a note. */
  _battery(item) {
    const n = Number.parseFloat(this._hass?.states?.[item.battery]?.state);
    return n < 20 ? this._t("battery", { n: Math.round(n) }) : "";
  }

  /** An opening or a lock in words: { tone, icon, text, note, end }, `end` its button. */
  _openParts(i) {
    const now = Date.now();
    const lock = i.kind === "lock";
    const tone = i.open === null ? "idle" : i.word === "jammed" ? "bad" : i.open && !i.fine ? "warn" : "ok";
    const resting = i.word === "open" || i.word === "unlocked";
    const text = i.open && resting && i.since ? this._t(i.word === "open" ? "open_for" : "unlocked_for", { time: secDuration(this._lang, now - i.since) }) : this._t(i.word);
    const button = (act, label) => `<button class="b" data-act="${act}" data-arg="${secEsc(i.entity)}">${this._e(label)}</button>`;
    // What has no button: a check when closed, its state in a chip when its line says since when
    let end = i.open === false ? secIcon("mdi:check") : text === this._t(i.word) ? "" : `<span class="chip">${this._e(i.word)}</span>`;
    if (lock && i.open !== null && !["locking", "unlocking", "opening"].includes(i.word)) end = i.open ? button("lock", "lock") : button("unlock", "unlock");
    else if (i.canClose) end = button("close", "close");
    else if (i.canOpen) end = button("open", "open_it");
    const note = [i.area && !i.name.toLowerCase().includes(i.area.toLowerCase()) ? i.area : "", this._battery(i)].filter(Boolean).join(" · ");
    return { tone, icon: secKindIcon(i.kind, !!i.open), text, note, end };
  }

  _openRow(i) {
    return this._tile({ name: i.name, ...this._openParts(i) });
  }

  /** The camera chosen for each place of the overview, the large view first; "" for a place left to the panel. */
  _chosenCameras(model) {
    const chosen = this._inv?.settings?.overview_cameras || [];
    return [0, 1, 2].map((n) => (model.cameras.some((c) => c.camera === chosen[n]) ? chosen[n] : ""));
  }

  /** A camera chosen for a place; when it already had another one, the two places are swapped. */
  _placeCamera(place, id) {
    const chosen = this._chosenCameras(this._model());
    const before = id ? chosen.indexOf(id) : -1;
    if (before >= 0) chosen[before] = chosen[place];
    chosen[place] = id;
    return this._setting("overview_cameras", chosen);
  }

  /** The `frigate` options of the camera walls, from the settings. */
  _frigateOptions() {
    const { frigate_player: player, frigate_sd_stream: sd_stream } = this._inv.settings || {};
    return { ...(player ? { player } : {}), ...(sd_stream ? { sd_stream } : {}) };
  }

  _overviewCameras(model) {
    if (!model.cameras.length) return "";
    const entry = secCameraEntry;
    // The ones that film, online first; the others are in their tab
    const shown = model.cameras.filter((c) => !hcHidden(this._hass, hcCamera(this._hass, entry(c), 0)));
    // Those chosen in Settings at their place, even offline; the other places go to the first ones left
    const chosen = this._chosenCameras(model);
    const others = [...shown.filter((c) => c.online), ...shown.filter((c) => !c.online)].filter((c) => !chosen.includes(c.camera));
    const list = chosen.map((id) => shown.find((c) => c.camera === id) || others.shift()).filter(Boolean);
    this._walls = {};
    let walls = "";
    // All of them: the others under the large view, in their light stream when they have one
    const all = this._inv.settings?.overview_all && shown.length > 3;
    if (all) list.push(...others);
    const wall = (key, cameras, columns, quality) => {
      this._walls[key] = { cameras: cameras.flatMap(secCameraEntries), columns, ...(quality ? { quality } : {}), overlay_timeout: this._inv.settings?.overlay_timeout || 0, frigate: this._frigateOptions() };
      walls += `<sp-camera-wall data-keep="${key}"></sp-camera-wall>`;
    };
    if (list.length === 2) wall("pair", list, 2);
    else if (list.length) {
      wall("main", list.slice(0, 1), 1);
      if (list.length > 1) wall("more", list.slice(1), all && !secNarrow() ? 3 : 2, all ? "sd" : "");
    }
    const online = model.cameras.filter((c) => c.online).length;
    return `<div class="c o3"><div class="h">${this._e("cameras")}<small>${this._e("n_online", { n: online })}</small></div><div class="walls">${walls || `<div class="empty">${this._e("cams_hidden")}</div>`}</div></div>`;
  }

  _detectorKinds(model) {
    return SEC_DETECTOR_KINDS.map((kind) => [kind, model.detectors.filter((d) => d.kind === kind)]).filter(([, l]) => l.length);
  }

  /** The motion detectors in a line: where it moves, else where it moved last; null without any. */
  _motion(list) {
    if (!list.length) return null;
    const on = list.filter((d) => d.on);
    const latest = on[0] || [...list].filter((d) => d.since && d.on !== null).sort((a, b) => b.since - a.since)[0];
    const text = !latest ? this._t("unavailable") : `${latest.area || latest.name} · ${on.length ? this._t("detected") : secAgo(this._lang, latest.since, Date.now())}`;
    return { latest, text, tone: latest ? (on.length ? "info" : "ok") : "idle" };
  }

  /** A tile per kind of detector. */
  _detectorTiles(model) {
    return this._detectorKinds(model).map(([kind, list]) => {
      if (kind === "motion") return this._tile({ ...this._motion(list), icon: secKindIcon(kind, true), name: this._t("k_motion"), act: "sensors", arg: "motion" });
      const on = list.filter((d) => d.on);
      const off = list.filter((d) => d.on === null).length;
      const text = on.length ? this._t("n_alert", { n: on.length }) : off ? this._t("n_offline", { n: off }) : this._t(list.length > 1 ? "all_clear" : "clear");
      return this._tile({ tone: on.length ? "bad" : off ? "warn" : "ok", icon: secKindIcon(kind, on.length > 0), name: `${this._t(`k_${kind}`)} · ${list.length}`, text, act: "sensors", arg: kind === "tamper" ? "all" : "alerts" });
    });
  }

  /** A state as this user may see it: a person's, without the name of the place when it is hidden. */
  _placeOf(entity, state) {
    return state && entity.startsWith("person.") && this._placesHidden() ? secHomeOrAway(state) : state;
  }

  /** Where people are is for administrators only, and this user is not one: home or away, nothing more. */
  _placesHidden() {
    return !!this._inv?.settings?.people_admin_only && !this._hass?.user?.is_admin;
  }

  _people(model) {
    if (!model.people.length) return "";
    const hidden = this._placesHidden();
    const home = model.people.filter((p) => p.st.state === "home").length;
    const tiles = model.people.map((p) => {
      const s = hidden ? secHomeOrAway(p.st.state) : p.st.state;
      const text = s === "home" ? this._t("home") : s === "not_home" ? this._t("away") : secDead(p.st) ? this._t("unavailable") : s;
      return this._tile({ tone: s === "home" ? "ok" : "idle", icon: s === "home" ? "mdi:account" : "mdi:account-off", img: p.st.attributes?.entity_picture, name: p.name, text, act: hidden ? "" : "more", arg: p.entity });
    });
    return `<div class="c o4"><div class="h">${this._e("people")}<small>${this._e("n_home", { n: home, total: model.people.length })}</small></div><div class="tiles p">${tiles.join("")}</div></div>`;
  }

  _eventRow(e) {
    return `<div class="ev ${e.tone}"><time>${secEsc(secClock(this._hass, e.t))}</time>${secIcon(e.icon)}<p><b>${secEsc(e.item.name)}</b> <span>${e.key ? this._e(e.key) : secEsc(e.text)}</span></p></div>`;
  }

  /** The views of the Cameras tab: live, the events of the Frigate cameras, and the recordings, when there are some. */
  _views(model) {
    const frigate = this._frigateCameras(model).length > 0;
    return ["live", ...(frigate ? ["events"] : []), ...(this._recordings(model).length ? ["recordings"] : [])];
  }

  _frigateCameras(model) {
    return model.everyLens.map((c, i) => hcCamera(this._hass, secCameraEntry(c), i).frigate).filter(Boolean);
  }

  /** Where the recordings are: the folders of the settings, else the SD cards of Tapo Cameras or Reolink. */
  _recordings(model) {
    if (this._inv.settings?.recordings_admin_only && !this._hass.user?.is_admin) return [];
    const folders = this._inv.settings?.recordings || {};
    const cams = model.everyLens.map((c) => ({
      key: c.camera,
      name: c.name,
      recordings: hcRecConf(folders[c.camera]) || hcRecAuto(this._hass, c.camera) || hcRecAuto(this._hass, c.controls_from),
      storage: hcStorage(this._hass, {}, c.camera) || (c.controls_from ? hcStorage(this._hass, {}, c.controls_from) : null),
    }));
    return hcRecSources(this._hass, cams, () => this._render());
  }

  /** The view shown, fed as the camera walls are; and today's count of events, for its button. */
  _feedView() {
    if (!this._inv || this._err) return;
    const model = this._model();
    if (this._current(model) !== "cameras") return;
    const root = this.shadowRoot;
    const hour12 = secHour12(this._hass);
    const t = (key, vars) => this._t(key, vars);
    const timeline = root.querySelector("sp-frigate-timeline");
    const recordings = root.querySelector("sp-recordings, sp-recordings-all");
    if (timeline?.setup) {
      timeline.hass = this._hass;
      timeline.setup({ config: { cameras: model.everyLens.map(secCameraEntry), frigate: this._frigateOptions() }, lang: this._lang, hour12, t });
    } else if (recordings?.setup) {
      recordings.setup({ sources: this._recordings(model), lang: this._lang, t });
      recordings.hass = this._hass;
      if (this._openRecording && recordings.open) {
        recordings.open(this._openRecording);
        this._openRecording = null;
      }
    } else this._countEvents(model);
    if (this._heard) return;
    this._heard = true;
    root.addEventListener("sp-events-count", (ev) => this._events(ev.detail.count));
    // Every camera at the same moment, or one of them at that moment
    root.addEventListener("sp-recordings-all", () => {
      this._allRecordings = true;
      this._render();
    });
    root.addEventListener("sp-recordings-camera", (ev) => {
      this._allRecordings = false;
      this._openRecording = ev.detail;
      this._render();
    });
    root.addEventListener("sp-recordings-live", () => {
      this._view = "live";
      this._render();
    });
  }

  _events(n) {
    if (n === this._eventCount) return;
    this._eventCount = n;
    this._render();
  }

  async _countEvents(model) {
    const cams = this._frigateCameras(model);
    if (!cams.length || Date.now() - (this._eventsAt || 0) < HC_EVENTS_MS) return;
    this._eventsAt = Date.now();
    this._events((await hcFetchEvents(this._hass, cams, { after: hcStartOfDay() })).length);
  }

  _tab_cameras(model) {
    const cameras = model.cameras.flatMap(secCameraEntries);
    const views = this._views(model);
    const view = views.includes(this._view) ? this._view : "live";
    const n = this._eventCount;
    const choice = views.length > 1 ? views.map((v) => `<button class="b${v === view ? " on" : ""}" aria-pressed="${v === view}" data-act="view" data-arg="${v}">${this._e(`view_${v}`)}${v === "events" && n ? ` · ${n}` : ""}</button>`).join("") : "";
    this._walls = {};
    // Each view draws itself (_feedView): its player is never redrawn
    if (view === "events") return `<div><div class="bar">${choice}</div><sp-frigate-timeline data-keep="events"></sp-frigate-timeline></div>`;
    if (view === "recordings") {
      const all = this._allRecordings && this._recordings(model).length > 1;
      return `<div class="c"><div class="bar">${choice}</div>${all ? '<sp-recordings-all data-keep="recordings-all"></sp-recordings-all>' : '<sp-recordings data-keep="recordings"></sp-recordings>'}</div>`;
    }
    this._walls = { all: { cameras, badges: true, overlay_timeout: this._inv.settings?.overlay_timeout || 0, frigate: this._frigateOptions() } };
    // HD / SD only when a camera has a lighter stream
    const frigate = hcFrigateConf({ frigate: this._frigateOptions() });
    const light = cameras.some((c, i) => {
      const cam = hcCamera(this._hass, c, i, frigate);
      return cam.sd || cam.sdStream || cam.quality;
    });
    const quality = this._quality || "hd";
    const opt = (q) => `<button class="b${q === quality ? " on" : ""}" role="radio" aria-checked="${q === quality}" data-act="quality" data-arg="${q}">${this._e(q)}</button>`;
    const hdSd = light ? `<span class="views" role="radiogroup" aria-label="${this._e("quality")}">${opt("hd")}${opt("sd")}</span>` : "";
    const whole = model.cameras.length > 1 ? `<button class="b" data-act="wall">${secIcon("mdi:fullscreen")}${this._e("all_fullscreen")}</button>` : "";
    const end = hdSd + whole;
    const bar = choice || end ? `<div class="bar">${choice}${choice && end ? '<span class="sp"></span>' : ""}${end}</div>` : "";
    return `<div class="c">${bar}<sp-camera-wall data-keep="all"></sp-camera-wall></div>`;
  }

  _detectorParts(d, alerting) {
    const tone = d.on === null ? "idle" : d.on ? (alerting ? "bad" : "info") : "ok";
    const word = this._t(d.on === null ? "unavailable" : d.on ? "detected" : "clear");
    const text = d.kind === "motion" && d.on === false && d.since ? secAgo(this._lang, d.since, Date.now()) : word;
    const note = [d.area && !d.name.toLowerCase().includes(d.area.toLowerCase()) ? d.area : "", this._battery(d)].filter(Boolean).join(" · ");
    return { tone, icon: secKindIcon(d.kind, !!d.on), text, note };
  }

  _detectorRow(d) {
    return this._tile({ name: d.name, act: "more", arg: d.entity, ...this._detectorParts(d, SECURITY_ALERT_KINDS.includes(d.kind)) });
  }

  _tab_settings(model) {
    const settings = this._inv.settings || {};
    const set = (key) => `<label class="set"><input type="checkbox" data-set="${key}"${settings[key] ? " checked" : ""}>${this._e(`set_${key}`)}</label>`;
    const size = settings.phone_header || "normal";
    const phone = `<div class="phone">${this._e("phone_header")}<span>${["normal", "tall"].map((k) => `<button class="b" data-act="phone" data-arg="${k}" aria-pressed="${k === size}">${this._e(`phone_${k}`)}</button>`).join("")}</span></div>`;
    const fade = settings.overlay_timeout || 0;
    const overlay = model.cameras.length ? `<div class="phone">${this._e("overlay")}<span>${[0, 5].map((s) => `<button class="b" data-act="overlay" data-arg="${s}" aria-pressed="${s === fade}">${this._e(s ? "overlay_auto" : "overlay_on")}</button>`).join("")}</span></div>` : "";
    const found = [
      ["f_openings", model.openings.length],
      ["k_locks", model.locks.length],
      ["f_alarm", this._inv.alarms?.length || 0],
      ["cameras", model.cameras.length],
      ["f_detectors", model.detectors.length],
      ["doorbells", this._inv.doorbells?.length || 0],
      ["people", model.people.length],
    ];
    return (
      `<div class="cols"><div class="col"><div class="c"><div class="h">${this._e("display")}</div>${["show_cameras", "show_people", "people_admin_only", ...(model.locks.length && model.people.length ? ["locks_at_home"] : []), "sidebar_badge", "admin_only"].map(set).join("")}${phone}${overlay}</div>${this._cameraPlaces(model)}${this._recordingFolders(model, set)}${this._frigateSettings(model)}${this._roomsSettings()}</div>` +
      `<div class="col"><div class="c"><div class="h">${this._e("found")}<button class="b" data-act="options">${this._e("options")}</button></div>` +
      `${found.map(([k, n]) => `<div class="found"><span>${this._e(k)}</span><b>${n}</b></div>`).join("")}<p class="note">${this._e("found_hint")}</p></div>${this._houseSettings(set)}</div></div>`
    );
  }

  /** Which camera goes where on the overview; with one or two cameras, there is nothing to choose. */
  _cameraPlaces(model) {
    if (this._inv.settings?.show_cameras === false || model.cameras.length < 3) return "";
    const chosen = this._chosenCameras(model);
    const option = (id, name, place) => `<option value="${secEsc(id)}"${id === chosen[place] ? " selected" : ""}>${secEsc(name)}</option>`;
    const label = (c) => (c.area && !c.name.toLowerCase().includes(c.area.toLowerCase()) ? `${c.name} · ${c.area}` : c.name);
    const row = (key, place) => `<label class="place">${this._e(key)}<select data-place="${place}">${option("", this._t("place_auto"), place)}${model.cameras.map((c) => option(c.camera, label(c), place)).join("")}</select></label>`;
    const all = !!this._inv.settings?.overview_all;
    const many = model.cameras.length > 3 ? `<div class="phone many">${this._e("shown")}<span>${[false, true].map((v) => `<button class="b" data-act="shown" data-arg="${v ? 1 : 0}" aria-pressed="${v === all}">${this._e(v ? "shown_all" : "shown_three")}</button>`).join("")}</span></div>` : "";
    return `<div class="c"><div class="h">${this._e("places")}</div>${many}${["place_large", "place_left", "place_right"].map(row).join("")}<p class="note">${this._e("places_hint")}</p></div>`;
  }

  /** The folder of each camera's recordings, but for the Tapo and Reolink cameras, whose storage is found by itself. */
  _recordingFolders(model, set) {
    if (!model.cameras.length) return "";
    const folders = this._inv.settings?.recordings || {};
    const rows = model.everyLens
      .filter((c) => folders[c.camera] || !(hcRecAuto(this._hass, c.camera) || hcRecAuto(this._hass, c.controls_from)))
      .map((c) => `<label class="place">${secEsc(c.name)}<input type="text" data-recordings="${secEsc(c.camera)}" maxlength="500" placeholder="/media/…" value="${secEsc(folders[c.camera] || "")}"></label>`);
    const where = rows.length ? `${rows.join("")}<p class="note">${this._e("recordings_hint")}</p>` : "";
    return `<div class="c"><div class="h">${this._e("view_recordings")}</div>${where}${set("recordings_admin_only")}<p class="note">${this._e("recordings_admin_text")}</p></div>`;
  }

  /** The player of the Frigate cameras and their SD stream, when there are some. */
  _frigateSettings(model) {
    if (!this._frigateCameras(model).length) return "";
    const { player, sd_stream } = hcFrigateConf({ frigate: this._frigateOptions() });
    const choice = HC_PLAYERS.map((p) => `<button class="b" data-act="frigate-player" data-arg="${p}" aria-pressed="${p === player}">${this._e(`frigate_${p}`)}</button>`).join("");
    const stream = player === "home_assistant" ? "" : `<label class="place">${this._e("frigate_sd")}<input type="text" data-frigate-sd="1" maxlength="100" placeholder="${secEsc(HC_FRIGATE_DEFAULTS.sd_stream)}" value="${secEsc(sd_stream)}"></label><p class="note">${this._e("frigate_sd_hint")}</p>`;
    return `<div class="c"><div class="h">Frigate</div><div class="phone">${this._e("frigate_player")}<span>${choice}</span></div><p class="note">${this._e("frigate_player_hint")}</p>${stream}</div>`;
  }

  _dialogHtml() {
    const d = this._dlg;
    if (!d) return "";
    const input = (number) => `<input class="code" type="password" ${number ? 'inputmode="numeric" ' : ""}autocomplete="off" placeholder="${this._e("code")}" aria-label="${this._e("code")}">`;
    const end = (label, cls = "on") => `<div class="end"><button class="b" data-act="cancel">${this._e("cancel")}</button><button class="b ${cls}" data-act="confirm">${this._e(label)}</button></div>`;
    let html;
    if (d.kind === "plan") {
      const { auto, hand, arm } = this._planOf(d);
      const model = this._model();
      const { alarm } = model;
      const done = (i) => d.running && this._isClosed(model, i.entity);
      const word = (i) => ((d.running || i.moving) && [...model.locks, ...model.openings].find((o) => o.entity === i.entity)?.word) || i.act;
      const step = (i) => this._tile({ tone: done(i) ? "ok" : "warn", icon: secKindIcon(i.kind, !done(i)), name: i.name, text: this._t(word(i)), end: done(i) ? secIcon("mdi:check") : "" });
      const doing = auto.map(step).join("") + (arm ? this._tile({ tone: "info", icon: arm.icon, name: alarm.name, text: this._t(`m_${arm.key}`) }) : "");
      const left = hand.map((i) => this._tile({ tone: i.open === null ? "idle" : "warn", icon: secKindIcon(i.kind, true), name: i.name, text: this._t(i.word), note: i.area })).join("");
      html =
        `<h2>${this._e(d.mode === "away" ? "leaving" : "bed")}</h2>${left ? `<h3>${this._e("plan_hand")}</h3><div class="list">${left}</div>` : ""}` +
        (doing ? `<h3>${this._e("plan_do")}</h3><div class="list">${doing}</div>` : "") +
        (left || doing ? "" : `<p class="note">${this._e("plan_none")}</p>`) +
        (d.running ? `<p class="note">${this._e("plan_wait")}</p><div class="end"><button class="b" data-act="cancel">${this._e("cancel")}</button></div>` : doing ? (arm && this._needsCode(alarm.st, arm) ? input(alarm.st.attributes.code_format === "number") : "") + end("plan_go") : `<div class="end"><button class="b on" data-act="cancel">${this._e("ok")}</button></div>`);
    } else if (d.kind === "form") html = this._formDialog(d);
    else if (d.kind === "group" || d.kind === "others") html = this._sensorDialog(d);
    else if (d.kind === "room") html = this._roomDialog(d, end("il_apply"));
    else html = `<h2>${secEsc(d.title)}</h2>${(d.notes || []).map((n) => `<p class="note">${secEsc(n)}</p>`).join("")}${d.kind === "code" ? input(d.number) : ""}${end("confirm")}`;
    return `<div class="ask" data-act="veil"><div class="c${d.kind === "room" ? " wide" : ""}" tabindex="-1" role="dialog" aria-modal="true">${html}</div></div>`;
  }
}
secPhoneWatch(SecurityPanel, (panel) => panel._inv?.settings?.phone_header);
if (!customElements.get("security-panel")) customElements.define("security-panel", SecurityPanel);
