// What each room of the house is drawn as, in the settings: the rooms floor by floor with their picture and
// where they are (house, basement, outdoors), and a window to pick another picture. A choice is saved
// at once, by area; a room left automatic is not stored.
import { secEsc } from "./core.js";
import { secSensorRows } from "./alarm.js";
import { ccCarOf, ccWritten } from "./catalogue.js";
import { SEC_PLACES, secChoices, secMove, secPlaces } from "./places.js";
import { secDeal, secDragRow } from "./room-drag.js";
import { roomTold } from "./room-names.js";
import { secMdi } from "./sensors.js";

// The families of the window and their pictures: ILLUSTRATIONS of const.py, a test keeps them the same
export const SECURITY_ILLUSTRATIONS = {
  living: ["living", "lounge", "open_plan", "kitchen", "dining", "office", "games", "cinema", "gym"],
  bedrooms: ["bedroom", "baby", "kids", "teen", "guest"],
  water: ["bathroom", "toilet", "laundry"],
  passages: ["hall", "corridor", "garage", "workshop", "cellar", "attic"],
  outside: ["facade", "garden", "pool", "terrace", "balcony", "veranda"],
};
const SEC_PICTURES = new Map();
const secFold = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** What the panel's element gains for these settings. */
export const SecIllustrations = (Base) =>
  class extends Base {
    _chosenRooms() {
      return this._inv.settings?.house_rooms || {};
    }

    /** The picture of an illustration, drawn once by kind and theme; an empty box until the houses' file is there. */
    _roomPicture(kind) {
      if (!this._drawRoom) return '<span class="rp"></span>';
      const night = !!this._hass?.themes?.darkMode;
      const key = `${kind}${night}`;
      if (!SEC_PICTURES.has(key)) {
        const svg = this._drawRoom({ type: kind, on: true, night, w: 260, h: 156, u: "rp" }).replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" ').replace('width="100%"', 'width="260" height="156"');
        SEC_PICTURES.set(key, `data:image/svg+xml,${encodeURIComponent(svg)}`);
      }
      return `<img class="rp" src="${SEC_PICTURES.get(key)}" alt="">`;
    }

    _roomPlaces(settings = this._inv.settings) {
      return secPlaces(this._hass, secSensorRows(this._model(), null, this._hass), settings);
    }

    /** Where a room is, one of SEC_PLACES. */
    _roomWhere(id, { levels, others } = this._roomPlaces()) {
      const here = (rooms) => rooms.some((p) => p.area?.area_id === id);
      return here(others) ? "outside" : levels.some((l) => l.under && here(l.rooms)) ? "basement" : "inside";
    }

    /** The rooms where they go by themselves: the place of one says nothing of the others. */
    _roomAutos() {
      return this._roomPlaces({ ...this._inv.settings, house_basement: {} });
    }

    /** The keyboard back on a button of the settings, once the rows are drawn again. */
    _roomFocus(act, arg) {
      [...(this.shadowRoot.querySelectorAll?.(`[data-act="${act}"]`) || [])].find((b) => b.dataset.arg === arg)?.focus({ preventScroll: true });
    }

    _roomsSettings() {
      if (this._inv.settings?.show_house === false) return "";
      const { levels, others } = this._roomPlaces();
      const autos = this._roomAutos();
      // As they are drawn: by floor, from top to bottom, from left to right, then outside, and those left out
      const title = (l) => l.name || this._t(l.under ? "il_basement" : l.attic ? "il_attic" : "il_inside");
      const every = [...levels.map((l) => ({ name: title(l), place: l.under ? "basement" : "inside", rooms: l.rooms })), { name: this._t("il_out"), place: "outside", rooms: others }].map((l) => ({ ...l, rooms: l.rooms.filter((p) => p.area) }));
      const hidden = (p) => !!this._inv.settings?.house_hidden?.includes(p.area.area_id);
      const groups = [...every.map((l) => ({ ...l, rooms: l.rooms.filter((p) => !hidden(p)) })), { name: this._t("il_left_out"), rooms: every.flatMap((l) => l.rooms).filter(hidden) }].filter((l) => l.rooms.length);
      if (!groups.length) return "";
      const list = groups.map((l) => `<div class="sub-h">${secEsc(l.name)}</div><div class="il-list">${l.rooms.map((p, n) => this._roomRow(p, n > 0, n < l.rooms.length - 1, l.place, autos)).join("")}</div>`).join("");
      const { house_rooms: kinds, house_basement: under, house_order: order } = this._inv.settings || {};
      const all = Object.keys({ ...kinds, ...under }).length || order?.length ? `<button class="b" data-act="il-auto">${this._e("il_reset_all")}</button>` : "";
      return `<div class="c"><div class="h">${this._e("il_title")}${all}</div><p class="note top">${this._e("il_help")}</p>${list}</div>`;
    }

    /** A line: the picture, the name, the drawing to change, then its place among those it can have (`place`: where it is now, one of SEC_PLACES; `autos`: _roomAutos()),
     *  its order (the handle, the arrows) and the eye; with no place, a room left out, to show again. */
    _roomRow({ area, name, kind, known }, before, after, place, autos) {
      const id = secEsc(area.area_id);
      const label = this._t(`il_${kind}`);
      const choices = place ? secChoices(known && kind, this._roomWhere(area.area_id, autos)) : [];
      const texts = { inside: "il_inside", basement: "il_basement", outside: "il_out" };
      const places = choices.map((to) => `<button data-act="il-place" data-arg="${to}:${id}" aria-pressed="${to === place}">${this._e(texts[to])}</button>`).join("");
      const where = choices.length > 1 ? `<div class="il-place" role="group" aria-label="${secEsc(this._t("il_place", { name }))}">${places}</div>` : "";
      const tool = (act, text, face, more = "") => `<button class="b ic" data-act="${act}" data-arg="${id}" title="${secEsc(this._t(text, { name }))}" aria-label="${secEsc(this._t(text, { name }))}"${more}>${secMdi(face)}</button>`;
      const tools = place
        ? `${where}<span class="il-ud">${tool("il-left", "il_left", "mdi:chevron-up", before ? "" : " disabled")}${tool("il-right", "il_right", "mdi:chevron-down", after ? "" : " disabled")}</span>${tool("il-show", "il_shown", "mdi:eye-off-outline")}`
        : `<button class="b" data-act="il-show" data-arg="${id}" aria-label="${secEsc(`${this._t("il_show")} · ${name}`)}">${secMdi("mdi:eye-outline")}${this._e("il_show")}</button>`;
      return (
        `<div class="il-row${place ? "" : " out"}" data-room="${id}">${place ? `<span class="rgrip" aria-hidden="true">${secMdi("mdi:drag-vertical")}</span>` : ""}${this._roomPicture(kind)}<div class="who"><b>${secEsc(name)}</b><button class="lnk" data-act="il-open" data-arg="${id}" aria-haspopup="dialog" aria-label="${secEsc(`${this._t("il_pick", { name })} · ${label}`)}">${secEsc(`${label} · ${this._t("il_change").toLocaleLowerCase(this._lang)}`)}</button>${known ? "" : `<span class="st unknown">${this._e("il_unknown")}</span>`}</div>` +
        `<div class="il-tools">${tools}</div>${place && kind === "garage" ? `<security-panel-car-picker class="il-car" data-keep="car:${id}"></security-panel-car-picker>` : ""}</div>`
      );
    }

    /** The pickers of the cars in the garages: what they show, once they are in the page. */
    _feedCars() {
      const cars = this._inv?.settings?.house_cars || {};
      for (const el of this.shadowRoot.querySelectorAll("security-panel-car-picker")) el.setup?.({ t: (key, vars) => this._t(key, vars), lang: this._lang, value: ccCarOf(cars[el.dataset.keep.slice(4)]) });
    }

    _setCar(area, value) {
      const { [area]: _, ...rest } = this._inv.settings?.house_cars || {};
      this._setting("house_cars", value.car ? { ...rest, [area]: ccWritten(value) } : rest);
    }

    /** The rooms as they are drawn, level by level, by their ids. */
    _roomIds() {
      const { levels, others } = this._roomPlaces();
      return [...levels.map((l) => l.rooms), others].map((own) => own.map((p) => p.area?.area_id || p.key));
    }

    /** A row dragged by its handle: nothing is drawn again under the finger (_render). */
    _roomDrag(ev) {
      if (this._dragging) return;
      this._dragging = secDragRow(ev, ".il-row", (rows) => this._roomDrop(rows.map((row) => row.dataset.room)));
    }

    _roomDrop(ids) {
      this._dragging = false;
      const all = this._roomIds().flat();
      const order = secDeal(all, ids);
      if (order.join() !== all.join()) this._setting("house_order", order);
      else this._render();
    }

    _onIllustration(act, arg) {
      const { house_hidden: hidden = [] } = this._inv.settings || {};
      if (act === "il-auto") {
        for (const [key, none] of [["house_rooms", {}], ["house_basement", {}], ["house_order", []]]) if (Object.keys(this._inv.settings?.[key] || {}).length) this._setting(key, none);
        return;
      }
      if (act === "il-left" || act === "il-right") {
        this._setting("house_order", secMove(this._roomIds(), arg, act === "il-left" ? -1 : 1, hidden));
        // The rows are patched in place: the keyboard follows the room, not the place it had
        const of = (name) => [...(this.shadowRoot.querySelectorAll?.(`.il-row [data-act="${name}"]:not([disabled])`) || [])].find((b) => b.dataset.arg === arg);
        (of(act) || of("il-open"))?.focus({ preventScroll: true });
        return;
      }
      if (act === "il-place") {
        const [, place, id] = arg.match(/^(\w+):(.*)$/);
        const { [id]: _, ...rest } = this._inv.settings?.house_basement || {};
        if (place === this._roomWhere(id)) return;
        // Nothing is kept of where it goes by itself
        this._setting("house_basement", place === this._roomWhere(id, this._roomAutos()) ? rest : { ...rest, [id]: SEC_PLACES[place] });
        this._roomFocus(act, arg);
        return;
      }
      if (act === "il-show") {
        this._setting("house_hidden", hidden.includes(arg) ? hidden.filter((id) => id !== arg) : [...hidden, arg]);
        this._roomFocus(act, arg);
        return;
      }
      if (act === "il-open") {
        this._dlg = { kind: "room", area: arg, pick: this._chosenRooms()[arg] || "", query: "" };
      } else if (this._dlg?.kind === "room") {
        this._dlg.pick = arg;
      }
      this._render();
      if (act === "il-open") this.shadowRoot.querySelector(".ask .kind.pic[aria-pressed=true]")?.scrollIntoView?.({ block: "nearest" });
    }

    _searchRoom(query) {
      if (this._dlg?.kind !== "room") return;
      this._dlg.query = query;
      this._render();
    }

    _saveRoom({ area, pick }) {
      const { [area]: was = "", ...rest } = this._chosenRooms();
      if (pick !== was) this._setting("house_rooms", pick ? { ...rest, [area]: pick } : rest);
    }

    /** The window to pick from: automatic first, then the families, narrowed by the search. */
    _roomDialog(d, end) {
      const area = this._hass.areas?.[d.area];
      const name = area?.name || d.area;
      const told = roomTold(name, area?.icon, this._hass.language);
      const q = secFold(d.query.trim());
      const tile = (kind) => `<button class="kind pic" data-act="il-pick" data-arg="${kind}" aria-pressed="${kind === d.pick}">${this._roomPicture(kind)}<b>${this._e(`il_${kind}`)}</b></button>`;
      const families = Object.entries(SECURITY_ILLUSTRATIONS)
        .map(([group, kinds]) => {
          const title = this._t(`il_group_${group}`);
          const shown = kinds.filter((kind) => secFold(`${title} ${this._t(`il_${kind}`)}`).includes(q));
          return shown.length ? `<h3>${secEsc(title)}</h3><div class="kinds">${shown.map(tile).join("")}</div>` : "";
        })
        .join("");
      const why = told ? this._t("il_told", { kind: this._t(`il_${told}`) }) : this._t("il_untold", { name });
      return (
        `<div class="top"><h2>${secEsc(this._t("il_pick", { name }))}</h2><button class="x-close" data-act="cancel" aria-label="${this._e("cancel")}">${secMdi("mdi:close")}</button></div>` +
        `<label class="search">${secMdi("mdi:magnify")}<input type="search" data-search="rooms" value="${secEsc(d.query)}" placeholder="${this._e("il_search")}" aria-label="${this._e("il_search")}"></label>` +
        `<div class="list-pics"><button class="kind auto" data-act="il-pick" data-arg="" aria-pressed="${!d.pick}">${secMdi("mdi:auto-fix")}<span><b>${this._e("il_auto")}</b>${secEsc(why)}</span></button>` +
        `${families || `<p class="note">${this._e("il_none")}</p>`}</div>${end}`
      );
    }
  };
