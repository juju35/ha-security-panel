// The README captures, light and dark (screenshots/<file>.png and <file>-dark.png): every tab of the panel, the phone,
// the « Leaving » plan and an alert; and one animation per state of the top bar (screenshots/<file>.gif).
const TABS = ["overview", "openings", "cameras", "detectors", "activity", "settings"];
const twins = (shot) => [
  { ...shot, theme: "light" },
  { ...shot, file: `${shot.file}-dark`, theme: "dark" },
];
export const shots = [
  ...TABS.map((tab) => ({ file: `panel-${tab}`, tab, width: 1200 })),
  { file: "panel-phone", tab: "overview", width: 390, height: 844 },
  { file: "panel-leaving", tab: "overview", width: 1200, height: 760, click: '[data-act="plan"][data-arg="away"]' },
  { file: "panel-alert", tab: "overview", width: 1200, scenario: "alert" },
].flatMap(twins);

export const gifs = [
  { file: "banner-open", tab: "overview", width: 1200 },
  { file: "banner-alarm", tab: "overview", width: 1200, scenario: "alarm" },
].flatMap(twins);
