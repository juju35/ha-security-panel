"""Config flow: one entry; the main alarm, the roller shutters and the entities left out (also in the options)."""

from __future__ import annotations

from typing import Any

import voluptuous as vol
from homeassistant.config_entries import ConfigEntry, ConfigFlow, ConfigFlowResult, OptionsFlow
from homeassistant.core import callback
from homeassistant.helpers import selector

from .const import (
    CONF_ALARM,
    CONF_EXCLUDED,
    CONF_EXCLUDED_AREAS,
    CONF_EXCLUDED_INTEGRATIONS,
    CONF_SHUTTERS,
    DEFAULTS,
    DOMAIN,
    SOURCE_DEFAULTS,
)

EXCLUDABLE = ["alarm_control_panel", "binary_sensor", "camera", "cover", "event", "lock", "person"]


def _schema(current: dict[str, Any]) -> vol.Schema:
    values = {**SOURCE_DEFAULTS, **current}
    # Pre-filled with the current alarm, which may still be cleared
    alarm = {"suggested_value": values[CONF_ALARM]} if values[CONF_ALARM] else {}
    return vol.Schema(
        {
            vol.Optional(CONF_ALARM, description=alarm): selector.EntitySelector(
                selector.EntitySelectorConfig(domain="alarm_control_panel")
            ),
            vol.Required(CONF_SHUTTERS, default=values[CONF_SHUTTERS]): selector.BooleanSelector(),
            vol.Optional(CONF_EXCLUDED, default=list(values[CONF_EXCLUDED])): selector.EntitySelector(
                selector.EntitySelectorConfig(domain=EXCLUDABLE, multiple=True)
            ),
            vol.Optional(CONF_EXCLUDED_AREAS, default=values[CONF_EXCLUDED_AREAS]): selector.EntitySelector(
                selector.EntitySelectorConfig(domain="area", multiple=True)
            ),
            vol.Optional(CONF_EXCLUDED_INTEGRATIONS, default=values[CONF_EXCLUDED_INTEGRATIONS]): selector.EntitySelector(
                selector.EntitySelectorConfig(domain="integration", multiple=True)
            ),
        }
    )


class SecurityPanelConfigFlow(ConfigFlow, domain=DOMAIN):
    """Add the panel to the sidebar."""

    VERSION = 1

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        if user_input is not None:
            options = {**DEFAULTS, **SOURCE_DEFAULTS, **user_input}
            return self.async_create_entry(title="Security Panel", data={}, options=options)
        return self.async_show_form(step_id="user", data_schema=_schema({}))

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: ConfigEntry) -> OptionsFlow:
        return SecurityPanelOptionsFlow()


class SecurityPanelOptionsFlow(OptionsFlow):
    """Change what is watched; the display settings stay in the panel."""

    async def async_step_init(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        if user_input is not None:
            return self.async_create_entry(data={**self.config_entry.options, **SOURCE_DEFAULTS, **user_input})
        return self.async_show_form(step_id="init", data_schema=_schema(dict(self.config_entry.options)))
