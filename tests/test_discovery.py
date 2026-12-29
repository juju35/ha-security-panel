"""What the panel finds: roles, kinds, names, areas, batteries, and what it leaves out."""

import pytest
from homeassistant.const import EntityCategory
from homeassistant.core import HomeAssistant
from homeassistant.helpers import area_registry as ar
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers import floor_registry as fr
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.security_panel.const import (
    CONF_ALARM,
    CONF_EXCLUDED,
    CONF_EXCLUDED_AREAS,
    CONF_EXCLUDED_FLOORS,
    CONF_EXCLUDED_INTEGRATIONS,
    CONF_SHUTTERS,
)
from custom_components.security_panel.discovery import async_inventory, async_platforms


@pytest.fixture
def add(hass: HomeAssistant):
    """Adds an entity: ``add("binary_sensor.x", device_class="door", device="Sensor", area="Kitchen")``."""
    entry = MockConfigEntry(domain="test")
    entry.add_to_hass(hass)

    def _add(
        entity_id: str, state: str = "off", *, device=None, area=None, platform="test", name=None, attrs=None, **kw
    ):
        domain, object_id = entity_id.split(".")
        device_id = None
        if device:
            dev = dr.async_get(hass).async_get_or_create(
                config_entry_id=entry.entry_id, identifiers={("test", device)}, name=device
            )
            if area:
                area_id = ar.async_get(hass).async_get_or_create(area).id
                dr.async_get(hass).async_update_device(dev.id, area_id=area_id)
            device_id = dev.id
        device_class = kw.pop("device_class", None)
        found = er.async_get(hass).async_get_or_create(
            domain,
            platform,
            object_id,
            suggested_object_id=object_id,
            config_entry=entry,
            device_id=device_id,
            original_device_class=device_class,
            **kw,
        )
        assert found.entity_id == entity_id
        attributes = {"friendly_name": name or object_id.replace("_", " ").capitalize(), **(attrs or {})}
        if device_class:
            attributes["device_class"] = device_class
        hass.states.async_set(entity_id, state, attributes)
        return found

    return _add


def _ids(items):
    return [i.get("entity") or i["camera"] for i in items]


async def test_roles_and_kinds(hass: HomeAssistant, add):
    add("alarm_control_panel.home", "disarmed")
    add("lock.front", "locked")
    add("person.alex", "home")
    add("camera.drive", "streaming")
    add("event.bell", "2026-01-01T00:00:00+00:00", device_class="doorbell")
    add("event.button", "2026-01-01T00:00:00+00:00", device_class="button")
    for cls in ["door", "window", "garage_door", "opening", "smoke", "carbon_monoxide", "gas", "moisture", "motion"]:
        add(f"binary_sensor.{cls}", device_class=cls)
    add("binary_sensor.plug", device_class="plug")
    add("cover.gate", "closed", device_class="gate")
    add("cover.blind", "open", device_class="blind")
    found = async_inventory(hass, {})
    assert {i["entity"]: i["kind"] for i in found["openings"]} == {
        "binary_sensor.door": "door",
        "binary_sensor.window": "window",
        "binary_sensor.garage_door": "garage",
        "binary_sensor.opening": "opening",
        "cover.gate": "gate",
    }
    assert {i["entity"]: i["kind"] for i in found["detectors"]} == {
        "binary_sensor.smoke": "smoke",
        "binary_sensor.carbon_monoxide": "co",
        "binary_sensor.gas": "gas",
        "binary_sensor.moisture": "leak",
        "binary_sensor.motion": "motion",
    }
    assert _ids(found["alarms"]) == ["alarm_control_panel.home"]
    assert _ids(found["locks"]) == ["lock.front"]
    assert _ids(found["people"]) == ["person.alex"]
    assert _ids(found["cameras"]) == ["camera.drive"]
    assert _ids(found["doorbells"]) == ["event.bell"]


async def test_name_area_and_battery_of_the_device(hass: HomeAssistant, add):
    add(
        "binary_sensor.kitchen_contact",
        device_class="window",
        device="Kitchen window",
        area="Kitchen",
        name="Kitchen window Door",
    )
    add(
        "sensor.kitchen_battery",
        "80",
        device_class="battery",
        device="Kitchen window",
        entity_category=EntityCategory.DIAGNOSTIC,
    )
    [item] = async_inventory(hass, {})["openings"]
    assert item == {
        "entity": "binary_sensor.kitchen_contact",
        "name": "Kitchen window",
        "area": "Kitchen",
        "kind": "window",
        "battery": "sensor.kitchen_battery",
    }


async def test_two_openings_of_one_device_keep_their_names(hass: HomeAssistant, add):
    add("binary_sensor.left", device_class="window", device="Bay", name="Bay left")
    add("binary_sensor.right", device_class="window", device="Bay", name="Bay right")
    assert [i["name"] for i in async_inventory(hass, {})["openings"]] == ["Bay left", "Bay right"]


async def test_left_out(hass: HomeAssistant, add):
    add("binary_sensor.hidden", device_class="door", hidden_by=er.RegistryEntryHider.USER)
    add("binary_sensor.diagnostic", device_class="opening", entity_category=EntityCategory.DIAGNOSTIC)
    add("binary_sensor.all_doors", device_class="door", attrs={"entity_id": ["binary_sensor.a"]})
    add("binary_sensor.chosen", device_class="door")
    add("binary_sensor.tamper", device_class="tamper", entity_category=EntityCategory.DIAGNOSTIC)
    found = async_inventory(hass, {CONF_EXCLUDED: ["binary_sensor.chosen"]})
    assert found["openings"] == []
    assert _ids(found["detectors"]) == ["binary_sensor.tamper"]


async def test_areas_and_floors_left_out(hass: HomeAssistant, add):
    """An entity's own area comes before its device's; a floor takes its areas with it."""
    areas = ar.async_get(hass)
    floor = fr.async_get(hass).async_create("Outbuildings").floor_id
    add("cover.garage", "closed", device_class="garage", device="Opener", area="Garage")
    add("camera.garage", "streaming", device="Garage camera", area="Garage")
    add("binary_sensor.kitchen", device_class="window", device="Kitchen window", area="Kitchen")
    add("binary_sensor.moved", device_class="door", device="Moved", area="Garage")
    add("binary_sensor.nowhere", device_class="door")
    garage, kitchen = areas.async_get_area_by_name("Garage").id, areas.async_get_area_by_name("Kitchen").id
    areas.async_update(garage, floor_id=floor)
    er.async_get(hass).async_update_entity("binary_sensor.moved", name="Moved", area_id=kitchen)
    for options in ({CONF_EXCLUDED_AREAS: [garage]}, {CONF_EXCLUDED_FLOORS: [floor]}):
        found = async_inventory(hass, options)
        assert set(_ids(found["openings"])) == {"binary_sensor.kitchen", "binary_sensor.moved", "binary_sensor.nowhere"}
        assert found["cameras"] == []


async def test_integrations_left_out(hass: HomeAssistant, add):
    add("lock.car", "unlocked", platform="car")
    add("binary_sensor.car_door", device_class="door", platform="car")
    add("camera.car", "idle", platform="car")
    # A name within another is another integration
    add("binary_sensor.door", device_class="door", platform="car_port")
    found = async_inventory(hass, {CONF_EXCLUDED_INTEGRATIONS: ["car"]})
    assert _ids(found["openings"]) == ["binary_sensor.door"]
    assert found["locks"] == found["cameras"] == []


async def test_camera_stays_when_frigate_is_left_out(hass: HomeAssistant, add):
    add("camera.garden", "streaming", device="Garden recorder", area="Garden", platform="frigate")
    add("camera.garden_native", "streaming", device="Garden camera", area="Garden")
    assert async_platforms(hass) == {"frigate", "test"}
    found = async_inventory(hass, {CONF_EXCLUDED_INTEGRATIONS: ["frigate"]})
    assert _ids(found["cameras"]) == ["camera.garden_native"]


async def test_integrations_offered_are_those_shown(hass: HomeAssistant, add):
    add("lock.front", "locked", platform="nuki")
    add("cover.shutter", "open", device_class="shutter", platform="blinds")
    add("event.backup", "unknown", platform="backup")
    add("binary_sensor.update", device_class="update", platform="router")
    assert async_platforms(hass) == {"nuki", "blinds"}


async def test_garage_opener_with_its_own_contact_is_one_opening(hass: HomeAssistant, add):
    add("cover.garage", "closed", device_class="garage", device="Opener")
    add("binary_sensor.garage_contact", device_class="garage_door", device="Opener")
    assert _ids(async_inventory(hass, {})["openings"]) == ["cover.garage"]


async def test_motion_of_a_camera_stays_on_its_image(hass: HomeAssistant, add):
    add("camera.garden", "streaming", device="Garden")
    add("binary_sensor.garden_motion", device_class="motion", device="Garden")
    add("binary_sensor.zone", device_class="occupancy", device="Zone", platform="frigate")
    add("binary_sensor.hall", device_class="motion", device="Hall")
    found = async_inventory(hass, {})
    assert _ids(found["detectors"]) == ["binary_sensor.hall"]
    assert found["cameras"][0]["motion"] == ["binary_sensor.garden_motion"]


async def test_options_shutters_and_main_alarm(hass: HomeAssistant, add):
    add("cover.shutter", "open", device_class="shutter")
    add("alarm_control_panel.a", "disarmed")
    add("alarm_control_panel.b", "disarmed")
    assert async_inventory(hass, {})["openings"] == []
    found = async_inventory(hass, {CONF_SHUTTERS: True, CONF_ALARM: "alarm_control_panel.b"})
    assert [i["kind"] for i in found["openings"]] == ["shutter"]
    assert _ids(found["alarms"]) == ["alarm_control_panel.b", "alarm_control_panel.a"]


async def test_unavailable_entity_keeps_its_place(hass: HomeAssistant, add):
    add("binary_sensor.door", device_class="door")
    hass.states.async_set("binary_sensor.door", "unavailable", {})
    assert _ids(async_inventory(hass, {})["openings"]) == ["binary_sensor.door"]


async def test_camera_streams_and_privacy(hass: HomeAssistant, add):
    """One entry per camera: its SD stream with it, its privacy switch and its pan and tilt buttons."""
    add("camera.salon_hd_stream", "streaming", device="Living room")
    add("camera.salon_sd_stream", "streaming", device="Living room")
    add("switch.salon_privacy", device="Living room", translation_key="privacy_mode")
    add("button.salon_gauche", "unknown", device="Living room", translation_key="move_left")
    [cam] = async_inventory(hass, {})["cameras"]
    assert cam["camera"] == "camera.salon_hd_stream"
    assert cam["sd"] == "camera.salon_sd_stream"
    assert cam["privacy"] == "switch.salon_privacy"
    assert cam["ptz"] == {"left": "button.salon_gauche"}


async def test_camera_of_two_integrations_is_one(hass: HomeAssistant, add):
    """A camera also read by the recorder of the home is listed once, with the native camera's controls."""
    add("camera.garden", "streaming", device="Garden recorder", area="Garden", platform="frigate")
    add("camera.garden_native", "streaming", device="Garden camera", area="Garden")
    add("switch.garden_privacy", device="Garden camera", translation_key="privacy")
    [cam] = async_inventory(hass, {})["cameras"]
    assert cam["camera"] == "camera.garden"
    assert cam["controls_from"] == "camera.garden_native"
    assert cam["privacy"] == "switch.garden_privacy"


async def test_streams_of_one_device(hass: HomeAssistant, add):
    for stream in ("clear", "balanced", "fluent", "snapshots_clear"):
        add(f"camera.yard_{stream}", "idle", device="Yard")
    [cam] = async_inventory(hass, {})["cameras"]
    assert (cam["camera"], cam["sd"]) == ("camera.yard_clear", "camera.yard_fluent")


async def test_reolink_doorbell_and_battery_camera(hass: HomeAssistant, add):
    add("camera.doorbell", "idle", device="Doorbell", platform="reolink")
    add("binary_sensor.doorbell_visitor", "off", device="Doorbell", platform="reolink", translation_key="visitor")
    add("camera.event_bell", "idle", device="EventBell")
    add("event.event_bell", "unknown", device="EventBell", device_class="doorbell")
    add("binary_sensor.event_bell_visitor", "off", device="EventBell", translation_key="visitor")
    add("camera.argus", "unavailable", device="Argus", platform="reolink")
    add("sensor.argus_battery", "18", device="Argus", platform="reolink", device_class="battery")
    add("binary_sensor.argus_sleep", "on", device="Argus", platform="reolink", translation_key="sleep")
    found = async_inventory(hass, {})
    assert [(d["entity"], d.get("kind")) for d in found["doorbells"]] == [
        ("binary_sensor.doorbell_visitor", "doorbell"),
        ("event.event_bell", None),
    ]
    argus = next(c for c in found["cameras"] if c["camera"] == "camera.argus")
    assert argus["battery"] == "sensor.argus_battery"
    assert argus["sleep"] == "binary_sensor.argus_sleep"
    doorbell = next(c for c in found["cameras"] if c["camera"] == "camera.doorbell")
    assert "battery" not in doorbell
    assert "sleep" not in doorbell


async def test_the_lenses_of_a_camera_stay_apart_each_with_its_streams(hass: HomeAssistant, add):
    """Both lenses of a dual lens camera on one device: the stream of one is not the SD stream of the other."""
    for lens in (0, 1):
        for stream in ("clear", "fluent"):
            add(f"camera.gate_{stream}_lens_{lens}", "idle", device="Gate")
    assert {cam["camera"]: cam["sd"] for cam in async_inventory(hass, {})["cameras"]} == {
        "camera.gate_clear_lens_0": "camera.gate_fluent_lens_0",
        "camera.gate_clear_lens_1": "camera.gate_fluent_lens_1",
    }


async def test_a_lens_takes_the_controls_and_the_area_of_its_camera(hass: HomeAssistant, add, monkeypatch):
    """Home Assistant 2026.12: a child device per lens, the rest on the camera's own device."""
    gate = add("switch.gate_privacy_mode", device="Gate", area="Garden", translation_key="privacy_mode").device_id
    add("camera.wide_lens", "idle", device="Wide lens")
    parent = property(lambda device: None if device.id == gate else gate)
    monkeypatch.setattr(dr.DeviceEntry, "parent_device_id", parent, raising=False)
    [cam] = async_inventory(hass, {})["cameras"]
    assert (cam["area"], cam["privacy"]) == ("Garden", "switch.gate_privacy_mode")


async def test_reolink_localized_streams_paired_by_translation_key(hass: HomeAssistant, add):
    """French Reolink E1 Zoom: Net / Fluide / Équilibré / Instantanés paired via translation_key."""
    for object_id, key in (
        ("salon_net", "main"),
        ("salon_fluide", "sub"),
        ("salon_equilibre", "ext"),
        ("salon_instantanes_net", "snapshots_main"),
    ):
        add(f"camera.{object_id}", "idle", device="Salon", platform="reolink", translation_key=key)
    [cam] = async_inventory(hass, {})["cameras"]
    assert (cam["camera"], cam["sd"]) == ("camera.salon_net", "camera.salon_fluide")


async def test_reolink_localized_dual_lens_streams_stay_apart(hass: HomeAssistant, add):
    """French Reolink TrackFlex: both lenses on one device carry lens_0 / lens_1 in translation_key."""
    for object_id, key in (
        ("jardin_net", "main_lens_0"),
        ("jardin_fluide", "sub_lens_0"),
        ("jardin_net_2", "main_lens_1"),
        ("jardin_fluide_2", "sub_lens_1"),
        ("jardin_instantanes_net", "snapshots_main_lens_0"),
    ):
        add(f"camera.{object_id}", "idle", device="Jardin", platform="reolink", translation_key=key)
    assert {cam["camera"]: cam["sd"] for cam in async_inventory(hass, {})["cameras"]} == {
        "camera.jardin_net": "camera.jardin_fluide",
        "camera.jardin_net_2": "camera.jardin_fluide_2",
    }


async def test_entity_id_ext_without_translation_key_is_not_a_stream_rank(hass: HomeAssistant, add):
    """French 'ext' (extérieur) in an entity_id must not be mistaken for Reolink's balanced 'ext' stream."""
    add("camera.nvr_jardin_ext", "idle", device="NVR", platform="synology_dsm")
    add("camera.nvr_salon_main", "idle", device="NVR", platform="synology_dsm")
    assert sorted(cam["camera"] for cam in async_inventory(hass, {})["cameras"]) == [
        "camera.nvr_jardin_ext",
        "camera.nvr_salon_main",
    ]


def test_streams_of_one_device_with_equal_ranks_or_shared_keys():
    from custom_components.security_panel.cameras import _pair_streams

    def paired(*cams):
        found = [{"camera": f"camera.{c}", "_device": "d", "_tkey": key, "sd": None} for c, key in cams]
        return {c["camera"]: c["sd"] for c in _pair_streams(found)}

    # ONVIF with four profiles: the two lightest have the same rank, it is still one camera
    assert paired(*((f"gate_profile{i}", None) for i in range(4))) == {"camera.gate_profile0": "camera.gate_profile3"}
    # Two cameras of one device with the same translation keys: their entity ids tell them apart
    assert paired(("gate_main", "main"), ("gate_sub", "sub"), ("yard_main", "main"), ("yard_sub", "sub")) == {
        "camera.gate_main": "camera.gate_sub",
        "camera.yard_main": "camera.yard_sub",
    }


async def test_reolink_guard_button_and_frigate_battery_sleep_fallback(hass: HomeAssistant, add):
    """Guard return button (localized) and battery/sleep inherited from Frigate's controls_from native camera."""
    add("camera.gate", "idle", device="Gate", platform="reolink", translation_key="main")
    add("button.gate_ptz_gauche", "unknown", device="Gate", platform="reolink", translation_key="ptz_left")
    add("button.gate_arret_ptz", "unknown", device="Gate", platform="reolink", translation_key="ptz_stop")
    add("button.gate_retour_veille", "unknown", device="Gate", platform="reolink", translation_key="guard_go_to")
    add("switch.gate_patrouille_ptz", "off", device="Gate", platform="reolink", translation_key="ptz_patrol")
    add("camera.argus", "unavailable", device="Argus", area="Garden", platform="reolink")
    add("sensor.argus_battery", "14", device="Argus", platform="reolink", device_class="battery")
    add("binary_sensor.argus_sleep", "on", device="Argus", platform="reolink", translation_key="sleep")
    add("camera.argus_frigate", "idle", device="ArgusFrigate", area="Garden", platform="frigate")
    found = async_inventory(hass, {})["cameras"]
    gate = next(c for c in found if c["camera"] == "camera.gate")
    assert gate["ptz"] == {
        "left": "button.gate_ptz_gauche",
        "stop": "button.gate_arret_ptz",
        "guard": "button.gate_retour_veille",
        "patrol": "switch.gate_patrouille_ptz",
    }
    frigate = next(c for c in found if c["camera"] == "camera.argus_frigate")
    assert frigate["controls_from"] == "camera.argus"
    assert frigate["battery"] == "sensor.argus_battery"
    assert frigate["sleep"] == "binary_sensor.argus_sleep"
