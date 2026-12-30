"""Constants for the Security Panel integration."""

from typing import Final

DOMAIN: Final = "security_panel"
VERSION = "2.14.1"

# Files served by the integration, and the sidebar panel (its own path, not /security_panel, so the frontend's panel
# route never shadows the files; nor /security, which is Home Assistant's)
URL_BASE: Final = f"/{DOMAIN}"
PANEL_URL: Final = f"{URL_BASE}/security-panel.js"
BADGE_URL: Final = f"{URL_BASE}/security-badge.js"
HOUSES_URL: Final = f"{URL_BASE}/security-houses.js"
I18N_URL: Final = f"{URL_BASE}/i18n"
PANEL_PATH: Final = "security-panel"
PANEL_ICON: Final = "mdi:shield-home"
# The sidebar title, in the server's language
TITLES: Final = {
    "en": "Security",
    "fr": "Sécurité",
    "de": "Sicherheit",
    "es": "Seguridad",
    "it": "Sicurezza",
    "nl": "Beveiliging",
    "pt": "Segurança",
    "pl": "Bezpieczeństwo",
    "sr": "Безбедност",
    "sr-Latn": "Bezbednost",
    "ro": "Securitate",
    "da": "Sikkerhed",
    "sv": "Säkerhet",
    "bg": "Сигурност",
    "ru": "Безопасность",
    "uk": "Безпека",
    "hu": "Biztonság",
    "sk": "Bezpečnosť",
    "cs": "Zabezpečení",
    "sl": "Varnost",
    "lv": "Drošība",
    "el": "Ασφάλεια",
}

# Options of the entry, in the options flow: the alarm shown first (empty: the first one found), the roller shutters
# counted as openings, and what is left out: entities, whole areas and floors, everything of an integration
CONF_ALARM: Final = "alarm"
CONF_SHUTTERS: Final = "shutters"
CONF_EXCLUDED: Final = "excluded"
CONF_EXCLUDED_AREAS: Final = "excluded_areas"
CONF_EXCLUDED_FLOORS: Final = "excluded_floors"
CONF_EXCLUDED_INTEGRATIONS: Final = "excluded_integrations"
SOURCE_DEFAULTS: Final = {
    CONF_ALARM: "",
    CONF_SHUTTERS: False,
    CONF_EXCLUDED: [],
    CONF_EXCLUDED_AREAS: [],
    CONF_EXCLUDED_FLOORS: [],
    CONF_EXCLUDED_INTEGRATIONS: [],
}

# Settings (also options of the entry), changed in the panel's Settings tab
CONF_ADMIN_ONLY: Final = "admin_only"
# The header on phones: "normal" (90 px) or "tall" (134 px, the scene under the title)
CONF_PHONE_HEADER: Final = "phone_header"
PHONE_HEADERS: Final = ("normal", "tall")
# How the overview draws the home (src/security-houses)
CONF_HOUSE: Final = "house"
HOUSES: Final = ("juju35", "country", "chalet", "coastal", "modern", "apartment", "cabin")
# Areas: where they are drawn, against what goes by itself (True: in the basement, False: inside, "outside"); their
# order; those left out of the house
CONF_HOUSE_BASEMENT: Final = "house_basement"
CONF_HOUSE_ORDER: Final = "house_order"
CONF_HOUSE_HIDDEN: Final = "house_hidden"
# Area -> what its room is drawn as there, when picked rather than told by its name
CONF_HOUSE_ROOMS: Final = "house_rooms"
ILLUSTRATIONS: Final = (
    "living",
    "lounge",
    "open_plan",
    "kitchen",
    "dining",
    "office",
    "games",
    "cinema",
    "gym",
    "bedroom",
    "baby",
    "kids",
    "teen",
    "guest",
    "bathroom",
    "toilet",
    "laundry",
    "hall",
    "corridor",
    "garage",
    "workshop",
    "cellar",
    "attic",
    "facade",
    "garden",
    "pool",
    "terrace",
    "balcony",
    "veranda",
)
# Area -> the car drawn in it when it is a garage: its id in the catalogue (juju35/vehicle-images) and its paint
CONF_HOUSE_CARS: Final = "house_cars"
# The cameras of the overview, by place: the large view, then the two small ones ("" or missing: chosen by the panel)
CONF_OVERVIEW_CAMERAS: Final = "overview_cameras"
OVERVIEW_PLACES: Final = 3
# The seconds before the names and the buttons over the cameras fade out (0: never)
CONF_OVERLAY_TIMEOUT: Final = "overlay_timeout"
OVERLAY_TIMEOUTS: Final = (0, 5)
# Camera -> the folder of its recordings in the media browser
CONF_RECORDINGS: Final = "recordings"
CONF_RECORDINGS_ADMIN: Final = "recordings_admin_only"
# How the Frigate cameras play (src/security-panel/camera/frigate.js), and the go2rtc stream of Frigate played in SD
CONF_FRIGATE_PLAYER: Final = "frigate_player"
FRIGATE_PLAYERS: Final = ("auto", "frigate", "home_assistant")
CONF_FRIGATE_SD_STREAM: Final = "frigate_sd_stream"
DEFAULT_FRIGATE_SD_STREAM: Final = "{camera}_sub"
DEFAULTS: Final = {
    "show_house": True,
    CONF_HOUSE: HOUSES[0],
    CONF_HOUSE_ROOMS: {},
    CONF_HOUSE_CARS: {},
    CONF_HOUSE_BASEMENT: {},
    CONF_HOUSE_ORDER: [],
    CONF_HOUSE_HIDDEN: [],
    "show_cameras": True,
    "overview_all": False,
    "show_people": True,
    # Where people are, but for home or away, is not shown to the other users
    "people_admin_only": False,
    # A lock left unlocked is no warning while someone is home and the alarm is disarmed
    "locks_at_home": False,
    "sidebar_badge": True,
    CONF_ADMIN_ONLY: False,
    CONF_PHONE_HEADER: "normal",
    CONF_OVERVIEW_CAMERAS: [],
    CONF_OVERLAY_TIMEOUT: 0,
    CONF_RECORDINGS: {},
    CONF_RECORDINGS_ADMIN: False,
    CONF_FRIGATE_PLAYER: "auto",
    CONF_FRIGATE_SD_STREAM: DEFAULT_FRIGATE_SD_STREAM,
}

# Device classes read, and the kind each one is in the panel
OPENING_SENSORS: Final = {"door": "door", "window": "window", "garage_door": "garage", "opening": "opening"}
OPENING_COVERS: Final = {"door": "door", "window": "window", "garage": "garage", "gate": "gate"}
DETECTORS: Final = {
    "smoke": "smoke",
    "carbon_monoxide": "co",
    "gas": "gas",
    "moisture": "leak",
    "tamper": "tamper",
    "motion": "motion",
    "occupancy": "motion",
}

# Sent when the options change: the open panels read their inventory again
SIGNAL_CHANGED = f"{DOMAIN}_changed"
