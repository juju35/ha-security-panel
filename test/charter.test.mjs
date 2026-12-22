// ha-* charter: no filled button. Every button of the cards (and of their popups) has a see-through face with an
// outline at rest; only hover tints it, lightly. Tabs, status chips and buttons over an illustration are not checked.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

// The assembled panel (npm test builds it first).
const source = readFileSync(new URL("../custom_components/security_panel/frontend/security-panel.js", import.meta.url), "utf8");

// The selectors of the buttons concerned.
const BUTTONS = /(^|[\s,])\.b(?=[\s,:.]|$)/;
// Left out: buttons over an illustration (frosted face) and the like.
const EXCLUDE = /$^/;
// Styles written as concatenated strings are joined first.
const css = source.replace(/['"]\s*\+\s*(?:\/\/[^\n]*\n\s*)*['"]/g, "");
const rules = [...css.matchAll(/([^{}`;]*)\{([^{}]*)\}/g)].map(([, sel, body]) => ({ sel: sel.replace(/^[\s\S]*\*\//, "").replace(/^[\s\S]*\/\/[^\n]*\n/, "").replace(/^[\s'",]+/, "").trim(), body }));
const ofButtons = rules.filter((r) => BUTTONS.test(r.sel) && !EXCLUDE.test(r.sel) && !/:hover|:focus|::|@/.test(r.sel));

test("charter: no filled button, at rest or active, in the panel and its popup", () => {
  assert.ok(ofButtons.length, "button rules found");
  for (const { sel, body } of ofButtons) {
    const bg = body.match(/(?:^|[;\s])background(?:-color)?:\s*([^;]+)/);
    if (bg) assert.match(bg[1].trim(), /^(transparent|none)$/, `${sel} is filled: ${bg[1]}`);
  }
});

test("charter: buttons hover with a light accent tint, never a filled face", () => {
  for (const { sel, body } of rules.filter((r) => BUTTONS.test(r.sel) && !EXCLUDE.test(r.sel) && /:hover/.test(r.sel))) {
    const bg = body.match(/background(?:-color)?:\s*color-mix\(in srgb, [^)]*?\) (\d+)%/);
    if (bg) assert.ok(Number(bg[1]) <= 8, `${sel}: ${bg[1]} %`);
  }
});

test("charter: an outline at rest", () => {
  for (const sel of [".b"]) {
    const rule = rules.find((r) => r.sel === sel);
    assert.ok(rule, sel);
    assert.match(rule.body, /border:\s*1px solid color-mix\(in srgb, var\(--primary-text-color, #212121\) 18%, transparent\)/, sel);
  }
});

test("charter: tabs are text with the active one underlined, never a filled pill", () => {
  const on = rules.find((r) => r.sel === ".tab.on");
  assert.ok(on);
  assert.doesNotMatch(on.body, /background/);
  assert.match(on.body, /border-bottom-color/);
});
