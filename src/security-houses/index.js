// Entry point: the houses of the overview, assembled into a module of its own (scripts/bundle.mjs) that the panel imports
// when it first draws one. They come from the Climate tab of ha-smart-comfort, copied, not shared.
import "./furniture.js";
import "./house-styles.js";
import "./house.js";
export { hmHouseSvg } from "./house.js";
