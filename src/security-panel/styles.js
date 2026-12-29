// The panel's stylesheet: the ha-* card charter (illustrated banner, text tabs, raised cards with a soft shadow, status
// pills, outlined buttons), on Home Assistant's theme variables so that a dark theme stays readable.
export const SECURITY_PANEL_STYLE = `
:host { display:block; min-height:100vh; background:transparent; color:var(--primary-text-color);
  font-family:var(--ha-font-family-body, Roboto, "Segoe UI", Helvetica, Arial, sans-serif);
  --sp-accent:#c62828; --sp-blue:#1f62c4; --sp-ok:#1f7a44; --sp-warn:#a85a00; --sp-bad:#c62828; --sp-idle:#5b6470; --sp-info:#1f62c4; --sp-vio:#6b3fd4;
  --sp-tile:var(--card-background-color, #fff); --sp-soft:color-mix(in srgb, var(--primary-text-color, #1f2328) 5%, var(--sp-tile));
  --sp-muted:var(--secondary-text-color, #5b6470); --sp-line:var(--divider-color, rgba(0,0,0,.12));
  --sp-sky:linear-gradient(#cfe1f5, #fbeedd); }
:host(.night) { --sp-accent:#f58a8a; --sp-blue:#8ab4f8; --sp-ok:#5fd39b; --sp-warn:#f5b451; --sp-bad:#f58a8a; --sp-idle:#a3adba; --sp-info:#8ab4f8; --sp-vio:#b79cf5;
  --sp-tile:color-mix(in srgb, #fff 6%, var(--card-background-color, #1c1c1c)); --sp-soft:color-mix(in srgb, #fff 12%, var(--card-background-color, #1c1c1c));
  --sp-sky:linear-gradient(#0e1a38, #30487a); }
* { box-sizing:border-box; }
button { font:inherit; color:inherit; }
.ok { --c:var(--sp-ok); } .warn { --c:var(--sp-warn); } .bad { --c:var(--sp-bad); } .idle { --c:var(--sp-idle); } .info { --c:var(--sp-info); } .vio { --c:var(--sp-vio); }
/* The scene keeps what the tab is about clear of the title and the modes: on a narrower page, it slides to the right. */
.banner { position:relative; height:90px; overflow:hidden; background:var(--sp-sky); container-type:inline-size; --sp-clear:570px; }
.banner.many { --sp-clear:670px; }
.banner::after { content:""; position:absolute; left:0; right:0; bottom:0; height:7px; background:linear-gradient(#a5cf6c 1px, #7fae4a 1px); }
.banner .scene { position:absolute; z-index:1; right:min(0px, calc(100cqw - 522px - var(--sp-clear))); bottom:0; height:90px; width:780px; -webkit-mask-image:linear-gradient(to right, transparent 6%, #000 26%); mask-image:linear-gradient(to right, transparent 6%, #000 26%); }
.scene svg { position:absolute; inset:0; width:100%; height:100%; }
:host(.night) .scene .land { filter:brightness(.55) saturate(.8); } :host(.night) .banner::after { filter:brightness(.55) saturate(.8); } :host(.night) .scene .el { filter:brightness(.86); }
.scene .shield.bad { animation:sp-beat 1.2s ease-in-out infinite; }
.scene .flash { animation:sp-flash .8s ease-in-out infinite; }
.scene .led { animation:sp-led 2.4s ease-in-out infinite; }
@keyframes sp-beat { 50% { opacity:.55; } }
@keyframes sp-flash { 50% { opacity:.2; } }
@keyframes sp-led { 50% { opacity:.3; } }
@media (prefers-reduced-motion:reduce) { .scene :is(.shield, .flash, .led) { animation:none !important; } }
.head { position:absolute; z-index:2; inset:0 0 7px 0; display:flex; align-items:center; gap:14px; padding:0 16px 0 24px; min-width:0; }
.menu { width:40px; height:40px; margin-left:-12px; border:0; border-radius:50%; background:transparent; cursor:pointer; display:grid; place-items:center; color:var(--primary-text-color); }
.ico { width:46px; height:46px; flex:none; border-radius:50%; background:#fff; box-shadow:0 2px 8px rgba(30,50,90,.18); display:grid; place-items:center; color:var(--c); --mdc-icon-size:26px; }
:host(.night) .ico { background:rgba(255,255,255,.1); box-shadow:inset 0 0 0 1px rgba(255,255,255,.16); }
.htext { min-width:0; }
.ttl { display:flex; align-items:center; gap:10px; font-size:22px; font-weight:700; line-height:1.25; white-space:nowrap; color:var(--primary-text-color); }
.sub { font-size:13.5px; color:color-mix(in srgb, var(--primary-text-color) 76%, transparent); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.pill { display:inline-flex; align-items:center; gap:6px; font-size:12px; font-weight:700; border-radius:999px; padding:3px 10px; white-space:nowrap; color:var(--c); background:color-mix(in srgb, var(--c) 14%, transparent); }
.pill::before { content:""; width:7px; height:7px; border-radius:50%; background:currentColor; }
.head .pill { background:#fff; } :host(.night) .head .pill { background:rgba(255,255,255,.1); }
.modes { display:flex; gap:10px; margin-left:clamp(12px, 6vw, 110px); }
.hbtn { width:40px; height:40px; flex:none; border-radius:50%; border:1px solid #cfd7e2; background:#fff; color:#3a475a; cursor:pointer; display:grid; place-items:center; padding:0; --mdc-icon-size:21px; }
.hbtn:hover { border-color:color-mix(in srgb, var(--sp-blue) 60%, transparent); }
.hbtn.on { border:2px solid var(--c); color:var(--c); }
:host(.night) .hbtn { background:#222c3e; border-color:#46526a; color:#d7deea; } :host(.night) .hbtn.on { border-color:var(--c); color:var(--c); }
.hbtn.busy { animation:sp-beat 1s ease-in-out infinite; }
:is(button, [role=button]):focus-visible { outline:2px solid var(--sp-blue); outline-offset:2px; }
.tabs { display:flex; gap:6px; padding:0 18px; background:var(--card-background-color, #fff); border-bottom:1px solid var(--sp-line); overflow-x:auto; scrollbar-width:none; position:sticky; top:0; z-index:4; }
.tab { flex:none; display:inline-flex; align-items:center; gap:6px; border:0; border-bottom:2px solid transparent; padding:12px 4px 10px; margin:0 8px; font-size:14px; color:var(--sp-muted); background:transparent; cursor:pointer; white-space:nowrap; }
.tab:hover { color:var(--primary-text-color); }
.tab.on { color:var(--primary-text-color); font-weight:700; border-bottom-color:var(--sp-accent); }
.badge { min-width:20px; padding:1px 7px; border-radius:999px; font-size:12px; font-weight:700; line-height:18px; text-align:center; color:var(--c); background:color-mix(in srgb, var(--c) 14%, var(--sp-tile)); }
.body { padding:20px 24px 32px; max-width:1500px; }
.cols { display:grid; grid-template-columns:minmax(0, 1.25fr) minmax(0, 1fr); gap:16px; align-items:start; }
.col { display:grid; grid-template-columns:minmax(0, 1fr); gap:16px; min-width:0; }
.c { background:var(--sp-tile); border-radius:20px; padding:16px; min-width:0; box-shadow:0 1px 3px rgba(31,35,40,.12), 0 12px 28px rgba(40,60,100,.16); }
:host(.night) .c { box-shadow:inset 0 0 0 1px rgba(255,255,255,.09), 0 10px 26px rgba(0,0,0,.45); }
.h { display:flex; justify-content:space-between; align-items:center; gap:10px; margin:0 0 12px; font-size:15px; font-weight:700; }
.h small { font-size:12.5px; font-weight:600; color:var(--c, var(--sp-muted)); }
.hero { display:flex; flex-wrap:wrap; align-items:center; gap:14px 16px; } .hero > div:nth-child(2) { flex:1 1 200px; min-width:0; }
.hero b { display:block; font-size:22px; line-height:1.25; font-weight:700; }
.hero span { font-size:14px; color:var(--sp-muted); }
.big { width:58px; height:58px; flex:none; border-radius:50%; display:grid; place-items:center; color:var(--c); background:color-mix(in srgb, var(--c) 14%, transparent); --mdc-icon-size:30px; }
.acts { display:flex; gap:8px; flex-wrap:wrap; }
.list { display:grid; grid-template-columns:minmax(0, 1fr); gap:8px; }
.tiles { display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:8px; }
.tiles.w { grid-template-columns:repeat(auto-fill, minmax(min(100%, 250px), 1fr)); }
.tiles.p { grid-template-columns:repeat(auto-fit, minmax(140px, 1fr)); }
.tiles:not(.w, .p, .s) > :last-child:nth-child(odd) { grid-column:1 / -1; }
.list:not(:empty) + .tiles { margin-top:8px; }
.t { display:flex; align-items:center; gap:11px; min-width:0; min-height:56px; width:100%; padding:9px 12px; border:0; border-radius:10px; background:var(--sp-soft); text-align:start; font-size:14px; }
button.t { cursor:pointer; } button.t:hover { background:color-mix(in srgb, var(--sp-blue) 7%, var(--sp-soft)); }
.t .i { width:36px; height:36px; flex:none; border-radius:50%; display:grid; place-items:center; color:var(--c); background:color-mix(in srgb, var(--c) 16%, transparent); --mdc-icon-size:20px; overflow:hidden; }
.t .i img { width:100%; height:100%; object-fit:cover; }
.t .x { flex:1; min-width:0; } .t .x > * { display:block; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.t .x b { font-weight:600; } .t .x span { font-size:12.5px; color:var(--c); } .t .x span i { font-style:normal; color:var(--sp-muted); }
.t > ha-icon { flex:none; color:var(--c); --mdc-icon-size:20px; }
/* No filled button: an outline on a see-through face, the main action outlined in the accent colour. */
.b { display:inline-flex; align-items:center; gap:7px; font-size:13px; font-weight:600; border:1px solid color-mix(in srgb, var(--primary-text-color, #212121) 18%, transparent); background:transparent; color:var(--primary-text-color, #1f2328); border-radius:18px; padding:6px 13px; min-height:34px; cursor:pointer; white-space:nowrap; --mdc-icon-size:18px; }
.b:hover:not(:disabled) { background:color-mix(in srgb, var(--sp-blue) 8%, transparent); border-color:color-mix(in srgb, var(--sp-blue) 40%, transparent); }
.b.on { color:color-mix(in srgb, var(--sp-blue) 80%, var(--primary-text-color, #212121)); border-color:color-mix(in srgb, var(--sp-blue) 60%, transparent); }
.b:disabled { opacity:.55; cursor:default; }
.chip { flex:none; font-size:12px; font-weight:600; line-height:18px; padding:2px 9px; border-radius:999px; color:var(--c); border:1px solid color-mix(in srgb, var(--c) 50%, transparent); }
.bar { display:flex; gap:8px; flex-wrap:wrap; align-items:center; margin-bottom:14px; } .bar .sp { flex:1; }
.walls { display:grid; grid-template-columns:minmax(0, 1fr); gap:8px; }
.group + .group { margin-top:16px; }
.ev { display:grid; grid-template-columns:auto 22px minmax(0, 1fr); align-items:center; gap:10px; padding:7px 0; font-size:14px; }
.ev time { color:var(--sp-muted); font-variant-numeric:tabular-nums; min-width:38px; }
.ev ha-icon { color:var(--c); --mdc-icon-size:20px; } .ev p { margin:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; } .ev b { font-weight:600; } .ev p span { color:var(--sp-muted); }
.day { margin:14px 0 2px; font-size:12.5px; font-weight:700; color:var(--sp-muted); } .day:first-child { margin-top:0; }
.empty { padding:26px 16px; text-align:center; color:var(--sp-muted); font-size:14px; line-height:1.5; } .empty .b { margin-top:14px; }
.note { margin:12px 0 0; font-size:13px; line-height:1.5; color:var(--sp-muted); }
.phone { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px 12px; padding:9px 0 0; font-size:14px; } .phone span { display:flex; gap:8px; } .phone [aria-pressed=true] { color:var(--sp-blue); border-color:currentColor; }
label.set { display:flex; align-items:center; gap:12px; padding:9px 0; font-size:14px; cursor:pointer; } label.set input { width:18px; height:18px; flex:none; accent-color:var(--sp-blue); }
.place { display:flex; align-items:center; justify-content:space-between; gap:12px; padding:6px 0; font-size:14px; }
.views { display:inline-flex; gap:8px; } .place :is(select, input) { font:inherit; font-size:13px; font-weight:600; width:min(240px, 55%); min-height:34px; padding:6px 12px; border:1px solid color-mix(in srgb, var(--primary-text-color, #212121) 18%, transparent); border-radius:18px; background:var(--sp-tile); color:var(--primary-text-color, #1f2328); text-overflow:ellipsis; cursor:pointer; }
.place :is(select, input):focus-visible { outline:2px solid var(--sp-blue); outline-offset:2px; }
.many { padding:0 0 6px; }
.found { display:flex; justify-content:space-between; padding:7px 0; font-size:14px; border-top:1px solid var(--sp-line); } .found:first-of-type { border-top:0; }
/* The Overview: the house cut open, a label on each room, or a dot where it is small */
.ov { display:grid; grid-template-columns:minmax(0, 1fr); gap:16px; } .ov .cols { grid-template-columns:minmax(0, 1.35fr) minmax(0, 1fr); }
.cut { position:relative; container-type:inline-size; border-radius:14px; overflow:hidden; } .cut.wait { aspect-ratio:1.12; background:var(--sp-soft); } .cut .art { position:absolute; inset:0; } .art svg { display:block; width:100%; height:100%; }
.rm { position:absolute; display:flex; justify-content:center; align-items:flex-start; padding:4px 0 0; border:0; background:transparent; cursor:pointer; } .rm:hover { background:color-mix(in srgb, var(--sp-blue) 14%, transparent); }
.rm:is(.warn, .bad) { background:color-mix(in srgb, var(--sp-mark) 24%, transparent); box-shadow:inset 0 0 0 3px var(--sp-mark); } .rm.warn { --sp-mark:#e08a1e; } .rm.bad { --sp-mark:#d62f2f; } .rm.ok.moving { background:color-mix(in srgb, var(--sp-info) 18%, transparent); box-shadow:inset 0 0 0 2px color-mix(in srgb, var(--sp-info) 55%, transparent); } .rm.ok.moving .tg ha-icon { color:var(--sp-info); } .rm.on, .rm:focus-visible { outline:3px solid var(--sp-blue); outline-offset:-3px; }
.rm.loft { background:none; box-shadow:none; outline:none; } .loft > :is(.tg, .dot) { position:relative; top:var(--head); } .roof { position:absolute; inset:0; width:100%; height:100%; overflow:visible; } .roof path { fill:transparent; stroke:transparent; stroke-width:3px; stroke-linejoin:round; vector-effect:non-scaling-stroke; }
.loft:hover path { fill:color-mix(in srgb, var(--sp-blue) 14%, transparent); } .loft:is(.warn, .bad) path { fill:color-mix(in srgb, var(--sp-mark) 24%, transparent); stroke:var(--sp-mark); } .loft.ok.moving path { fill:color-mix(in srgb, var(--sp-info) 18%, transparent); stroke:color-mix(in srgb, var(--sp-info) 55%, transparent); } .loft:is(.on, :focus-visible) path { stroke:var(--sp-blue); }
.tg { display:block; max-width:96%; padding:2px 8px; border-radius:9px; font-size:12px; line-height:16px; text-align:center; color:var(--primary-text-color); background:var(--card-background-color, #fff); box-shadow:0 1px 4px rgba(0,0,0,.28); }
.tg b { font-weight:600; } .tg > span { display:block; font-weight:600; color:var(--c); } .rm.ok .tg { display:flex; align-items:center; gap:4px; } .rm.ok .tg b { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; } .tg ha-icon { flex:none; color:var(--c); --mdc-icon-size:14px; }
.dot { display:none; } @container (max-width:470px) { .tg { display:none !important; } .dot { display:grid; place-items:center; width:32px; height:32px; border-radius:50%; color:var(--c); background:var(--card-background-color, #fff); box-shadow:0 1px 5px rgba(0,0,0,.35); --mdc-icon-size:18px; } .rm.ok .dot { width:12px; height:12px; margin-top:4px; border:2px solid #fff; background:#2f9e5b; } }
.beside { margin-top:10px; } .notes { display:flex; flex-wrap:wrap; gap:4px 18px; margin-top:12px; font-size:13px; color:var(--sp-muted); } .notes span { display:inline-flex; align-items:center; gap:7px; } .notes ha-icon { color:var(--c); --mdc-icon-size:17px; }
.todo .t:is(.warn, .bad) { background:color-mix(in srgb, var(--c) 15%, var(--sp-tile)); } .t.picked { box-shadow:inset 0 0 0 2px var(--sp-blue); }
.lately .lane { grid-template-columns:132px minmax(0, 1fr); gap:8px; font-size:13px; } .lately .axis .odd { display:none; }
.lately .mo > button { position:relative; } .lately .mo:not(:last-child) > button::after { content:""; position:absolute; top:48px; bottom:-5px; inset-inline-start:74px; width:2px; background:var(--sp-line); } .lately .mo.on > button::after { content:none; }
.sub-h { margin:8px 0 10px; font-size:14px; } .kinds { display:grid; grid-template-columns:repeat(auto-fill, minmax(150px, 1fr)); gap:10px; }
.kind { display:block; padding:7px; border:2px solid var(--sp-line); border-radius:14px; background:transparent; text-align:start; cursor:pointer; } .kind:hover { border-color:color-mix(in srgb, var(--sp-blue) 40%, transparent); } .kind[aria-pressed=true] { border-color:var(--sp-blue); }
.kind .art { height:130px; border-radius:9px; overflow:hidden; background:var(--sp-soft); } .kind b { display:block; padding:7px 4px 1px; font-size:13px; font-weight:600; }
.rp { display:block; width:112px; aspect-ratio:5/3; flex:none; border-radius:9px; object-fit:cover; background:var(--sp-soft); } .kind .rp { width:100%; }
.rgrip { display:grid; place-items:center; flex:none; width:28px; height:44px; margin-inline:-6px -4px; color:var(--secondary-text-color); cursor:grab; touch-action:none; --mdc-icon-size:20px; }
.il-row.drag { position:relative; z-index:3; background:var(--card-background-color, #fff); box-shadow:0 0 0 2px var(--primary-color), 0 10px 24px rgb(10 20 50/.3); } .il-row.drag .rgrip { cursor:grabbing; }
.il-list { display:grid; gap:6px; margin:6px 0 12px; } .il-row { display:flex; flex-wrap:wrap; align-items:center; gap:8px 12px; min-width:0; padding:8px 10px; border-radius:12px; background:var(--sp-soft); } .il-row .rp { width:96px; } .il-row .who { flex:1 1 130px; min-width:0; } .il-row .who b { display:block; font-size:15px; font-weight:600; line-height:20px; overflow-wrap:anywhere; }
.il-row .st.unknown { display:inline-block; margin-inline-start:8px; padding:1px 8px; border-radius:10px; font-size:12px; line-height:16px; color:color-mix(in srgb, #e08a1e 60%, var(--primary-text-color, #212121)); background:color-mix(in srgb, #e08a1e 16%, transparent); }
.lnk { all:unset; cursor:pointer; font-size:13px; line-height:18px; color:var(--sp-muted); text-decoration:underline; text-underline-offset:3px; } .lnk:focus-visible { outline:2px solid var(--sp-blue); outline-offset:3px; border-radius:4px; }
.il-row .il-car { flex:1 1 100%; min-width:0; margin:0; } .il-row.out .rp { filter:grayscale(1); opacity:.55; } .il-row.out b { color:var(--sp-muted); } .il-tools { flex:0 1 auto; margin-inline-start:auto; min-width:0; display:flex; align-items:center; justify-content:flex-end; gap:8px; } .il-ud { display:flex; } .il-tools .b.ic { width:38px; height:38px; min-height:38px; padding:0; justify-content:center; border-radius:50%; --mdc-icon-size:20px; } .il-tools .b[disabled] { opacity:.3; cursor:default; }
.il-place { flex:1 1 auto; display:flex; box-sizing:border-box; overflow:hidden; border:1px solid color-mix(in srgb, var(--primary-text-color, #212121) 18%, transparent); border-radius:19px; }
.il-place button { flex:1 1 auto; min-width:0; min-height:36px; padding:4px 12px; font-size:13px; font-weight:500; line-height:16px; overflow-wrap:anywhere; cursor:pointer; border:0; background:none; color:var(--sp-muted); }
.il-place button[aria-pressed=true] { background:color-mix(in srgb, var(--sp-blue) 14%, transparent); color:var(--primary-text-color, #212121); } .il-place button:focus-visible { outline:2px solid var(--sp-blue); outline-offset:-3px; border-radius:18px; }
.ask .c.wide { width:min(900px, 100%); display:flex; flex-direction:column; overflow:hidden; outline:none; } .ask .top { display:flex; align-items:flex-start; gap:12px; } .ask .top h2 { flex:1; overflow-wrap:anywhere; } .ask .wide .search { flex:none; }
.list-pics { min-height:0; overflow:auto; margin-top:12px; padding:2px; } .list-pics .kinds { grid-template-columns:repeat(auto-fill, minmax(130px, 1fr)); } .list-pics .kind { padding:4px; color:inherit; font:inherit; } .list-pics .kind b { padding:5px 5px 2px; }
.list-pics .kind[aria-pressed=true] { background:color-mix(in srgb, var(--sp-blue) 10%, transparent); } .kind.auto { width:100%; display:flex; align-items:center; gap:12px; padding:8px 14px; font-size:12px; } .kind.auto ha-icon { color:var(--sp-blue); } .kind.auto b { padding:0; font-size:14px; }
@media (max-width:600px) { .il-tools { flex:1 1 100%; flex-wrap:wrap; } .il-place { flex-basis:100%; } .il-place button { padding:4px 6px; } .list-pics .kinds { grid-template-columns:repeat(2, minmax(0, 1fr)); } }
/* The Activity tab: the timeline, a line per thing or per day, and the moments under it */
.act { display:grid; grid-template-columns:minmax(0, 1fr); gap:16px; } .act > .bar { margin-bottom:-2px; } .act .h small { color:var(--c, var(--sp-muted)); }
.legend { display:flex; flex-wrap:wrap; gap:4px 14px; font-size:12px; font-weight:500; } .legend span::before { content:""; display:inline-block; width:9px; height:9px; margin-inline-end:6px; border-radius:3px; background:var(--c); } .legend span { color:var(--sp-muted); }
.lane { display:grid; grid-template-columns:180px minmax(0, 1fr); gap:12px; align-items:center; min-height:29px; font-size:14px; }
.lane > span:first-child { display:flex; align-items:center; gap:9px; min-width:0; color:var(--c); --mdc-icon-size:18px; } .lane > span ha-icon { flex:none; } .lane b { font-weight:500; color:var(--primary-text-color); overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.track { position:relative; display:block; height:22px; border-radius:7px; background:var(--sp-soft); }
.span { position:absolute; top:3px; bottom:3px; box-sizing:border-box; min-width:5px; max-width:100%; padding:0; border:0; border-radius:5px; overflow:hidden; font-size:11px; font-weight:700; line-height:16px; text-align:start; text-indent:7px; white-space:nowrap; color:var(--c); background:color-mix(in srgb, var(--c) 18%, var(--sp-tile)); }
.span:is(.warn, .bad, .tick) { background:var(--c); } button.span:not(:disabled) { cursor:pointer; } button.span:not(:disabled)::after { content:""; position:absolute; inset:-3px; } .span.on { box-shadow:0 0 0 2px var(--sp-tile), 0 0 0 4px var(--sp-blue); z-index:1; } .span:focus-visible { z-index:2; }
.axis { min-height:18px; font-size:12px; color:var(--sp-muted); } .axis > div { position:relative; height:16px; } .axis > div span { position:absolute; transform:translateX(-50%); white-space:nowrap; } .axis.day-row > div span:first-child { transform:none; }
.day-row { grid-template-columns:110px minmax(0, 1fr) 30px; width:100%; margin:0 -6px; width:calc(100% + 12px); padding:3px 6px; border:0; border-radius:9px; background:transparent; text-align:start; } button.day-row { cursor:pointer; } button.day-row:hover { background:color-mix(in srgb, var(--sp-blue) 7%, transparent); }
.day-row[aria-pressed=true] { background:color-mix(in srgb, var(--sp-blue) 14%, transparent); } .day-row[aria-pressed=true] b { font-weight:700; } .day-row .n { text-align:end; font-size:13px; color:var(--sp-muted); --mdc-icon-size:16px; }
:host(.night) .span { background:color-mix(in srgb, var(--c) 32%, var(--sp-tile)); } :host(.night) .span:is(.warn, .bad, .tick) { background:var(--c); }
.day-row .track { height:26px; } .day-row .span.vio, .day-row .span.ok { top:0; bottom:0; } .day-row .span:is(.warn, .bad) { top:6px; bottom:6px; min-width:4px; }
.mo { border-radius:10px; } .mo > button { width:100%; display:grid; grid-template-columns:auto 36px minmax(0, 1fr) auto; gap:11px; align-items:center; padding:7px 8px; border:0; border-radius:10px; background:transparent; text-align:start; font-size:14px; cursor:pointer; } .mo > button:hover { background:color-mix(in srgb, var(--sp-blue) 7%, transparent); }
.mo.on { background:color-mix(in srgb, var(--sp-blue) 10%, transparent); box-shadow:inset 0 0 0 2px var(--sp-blue); } .mo.guarded > button { border-inline-start:2px solid color-mix(in srgb, var(--sp-vio) 65%, transparent); } .mo .gbadge { display:inline-flex; vertical-align:-2px; margin-inline-start:5px; color:var(--sp-vio); --mdc-icon-size:14px; } .mo time { min-width:38px; color:var(--sp-muted); font-variant-numeric:tabular-nums; }
.mo .i { width:36px; height:36px; border-radius:50%; display:grid; place-items:center; color:var(--c); background:color-mix(in srgb, var(--c) 16%, transparent); --mdc-icon-size:20px; } .mo .x { min-width:0; } .mo .x b { display:block; font-weight:600; } .mo .x small { display:block; font-size:13px; color:var(--sp-muted); }
.mo .end { font-size:12.5px; font-weight:700; color:var(--c); white-space:nowrap; } .steps { padding:0 12px 8px 57px; }
.nums { display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:8px; } .nums div { padding:12px 14px; border-radius:10px; background:var(--sp-soft); } .nums b { display:block; font-size:21px; line-height:1.3; } .nums span { font-size:12.5px; color:var(--sp-muted); }
/* The Sensors tab: the tiles, and the options of the one picked at their side */
.search { flex:1 1 180px; display:flex; align-items:center; gap:8px; min-height:34px; padding:0 13px; border:1px solid color-mix(in srgb, var(--primary-text-color, #212121) 18%, transparent); border-radius:18px; background:var(--sp-tile); color:var(--sp-muted); --mdc-icon-size:18px; }
.search input { flex:1; min-width:0; border:0; outline:0; padding:0; background:transparent; font:inherit; font-size:14px; color:var(--primary-text-color); } .search:focus-within { outline:2px solid var(--sp-blue); outline-offset:1px; }
.pills { display:contents; } .h .views { align-items:center; }
.seg { flex:none; display:inline-flex; overflow:hidden; border:1px solid color-mix(in srgb, var(--primary-text-color, #212121) 18%, transparent); border-radius:18px; }
.seg button { border:0; min-height:32px; padding:5px 13px; background:transparent; font-size:13px; font-weight:600; white-space:nowrap; cursor:pointer; } .seg button:focus-visible { outline-offset:-3px; border-radius:18px; }
.seg [aria-pressed=true] { color:color-mix(in srgb, var(--sp-blue) 80%, var(--primary-text-color, #212121)); background:color-mix(in srgb, var(--sp-blue) 14%, transparent); }
.split { display:grid; grid-template-columns:minmax(0, 1fr); gap:16px; align-items:start; } .split.on { grid-template-columns:minmax(0, 1fr) 360px; }
.lists { display:grid; grid-template-columns:minmax(0, 1fr); gap:16px; } .lists .group { margin-top:0; }
.halves { display:grid; grid-template-columns:repeat(auto-fit, minmax(min(100%, 460px), 1fr)); gap:16px; align-items:start; }
.rooms { columns:300px 4; column-gap:16px; margin-bottom:-16px; } .room { break-inside:avoid; padding-bottom:16px; }
.tiles.s { grid-template-columns:repeat(auto-fill, minmax(min(100%, 300px), 1fr)); } .half .tiles.s, .rooms .tiles.s { grid-template-columns:repeat(auto-fill, minmax(min(100%, 260px), 1fr)); } .close .tiles.s { grid-template-columns:repeat(auto-fit, minmax(min(100%, 300px), 1fr)); }
.t.hot { background:color-mix(in srgb, var(--c) 15%, var(--sp-tile)); }
.t.row > ha-icon { color:var(--sp-muted); } .t.row.ok > ha-icon[icon="mdi:check"] { color:var(--c); }
.side { position:sticky; top:64px; max-height:calc(100vh - 80px); overflow:auto; } .side .more { padding:0; } .side .two { grid-template-columns:minmax(0, 1fr); margin-top:8px; } .side .two > div + div { border-top:1px solid var(--sp-line); }
.x-close { flex:none; display:grid; place-items:center; width:40px; height:40px; margin:-8px -8px -8px 0; padding:0; border:0; border-radius:50%; background:transparent; color:var(--sp-muted); cursor:pointer; --mdc-icon-size:22px; } .x-close:hover { background:var(--sp-soft); }
.t.row:has(.more) { flex-wrap:wrap; }
.hit { flex:1 1 0; min-width:0; display:flex; align-items:center; gap:11px; padding:0; border:0; background:transparent; text-align:start; cursor:pointer; }
.t .x .tags { display:flex; flex-wrap:wrap; gap:4px 5px; margin-top:3px; white-space:normal; } .t .x .tags:empty { display:none; }
.tag { font-style:normal; font-size:11.5px; line-height:16px; padding:0 7px; border-radius:999px; color:var(--sp-muted); background:color-mix(in srgb, var(--primary-text-color, #1f2328) 9%, transparent); }
.tag.g { color:var(--sp-blue); background:color-mix(in srgb, var(--sp-blue) 14%, transparent); } .tag.w { color:var(--sp-warn); background:color-mix(in srgb, var(--sp-warn) 16%, transparent); }
.chev { flex:none; display:grid; place-items:center; width:24px; height:34px; color:var(--sp-muted); cursor:pointer; --mdc-icon-size:20px; } .chev ha-icon { transition:transform .15s; } .chev.o ha-icon { transform:rotate(90deg); }
.more { width:100%; padding:4px 4px 4px 47px; }
.more.flat { padding:0; } .note.top { margin-top:0; } .cols.half { grid-template-columns:repeat(2, minmax(0, 1fr)); }
.two { display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:0 26px; }
.opt { display:flex; align-items:center; justify-content:space-between; gap:12px; min-height:42px; padding:5px 0; border-top:1px solid var(--sp-line); font-size:14px; } .opt:first-child { border-top:0; }
.opt.under { flex-direction:column; align-items:stretch; gap:8px; } .opt.under .chips { justify-content:flex-start; } .opt.under :is(.unit, .in) { width:100%; }
.opt b { display:block; font-weight:600; } .opt small { display:block; font-size:12.5px; color:var(--sp-muted); }
.opt .b { min-height:30px; padding:4px 12px; --mdc-icon-size:15px; }
.chips { display:flex; flex-wrap:wrap; justify-content:flex-end; gap:6px; min-width:0; } .chips .b { white-space:normal; text-align:start; }
.in { font:inherit; font-size:13px; font-weight:600; min-height:32px; max-width:100%; padding:4px 12px; border:1px solid color-mix(in srgb, var(--primary-text-color, #212121) 18%, transparent); border-radius:18px; background:var(--sp-tile); color:var(--primary-text-color, #1f2328); } .in:focus-visible { outline:2px solid var(--sp-blue); outline-offset:1px; }
.in[type=number] { width:84px; } .in[type=password] { width:120px; } .in[type=text] { width:min(220px, 100%); } select.in { cursor:pointer; min-width:0; max-width:min(280px, 70%); text-overflow:ellipsis; } .unit { display:flex; align-items:center; gap:7px; color:var(--sp-muted); }
.sw { flex:none; position:relative; width:40px; height:24px; padding:0; border:0; border-radius:12px; background:color-mix(in srgb, var(--primary-text-color, #212121) 28%, transparent); cursor:pointer; transition:background .15s; }
.sw::after { content:""; position:absolute; top:3px; left:3px; width:18px; height:18px; border-radius:50%; background:#fff; box-shadow:0 1px 3px rgba(0,0,0,.35); transition:transform .15s; }
.sw[aria-checked=true] { background:var(--sp-blue); } .sw[aria-checked=true]::after { transform:translateX(16px); }
.more .end { display:flex; flex-wrap:wrap; justify-content:flex-end; gap:8px; margin:10px 0 4px; } .b.bad { color:var(--sp-bad); }
.pick { max-height:46vh; margin-top:12px; overflow:auto; }
.ask { position:fixed; inset:0; z-index:20; display:grid; place-items:center; padding:16px; background:rgba(10,14,22,.45); }
.ask .c { width:min(420px, 100%); max-height:calc(100vh - 32px); overflow:auto; background:var(--card-background-color, #fff); }
.ask h2 { margin:0 0 12px; font-size:17px; line-height:1.35; } .ask h3 { margin:14px 0 8px; font-size:13px; color:var(--sp-muted); }
.ask .end { display:flex; justify-content:flex-end; gap:8px; margin-top:16px; }
.ask input.code { width:100%; margin-top:14px; font:inherit; font-size:18px; letter-spacing:.2em; padding:10px 12px; border-radius:10px; border:1px solid var(--sp-line); background:var(--sp-tile); color:var(--primary-text-color); }
@container (max-width:770px) { .scene { opacity:.35; } }
@media (max-width:900px) { .two { grid-template-columns:minmax(0, 1fr); } .two > div + div { border-top:1px solid var(--sp-line); } }
/* Too narrow for two columns: the options over the page, the whole width on a phone */
@media (max-width:1000px) { .split.on { grid-template-columns:minmax(0, 1fr); } .side { position:fixed; z-index:15; inset:0 0 0 auto; width:min(420px, 100vw); max-height:none; border-radius:0; padding:calc(16px + var(--ph-t, 0px)) calc(16px + var(--ph-r, 0px)) calc(16px + env(safe-area-inset-bottom, 0px)) 16px; background:var(--card-background-color, #fff); box-shadow:0 0 40px rgba(0,0,0,.35) !important; } }
/* One column: the house, then what is left to close, the cameras, who is home and the activity */
@media (max-width:900px) { .cols, .cols.half, .ov .cols { grid-template-columns:minmax(0, 1fr); } .ov .col { display:contents; } .o1 { order:1; } .o2 { order:2; } .o3 { order:3; } .o4 { order:4; } .o5 { order:5; } .o6 { order:6; } }
@media (max-width:900px) { .act .cols, .act .cols > .col { display:contents; } .act .still { order:-1; } .act > .bar { order:-2; } }
@media (max-width:600px) {
  .lane { grid-template-columns:96px minmax(0, 1fr); gap:8px; font-size:12.5px; } .lane > span:first-child { gap:6px; } .day-row { grid-template-columns:62px minmax(0, 1fr) 22px; } .axis .odd { display:none; } .steps { padding-left:12px; }
  .banner { --sp-clear:-600px; } .banner .scene { opacity:.22; } .head { padding:0 12px 0 16px; gap:10px; } .ico { width:42px; height:42px; } .ttl { font-size:19px; gap:8px; } .sub { max-width:52vw; }
  .modes { margin-left:auto; gap:6px; } .modes .hbtn:not(.on) { display:none; } .modes.open { position:absolute; right:10px; top:18px; z-index:2; padding:5px; margin:-6px; border-radius:30px; background:var(--card-background-color, #fff); box-shadow:0 4px 14px rgba(0,0,0,.2); } .modes.open .hbtn { display:grid !important; } .modes.open .hbtn.on { order:1; }
  .body { padding:14px 12px 24px; } .acts { flex:1 0 100%; } .acts .b { flex:1; justify-content:center; }
  .tiles .t > ha-icon { display:none; } .c { padding:14px; } .t { padding:9px 10px; gap:9px; }
  .pills { display:flex; gap:8px; margin:0 -12px; padding:2px 12px; overflow-x:auto; scrollbar-width:none; max-width:100vw; } .pills .b { flex:none; }
  .search { flex-basis:140px; min-width:0; } .more { padding-left:4px; } .more .end .b { flex:1; justify-content:center; } .row > .b { padding:6px 11px; }
}
`;
