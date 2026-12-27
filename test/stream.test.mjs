// The streams of the cameras (#33), in Chromium with stand-ins for Home Assistant's players (skipped without Chromium).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, test } from "node:test";

const { chromium } = await import("playwright").catch(() => ({}));
const browser = await chromium?.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}).catch(() => null);
after(() => browser?.close());
const skip = !browser && "no Chromium";
const js = readFileSync(new URL("../custom_components/security_panel/frontend/security-panel.js", import.meta.url), "utf8");

const open = async () => {
  const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
  await page.clock.install();
  await page.route("http://panel.test/**", (route) =>
    new URL(route.request().url()).pathname === "/panel.js"
      ? route.fulfill({ contentType: "text/javascript", body: js })
      : route.fulfill({ contentType: "text/html", body: "<!doctype html><body></body>" }),
  );
  await page.goto("http://panel.test/");
  await page.evaluate(() => {
    for (const tag of ["ha-camera-stream", "ha-web-rtc-player", "ha-hls-player", "ha-icon"]) customElements.define(tag, class extends HTMLElement {});
    window.hass = {
      states: {},
      entities: {},
      devices: {},
      language: "en",
      callWS: async () => ({ frontend_stream_types: ["hls", "web_rtc"] }),
    };
    window.cam = (id) => ({ entity_id: id, state: "idle", attributes: { supported_features: 2 } });
    window.says = (el, hasVideo) => el.dispatchEvent(new CustomEvent("streams", { detail: { hasAudio: false, hasVideo }, bubbles: true, composed: true }));
  });
  await page.addScriptTag({ url: "/panel.js", type: "module" });
  await page.evaluate(() => customElements.whenDefined("sp-camera-wall"));
  return page;
};

test("a WebRTC that fails: HLS alone, then WebRTC tried behind it, which takes over once it plays", { skip }, async () => {
  const page = await open();
  const tags = () => page.evaluate(() => [...window.el.children].map((c) => c.localName));
  await page.evaluate(async () => {
    window.el = document.createElement("sp-camera-stream");
    el.muted = true;
    el.hass = hass;
    document.body.append(el);
    el.stateObj = cam("camera.a");
    await new Promise((r) => queueMicrotask(r));
  });
  await page.waitForFunction(() => window.el.children.length);
  assert.deepEqual(await tags(), ["ha-web-rtc-player"]);
  await page.evaluate(() => says(el.firstChild, false));
  assert.deepEqual(await tags(), ["ha-hls-player"], "one session, not Home Assistant's two");
  // Off screen and back: HLS at once, no wait for a WebRTC that has just failed
  await page.evaluate(() => {
    el.stateObj = undefined;
    window.empty = el.children.length;
    el.stateObj = cam("camera.a");
  });
  assert.equal(await page.evaluate(() => window.empty), 0);
  assert.deepEqual(await tags(), ["ha-hls-player"]);
  // A minute later, a trial behind the picture; it fails: the HLS was never touched
  await page.evaluate(() => (window.hls = el.firstChild));
  await page.clock.runFor(61000);
  assert.deepEqual(await tags(), ["ha-hls-player", "ha-web-rtc-player"]);
  assert.equal(await page.evaluate(() => el.lastChild.style.opacity), "0");
  await page.evaluate(() => says(el.lastChild, false));
  assert.deepEqual(await tags(), ["ha-hls-player"]);
  // Off screen and back long after the failure: still HLS at once
  await page.clock.runFor(200000);
  await page.evaluate(() => {
    el.stateObj = undefined;
    el.stateObj = cam("camera.a");
    window.hls = el.firstChild;
  });
  assert.deepEqual(await tags(), ["ha-hls-player"]);
  // Not while the camera is listened to
  await page.evaluate(() => (el.muted = false));
  await page.clock.runFor(301000);
  assert.deepEqual(await tags(), ["ha-hls-player"]);
  await page.evaluate(() => (el.muted = true));
  await page.clock.runFor(61000);
  assert.equal(await page.evaluate(() => el.firstChild === hls), true);
  await page.evaluate(() => says(el.lastChild, true));
  assert.deepEqual(await tags(), ["ha-web-rtc-player"]);
  assert.deepEqual(await page.evaluate(() => [el.kind, el.firstChild.style.opacity]), ["webrtc", ""]);
  // HLS fails too: Home Assistant's player, which ends with MJPEG
  await page.evaluate(() => {
    says(el.firstChild, false);
    says(el.firstChild, false);
  });
  assert.deepEqual(await tags(), ["ha-camera-stream"]);
  // Taken off the page: no trial left behind
  await page.evaluate(() => el.remove());
  await page.close();
});

test("a camera that does not stand a second session: HLS again alone, no more trial", { skip }, async () => {
  const page = await open();
  const tags = () => page.evaluate(() => [...window.el.children].map((c) => c.localName));
  await page.evaluate(() => {
    window.el = document.createElement("sp-camera-stream");
    el.muted = true;
    el.hass = hass;
    document.body.append(el);
    el.stateObj = cam("camera.a");
  });
  await page.waitForFunction(() => window.el.children.length);
  await page.evaluate(() => says(el.firstChild, false));
  await page.clock.runFor(61000);
  assert.deepEqual(await tags(), ["ha-hls-player", "ha-web-rtc-player"]);
  await page.evaluate(() => {
    window.hls = el.firstChild;
    says(hls, false);
  });
  assert.deepEqual(await tags(), ["ha-hls-player"]);
  assert.equal(await page.evaluate(() => el.firstChild !== hls), true, "a new session");
  await page.clock.runFor(2000000);
  assert.deepEqual(await tags(), ["ha-hls-player"]);
  // Off screen and back: WebRTC gets its chance, alone
  await page.evaluate(() => {
    el.stateObj = undefined;
    el.stateObj = cam("camera.a");
  });
  assert.deepEqual(await tags(), ["ha-web-rtc-player"]);
  await page.close();
});

test("a camera scrolled off screen stops alone, and plays again when it comes back; not the one listened to", { skip }, async () => {
  const page = await open();
  await page.evaluate(() => {
    const ids = Array.from({ length: 8 }, (_, i) => `camera.c${i}`);
    hass.states = Object.fromEntries(ids.map((id) => [id, cam(id)]));
    window.el = document.createElement("sp-camera-wall");
    el.setConfig({ cameras: ids, columns: 1 });
    document.body.append(el);
    el.hass = hass;
    window.playing = () => [...el.shadowRoot.querySelectorAll("sp-camera-stream")].map((s) => (s.stateObj ? 1 : 0)).join("");
  });
  const playing = async () => {
    await page.waitForTimeout(150);
    return page.evaluate(() => window.playing());
  };
  const top = await playing();
  assert.match(top, /^1+0+$/, "the first ones only");
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  assert.match(await playing(), /^1.*1$/, "a mere scroll past cuts nothing");
  await page.clock.runFor(3500);
  assert.match(await playing(), /^0+1+$/);
  await page.evaluate(() => scrollTo(0, 0));
  assert.match(await playing(), /^1/);
  await page.evaluate(() => (el.shadowRoot.querySelector("sp-camera-stream").muted = false));
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await playing();
  await page.clock.runFor(3500);
  assert.match(await playing(), /^10+1+$/, "the one listened to plays on");
  // The sound goes to another camera: the first one stops
  await page.evaluate(() => el._toggleSound([...el._tiles.values()].at(-1)));
  assert.match(await playing(), /^0+1+$/);
  // Taken off the page and put back: the ones off screen are not started again
  const started = await page.evaluate(() => {
    el.remove();
    document.body.append(el);
    return window.playing();
  });
  assert.match(started, /^0/);
  await page.close();
});

test("a Frigate stream taken off the page and put back plays on: a picture that came is no failure", { skip }, async () => {
  const page = await open();
  await page.evaluate(() => {
    window.RTCPeerConnection = class {
      addTransceiver() {}
      close() {}
    };
    window.WebSocket = class {
      close() {}
    };
    hass.callWS = async () => ({ path: "/signed" });
    window.failed = 0;
    document.addEventListener("sp-frigate-failed", () => window.failed++);
    window.el = document.createElement("sp-frigate-player");
    el.source = { key: "k", path: "/api/frigate/webrtc/api/ws", stream: "garden_sub" };
    el.hass = hass;
    document.body.append(el);
  });
  const plays = () => page.evaluate(() => el.querySelector("video").dispatchEvent(new Event("loadeddata")));
  await plays();
  await page.evaluate(() => {
    el.remove();
    document.body.append(el);
  });
  await plays();
  await page.clock.runFor(20000);
  assert.equal(await page.evaluate(() => window.failed), 0);
  // Put back once more, and no picture this time: that is one
  await page.evaluate(() => {
    el.remove();
    document.body.append(el);
  });
  await page.clock.runFor(20000);
  assert.equal(await page.evaluate(() => window.failed), 1);
  await page.close();
});

test("a Frigate session closed while it connects does not fail the one after it", { skip }, async () => {
  const page = await open();
  await page.evaluate(() => {
    window.offers = [];
    window.RTCPeerConnection = class {
      addTransceiver() {}
      close() {}
      createOffer() {
        return new Promise((_ok, ko) => window.offers.push(ko));
      }
    };
    window.sockets = [];
    window.WebSocket = class {
      constructor() {
        window.sockets.push(this);
      }
      close() {}
    };
    hass.callWS = async () => ({ path: "/signed" });
    window.failed = 0;
    document.addEventListener("sp-frigate-failed", () => window.failed++);
    window.el = document.createElement("sp-frigate-player");
    el.source = { key: "k", path: "/x", stream: "a" };
    el.hass = hass;
    document.body.append(el);
  });
  await page.waitForFunction(() => window.sockets.length === 1);
  await page.evaluate(() => {
    sockets[0].onopen();
    el.remove();
    document.body.append(el);
  });
  await page.waitForFunction(() => window.sockets.length === 2);
  await page.evaluate(() => offers[0](new Error("closed")));
  await page.waitForTimeout(50);
  assert.equal(await page.evaluate(() => window.failed), 0);
  await page.evaluate(() => {
    sockets[1].onopen();
    offers[1](new Error("no"));
  });
  await page.waitForFunction(() => window.failed === 1);
  await page.close();
});

test("the spinner of a camera: until its first frame, and again when its stream drops (juju35/ha-camera#127)", { skip }, async () => {
  const page = await open();
  const r = await page.evaluate(async () => {
    const wall = document.createElement("sp-camera-wall");
    wall.setConfig({ cameras: ["camera.a"] });
    document.body.append(wall);
    wall.hass = { ...hass, states: { "camera.a": cam("camera.a") } };
    await new Promise((r) => setTimeout(r));
    const tile = wall.shadowRoot.querySelector(".tile");
    const player = tile._stream.firstElementChild;
    const video = document.createElement("video");
    Object.defineProperty(video, "readyState", { value: 4 });
    player.append(video);
    const waits = () => tile.classList.contains("loading");
    const out = [waits()];
    player.dispatchEvent(new Event("load", { bubbles: true, composed: true }));
    out.push(waits());
    video.dispatchEvent(new Event("emptied"));
    out.push(waits());
    video.dispatchEvent(new Event("playing"));
    out.push(waits(), tile._stream.firstElementChild === player);
    return out;
  });
  assert.deepEqual(r, [true, false, true, false, true]);
  await page.close();
});

test("optical zoom: a slider when the camera tells its zoom, else − and + with a stop (juju35/ha-camera)", { skip }, async () => {
  const page = await open();
  const r = await page.evaluate(() => {
    const el = document.createElement("sp-camera-wall");
    const got = [];
    const list = [cam("camera.n"), { entity_id: "number.n_zoom", state: "10", attributes: { min: 0, max: 30, step: 1 } }, cam("camera.g"), cam("camera.p")];
    for (const b of ["left", "stop", "zoom_in", "zoom_out"]) list.push({ entity_id: `button.g_ptz_${b}`, state: "unknown", attributes: {} });
    el.setConfig({ cameras: ["camera.n", "camera.g", "camera.p"] });
    document.body.append(el);
    el.hass = {
      ...hass,
      states: Object.fromEntries(list.map((s) => [s.entity_id, s])),
      entities: Object.fromEntries(list.map((s) => [s.entity_id, { entity_id: s.entity_id, device_id: s.entity_id.split(".")[1][0] }])),
      callService: async (d, s, data) => got.push([d, s, data.entity_id, data.value ?? null]),
    };
    const [n, g, p] = el.shadowRoot.querySelectorAll(".tile");
    const shown = (x) => getComputedStyle(x).display !== "none";
    const press = (x) => {
      x.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, composed: true, button: 0 }));
      window.dispatchEvent(new PointerEvent("pointerup"));
    };
    n.querySelector(".btn.ptz").click();
    const alone = [shown(n.querySelector(".lens")), shown(n.querySelector(".pad"))];
    press(n.querySelector('.lz[data-dir="in"]'));
    const input = n.querySelector(".lens input");
    input.value = 25;
    input.dispatchEvent(new Event("change", { bubbles: true, composed: true }));
    const closed = shown(g.querySelector(".lens"));
    press(g.querySelector('.lz[data-dir="out"]'));
    return { alone, closed, slider: !!g.querySelector(".lens input"), none: p.querySelector(".lens").childElementCount, got };
  });
  assert.deepEqual(r, {
    alone: [true, false],
    closed: false,
    slider: false,
    none: 0,
    got: [
      ["number", "set_value", "number.n_zoom", 13],
      ["number", "set_value", "number.n_zoom", 25],
      ["button", "press", "button.g_ptz_zoom_out", null],
      ["button", "press", "button.g_ptz_stop", null],
    ],
  });
  await page.close();
});
