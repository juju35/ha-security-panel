"""Security Panel: is everything closed? A sidebar panel for the alarm, locks, openings, cameras and detectors."""

from __future__ import annotations

from pathlib import Path

from homeassistant.components import frontend
from homeassistant.components.http import StaticPathConfig
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.helpers.typing import ConfigType

from .const import BADGE_URL, DOMAIN, HOUSES_URL, I18N_URL, PANEL_PATH, PANEL_URL, SIGNAL_CHANGED, VERSION
from .panel import async_register_commands, async_register_panel

CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)

# hass.data key: the badge's script is added once per run, whatever the entry reloads
DATA_BADGE = f"{DOMAIN}_badge"


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Serve the panel, its badge and its language files, and add its commands."""
    base = Path(__file__).parent / "frontend"
    await hass.http.async_register_static_paths(
        [
            StaticPathConfig(PANEL_URL, str(base / "security-panel.js"), True),
            StaticPathConfig(HOUSES_URL, str(base / "security-houses.js"), True),
            StaticPathConfig(BADGE_URL, str(base / "security-badge.js"), True),
            StaticPathConfig(I18N_URL, str(base / "i18n"), True),
        ]
    )
    async_register_commands(hass)
    return True


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Add the panel to the sidebar, and its count of open things."""
    await async_register_panel(hass, entry)
    entry.async_on_unload(entry.add_update_listener(_options_updated))
    if not hass.data.get(DATA_BADGE):
        hass.data[DATA_BADGE] = True
        frontend.add_extra_js_url(hass, f"{BADGE_URL}?v={VERSION}")
    return True


async def _options_updated(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Tell the panels already open to read what they watch again."""
    async_dispatcher_send(hass, SIGNAL_CHANGED)


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Remove the panel from the sidebar."""
    frontend.async_remove_panel(hass, PANEL_PATH)
    return True
