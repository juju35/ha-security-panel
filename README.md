# ha-security-panel

<!-- ha-marketplace:exclude-start -->
[![Marketplace](https://img.shields.io/badge/Marketplace-Custom-41BDF5.svg)](https://www.home-assistant.io/integrations/marketplace/)
[![HACS Validation](https://github.com/juju35/ha-security-panel/actions/workflows/hacs.yml/badge.svg)](https://github.com/juju35/ha-security-panel/actions/workflows/hacs.yml)
[![Validate](https://github.com/juju35/ha-security-panel/actions/workflows/validate.yml/badge.svg)](https://github.com/juju35/ha-security-panel/actions/workflows/validate.yml)
[![Lint](https://github.com/juju35/ha-security-panel/actions/workflows/lint.yml/badge.svg)](https://github.com/juju35/ha-security-panel/actions/workflows/lint.yml)
[![Release](https://img.shields.io/github/v/release/juju35/ha-security-panel)](https://github.com/juju35/ha-security-panel/releases/latest)
[![jsDelivr](https://data.jsdelivr.com/v1/package/gh/juju35/vehicle-images/badge)](https://www.jsdelivr.com/package/gh/juju35/vehicle-images)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://github.com/juju35/ha-security-panel/blob/main/LICENSE)
[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-FFDD00?logo=buymeacoffee&logoColor=black)](https://buymeacoffee.com/julienstep9)
<!-- ha-marketplace:exclude-end -->

<p align="center"><img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/custom_components/security_panel/brand/icon.png" alt="Security Panel" width="120"></p>

<p align="center">💛 <b>Free and open source.</b> Support my work with a coffee or a <a href="https://github.com/juju35/ha-security-panel">star on GitHub ⭐</a><br>
<a href="https://buymeacoffee.com/julienstep9"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" height="36"></a></p>

<p align="center">
  <a href="https://github.com/nielsfaber/alarmo"><img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/images/alarmo.png" alt="Alarmo" height="48"></a>&nbsp;&nbsp;
  <a href="https://ring.com"><img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/images/ring.png" alt="Ring" height="48"></a>&nbsp;&nbsp;
  <a href="https://www.verisure.com"><img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/images/verisure.png" alt="Verisure" height="48"></a>&nbsp;&nbsp;
  <a href="https://nuki.io"><img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/images/nuki.png" alt="Nuki" height="48"></a>&nbsp;&nbsp;
  <a href="https://august.com"><img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/images/august.png" alt="August" height="48"></a>&nbsp;&nbsp;
  <a href="https://yalehome.com"><img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/images/yale.png" alt="Yale" height="48"></a>&nbsp;&nbsp;
  <a href="https://csa-iot.org/all-solutions/matter/"><img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/images/matter.png" alt="Matter" height="48"></a>&nbsp;&nbsp;
  <a href="https://www.z-wave.com"><img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/images/zwave_js.png" alt="Z-Wave" height="48"></a>&nbsp;&nbsp;
  <a href="https://www.home-assistant.io/integrations/zha/"><img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/images/zha.png" alt="ZHA" height="48"></a>&nbsp;&nbsp;
  <a href="https://www.zigbee2mqtt.io"><img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/images/zigbee2mqtt.png" alt="Zigbee2MQTT" height="48"></a>&nbsp;&nbsp;
  <a href="https://reolink.com"><img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/images/reolink.png" alt="Reolink" height="48"></a>&nbsp;&nbsp;
  <a href="https://ui.com/camera-security"><img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/images/unifiprotect.png" alt="UniFi Protect" height="48"></a>&nbsp;&nbsp;
  <a href="https://www.onvif.org"><img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/images/onvif.png" alt="ONVIF" height="48"></a>&nbsp;&nbsp;
  <a href="https://frigate.video"><img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/images/frigate.png" alt="Frigate" height="48"></a>&nbsp;&nbsp;
  <a href="https://www.tapo.com"><img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/images/tapo.png" alt="Tapo" height="48"></a>&nbsp;&nbsp;
  <a href="https://www.netatmo.com"><img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/images/netatmo.png" alt="Netatmo" height="48"></a>
</p>

Home Assistant integration that adds a **Security** panel to the sidebar and answers one question: **is everything closed?**
The doors, windows, garage doors, gates and locks still open, with the button that closes them; the alarm and its modes;
the cameras, live; the smoke, gas, carbon monoxide and leak detectors; who is home, and what happened lately. It finds
them all by itself, whatever their brand.

[![Open your Home Assistant instance and open a repository inside the Marketplace.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=juju35&repository=ha-security-panel&category=integration)

| Overview | Overview, dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/screenshots/panel-overview.png" alt="Overview tab" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/screenshots/panel-overview-dark.png" alt="Overview tab, dark" width="400"> |

## Features

- **Is everything closed?** The answer first, then each thing still open with how long it has been, and its **Close** or **Lock** button
- **The house, room by room**: your areas on their floors in a house cut open, with what is open or in alert said in its room; 29 room pictures and seven types of house to choose from
- **Leaving** and **Going to bed**: the panel shows what it can do and what is left to close by hand; on your go it locks, closes, and arms the alarm once everything it closes is closed
- **Never a false "all closed"**: a sensor or a lock that does not answer is said, not counted as closed
- **Alarm**: its modes as round buttons in the top bar, on every tab, with its code asked when it wants one
- **Cameras**: live, with fullscreen, sound, picture in picture, pan & tilt, optical zoom (the zoom `number` of the camera, else its zoom buttons, which Reolink leaves disabled until you enable them), digital zoom, HD / SD, lamp, auto tracking, siren and privacy when they have them (a Reolink camera's are found whatever the language of its entity ids); a baby heard crying is marked on the image; a camera made private is not said offline; **hold to talk**, a microphone button held while you speak (Home Assistant's two-way audio, still a preview there: for the cameras whose integration supports it, over HTTPS); a **dual lens camera** (Reolink, Tapo C840) on one tile, one lens live and the other a still picture over it, taken again every 10 seconds, that a tap swaps and its − folds; the three of the overview, and the one shown large, are yours to choose
- **What a Reolink camera sees and needs**: beside its name, what was detected (someone at the door, a person, a vehicle, an animal, a package, a line crossed…), a battery that is low (20 % or less) or charging, a weak Wi-Fi; *Asleep*, not *Unavailable*, over a battery camera at rest
- **Reolink controls** on the image: manual recording, the patrol, the guard position in the middle of the pan & tilt pad, a doorbell's **quick replies**; before the siren, **Warn first** plays the camera's shorter warning. In fullscreen, a **settings** button opens the day and night mode, the floodlight's mode, the automatic reply and the doorbell's chime
- **From camera to camera in fullscreen**: swipe the image left or right, or press the left and right arrow keys (on a camera with pan & tilt, the keys move it); the page is back where it was on the way out
- **Every camera at once**: side by side in fullscreen, all on the overview, or their recordings played at the same moment
- **Frigate events** and **recordings** of the cameras: the events of the day as a timeline with their clips; the recordings over the 24 hours of the day, with speed, zoom, download and favourites; for Reolink, a filter by what was detected
- **Sensors**: what is still open first, then a tile per door, window, lock and detector, by type or by room, a door and its lock together, with filters that say how many they hold, and a search
- **Alarmo**: for administrators, what keeps the alarm from arming, and the options of each sensor and group, in the same rows
- **Detectors**: smoke, carbon monoxide, gas, water leaks, tampering and motion; an alert turns the panel red; low batteries are noted
- **Activity**: a timeline of 24 hours or 7 days (the alarm armed, who was home, what was open and for how long), and what happened, moment by moment, with a shield on what was opened while the alarm was armed or nobody was home
- **Sidebar badge**: how many things are still open, red during an alert, on every page of Home Assistant
- **Illustrated top bar**, with a picture for each tab, that follows the home: the shield and its padlock, the door, the window and the garage open or closed, a detector in alert, the cameras that film, the siren; it folds while scrolling and on a phone; night with a dark theme
- Nothing to list by hand, everything set up from the interface, 22 languages

## Supported integrations

The panel reads Home Assistant's own kinds of entities, so any integration that provides them works:

| What | Entities | Integrations, among others |
|---|---|---|
| Alarm | [`alarm_control_panel`](https://www.home-assistant.io/integrations/alarm_control_panel/) | <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/images/alarmo.png" alt="Alarmo" width="16"> [Alarmo](https://github.com/nielsfaber/alarmo), <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/images/ring.png" alt="Ring" width="16"> [Ring](https://www.home-assistant.io/integrations/ring/), <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/images/verisure.png" alt="Verisure" width="16"> [Verisure](https://www.home-assistant.io/integrations/verisure/), [Manual](https://www.home-assistant.io/integrations/manual/) |
| Locks | [`lock`](https://www.home-assistant.io/integrations/lock/) | <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/images/nuki.png" alt="Nuki" width="16"> [Nuki](https://www.home-assistant.io/integrations/nuki/), <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/images/august.png" alt="August" width="16"> [August](https://www.home-assistant.io/integrations/august/), <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/images/yale.png" alt="Yale" width="16"> [Yale](https://www.home-assistant.io/integrations/yale/), <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/images/matter.png" alt="Matter" width="16"> [Matter](https://www.home-assistant.io/integrations/matter/), <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/images/zwave_js.png" alt="Z-Wave" width="16"> [Z-Wave](https://www.home-assistant.io/integrations/zwave_js/), <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/images/zha.png" alt="ZHA" width="16"> [ZHA](https://www.home-assistant.io/integrations/zha/), <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/images/zigbee2mqtt.png" alt="Zigbee2MQTT" width="16"> [Zigbee2MQTT](https://www.zigbee2mqtt.io) |
| Openings | [`binary_sensor`](https://www.home-assistant.io/integrations/binary_sensor/) of class `door`, `window`, `garage_door`, `opening`; [`cover`](https://www.home-assistant.io/integrations/cover/) of class `door`, `window`, `garage`, `gate`, and `shutter` when chosen | <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/images/zha.png" alt="ZHA" width="16"> [ZHA](https://www.home-assistant.io/integrations/zha/), <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/images/zigbee2mqtt.png" alt="Zigbee2MQTT" width="16"> [Zigbee2MQTT](https://www.zigbee2mqtt.io), <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/images/zwave_js.png" alt="Z-Wave" width="16"> [Z-Wave](https://www.home-assistant.io/integrations/zwave_js/), <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/images/matter.png" alt="Matter" width="16"> [Matter](https://www.home-assistant.io/integrations/matter/) |
| Cameras | [`camera`](https://www.home-assistant.io/integrations/camera/) | <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/images/reolink.png" alt="Reolink" width="16"> [Reolink](https://www.home-assistant.io/integrations/reolink/), <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/images/unifiprotect.png" alt="UniFi Protect" width="16"> [UniFi Protect](https://www.home-assistant.io/integrations/unifiprotect/), <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/images/onvif.png" alt="ONVIF" width="16"> [ONVIF](https://www.home-assistant.io/integrations/onvif/), <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/images/frigate.png" alt="Frigate" width="16"> [Frigate](https://github.com/blakeblackshear/frigate-hass-integration), <img src="https://raw.githubusercontent.com/juju35/ha-tapo/main/custom_components/tapo_cameras/brand/icon.png" alt="Tapo" width="16"> [Tapo](https://github.com/juju35/ha-tapo), <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/images/netatmo.png" alt="Netatmo" width="16"> [Netatmo](https://www.home-assistant.io/integrations/netatmo/) |
| Detectors | `binary_sensor` of class `smoke`, `carbon_monoxide`, `gas`, `moisture`, `tamper`, `motion`, `occupancy` | <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/images/zha.png" alt="ZHA" width="16"> [ZHA](https://www.home-assistant.io/integrations/zha/), <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/images/zigbee2mqtt.png" alt="Zigbee2MQTT" width="16"> [Zigbee2MQTT](https://www.zigbee2mqtt.io), <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/images/zwave_js.png" alt="Z-Wave" width="16"> [Z-Wave](https://www.home-assistant.io/integrations/zwave_js/), <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/images/matter.png" alt="Matter" width="16"> [Matter](https://www.home-assistant.io/integrations/matter/) |
| Doorbell | [`event`](https://www.home-assistant.io/integrations/event/) of class `doorbell` | <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/images/ring.png" alt="Ring" width="16"> [Ring](https://www.home-assistant.io/integrations/ring/), <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/images/unifiprotect.png" alt="UniFi Protect" width="16"> [UniFi Protect](https://www.home-assistant.io/integrations/unifiprotect/) |
| People | [`person`](https://www.home-assistant.io/integrations/person/) | Home Assistant's own |

## Prerequisites

- Home Assistant 2025.8 or later
- At least one thing to watch: a lock, a door or window sensor, a motorised opening, a camera, a detector or an alarm, from any integration
- For the doors and windows, the right **device class** on their sensors (*Door*, *Window*, *Garage door*…): an entity's settings, **Show as**, change it

<!-- ha-marketplace:exclude-start -->
## Installation

### Via the Marketplace (recommended)

Click the button below to add the repository directly:

[![Add to the Marketplace](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=juju35&repository=ha-security-panel&category=integration)

Then click **Install** and restart Home Assistant.

Or manually:

1. Open **Settings → Marketplace → Add from link** (top right; this needs a GitHub account connected)
2. Add `https://github.com/juju35/ha-security-panel` — Type: **Integration**
3. Open **Security Panel** and click **Install**
4. Restart Home Assistant

### Manual

1. Download `security_panel.zip` from the [latest release](https://github.com/juju35/ha-security-panel/releases/latest)
2. Extract it to `/config/custom_components/security_panel/`
3. Restart Home Assistant and add the **Security Panel** integration
<!-- ha-marketplace:exclude-end -->

## Configuration

[![Add integration](https://my.home-assistant.io/badges/config_flow_start.svg)](https://my.home-assistant.io/redirect/config_flow_start/?domain=security_panel)

**Settings → Devices & services → Add integration → Security Panel**. The **Security** panel is then in the sidebar.

### Tabs

The panel is at `/security-panel`, and each tab has an address of its own to link to from a dashboard:

| Tab | Address | What it shows |
|---|---|---|
| **Overview** | `/security-panel/overview` | The answer, **Leaving** and **Going to bed**, the house with the state of each room, what is still open with its button, the cameras, who is home, the latest moments and the last 24 hours |
| **Cameras** | `/security-panel/cameras` | Every camera, live, with its controls; **Events** and **Recordings** when there are some |
| **Sensors** | `/security-panel/sensors` | Every lock, door, window, garage door and gate with its state, how long it has been open, a low battery and its button; smoke, carbon monoxide, gas, water leaks, motion and tampering; with [Alarmo](#alarmo), their options in the alarm |
| **Activity** | `/security-panel/activity` | The last 24 hours on a timeline, a line per thing, or the last 7 days, a line per day; the moments, what is still open and the numbers of the period, with filters: openings, alarm, detectors, people |
| **Alarm** | `/security-panel/alarm` | With [Alarmo](#alarmo), for administrators: its modes, codes and notifications |
| **Settings** | `/security-panel/settings` | The display settings and what was found in Home Assistant, for administrators |

On the **Overview**, a room of the house shows its sensors and its cameras when pressed, and has a blue frame while something moves in it. The rooms are the areas that have a lock, an opening or a detector, on the floors set in **Settings → Areas, labels & zones**; without floors, the bedrooms and the bathrooms are upstairs and the cellar under the ground. A room is drawn after its name, else after the icon of its area, among 28 pictures; another one can be picked in **Settings**. The areas outside (garden, terrace, driveway…) and what is in no area are under the house. An attic is drawn under the roof in the juju35 house, the country house and the chalet, and as a room over every floor in the others, whatever its floor.

In **Sensors**, **By type** and **By room** are kept in the browser; by room, what is open is in its room too.

The addresses of the former tabs, `/security-panel/openings` and `/security-panel/detectors`, lead to **Sensors**. A tab with nothing to show is hidden. The alarm's modes are in the top bar of them all. The integration creates no entity.

### Options

All optional, in the form of the integration and later under **Configure**:

| Option | Default | Description |
|---|---|---|
| Main alarm | the first found | The alarm shown and armed, when there are several |
| Count roller shutters as openings | off | An open shutter then counts as something still open |
| Entities to leave out | none | Never shown nor counted, for example a window that is always open |
| Areas to leave out | none | Everything in these areas, for example the garage |
| Floors to leave out | none | Every area of these floors |
| Integrations to leave out | none | Everything these integrations bring, for example the doors and locks of a car. A camera also read by Frigate stays when only Frigate is left out |

### Settings

In the panel's **Settings** tab, for administrators:

| Setting | Default | Description |
|---|---|---|
| Show the house, room by room, on the overview | on | Off, or without any area, a tile per family stands for it: locks, doors, windows, detectors… |
| Type of house | juju35 house | juju35 house, country house, chalet, seaside house, modern house, apartment (without the floors of the neighbours when the whole building does not fit in the height of the window) or mobile home |
| Rooms and illustrations | Automatic | What each room of the house is drawn as, when its name was not understood or another picture suits it better; where it is: inside, in the basement (a cellar on no floor is by itself) or outside (a garden or a terrace is by itself), among the places such a room can have, its place on its floor, by dragging its handle or with the arrows, and whether it is in the house: what is open or in alert in a room left out is still listed. Kept by area, for this panel only |
| Car of a garage | The green one | Under the line of a garage: your own car, one of the 456 of the [catalogue](https://juju35.github.io/vehicle-images/), in a factory paint or any other colour. It is loaded from [jsDelivr](https://www.jsdelivr.com) only when a car is chosen; without internet access, the garage keeps the green one |
| Show the cameras on the overview | on | Off, they only play in their tab |
| Cameras on the overview | Automatic | With three cameras or more: the one in the large view and those in the two small ones. A camera chosen keeps its place when it is offline; in privacy mode, it leaves it to the next one. Automatic: the first cameras online, by area then by name |
| Cameras shown | Three | With more than three cameras. All: the others under the large view, in their lighter stream (SD) when they have one. Each one is a live stream: on a slow network, keep Three |
| Names and buttons on the cameras | Shown | Gone after 5 s: they fade out, in the panel as in fullscreen, and come back with a touch, a mouse move or a key. A motion or a sound heard stays on screen |
| Frigate: player | Automatic | With Frigate cameras. Automatic: Home Assistant's player, and Frigate's sub-stream in SD. Frigate (go2rtc): every stream straight from Frigate's go2rtc, through the Frigate integration. Home Assistant: never Frigate's. A stream of Frigate that brings no picture gives way to Home Assistant's player |
| Frigate: SD stream | `{camera}_sub` | The stream of Frigate's go2rtc configuration played in SD, `{camera}` being the name of the camera in Frigate. Emptied, it goes back to the default |
| Recordings | none | The folder of each camera's recordings, see [Recordings](#recordings). Tapo and Reolink cameras are left out: theirs are found by themselves |
| Recordings for administrators only | off | The other users don't have the recordings in the panel. It hides them, it is not an access right: Home Assistant's media browser still lists them for every user, unless the option of the same name is on for the camera in Tapo Cameras (ha-tapo, 1.6.2 or newer) |
| Show who is home | on | The people on the overview |
| Location of people for administrators only | off | The other users see who is home or away, not the name of the place, on the overview and in the activity, and a click on a person no longer opens their location. It hides it in the panel, it is not an access right: Home Assistant's own pages, such as the map, still show it |
| Locks may stay unlocked while someone is home | off | For locks that open by themselves on your return, for example. While a person of Home Assistant is *Home* and the main alarm, if any, is disarmed, an unlocked lock is still said unlocked, but is no longer a warning nor counted in the sidebar. A jammed one always is, and **Leaving** and **Going to bed** still lock them |
| Count of open things in the sidebar | on | The badge of the sidebar |
| Header on phones | Normal | Tall: a 134 px header on phones, with the scene of the tab under the title and the buttons |
| Administrators only | off | Off, every user has the panel, and sees in it the entities they may see |

### Alarmo

With [Alarmo](https://github.com/nielsfaber/alarmo), an administrator sets up the whole alarm in the panel: its sensors in the **Sensors** tab, the rest in the **Alarm** tab. The other users, and a home without Alarmo, have the same sensors without these options, and no Alarm tab.

In **Sensors**:


- A tile says the modes the sensor watches in, and **Blocks arming** when it keeps the alarm from arming as it is now
- Pressed, it opens every option of the sensor at its side, over the page on a phone: modes, groups, area, type, delays, arm on close, bypass (and in which modes), allow open, trigger when unavailable, always on. Nothing changes before **Save**
- **Add** puts a sensor in the alarm with the options Alarmo gives its type, in the first area, and opens its options for you to check. **Another sensor** lists the other binary sensors of Home Assistant
- **Sensor groups** trigger only when several of their sensors detect within a time window. Alarmo deletes a group left with one sensor: the panel says so before
- A door and its lock share a tile when they are on the same device, or have the same name in the same area; otherwise each has its own

In **Alarm**, a switch applies at once; the fields of an unfolded row wait for **Save**:

- **Modes**: the modes of each area with their exit delay, entry delay and alarm duration; the areas; the master alarm, disarm after an alarm, ignore the open sensors after an alarm; MQTT and its topics
- **Codes**: when a code is asked, its format, and the users: rights, override code, areas. To change a code, Alarmo asks for the current one. The panel never shows a code
- **Notifications**: who is told, on which event, in which modes and with which message (**Try it** sends it), and the actions on an entity: a siren, a light, a lock, a cover…

Deleting asks first, and says what goes with it: Alarmo deletes the sensors, the notifications and the actions of an area with the area.

Alarmo keeps the configuration: its own panel, its entities and your automations go on as before.

### Events

With [Frigate](https://github.com/blakeblackshear/frigate-hass-integration) cameras, the **Cameras** tab has an **Events** view: the events of the day by hour, a filter by camera and by object (person, animal, vehicle), and the clip of the one chosen, its camera live or the download. A clip is only loaded once it is played. While Frigate is unavailable, the native camera it reads (Tapo…) plays in its place, with *Frigate unavailable* on the picture.

### Recordings

The **Recordings** view shows a camera's recordings from Home Assistant's media: the day, its 24 hours with a block per recording (a tap plays that moment), and the recordings side by side; play / pause, position, speed, zoom, sound, a picture of the moment, download, fullscreen and **Live**. A star keeps a recording in the **Favourites**, saved with your Home Assistant user. No video is loaded before it is chosen. The buttons beside play go to the previous and the next recording, one that follows within 5 seconds plays by itself, and the hour under the pointer shows on the 24 hours. Keys: Space to play, ← and → for 10 seconds, M for the sound, F for fullscreen.

**All cameras** plays them together: a picture per camera, one clock and one play button, and a line per camera over the day. A tap on a line goes to that moment; only the cameras that filmed then play, without their sound until you ask for it, and a moment nobody filmed is skipped. A tap on a picture opens that camera alone at the same moment.

- With **Tapo Cameras** ([ha-tapo](https://github.com/juju35/ha-tapo), 1.6.0 or newer) and an SD card in the camera, there is nothing to set. A recording is copied from the camera the first time it is played, and plays while it is copied with ha-tapo 1.8.0 or newer; before, it starts once it is whole: count 25 s or so for 1:40. Played again, it starts at once
- With **Reolink**, there is nothing to set either: the recordings of its SD card, Home Hub or NVR play as a stream (HLS), in SD until you ask for HD, with a filter by what was detected (person, vehicle, animal, package, alert) and how full the storage is; they have no download button
- With anything else that writes its recordings in Home Assistant's media, give each camera its folder in the **Settings** tab: `/media/front_door`, or a `media-source://…` address of the media browser

The days and the hours are read from the names: a folder per day (`2026-12-23`, `20261223`, `23.12.2026`) or year / month / day folders, or files that say their day (`2026-12-23_10-15-00.mp4`); files named after their start, and their end when they say it (`10-15-00_10-16-02.mp4`, `101500.mp4`). A picture with the same start (`10-15-00.jpg`) is the thumbnail. The browser must be able to play the files (MP4 with H.264; H.265 depends on the device).

### Diagnostics

To report a problem, download the diagnostics from **Settings → Devices & services → Security Panel → ⋮ → Download diagnostics** and attach them to the issue (they only count what was found: no name, no state).

## Screenshots

### Overview, leaving and an alert

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/screenshots/panel-overview.png" alt="Overview tab" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/screenshots/panel-overview-dark.png" alt="Overview tab, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/screenshots/panel-overview-room.png" alt="The sensors of a room" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/screenshots/panel-overview-room-dark.png" alt="The sensors of a room, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/screenshots/panel-leaving.png" alt="Leaving: what will be closed" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/screenshots/panel-leaving-dark.png" alt="Leaving: what will be closed, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/screenshots/panel-alert.png" alt="A water leak" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/screenshots/panel-alert-dark.png" alt="A water leak, dark" width="400"> |

### Sensors and cameras

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/screenshots/panel-sensors.png" alt="Sensors tab with Alarmo, the options of a window" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/screenshots/panel-sensors-dark.png" alt="Sensors tab with Alarmo, the options of a window, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/screenshots/panel-sensors-room.png" alt="Sensors tab, by room" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/screenshots/panel-sensors-room-dark.png" alt="Sensors tab, by room, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/screenshots/panel-sensors-plain.png" alt="Sensors tab without Alarmo" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/screenshots/panel-sensors-plain-dark.png" alt="Sensors tab without Alarmo, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/screenshots/panel-cameras.png" alt="Cameras tab" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/screenshots/panel-cameras-dark.png" alt="Cameras tab, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/screenshots/panel-cameras-lens.png" alt="A dual lens camera of the garden: its telephoto lens as a small picture over the wide one" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/screenshots/panel-cameras-lens-dark.png" alt="A dual lens camera of the garden, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/screenshots/panel-events.png" alt="Events of the Frigate cameras" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/screenshots/panel-events-dark.png" alt="Events of the Frigate cameras, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/screenshots/panel-recordings.png" alt="Recordings of a camera on a timeline" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/screenshots/panel-recordings-dark.png" alt="Recordings of a camera on a timeline, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/screenshots/panel-recordings-all.png" alt="Recordings of every camera at the same moment" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/screenshots/panel-recordings-all-dark.png" alt="Recordings of every camera at the same moment, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/screenshots/panel-wall.png" alt="Every camera in fullscreen" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/screenshots/panel-wall-dark.png" alt="Every camera in fullscreen, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/screenshots/panel-overview-all.png" alt="Overview with every camera" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/screenshots/panel-overview-all-dark.png" alt="Overview with every camera, dark" width="400"> |

### Activity and settings

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/screenshots/panel-alarm.png" alt="Alarm tab, the modes and their delays" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/screenshots/panel-alarm-dark.png" alt="Alarm tab, the modes and their delays, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/screenshots/panel-alarm-codes.png" alt="Alarm tab, the codes and the users" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/screenshots/panel-alarm-codes-dark.png" alt="Alarm tab, the codes and the users, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/screenshots/panel-alarm-notifications.png" alt="Alarm tab, the notifications and the actions" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/screenshots/panel-alarm-notifications-dark.png" alt="Alarm tab, the notifications and the actions, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/screenshots/panel-activity.png" alt="Activity tab" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/screenshots/panel-activity-dark.png" alt="Activity tab, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/screenshots/panel-activity-week.png" alt="Activity tab, the last 7 days" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/screenshots/panel-activity-week-dark.png" alt="Activity tab, the last 7 days, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/screenshots/panel-settings.png" alt="Settings tab" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/screenshots/panel-settings-dark.png" alt="Settings tab, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/screenshots/panel-settings-room.png" alt="Picking the picture of a room" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/screenshots/panel-settings-room-dark.png" alt="Picking the picture of a room, dark" width="400"> |

### On a phone

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/screenshots/panel-phone.png" alt="Panel on a phone" width="260"> | <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/screenshots/panel-phone-dark.png" alt="Panel on a phone, dark" width="260"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/screenshots/panel-sensors-phone.png" alt="Sensors tab on a phone" width="260"> | <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/screenshots/panel-sensors-phone-dark.png" alt="Sensors tab on a phone, dark" width="260"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/screenshots/panel-sensors-phone-options.png" alt="The options of a sensor on a phone" width="260"> | <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/screenshots/panel-sensors-phone-options-dark.png" alt="The options of a sensor on a phone, dark" width="260"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/screenshots/panel-activity-phone.png" alt="Activity tab on a phone" width="260"> | <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/screenshots/panel-activity-phone-dark.png" alt="Activity tab on a phone, dark" width="260"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/screenshots/panel-phone-tall.png" alt="On a phone, tall header" width="260"> | <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/screenshots/panel-phone-tall-dark.png" alt="On a phone, tall header, dark" width="260"> |

### Animations

**Top bar**: a radar turns around the shield; what is open or in alert is ringed (still when the system asks for reduced motion).

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/screenshots/banner-open.gif" alt="Top bar, two things open" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/screenshots/banner-open-dark.gif" alt="Top bar, two things open, dark" width="400"> |
| <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/screenshots/banner-alarm.gif" alt="Top bar, alarm triggered" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-security-panel/main/screenshots/banner-alarm-dark.gif" alt="Top bar, alarm triggered, dark" width="400"> |

## How it works

- Hidden and disabled entities, groups and diagnostic sensors are left out; hide an entity in Home Assistant to take it out of the panel. A disabled one still in Alarmo's configuration shows only when it keeps the alarm from arming
- A garage door opener that also has a contact sensor is one opening; the motion of a camera is shown on its image
- A lock counts as closed only when it is `locked`, unless [a setting](#settings) lets it stay unlocked while someone is home; a cover, only when it is `closed`
- **Leaving** arms away, **Going to bed** arms night (home when the alarm has no night mode); an alarm already armed is left as it is. The panel waits, open, for what it closes: closing or cancelling it before the end leaves the alarm as it is
- A lock that asks for a code is locked from its own button. Unlocking, opening and closing always ask first; codes are sent to Home Assistant and never kept
- Cameras play as elsewhere in Home Assistant: WebRTC when the camera offers it, HLS or still pictures otherwise. When its WebRTC fails, a camera plays HLS alone, and WebRTC is tried again from time to time; each camera stops when it is off screen
- A tap on a camera opens it fullscreen, a second one leaves it. **Zoom**: pinch with two fingers or on a trackpad, or double-tap a point for 2.5×, up to 5×; one finger or the mouse then moves the image, the mouse wheel zooms in fullscreen, and the zoom level at the top left goes back to the whole image. The zoom is digital: HD shows more detail
- **All in fullscreen**, in the Cameras tab, fills the screen with every camera; a tap on one shows it alone, and leaving it goes back to them all. With more than four, the ones that have a lighter stream (SD) play it, to spare the network
- Fullscreen plays in **HD**, whatever the HD / SD switch of the Cameras tab says, with a switch of its own for that camera alone. A Tapo camera has a single stream for everyone: its **Stream quality** is changed for the time of the fullscreen, then put back
- The activity comes from Home Assistant's [logbook](https://www.home-assistant.io/integrations/logbook/), or its history without it; the states when the period starts, from its recorder
- A moment gathers a door and its lock within 5 minutes, or someone's return or departure with the door and the alarm around it; opened, it lists each change
- **This is not an alarm system**: it shows and drives yours. For smoke and carbon monoxide, trust the siren of your detectors

To debug:

```yaml
logger:
  logs:
    custom_components.security_panel: debug
```

## Development

```bash
npm ci && npm test              # assembles the panel from src/, then tests it
pip install -r requirements_test.txt && pytest
npm run screenshots             # README captures (Playwright + ffmpeg)
```

The panel is written as modules in `src/`; `npm run build` assembles the files the integration serves (not committed). The screenshots are rendered by the **Screenshots** workflow on each pull request and committed to its branch by the screenshots bot.

### Releasing

1. Bump the version in `custom_components/security_panel/manifest.json`, `const.py`, `src/security-panel/core.js`, `package.json` and `package-lock.json`
2. Add a `## <version>` section at the top of [CHANGELOG.md](https://github.com/juju35/ha-security-panel/blob/main/CHANGELOG.md)
3. Merge to `main`, then run the **Release** workflow by hand (`gh workflow run release.yml`): it creates the tag and the GitHub release with the changelog sections as notes

## Translations

The integration and the panel follow the language of Home Assistant. Currently supported:

| Language | Code |
|---|---|
| Français | `fr` |
| English | `en` |
| Deutsch | `de` |
| Español | `es` |
| Српски | `sr` |
| Srpski (latinica) | `sr-Latn` |
| Italiano | `it` |
| Nederlands | `nl` |
| Português | `pt` |
| Português (Brasil) | `pt-BR` |
| Polski | `pl` |
| Română | `ro` |
| Dansk | `da` |
| Svenska | `sv` |
| Български | `bg` |
| Русский | `ru` |
| Українська | `uk` |
| Magyar | `hu` |
| Slovenčina | `sk` |
| Čeština | `cs` |
| Slovenščina | `sl` |
| Latviešu | `lv` |
| Ελληνικά | `el` |

Contributions for additional languages are welcome!

## Credits

The brand names and logos shown belong to their owners and are used only to identify the integrations this panel works with. This project is not affiliated with or endorsed by any of them.

## License

[MIT](https://github.com/juju35/ha-security-panel/blob/main/LICENSE)

## Support

If you find this project useful, you can support its development:

<a href="https://buymeacoffee.com/julienstep9"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" height="50"></a>
