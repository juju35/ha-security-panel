# Repository guide for agents

## Commits
- Write every commit message in **English**, following **Conventional Commits**:
  `type(scope): subject` — types: `feat`, `fix`, `chore`, `docs`, `style`, `refactor`,
  `perf`, `test`, `build`, `ci`, `revert`. Subject in imperative mood, lower case,
  no trailing period, ≤ 72 chars.
- Author identity must be **juju35** (`juju35 <julienstephan29@gmail.com>`), never an assistant identity.
- Messages are checked by **commitlint** (Conventional Commits) via the pre-commit
  `commit-msg` hook; run `pre-commit install` once so the hook is active locally.
- **External contributions**: add the contributor as a commit **co-author** (their GitHub
  noreply address) **only** when they supplied a patch/PR or a translation — never for a
  mere idea or feature issue.
- Keep history clean and linear: small, focused commits, one logical change each.
- `main` is protected by a ruleset: **squash-merge only**, the commit message is the PR
  **title + description** (not the commit list, so the screenshots bot's commits never
  reach `main`); tags follow a `v*` ruleset.

## Before opening a PR — run the checks locally
CI mirrors these; running them first avoids round-trips:
```sh
pre-commit run -a
vulture custom_components .vulture_whitelist.py --min-confidence 60
npx --yes jscpd@5.4.2 .
pytest
npm run check
node --test test/*.test.mjs
```

## Releasing — how it works here
A release follows **every `feat` or `fix` merge** on `main` (the squash title) whose version has no
tag yet; `ci`/`docs`/`test`/`chore`/`refactor` merges publish nothing. Other bumps (e.g. `perf`) wait
for the next feat/fix, or run the Release workflow by hand (`gh workflow run release.yml`). The notes
gather the CHANGELOG sections of every version since the previous tag.
**Never create a tag by hand.**

The `Version consistency` check (validate.yml) requires the **same version in every place**,
or the release fails.

Note: the version constant in the **panel JS is checked by the Release job too** — keep it in sync.

## Bumping the version
This is a **panel INTEGRATION** repo (no card). A bump is complete only when **every** file below
carries the new version, updated together in one commit:
1. `CHANGELOG.md` → add a "## X.Y.Z - YYYY-MM-DD" section at the top (`### Features` | `Fixes` | `Performance` | `Maintenance`).
2. `custom_components/security_panel/manifest.json` → `"version": "X.Y.Z"`.
3. `custom_components/security_panel/const.py` → `VERSION = "X.Y.Z"`.
4. `src/security-panel/core.js` → `SECURITY_PANEL_VERSION = "X.Y.Z"`.
5. `package.json` → `"version": "X.Y.Z"`.
6. `package-lock.json` → run `npm install` so its version matches (CI checks it).
- Bump rule: `fix` → patch, `feat` → minor, breaking change → major.
- **Bump only when what users install changes** (shipped code, translations, assets of the
  release). CI, workflows, tests, screenshots, README, lint config, CLAUDE.md: no bump, no
  CHANGELOG entry, no version in the title (e.g. `ci: …`, `docs: …`, `test: …`, `chore: …`).
- A change that waits for the next version goes under `## Unreleased` at the top of the changelog, without a
  bump; the next bump turns that heading into its own `## X.Y.Z - YYYY-MM-DD` section.
- A bumping PR/commit title carries the version in parentheses, e.g. `feat: new option (X.Y.Z)`.

## README layout
- Header order: H1, then the badge row, then the repo's **own logo** centered under the badges —
  `<p align="center"><img src=".../custom_components/security_panel/brand/icon.png" width="120"></p>`.
- **Brand logos**: right after the own logo, a centered `<p align="center">` row of the logos of the integrations named in
  `## Supported integrations` (`images/*.png`, `height="48"`), each linking to the brand site; the same at `width="16"` in the table.
  A dark logo is on a white tile, readable on a dark page.
- Keep image `width`/`height` bounded so it doesn't render oversized (HACS/Marketplace).
- The README is consumed by the **homeassistant-projects** showcase site at build — keep its
  structure intact. Keep the **Marketplace** install section (badge/button, "Settings →
  Marketplace → Add from link", `/local/community/` resources) and the **Buy Me a Coffee**
  link; the public description must not mention the author's city.

## Supported integrations
This builds on other Home Assistant integrations, so keep the `## Supported integrations` section (title verbatim) listing the HA integrations it works on top of, with a link to each.

## Source layout
- The panel is ES modules in `src/security-panel/` (entry `index.js`), the sidebar badge in `src/security-badge/`; `scripts/build-frontend.mjs` (`npm run build`) assembles each into one file of `custom_components/security_panel/frontend/`, **not committed** (gitignored): `npm test`, `npm run screenshots`, CI and the release build them.
- Modules share one scope, so top-level names stay unique across modules; a new module must be listed in `index.js`. `export` is kept only on the names `index.js` re-exports (what the tests use).
- `model.js` is the only reading of the states (what is open, the status, the plan, the badge); it imports nothing, as the badge assembles it too.
- `camera/` comes from ha-camera (tiles, players, pan & tilt, Frigate), with elements of its own (`sp-*`) so both can be installed together; `cameras.py` from its discovery. The repos stay independent: fixes are copied by hand, both ways.
- The pages are patched in place (`hcMorph`): an element with `data-keep` (a camera wall) is never redrawn, so its stream goes on.
- `discovery.py` works by domain and device class, never by integration.
- **Never say "closed" without knowing**: an entity unavailable, unknown or missing is `silent`.

## Translations
- English is the source. Keep every language in sync when a user-facing string changes.
- Languages to keep in sync: en, fr, de, es, it, nl, pt, pl, sr, sr-Latn, ro, da, sv, bg, ru, uk, hu, sk, cs, sl, lv, el (no Irish or Maltese).
- Integration strings: `custom_components/security_panel/translations/*.json` (all languages).
- Panel strings: English in `SECURITY_PANEL_EN` (`src/security-panel/core.js`), the others in `custom_components/security_panel/frontend/i18n/<lang>.json` (same keys and placeholders; tested).

## Screenshots — do not edit or commit them by hand
The Screenshots workflow regenerates them on the PR branch and commits them as the
`juju35-screenshots[bot]` GitHub App, so the PR checks re-run on that commit by themselves.
Comparison is exact: any decoded pixel that differs, even by one level, is a change. They are English, with light/dark twins, neutral/mock data, and never
real family names. **One GIF per distinct animation/state/variant** (not one per repo).
No capture that serves no purpose: every file in `screenshots/` is shown in the README, and the README shows only captures the scripts render — `scripts/check_screenshots.py` (pre-commit hook `screenshots-used`, run in CI) fails otherwise. A capture no longer shown is removed from the screenshot list and deleted; a new one is added to the README with its twin. Tests on `screenshots/` flag only orphan files, never a capture just listed and not rendered yet (the workflow commits it after the first push).

## Panel — UX & rendering
- Check rendering under **WebKit/Safari** (a `subgrid`-at-`:hover` bug has bitten before).
- Visual rework: **propose design options to choose from** before implementing.
- ha-* charter: night picture with a dark theme, no filled buttons, status pill, every value HTML-escaped (`secEsc`), links opened only for http(s) addresses.

## Conventions
- Prefer YAML over UI configuration; keep configurations minimal; test iteratively.
- Keep `ha-*` repos **independent**: no shared/factored code across repos — duplication is fine.
- English-only README and screenshots; mock/neutral data in any published screenshot.
- Call it the **Marketplace** (Home Assistant 2026.11), not HACS, in docs, issue comments
  and user replies.
- Reply to GitHub issues in the **language of the issue / reporter**, not French by default.
