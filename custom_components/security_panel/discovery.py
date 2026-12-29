"""What there is to watch: the entities of the home, by role, from the registries and the states.

Nothing to list by hand: an alarm, a lock, a person, a camera or a doorbell is known by its domain, an opening or a
detector by its device class. Left out: disabled and hidden entities, diagnostic and configuration ones (but tampering,
which is one), groups (their members are already there), and what the options leave out: entities, areas, floors and
integrations.

Each item is ``{"entity", "name", "area", "kind"?, "battery"?}``; a camera carries its controls (``cameras.py``).
"""

from __future__ import annotations

from collections.abc import Iterable
from typing import Any

from homeassistant.core import HomeAssistant, State
from homeassistant.helpers import area_registry as ar
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er

from .cameras import discover
from .const import (
    CONF_ALARM,
    CONF_EXCLUDED,
    CONF_EXCLUDED_AREAS,
    CONF_EXCLUDED_FLOORS,
    CONF_EXCLUDED_INTEGRATIONS,
    CONF_SHUTTERS,
    DETECTORS,
    OPENING_COVERS,
    OPENING_SENSORS,
)

# Its zones and objects give dozens of occupancy sensors: its cameras already show what they detect
FRIGATE = "frigate"


class _Home:
    """The registries, and what they say of an entity."""

    def __init__(self, hass: HomeAssistant, options: dict[str, Any]) -> None:
        self.hass = hass
        self.excluded = set(options.get(CONF_EXCLUDED) or [])
        self.excluded_areas = set(options.get(CONF_EXCLUDED_AREAS) or [])
        self.excluded_floors = set(options.get(CONF_EXCLUDED_FLOORS) or [])
        self.excluded_integrations = set(options.get(CONF_EXCLUDED_INTEGRATIONS) or [])
        self.entities = er.async_get(hass)
        self.devices = dr.async_get(hass)
        self.areas = ar.async_get(hass)

    def device_id(self, entity_id: str) -> str | None:
        entry = self.entities.async_get(entity_id)
        return entry.device_id if entry else None

    def device_class(self, state: State) -> str | None:
        entry = self.entities.async_get(state.entity_id)
        # The registry too: an unavailable entity can lose the attribute, not its place in the panel
        found = (entry.device_class or entry.original_device_class) if entry else None
        return state.attributes.get("device_class") or found

    def watched(self, state: State) -> bool:
        """Whether an entity is one of the home's own: not hidden, not a setting of its device, not a group."""
        if isinstance(state.attributes.get("entity_id"), (list, tuple, set)):
            return False
        entry = self.entities.async_get(state.entity_id)
        if entry is None:
            return True
        if entry.hidden_by or entry.disabled_by or entry.platform == "group":
            return False
        return entry.entity_category is None or self.device_class(state) == "tamper"

    def left_out(self, entity_id: str) -> bool:
        """Whether the options leave an entity out: itself, its integration, its area or the floor of its area."""
        entry = self.entities.async_get(entity_id)
        if entity_id in self.excluded or (entry and entry.platform in self.excluded_integrations):
            return True
        area = self.area_entry(entity_id)
        return area is not None and (area.id in self.excluded_areas or area.floor_id in self.excluded_floors)

    def area_entry(self, entity_id: str) -> ar.AreaEntry | None:
        """The entity's own area, else its device's."""
        entry = self.entities.async_get(entity_id)
        device = self.devices.async_get(entry.device_id) if entry and entry.device_id else None
        area_id = (entry.area_id if entry else None) or (device.area_id if device else None)
        return self.areas.async_get_area(area_id) if area_id else None

    def area(self, entity_id: str) -> str | None:
        area = self.area_entry(entity_id)
        return area.name if area else None

    def battery(self, entity_id: str) -> str | None:
        """The battery sensor of the entity's device."""
        if not (device_id := self.device_id(entity_id)):
            return None
        for entry in er.async_entries_for_device(self.entities, device_id):
            if entry.domain == "sensor" and (entry.device_class or entry.original_device_class) == "battery":
                return entry.entity_id
        return None

    def item(self, state: State, kind: str | None = None) -> dict[str, Any]:
        out: dict[str, Any] = {"entity": state.entity_id, "name": state.name, "area": self.area(state.entity_id)}
        if kind:
            out["kind"] = kind
        if battery := self.battery(state.entity_id):
            out["battery"] = battery
        return out

    def short_names(self, items: list[dict[str, Any]]) -> None:
        """A sensor alone of its device in a list takes its name: "Kitchen window", not "Kitchen window Door"."""
        count: dict[str, int] = {}
        for item in items:
            if device_id := self.device_id(item["entity"]):
                count[device_id] = count.get(device_id, 0) + 1
        for item in items:
            entry = self.entities.async_get(item["entity"])
            if entry is None or entry.name or not entry.device_id or count[entry.device_id] > 1:
                continue
            device = self.devices.async_get(entry.device_id)
            if device and (name := device.name_by_user or device.name):
                item["name"] = name


def _sorted(items: Iterable[dict[str, Any]]) -> list[dict[str, Any]]:
    return sorted(items, key=lambda i: (i["area"] is None, (i["area"] or "").casefold(), i["name"].casefold()))


def async_inventory(hass: HomeAssistant, options: dict[str, Any]) -> dict[str, Any]:
    """Every entity of the panel, by role."""
    home = _Home(hass, options)

    def states(domain: str) -> list[State]:
        return [s for s in hass.states.async_all(domain) if home.watched(s) and not home.left_out(s.entity_id)]

    covers = {**OPENING_COVERS, **({"shutter": "shutter"} if options.get(CONF_SHUTTERS) else {})}
    openings = [
        home.item(state, kind) for state in states("cover") if (kind := covers.get(home.device_class(state) or ""))
    ]
    # A garage door opener with its own contact: the cover says as much, and closes it
    motorised = {device_id for item in openings if (device_id := home.device_id(item["entity"]))}
    cameras = [c for c in discover(hass, home.excluded_integrations) if not home.left_out(c["camera"])]
    for cam in cameras:
        if battery := home.battery(cam["camera"]) or (cam.get("controls_from") and home.battery(cam["controls_from"])):
            cam["battery"] = battery
    filmed = {device_id for cam in cameras if (device_id := home.device_id(cam["camera"]))}
    detectors = []
    for state in states("binary_sensor"):
        device_class = home.device_class(state) or ""
        device_id = home.device_id(state.entity_id)
        if (kind := OPENING_SENSORS.get(device_class)) and device_id not in motorised:
            openings.append(home.item(state, kind))
        elif kind := DETECTORS.get(device_class):
            entry = home.entities.async_get(state.entity_id)
            # A camera's own motion is shown on its image
            if kind == "motion" and (device_id in filmed or (entry and entry.platform == FRIGATE)):
                continue
            detectors.append(home.item(state, kind))
    home.short_names(openings)
    home.short_names(detectors)
    locks = [home.item(state) for state in states("lock")]
    alarms = _sorted(home.item(state) for state in states("alarm_control_panel"))
    alarms.sort(key=lambda a: a["entity"] != options.get(CONF_ALARM))
    event_doorbells = [home.item(s) for s in states("event") if home.device_class(s) == "doorbell"]
    doorbell_devices = {d for item in event_doorbells if (d := home.device_id(item["entity"]))}
    visitor_doorbells = [
        home.item(s, "doorbell")
        for s in states("binary_sensor")
        if (entry := home.entities.async_get(s.entity_id))
        and entry.translation_key == "visitor"
        and home.device_id(s.entity_id) not in doorbell_devices
    ]
    return {
        "alarms": alarms,
        "locks": _sorted(locks),
        "openings": _sorted(openings),
        "detectors": _sorted(detectors),
        "cameras": cameras,
        "doorbells": _sorted(event_doorbells + visitor_doorbells),
        "people": sorted((home.item(s) for s in states("person")), key=lambda p: p["name"].casefold()),
    }


def async_platforms(hass: HomeAssistant) -> set[str]:
    """The integrations of everything the panel can show, nothing left out: those the options offer to leave out."""
    entities = er.async_get(hass)
    found = async_inventory(hass, {CONF_SHUTTERS: True})
    # A Frigate camera is listed for the two: its own integration is behind "controls_from"
    ids = {i.get(key) for items in found.values() for i in items for key in ("entity", "camera", "controls_from")}
    return {entry.platform for entity_id in ids if entity_id and (entry := entities.async_get(entity_id))}
