// The README captures, light and dark (screenshots/<file>.png and <file>-dark.png): every tab of the panel, a room of the house, the sensors with and without Alarmo, the views of its cameras, the phone,
// the « Leaving » plan and an alert; and one animation per state of the top bar (screenshots/<file>.gif).
const twins = (shot) => [
  { ...shot, theme: "light" },
  { ...shot, file: `${shot.file}-dark`, theme: "dark" },
];
export const shots = [
  { file: "panel-overview", tab: "overview", width: 1200 },
  { file: "panel-overview-room", tab: "overview", width: 1200, click: '.rm[data-arg="Kitchen"]' },
  { file: "panel-sensors", tab: "sensors", width: 1200, click: '.hit[data-arg="binary_sensor.bathroom_window"]' },
  { file: "panel-sensors-room", tab: "sensors", width: 1200, click: '[data-act="s-by"][data-arg="room"]' },
  { file: "panel-sensors-phone", tab: "sensors", width: 390, height: 844 },
  { file: "panel-sensors-phone-options", tab: "sensors", width: 390, height: 844, click: '.hit[data-arg="binary_sensor.bathroom_window"]' },
  { file: "panel-sensors-plain", tab: "sensors", width: 1200, plain: true },
  { file: "panel-cameras", tab: "cameras", width: 1200 },
  { file: "panel-cameras-lens", tab: "cameras", width: 1200, scenario: "lens" },
  { file: "panel-events", tab: "cameras", width: 1200, scenario: "filmed", click: '[data-act="view"][data-arg="events"]', wait: 1500 },
  { file: "panel-recordings", tab: "cameras", width: 1200, scenario: "filmed", click: '[data-act="view"][data-arg="recordings"]', wait: 1500 },
  { file: "panel-recordings-all", tab: "cameras", width: 1200, scenario: "many", click: ['[data-act="view"][data-arg="recordings"]', '[data-act="all"]'], wait: 1500 },
  { file: "panel-wall", tab: "cameras", width: 1200, height: 675, scenario: "many", click: '[data-act="wall"]', wait: 600 },
  { file: "panel-alarm", tab: "alarm", width: 1200, click: '.hit[data-arg="m:house/armed_away"]' },
  { file: "panel-alarm-codes", tab: "alarm", width: 1200, click: ['[data-act="t-view"][data-arg="codes"]', '.hit[data-arg="u:3"]'] },
  { file: "panel-alarm-notifications", tab: "alarm", width: 1200, click: ['[data-act="t-view"][data-arg="notifications"]', '.hit[data-arg="n:1"]'] },
  { file: "panel-overview-all", tab: "overview", width: 1200, scenario: "many" },
  { file: "panel-activity", tab: "activity", width: 1200 },
  { file: "panel-activity-week", tab: "activity", width: 1200, click: '[data-act="hours"][data-arg="168"]' },
  { file: "panel-activity-phone", tab: "activity", width: 390, height: 844 },
  { file: "panel-settings", tab: "settings", width: 1200 },
  { file: "panel-settings-room", tab: "settings", width: 1200, height: 760, click: '[data-act="il-open"][data-arg="bedroom"]' },
  { file: "panel-phone", tab: "overview", width: 390, height: 844 },
  { file: "panel-phone-tall", tab: "overview", width: 390, height: 520, phone: "tall" },
  { file: "panel-leaving", tab: "overview", width: 1200, height: 760, click: '[data-act="plan"][data-arg="away"]' },
  { file: "panel-alert", tab: "overview", width: 1200, scenario: "alert" },
].flatMap(twins);

export const gifs = [
  { file: "banner-open", tab: "overview", width: 1200 },
  { file: "banner-alarm", tab: "overview", width: 1200, scenario: "alarm" },
].flatMap(twins);
