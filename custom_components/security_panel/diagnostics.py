"""Diagnostics: the settings and what was found, by role and kind; no name, no area, no state."""

from __future__ import annotations

from collections import Counter
from typing import Any

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant

from .const import CONF_ALARM, CONF_EXCLUDED, CONF_SHUTTERS, VERSION
from .discovery import async_inventory
from .panel import settings, sources


async def async_get_config_entry_diagnostics(hass: HomeAssistant, entry: ConfigEntry) -> dict[str, Any]:
    """Return diagnostics for a config entry."""
    options = sources(entry)
    found = async_inventory(hass, options)
    return {
        "version": VERSION,
        "settings": settings(entry),
        "alarm_chosen": bool(options[CONF_ALARM]),
        CONF_SHUTTERS: options[CONF_SHUTTERS],
        CONF_EXCLUDED: len(options[CONF_EXCLUDED]),
        "found": {role: dict(Counter(i.get("kind", "all") for i in items)) for role, items in found.items()},
    }
