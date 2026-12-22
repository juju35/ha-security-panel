// The panel's sidebar badge, loaded on every page by the integration: how many openings and locks are still open, in
// amber, like Home Assistant's own notifications count; red ("!" when nothing is open) while a detector or the alarm is
// on. Off with the panel's "Count of open things in the sidebar" setting. The last value is kept by the browser, so the
// sidebar shows it at once.
import { secBadge } from "../security-panel/model.js";

const SECURITY_BADGE_KEY = "security-panel-badge";
const SECURITY_BADGE_EVERY_MS = 10000;
// Which entity is which changes rarely: asked again every five minutes (the states are followed every 10 seconds).
const SECURITY_BADGE_INVENTORY_MS = 300000;
const SECURITY_BADGE_PATH = "security-panel";
const SECURITY_BADGE_COLORS = { warn: "var(--warning-color, #ffa600)", alarm: "var(--error-color, #db4437)" };

function securityBadgeSaved() {
  try {
    const v = JSON.parse(localStorage.getItem(SECURITY_BADGE_KEY) || "null");
    return v && typeof v.text === "string" ? v : null;
  } catch (_err) {
    return null;
  }
}
window.__securityBadge ??= securityBadgeSaved();

// The panel's item in Home Assistant's sidebar, or null until the sidebar is drawn (the recent
// sidebar gives each item the id `sidebar-panel-<path>`; `[href]` and `[data-panel]` catch the older ones).
function securityBadgeItem() {
  const ha = document.querySelector("home-assistant")?.shadowRoot;
  const sidebar = ha?.querySelector("home-assistant-main")?.shadowRoot?.querySelector("ha-sidebar")?.shadowRoot;
  if (!sidebar) return null;
  return (
    sidebar.querySelector(`#sidebar-panel-${SECURITY_BADGE_PATH}`) ||
    sidebar.querySelector(`[href="/${SECURITY_BADGE_PATH}"]`) ||
    sidebar.querySelector(`[data-panel="${SECURITY_BADGE_PATH}"]`)
  );
}

function securityBadgeSpan(badge, slot) {
  const el = document.createElement("span");
  el.className = "badge security-panel-count";
  el.slot = slot;
  el.dataset.key = `${badge.text}|${badge.level}`;
  el.textContent = badge.text;
  // The start badge (collapsed sidebar) is placed by Home Assistant's `ha-svg-icon + .badge` rule, but a custom
  // panel's icon is an <ha-icon>: that rule does not match and the badge would sit beside the icon, cut off. Placed
  // here over the icon like Home Assistant's own (top const(--ha-space-1), left 26px), out of the row's layout; the end
  // badge stays in flow. The sidebar's rules still show the right one by slot.
  const place = slot === "start" ? "position:absolute; top:const(--ha-space-1, 4px); left:26px; z-index:1; pointer-events:none; " : "";
  el.style.cssText = `${place}display:inline-flex; justify-content:center; min-width:18px; height:18px; box-sizing:border-box; padding:0 5px; align-items:center; border-radius:9px; font-size:11px; font-weight:500; line-height:1; color:#fff; background:${SECURITY_BADGE_COLORS[badge.level]};`;
  return el;
}

// Mirrors Home Assistant's own badge: a span in the start slot (collapsed sidebar, over the icon) and one in the end
// slot (expanded); one span at the right on the older sidebar (an <a>). Unchanged, it writes nothing.
function securityBadgeRedraw() {
  const item = securityBadgeItem();
  if (!item) return false;
  const badge = window.__securityBadge;
  const spans = item.querySelectorAll(":scope > .security-panel-count");
  if (!badge) {
    for (const b of spans) b.remove();
    return true;
  }
  const key = `${badge.text}|${badge.level}`;
  if (item.localName === "a") {
    let one = spans[0];
    if (one && one.dataset.key === key) return true;
    if (!one) {
      one = document.createElement("span");
      one.className = "security-panel-count";
      item.style.position = "relative";
      item.appendChild(one);
    }
    one.dataset.key = key;
    one.textContent = badge.text;
    one.style.cssText = `position:absolute; right:12px; top:50%; transform:translateY(-50%); min-width:18px; height:18px; box-sizing:border-box; padding:0 5px; display:inline-flex; align-items:center; justify-content:center; border-radius:9px; font-size:11px; font-weight:500; line-height:1; pointer-events:none; z-index:1; color:#fff; background:${SECURITY_BADGE_COLORS[badge.level]};`;
    return true;
  }
  if (spans.length === 2 && spans[0].dataset.key === key) return true;
  for (const old of spans) old.remove();
  const icon = item.querySelector(':scope > ha-svg-icon[slot="start"]') || item.querySelector(':scope > ha-icon[slot="start"]');
  const start = securityBadgeSpan(badge, "start");
  if (icon) item.insertBefore(start, icon.nextSibling);
  else item.appendChild(start);
  item.appendChild(securityBadgeSpan(badge, "end"));
  return true;
}

function securityBadgeRedrawSoon(tries = 20) {
  if (securityBadgeRedraw() || tries <= 1) return;
  setTimeout(() => securityBadgeRedrawSoon(tries - 1), 250);
}

function securityBadgeObserve() {
  const item = securityBadgeItem();
  const sidebar = item?.getRootNode();
  if (!sidebar) {
    setTimeout(securityBadgeObserve, 500);
    return;
  }
  if (sidebar.__securityBadgeObserved) return;
  sidebar.__securityBadgeObserved = true;
  new MutationObserver(() => {
    if (window.__securityBadgeRaf) return;
    window.__securityBadgeRaf = requestAnimationFrame(() => {
      window.__securityBadgeRaf = 0;
      securityBadgeRedraw();
    });
  }).observe(sidebar, { childList: true, subtree: true });
}

function securityBadgeSet(badge) {
  const key = badge ? `${badge.text}|${badge.level}` : "";
  const cur = window.__securityBadge ? `${window.__securityBadge.text}|${window.__securityBadge.level}` : "";
  if (key === cur) return;
  window.__securityBadge = badge;
  try {
    localStorage.setItem(SECURITY_BADGE_KEY, JSON.stringify(badge));
  } catch (_err) {
    // drawn anyway, not kept
  }
  securityBadgeRedraw();
}

const securityBadgeData = { at: 0, inv: null };

async function securityBadgeFollow() {
  const hass = document.querySelector("home-assistant")?.hass;
  if (!hass?.states || document.hidden) return;
  if (Date.now() - securityBadgeData.at > SECURITY_BADGE_INVENTORY_MS) {
    securityBadgeData.at = Date.now();
    try {
      securityBadgeData.inv = await hass.callWS({ type: "security_panel/inventory" });
    } catch (_err) {
      // Not set up any more, or for administrators only: no badge
      securityBadgeData.inv = null;
    }
  }
  const { inv } = securityBadgeData;
  securityBadgeSet(inv && inv.settings?.sidebar_badge !== false ? secBadge(inv, hass.states) : null);
}

if (!window.__securityBadge_init) {
  window.__securityBadge_init = true;
  securityBadgeRedrawSoon();
  securityBadgeObserve();
  setTimeout(securityBadgeFollow, 3000);
  setInterval(securityBadgeFollow, SECURITY_BADGE_EVERY_MS);
  // The panel's settings saved: read them again now rather than within five minutes.
  window.addEventListener("security-panel-settings", () => {
    securityBadgeData.at = 0;
    securityBadgeFollow();
  });
}
