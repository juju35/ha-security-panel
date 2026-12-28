"""Sidebar panel and its WebSocket commands.

The panel (``frontend/security-panel.js``) reads the states of Home Assistant's entities and acts through their own
actions, so it only needs:

- ``security_panel/inventory``: which entity is what (``discovery.py``) and the settings, for every user — only the
  entities this user may see — or for administrators only when the panel is (``admin_only``);
- ``security_panel/subscribe``: an event each time the options change, for an open panel to read its inventory again;
- ``security_panel/update_settings``: the settings (options of the entry), for administrators.
"""

from __future__ import annotations

from typing import Any

import voluptuous as vol
from homeassistant.auth.permissions.const import POLICY_READ
from homeassistant.components import frontend, panel_custom, websocket_api
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import Unauthorized
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.dispatcher import async_dispatcher_connect

from .const import (
    CONF_ADMIN_ONLY,
    CONF_FRIGATE_PLAYER,
    CONF_FRIGATE_SD_STREAM,
    CONF_HOUSE,
    CONF_HOUSE_BASEMENT,
    CONF_HOUSE_CARS,
    CONF_HOUSE_HIDDEN,
    CONF_HOUSE_ORDER,
    CONF_HOUSE_ROOMS,
    CONF_OVERLAY_TIMEOUT,
    CONF_OVERVIEW_CAMERAS,
    CONF_PHONE_HEADER,
    CONF_RECORDINGS,
    CONF_RECORDINGS_ADMIN,
    DEFAULT_FRIGATE_SD_STREAM,
    DEFAULTS,
    DOMAIN,
    FRIGATE_PLAYERS,
    HOUSES,
    ILLUSTRATIONS,
    OVERLAY_TIMEOUTS,
    OVERVIEW_PLACES,
    PANEL_ICON,
    PANEL_PATH,
    PANEL_URL,
    PHONE_HEADERS,
    SIGNAL_CHANGED,
    SOURCE_DEFAULTS,
    TITLES,
    VERSION,
)
from .discovery import async_inventory


def settings(entry: ConfigEntry) -> dict[str, Any]:
    """The settings of the panel, defaults filled in."""
    return {key: entry.options.get(key, default) for key, default in DEFAULTS.items()}


def sources(entry: ConfigEntry) -> dict[str, Any]:
    """The options that say what is watched, defaults filled in."""
    return {key: entry.options.get(key, default) for key, default in SOURCE_DEFAULTS.items()}


# The settings that are not a switch, and what each one accepts
_ACCEPTED = {
    CONF_HOUSE: vol.In(HOUSES),
    CONF_HOUSE_ROOMS: {str: vol.In(ILLUSTRATIONS)},
    CONF_HOUSE_CARS: {
        str: {
            vol.Required("model"): vol.All(str, vol.Length(max=80), vol.Match(r"[a-z0-9]+(-[a-z0-9]+)*\Z")),
            vol.Optional("paint"): vol.All(str, vol.Match(r"#?[0-9a-fA-F]{6}\Z")),
        }
    },
    CONF_HOUSE_BASEMENT: {str: vol.Any(bool, "outside")},
    CONF_HOUSE_ORDER: [str],
    CONF_HOUSE_HIDDEN: [str],
    CONF_PHONE_HEADER: vol.In(PHONE_HEADERS),
    CONF_OVERLAY_TIMEOUT: vol.In(OVERLAY_TIMEOUTS),
    CONF_FRIGATE_PLAYER: vol.In(FRIGATE_PLAYERS),
    # Emptied: back to the default
    CONF_FRIGATE_SD_STREAM: vol.All(
        str, vol.Length(max=100), lambda stream: stream.strip() or DEFAULT_FRIGATE_SD_STREAM
    ),
    # An empty folder is dropped
    CONF_RECORDINGS: vol.All(
        {cv.entity_domain("camera"): vol.All(str, vol.Length(max=500))},
        lambda folders: {camera: folder for camera, folder in folders.items() if folder},
    ),
}


def _each_once(cameras: list[str]) -> list[str]:
    """A camera has one place at most; several places may be left to the panel ("")."""
    chosen = [camera for camera in cameras if camera]
    if len(chosen) != len(set(chosen)):
        raise vol.Invalid("a camera is chosen twice")
    return cameras


def _entry(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> ConfigEntry | None:
    """The entry; without one (removed, disabled), the command is answered here."""
    entry = next(iter(hass.config_entries.async_loaded_entries(DOMAIN)), None)
    if entry is None:
        connection.send_error(msg["id"], websocket_api.ERR_NOT_FOUND, "Security Panel is not set up")
    return entry


def sidebar_title(hass: HomeAssistant) -> str:
    """ "Security" in the server's language."""
    language = hass.config.language or "en"
    return TITLES.get(language) or TITLES.get(language.split("-")[0], TITLES["en"])


async def async_register_panel(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Add Security to the sidebar, for every user unless it is for administrators only."""
    await panel_custom.async_register_panel(
        hass,
        frontend_url_path=PANEL_PATH,
        webcomponent_name="security-panel",
        sidebar_title=sidebar_title(hass),
        sidebar_icon=PANEL_ICON,
        module_url=f"{PANEL_URL}?v={VERSION}",
        require_admin=settings(entry)[CONF_ADMIN_ONLY],
        config={"version": VERSION},
    )


@callback
def async_register_commands(hass: HomeAssistant) -> None:
    """The panel's WebSocket commands, registered once per start."""
    websocket_api.async_register_command(hass, _ws_inventory)
    websocket_api.async_register_command(hass, _ws_subscribe)
    websocket_api.async_register_command(hass, _ws_update_settings)


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/inventory"})
@callback
def _ws_inventory(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    if (entry := _entry(hass, connection, msg)) is None:
        return
    current = settings(entry)
    if current[CONF_ADMIN_ONLY] and not connection.user.is_admin:
        raise Unauthorized
    may_read = connection.user.permissions.check_entity
    inventory = {
        role: [i for i in items if may_read(i.get("entity") or i["camera"], POLICY_READ)]
        for role, items in async_inventory(hass, sources(entry)).items()
    }
    # The settings that name cameras, too: a place whose camera this user may not see is left to the panel
    chosen = [c if c and may_read(c, POLICY_READ) else "" for c in current[CONF_OVERVIEW_CAMERAS]]
    hidden = current[CONF_RECORDINGS_ADMIN] and not connection.user.is_admin
    folders = {} if hidden else {c: path for c, path in current[CONF_RECORDINGS].items() if may_read(c, POLICY_READ)}
    seen = {**current, CONF_OVERVIEW_CAMERAS: chosen, CONF_RECORDINGS: folders}
    connection.send_result(msg["id"], {**inventory, "settings": seen})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/subscribe"})
@callback
def _ws_subscribe(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    """Nothing but the fact that the options changed: what is in them is for ``inventory`` to say, or refuse."""

    @callback
    def changed() -> None:
        connection.send_message(websocket_api.event_message(msg["id"], {}))

    connection.subscriptions[msg["id"]] = async_dispatcher_connect(hass, SIGNAL_CHANGED, changed)
    connection.send_result(msg["id"])


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/update_settings",
        **{vol.Optional(key): bool for key in DEFAULTS if key not in (*_ACCEPTED, CONF_OVERVIEW_CAMERAS)},
        **{vol.Optional(key): accepted for key, accepted in _ACCEPTED.items()},
        vol.Optional(CONF_OVERVIEW_CAMERAS): vol.All(
            [vol.Any("", cv.entity_domain("camera"))], vol.Length(max=OVERVIEW_PLACES), _each_once
        ),
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def _ws_update_settings(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    if (entry := _entry(hass, connection, msg)) is None:
        return
    current = settings(entry)
    updated = {**current, **{key: msg[key] for key in DEFAULTS if key in msg}}
    if updated != current:
        hass.config_entries.async_update_entry(entry, options={**entry.options, **updated})
        if updated[CONF_ADMIN_ONLY] != current[CONF_ADMIN_ONLY]:
            # Who may open the panel is in its registration: registered again with it
            frontend.async_remove_panel(hass, PANEL_PATH)
            await async_register_panel(hass, entry)
    connection.send_result(msg["id"], {"settings": updated})
