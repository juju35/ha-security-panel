// The Overview tab: the answer, the house cut open with a label on each room, what is left to close or the sensors of
// the room picked, the cameras, who is home, the latest moments and the last 24 hours. The drawing of the house is a file
// of its own, fetched when it is first shown; without it (turned off, no room, not loaded), a list of the families.
import { ccCarImage, ccCarOf } from "./catalogue.js";
import { secDuration, secEsc, SECURITY_PANEL_VERSION } from "./core.js";
import { secKindIcon } from "./activity.js";
import { SECURITY_ALERT_KINDS } from "./model.js";
import { secLineId, secMoments } from "./moments.js";
import { secSensorRows } from "./alarm.js";
import { secTooTall } from "./house-fit.js";
import { SecIllustrations } from "./illustrations.js";
import { secLights, secPlaces } from "./places.js";
import { secMdi } from "./sensors.js";

// The shape of a room under the roof
const SEC_ROOF = '<svg class="roof" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M50 0L100 100H0Z"/></svg>';
export const SECURITY_HOUSES = ["juju35", "country", "chalet", "coastal", "modern", "apartment", "cabin"];
// The rooms of the small houses of the settings
const SEC_SAMPLE = [["bedroom", "office", "bathroom"], ["living", "kitchen", "hall"]].map((kinds) => ({ under: false, rooms: kinds.map((type) => ({ type, on: false, heat: false })) }));
const SEC_DAY_MS = 86400000;
const SEC_MOMENTS = 4;
const SEC_DAY_LANES = 4;
const SEC_LOW_SHOWN = 3;
// A file that could not be had is asked again after this long
const SEC_HOUSES_RETRY_MS = 60000;

/** What the panel's element gains for this tab. */
export const SecOverviewTab = (Base) =>
  class extends SecIllustrations(Base) {
    constructor() {
      super();
      this._room = null;
      this._arts = new Map();
    }

    _tab_overview(model) {
      const settings = this._inv.settings || {};
      const rows = secSensorRows(model, null, this._hass);
      const places = settings.show_house !== false && !this._housesFailed ? secPlaces(this._hass, rows, settings) : null;
      const house = places?.floors.length ? places : null;
      const left = (house ? this._houseCard(model, house) : this._homeCard(model)) + this._lately(model);
      const right = this._sheets(model, house) + (settings.show_cameras !== false ? this._overviewCameras(model) : "") + (settings.show_people !== false ? this._people(model) : "") + this._lastDay(model);
      return `<div class="ov">${this._hero(model)}<div class="cols"><div class="col">${left}</div><div class="col">${right}</div></div></div>`;
    }

    // ----- the house -----

    /** The houses' drawings, next to the panel's file and with its version. */
    _loadHouses() {
      if (this._drawer || this._housesAsked) return;
      this._housesAsked = true;
      const tries = this._housesTries || 0;
      import(`/security_panel/security-houses.js?v=${SECURITY_PANEL_VERSION}${tries ? `&retry=${tries}` : ""}`).then(
        (houses) => {
          this._drawer = houses.hmHouseSvg;
          this._drawYard = houses.hmYardSvg;
          this._drawRoom = houses.hmRoomSvg;
          this._housesFailed = false;
          this._render();
        },
        () => {
          this._housesFailed = true;
          this._housesTries = tries + 1;
          setTimeout(() => {
            this._housesAsked = false;
            if (this.isConnected) this._loadHouses();
          }, SEC_HOUSES_RETRY_MS);
          this._render();
        },
      );
    }

    /** A drawing, made once for the same house: { key, svg, ratio, places }. */
    _art(slot, options, draw = this._drawer) {
      const key = `${slot}:${JSON.stringify(options)}`;
      const kept = this._arts.get(slot);
      if (kept?.key === key) return kept;
      const drawn = { key, ...draw({ ...options, u: `${slot}-` }) };
      this._arts.set(slot, drawn);
      return drawn;
    }

    _artBox(slot, drawn) {
      return `<div class="art" aria-hidden="true" data-slot="${slot}" data-keep="${secEsc(drawn.key)}"></div>`;
    }

    /** The drawings in their boxes: kept there while they are the same, as they are long. */
    _feedArts() {
      const boxes = [...this.shadowRoot.querySelectorAll(".art, .cut")];
      if (boxes.length) this._loadHouses();
      for (const el of boxes) {
        if (!el.dataset.slot || el.firstChild) continue;
        el.innerHTML = this._arts.get(el.dataset.slot)?.svg || "";
        // The small houses of the settings fill their box
        el.firstElementChild?.setAttribute("preserveAspectRatio", "xMidYMid slice");
      }
    }

    /** The building without its neighbours' floors when the whole of it does not fit on the screen: drawn again then. */
    _fitHouse() {
      const box = (slot) => this.shadowRoot.querySelector(`.cut > [data-slot="${slot}"]`)?.parentElement;
      const house = this._tab === "overview" && box("house");
      if (!house) return;
      const short = secTooTall(house, box("yard"), { short: !!this._short, spare: this._arts.get("house")?.spare });
      if (short === !!this._short) return;
      this._short = short;
      this._render();
    }

    /** Whether a room is lit: one of the lights of its area is on. */
    _litRooms() {
      const lights = secLights(this._hass);
      this._houseLights = [...lights.values()].flat();
      return (place) => !!lights.get(place.area?.area_id)?.some((id) => this._hass.states[id]?.state === "on");
    }

    _carOf(place) {
      return this._inv?.settings?.house_cars?.[place.area?.area_id];
    }

    /** The car of a garage, already drawn in its place: undefined, the one of the drawing. `o`: its model and paint. */
    _garageCar(kind, o) {
      return kind === "garage" && o?.model ? ccCarImage({ ...ccCarOf(o), redraw: this._carDrawn }, 835, 279, 296) : undefined;
    }

    _drawHouse(house, lit) {
      if (!this._drawer) return null;
      const night = !!this._hass.themes?.darkMode;
      const floors = house.floors.map((f) => ({ under: f.under, rooms: f.rooms.map((p) => ({ key: p.key, type: p.kind, on: lit(p), heat: false, car: this._garageCar(p.kind, this._carOf(p)) })) }));
      const lived = night && floors.some((f) => f.rooms.some((r) => r.on));
      const style = this._inv.settings?.house || SECURITY_HOUSES[0];
      // Wide enough for four rooms; an apartment block has neighbours, no garden
      const walls = style === "apartment" ? { x0: 70, x1: 970 } : { x0: 112, x1: 928 };
      return this._art("house", { floors, style, ...walls, short: !!this._short, rh: 156, night, lived, label: "" });
    }

    /** A room in a few words: { tone, text, icon }; what is wrong with it when it is one thing, else how many. */
    _placeState(rows) {
      const [tone, text] = this._cardState(rows);
      const wrong = rows.filter((r) => this._isWrong(r));
      if (wrong.length !== 1) return { tone, text, icon: wrong.length ? "mdi:alert-circle-outline" : "mdi:check" };
      const [{ item, lock, card }] = wrong;
      if (card === "detectors") return { tone, text: this._detectorSays(item), icon: secKindIcon(item.kind, true) };
      const i = item.open === false && lock ? lock : item;
      return { tone, text: this._openParts(i).text, icon: secKindIcon(i.kind, true) };
    }

    /** Something to look at: open, in alert, or that does not answer. */
    _isWrong({ item, lock, card }) {
      if (card === "detectors") return item.on === null || this._isAlert({ item, card });
      return [item, lock].some((i) => i && i.open !== false && !i.fine);
    }

    _isAlert({ item, card }) {
      return card === "detectors" && !!item.on && SECURITY_ALERT_KINDS.includes(item.kind);
    }

    /** A detector with its kind, as a room says it: "Water leaks · 3 min". */
    _detectorSays(d) {
      const what = this._t(`k_${d.kind}`);
      return d.on && d.since ? `${what} · ${secDuration(this._lang, Date.now() - d.since)}` : `${what} · ${this._t(d.on ? "detected" : "unavailable")}`;
    }

    _houseCard(model, house) {
      const lit = this._litRooms();
      const drawn = this._drawHouse(house, lit);
      const places = new Map([...house.rooms, ...house.others].map((p) => [p.key, p]));
      const room = ({ room: { key }, loft, ...at }) => {
        const place = places.get(key);
        const { tone, text, icon } = this._placeState(place.rows);
        const on = key === this._room;
        const style = ["left", "top", "width", "height"].map((side) => `${side}:${at[side].toFixed(2)}%`).join(";") + (loft ? `;--head:${loft * 100}%` : "");
        const calm = tone === "ok";
        const moving = calm && place.rows.some((r) => r.card === "detectors" && r.item.kind === "motion" && r.item.on === true);
        return (
          `<button class="rm ${tone}${moving ? " moving" : ""}${on ? " on" : ""}${loft ? " loft" : ""}" style="${style}" data-act="o-room" data-arg="${secEsc(key)}" aria-pressed="${on}" aria-label="${secEsc(`${place.name}, ${text}`)}" title="${secEsc(`${place.name} · ${text}`)}">` +
          `${loft ? SEC_ROOF : ""}<span class="tg">${calm ? secMdi("mdi:check") : ""}<b>${secEsc(place.name)}</b>${calm ? "" : `<span>${secEsc(text)}</span>`}</span><span class="dot">${calm ? "" : secMdi(icon)}</span></button>`
        );
      };
      const over = (slot, art) => `<div class="cut" style="aspect-ratio:${art.ratio.toFixed(3)}">${this._artBox(slot, art)}${art.places.map(room).join("")}</div>`;
      const cut = drawn ? over("house", drawn) : `<div class="cut wait"></div>`;
      // What is outside, on the grass under the house; what is in no room has its tile
      const out = house.others.filter((p) => p.key && !this._inv.settings?.house_hidden?.includes(p.area?.area_id));
      const yard = out.length && this._drawYard ? this._art("yard", { rooms: out.map((p) => ({ key: p.key, type: p.kind, on: lit(p), car: this._garageCar(p.kind, this._carOf(p)) })), night: !!this._hass.themes?.darkMode }, this._drawYard) : null;
      const others = house.others.filter((p) => !p.key).map((p) => {
        const { tone, text, icon } = this._placeState(p.rows);
        return this._tile({ tone: `${tone}${p.key === this._room ? " picked" : ""}`, icon: tone === "ok" ? "mdi:help-circle-outline" : icon, name: this._t("sb_none"), text, act: "o-room", arg: p.key });
      });
      return this._home(model, cut + (yard ? `<div class="sub-h">${this._e("il_out")}</div>${over("yard", yard)}` : "") + (others.length ? `<div class="tiles beside">${others.join("")}</div>` : ""));
    }

    /** The families instead of the house. */
    _homeCard(model) {
      const tiles = [...this._families(model), ...this._detectorTiles(model)];
      return tiles.length ? this._home(model, `<div class="tiles">${tiles.join("")}</div>`) : "";
    }

    _home(model, html) {
      const rows = secSensorRows(model, null, this._hass);
      const [tone, text] = this._cardState(rows);
      const low = [...model.locks, ...model.openings, ...model.detectors, ...model.cameras].map((i) => [i.name, this._battery(i)]).filter(([, battery]) => battery);
      const notes = low.slice(0, SEC_LOW_SHOWN).map(([name, battery]) => `<span class="warn">${secMdi("mdi:battery-alert-variant-outline")}${secEsc(`${name} · ${battery}`)}</span>`);
      const motion = this._motion(model.detectors.filter((d) => d.kind === "motion"));
      if (motion?.latest) notes.push(`<span class="${motion.tone === "info" ? "info" : "idle"}">${secMdi("mdi:motion-sensor")}${secEsc(motion.text)}</span>`);
      return `<div class="c o1"><div class="h">${this._e("ov_home")}${rows.length ? `<small class="${tone}">${secEsc(text)}</small>` : ""}</div>${html}${notes.length ? `<div class="notes">${notes.join("")}</div>` : ""}</div>`;
    }

    // ----- at its side: what is left to close, or the sensors of a room -----

    _sheets(model, house) {
      const all = house ? [...house.rooms, ...house.others] : [];
      const picked = all.find((p) => p.key === this._room);
      // An alert opens its room by itself
      const place = picked || all.find((p) => p.key && p.rows.some((r) => this._isAlert(r)));
      const here = new Set(place?.rows.flatMap((r) => [r.item.entity, r.lock?.entity]));
      const left = [...model.alerts, ...model.open, ...model.silent].filter((i) => !here.has(i.entity));
      const tiles = left.map((i) => ("on" in i ? this._detectorRow(i) : this._openRow(i))).join("");
      const tone = left.some((i) => i.on) ? "bad" : left.some((i) => i.open) ? "warn" : "idle";
      const todo = left.length && !picked ? `<div class="c o2 todo"><div class="h">${this._e(left.some((i) => i.open) ? "sf_close" : "st_silent")}<small class="${tone}">${left.length}</small></div><div class="list">${tiles}</div></div>` : "";
      const n = model.alerts.length + model.open.length + model.silent.length;
      return (place ? this._placeSheet(model, place, !!picked, n ? `${this._t(model.open.length ? "sf_close" : "st_silent")} · ${n}` : "") : "") + todo;
    }

    _placeSheet(model, place, picked, others) {
      const tile = (r) => {
        const state = this._rowState({ ...r, item: { ...r.item, area: null }, lock: r.lock && { ...r.lock, area: null } });
        // A tile with a button of its own cannot be one: the others open their details
        return this._tile({ name: r.item.name, ...state, ...(state.end.startsWith("<button") ? {} : { act: "more", arg: r.item.entity }) });
      };
      const areaKey = place.name?.trim().toLowerCase();
      const cams = areaKey && model?.cameras ? model.cameras.filter((c) => c.area?.trim().toLowerCase() === areaKey) : [];
      const camTiles = cams.map((c) => {
        const cTone = c.private ? "idle" : c.online ? "ok" : "warn";
        const icon = c.private ? "mdi:eye-off-outline" : c.online ? "mdi:cctv" : "mdi:cctv-off";
        const cText = c.private ? this._t("cam_private") : this._t(c.online ? "cameras" : "unavailable");
        return this._tile({ tone: cTone, icon, name: c.name, text: cText, act: "tab", arg: "cameras" });
      });
      const back = others ? `<button class="b" data-act="o-room" data-arg="${secEsc(place.key)}">${secEsc(others)}</button>` : `<button class="x-close" data-act="o-room" data-arg="${secEsc(place.key)}" aria-label="${this._e("cancel")}">${secMdi("mdi:close")}</button>`;
      const [tone, text] = this._cardState(place.rows);
      return `<div class="c o2 todo" data-sheet><div class="h">${place.name ? secEsc(place.name) : this._e("sb_none")}${picked ? back : `<small class="${tone}">${secEsc(text)}</small>`}</div><div class="list">${this._wrongFirst(place.rows).map(tile).join("")}${camTiles.join("")}</div></div>`;
    }

    _wrongFirst(rows) {
      const rank = (r) => (this._isAlert(r) ? 0 : this._isWrong(r) ? 1 : 2);
      return [...rows].sort((a, b) => rank(a) - rank(b));
    }

    _onOverview(arg) {
      this._room = this._room === arg ? null : arg;
      this._render();
      // On a phone the room is under the house: brought into view when it is not
      if (this._room !== null) this.shadowRoot.querySelector("[data-sheet]")?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
    }

    // ----- the activity, in short -----

    _lately(model) {
      if (!this._watched?.length) return "";
      const now = Date.now();
      const moments = this._recentMoments(model, now).slice(0, SEC_MOMENTS);
      const none = `<div class="empty">${this._e(this._activity ? "no_activity" : "loading")}</div>`;
      return `<div class="c o5 lately"><div class="h">${this._e("latest")}<button class="b" data-act="tab" data-arg="activity">${this._e("see_all")}</button></div>${moments.map((m) => this._moment(m, now)).join("") || none}</div>`;
    }

    _recentMoments(model, now) {
      return secMoments(this._activity || [], this._doorOf(model), this._before).filter((m) => m.t >= now - SEC_DAY_MS);
    }

    /** The timeline of the last 24 hours, for the alarm, what is still open, then what moved last. */
    _lastDay(model) {
      if (!this._activity || !this._watched?.length) return "";
      const now = Date.now();
      const start = now - SEC_DAY_MS;
      const all = this._lanes(model, start, now).filter((l) => l.spans.length && l.group !== "people");
      const alarm = all.find((l) => l.group === "alarm");
      const until = (l) => l.spans.at(-1).to;
      const lanes = [...(alarm ? [alarm] : []), ...all.filter((l) => l.group !== "alarm").sort((a, b) => until(b) - until(a))].slice(0, SEC_DAY_LANES);
      if (!lanes.length) return "";
      const momentOf = new Map(this._recentMoments(model, now).flatMap((m) => m.lines.map((e) => [secLineId(e), m.id])));
      return `<div class="c o6 lately"><div class="h">${this._e("tl_24")}<button class="b" data-act="tab" data-arg="activity">${this._e("tab_activity")}</button></div>${this._timeline(lanes, start, now, momentOf)}</div>`;
    }

    // ----- its settings -----

    _houseSettings(set) {
      const settings = this._inv.settings || {};
      const chosen = settings.house || SECURITY_HOUSES[0];
      const night = !!this._hass?.themes?.darkMode;
      const kind = (style) => {
        const slot = `house-${style}`;
        const art = this._drawer ? this._artBox(slot, this._art(slot, { floors: SEC_SAMPLE, style, w: 800, x0: 110, x1: 690, night, label: "" })) : '<div class="art"></div>';
        return `<button class="kind" data-act="house" data-arg="${style}" aria-pressed="${style === chosen}">${art}<b>${this._e(`house_${style}`)}</b></button>`;
      };
      const kinds = settings.show_house === false ? "" : `<div class="sub-h">${this._e("house_type")}</div><div class="kinds">${SECURITY_HOUSES.map(kind).join("")}</div><p class="note">${this._e("house_hint")}</p>`;
      return `<div class="c"><div class="h">${this._e("ov_home")}</div>${set("show_house")}${kinds}</div>`;
    }
  };
