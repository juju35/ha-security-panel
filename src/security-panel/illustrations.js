// What each room of the house is drawn as, in the settings: the rooms floor by floor with their picture and how it was
// found (told by its name or its icon, not recognised, picked here), and a window to pick another one. A choice is saved
// at once, by area; a room left automatic is not stored.
import { secEsc } from "./core.js";
import { secSensorRows } from "./alarm.js";
import { secPlaces, secRoomKind } from "./places.js";
import { roomTold } from "./room-names.js";
import { secMdi } from "./sensors.js";

// The families of the window and their pictures: ILLUSTRATIONS of const.py, a test keeps them the same
export const SECURITY_ILLUSTRATIONS = {
  living: ["living", "lounge", "kitchen", "dining", "office", "games", "cinema", "gym"],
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

    _roomsSettings() {
      if (this._inv.settings?.show_house === false) return "";
      const chosen = this._chosenRooms();
      const { floors } = secPlaces(this._hass, secSensorRows(this._model(), null, this._hass), chosen);
      const places = floors.flatMap((f) => f.rooms).filter((p) => p.area);
      if (!places.length) return "";
      // By floor, from top to bottom, when Home Assistant has some
      const groups = new Map();
      for (const p of places) {
        const name = this._hass.floors?.[p.area.floor_id]?.name || "";
        groups.set(name, [...(groups.get(name) || []), p]);
      }
      const list = [...groups].map(([name, rooms]) => `${name && groups.size > 1 ? `<div class="sub-h">${secEsc(name)}</div>` : ""}<div class="il-list">${rooms.map((p) => this._roomRow(p, chosen)).join("")}</div>`).join("");
      const all = Object.keys(chosen).length ? `<button class="b" data-act="il-auto" data-arg="">${this._e("il_reset_all")}</button>` : "";
      return `<div class="c"><div class="h">${this._e("il_title")}${all}</div><p class="note top">${this._e("il_help")}</p>${list}</div>`;
    }

    _roomRow({ area, name, kind }, chosen) {
      const id = secEsc(area.area_id);
      const [state, icon] = chosen[area.area_id] ? ["chosen", "mdi:account-check-outline"] : roomTold(name, area.icon) ? ["auto", "mdi:auto-fix"] : ["unknown", "mdi:alert-outline"];
      const label = this._t(`il_${kind}`);
      const back = secEsc(this._t("il_reset", { name }));
      return (
        `<div class="il-row">${this._roomPicture(kind)}<div class="who"><b>${secEsc(name)}</b><span class="st ${state}">${secMdi(icon)}${this._e(`il_${state}`)}</span></div>` +
        `<button class="b pk" data-act="il-open" data-arg="${id}" aria-haspopup="dialog" aria-label="${secEsc(`${this._t("il_pick", { name })} · ${label}`)}"><span>${secEsc(label)}</span>${secMdi("mdi:chevron-down")}</button>` +
        `${state === "chosen" ? `<button class="x-close" data-act="il-auto" data-arg="${id}" title="${back}" aria-label="${back}">${secMdi("mdi:restore")}</button>` : '<span class="none"></span>'}</div>`
      );
    }

    _onIllustration(act, arg) {
      if (act === "il-auto") {
        const { [arg]: _, ...rest } = this._chosenRooms();
        this._setting("house_rooms", arg ? rest : {});
        return;
      }
      if (act === "il-open") this._dlg = { kind: "room", area: arg, pick: this._chosenRooms()[arg] || "", query: "" };
      else if (this._dlg?.kind === "room") this._dlg.pick = arg;
      this._render();
      if (act === "il-open") this.shadowRoot.querySelector(".ask .kind.pic[aria-pressed=true]")?.scrollIntoView?.({ block: "nearest" });
    }

    _searchRoom(query) {
      if (this._dlg?.kind !== "room") return;
      this._dlg.query = query;
      this._render();
    }

    _saveRoom({ area, pick }) {
      const { [area]: _, ...rest } = this._chosenRooms();
      if (pick !== (this._chosenRooms()[area] || "")) this._setting("house_rooms", pick ? { ...rest, [area]: pick } : rest);
    }

    /** The window to pick from: automatic first, then the families, narrowed by the search. */
    _roomDialog(d, end) {
      const area = this._hass.areas?.[d.area];
      const name = area?.name || d.area;
      const told = roomTold(name, area?.icon);
      const q = secFold(d.query.trim());
      const tile = (kind) => `<button class="kind pic" data-act="il-pick" data-arg="${kind}" aria-pressed="${kind === d.pick}">${this._roomPicture(kind)}<b>${this._e(`il_${kind}`)}</b></button>`;
      const families = Object.entries(SECURITY_ILLUSTRATIONS)
        .map(([group, kinds]) => {
          const title = this._t(`il_group_${group}`);
          const shown = kinds.filter((kind) => secFold(`${title} ${this._t(`il_${kind}`)}`).includes(q));
          return shown.length ? `<h3>${secEsc(title)}</h3><div class="kinds">${shown.map(tile).join("")}</div>` : "";
        })
        .join("");
      const why = told ? this._t("il_told", { kind: this._t(`il_${secRoomKind(area, name)}`) }) : this._t("il_untold", { name });
      return (
        `<div class="top"><h2>${secEsc(this._t("il_pick", { name }))}</h2><button class="x-close" data-act="cancel" aria-label="${this._e("cancel")}">${secMdi("mdi:close")}</button></div>` +
        `<label class="search">${secMdi("mdi:magnify")}<input type="search" data-search="rooms" value="${secEsc(d.query)}" placeholder="${this._e("il_search")}" aria-label="${this._e("il_search")}"></label>` +
        `<div class="list-pics"><button class="kind auto" data-act="il-pick" data-arg="" aria-pressed="${!d.pick}">${secMdi("mdi:auto-fix")}<span><b>${this._e("il_auto")}</b>${secEsc(why)}</span></button>` +
        `${families || `<p class="note">${this._e("il_none")}</p>`}</div>${end}`
      );
    }
  };
