"""Diagnostics: the settings and what was found, by role and kind; no name, no area, no state."""

from __future__ import annotations

from collections import Counter
from typing import Any

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant

from .const import (
    CONF_ALARM,
    CONF_EXCLUDED,
    CONF_EXCLUDED_AREAS,
    CONF_EXCLUDED_FLOORS,
    CONF_EXCLUDED_INTEGRATIONS,
    CONF_OVERVIEW_CAMERAS,
    CONF_RECORDINGS,
    CONF_SHUTTERS,
    VERSION,
)
from .discovery import async_inventory
from .panel import settings, sources


async def async_get_config_entry_diagnostics(hass: HomeAssistant, entry: ConfigEntry) -> dict[str, Any]:
    """Return diagnostics for a config entry."""
    options = sources(entry)
    display = settings(entry)
    found = async_inventory(hass, options)
    return {
        "version": VERSION,
        "settings": {
            **display,
            CONF_OVERVIEW_CAMERAS: sum(map(bool, display[CONF_OVERVIEW_CAMERAS])),
            CONF_RECORDINGS: len(display[CONF_RECORDINGS]),
        },
        "alarm_chosen": bool(options[CONF_ALARM]),
        CONF_SHUTTERS: options[CONF_SHUTTERS],
        CONF_EXCLUDED: len(options[CONF_EXCLUDED]),
        CONF_EXCLUDED_AREAS: len(options[CONF_EXCLUDED_AREAS]),
        CONF_EXCLUDED_FLOORS: len(options[CONF_EXCLUDED_FLOORS]),
        CONF_EXCLUDED_INTEGRATIONS: options[CONF_EXCLUDED_INTEGRATIONS],
        "found": {role: dict(Counter(i.get("kind", "all") for i in items)) for role, items in found.items()},
    }
