/*
 * Security panel for Home Assistant
 * https://github.com/juju35/ha-security-panel
 *
 * A sidebar panel that answers one question, "is everything closed?": the doors, windows, garages, gates and locks
 * still open, the alarm and its modes, the cameras, the smoke, gas, CO, leak and motion detectors, who is home and
 * what happened lately. It reads the states of Home Assistant's entities and acts through their own actions; the
 * integration's command (security_panel/inventory) only says which entity is which.
 * The illustrated header is the top bar, then the tabs: Overview, Openings, Cameras, Detectors, Activity, Settings.
 * English is built in; the other languages are loaded on demand from /security_panel/i18n/<lang>.json.
 */

export const SECURITY_PANEL_VERSION = "2.2.0";
export const SECURITY_TABS = ["overview", "sensors", "cameras", "alarm", "activity", "settings"];

export const SECURITY_PANEL_EN = {
  title: "Security",
  tab_overview: "Overview",
  tab_sensors: "Sensors",
  tab_cameras: "Cameras",
  tab_alarm: "Alarm",
  tab_activity: "Activity",
  tab_settings: "Settings",
  loading: "Loading…",
  retry: "Retry",
  denied: "This panel is for administrators.",
  error: "Error: {error}",
  nothing: "Nothing to watch yet. Add a lock, a door or window sensor, a camera, a detector or an alarm to Home Assistant: this panel shows them by itself.",
  open_integrations: "Integrations",
  // Status pill and line of the top bar
  st_ok: "All closed",
  st_open: "Not ready",
  st_silent: "To check",
  st_alert: "Alert",
  st_alarm: "Alarm",
  no_alarm: "No alarm",
  sub_open: "{n} open",
  sub_ok: "all closed",
  // Alarm states and modes
  a_disarmed: "Disarmed",
  a_armed_home: "Armed home",
  a_armed_away: "Armed away",
  a_armed_night: "Armed night",
  a_armed_vacation: "Armed vacation",
  a_armed_custom_bypass: "Armed custom",
  a_arming: "Arming…",
  a_pending: "Entry delay",
  a_disarming: "Disarming…",
  a_triggered: "Alarm triggered",
  m_disarm: "Disarm",
  m_home: "Arm home",
  m_away: "Arm away",
  m_night: "Arm night",
  m_vacation: "Arm vacation",
  m_custom_bypass: "Arm custom",
  // The answer of the overview
  hero_ok: "Everything is closed",
  hero_ok_sub: "You can leave or go to bed",
  hero_none_sub: "No lock, door or window sensor found",
  hero_silent_sub: "Their state is unknown: check them before leaving",
  hero_open: "{n} things still open",
  hero_open_one: "One thing still open",
  hero_open_sub: "Before leaving or going to bed",
  hero_alert: "Needs your attention",
  hero_alert_sub: "A detector has raised an alert",
  hero_alarm_sub: "The alarm has been triggered",
  leaving: "Leaving",
  bed: "Going to bed",
  // States of the openings, the locks and the detectors
  open: "Open",
  closed: "Closed",
  opening: "Opening…",
  closing: "Closing…",
  locked: "Locked",
  unlocked: "Unlocked",
  locking: "Locking…",
  unlocking: "Unlocking…",
  jammed: "Jammed",
  detected: "Detected",
  clear: "Clear",
  unavailable: "Unavailable",
  open_for: "Open for {time}",
  unlocked_for: "Unlocked for {time}",
  battery: "Battery {n} %",
  closed_locked: "Closed and locked",
  // Actions
  close: "Close",
  open_it: "Open",
  lock: "Lock",
  unlock: "Unlock",
  confirm: "Confirm",
  cancel: "Cancel",
  ask_close: "Close {name}? Check that nothing is in the way.",
  ask_open: "Open {name}?",
  ask_unlock: "Unlock {name}?",
  code: "Code",
  plan_do: "The panel will do",
  plan_hand: "To close by hand",
  plan_none: "Nothing left to do.",
  plan_go: "Do it",
  plan_wait: "Waiting for everything to close…",
  ok: "OK",
  // Families of the summary and of the lists
  k_locks: "Locks",
  k_door: "Doors",
  k_window: "Windows",
  k_garage: "Garages",
  k_gate: "Gates",
  k_shutter: "Shutters",
  k_opening: "Other openings",
  k_smoke: "Smoke",
  k_co: "Carbon monoxide",
  k_gas: "Gas",
  k_leak: "Water leaks",
  k_motion: "Motion",
  k_tamper: "Tampering",
  all_closed: "All closed",
  all_locked: "All locked",
  all_clear: "All clear",
  all_online: "All online",
  n_open: "{n} open",
  n_unlocked: "{n} unlocked",
  n_alert: "{n} in alert",
  n_offline: "{n} offline",
  n_silent: "{n} not responding",
  n_online: "{n} online",
  cams_hidden: "All cameras are hidden",
  // Cameras, people, activity
  cameras: "Cameras",
  hd: "HD",
  sd: "SD",
  quality: "Image quality",
  people: "People",
  n_home: "{n} of {total} home",
  home: "Home",
  away: "Away",
  latest: "Latest activity",
  see_all: "See all",
  no_activity: "Nothing happened in this period.",
  f_all: "All",
  f_openings: "Openings",
  f_alarm: "Alarm",
  f_detectors: "Detectors",
  f_people: "People",
  d_24h: "24 hours",
  d_7d: "7 days",
  today: "Today",
  yesterday: "Yesterday",
  e_opened: "opened",
  e_closed: "closed",
  e_locked: "locked",
  e_unlocked: "unlocked",
  e_jammed: "jammed",
  e_detected: "detected",
  e_clear: "back to clear",
  e_rang: "rang",
  e_home: "came home",
  e_away: "left",
  e_unavailable: "not responding",
  e_back: "back online",
  // Settings
  display: "Display",
  set_show_cameras: "Show the cameras on the overview",
  set_show_people: "Show who is home",
  set_people_admin_only: "Location of people for administrators only",
  set_sidebar_badge: "Count of open things in the sidebar",
  set_admin_only: "Administrators only",
  phone_header: "Header on phones",
  phone_normal: "Normal",
  phone_tall: "Tall",
  places: "Cameras on the overview",
  place_large: "Large view",
  place_left: "Small view, left",
  place_right: "Small view, right",
  place_auto: "Automatic",
  all_fullscreen: "All in fullscreen",
  shown: "Cameras shown",
  shown_three: "Three",
  shown_all: "All",
  places_hint: "Automatic: the first cameras that are online. They all stay in the Cameras tab.",
  overlay: "Names and buttons on the cameras",
  overlay_on: "Shown",
  overlay_auto: "Gone after 5 s",
  recordings_hint: "The folder of each camera's recordings in Home Assistant's media. The SD cards of Tapo Cameras are found by themselves.",
  set_recordings_admin_only: "Recordings for administrators only",
  recordings_admin_text: "Home Assistant's media browser still lists them for every user.",
  view_live: "Live",
  view_events: "Events",
  view_recordings: "Recordings",
  found: "Found in Home Assistant",
  found_hint: "The main alarm, the roller shutters and the entities to leave out are chosen in the integration's options.",
  options: "Options",
  doorbells: "Doorbells",
  // Sensors: the filters, and what the alarm (Alarmo) makes of each one
  sf_close: "To close",
  sf_alerts: "Smoke, gas, water",
  al_blocks: "Blocks arming",
  al_not_in: "Not in the alarm",
  al_modes: "Watches in",
  al_bypassed_in: "Bypassed in",
  al_enabled: "Used by the alarm",
  al_enabled_hint: "Off: its options are kept, it triggers nothing",
  al_remove: "Remove from the alarm",
  al_remove_ask: "Remove {name} from the alarm?",
  al_other: "Another sensor",
  al_no_match: "No sensor found",
  al_search: "Search",
  al_add: "Add",
  al_save: "Save",
  al_saved: "Saved",
  al_delete: "Delete",
  al_delete_ask: "Delete “{name}”?",
  al_armed_home: "Home",
  al_armed_away: "Away",
  al_armed_night: "Night",
  al_armed_vacation: "Vacation",
  al_armed_custom_bypass: "Custom",
  al_area: "Area",
  al_type: "Type",
  al_ty_door: "Door",
  al_ty_window: "Window",
  al_ty_motion: "Motion",
  al_ty_tamper: "Tamper",
  al_ty_environmental: "Environmental",
  al_ty_other: "Other",
  al_use_exit_delay: "Exit delay",
  al_use_entry_delay: "Entry delay",
  al_use_entry_delay_hint: "Otherwise it triggers at once",
  al_immediate: "Immediate",
  al_arm_on_close: "Arm on close",
  al_arm_on_close_hint: "Arms when the sensor closes during the exit delay",
  al_auto_bypass: "Bypass automatically",
  al_auto_bypass_hint: "When it is open on arming",
  al_allow_open: "Allow open when arming",
  al_trigger_unavailable: "Trigger when unavailable",
  al_always_on: "Always on",
  al_always_on_hint: "Even disarmed (smoke, water)",
  al_disabled: "Disabled",
  al_groups: "Sensor groups",
  al_groups_hint: "Triggers only when enough sensors of a group detect together",
  al_group_add: "Add to group",
  al_group_change: "Change group",
  al_group_new: "New group",
  al_group_min: "A group needs at least 2 sensors.",
  al_group_name: "A group needs a name.",
  al_group_leave: "Remove from {name}",
  al_group_gone: "{name} will be deleted: Alarmo keeps a group only with 2 sensors or more.",
  al_group_lowered: "{name} keeps {n} sensors: its event count is lowered to {n} so it can still trigger.",
  al_group_line: "{events} events in {timeout} s · {n} sensors",
  al_name: "Name",
  al_events: "Events",
  al_window: "Time window",
  al_sec: "s",
  // The Alarm tab: modes, areas, behaviour, MQTT, codes, notifications and actions
  av_modes: "Modes",
  av_codes: "Codes",
  av_notifications: "Notifications",
  am_line: "Exit {exit} · Entry {entry} · Alarm {trigger}",
  am_off: "Disabled",
  am_unlimited: "unlimited",
  am_exit_hint: "Time to leave once the alarm is armed",
  am_entry_hint: "Time to disarm after a detection",
  am_trigger: "Alarm duration",
  am_trigger_hint: "0 = no limit",
  ar_areas: "Areas",
  ar_add: "Add an area",
  ar_line: "{n} sensors",
  ar_gone: "Its sensors in the alarm ({n}), notifications and actions are deleted with it.",
  ar_master: "One area is left: the master alarm goes too.",
  be_title: "Behaviour",
  be_master: "Master alarm",
  be_master_hint: "One entity driving every area together",
  be_master_name: "Master alarm name",
  be_disarm: "Disarm after triggering",
  be_disarm_hint: "Otherwise the alarm goes back to the mode it was in",
  be_ignore: "Ignore blocking sensors after triggering",
  be_ignore_hint: "Rearms even when sensors are still open",
  be_off_ask: "Turn off the master alarm?",
  be_off_note: "The notifications and actions set for all areas go with it: Alarmo deletes them or no longer runs them.",
  mq_hint: "Publishes the state and accepts commands (keypads, wall panels).",
  mq_state: "State topic",
  mq_command: "Command topic",
  mq_event: "Event topic",
  mq_code: "Code required",
  mq_code_hint: "For MQTT commands",
  co_title: "Code use",
  co_arm: "Code to arm",
  co_disarm: "Code to disarm",
  co_change: "Code to change mode",
  co_change_hint: "Armed → another mode",
  co_format: "Code format",
  co_format_hint: "Number pad or free text",
  co_number: "Number",
  co_text: "Text",
  us_title: "Users",
  us_new: "New user",
  us_keep: "Leave empty to keep it",
  us_old: "Current code",
  us_arm: "Can arm",
  us_disarm: "Can disarm",
  us_override: "Override code",
  us_override_hint: "Arms even when sensors are open",
  us_areas_hint: "None selected: every area",
  us_all_areas: "All areas",
  us_r_both: "Arms and disarms",
  us_r_arm: "Arms only",
  us_r_disarm: "Disarms only",
  us_r_none: "No rights",
  us_over: "Override",
  nt_new: "New notification",
  nt_empty: "No notification yet.",
  nt_event: "Event",
  nt_modes_hint: "None selected: every mode",
  nt_to: "Target",
  nt_title: "Title",
  nt_message: "Message",
  nt_message_hint: "Wildcards: {{open_sensors}}, {{arm_mode}}, {{changed_by}}",
  nt_none: "None",
  nt_test: "Try it",
  nt_sent: "Notification sent",
  nt_e_armed: "Armed",
  nt_e_disarmed: "Disarmed",
  nt_e_triggered: "Triggered",
  nt_e_untriggered: "No longer triggered",
  nt_e_arm_failure: "Failed to arm",
  nt_e_arming: "Exit delay started",
  nt_e_pending: "Entry delay started",
  ac_title: "Actions",
  ac_new: "New action",
  ac_empty: "No action yet.",
  ac_entity: "Entity",
  ac_action: "Action",
  ac_on: "Turn on",
  ac_off: "Turn off",
  // Camera wall
  cam_cancel: "Cancel",
  cam_details: "Details",
  cam_exit_fullscreen: "Exit fullscreen",
  cam_hint_all: "Tap a badge to show a camera",
  cam_kind_still: "Still",
  cam_motion: "Motion detected",
  cam_no_cameras: "No camera configured",
  cam_notify_unavailable: "{c}: notifications unavailable",
  cam_notify_on: "{c}: notifications on, tap to turn them off",
  cam_notify_off: "{c}: notifications off, tap to turn them on",
  cam_open: "Show {c} fullscreen",
  cam_open_frigate: "Open in Frigate",
  cam_pending: "Updating…",
  cam_pip: "Picture in picture",
  cam_privacy_unavailable: "{c}: unavailable",
  cam_privacy_on: "{c}: hidden, tap to show it",
  cam_privacy_off: "{c}: visible, tap to hide it",
  cam_ptz: "Pan & tilt",
  cam_ptz_preset: "Preset position",
  cam_siren_ask: "Sound the alarm of {c}?",
  cam_siren_yes: "Sound",
  cam_sound_on: "Unmute",
  cam_sound_off: "Mute",
  cam_unavailable: "Unavailable",
  cam_zoom_reset: "Back to the whole image",
  cam_move_left: "Left",
  cam_move_right: "Right",
  cam_move_up: "Up",
  cam_move_down: "Down",
  cam_heard_baby_cry: "Baby crying",
  cam_heard_bark: "Barking",
  cam_heard_meow: "Meowing",
  cam_heard_glass_break: "Glass breaking",
  cam_heard_sound: "Sound detected",
  cam_detect_on: "Detection on: tap to turn it off",
  cam_detect_off: "Detection off: tap to turn it on",
  cam_rec_on: "Recording on: tap to turn it off",
  cam_rec_off: "Recording off: tap to turn it on",
  cam_track_on: "Auto tracking on: tap to turn it off",
  cam_track_off: "Auto tracking off: tap to turn it on",
  cam_siren_on: "Alarm sounding: tap to stop it",
  cam_siren_off: "Alarm: tap to sound it",
  cam_night_light_on: "Night light on: tap to turn it off",
  cam_night_light_off: "Night light off: tap to turn it on",
  cam_spotlight_on: "Spotlight on: tap to turn it off",
  cam_spotlight_off: "Spotlight off: tap to turn it on",
  cam_floodlight_on: "Floodlight on: tap to turn it off",
  cam_floodlight_off: "Floodlight off: tap to turn it on",
  cam_lamp_on: "Light on: tap to turn it off",
  cam_lamp_off: "Light off: tap to turn it on",
  // The events of the Frigate cameras, and the recordings
  ev_group_person: "Person",
  ev_group_animal: "Animal",
  ev_group_vehicle: "Vehicle",
  ev_group_other: "Other",
  ev_live: "in progress",
  ev_live_btn: "Live",
  ev_no_clip: "No clip for this event",
  obj_person: "Person",
  obj_car: "Car",
  obj_truck: "Truck",
  obj_bus: "Bus",
  obj_motorcycle: "Motorcycle",
  obj_bicycle: "Bicycle",
  obj_cat: "Cat",
  obj_dog: "Dog",
  obj_bird: "Bird",
  obj_horse: "Horse",
  obj_package: "Package",
  obj_face: "Face",
  obj_license_plate: "Licence plate",
  tl_today: "Today",
  tl_yesterday: "Yesterday",
  tl_prev_day: "Previous day",
  tl_next_day: "Next day",
  tl_all_cameras: "All cameras",
  tl_download: "Download",
  tl_empty: "No events this day",
  tl_select: "Choose an event to play its clip",
  tl_score: "score {s}",
  tl_clip: "Clip",
  tl_live_badge: "Live · {c}",
  rec_play: "Play",
  rec_pause: "Pause",
  rec_sound: "Sound",
  rec_speed: "Speed",
  rec_zoom: "Zoom",
  rec_fav: "Add to favourites",
  rec_unfav: "Remove from favourites",
  rec_favs: "Favourites",
  rec_picture: "Save the picture",
  rec_download: "Download",
  rec_fullscreen: "Fullscreen",
  rec_live: "Live",
  rec_prev_day: "Previous day",
  rec_next_day: "Next day",
  rec_today: "Today",
  rec_yesterday: "Yesterday",
  rec_loading: "Loading…",
  rec_copying: "Copying from the camera…",
  rec_failed: "This recording could not be played",
  rec_none: "No recording",
  rec_no_moment: "No recording at this time",
  rec_error: "Recordings unavailable: {e}",
};

/** Escapes text for HTML (content and attribute values). */
export const secEsc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// Languages with a file in /security_panel/i18n/ (English is built in)
export const SECURITY_LANGS = ["fr", "de", "es", "it", "nl", "pt", "pl", "sr", "sr-Latn", "ro", "da", "sv", "bg", "ru", "uk", "hu", "sk", "cs", "sl", "lv", "el"];

/** The panel's language: Home Assistant's, when a file exists for it (sr-Latn, else its base language), else English. */
export const secLang = (hass) => {
  const raw = hass?.locale?.language || hass?.language || "en";
  if (SECURITY_LANGS.includes(raw)) return raw;
  const base = raw.split("-")[0];
  return SECURITY_LANGS.includes(base) ? base : "en";
};

const SECURITY_STRINGS = new Map([["en", SECURITY_PANEL_EN]]);
/** The strings of a language (English underneath, for a key a file misses), loaded once. */
export const secLoadStrings = async (lang) => {
  if (SECURITY_STRINGS.has(lang)) return SECURITY_STRINGS.get(lang);
  let loaded = null;
  try {
    const res = await fetch(`/security_panel/i18n/${lang}.json?v=${SECURITY_PANEL_VERSION}`);
    if (res.ok) loaded = await res.json();
  } catch (_err) {
    // offline: English now, the file asked again next time
  }
  if (!loaded) return SECURITY_PANEL_EN;
  const strings = { ...SECURITY_PANEL_EN, ...loaded };
  SECURITY_STRINGS.set(lang, strings);
  return strings;
};

/** A string with its {placeholders} filled in; with a count of one, its `<key>_one` form when there is one. */
export const secT = (strings, key, vars = {}) => {
  const all = strings || SECURITY_PANEL_EN;
  const one = Number(vars.n) === 1 ? all[`${key}_one`] : undefined;
  return String(one ?? all[key] ?? SECURITY_PANEL_EN[key] ?? key).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
};

/** A duration (ms) in words: 38 min, 1 h 24 min, 3 d. */
export const secDuration = (lang, ms) => {
  const unit = (n, u) => new Intl.NumberFormat(lang, { style: "unit", unit: u, unitDisplay: "short", maximumFractionDigits: 0 }).format(n);
  const min = Math.max(0, Math.floor(ms / 60000));
  if (min < 60) return unit(min, "minute");
  if (min < 1440) return [unit(Math.floor(min / 60), "hour"), min % 60 ? unit(min % 60, "minute") : ""].filter(Boolean).join(" ");
  return unit(Math.floor(min / 1440), "day");
};

/** How long ago a date (ms) was, in words. */
export const secAgo = (lang, t, now) => {
  const s = Math.round((t - now) / 1000);
  const fmt = new Intl.RelativeTimeFormat(lang, { numeric: "auto", style: "short" });
  if (s > -3600) return fmt.format(Math.min(0, Math.round(s / 60)), "minute");
  if (s > -86400) return fmt.format(Math.round(s / 3600), "hour");
  return fmt.format(Math.round(s / 86400), "day");
};

const secZone = (hass) => (hass?.locale?.time_zone === "server" ? hass?.config?.time_zone : undefined);

/** The day of a date (2026-12-22), in Home Assistant's own time zone. */
export const secDay = (hass, t) => new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: secZone(hass) }).format(t);

/** A day in words, in the same time zone as secDay. */
export const secDayName = (hass, t) => new Intl.DateTimeFormat(secLang(hass), { weekday: "long", day: "numeric", month: "long", timeZone: secZone(hass) }).format(t);

/** The clock of a date, in Home Assistant's own 12 or 24 hour format and time zone. */
export const secClock = (hass, t) => {
  const f = hass?.locale?.time_format;
  const opt = { hour: "2-digit", minute: "2-digit", timeZone: secZone(hass) };
  if (f === "12") opt.hour12 = true;
  else if (f === "24") opt.hourCycle = "h23";
  return new Intl.DateTimeFormat(f === "system" ? undefined : secLang(hass), opt).format(t);
};
