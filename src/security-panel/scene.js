// ── The illustrated top bar ──
// A 780 × 90 scene, its ground at y = 83: the house and its garden, the same on every tab, and what the tab shown is
// about, in front (secTabElement), each thing in the state it has now. Night with a dark theme. The left of the picture
// fades out under the title.
import { SEC_BADGE, SEC_BELL, SEC_CLOCK, SEC_CLOUDS, SEC_GATE, SEC_HOUSE, SEC_LANES, SEC_SCENE_DEFS, SEC_SLIDERS, SEC_TONE_COLOURS, SEC_TREE, secAt, secBullet, secDoor, secGarage, secGear, secHedge, secKeypad, secLamp, secLeak, secMonitor, secPir, secPole, secShield, secSiren, secSmoke, secWaves, secWindow } from "./scene-parts.js";

// The room of a tab's element, between the trees and the house
const SEC_ROOM = 196;
/** Drawings side by side, [svg, width], centred in the room and made smaller when it is too short. */
const secRow = (parts, gap = 14) => {
  const total = parts.reduce((w, p) => w + p[1], 0) + gap * (parts.length - 1);
  const k = Math.min(1, SEC_ROOM / total);
  let x = 0;
  const drawn = parts.map(([svg, w]) => {
    const at = secAt(svg, x, 0);
    x += w + gap;
    return at;
  });
  return `<g transform="translate(${((SEC_ROOM - total * k) / 2).toFixed(1)} 0) scale(${k.toFixed(3)})">${drawn.join("")}</g>`;
};
const secShieldPart = (m) => [secAt(secWaves(m.tone) + secShield(m.tone, m.locked), 50, 2), 100];
const secCameraPart = (m) => [secAt(secPole(62, secBullet(SEC_TONE_COLOURS[m.cameras.some(Boolean) ? "ok" : "idle"][0], false, true)), 34, 0), 42];
const secSirenPart = (m) => [secAt(secSiren(m.triggered), 20, 0), 40];
const secDetectorPart = (kind, tone) => (kind === "leak" ? [secAt(secLeak(tone), 14, 0), 28] : [secAt(secSmoke(tone), 16, -62), 32]);

const SEC_ELEMENTS = {
  // The shield, between what else watches the home; what is wrong takes the first place
  overview: (m) => [...(m.triggered ? [secSirenPart(m)] : m.alert ? [secDetectorPart(m.alert, "bad")] : m.doorbell ? [[SEC_BELL, 18]] : []), secShieldPart(m), ...(m.cameras.length ? [secCameraPart(m)] : [])],
  sensors: ({ nodes: n }) => {
    const air = [n.smoke ? secAt(secSmoke(n.smoke), 16, -62) : "", n.motion ? secAt(secPir(n.motion === "info"), 16, n.smoke ? -34 : -44) : ""].join("");
    return [
      ...(n.door ? [[secDoor(n.door === "warn", n.door), 38]] : []),
      ...(n.window ? [[secAt(secWindow(n.window === "warn", n.window), 9, -18), 58]] : []),
      ...(n.garage ? [[secAt(secGarage(n.garage === "warn"), 4, 0), 60]] : []),
      ...(air ? [[air, 32]] : []),
      ...(n.leak ? [secDetectorPart("leak", n.leak)] : []),
    ];
  },
  cameras: (m) => [[secAt(secPole(60, secBullet(SEC_TONE_COLOURS[m.cameras.some(Boolean) ? "ok" : "idle"][0], m.cameras.some(Boolean))), 16, 0), 82], [secMonitor(m.cameras.slice(0, 4)), 82]],
  alarm: (m) => [secSirenPart(m), [secKeypad(m.screen, m.tone), 44], [secAt(SEC_BADGE, 14, 0), 28]],
  activity: () => [[secAt(SEC_CLOCK, 30, 0), 60], [SEC_LANES, 112]],
  settings: (m) => [[secAt(secGear(15, 9, "#7b8da3", "#4a5b70"), 20, -44) + secAt(secGear(10, 8, "#e0952f", "#9a5b0c"), 44, -18), 58], [SEC_SLIDERS, 70], [secAt(secShield(m.tone, m.locked, 0.62), 18, 0), 36]],
};
/** What the tab is about; the shield when it has nothing to draw. */
const secTabElement = (m) => {
  const parts = SEC_ELEMENTS[m.tab]?.(m) || [];
  return secRow(parts.length ? parts : [secShieldPart(m)]);
};

const SEC_STARS = Array.from({ length: 34 }, (_, i) => `<circle cx="${(i * 97 + 31) % 780}" cy="${5 + ((i * 53) % 44)}" r="${i % 3 ? 0.7 : 1.2}" fill="#fff" opacity="${i % 2 ? 0.9 : 0.5}"/>`).join("");
const SEC_NIGHT_SKY = `${SEC_STARS}<circle cx="228" cy="17" r="10" fill="#f4efd8"/><circle cx="233" cy="14" r="8.8" fill="#152347"/>`;
const SEC_LAND = '<path d="M0 86Q120 58 260 66T520 60T780 56V90H0Z" fill="url(#sps-hill)" opacity=".75"/><path d="M0 88Q160 70 330 76T780 72V90H0Z" fill="url(#sps-meadow)"/>';
const SEC_GROUND = '<rect y="83" width="780" height="7" fill="#7fae4a"/><path d="M0 83.5H780" stroke="#a5cf6c"/>';
// The light of the windows, drawn over the dimmed house
const SEC_WINDOWS = '<g fill="#ffd75e"><circle cx="498" cy="60" r="22" fill="url(#sps-glow)" opacity=".7"/><circle cx="552" cy="60" r="20" fill="url(#sps-glow)" opacity=".7"/><path d="M488 53.2h9.2v12.7h-9.2zM498.9 53.2h9.2v12.7h-9.2zM544.7 53.2h7.5v12.7h-7.5zM553.9 53.2h7.5v12.7h-7.5z"/></g>';
const secGarden = (night) =>
  (night ? "" : SEC_CLOUDS) + SEC_LAND + secAt(SEC_TREE, 186, 82, 0.06) + secAt(SEC_TREE, 222, 83, 0.075) + secAt(SEC_HOUSE, 474, 82, 0.108) + [606, 634, 700, 728, 756].map(secHedge).join("") + secAt(SEC_GATE, 662, 82) + secLamp(592, night) + secAt(SEC_TREE, 752, 83, 0.085) + SEC_GROUND;
const SEC_GARDENS = [secGarden(false), secGarden(true)];

/**
 * The scene. `night`: dark theme; `tab`: the tab shown; `tone`: ok, warn, bad or idle (the shield, the keypad); `locked`: the
 * shield's padlock; `nodes`: the tone of each family of sensors { door, window, garage, motion, smoke, leak } (missing: not
 * in this home); `alert`: the family of the detector that has raised one (smoke or leak); `triggered`: the alarm is ringing;
 * `screen`: the keypad's text; `cameras`: true for each one that films; `doorbell`.
 */
export const secSceneSvg = (m) => {
  // A picture per layer: Safari ignores a filter on a part of an SVG, and the night dims the garden more than the element
  const layer = (name, svg) => `<svg class="${name}" viewBox="0 0 780 90">${svg}</svg>`;
  return `<div class="scene" aria-hidden="true">${layer("sky", `<defs>${SEC_SCENE_DEFS}</defs>${m.night ? SEC_NIGHT_SKY : ""}`)}${layer("land", SEC_GARDENS[m.night ? 1 : 0])}${layer("lit", m.night ? SEC_WINDOWS : "")}${layer("el", secAt(secTabElement(m), 258, 83, 0.97))}</div>`;
};
