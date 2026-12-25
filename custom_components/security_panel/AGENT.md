# Security Panel Integration — Agent Context

## Purpose
Adds a **Security** panel to the sidebar: is everything closed? Alarm, locks, openings, cameras, detectors, people and the
latest activity, whatever the integrations behind them. It creates no entity.

## Architecture

```
custom_components/security_panel/
├── __init__.py        # Serves the files, registers the panel and the sidebar badge, tells open panels the options changed
├── panel.py           # Sidebar panel; websocket inventory / subscribe / update_settings
├── discovery.py       # What to watch, from the registries and the states: by domain and device class, never by integration
├── cameras.py         # Cameras and their controls (from ha-camera's discovery)
├── config_flow.py     # One entry; main alarm, shutters, entities, areas, floors and integrations left out (also in the options)
├── diagnostics.py     # Counts only: no name, no state
├── const.py           # Constants, VERSION, sidebar titles
├── translations/*.json / brand/
└── frontend/          # Assembled from src/ (not committed): security-panel.js, security-badge.js; i18n/<lang>.json is committed
```

## Rules
- `inventory` gives a user the entities they may read only, the cameras named in the settings (overview, recordings) included; `update_settings` is for administrators; `admin_only` refuses the others.
- `subscribe` says that the options changed, never what they hold.
- Never « closed » without knowing: unavailable, unknown or missing is silent. The alarm is armed once what was closed is known closed.
- Unlocking, opening and closing are confirmed first; a code is sent to Home Assistant and never kept.

## Release
The version is in `manifest.json`, `const.py`, `src/security-panel/core.js`, `package.json` and `package-lock.json`; see `CLAUDE.md`.
