# Changelog

## 1.2.0 - 2026-12-25

### Features
- Choose the cameras of the overview in Settings, with three cameras or more: the one in the large view and the two in the small ones, each left to the panel by default.
- Zoom in on a camera, as on ha-camera, on the overview, in the Cameras tab and in fullscreen: pinch with two fingers or on a trackpad, or double-tap a point of the image for 2.5×, up to 5×. One finger or the mouse moves the image (past its top or bottom, the finger scrolls the page), the mouse wheel zooms in fullscreen, and the zoom level at the top left goes back to the whole image. A single tap still opens and leaves fullscreen, after a short wait (0.28 s) for a second tap (juju35/ha-camera#145).
- A camera now goes fullscreen in **HD**, whatever the panel plays, and goes back to its stream on the way out, its sound kept. An **HD / SD** switch in fullscreen, bottom left, changes that camera alone until it leaves fullscreen. Tapo Cameras has one stream per camera: its **Stream quality** select is changed for the time of the fullscreen, for every viewer (juju35/ha-camera#148).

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
