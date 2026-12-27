// Renders the sidebar panel with the mock home and saves the README captures (stills, and the top bar's animations with
// ffmpeg). Usage: npm run screenshots (CHROMIUM_PATH=/path/to/chrome to use an installed browser; ONLY=<file> for one)
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import * as mdi from "@mdi/js";
import { chromium } from "playwright";
import { alarmo, areas, entities, filmed, floors, inventory, lens, lensEntities, many, mockWS, NOW, scenarios, states } from "./mock-states.mjs";
import { gifs, shots } from "./screenshot-shots.mjs";
import { writeIfChanged } from "./screenshot-write.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const panel = readFileSync(`${root}custom_components/security_panel/frontend/security-panel.js`, "utf8");
const houses = readFileSync(`${root}custom_components/security_panel/frontend/security-houses.js`, "utf8");
// The panel is an ES module: the page is served from a fake origin.
const ORIGIN = "http://ha.test";
// The top bar's animations: one turn of the halo, frozen frame by frame
const GIF_MS = 2400;
const GIF_FPS = 15;

const THEMES = {
  light: {
    "--primary-background-color": "#eef1f5",
    "--secondary-background-color": "#e5e8ee",
    "--card-background-color": "#ffffff",
    "--primary-text-color": "#1f2328",
    "--secondary-text-color": "#5b6470",
    "--divider-color": "rgba(0,0,0,.12)",
  },
  dark: {
    "--primary-background-color": "#111111",
    "--secondary-background-color": "#282828",
    "--card-background-color": "#1c1c1c",
    "--primary-text-color": "#e1e1e1",
    "--secondary-text-color": "#9b9b9b",
    "--divider-color": "rgba(225,225,225,.12)",
  },
};

// The icons the panel names, from Material Design Icons
const icons = {};
for (const [, name] of panel.matchAll(/mdi:([a-z0-9-]+)/g)) {
  const path = mdi[`mdi${name.replace(/(^|-)([a-z0-9])/g, (_m, _d, c) => c.toUpperCase())}`];
  if (path) icons[name] = path;
}

// Home Assistant's own elements: its icon, and its camera player showing the camera's picture.
const elements = `
const ICONS = ${JSON.stringify(icons)};
customElements.define("ha-icon", class extends HTMLElement {
  static get observedAttributes() { return ["icon"]; }
  connectedCallback() { this.attributeChangedCallback(); }
  attributeChangedCallback() {
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this.shadowRoot.innerHTML = '<style>:host{display:inline-flex;width:var(--mdc-icon-size,24px);height:var(--mdc-icon-size,24px)}</style><svg viewBox="0 0 24 24" style="width:100%;height:100%;fill:currentColor"><path d="' + (ICONS[(this.getAttribute("icon") || "").slice(4)] || "") + '"/></svg>';
  }
});
customElements.define("ha-camera-stream", class extends HTMLElement {
  get stateObj() { return this._st; }
  set stateObj(st) {
    this._st = st;
    this.style.background = st ? 'url("' + st.attributes.entity_picture + '") center / cover' : "";
    if (st) setTimeout(() => this.dispatchEvent(new CustomEvent("load", { bubbles: true, composed: true })));
  }
});`;

const pageHtml = (theme, width) => `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<style>
  :root { --primary-color: #03a9f4; ${Object.entries(THEMES[theme]).map(([k, v]) => `${k}:${v};`).join("")} }
  body { margin: 0; background: var(--primary-background-color); color: var(--primary-text-color); font-family: Roboto, "Segoe UI", Helvetica, Arial, sans-serif; width: ${width}px; }
</style></head><body><div id="root"></div></body></html>`;

// --disable-partial-raster: a repaint redraws whole tiles. With partial raster, only the changed area of a tile is
// redrawn over its previous content, so anti-aliased edges depended on the frames drawn before (CI timing).
const browser = await chromium.launch({ args: ["--disable-partial-raster"], ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}) });

const open = async (s) => {
  const page = await browser.newPage({ deviceScaleFactor: 2, timezoneId: "UTC", viewport: { width: s.width, height: s.height || 900 } });
  await page.clock.setFixedTime(NOW);
  page.on("pageerror", (err) => {
    console.error(`${s.file}: ${err.message}`);
    process.exitCode = 1;
  });
  await page.route(`${ORIGIN}/**`, (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/panel.js") return route.fulfill({ contentType: "text/javascript", body: panel });
    if (path === "/security_panel/security-houses.js") return route.fulfill({ contentType: "text/javascript", body: houses });
    return route.fulfill({ contentType: "text/html", body: pageHtml(s.theme, s.width) });
  });
  await page.exposeFunction("mockWS", (msg) => mockWS(msg, s.scenario));
  await page.goto(`${ORIGIN}/`);
  await page.addScriptTag({ content: elements });
  await page.addScriptTag({ url: "/panel.js", type: "module" });
  await page.evaluate(
    async ({ s, states, inventory, alarmo, home }) => {
      if (s.phone) inventory.settings.phone_header = s.phone;
      const answers = { "security_panel/inventory": inventory, ...alarmo, "camera/capabilities": { frontend_stream_types: ["hls"] } };
      await customElements.whenDefined("security-panel");
      const el = document.createElement("security-panel");
      el.panel = { url_path: "security-panel" };
      el.narrow = s.width < 600;
      el.route = { path: `/${s.tab}` };
      el.hass = {
        states,
        ...home,
        language: "en",
        locale: { language: "en", time_format: "24" },
        user: { is_admin: true },
        config: { components: s.plain ? [] : ["alarmo"] },
        themes: { darkMode: s.theme === "dark" },
        callWS: async (msg) => answers[msg.type] || (await window.mockWS(msg)) || {},
        callService: async () => {},
      };
      document.getElementById("root").appendChild(el);
    },
    { s, states: scenarios[s.scenario] || states, inventory: { filmed, lens, many }[s.scenario] || inventory, alarmo, home: { areas, floors, entities: s.scenario === "lens" ? { ...entities, ...lensEntities } : entities, devices: {} } },
  );
  await page.waitForTimeout(600);
  // The wall covers the page itself, as where the browser has no fullscreen
  await page.evaluate(() => {
    delete Element.prototype.requestFullscreen;
    delete Element.prototype.webkitRequestFullscreen;
  });
  for (const click of [s.click || []].flat()) {
    await page.locator("security-panel").locator(click).click();
    await page.waitForTimeout(s.wait || 200);
  }
  return page;
};

/** Every animation of the page (shadow roots included) stopped at `ms`. */
const freeze = (page, ms) =>
  page.evaluate((t) => {
    for (const a of document.getAnimations()) {
      a.pause();
      a.currentTime = t;
    }
  }, ms);

const wanted = (s) => !process.env.ONLY || s.file.startsWith(process.env.ONLY);
const said = (name, written) => console.log(`screenshots/${name}${written ? "" : " (unchanged)"}`);

for (const s of shots.filter(wanted)) {
  const page = await open(s);
  await freeze(page, 0);
  const height = s.height || Math.ceil((await page.locator("#root").boundingBox()).height);
  if (!s.height) await page.setViewportSize({ width: s.width, height });
  await page.waitForTimeout(150);
  await freeze(page, 0);
  const png = await page.screenshot({ clip: { x: 0, y: 0, width: s.width, height } });
  // Rewritten only when the pixels change: an identical picture never shows up as a modified file.
  said(`${s.file}.png`, writeIfChanged(`${root}screenshots/${s.file}.png`, png));
  await page.close();
}

for (const s of gifs.filter(wanted)) {
  const page = await open(s);
  const dir = mkdtempSync(join(tmpdir(), "banner-"));
  const frames = Math.round((GIF_MS / 1000) * GIF_FPS);
  for (let i = 0; i < frames; i++) {
    await freeze(page, (i * 1000) / GIF_FPS);
    writeFileSync(join(dir, `${String(i).padStart(3, "0")}.png`), await page.screenshot({ clip: { x: 0, y: 0, width: s.width, height: 90 } }));
  }
  const out = join(dir, "out.gif");
  execFileSync("ffmpeg", ["-loglevel", "error", "-framerate", String(GIF_FPS), "-i", join(dir, "%03d.png"), "-vf", "scale=1200:-1:flags=lanczos,split[a][b];[a]palettegen=stats_mode=full[p];[b][p]paletteuse=dither=none", "-loop", "0", out]);
  said(`${s.file}.gif`, writeIfChanged(`${root}screenshots/${s.file}.gif`, readFileSync(out)));
  rmSync(dir, { recursive: true, force: true });
  await page.close();
}

await browser.close();
