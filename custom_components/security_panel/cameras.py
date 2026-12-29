"""Camera discovery: every camera of Home Assistant, as the camera entries of the panel's wall.

One entry per camera, not per stream: Tapo has no quality selector but two camera entities per camera, a
``*_hd_stream`` and a ``*_sd_stream``. The SD one is the HD camera's SD stream, which the wall pairs by itself
(its HD / SD switch), so only the HD one is listed. Disabled and hidden cameras
are left out. Each entry is named after its device (the entity's own name when it has one), and the list is
sorted by area, then by name.

Each entry also carries the controls found on the camera's device — privacy switch, pan and tilt buttons, motion
sensors — matched by their translation key (Tapo Cameras names its entities in the user's language:
``button.salon_gauche`` is ``move_left``) or by the end of their entity id (Tapo: Cameras Control), so they show in
the wall instead of being guessed by the browser.

Streams of one device: integrations that give a camera entity per stream (Reolink: Fluent, Balanced, Clear; UniFi
Protect: High, Medium, Low; ONVIF: a profile per stream, mainstream / substream) are listed once, the most detailed
stream as the camera and the lightest as its SD stream. Snapshot cameras (Reolink) are left out next to a stream.

Pan and tilt: ``move_<direction>`` buttons (Tapo) or ``ptz_<direction>`` buttons (Reolink, EZVIZ); with a
``ptz_stop`` button the camera moves until it is pressed (``ptz["stop"]``). Privacy: a privacy switch, else, for a
camera that can be turned off (Arlo, Netatmo), the camera itself (its on / off).

Frigate: its cameras (the Frigate integration) carry no privacy switch nor PTZ buttons, which stay on the camera's
own integration (Tapo…). A Frigate camera is paired with that native camera — the only one of its area, else the one
of its area with the same name — and is listed alone, with the native one's privacy switch and PTZ buttons
(``controls_from`` naming it). Frigate's Birdseye view is not a camera of the home and is left out.
"""

from __future__ import annotations

import re
import unicodedata
from collections.abc import Collection
from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.helpers import area_registry as ar
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er

CAMERA = "camera"
HD, SD = "_hd_stream", "_sd_stream"
PRIVACY_KEYS = ("privacy_mode", "privacy")
PTZ_DIRECTIONS = ("left", "right", "up", "down")
PTZ_PREFIXES = ("move", "ptz")
CAMERA_ON_OFF = 1  # CameraEntityFeature.ON_OFF
# Words of a stream camera's entity id and their detail: the most detailed one is the camera, the lightest its SD
STREAM_RANKS = {
    "clear": 3, "high": 3, "main": 3, "mainstream": 3, "hd": 3,
    "balanced": 2, "medium": 2,
    "fluent": 1, "low": 1, "sub": 1, "substream": 1, "sd": 1,
}  # fmt: skip
# Translation keys also carry "ext" (Reolink balanced), kept out of STREAM_RANKS so "*_ext" ids stay apart
STREAM_KEY_RANKS = {**STREAM_RANKS, "ext": 2}
SNAPSHOT = "snapshot"
SNAPSHOT_KEYS = ("snapshots_", "telephoto_snapshots_", "autotrack_snapshots_")
# Detections shown as the camera's motion badge: by translation key when the integration gives them (Tapo Cameras:
# motion and person, not vehicles or pets), else by device class
MOTION_KEYS = ("motion", "person")
MOTION_CLASSES = ("motion", "occupancy", "presence")
FRIGATE = "frigate"
BIRDSEYE = "birdseye"


def discover(hass: HomeAssistant, without: Collection[str] = ()) -> list[dict[str, Any]]:
    """The cameras: ``{"camera", "name", "area", "sd", "privacy", "ptz", "motion"}``.

    ``sd``: the SD stream it carries; ``privacy``: switch; ``ptz``: ``{direction: button}``; ``motion``: binary sensors.
    Each is None (or empty) when not found. A Frigate camera also has ``"frigate": True`` and, when paired with its
    native camera, ``controls_from``: that camera. ``without``: the integrations whose cameras are left out, before the
    pairing: a camera also read by Frigate stays, as its own integration's, when Frigate is left out.
    """
    entities = er.async_get(hass)
    devices = dr.async_get(hass)
    areas = ar.async_get(hass)

    ids: set[str] = set()
    for entry in entities.entities.values():
        if entry.domain == CAMERA and not entry.disabled_by and not entry.hidden_by and entry.platform not in without:
            ids.add(entry.entity_id)
    # Cameras without a registry entry (set up in YAML): only their state says they exist
    ids.update(eid for eid in hass.states.async_entity_ids(CAMERA) if entities.async_get(eid) is None)

    found = []
    for eid in ids:
        if eid.endswith(SD) and eid.removesuffix(SD) + HD in ids:
            continue  # the SD stream of a listed HD camera
        entry = entities.async_get(eid)
        frigate = entry is not None and entry.platform == FRIGATE
        if frigate and (eid.endswith(f"_{BIRDSEYE}") or BIRDSEYE in (entry.unique_id or "")):
            continue
        sd = eid.removesuffix(HD) + SD if eid.endswith(HD) else None
        device = devices.async_get(entry.device_id) if entry and entry.device_id else None
        # A lens of a dual lens camera (a child device) is where its camera is
        parent_id = getattr(device, "parent_device_id", None)
        parent = devices.async_get(parent_id) if parent_id else None
        area_id = (
            (entry.area_id if entry else None)
            or (device.area_id if device else None)
            or (parent.area_id if parent else None)
        )
        area = areas.async_get_area(area_id) if area_id else None
        controls = _controls(hass, entities, entry.device_id if entry else None)
        sleep = controls.pop("sleep")
        cam = {
            "camera": eid,
            "name": _name(hass, eid, entry, device),
            "area": area.name if area else None,
            "sd": sd if sd in ids else None,
            **controls,
        }
        if sleep:
            cam["sleep"] = sleep
        if frigate:
            cam["frigate"] = True
        elif cam["privacy"] is None and _supports_on_off(hass, eid):
            cam["privacy"] = eid  # turned off to hide it (Arlo, Netatmo)
        cam["_device"] = entry.device_id if entry else None
        cam["_tkey"] = entry.translation_key if entry else None
        found.append(cam)
    found = _pair_streams(found)
    found = _pair_frigate(hass, entities, found)
    for cam in found:
        cam.pop("_device", None)
        cam.pop("_tkey", None)
    return sorted(found, key=lambda cam: (cam["area"] is None, (cam["area"] or "").casefold(), cam["name"].casefold()))


def _supports_on_off(hass: HomeAssistant, entity_id: str) -> bool:
    state = hass.states.get(entity_id)
    return bool(state and int(state.attributes.get("supported_features") or 0) & CAMERA_ON_OFF)


def _is_snapshot(entity_id: str, translation_key: str | None = None) -> bool:
    return SNAPSHOT in entity_id or bool(translation_key and translation_key.startswith(SNAPSHOT_KEYS))


def stream_rank(entity_id: str, translation_key: str | None = None) -> int | None:
    """How detailed a stream camera is, from its translation key or entity id (3: main, 2: medium, 1: sub), else None.

    ONVIF profiles: the lower the profile number, the more detailed (profile 0 or 1 is the main stream).
    """
    if translation_key:
        tk_ranks = [STREAM_KEY_RANKS[w] for w in translation_key.split("_") if w in STREAM_KEY_RANKS]
        if tk_ranks:
            return max(tk_ranks)
    words = entity_id.split(".", 1)[-1].split("_")
    ranks = [STREAM_RANKS[w] for w in words if w in STREAM_RANKS]
    if ranks:
        return max(ranks)
    for i, w in enumerate(words):
        if not w.startswith("profile"):
            continue
        number = w.removeprefix("profile") or (words[i + 1] if i + 1 < len(words) else "")
        if number.isdigit():
            return max(1, 3 - int(number))
    return None


def stream_base(entity_id: str, translation_key: str | None = None) -> str:
    """A stream camera's key without its stream words: the streams of one camera share it (garden_clear and
    garden_fluent: garden; main_lens_0 and sub_lens_0: tk:lens_0), the channels of an NVR do not (main_gate,
    back_low_wall), nor the lenses of a camera (garden_clear_lens_0, garden_clear_lens_1)."""
    if translation_key:
        tk_words = translation_key.split("_")
        if any(w in STREAM_KEY_RANKS for w in tk_words):
            return "tk:" + "_".join(w for w in tk_words if w not in STREAM_KEY_RANKS)
    words = entity_id.split(".", 1)[-1].split("_")
    kept = [
        w
        for before, w in zip(["", *words], words, strict=False)
        if w not in STREAM_RANKS and not w.startswith("profile") and (not w.isdigit() or before == "lens")
    ]
    return "_".join(kept)


def _pair_streams(found: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """One entry per camera, or per lens, whose cameras are its streams: the most detailed one, the lightest as SD."""
    by_device: dict[str, list[dict[str, Any]]] = {}
    for cam in found:
        if cam["_device"] and not cam.get("frigate"):
            by_device.setdefault(cam["_device"], []).append(cam)
    drop: set[str] = set()
    for cams in by_device.values():
        if len(cams) < 2:
            continue
        streams = [c for c in cams if not _is_snapshot(c["camera"], c.get("_tkey"))]
        if streams and len(streams) < len(cams):
            drop.update(c["camera"] for c in cams if _is_snapshot(c["camera"], c.get("_tkey")))
        # A key two of them share (the cameras of an NVR on one device) tells nothing: their entity ids do
        keys = [k for c in streams if (k := c.get("_tkey")) and any(w in STREAM_KEY_RANKS for w in k.split("_"))]
        shared = len(set(keys)) < len(keys)
        keyed = [(None if shared else c.get("_tkey"), c) for c in streams]
        ranked = [(rank, key, c) for key, c in keyed if (rank := stream_rank(c["camera"], key)) is not None]
        if len(ranked) != len(streams):
            continue  # streams the ids do not tell apart
        # Cameras of their own (an NVR's channels, the lenses of a camera) share no name
        by_base: dict[str, list[tuple[int, dict[str, Any]]]] = {}
        for rank, key, cam in ranked:
            by_base.setdefault(stream_base(cam["camera"], key), []).append((rank, cam))
        for same in by_base.values():
            same.sort(key=lambda rc: -rc[0])
            best, lightest = same[0][1], same[-1][1]
            if same[0][0] == same[-1][0]:
                continue
            if not best["sd"]:
                best["sd"] = lightest["camera"]
            drop.update(c["camera"] for _, c in same[1:])
    return [cam for cam in found if cam["camera"] not in drop]


def _key(name: str) -> str:
    """A name compared without case, accents nor punctuation: "Séjour cam" and "sejour_cam" match."""
    plain = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "", plain.casefold())


def _native(cam: dict[str, Any], natives: list[dict[str, Any]]) -> dict[str, Any] | None:
    """The native camera of a Frigate camera: the only one of its area, else the one of its area with its name."""
    same_area = [n for n in natives if n["area"] == cam["area"]] if cam["area"] else []
    if len(same_area) == 1:
        return same_area[0]
    named = [n for n in (same_area or natives) if _key(n["name"]) == _key(cam["name"])]
    return named[0] if len(named) == 1 else None


def _pair_frigate(
    hass: HomeAssistant, entities: er.EntityRegistry, found: list[dict[str, Any]]
) -> list[dict[str, Any]]:
    """Each Frigate camera paired with its native camera, which leaves the list."""
    natives = [cam for cam in found if not cam.get("frigate")]
    taken: set[str] = set()
    drop: set[str] = set()
    for cam in found:
        if not cam.get("frigate"):
            continue
        native = _native(cam, [n for n in natives if n["camera"] not in taken])
        if native is None:
            continue
        taken.add(native["camera"])
        drop.add(native["camera"])
        # Privacy and PTZ from the native camera; motion from Frigate's detections, else the native camera's
        controls = _controls(hass, entities, native["_device"])
        cam["controls_from"] = native["camera"]
        cam["privacy"] = controls["privacy"]
        cam["ptz"] = controls["ptz"]
        cam["motion"] = cam["motion"] or controls["motion"]
        if controls["sleep"]:
            cam["sleep"] = controls["sleep"]
    return [cam for cam in found if cam["camera"] not in drop]


def _controls(hass: HomeAssistant, entities: er.EntityRegistry, device_id: str | None) -> dict[str, Any]:
    """Privacy switch, pan and tilt buttons and motion sensors of the camera's device."""
    if not device_id:
        return {"privacy": None, "ptz": None, "motion": [], "sleep": None}
    # A lens of a dual lens camera is a child device (Home Assistant 2026.12): the rest is on the camera's own
    device = dr.async_get(hass).async_get(device_id)
    parent_id = getattr(device, "parent_device_id", None)
    siblings = [
        e
        for own_id in (device_id, parent_id)
        if own_id
        for e in er.async_entries_for_device(entities, own_id)
        if not e.disabled_by and not e.hidden_by
    ]

    def find(domain: str, key: str) -> str | None:
        own = [e for e in siblings if e.domain == domain]
        match = next((e for e in own if e.translation_key == key), None) or next(
            (e for e in own if e.entity_id.endswith(f"_{key}")), None
        )
        return match.entity_id if match else None

    privacy = next((found for key in PRIVACY_KEYS if (found := find("switch", key))), None)
    ptz: dict[str, str] = {}
    for prefix in PTZ_PREFIXES:
        ptz = {d: found for d in PTZ_DIRECTIONS if (found := find("button", f"{prefix}_{d}"))}
        if ptz:
            if stop := find("button", f"{prefix}_stop"):
                ptz["stop"] = stop
            if guard := find("button", "guard_go_to"):
                ptz["guard"] = guard
            if patrol := find("switch", "ptz_patrol"):
                ptz["patrol"] = patrol
            break
    sensors = [e for e in siblings if e.domain == "binary_sensor"]
    motion = [e.entity_id for e in sensors if e.translation_key in MOTION_KEYS]
    if not motion:
        motion = [
            e.entity_id
            for e in sensors
            if (e.device_class or e.original_device_class) in MOTION_CLASSES
            or (not (e.device_class or e.original_device_class) and _state_class(hass, e.entity_id) in MOTION_CLASSES)
        ]
    return {"privacy": privacy, "ptz": ptz or None, "motion": sorted(motion), "sleep": find("binary_sensor", "sleep")}


def _state_class(hass: HomeAssistant, entity_id: str) -> str | None:
    state = hass.states.get(entity_id)
    return state.attributes.get("device_class") if state else None


def _name(hass: HomeAssistant, entity_id: str, entry: er.RegistryEntry | None, device: dr.DeviceEntry | None) -> str:
    """The name a person gave (entity, then device), else the device's, else the state's friendly name."""
    if entry and entry.name:
        return entry.name
    if device and (device.name_by_user or device.name):
        return device.name_by_user or device.name
    state = hass.states.get(entity_id)
    if state and state.attributes.get("friendly_name"):
        return state.attributes["friendly_name"]
    return entity_id.split(".", 1)[1].replace("_", " ").capitalize()
