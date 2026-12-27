// Entry point: the houses of the overview and the pictures of their rooms, assembled into a module of its own
// (scripts/bundle.mjs) that the panel imports when it first draws one. They come from the Climate tab of
// ha-smart-comfort, copied, not shared.
import "./scenery.js";
import "./house-kit.js";
import "./rooms-site.js";
import "./rooms-indoors.js";
import "./rooms-outdoors.js";
import "./rooms.js";
import "./house-styles.js";
import "./house.js";
export { hmHouseSvg, hmRoomSvg, hmYardSvg } from "./house.js";
