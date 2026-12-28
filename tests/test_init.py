"""Setup, the config flow, the sidebar panel, the WebSocket commands and the diagnostics."""

import pytest
from homeassistant.auth.permissions import PolicyPermissions
from homeassistant.auth.permissions.models import PermissionLookup
from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er
from homeassistant.setup import async_setup_component
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.security_panel.const import (
    BADGE_URL,
    CONF_ADMIN_ONLY,
    CONF_ALARM,
    CONF_EXCLUDED,
    CONF_EXCLUDED_AREAS,
    CONF_EXCLUDED_FLOORS,
    CONF_EXCLUDED_INTEGRATIONS,
    CONF_OVERLAY_TIMEOUT,
    CONF_OVERVIEW_CAMERAS,
    CONF_RECORDINGS,
    CONF_SHUTTERS,
    DEFAULTS,
    DOMAIN,
    PANEL_ICON,
    PANEL_PATH,
    PANEL_URL,
    SOURCE_DEFAULTS,
    VERSION,
)
from custom_components.security_panel.diagnostics import async_get_config_entry_diagnostics


@pytest.fixture
async def entry(hass: HomeAssistant) -> MockConfigEntry:
    """The integration, set up in a home with a window and a lock."""
    assert await async_setup_component(hass, "http", {})
    hass.states.async_set("binary_sensor.window", "on", {"device_class": "window", "friendly_name": "Window"})
    hass.states.async_set("lock.door", "locked", {"friendly_name": "Door"})
    entry = MockConfigEntry(domain=DOMAIN, title="Security Panel", data={}, options={**DEFAULTS, **SOURCE_DEFAULTS})
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    return entry


async def test_config_flow_single_entry(hass: HomeAssistant):
    assert await async_setup_component(hass, "http", {})
    result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": "user"})
    assert result["type"] == "form"
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {CONF_ALARM: "alarm_control_panel.home", CONF_SHUTTERS: True}
    )
    assert result["type"] == "create_entry"
    assert result["options"] == {
        **DEFAULTS,
        **SOURCE_DEFAULTS,
        CONF_ALARM: "alarm_control_panel.home",
        CONF_SHUTTERS: True,
    }
    result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": "user"})
    assert result["type"] == "abort"
    assert result["reason"] == "single_instance_allowed"


async def test_options_flow_keeps_the_settings_and_clears_the_alarm(hass: HomeAssistant, entry: MockConfigEntry):
    hass.config_entries.async_update_entry(
        entry, options={**entry.options, "show_people": False, CONF_ALARM: "alarm_control_panel.home"}
    )
    result = await hass.config_entries.options.async_init(entry.entry_id)
    result = await hass.config_entries.options.async_configure(
        result["flow_id"], {CONF_SHUTTERS: False, CONF_EXCLUDED: ["lock.door"]}
    )
    assert result["type"] == "create_entry"
    assert entry.options["show_people"] is False
    assert entry.options[CONF_ALARM] == ""
    assert entry.options[CONF_EXCLUDED] == ["lock.door"]


async def test_options_flow_offers_the_integrations_by_name(hass: HomeAssistant, entry: MockConfigEntry):
    """One left out stays in the list once removed from Home Assistant, to be taken off it."""
    er.async_get(hass).async_get_or_create("lock", "demo", "back", suggested_object_id="back")
    hass.states.async_set("lock.back", "locked")
    hass.config_entries.async_update_entry(entry, options={**entry.options, CONF_EXCLUDED_INTEGRATIONS: ["gone"]})
    result = await hass.config_entries.options.async_init(entry.entry_id)
    field = result["data_schema"].schema[CONF_EXCLUDED_INTEGRATIONS]
    assert field.config["options"] == [{"value": "demo", "label": "Demo"}, {"value": "gone", "label": "gone"}]
    chosen = {CONF_EXCLUDED_AREAS: ["garage"], CONF_EXCLUDED_FLOORS: ["upstairs"], CONF_EXCLUDED_INTEGRATIONS: ["demo"]}
    result = await hass.config_entries.options.async_configure(result["flow_id"], {CONF_SHUTTERS: False, **chosen})
    assert result["type"] == "create_entry"
    assert {key: entry.options[key] for key in chosen} == chosen


async def test_panel_in_the_sidebar(hass: HomeAssistant, entry: MockConfigEntry, stub_frontend):
    panel = hass.data["frontend_panels"][PANEL_PATH]
    assert panel.sidebar_icon == PANEL_ICON
    assert panel.sidebar_title == "Security"
    assert panel.require_admin is False
    assert panel.config["_panel_custom"]["module_url"] == f"{PANEL_URL}?v={VERSION}"
    # The badge's script: once per run, also after a reload
    assert await hass.config_entries.async_reload(entry.entry_id)
    stub_frontend.assert_called_once_with(hass, f"{BADGE_URL}?v={VERSION}")
    assert await hass.config_entries.async_unload(entry.entry_id)
    assert PANEL_PATH not in hass.data["frontend_panels"]


async def test_sidebar_title_in_the_language_of_the_server(hass: HomeAssistant):
    hass.config.language = "fr"
    assert await async_setup_component(hass, "http", {})
    entry = MockConfigEntry(domain=DOMAIN, options={})
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    assert hass.data["frontend_panels"][PANEL_PATH].sidebar_title == "Sécurité"


async def test_inventory_and_settings(hass: HomeAssistant, entry: MockConfigEntry, hass_ws_client):
    client = await hass_ws_client(hass)
    await client.send_json_auto_id({"type": f"{DOMAIN}/inventory"})
    result = (await client.receive_json())["result"]
    assert [i["entity"] for i in result["openings"]] == ["binary_sensor.window"]
    assert [i["entity"] for i in result["locks"]] == ["lock.door"]
    assert result["settings"] == DEFAULTS

    await client.send_json_auto_id({"type": f"{DOMAIN}/update_settings", CONF_ADMIN_ONLY: True})
    result = (await client.receive_json())["result"]
    assert result["settings"] == {**DEFAULTS, CONF_ADMIN_ONLY: True}
    assert hass.data["frontend_panels"][PANEL_PATH].require_admin is True

    await client.send_json_auto_id({"type": f"{DOMAIN}/update_settings", "phone_header": "tall"})
    assert (await client.receive_json())["result"]["settings"]["phone_header"] == "tall"
    await client.send_json_auto_id({"type": f"{DOMAIN}/update_settings", "phone_header": "huge"})
    assert not (await client.receive_json())["success"]
    await client.send_json_auto_id({"type": f"{DOMAIN}/update_settings", "nope": True})
    assert not (await client.receive_json())["success"]


@pytest.mark.parametrize(
    ("cameras", "accepted"),
    [
        (["camera.a", "camera.b", "camera.c"], True),
        (["", "camera.b", ""], True),
        ([], True),
        (["camera.a", "camera.a"], False),
        (["camera.a", "camera.b", "camera.c", "camera.d"], False),
        (["lock.door"], False),
        (["<img src=x>"], False),
        ("camera.a", False),
    ],
)
async def test_cameras_of_the_overview(hass: HomeAssistant, entry: MockConfigEntry, hass_ws_client, cameras, accepted):
    """Three cameras at most, each one once; anything else is refused and changes nothing."""
    client = await hass_ws_client(hass)
    await client.send_json_auto_id({"type": f"{DOMAIN}/update_settings", CONF_OVERVIEW_CAMERAS: cameras})
    assert (await client.receive_json())["success"] is accepted
    assert entry.options[CONF_OVERVIEW_CAMERAS] == (cameras if accepted else [])


@pytest.mark.parametrize(
    ("setting", "value", "saved"),
    [
        ("overview_all", True, True),
        ("recordings_admin_only", True, True),
        ("people_admin_only", True, True),
        ("locks_at_home", True, True),
        ("overview_all", "yes", None),
        ("show_house", False, False),
        ("house", "chalet", "chalet"),
        ("house", "castle", None),
        ("house", "juju35", "juju35"),
        ("house_rooms", {"office": "gym"}, {"office": "gym"}),
        ("house_rooms", {}, {}),
        ("house_rooms", {"office": "castle"}, None),
        ("house_rooms", ["gym"], None),
        ("house_cars", {"garage": {"model": "renault-espace"}}, {"garage": {"model": "renault-espace"}}),
        ("house_cars", {"g": {"model": "bmw-x5", "paint": "#AA3322"}}, {"g": {"model": "bmw-x5", "paint": "#AA3322"}}),
        ("house_cars", {}, {}),
        ("house_cars", {"garage": {"model": "../x"}}, None),
        ("house_cars", {"garage": {"model": "bmw-x5", "paint": "red"}}, None),
        ("house_cars", {"garage": {"paint": "aa3322"}}, None),
        ("house_basement", {"office": True}, {"office": True}),
        ("house_basement", {"office": "outside"}, {"office": "outside"}),
        ("house_basement", {"office": "deep"}, None),
        ("house_order", ["office", "kitchen"], ["office", "kitchen"]),
        ("house_hidden", ["office"], ["office"]),
        ("house_hidden", "office", None),
        (CONF_OVERLAY_TIMEOUT, 5, 5),
        (CONF_OVERLAY_TIMEOUT, 7, None),
        ("frigate_player", "frigate", "frigate"),
        ("frigate_player", "vlc", None),
        ("frigate_sd_stream", " {camera}_low ", "{camera}_low"),
        ("frigate_sd_stream", "  ", "{camera}_sub"),
        ("frigate_sd_stream", "x" * 101, None),
        (CONF_RECORDINGS, {"camera.a": "/media/a", "camera.b": ""}, {"camera.a": "/media/a"}),
        (CONF_RECORDINGS, {"lock.door": "/media/a"}, None),
        (CONF_RECORDINGS, {"camera.a": "x" * 501}, None),
        (CONF_RECORDINGS, {"camera.a": 3}, None),
    ],
)
async def test_settings_of_the_cameras(
    hass: HomeAssistant, entry: MockConfigEntry, hass_ws_client, setting, value, saved
):
    client = await hass_ws_client(hass)
    await client.send_json_auto_id({"type": f"{DOMAIN}/update_settings", setting: value})
    assert (await client.receive_json())["success"] is (saved is not None)
    assert entry.options[setting] == (DEFAULTS[setting] if saved is None else saved)


async def test_open_panels_hear_of_the_options(hass: HomeAssistant, entry: MockConfigEntry, hass_ws_client):
    client = await hass_ws_client(hass)
    await client.send_json_auto_id({"type": f"{DOMAIN}/subscribe"})
    assert (await client.receive_json())["success"]
    hass.config_entries.async_update_entry(entry, options={**entry.options, CONF_EXCLUDED: ["lock.door"]})
    assert (await client.receive_json())["event"] == {}
    await client.send_json_auto_id({"type": f"{DOMAIN}/inventory"})
    assert (await client.receive_json())["result"]["locks"] == []


async def test_other_users(hass: HomeAssistant, entry: MockConfigEntry, hass_ws_client, hass_admin_user):
    """They see the entities they may see and change no setting; nothing at all when the panel is for administrators."""
    hass_admin_user.groups = []
    hass_admin_user.is_owner = False
    hass_admin_user._permissions = PolicyPermissions(
        {"entities": {"entity_ids": {"lock.door": True, "camera.garden": True}}}, PermissionLookup(None, None)
    )
    hass_admin_user.__dict__["permissions"] = hass_admin_user._permissions
    hass.config_entries.async_update_entry(
        entry,
        options={
            **entry.options,
            CONF_OVERVIEW_CAMERAS: ["camera.secret", "camera.garden"],
            CONF_RECORDINGS: {"camera.secret": "/media/secret", "camera.garden": "/media/garden"},
        },
    )
    client = await hass_ws_client(hass)
    await client.send_json_auto_id({"type": f"{DOMAIN}/inventory"})
    result = (await client.receive_json())["result"]
    assert [i["entity"] for i in result["locks"]] == ["lock.door"]
    assert result["openings"] == []
    # Nor the name of a camera chosen for the overview: its place only
    assert result["settings"][CONF_OVERVIEW_CAMERAS] == ["", "camera.garden"]
    assert result["settings"][CONF_RECORDINGS] == {"camera.garden": "/media/garden"}
    # Recordings for administrators only: no folder at all
    hass.config_entries.async_update_entry(entry, options={**entry.options, "recordings_admin_only": True})
    await client.send_json_auto_id({"type": f"{DOMAIN}/inventory"})
    assert (await client.receive_json())["result"]["settings"][CONF_RECORDINGS] == {}

    await client.send_json_auto_id({"type": f"{DOMAIN}/update_settings", CONF_ADMIN_ONLY: True})
    assert (await client.receive_json())["error"]["code"] == "unauthorized"

    hass.config_entries.async_update_entry(entry, options={**entry.options, CONF_ADMIN_ONLY: True})
    await client.send_json_auto_id({"type": f"{DOMAIN}/inventory"})
    assert (await client.receive_json())["error"]["code"] == "unauthorized"


async def test_commands_once_the_entry_is_removed(hass: HomeAssistant, entry: MockConfigEntry, hass_ws_client):
    client = await hass_ws_client(hass)
    await hass.config_entries.async_remove(entry.entry_id)
    for command in ("inventory", "update_settings"):
        await client.send_json_auto_id({"type": f"{DOMAIN}/{command}"})
        assert (await client.receive_json())["error"]["code"] == "not_found"


async def test_diagnostics_carry_no_name(hass: HomeAssistant, entry: MockConfigEntry):
    hass.config_entries.async_update_entry(
        entry,
        options={
            **entry.options,
            CONF_OVERVIEW_CAMERAS: ["camera.garden", "", ""],
            CONF_RECORDINGS: {"camera.garden": "/media/garden"},
        },
    )
    data = await async_get_config_entry_diagnostics(hass, entry)
    assert data["settings"][CONF_OVERVIEW_CAMERAS] == 1
    assert data["settings"][CONF_RECORDINGS] == 1
    assert "garden" not in str(data)
    assert data["found"]["openings"] == {"window": 1}
    assert data["found"]["locks"] == {"all": 1}
    assert "Window" not in str(data) and "lock.door" not in str(data)
