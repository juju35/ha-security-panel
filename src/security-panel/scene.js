// The illustrated top bar: a 760 × 90 scene drawn from its right edge. A plan on squared paper with a radar turning
// around the home's shield; the sensors are linked to it and take the colour of what they say (a door, a window, a
// motion, the smoke, a leak). On the left of the radar: a doorbell, a keypad whose screen says what is open and a
// camera. Night when Home Assistant's theme is dark. The left of the picture is empty, under the title.

// Material Design icon paths (mdi:door-closed, door-open, window-closed-variant, window-open-variant, motion-sensor,
// smoke-detector-variant, water-alert-outline)
const SEC_SCENE_ICONS = {
  door: "M16,11H18V13H16V11M12,3H19C20.11,3 21,3.89 21,5V19H22V21H2V19H10V5C10,3.89 10.89,3 12,3M12,5V19H19V5H12Z",
  door_on: "M12,3C10.89,3 10,3.89 10,5H3V19H2V21H22V19H21V5C21,3.89 20.11,3 19,3H12M12,5H19V19H12V5M5,11H7V13H5V11Z",
  window: "M21 20V2H3V20H1V23H23V20M19 4V11H13V4M5 4H11V11H5M5 20V13H11V20M13 20V13H19V20Z",
  window_on: "M21 20V2H3V20H1V23H23V20M19 4V11H17V4M5 4H7V11H5M5 20V13H7V20M9 20V4H15V20M17 20V13H19V20Z",
  motion: "M10,0.2C9,0.2 8.2,1 8.2,2C8.2,3 9,3.8 10,3.8C11,3.8 11.8,3 11.8,2C11.8,1 11,0.2 10,0.2M15.67,1A7.33,7.33 0 0,0 23,8.33V7A6,6 0 0,1 17,1H15.67M18.33,1C18.33,3.58 20.42,5.67 23,5.67V4.33C21.16,4.33 19.67,2.84 19.67,1H18.33M21,1A2,2 0 0,0 23,3V1H21M7.92,4.03C7.75,4.03 7.58,4.06 7.42,4.11L2,5.8V11H3.8V7.33L5.91,6.67L2,22H3.8L6.67,13.89L9,17V22H10.8V15.59L8.31,11.05L9.04,8.18L10.12,10H15V8.2H11.38L9.38,4.87C9.08,4.37 8.54,4.03 7.92,4.03Z",
  smoke: "M12 4C16.41 4 20 7.59 20 12S16.41 20 12 20 4 16.41 4 12 7.59 4 12 4M12 2C6.5 2 2 6.5 2 12S6.5 22 12 22 22 17.5 22 12 17.5 2 12 2M12 11C11.45 11 11 11.45 11 12S11.45 13 12 13 13 12.55 13 12 12.55 11 12 11M10.72 9.3C11.11 9.11 11.54 9 12 9S12.89 9.11 13.29 9.3L14 8.57C13.43 8.22 12.74 8 12 8S10.58 8.22 10 8.57L10.72 9.3M15 12C15 12.46 14.89 12.89 14.7 13.29L15.43 14C15.79 13.43 16 12.74 16 12S15.79 10.58 15.43 10L14.7 10.72C14.89 11.11 15 11.54 15 12M9 12C9 11.54 9.11 11.11 9.3 10.72L8.57 10C8.22 10.58 8 11.26 8 12S8.22 13.43 8.57 14L9.3 13.29C9.11 12.89 9 12.46 9 12M13.29 14.7C12.89 14.89 12.46 15 12 15S11.11 14.89 10.72 14.7L10 15.43C10.58 15.79 11.26 16 12 16S13.43 15.79 14 15.43L13.29 14.7M16.89 8.53L16.17 9.25C16.69 10.04 17 11 17 12S16.69 13.96 16.17 14.75L16.89 15.47C17.59 14.5 18 13.3 18 12S17.59 9.5 16.89 8.53M9.25 7.83C10.04 7.31 11 7 12 7S13.96 7.31 14.75 7.83L15.47 7.11C14.5 6.42 13.3 6 12 6S9.5 6.42 8.53 7.11L9.25 7.83M14.75 16.17C13.96 16.69 13 17 12 17S10.04 16.69 9.25 16.17L8.53 16.89C9.5 17.59 10.7 18 12 18S14.5 17.59 15.47 16.89L14.75 16.17M7.83 14.75C7.31 13.96 7 13 7 12S7.31 10.04 7.83 9.25L7.11 8.53C6.42 9.5 6 10.7 6 12S6.42 14.5 7.11 15.47L7.83 14.75Z",
  leak: "M10 3.25C10 3.25 4 10 4 14C4 17.31 6.69 20 10 20S16 17.31 16 14C16 10 10 3.25 10 3.25M10 18C7.79 18 6 16.21 6 14C6 12.23 8 8.96 10 6.39C12 8.95 14 12.23 14 14C14 16.21 12.21 18 10 18M20 7V13H18V7H20M18 17H20V15H18V17Z",
};

const SEC_SCENE = {
  day: { grid: "#c9d6e6", ring: "#9fb4cd", node: "#ffffff", ok: "#1f7a44", okSoft: "#dff0e5", okDeep: "#c4e3cf", warn: "#a85a00", warnSoft: "#fdf0dc", warnDeep: "#f6dcb4", bad: "#c62828", badSoft: "#fde7e7", badDeep: "#f6c6c6", idle: "#6b7686", body: "#f7f9fc", bodyLine: "#8b96a6", hood: "#dde3ec", bell: "#fdfdfd", stand: "#5d6675", screen: "#f3d9a6", screenText: "#5a3a00", key: "#5a6473", pad: "#2b313c" },
  night: { grid: "#2c3850", ring: "#465878", node: "#1d2638", ok: "#5fd39b", okSoft: "#1d3a30", okDeep: "#25493b", warn: "#f5b451", warnSoft: "#40331d", warnDeep: "#544223", bad: "#f58a8a", badSoft: "#452428", badDeep: "#5a2d32", idle: "#8f9bb0", body: "#c8d0dd", bodyLine: "#5b6677", hood: "#a3aec0", bell: "#d5dbe6", stand: "#6a7486", screen: "#f0c87e", screenText: "#3c2700", key: "#4b5566", pad: "#12161f" },
};

/**
 * The scene. `night`: dark theme; `tone`: ok, warn or bad (the shield); `locked`: the shield's padlock; `nodes`: the
 * tone of each sensor { door, window, motion, smoke, leak } (missing: not in this home); `screen`: the keypad's text;
 * `cameras`, `doorbell`, `alarm`: what else is in the home.
 */
export const secSceneSvg = ({ night, tone, locked, nodes, screen, camera, doorbell, alarm }) => {
  const c = night ? SEC_SCENE.night : SEC_SCENE.day;
  const W = 760;
  const cx = W - 150;
  const cy = 40;
  const main = c[tone];
  let s = "";
  for (let x = 0; x < W; x += 16) s += `<path d="M${x} 0V80" stroke="${c.grid}" stroke-width=".7"/>`;
  for (let y = 8; y < 80; y += 16) s += `<path d="M0 ${y}H${W}" stroke="${c.grid}" stroke-width=".7"/>`;
  for (const r of [30, 52, 74, 100]) s += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${c.ring}" stroke-width=".9"${r === 52 || r === 100 ? ' stroke-dasharray="2 4"' : ""}/>`;
  s += `<g class="sweep"><path d="M${cx} ${cy} L${cx - 94} ${cy - 34} A100 100 0 0 1 ${cx - 70} ${cy - 71}Z" fill="${main}" opacity=".16"/></g>`;
  const at = { door: [-96, -20], window: [-120, 18], motion: [-52, 26], smoke: [66, -22], leak: [92, 16] };
  for (const [key, [dx, dy]] of Object.entries(at)) {
    const t = nodes[key];
    if (!t) continue;
    const [x, y] = [cx + dx, cy + dy];
    const icon = SEC_SCENE_ICONS[`${key}_on`] && t !== "ok" ? SEC_SCENE_ICONS[`${key}_on`] : SEC_SCENE_ICONS[key];
    s += `<path d="M${x} ${y} L${cx} ${cy}" stroke="${c[t]}" stroke-width=".9" stroke-dasharray="3 3" opacity=".7"/>`;
    s += `<g class="node ${t}"><circle class="halo" cx="${x}" cy="${y}" r="11" fill="none" stroke="${c[t]}"/><circle cx="${x}" cy="${y}" r="11" fill="${c.node}" stroke="${c[t]}" stroke-width="1.2"/><g transform="translate(${x - 7} ${y - 7}) scale(.583)"><path d="${icon}" fill="${c[t]}"/></g></g>`;
  }
  // The shield and its padlock
  s += `<g class="shield ${tone}"><path d="M${cx} 8 L${cx + 24} 17 V38 Q${cx + 23} 60 ${cx} 71 Q${cx - 23} 60 ${cx - 24} 38 V17Z" fill="${c[`${tone}Soft`]}" stroke="${main}" stroke-width="2.6" stroke-linejoin="round"/><path d="M${cx} 12.5 L${cx + 20} 20 V38 Q${cx + 19} 55 ${cx} 66Z" fill="${c[`${tone}Deep`]}"/>`;
  s += `<rect x="${cx - 9}" y="36" width="18" height="15" rx="3" fill="${main}"/><path d="M${cx - 5.5} 36 v-${locked ? 5 : 9} a5.5 5.5 0 0 1 11 0 v${locked ? 5 : 3}" fill="none" stroke="${main}" stroke-width="2.6"/><circle cx="${cx}" cy="42" r="1.8" fill="${c.node}"/><path d="M${cx} 43v4" stroke="${c.node}" stroke-width="1.5"/></g>`;
  if (camera) {
    s += `<g transform="translate(${cx - 250} 0)"><rect x="-3" y="0" width="6" height="16" fill="${c.stand}"/><circle cx="0" cy="17" r="5" fill="#434b58"/><g transform="rotate(20 0 20)"><path d="M-14 13 H34 L38 17 V31 H-14 Q-18 31 -18 27 V17 Q-18 13 -14 13Z" fill="${c.body}" stroke="${c.bodyLine}" stroke-width=".9"/><path d="M-19 11 H40 V14.5 H-19Z" fill="${c.hood}" stroke="${c.bodyLine}" stroke-width=".7"/><rect x="34" y="16" width="9" height="14" rx="2" fill="#20262f"/><circle cx="42" cy="23" r="5.2" fill="#0f1319"/><circle cx="43" cy="23" r="2.8" fill="#2d5c9c"/><circle cx="42.2" cy="22" r=".9" fill="#cfe2ff"/><circle class="led" cx="-10" cy="26" r="1.5" fill="${camera === "ok" ? "#2f8f3b" : c.idle}"/><path d="M-6 27 H22" stroke="${c.bodyLine}" stroke-width=".8" opacity=".6"/></g></g>`;
  }
  if (alarm) {
    const keys = [0, 1, 2, 3].map((r) => [0, 1, 2].map((k) => `<rect x="${(5 + k * 7.2).toFixed(1)}" y="${(19 + r * 6.2).toFixed(1)}" width="5.6" height="4.4" rx="1" fill="${c.key}"/>`).join("")).join("");
    s += `<g transform="translate(${cx - 346} 14)"><rect width="30" height="46" rx="4" fill="${c.pad}"/><rect x="4" y="4" width="22" height="11" rx="1.5" fill="${c.screen}"/><text x="15" y="12.2" text-anchor="middle" font-size="7" font-weight="700" fill="${c.screenText}">${screen}</text>${keys}</g>`;
  }
  if (doorbell) {
    s += `<g transform="translate(${cx - 392} 10)"><rect width="21" height="54" rx="10" fill="${c.bell}" stroke="#98a3b3" stroke-width=".8"/><circle cx="10.5" cy="13" r="6.5" fill="#20262f"/><circle cx="10.5" cy="13" r="3" fill="#2d5c9c"/><circle cx="10.5" cy="39" r="6.2" fill="#eef2f7" stroke="#1f62c4" stroke-width="1.6"/></g>`;
  }
  return `<svg class="scene" viewBox="0 0 ${W} 90" width="${W}" height="90" aria-hidden="true">${s}</svg>`;
};
