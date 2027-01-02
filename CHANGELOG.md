# Changelog

## 2.14.2 - 2027-01-02

### Performance
- The JavaScript files of the release are minified: they are about a quarter smaller, so dashboards download and read them faster. Nothing else changes.

## 2.14.1 - 2026-12-30

### Fixes
- **Home Assistant's app for the Mac**: the cameras no longer stop at an error (*':fullscreen' is not a valid selector*) as the page opens. Its pages have no fullscreen of their own, and the buttons over the small images had lost their size and their place.

## 2.14.0 - 2026-12-30

### Features
- **Tapo recordings start sooner** (as on ha-camera): with [ha-tapo](https://github.com/juju35/ha-tapo) 1.8.0 or newer, a recording plays while it is copied from the camera, in the Cameras tab, with every camera at once too. A moment not copied yet plays as soon as the copy reaches it. Where that is not possible, it plays once it is whole, as before.

### Fixes
- **Reolink recordings**: one that Home Assistant's player can't play now says so, instead of loading for ever.
- **Recordings, the page no longer goes up** when another day or another camera is chosen.
- **Recordings, a moment past what is copied**: chosen while the recording is still on its way, or with the arrow keys, it plays there, not earlier.
- **Recordings, back on the page** after it was hidden: the video goes on where it was, and stays paused if it was.
- **Recordings, an address that no longer plays** is asked for again at the next try.

### Performance
- **Recordings**: choosing one, or a new one that comes, no longer draws the whole list again: the pictures, the focus and the scroll stay. Nothing is written to the page while nothing changes.

## 2.13.0 - 2026-12-30

### Features
- **Reolink recordings**, found by themselves (SD card, Home Hub, NVR): a filter by what was detected, a mark on each recording, an SD / HD switch and how full the storage is.
- **Reolink cameras**, on the image: what was detected (visitor, person, vehicle, animal, package, line crossed…), a low or charging battery, a weak Wi-Fi, *Asleep* over a battery camera at rest; buttons for the manual recording, the patrol, the guard position and a doorbell's quick replies; **Warn first** before the siren.
- **Camera settings** in fullscreen, behind one button: day and night mode, floodlight mode, automatic reply, doorbell chime.
- **Fullscreen**: swipe the image, or press the left and right arrow keys, to go to the next camera.
- **Recordings**: previous and next buttons, a recording that follows within 5 seconds plays by itself, the hour under the pointer on the 24 hours, and the keyboard (Space, arrows, M, F).
- **Overview**: a room shows its cameras with its sensors, and has a blue frame while something moves in it.
- **Activity**: a shield on what was opened while the alarm was armed or nobody was home.
- **Sensors**: each filter says how many it holds, and a search without result has a button to show them all again.
- Contributed by @damien51 (#61, #62, #63): thank you!

### Performance
- What a camera's device offers is looked for once, no longer at every state change of the home.

## 2.12.0 - 2026-12-29

### Features
- **Reolink** cameras: a button for the auto tracking, and a mark on the image when a baby is heard crying, as with Tapo Cameras.

### Fixes
- **Reolink** in any language: the HD and SD streams, the two lenses and the snapshot cameras are told by their translation keys, no longer by the English words of their entity ids.
- **Overview**: a camera made private is no longer counted as offline when it stops answering meanwhile, as Reolink's do.

### Performance
- The panel opens faster the first time after an update, away from home above all: Home Assistant now sends the files of the integration compressed, 180 KB instead of 610 KB
- Dual lens cameras: the cameras of the home are read once, no longer at every state change.
- Optical zoom: the bounds of the slider are written only when they change, no longer at every state change.

## 2.11.0 - 2026-12-29

### Features
- **Overview**: a new picture for a room that is a kitchen, a dining room and a living room in one, with its fridge, its oven and its hob, a table and a sofa. A room named *Open space*, *Pièce de vie*, *Wohnküche* or *Kitchen and living* gets it by itself; for the others, it is in the choice of illustrations.

## 2.10.1 - 2026-12-29

### Fixes
- **Overview**: the apartment building loses the floors of its neighbours as soon as the bottom of the house would be out of the screen, measured on the page and again when the window changes. It went by a fixed height of window, so it stayed whole on screens where it did not fit.

## 2.10.0 - 2026-12-29

### Features
- **Overview**: the apartment building fits the screen: on a computer too low for the whole of it, it is drawn without the floors of its neighbours. The rooms keep their size, and the floors are back in a taller window.

## 2.9.0 - 2026-12-28

### Features
- **Overview**: the car in a garage can be yours, one of the 456 cars of the catalogue, in a factory paint or any other colour (**Settings** → **Rooms and illustrations**, under the garage). The drawing is loaded from jsDelivr only when a car is chosen; without a choice nothing changes.

## 2.8.0 - 2026-12-27

### Features
- **Cameras**: with the pan & tilt arrows, a bar moves the camera's own lens (its optical zoom): − and + (hold to keep zooming), with a slider between them when the camera tells its zoom. Found by itself: a zoom `number` (Reolink, UniFi Protect), else the zoom buttons (Reolink's *PTZ zoom in* and *PTZ zoom out*, to enable in Home Assistant). A camera that zooms without turning gets the bar alone.
- **Dual lens cameras** (Reolink, Tapo C840): both lenses share one tile, one large and live, the other a small still picture over it (one stream only). A tap on it swaps the lenses, its − button folds it. The arrows, the zoom and the preset positions follow the large lens.
- **Hold to talk**: a microphone button speaks through the camera while it is held, red once the camera hears you; the camera's sound comes on for the answer. It is Home Assistant's own two-way audio: the button shows on the cameras whose integration supports it (Reolink, Ring, Tapo Cameras), over WebRTC, when Home Assistant is opened over HTTPS.

### Fixes
- **Dual lens cameras** (Reolink): the lamp, the siren and the privacy switch, which Home Assistant 2026.12 keeps on the camera's own device, are found from each lens; one lens' stream is no longer taken for the other's SD stream.
- **Cameras**: the list of the preset positions keeps its dark look in Safari and other WebKit browsers, whatever the system draws.
- **Cameras**: on a phone, the light, tracking and siren buttons no longer fall on the pan & tilt arrows.
- Near the end of a page, leaving fullscreen no longer scrolls the page up: a camera, the whole wall and the recordings.

## 2.7.1 - 2026-12-27

### Fixes
- **House**: the car of the garage is a new, more detailed green one.

## 2.7.0 - 2026-12-27

### Features
- **Rooms and illustrations**: drag a room by its handle to put it elsewhere on its floor; the arrows are still there.

## 2.6.0 - 2026-12-27

### Features
- **Rooms and illustrations**: **House**, **Basement** or **Outdoors**, chosen on the line of each room. Only the places such a room can have are offered: a living room stays in the house, a garden outside, a garage goes anywhere; a choice made before that is not one of them is ignored. The rooms left out are at the end of the list. A room drawn as a garden, a pool, a terrace or a house front goes outside by itself; a balcony or a conservatory is part of the house. What is outdoors is drawn on the grass under the house, and is now in the list too: it can be sorted or left out.

### Fixes
- **House**: the car of the garage is drawn anew, with real proportions, wheel arches and its cable plugged in the nose.

## 2.5.1 - 2026-12-27

### Fixes
- **House**: the bedroom has its double bed, with a table and a lamp on each side; it was drawn as a child's room. The child's room gets the bed with the bear, and its shelf of toys and its wardrobe where there is space.

## 2.5.0 - 2026-12-27

### Features
- **Locks may stay unlocked while someone is home**, a new setting, off by default: for locks that open by themselves on your return, say. The panel still says the lock is unlocked, with its **Lock** button, but no longer as a warning, nor in the count of the sidebar. The warning comes back once everybody has left or the main alarm is no longer disarmed, and a jammed lock always warns. **Leaving** and **Going to bed** still lock it (#48).

## 2.4.1 - 2026-12-26

### Fixes
- **Cameras**: the red dot of a live image shows once its stream plays, and the spinner comes back when the stream drops, until it plays again (juju35/ha-camera#127).

## 2.4.0 - 2026-12-26

### Features
- **28 room pictures** in the house of the overview, in place of the former furnished rooms: living room, lounge, home cinema, gym, baby's room, guest room, workshop, attic, veranda… each with its own look by night.
- **juju35 house**, a new type of house with its attic, now the default one. A type picked before stays.
- **Attic**: the area of an attic is drawn under the roof of the juju35 house, the country house and the chalet, with its label and its state, and as a room over every floor in the other houses, whatever its floor in Home Assistant.
- **Rooms and illustrations**, in Settings: how each room was understood, and a window to pick another picture for it. It applies to this panel only.
- **Basement, order, rooms left out**: for each room, whether it is drawn **in the basement**, its place on its floor with the arrows, and whether it is in the house at all; what is open or in alert in a room left out is still listed. A cellar on no floor in Home Assistant is drawn under the ground by itself.
- **Cabin** is now called **Mobile home**.

### Fixes
- A room is told by its name first, then by the icon of its area, with more names known in the 22 languages.

## 2.3.1 - 2026-12-26

### Fixes
- **Sensors disabled in Home Assistant** but still in Alarmo's configuration are no longer listed in the Sensors tab as *Unavailable* (#42). One that keeps the alarm from arming stays, to say why.
- **A sensor that is not in the alarm** has the color of its state, no longer grey: a closed car door is green as the others (#42). *Not in the alarm* still says it.
- **Recordings**: four texts were missing. A folder without recordings said *rec_no_days*, the favourites without any *rec_no_favs*, and the day and the position had no name for screen readers.

## 2.3.0 - 2026-12-26

### Features
- **Player of the Frigate cameras**, in Settings when there are some: automatic (Home Assistant's player, Frigate's sub-stream in SD), always Frigate's go2rtc, or Home Assistant's player only. Their **SD stream** can have another name than `{camera}_sub` (#39). The live view of the events follows it.
- **Frigate unavailable**: its native camera (Tapo…) plays in its place, with *Frigate unavailable* on the picture and its own motion sensor; without one, the tile says it instead of *Unavailable*.

### Fixes
- **A Frigate stream moved in the page**, when the cameras change places for instance, plays on. It was given up after 15 seconds although its picture was there, and Home Assistant's player took over (#39). Moved while it connects, the session before it no longer makes the new one fail.

## 2.2.3 - 2026-12-26

### Fixes
- **The toilet has its own picture** in the house, no longer the one of a bathroom. A bathroom that also has the toilet in its name stays a bathroom.

## 2.2.2 - 2026-12-26

### Fixes
- **The whole house is at night with a dark theme**, for the six types of house: the walls, the roof, the street and the rooms are darkened with the sky, as in the House tab of System Hub. Only the sky and what is behind the house were.

## 2.2.1 - 2026-12-25

### Fixes
- **Country house**: the chimney goes down into the roof, it no longer floats above the slope, and no sky shows between the tiles and the beam.

## 2.2.0 - 2026-12-25

### Features
- **Overview**, redrawn around **the house, cut open**: a room per area of Home Assistant, on its floor, with a check when all is well, and what is open or in alert said in the room, with for how long. A room pressed shows its sensors at the side, in place of **To close**; an alert opens its room by itself. What is outside or in no room is under the house, with the low batteries and the last motion. The rooms where a light is on are lit, and the house is at night with a dark theme. On a phone, the rooms have a dot or an icon instead of their name.
- **Six types of house**, in Settings: country house, chalet, seaside house, modern house, apartment and cabin (the houses of Smart Comfort). **Show the house**, on by default, can be turned off: each family is then a tile, as before.
- On the overview, **the latest moments** in place of the latest lines, and **the last 24 hours** on a timeline: the alarm, what is still open, then what moved last. A bar leads to its moment in **Activity**.
- **Sensors**, redrawn: **To close** first, with what is open and its button, then compact tiles **by type or by room** (kept in the browser; by room, what is open is in its room too).
- **The options of a sensor in the alarm at its side**: a tile opens them on the right, over the page on a phone, and the list no longer moves. Its delay and its groups are there; the tile keeps its state, its modes and *Blocks arming*. For a sensor that is not in the alarm, the same place adds it. Escape closes it.
- **Activity**, redrawn. The last 24 hours on a **timeline**, a line per thing: the alarm armed, who was home, what was open and for how long, the doorbell. Under it, the lines that go together are one **moment**: a door and its lock, or someone's return with the door and the alarm; pressed, it says each of its changes with its time, and a bar of the timeline leads to its moment. At its side, what is **still open**, and the numbers of the period.
- **7 days** has a line per day, the alarm armed under what was open; a day shows its moments.
- **Location of people for administrators only**, in Settings, off by default: the other users see who is home or away, without the name of the place, and a click on a person no longer opens their location. It hides it in the panel; Home Assistant's own pages, such as the map, still show it.
- **Tabs in a new order**: Overview, Cameras, Sensors, Activity, Alarm, Settings. What is looked at every day comes first, what is set up last. Their addresses are the same.

### Fixes
- **A camera whose WebRTC fails** plays HLS alone. Home Assistant's player took over before, and opened HLS and WebRTC side by side: two sessions, which cameras that allow few of them (Tapo…) answer by dropping one. WebRTC is tried again behind the picture, after 1, 5, then every 15 minutes, and takes over once it plays; if HLS stops meanwhile, the camera stays on one session and is not tried again behind (#33).
- **Each camera scrolled off screen stops** its stream after 3 seconds, and plays again as it comes back. They all played as long as a part of the grid was on screen. The one you listen to, in picture in picture or in fullscreen plays on (#33).

## 2.1.0 - 2026-12-25

### Features
- **Sensors** tab, in place of Openings and Detectors: one row per door, window, lock and detector, with filters (to close, openings, locks, motion, smoke / gas / water) and a search. A door and its lock are one row, *Closed and locked*, when they are on the same device or have the same name in the same area. The addresses of the two former tabs lead there.
- **Alarmo's sensors in the same rows**, for administrators: the modes each one watches in, its delay and its groups, and *Blocks arming* when it keeps the alarm from arming. Unfolded, a row has all its options in the alarm; **Add** puts a sensor in the alarm, and **Sensor groups** are created and edited under the detectors. Without Alarmo, nothing of it shows.
- **A header for each tab**: the house and its garden, and in front of them what the tab is about, as it is now: the shield, the openings and the detectors, the cameras that film, the activity, the settings. The siren takes the first place while the alarm is ringing, a leak or a smoke detector while it is in alert.
- On a phone, the *Tall* header is 134 px high (118 before), with the picture of the tab whole under the title.
- **Alarm** tab, for the administrators of a home with Alarmo, in three views. **Modes**: the modes of each area and their delays, the areas, the master alarm, what happens after an alarm, MQTT. **Codes**: when a code is asked, its format, and the users with their rights and areas. **Notifications**: who is told, when and with which message, and the actions on a siren, a light, a lock or a cover. Deleting asks first and says what goes with it.
- **Leave out whole areas, floors and integrations**, in **Configure**, besides single entities: the garage, the outbuildings, or the doors and locks of a car. The list has the integrations of what the panel shows; a camera also read by Frigate stays when only Frigate is left out (#19).

## 2.0.0 - 2026-12-25

### Features
- Zoom in on a camera, as on ha-camera, on the overview, in the Cameras tab and in fullscreen: pinch with two fingers or on a trackpad, or double-tap a point of the image for 2.5×, up to 5×. One finger or the mouse moves the image (past its top or bottom, the finger scrolls the page), the mouse wheel zooms in fullscreen, and the zoom level at the top left goes back to the whole image. A single tap still opens and leaves fullscreen, after a short wait (0.28 s) for a second tap (juju35/ha-camera#145).
- A camera now goes fullscreen in **HD**, whatever the panel plays, and goes back to its stream on the way out, its sound kept. An **HD / SD** switch in fullscreen, bottom left, changes that camera alone until it leaves fullscreen. Tapo Cameras has one stream per camera: its **Stream quality** select is changed for the time of the fullscreen, for every viewer (juju35/ha-camera#148).
- **Events** of the Frigate cameras, in the Cameras tab: the day as a timeline by hour, filters by camera and object, and a player for the clip chosen, its camera live and the download (as on ha-camera).
- **Recordings on a timeline**, in the Cameras tab: the 24 hours of the day with a block per recording, a tap playing that moment, and the recordings side by side; previous and next day, position, speed, zoom, sound, picture, download, fullscreen, back to live, and favourites kept with the Home Assistant user. The folder of each camera is set in Settings; the SD cards of Tapo Cameras (ha-tapo) are found by themselves (juju35/ha-camera#151).
- **Names and buttons on the cameras**, in Settings: gone after 5 s, they fade out until a touch, a mouse move or a key; faded, they cannot be pressed (juju35/ha-camera#149).
- **Every camera at once**: **All in fullscreen** in the Cameras tab, side by side on the whole screen, in SD beyond four cameras when they have it; **Cameras shown: All** in Settings, for the overview, the small views in SD when the camera has it; and **All cameras** in Recordings, played at the same moment with one clock, one play button and a line per camera.
- **Recordings for administrators only**, in Settings, off by default: the other users don't have the recordings in the panel (as on ha-camera).
- A recording of Tapo Cameras (ha-tapo) plays once it is copied from the camera, which takes 25 s or so for 1:40; *Copying from the camera…* says so meanwhile.

## 1.2.0 - 2026-12-25

### Features
- Choose the cameras of the overview in Settings, with three cameras or more: the one in the large view and the two in the small ones, each left to the panel by default.

## 1.1.0 - 2026-12-22

### Features
- Add **Header on phones** to Settings: Tall gives phones a 118 px header, with the scene under the title and the buttons.
- Draw the header, the tabs and the folded bar up to the edges of the screen on phones with a status bar, a camera or a status capsule, their content staying clear of it.

## 1.0.2 - 2026-12-22

### Fixes
- **Leaving** and **Going to bed** wait for a garage door or a lock that is already closing before they arm the alarm.
- The count in the sidebar follows the options as soon as they change.

### Performance
- The camera walls look at the entities of their cameras only.

## 1.0.1 - 2026-12-22

### Fixes
- The integration has its logo beside its icon in Home Assistant, and the README shows the logos of what it works with.

## 1.0.0 - 2026-12-22

### Features
- **Security panel** in the sidebar: is everything closed? The doors, windows, garage doors, gates and locks still open, for how long, and the button that closes them, found by themselves.
- **Leaving** and **Going to bed**: what the panel can lock and close, what is left by hand, and the alarm armed once it is done.
- **Alarm**: its modes in the top bar, on every tab, with its code when it asks for one.
- **Cameras**: live, with fullscreen, sound, picture in picture, pan & tilt, HD / SD and privacy.
- **Detectors**: smoke, carbon monoxide, gas, leaks, tampering and motion, with low batteries.
- **Activity** over 24 hours or 7 days, and who is home.
- **Sidebar badge**: how many things are still open, red during an alert.
- Illustrated top bar that follows the state of the home and folds while scrolling, night with a dark theme, 22 languages.
