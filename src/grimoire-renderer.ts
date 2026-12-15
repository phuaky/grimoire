/**
 * Grimoire renderer.
 *
 * renderGrimoireHtml() returns one self-contained HTML document: inline CSS, an inline
 * JSON data island, and inline JS. No web fonts. The page makes two kinds of request,
 * and both fail silently: mage portraits (lazy images with an inline fallback), and the
 * vote API, which is called only when input.votingEnabled is true and the page is served
 * over http(s).
 *
 * Two editions share one shell:
 *   public  — brass and obsidian codex.
 *   private — adds the crimson seal, the Repo Forge, and the Bound Skills compendium.
 * Private-only CSS, markup, and JS are emitted only when input.mode === "private".
 *
 * The client code lives in String.raw blocks, so backslashes reach the browser untouched.
 * Those blocks must not contain a backtick or a dollar-brace pair.
 */
import {
  EQUIP_REQ_LABELS,
  MANA_RESERVE_TIERS,
  SCHOOL_META,
  evaluateEquipCheck,
  safeJsonForScript,
  type EquipRequirement,
  type GrimoireEncounter,
  type GrimoireRenderInput,
  type GrimoireSpellItem,
  type RepoProfile,
  type SpellSchool,
} from "./schema";

const PUBLIC_HOST = "grimoire.phuaky.com";

function h(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/* ------------------------------------------------------------------ */
/* Icon sprite                                                          */
/* ------------------------------------------------------------------ */

/** Five school sigils on a 20px grid. Thin geometric strokes, colored by the school token. */
const SCHOOL_SIGILS: Record<SpellSchool, string> = {
  // Astrolabe eye: ring, lens, pupil, two bearing ticks.
  divination:
    '<circle cx="10" cy="10" r="8"/><path d="M4 10Q10 4.6 16 10 10 15.4 4 10Z"/><circle cx="10" cy="10" r="1.5" fill="currentColor" stroke="none"/><path d="M10 2v1.7M10 16.3V18"/>',
  // Flame diamond: a lozenge holding one teardrop flame.
  purification:
    '<path d="M10 1.6 17.4 10 10 18.4 2.6 10Z"/><path d="M10 6.1c.2 2.2 2.7 3.2 2.7 5.6a2.7 2.7 0 0 1-5.4 0c0-1.3.8-2 1.5-2.9.6-.8 1-1.6 1.2-2.7Z"/>',
  // Interlocking rings with a shared core.
  transmutation:
    '<circle cx="7.3" cy="10" r="5.3"/><circle cx="12.7" cy="10" r="5.3"/><circle cx="10" cy="10" r="1.1" fill="currentColor" stroke="none"/>',
  // Inscribed ward: hexagonal plate carrying a protection rune.
  enchantment:
    '<path d="M10 1.7 17.2 5.85v8.3L10 18.3 2.8 14.15v-8.3Z"/><path d="M10 14.6V5.6M10 10.2 6.9 6.9M10 10.2l3.1-3.3"/>',
  // Summoning star: unicursal five-point star inside a circle.
  conjuration:
    '<circle cx="10" cy="10" r="8.2"/><path d="M10 2.6 14.35 16 2.95 7.7h14.1L5.65 16Z"/>',
};

const UI_ICONS: Record<string, string> = {
  tome: '<path d="M4.5 2.5h9a2 2 0 0 1 2 2v13h-9a2 2 0 0 1-2-2Z"/><path d="M4.5 15.5a2 2 0 0 1 2-2h9M10 5.6l2.2 2.4-2.2 2.4-2.2-2.4Z"/>',
  search: '<circle cx="8.8" cy="8.8" r="5.3"/><path d="m12.8 12.8 4 4"/>',
  shield: '<path d="M10 2.2 16 4.6v4.6c0 3.8-2.4 6.9-6 8.6-3.6-1.7-6-4.8-6-8.6V4.6Z"/><path d="m7.4 9.9 1.9 1.9 3.4-3.7"/>',
  plan: '<rect x="4.2" y="3" width="11.6" height="14" rx="1.6"/><path d="M7.4 7.2h5.2M7.4 10h5.2M7.4 12.8h3"/>',
  branch: '<circle cx="6" cy="4.6" r="1.9"/><circle cx="6" cy="15.4" r="1.9"/><circle cx="14" cy="7" r="1.9"/><path d="M6 6.5v7M14 8.9c0 3.4-8 1.6-8 4.6"/>',
  flask: '<path d="M7.6 2.5h4.8M8.4 2.5v4.6L4.6 13.9a2.4 2.4 0 0 0 2.1 3.6h6.6a2.4 2.4 0 0 0 2.1-3.6L11.6 7.1V2.5"/><path d="M6.3 12.3h7.4"/>',
  copy: '<rect x="7" y="7" width="10" height="10" rx="1.6"/><path d="M13 7V4.6A1.6 1.6 0 0 0 11.4 3H4.6A1.6 1.6 0 0 0 3 4.6v6.8A1.6 1.6 0 0 0 4.6 13H7"/>',
  link: '<path d="M8.6 11.4a3.4 3.4 0 0 0 4.8 0l2.6-2.6a3.4 3.4 0 0 0-4.8-4.8l-1 1"/><path d="M11.4 8.6a3.4 3.4 0 0 0-4.8 0L4 11.2A3.4 3.4 0 0 0 8.8 16l1-1"/>',
  left: '<path d="M12.5 4.5 7 10l5.5 5.5"/>',
  right: '<path d="M7.5 4.5 13 10l-5.5 5.5"/>',
  theme: '<circle cx="10" cy="10" r="7"/><path d="M10 3a7 7 0 0 1 0 14Z" fill="currentColor" stroke="none"/>',
  check: '<path d="m4.5 10.5 3.6 3.6 7.4-8"/>',
  cross: '<path d="m5.2 5.2 9.6 9.6M14.8 5.2l-9.6 9.6"/>',
  bang: '<path d="M10 4.2v7.2"/><circle cx="10" cy="15" r=".9" fill="currentColor" stroke="none"/>',
  anvil: '<path d="M3 6.5h11.5a3.5 3.5 0 0 1-3.5 3.5H8.6A5.6 5.6 0 0 1 3 6.5ZM14.5 6.5H17M8.8 10v3.4M11.4 10v3.4M6 16.6l1.4-3.2h5.4l1.4 3.2Z"/>',
  rune: '<path d="M10 2.5v15M10 6.5l4.2 3.2L10 13M10 6.5 5.8 9.7"/>',
  list: '<path d="M7.5 5.5H17M7.5 10H17M7.5 14.5H17"/><circle cx="3.9" cy="5.5" r=".9" fill="currentColor" stroke="none"/><circle cx="3.9" cy="10" r=".9" fill="currentColor" stroke="none"/><circle cx="3.9" cy="14.5" r=".9" fill="currentColor" stroke="none"/>',
  compass: '<circle cx="10" cy="10" r="7.4"/><path d="m12.9 7.1-1.6 4.2-4.2 1.6 1.6-4.2Z"/>',
  // Mage hat: bent cone over a brim.
  hat: '<path d="M6.4 13.6 9.2 4.7c.4-1.3 1.6-1.9 2.9-1.5l1.5.5-2.1 1 2.1 8.9"/><path d="M2.7 15.3c2.3-1.2 4.7-1.8 7.3-1.8s5 .6 7.3 1.8c-2.3 1.1-4.7 1.6-7.3 1.6s-5-.5-7.3-1.6Z"/>',
  star: '<path d="m10 2.9 2.2 4.5 4.9.7-3.6 3.5.9 4.9-4.4-2.3-4.4 2.3.9-4.9L2.9 8.1l4.9-.7Z"/>',
  starf: '<path d="m10 2.9 2.2 4.5 4.9.7-3.6 3.5.9 4.9-4.4-2.3-4.4 2.3.9-4.9L2.9 8.1l4.9-.7Z" fill="currentColor"/>',
  up: '<path d="M10 5 15.8 14.6H4.2Z" fill="currentColor"/>',
};

function symbol(id: string, inner: string, width: number): string {
  return `<symbol id="i-${id}" viewBox="0 0 20 20"><g fill="none" stroke="currentColor" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">${inner}</g></symbol>`;
}

function sprite(isPrivate: boolean): string {
  const privateOnly = new Set(["anvil", "rune"]);
  const schools = (Object.keys(SCHOOL_SIGILS) as SpellSchool[]).map((s) => symbol(`sg-${s}`, SCHOOL_SIGILS[s], 1.35));
  const icons = Object.keys(UI_ICONS)
    .filter((k) => isPrivate || !privateOnly.has(k))
    .map((k) => symbol(k, UI_ICONS[k], 1.6));
  return `<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>${schools.join("")}${icons.join("")}</defs></svg>`;
}

function icon(name: string, size: number, cls = ""): string {
  return `<svg class="ico${cls ? " " + cls : ""}" width="${size}" height="${size}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
}

/* ------------------------------------------------------------------ */
/* CSS                                                                  */
/* ------------------------------------------------------------------ */

const CORE_CSS = String.raw`
:root{
  color-scheme:dark;
  --shell:#0c0d10;--page:#13151a;--card:#1a1d24;--hover:#20242d;--inset:#0c0d10;
  --ink:#ebe6da;--ink-2:#b7b0a0;--muted:#8d8777;
  --line:#2a2d36;--brass:#3c3a32;
  --gold:#d4a64a;--gold-ink:#e0b760;--gold-wash:rgba(212,166,74,.10);--gold-edge:rgba(212,166,74,.45);--on-gold:#17120a;
  --bronze:#c58f63;--bronze-wash:rgba(197,143,99,.10);--bronze-edge:rgba(197,143,99,.5);
  --mana:#4c9aff;--mana-2:#2f7ae5;--mana-ink:#6cabff;--mana-wash:rgba(76,154,255,.13);
  --danger:#e05a5a;--danger-wash:rgba(224,90,90,.12);
  --ok:#5fca82;--ok-wash:rgba(95,202,130,.11);
  --warn:#e0a23c;--warn-wash:rgba(224,162,60,.12);
  --s-divination:#7cc4f5;--s-purification:#f0843c;--s-transmutation:#e6c34a;--s-enchantment:#3fc4a4;--s-conjuration:#a98bf5;
  --serif:"Iowan Old Style","Palatino Linotype",Palatino,"Book Antiqua","URW Palladio L",P052,Georgia,serif;
  --sans:-apple-system,BlinkMacSystemFont,"Segoe UI",Inter,Roboto,"Helvetica Neue",Arial,sans-serif;
  --mono:ui-monospace,"SF Mono",SFMono-Regular,Menlo,Consolas,"Liberation Mono",monospace;
}
:root[data-theme="light"]{
  color-scheme:light;
  --shell:#f2ede2;--page:#faf7f0;--card:#f2ede2;--hover:#e8e1d2;--inset:#f2ede2;
  --ink:#1b1916;--ink-2:#4b453a;--muted:#6f6757;
  --line:#ddd4c0;--brass:#c6b996;
  --gold:#9c6615;--gold-ink:#8a5a12;--gold-wash:rgba(156,102,21,.09);--gold-edge:rgba(156,102,21,.5);--on-gold:#fffaf0;
  --bronze:#84502a;--bronze-wash:rgba(132,80,42,.08);--bronze-edge:rgba(132,80,42,.5);
  --mana:#1f5fbf;--mana-2:#174a99;--mana-ink:#1f5fbf;--mana-wash:rgba(31,95,191,.10);
  --danger:#b3312f;--danger-wash:rgba(179,49,47,.09);
  --ok:#1f7a4c;--ok-wash:rgba(31,122,76,.10);
  --warn:#96590a;--warn-wash:rgba(150,89,10,.10);
  --s-divination:#1c6ea6;--s-purification:#b4501c;--s-transmutation:#8a6a06;--s-enchantment:#0f7a66;--s-conjuration:#6941c0;
}
*,*::before,*::after{box-sizing:border-box}
html{-webkit-text-size-adjust:100%;text-size-adjust:100%}
body{margin:0;height:100vh;height:100dvh;overflow:hidden;display:grid;grid-template-rows:auto minmax(0,1fr);background:var(--shell);color:var(--ink);font:14px/1.5 var(--sans);-webkit-font-smoothing:antialiased}
button,input,select{font:inherit;color:inherit;margin:0}
button{cursor:pointer;background:none;border:0;padding:0;text-align:inherit}
a{color:inherit;text-decoration:none}
h1,h2,h3,p{margin:0}
[hidden]{display:none!important}
:focus-visible{outline:2px solid var(--gold);outline-offset:1px}
::selection{background:var(--gold-edge)}
kbd{display:inline-block;font:500 10.5px/1 var(--mono);padding:2px 4px;border:1px solid var(--brass);border-radius:3px;color:var(--muted)}
.ico{flex:none;display:block}
.only-narrow{display:none!important}
.eyebrow{font-size:10.5px;font-weight:600;letter-spacing:.11em;text-transform:uppercase;color:var(--muted)}
.epi{font-family:var(--serif);font-variant-caps:all-small-caps;letter-spacing:.07em}
.sg{display:inline-flex;flex:none}
.sc-divination{color:var(--s-divination)}.sc-purification{color:var(--s-purification)}.sc-transmutation{color:var(--s-transmutation)}.sc-enchantment{color:var(--s-enchantment)}.sc-conjuration{color:var(--s-conjuration)}
.w-safe{color:var(--ok)}.w-plan{color:var(--warn)}.w-branch{color:var(--danger)}
.wi{display:inline-flex;flex:none}

/* masthead */
.top{position:relative;background:var(--shell);border-bottom:1px solid var(--brass);min-width:0}
.mast{display:flex;align-items:center;gap:12px;height:48px;padding:0 16px;border-bottom:1px solid var(--line);min-width:0}
.brand{display:flex;align-items:center;gap:9px;min-width:0}
.brand-mark{color:var(--gold)}
.brand-name{font:600 17.5px/1 var(--serif);letter-spacing:.012em;white-space:nowrap}
.brand-sub{font:500 11px/1 var(--mono);color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.tabs{display:flex;gap:2px;margin-left:auto}
.tab{display:inline-flex;align-items:center;gap:7px;height:30px;padding:0 10px;border-radius:3px;font-size:13px;font-weight:500;color:var(--ink-2);white-space:nowrap}
.tab:hover{background:var(--card);color:var(--ink)}
.tab[aria-pressed="true"]{color:var(--gold-ink);background:var(--gold-wash)}
.icon-btn{display:inline-grid;place-items:center;width:30px;height:30px;border-radius:3px;color:var(--ink-2);flex:none}
.icon-btn:hover{background:var(--card);color:var(--ink)}
.icon-btn[disabled]{opacity:.3;cursor:default}

/* mana bar */
.mana{display:flex;align-items:center;gap:8px 14px;flex-wrap:wrap;padding:7px 16px;min-width:0}
.mana-l{display:inline-flex;align-items:center;gap:6px;color:var(--mana-ink)}
.mana-l .eyebrow{color:inherit}
.seg{display:inline-flex;border:1px solid var(--line);border-radius:3px;background:var(--page);min-width:0}
.seg button{height:28px;padding:0 10px;font-size:12.5px;font-weight:500;color:var(--ink-2);border-left:1px solid var(--line);white-space:nowrap;min-width:0}
.seg button:first-child{border-left:0;border-radius:2px 0 0 2px}
.seg button:last-child{border-radius:0 2px 2px 0}
.seg button:hover{color:var(--ink)}
.seg button small{font:500 11px/1 var(--mono);opacity:.72;margin-left:5px}
.seg button[aria-pressed="true"]{background:var(--mana-wash);color:var(--mana-ink);box-shadow:inset 0 -2px 0 var(--mana)}
.seg.gold button[aria-pressed="true"]{background:var(--gold-wash);color:var(--gold-ink);box-shadow:inset 0 -2px 0 var(--gold)}
.gauge{display:flex;align-items:center;gap:10px;flex:1 1 180px;min-width:0}
.gauge-track{position:relative;flex:1;min-width:48px;max-width:280px;height:7px;background:var(--card);box-shadow:inset 0 0 0 1px var(--line)}
.gauge-fill{position:absolute;left:0;top:0;bottom:0;width:0;background:linear-gradient(90deg,var(--mana-2),var(--mana));transition:width .28s cubic-bezier(.3,.7,.2,1)}
.gauge[data-overflow="1"] .gauge-fill::after{content:"";position:absolute;right:-1px;top:-3px;bottom:-3px;width:3px;background:var(--gold);box-shadow:0 0 8px var(--gold)}
.gauge-tick{position:absolute;top:-2px;bottom:-2px;width:1px;background:var(--brass)}
.gauge-cost{position:absolute;top:-5px;bottom:-5px;width:2px;margin-left:-1px;background:var(--ink);transition:left .28s cubic-bezier(.3,.7,.2,1)}
.gauge-cost::after{content:"";position:absolute;left:-3px;top:-4px;border:4px solid transparent;border-top-color:var(--ink);border-bottom:0}
.gauge-cost.far{background:var(--warn)}.gauge-cost.far::after{border-top-color:var(--warn)}
.gauge-read{font:500 11.5px/1.2 var(--mono);color:var(--ink-2);white-space:nowrap;font-variant-numeric:tabular-nums;min-width:0;overflow:hidden;text-overflow:ellipsis}
.gauge-read b{color:var(--mana-ink);font-weight:600}
.toggles{display:flex;gap:6px;flex-wrap:wrap;margin-left:auto}
.tog{display:inline-flex;align-items:center;gap:7px;height:28px;padding:0 9px;border:1px solid var(--line);border-radius:3px;font-size:12.5px;font-weight:500;color:var(--ink-2);white-space:nowrap}
.tog::before{content:"";width:7px;height:7px;border-radius:50%;box-shadow:inset 0 0 0 1.5px currentColor;opacity:.7}
.tog:hover{color:var(--ink);border-color:var(--brass)}
.tog[aria-pressed="true"]{color:var(--mana-ink);border-color:var(--mana);background:var(--mana-wash)}
.tog[aria-pressed="true"]::before{background:currentColor;opacity:1}
.tog.t-over[aria-pressed="true"]{color:var(--gold-ink);border-color:var(--gold-edge);background:var(--gold-wash)}
.tog.t-buff[aria-pressed="true"]{color:var(--ok);border-color:var(--ok);background:var(--ok-wash)}
.callout{display:flex;gap:4px 14px;align-items:baseline;flex-wrap:wrap;padding:7px 16px;border-top:1px solid var(--line);background:var(--gold-wash);font-size:12.5px;color:var(--ink-2)}
.callout b{color:var(--gold-ink);font-weight:600}
.lk{color:var(--gold-ink);text-decoration:underline;text-decoration-color:var(--gold-edge);text-underline-offset:3px;font-weight:500}
.lk:hover{text-decoration-color:currentColor}

/* layout */
.work{display:grid;grid-template-columns:minmax(280px,352px) minmax(0,1fr);min-height:0;min-width:0}
.work.full{grid-template-columns:minmax(0,1fr)}
.index{display:flex;flex-direction:column;min-height:0;min-width:0;border-right:1px solid var(--line);background:var(--shell)}
.idx{display:flex;flex-direction:column;min-height:0;flex:1}
.idx-head{display:grid;gap:8px;padding:10px 12px 8px;border-bottom:1px solid var(--line)}
.search{position:relative;display:block}
.search .ico{position:absolute;left:10px;top:50%;margin-top:-7px;color:var(--muted);pointer-events:none}
.search input{width:100%;height:34px;padding:0 34px 0 32px;border:1px solid var(--line);border-radius:3px;background:var(--page);font-size:13.5px;-webkit-appearance:none;appearance:none}
.search input::placeholder{color:var(--muted)}
.search input:focus{outline:none;border-color:var(--gold)}
.search kbd{position:absolute;right:9px;top:50%;margin-top:-8px;pointer-events:none}
.search input:focus~kbd,.search input:not(:placeholder-shown)~kbd{display:none}
.pills{display:flex;flex-wrap:wrap;gap:4px}
.pill{display:inline-flex;align-items:center;gap:5px;height:26px;padding:0 8px;border:1px solid var(--line);border-radius:3px;font-size:12px;font-weight:500;color:var(--ink-2);white-space:nowrap}
.pill:hover{color:var(--ink);border-color:var(--brass)}
.pill b{font:500 10.5px/1 var(--mono);color:var(--muted)}
.pill[aria-pressed="true"]{border-color:var(--gold-edge);color:var(--ink);background:var(--gold-wash)}
.school-note{font-size:12px;color:var(--ink-2);line-height:1.4}
.school-note b{color:var(--ink);font-weight:600}
.sorts{display:flex;align-items:center;gap:2px;font-size:12px}
.sorts .eyebrow{margin-right:6px}
.sort{height:24px;padding:0 6px;border-radius:3px;color:var(--muted);font-weight:500;white-space:nowrap}
.sort:hover{color:var(--ink)}
.sort[aria-pressed="true"]{color:var(--ink);background:var(--card);box-shadow:inset 0 0 0 1px var(--line)}
.list{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:2px 0 14px}
.grp{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:13px 12px 5px 14px}
.grp .lk{font-size:11.5px;white-space:nowrap;flex:none}
.row{display:grid;grid-template-columns:18px minmax(0,1fr) auto;gap:10px;align-items:center;padding:7px 12px 7px 12px;border-left:2px solid transparent;min-width:0}
.row:hover{background:var(--page)}
.row.cur{background:var(--card);border-left-color:var(--gold)}
.row-n{font:600 11px/1 var(--mono);color:var(--muted);font-variant-numeric:tabular-nums}
.row-main{min-width:0}
.row-t{display:block;font-size:13.5px;font-weight:500;line-height:1.32;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.row-s{display:block;font-size:12px;line-height:1.3;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.row-s.buff{color:var(--ok)}
.row-meta{display:inline-flex;align-items:center;gap:8px}
.mp{font:600 12px/1 var(--mono);font-variant-numeric:tabular-nums;color:var(--mana-ink);white-space:nowrap;text-align:right}
.row-meta .mp{min-width:44px}
.mp small{font-size:9.5px;font-weight:500;opacity:.75;margin-left:2px}
.mp.far{color:var(--warn);opacity:.78}
.list[data-overflow="1"] .row:not(.over) .row-t{color:var(--ink-2)}
.list[data-overflow="1"] .row.over{box-shadow:inset 3px 0 0 -1px var(--gold-edge)}
.list[data-overflow="1"] .row.over .mp{color:var(--gold-ink);opacity:1}
.none{padding:22px 16px;color:var(--muted);font-size:13px}
.idx-foot{display:flex;justify-content:space-between;gap:10px;padding:7px 12px;border-top:1px solid var(--line);font-size:11.5px;color:var(--muted);white-space:nowrap}
.idx-foot span{overflow:hidden;text-overflow:ellipsis}
.idx-foot span:first-child{flex:none}
.spec{min-width:0;min-height:0;overflow-y:auto;overscroll-behavior:contain;background:var(--page);container-type:inline-size}
.spec:focus{outline:none}
.pad{max-width:960px;padding:22px 36px 72px}

/* shared atoms */
.btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;height:30px;padding:0 11px;border:1px solid var(--brass);border-radius:3px;background:var(--card);font-size:12.5px;font-weight:600;color:var(--ink);white-space:nowrap}
.btn:hover{border-color:var(--gold-edge);background:var(--hover)}
.btn.primary{background:var(--gold);border-color:var(--gold);color:var(--on-gold)}
.btn.primary:hover{filter:brightness(1.07)}
.btn.primary kbd{border-color:currentColor;color:inherit;opacity:.65}
.btn.done{border-color:var(--ok);color:var(--ok);background:var(--ok-wash)}
.btn.primary.done{background:var(--ok);border-color:var(--ok);color:var(--on-gold)}
.chip{display:inline-flex;align-items:center;gap:5px;max-width:100%;min-height:22px;padding:2px 7px;border:1px solid var(--line);border-radius:3px;font-size:11.5px;font-weight:500;line-height:1.3;color:var(--ink-2)}
.chip.w-safe{color:var(--ok);border-color:var(--ok);background:var(--ok-wash)}
.chip.w-plan{color:var(--warn);border-color:var(--warn);background:var(--warn-wash)}
.chip.w-branch{color:var(--danger);border-color:var(--danger);background:var(--danger-wash)}
.chip.gold{color:var(--gold-ink);border-color:var(--gold-edge);background:var(--gold-wash)}
.chip.buff{color:var(--ok);border-color:var(--ok);background:var(--ok-wash)}
.chip.quiet{border-style:dashed;color:var(--muted)}
a.chip:hover,button.chip:hover{border-color:var(--gold-edge);color:var(--ink)}
.chips{display:flex;flex-wrap:wrap;gap:5px;align-items:center;min-width:0}
.sec-h{display:flex;align-items:baseline;justify-content:space-between;gap:12px;margin:30px 0 10px;padding-bottom:7px;border-bottom:1px solid var(--line)}
.sec-h h2{font:600 15px/1.3 var(--serif);letter-spacing:.02em}
.sec-h span{font-size:12px;color:var(--muted)}

/* encounter picker */
.pk-head h1{font:600 22px/1.25 var(--serif);margin-top:3px}
.pk-head p.lede{margin-top:4px;color:var(--ink-2);font-size:13.5px;max-width:64ch}
.pk-steps{margin-top:16px;border:1px solid var(--line);border-radius:4px;background:var(--shell)}
.pk-step{display:grid;grid-template-columns:104px minmax(0,1fr);gap:6px 14px;align-items:center;padding:10px 14px;border-top:1px solid var(--line)}
.pk-step:first-child{border-top:0;align-items:start}
.pk-step:first-child .pk-l{padding-top:6px}
.pk-l{display:flex;align-items:baseline;gap:7px;font-size:12.5px;font-weight:600;color:var(--ink-2)}
.pk-l i{font:600 11px/1 var(--mono);font-style:normal;color:var(--gold-ink)}
.pk-row{display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center;min-width:0}
.pk-row .hint{font-size:12px;color:var(--muted)}
.enc{display:inline-flex;align-items:center;gap:7px;min-height:30px;padding:4px 10px 4px 8px;border:1px solid var(--line);border-radius:3px;background:var(--page);font-size:13px;font-weight:500;color:var(--ink-2);line-height:1.25}
.enc:hover{color:var(--ink);border-color:var(--brass)}
.enc kbd{border:0;padding:0;font-size:10px;opacity:.75}
.enc[aria-pressed="true"]{border-color:var(--gold);background:var(--gold-wash);color:var(--ink);box-shadow:inset 0 -2px 0 var(--gold)}
.pk-enc{margin-top:22px}
.pk-enc .think{font:400 19px/1.4 var(--serif);margin-top:4px;max-width:60ch}
.pk-enc .rule{margin-top:8px;padding-left:11px;border-left:2px solid var(--gold-edge);color:var(--ink-2);font-size:13.5px;max-width:74ch}
.loadout{display:grid;grid-template-columns:repeat(auto-fit,minmax(232px,1fr));gap:12px;margin-top:16px}
.lo{display:flex;flex-direction:column;gap:9px;padding:14px 14px 13px;border:1px solid var(--brass);border-radius:4px;background:var(--card);min-width:0}
.lo.first{border-color:var(--gold-edge);box-shadow:inset 0 2px 0 var(--gold)}
.lo-top{display:flex;align-items:flex-start;justify-content:space-between;gap:10px}
.lo-n{font:600 28px/.9 var(--serif);color:var(--gold-ink);font-variant-numeric:tabular-nums lining-nums}
.lo-cost{display:flex;flex-direction:column;align-items:flex-end;gap:5px}
.lo-cost .mp{font-size:14px}
.lo-need{font-size:11px;color:var(--warn);font-weight:500}
.lo-t{display:flex;gap:8px;align-items:flex-start;font-size:15px;font-weight:600;line-height:1.3}
.lo-t .sg{margin-top:1px}
.lo-t:hover span:last-child{text-decoration:underline;text-decoration-color:var(--gold-edge);text-underline-offset:3px}
.lo-why{font-size:13px;line-height:1.45;color:var(--ink-2)}
.lo-act{display:flex;gap:6px;margin-top:auto;padding-top:3px}
.lo-act .btn{flex:1}
.lo-act .btn.slim{flex:0 0 auto}
.pk-note{margin-top:12px;font-size:12.5px;color:var(--muted)}
.et-row{display:grid;grid-template-columns:26px minmax(0,1fr) 52px 16px auto;gap:12px;align-items:center;padding:9px 2px;border-top:1px solid var(--line);min-width:0}
.et-row:first-child{border-top:0}
.et-row.far .et-t{color:var(--ink-2)}
.et-n{font:600 12px/1 var(--mono);color:var(--muted);font-variant-numeric:tabular-nums}
.et-row.in .et-n{color:var(--gold-ink)}
.et-main{min-width:0}
.et-t{display:flex;gap:7px;align-items:center;font-size:13.5px;font-weight:600;line-height:1.3;min-width:0}
.et-t span:last-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.et-t:hover span:last-child{text-decoration:underline;text-decoration-color:var(--gold-edge);text-underline-offset:3px}
.et-why{font-size:12.5px;color:var(--ink-2);line-height:1.4}
.et-why b{font-weight:600;color:var(--ink)}
.ov-row{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr) auto;gap:14px;align-items:center;padding:10px 2px;border-top:1px solid var(--line)}
.ov-row:first-child{border-top:0}
.ov-enc{display:flex;gap:10px;align-items:flex-start;min-width:0}
.ov-enc .sg{margin-top:2px}
.ov-enc b{display:block;font-size:14px;font-weight:600;line-height:1.3}
.ov-enc small{display:block;font-size:12.5px;color:var(--ink-2);line-height:1.4}
.ov-enc:hover b{color:var(--gold-ink)}
.ov-cast{display:flex;gap:8px;align-items:center;min-width:0;font-size:13px;font-weight:500;color:var(--ink-2)}
.ov-cast .eyebrow{flex:none}
.ov-cast span.t{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;color:var(--ink)}
.ov-cast:hover span.t{text-decoration:underline;text-decoration-color:var(--gold-edge);text-underline-offset:3px}
.relic{display:grid;gap:7px;margin-top:30px;padding:14px 16px;border:1px solid var(--brass);border-left:2px solid var(--gold);border-radius:0 4px 4px 0;background:var(--shell)}
.relic h3{font:600 16px/1.3 var(--serif)}
.relic h3 a:hover{color:var(--gold-ink)}
.relic p{font-size:13px;color:var(--ink-2);line-height:1.5;max-width:78ch}
.relic-foot{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:2px}

/* spell sheet */
.sh-top{display:flex;align-items:center;gap:8px;min-height:30px;margin-bottom:10px}
.sh-crumb{display:flex;align-items:center;gap:7px;font-size:12px;color:var(--muted);min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sh-nav{display:flex;gap:2px;margin-left:auto}
.sh-tags{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.sh-school{display:inline-flex;align-items:center;gap:7px;font-size:12.5px;font-weight:600}
.sh-epi{margin-top:12px;font-size:15px;color:var(--gold-ink);line-height:1.2}
.sheet h1{font:600 27px/1.2 var(--serif);letter-spacing:-.003em;margin-top:3px;overflow-wrap:anywhere;max-width:30em}
.sh-purpose{margin-top:10px;font-size:15px;line-height:1.55;max-width:72ch}
.sh-when{margin-top:8px;font-size:13.5px;line-height:1.5;color:var(--ink-2);max-width:72ch}
.sh-when b{color:var(--ink);font-weight:600}
.sh-faced{display:flex;flex-wrap:wrap;gap:5px 6px;align-items:center;margin-top:12px}
.stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:1px;margin-top:20px;border:1px solid var(--line);border-radius:4px;background:var(--line);overflow:hidden}
.stat{display:grid;gap:5px;align-content:start;padding:11px 13px 12px;background:var(--page);min-width:0}
.stat-v{display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px;font-size:16px;font-weight:600;line-height:1.25;font-variant-numeric:tabular-nums}
.stat-v.ward{flex-wrap:nowrap;align-items:flex-start}
.stat-v.ward .ico{margin-top:2px}
.stat-v.num{font:600 22px/1 var(--mono);color:var(--mana-ink)}
.stat-v.num small{font-size:11px;font-weight:500;opacity:.8}
.stat-v.num.far{color:var(--warn)}
.stat-s{font-size:12px;line-height:1.45;color:var(--ink-2)}
.stat-s b{font-weight:600;color:var(--ink)}
.pips{display:inline-flex;gap:4px;margin-left:2px}
.pips i{width:7px;height:7px;transform:rotate(45deg);box-shadow:inset 0 0 0 1px var(--mana);opacity:.5}
.pips i.on{background:var(--mana);opacity:1}
.verdict{display:inline-flex;align-items:center;gap:5px;font-size:12px;font-weight:600}
.verdict.ok{color:var(--ok)}.verdict.no{color:var(--danger)}
.inc{margin-top:22px;border:1px solid var(--line);border-radius:4px;background:var(--inset)}
.inc-bar{position:sticky;top:0;z-index:5;display:flex;align-items:center;justify-content:space-between;gap:8px 12px;flex-wrap:wrap;padding:8px 9px 8px 14px;border-bottom:1px solid var(--line);border-radius:4px 4px 0 0;background:var(--card)}
.inc-l{display:flex;align-items:baseline;gap:10px;min-width:0}
.inc-l b{font:600 14px/1.2 var(--serif);letter-spacing:.03em}
.inc-l span{font:500 11.5px/1.2 var(--mono);color:var(--muted);white-space:nowrap}
.inc-l em{font-style:normal;color:var(--ok);margin-left:6px}
.inc-r{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.shield{display:inline-flex;align-items:center;gap:7px;height:30px;padding:0 8px;font-size:12.5px;font-weight:500;color:var(--ink-2);cursor:pointer;user-select:none;-webkit-user-select:none;white-space:nowrap}
.shield input{-webkit-appearance:none;appearance:none;display:grid;place-content:center;width:14px;height:14px;border:1px solid var(--muted);border-radius:2px;background:var(--inset);cursor:pointer}
.shield input:checked{background:var(--ok);border-color:var(--ok)}
.shield input:checked::after{content:"";width:8px;height:4px;border-left:1.5px solid var(--inset);border-bottom:1.5px solid var(--inset);transform:translateY(-1px) rotate(-45deg)}
.shield.want{color:var(--danger)}
.shield.want input{border-color:var(--danger)}
.code{margin:0;padding:12px 0;font:13px/1.62 var(--mono);white-space:pre-wrap;overflow-wrap:anywhere;counter-reset:ln;tab-size:2}
.code:focus{outline:none}
.code .l{display:block;position:relative;min-height:1.62em;padding:0 16px 0 54px}
.code .l::before{counter-increment:ln;content:counter(ln);position:absolute;left:0;top:0;width:38px;text-align:right;font-size:11.5px;color:var(--muted);opacity:.65;user-select:none;-webkit-user-select:none}
.code .l.add{background:var(--ok-wash)}
.code .l.add::before{counter-increment:none;content:"+";color:var(--ok);opacity:1;font-size:13px;font-weight:600}
.combos{display:grid;grid-template-columns:repeat(auto-fill,minmax(236px,1fr));gap:8px}
.combo{display:grid;grid-template-columns:18px minmax(0,1fr) auto;gap:10px;align-items:center;padding:10px 12px;border:1px solid var(--line);border-radius:4px;background:var(--card);min-width:0}
.combo:hover{border-color:var(--gold-edge)}
.combo b{display:block;font-size:13.5px;font-weight:600;line-height:1.3;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.combo .cs{display:block;font-size:11.5px;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.prose{font-size:14px;line-height:1.6;color:var(--ink-2);max-width:74ch;overflow-wrap:anywhere}
.prose p+p{margin-top:9px}
.prose code,.et-why code{font:12.5px var(--mono);padding:1px 4px;border-radius:3px;background:var(--card);color:var(--ink)}
.sh-meta{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;margin-top:22px;font-size:12px;color:var(--muted)}
.sh-meta .tag{font-family:var(--mono);font-size:11.5px}
.sh-foot{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px;margin-top:30px;padding-top:16px;border-top:1px solid var(--line)}
.sh-foot a{display:grid;gap:2px;padding:10px 12px;border:1px solid var(--line);border-radius:4px;min-width:0}
.sh-foot a:hover{border-color:var(--gold-edge);background:var(--card)}
.sh-foot a.next{text-align:right;grid-column:2}
.sh-foot span{font-size:13.5px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}

/* memorize, endorse, keeper */
.btn:active,.vpill:active{transform:translateY(1px)}
.btn.sq{width:30px;padding:0}
.st-on{display:none}
[aria-pressed="true"]>.st-on{display:block}
[aria-pressed="true"]>.st-off{display:none}
.btn.memo[aria-pressed="true"],.btn.vote[aria-pressed="true"],.vpill[aria-pressed="true"]{color:var(--gold-ink);border-color:var(--gold-edge);background:var(--gold-wash)}
.btn.vote>.ico,.vpill>.ico{color:var(--muted)}
.btn.vote[aria-pressed="true"]>.ico,.vpill[aria-pressed="true"]>.ico{color:inherit}
.vt-n{font:600 11.5px/1 var(--mono);font-variant-numeric:tabular-nums}
.btn.vote .vt-n{align-self:stretch;display:inline-flex;align-items:center;margin-left:2px;padding-left:9px;border-left:1px solid var(--brass)}
.btn.vote[aria-pressed="true"] .vt-n{border-left-color:var(--gold-edge)}
.vpill{display:inline-flex;align-items:center;gap:5px;height:24px;padding:0 7px;border:1px solid var(--line);border-radius:3px;background:var(--page);color:var(--ink-2);white-space:nowrap}
.vpill:hover{border-color:var(--gold-edge);color:var(--ink)}
.tog.t-memo::before{display:none}
.tog.t-memo .ico{opacity:.75}
.tog.t-memo[aria-pressed="true"]{color:var(--gold-ink);border-color:var(--gold-edge);background:var(--gold-wash)}
.tog.t-memo[aria-pressed="true"] .ico{opacity:1}
.tog b{font:600 10.5px/1 var(--mono);font-variant-numeric:tabular-nums}
.row-star{display:inline-flex;color:var(--gold)}
.row-v{display:inline-flex;align-items:center;gap:3px;font:600 11px/1 var(--mono);font-variant-numeric:tabular-nums;color:var(--ink-2)}
.row-v .ico{color:var(--muted)}
.row-v.zero{opacity:.4}
.chip.keeper{border-radius:999px;padding:2px 9px 2px 7px;color:var(--gold-ink);border-color:var(--gold-edge);background:linear-gradient(180deg,var(--gold-wash),transparent)}
.sh-acts{display:flex;gap:6px;margin-left:auto}
.sh-acts+.sh-nav{margin-left:2px}
.lo-cr{display:inline-flex;align-items:center;gap:8px}
.feat{display:grid;gap:12px;margin-top:30px}
.feat.two{grid-template-columns:minmax(0,1.7fr) minmax(0,1fr)}
.feat .relic{margin-top:0}
.kfav{display:grid;gap:12px;align-content:start;padding:14px 16px;border:1px solid var(--brass);border-radius:4px;background:var(--shell);min-width:0}
.kfav>.eyebrow{display:flex;align-items:center;gap:6px;color:var(--gold-ink)}
.kp{display:grid;gap:7px;min-width:0}
.kp+.kp{padding-top:12px;border-top:1px solid var(--line)}
.kp h3{font:600 16px/1.3 var(--serif)}
.kp h3 a:hover{color:var(--gold-ink)}
.kp p{font-size:13px;line-height:1.45;color:var(--ink-2);display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden}
.mg-lk{font-weight:600;color:inherit;text-decoration:underline;text-decoration-color:var(--gold-edge);text-underline-offset:3px}
.mg-lk:hover{color:var(--gold-ink);text-decoration-color:currentColor}

/* hall of mages */
.hall{max-width:1180px}
.hall-head{display:flex;flex-wrap:wrap;gap:10px 18px;align-items:flex-end;justify-content:space-between}
.hall-head h1{font:600 22px/1.25 var(--serif);margin-top:3px}
.hall-head .lede{margin-top:4px;color:var(--ink-2);font-size:13.5px;max-width:64ch}
.hall-head .search{flex:1 1 240px;max-width:340px}
.mg-bar{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;margin-top:14px}
.mg-sch{padding-left:14px;border-left:1px solid var(--line)}
.pill.sq{width:28px;padding:0;justify-content:center}
#mageBody>.sec-h:first-child{margin-top:22px}
.mg-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:12px}
.mg-grid.cmp{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.mg-card{min-width:0;border:1px solid var(--brass);border-radius:4px;background:var(--card);scroll-margin:16px}
.mg-card.arch{display:flex;flex-direction:column;gap:14px;padding:16px 16px 8px}
.mg-card.grand{grid-column:1/-1;border-color:var(--gold-edge);box-shadow:inset 0 2px 0 var(--gold)}
.mg-card.cmp{display:grid;grid-template-columns:auto minmax(0,1fr);gap:8px 14px;align-items:start;padding:12px 12px 6px}
.mg-card.cmp .por{grid-row:1/span 2}
.mg-card.hit{border-color:var(--gold);box-shadow:0 0 0 3px var(--gold-wash)}
.mg-card.grand.hit{box-shadow:inset 0 2px 0 var(--gold),0 0 0 3px var(--gold-wash)}
.mg-top{display:flex;gap:14px;align-items:flex-start;min-width:0}
.por{--por:70px;position:relative;flex:none;display:block;width:var(--por);height:var(--por);border:1px solid var(--brass);background:var(--shell);box-shadow:0 0 22px -9px currentColor}
.arch .por{--por:92px}
.grand .por{--por:128px}
.por-fb,.por img{position:absolute;left:3px;top:3px;width:calc(100% - 6px);height:calc(100% - 6px)}
.por-fb{display:grid;place-items:center;background:linear-gradient(155deg,color-mix(in srgb,currentColor 17%,var(--shell)),var(--shell) 78%)}
.por-fb .ico{grid-area:1/1;width:66%;height:66%;opacity:.3}
.por-fb b{grid-area:1/1;font:600 calc(var(--por)*.36)/1 var(--serif);color:var(--ink)}
.por img{display:block;object-fit:cover}
.por::after{content:"";position:absolute;left:3px;top:3px;right:3px;bottom:3px;box-shadow:inset 0 0 0 1px rgba(0,0,0,.3);pointer-events:none}
.mg-id{display:grid;gap:5px;justify-items:start;min-width:0}
.crest{display:inline-flex;align-items:center;gap:6px;height:19px;padding:0 8px 0 7px;border-radius:2px;font:700 9.5px/1 var(--sans);letter-spacing:.14em;text-transform:uppercase;white-space:nowrap}
.crest::before{content:"";width:5px;height:5px;transform:rotate(45deg);background:currentColor}
.crest.grand{color:var(--on-gold);background:linear-gradient(180deg,var(--gold-ink),var(--gold))}
.crest.arch{color:var(--bronze);background:var(--bronze-wash);box-shadow:inset 0 0 0 1px var(--bronze-edge)}
.crest.arch::before{background:none;box-shadow:inset 0 0 0 1.5px currentColor}
.mg-nm{display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 9px;min-width:0}
.mg-nm h3{font:600 18px/1.2 var(--serif);overflow-wrap:anywhere}
.grand .mg-nm h3{font-size:23px}
.cmp .mg-nm h3{font-size:15.5px}
.mg-h{font:500 12px/1.3 var(--mono);color:var(--ink-2);text-decoration:underline;text-decoration-color:var(--brass);text-underline-offset:3px}
a.mg-h:hover{color:var(--gold-ink);text-decoration-color:currentColor}
.mg-title{display:flex;align-items:flex-start;gap:6px;font-size:13px;line-height:1.25;letter-spacing:.055em;color:var(--ink-2);min-width:0}
.mg-title .sg{margin-top:1px}
.mg-stat{display:flex;align-items:center;gap:7px;font:500 11.5px/1.3 var(--mono);color:var(--muted);font-variant-numeric:tabular-nums}
.mg-stat span:first-child{margin-right:2px}
.mg-spells{list-style:none;margin:0;padding:0;border-top:1px solid var(--line);min-width:0}
.mg-sp{display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:10px;align-items:center;padding:5px 0;border-top:1px solid var(--line);min-width:0}
.mg-sp:first-child{border-top:0}
.mg-sp-t{display:flex;align-items:center;gap:8px;min-width:0;font-size:13.5px;font-weight:500;line-height:1.3}
.mg-sp-t span:last-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mg-sp-t:hover span:last-child{text-decoration:underline;text-decoration-color:var(--gold-edge);text-underline-offset:3px}
.mg-sp .btn{height:28px}
.mg-sp .btn.sq{width:28px}
@container (min-width:700px){
  .mg-card.grand .mg-spells{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:28px}
  .mg-card.grand .mg-sp:nth-child(2){border-top:0}
}
@container (min-width:1040px){
  .mg-card.grand{flex-direction:row;align-items:flex-start;gap:28px;padding:20px 20px 14px}
  .mg-card.grand .mg-top{flex:0 0 340px;gap:18px}
  .mg-card.grand .mg-spells{flex:1;border-top:0}
  .mg-card.grand .mg-sp-t span:last-child{white-space:normal}
}

.toast{position:fixed;left:50%;bottom:22px;z-index:40;transform:translate(-50%,12px);max-width:calc(100vw - 32px);padding:8px 13px;border:1px solid var(--gold-edge);border-radius:4px;background:var(--card);color:var(--ink);font-size:12.5px;font-weight:500;box-shadow:0 8px 28px rgba(0,0,0,.35);opacity:0;pointer-events:none;transition:opacity .16s,transform .16s;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.toast.on{opacity:1;transform:translate(-50%,0)}
noscript{display:block;padding:24px 28px;max-width:70ch}
noscript li{margin:6px 0;color:var(--ink-2)}
noscript b{color:var(--ink)}

@container (max-width:640px){
  .pk-step{grid-template-columns:minmax(0,1fr);padding:10px 12px}
  .pk-step:first-child .pk-l{padding-top:0}
  .pk-step .seg{display:flex;width:100%}
  .pk-step .seg button{flex:1 1 0;height:34px;padding:0 4px;text-align:center}
  .enc{min-height:38px;font-size:12.5px;padding:4px 8px 4px 7px;gap:6px}
  .enc kbd{margin-left:auto}
  .pk-step:first-child .pk-row{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:6px}
  .pk-step.pk-mana,.pk-head .lede{display:none}
  .pk-steps{margin-top:10px}
  .pk-enc{margin-top:16px;scroll-margin-top:8px}
  .stats{grid-template-columns:repeat(2,minmax(0,1fr))}
  .mg-grid,.mg-grid.cmp{grid-template-columns:minmax(0,1fr)}
  .hall-head .lede{display:none}
  .hall-head .search{flex-basis:100%;max-width:none}
  .mg-bar{margin-top:10px}
  .mg-sch{display:none}
  .arch .por{--por:80px}
  .grand .por{--por:96px}
  .por{--por:64px}
  .grand .mg-nm h3{font-size:20px}
  .mg-card.cmp .por{grid-row:auto}
  .mg-card.cmp .mg-spells{grid-column:1/-1}
  .mg-sp-t span:last-child{white-space:normal}
}
@container (max-width:780px){.feat.two{grid-template-columns:minmax(0,1fr)}}
@media (max-width:1180px){.gauge-read .hint{display:none}.pad{padding:20px 26px 72px}}
@media (max-width:1100px){.mana-l,.mana .w{display:none}.gauge{flex-basis:110px}}
@media (max-width:860px){
  body{padding-bottom:calc(50px + env(safe-area-inset-bottom,0px))}
  .only-narrow{display:inline-flex!important}
  .only-wide,.w{display:none!important}
  kbd{display:none}
  .mast{height:44px;padding:0 12px}
  .brand-sub{display:none}
  .tabs{position:fixed;left:0;right:0;bottom:0;z-index:30;margin:0;gap:0;height:calc(50px + env(safe-area-inset-bottom,0px));padding-bottom:env(safe-area-inset-bottom,0px);background:var(--shell);border-top:1px solid var(--brass)}
  .tab{flex:1 1 0;min-width:0;height:50px;padding:0 4px;justify-content:center;flex-direction:column;gap:3px;border-radius:0;font-size:11px;overflow:hidden}
  .tab[aria-pressed="true"]{box-shadow:inset 0 2px 0 var(--gold)}
  .mast .icon-btn{margin-left:auto}
  .mana{padding:7px 12px 8px;gap:6px}
  .mana-l{display:none}
  .mana .seg{display:flex;flex:1 1 100%}
  .mana .seg button{flex:1 1 0;padding:0 4px;text-align:center;height:32px;overflow:hidden;text-overflow:ellipsis}
  .gauge{flex:1 1 100%}
  .gauge-track{max-width:none;height:4px}
  .gauge-read{display:none}
  .toggles{margin-left:0;flex:1 1 100%;flex-wrap:nowrap}
  .tog{flex:1 1 auto;min-width:0;justify-content:center;height:32px;padding:0 6px;gap:5px}
  body[data-view="mages"] .mana,body[data-view="mages"] .callout{display:none}
  body[data-pane="detail"]:not([data-view="picker"]) .toggles{display:none}
  body[data-pane="detail"]:not([data-view="picker"]) .callout{display:none}
  .callout{padding:7px 12px}
  .work{grid-template-columns:minmax(0,1fr)}
  .index{border-right:0}
  body[data-pane="detail"] .index{display:none}
  body[data-pane="index"] .spec{display:none}
  .search input{height:40px;font-size:16px}
  .pill{height:32px;padding:0 10px}
  .sort{height:30px;padding:0 8px}
  .sorts .eyebrow{display:none}
  .row{padding:10px 12px}
  .row-t{font-size:14.5px}
  .pad{padding:14px 16px 56px}
  .btn{height:38px;font-size:13.5px}
  .icon-btn{width:38px;height:38px}
  .btn.sq,.mg-sp .btn.sq{width:38px}
  .mg-sp .btn{height:38px}
  .mg-sp{padding:4px 0}
  .pill.sq{width:32px}
  .vpill{height:32px;padding:0 10px}
  .sh-acts .mm-l,.sh-acts .vt-l{display:none}
  .sh-acts .btn.memo{width:38px;padding:0}
  .sh-acts .btn.vote .vt-n{border-left:0;padding-left:0;margin-left:0}
  .pk-enc .think{font-size:17px}
  .loadout{grid-template-columns:minmax(0,1fr)}
  .et-row{grid-template-columns:22px minmax(0,1fr) auto;gap:10px}
  .et-row .mp{display:none}
  .et-row .wi{display:none}
  .et-t span:last-child{white-space:normal}
  .ov-row{grid-template-columns:minmax(0,1fr) auto;gap:8px 10px}
  .ov-enc{grid-column:1/-1}
  .sheet h1{font-size:23px}
  .stat{padding:10px 11px 11px}
  .inc-bar{padding:8px}
  .inc-l{flex:1 1 100%;padding-left:4px}
  .inc-r{flex:1 1 100%}
  .inc-r .btn.primary{flex:1 1 84px}
  .shield{height:38px;padding:0 10px;border:1px solid var(--brass);border-radius:3px}
  .shield input{width:16px;height:16px}
  .code{font-size:12.5px}
  .code .l{padding:0 12px 0 40px}
  .code .l::before{width:28px}
  .combos{grid-template-columns:minmax(0,1fr)}
  .sh-foot{grid-template-columns:minmax(0,1fr)}
  .sh-foot a.next{grid-column:1;text-align:left}
  .toast{bottom:calc(62px + env(safe-area-inset-bottom,0px))}
}
@media (max-width:480px){
  .mana .seg button small{margin-left:3px}
  .inc-r .x{display:none}
}
@media (prefers-reduced-motion:reduce){*{transition:none!important}}
`;

const PRIVATE_CSS = String.raw`
:root{--seal:#b63c3c;--seal-2:#7c1f25;--seal-ink:#f4dca6;--seal-wash:rgba(182,60,60,.10)}
:root[data-theme="light"]{--seal:#a8302f;--seal-2:#74191f;--seal-ink:#f8e6ba;--seal-wash:rgba(168,48,47,.07)}
.top::before{content:"";position:absolute;left:0;right:0;top:0;height:2px;background:linear-gradient(90deg,var(--seal),var(--gold) 34%,transparent 78%);pointer-events:none}
.brand-mark{color:var(--seal)}
.seal{display:inline-flex;align-items:center;gap:5px;height:20px;padding:0 9px 0 6px;border-radius:999px;background:radial-gradient(130% 150% at 22% 18%,var(--seal),var(--seal-2));color:var(--seal-ink);font:700 9.5px/1 var(--sans);letter-spacing:.17em;white-space:nowrap;flex:none;box-shadow:inset 0 0 0 1px rgba(244,220,166,.38),inset 0 -2px 3px rgba(0,0,0,.28),0 1px 2px rgba(0,0,0,.35)}
.seal::before{content:"";width:8px;height:8px;border-radius:50%;box-shadow:inset 0 0 0 1.5px currentColor}
.sdot{width:7px;height:7px;border-radius:50%;flex:none;background:var(--seal);box-shadow:0 0 0 1.5px var(--gold-edge)}
.sdot.off{visibility:hidden}
.pill.p-seal[aria-pressed="true"]{border-color:var(--seal);background:var(--seal-wash)}
.row.sealed.cur{border-left-color:var(--seal)}
.repo-st{width:8px;height:8px;border-radius:50%;justify-self:center;background:var(--ok)}
.repo-st.old{background:var(--warn)}
.fg-head h1{font:600 25px/1.2 var(--mono);letter-spacing:-.01em;margin-top:3px;overflow-wrap:anywhere}
.fg-desc{margin-top:8px;font-size:14.5px;line-height:1.5;max-width:74ch}
.fg-path{margin-top:6px;font:12px/1.5 var(--mono);color:var(--muted);overflow-wrap:anywhere}
.fg-sig{display:flex;flex-wrap:wrap;gap:5px;margin-top:12px}
.eq{display:inline-flex;align-items:center;gap:5px;min-height:22px;padding:2px 7px 2px 5px;border:1px solid var(--line);border-radius:3px;font-size:11.5px;font-weight:500;line-height:1.3}
.eq.met{color:var(--ok);border-color:var(--ok);background:var(--ok-wash)}
.eq.warn{color:var(--warn);border-color:var(--warn);background:var(--warn-wash)}
.eq.missing{color:var(--danger);border-color:var(--danger);background:var(--danger-wash)}
.eq.plain{color:var(--ink-2)}
.recs{display:grid;grid-template-columns:repeat(auto-fit,minmax(232px,1fr));gap:10px}
.rec{display:flex;flex-direction:column;gap:8px;padding:12px 13px;border:1px solid var(--line);border-radius:4px;background:var(--card);min-width:0;text-align:left}
.rec:hover{border-color:var(--brass)}
.rec[aria-pressed="true"]{border-color:var(--gold-edge);box-shadow:inset 0 2px 0 var(--gold)}
.rec-top{display:flex;justify-content:space-between;gap:10px;align-items:baseline}
.rec-t{display:flex;gap:8px;align-items:flex-start;font-size:14px;font-weight:600;line-height:1.3}
.rec-why{font-size:12.5px;line-height:1.45;color:var(--ink-2)}
.fg-pick{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;margin-top:12px}
.select{height:32px;max-width:100%;min-width:0;flex:1 1 240px;padding:0 8px;border:1px solid var(--line);border-radius:3px;background:var(--card);font-size:13px}
.fg-cast{margin-top:14px;border:1px solid var(--line);border-radius:4px;background:var(--inset)}
.fg-bar{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;justify-content:space-between;padding:9px 10px 9px 14px;border-bottom:1px solid var(--line);background:var(--card);border-radius:4px 4px 0 0}
.fg-bar .t{display:flex;gap:8px;align-items:center;font-size:13.5px;font-weight:600;min-width:0}
.fg-bar .t a:hover{text-decoration:underline;text-underline-offset:3px}
.fg-eq{display:flex;flex-wrap:wrap;gap:5px;align-items:center;padding:9px 14px;border-bottom:1px solid var(--line)}
.fg-pre{margin:0;padding:12px 14px;max-height:340px;overflow:auto;font:12.5px/1.6 var(--mono);white-space:pre-wrap;overflow-wrap:anywhere}
.fg-act{display:flex;flex-wrap:wrap;gap:8px;padding:10px;border-top:1px solid var(--line)}
.sk-head{display:flex;flex-wrap:wrap;gap:10px 18px;align-items:flex-end;justify-content:space-between}
.sk-head h1{font:600 22px/1.25 var(--serif);margin-top:3px}
.sk-head .search{flex:1 1 240px;max-width:380px}
.sk-sec{margin-top:26px}
.sk-sec-h{display:flex;align-items:center;gap:9px;padding-bottom:7px;border-bottom:1px solid var(--brass)}
.sk-sec-h h2{font:600 15px/1.3 var(--serif);letter-spacing:.02em}
.sk-sec-h span:not(.sg){font-size:12px;color:var(--muted)}
.sk-cols,.sk{display:grid;grid-template-columns:minmax(150px,.72fr) minmax(0,1.3fr) minmax(0,1fr);gap:16px}
.sk-cols{padding:8px 2px 2px}
.sk{padding:10px 2px;border-top:1px solid var(--line);font-size:12.5px;line-height:1.5;color:var(--ink-2);scroll-margin-top:12px}
.sk-cols+.sk{border-top:0}
.sk.hit{background:var(--gold-wash);box-shadow:-10px 0 0 var(--gold-wash),10px 0 0 var(--gold-wash)}
.sk b.n{display:block;font:600 13px/1.35 var(--mono);color:var(--ink);overflow-wrap:anywhere}
.sk .d{display:block;margin-top:2px;font-size:12px;color:var(--muted)}
.sk .k{display:none}
.sk div{min-width:0;overflow-wrap:anywhere}
.sk .nf{color:var(--muted)}
.pk-skills{display:grid;grid-template-columns:repeat(auto-fill,minmax(236px,1fr));gap:8px}
.pk-skill{display:grid;gap:2px;padding:9px 12px;border:1px solid var(--line);border-left:2px solid var(--seal);border-radius:0 4px 4px 0;background:var(--shell);min-width:0}
.pk-skill:hover{border-color:var(--gold-edge);border-left-color:var(--seal)}
.pk-skill b{font:600 12.5px/1.35 var(--mono);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pk-skill small{font-size:12px;line-height:1.4;color:var(--ink-2);display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}
@media (max-width:860px){
  .brand-name{font-size:16px}
  .fg-head h1{font-size:21px}
  .recs{grid-template-columns:minmax(0,1fr)}
  .fg-act .btn{flex:1 1 auto}
  .select{height:40px;font-size:16px}
  .sk-cols{display:none}
  .sk{grid-template-columns:minmax(0,1fr);gap:6px}
  .sk-cols+.sk{border-top:0}
  .sk .k{display:block;margin-bottom:1px}
  .pk-skills{grid-template-columns:minmax(0,1fr)}
}
`;

/* ------------------------------------------------------------------ */
/* Client JS                                                            */
/* ------------------------------------------------------------------ */

const CORE_JS = String.raw`
"use strict";
var DATA = JSON.parse(document.getElementById("grimoire-data").textContent);
var P = DATA.spells || [], E = DATA.encounters || [], SCHOOLS = DATA.schools, TIERS = DATA.tiers, EQUIP = DATA.equip;
var root = document.documentElement, body = document.body;
var ext = {};
var narrow = window.matchMedia("(max-width: 860px)");

function $(id) { return document.getElementById(id); }
function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;"); }
function load(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function save(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
function each(list, fn) { Array.prototype.forEach.call(list, fn); }
function words(s) { return String(s || "").toLowerCase().split(/\s+/).filter(Boolean); }
function ico(name, size, cls) { return '<svg class="ico' + (cls ? " " + cls : "") + '" width="' + size + '" height="' + size + '" aria-hidden="true"><use href="#i-' + name + '"/></svg>'; }
function fmtTok(n) { return n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, "") + "K" : String(n); }
function rich(s) { return esc(s).replace(/\x60([^\x60]+)\x60/g, "<code>$1</code>"); }

/* ---------- indexes ---------- */
var SCHOOL_IDS = Object.keys(SCHOOLS).sort(function (a, b) { return SCHOOLS[a].order - SCHOOLS[b].order; });
var byId = {}, encById = {}, tierById = {}, encOf = {}, home = {};
P.forEach(function (p) { byId[p.id] = p; encOf[p.id] = []; });
TIERS.forEach(function (t) { tierById[t.id] = t; });
E = E.map(function (g) {
  var steps = (g.steps || []).filter(function (s) { return byId[s.id]; });
  var ids = {};
  steps.forEach(function (s, i) { ids[s.id] = i + 1; });
  return { id: g.id, label: g.label, epithet: g.epithet, think: g.think, rule: g.rule, school: g.school, privateOnly: g.privateOnly, steps: steps, ids: ids };
}).filter(function (g) { return g.steps.length; });
E.forEach(function (g) {
  encById[g.id] = g;
  g.steps.forEach(function (s, i) {
    if (encOf[s.id].indexOf(g.id) < 0) encOf[s.id].push(g.id);
    if (!home[s.id]) home[s.id] = { enc: g.id, i: i };
  });
});
var PICK = DATA.highlight && byId[DATA.highlight.promptId] ? DATA.highlight : null;
function sc(x) { return SCHOOLS[x] ? x : SCHOOL_IDS[0]; }
P.forEach(function (p) {
  var m = SCHOOLS[sc(p.school)];
  p._hay = [p.title, p.spell_name, p.id, p.purpose, p.when_to_use, (p.tags || []).join(" "), p.school, m.label, m.short, p.cast_type, p.source, p.mana_buff, (p.encounters || []).join(" "),
    encOf[p.id].map(function (id) { var g = encById[id]; return g.label + " " + g.epithet; }).join(" ")].join(" ").toLowerCase();
  p._head = [p.title, p.spell_name, p.id].join(" ").toLowerCase();
});

/* ---- favourites, memory slots, votes ---- */
var FAV = {};
(DATA.favorites || []).forEach(function (id) { if (byId[id]) FAV[id] = 1; });
var VOTING = Boolean(DATA.voting);
var NET = VOTING && /^https?:$/.test(location.protocol) && typeof window.fetch === "function";
function loadSet(k) {
  var out = {};
  try { var a = JSON.parse(load(k) || "[]"); if (Array.isArray(a)) a.forEach(function (x) { if (typeof x === "string") out[x] = 1; }); } catch (e) {}
  return out;
}
function saveSet(k, set) { save(k, JSON.stringify(Object.keys(set))); }
var memo = loadSet("grimoire-memorized");
var voted = VOTING ? loadSet("grimoire-voted") : {};
var votes = {}, voteSeq = {};
if (VOTING) {
  Object.keys(FAV).forEach(function (id) { votes[id] = 1; });
  Object.keys(voted).forEach(function (id) { if (byId[id]) votes[id] = (votes[id] || 0) + 1; });
}
function voteN(id) { return votes[id] || 0; }
function memoCount() { return P.filter(function (p) { return memo[p.id]; }).length; }

/* ---- mages ---- */
var M = DATA.mages || [], mageBy = {}, magesOf = {};
var RANKS = { "grand-archmage": { label: "Grand Archmage", cls: "grand" }, archmage: { label: "Archmage", cls: "arch" }, mage: { label: "Mage", cls: "" } };
M = M.map(function (m) {
  var spells = (m.spellIds || []).map(function (id) { return byId[id]; }).filter(Boolean);
  var schools = (m.schools || []).filter(function (x) { return SCHOOLS[x]; });
  var primary = sc(m.primarySchool);
  if (schools.indexOf(primary) < 0) schools.unshift(primary);
  return {
    id: m.id, handle: m.handle || "@" + m.id, name: m.name || m.id, rank: RANKS[m.rank] ? m.rank : "mage", title: m.title || "",
    primarySchool: primary, schools: schools, spells: spells, mp: spells.reduce(function (a, p) { return a + p.mp_cost; }, 0),
    profileUrl: m.profileUrl, portraitUrl: m.portraitUrl
  };
}).filter(function (m) { return m.spells.length; });
M.forEach(function (m) {
  mageBy[m.id] = m;
  m._arch = m.rank !== "mage";
  m.spells.forEach(function (p) { (magesOf[p.id] = magesOf[p.id] || []).push(m); });
  m._hay = [m.name, m.handle, m.id, m.title, RANKS[m.rank].label, m.schools.map(function (x) { return x + " " + SCHOOLS[x].label + " " + SCHOOLS[x].short; }).join(" "),
    m.spells.map(function (p) { return p.title + " " + (p.spell_name || "") + " " + p.id; }).join(" ")].join(" ").toLowerCase();
});
var mg = { rank: "all", school: "all", q: "", hit: "", jump: false, bad: {} };

/* ---------- labels ---------- */
var WARD = {
  "read-only": { label: "Read-Only Safe", cls: "w-safe", ico: "shield", hint: "Reads and reports. It does not edit files." },
  "plan-first": { label: "Plan-First", cls: "w-plan", ico: "plan", hint: "Proposes a plan and waits before it edits." },
  "branch-required": { label: "Branch Shield Required", cls: "w-branch", ico: "branch", hint: "Edits files. Cast it on a fresh git branch." }
};
var CAST = { cantrip: "Cantrip", sorcery: "Sorcery", ritual: "Ritual", passive: "Passive", summon: "Summon" };
var MODE = { burst: "Burst", channeled: "Channeled", passive: "Passive" };
var MODE_HINT = { burst: "one pass, then done", channeled: "holds a long session", passive: "always on, near zero upkeep" };
var SCOPE = { diff: "Diff / Draft", "single-page": "Single Page", "whole-repo": "Whole Repo", "multi-repo": "Multi-Repo", workspace: "Workspace" };
var POWER = { tactical: "Tactical", "high-leverage": "High-Leverage", breakthrough: "Breakthrough" };
var SORTS = { encounter: 1, "new": 1, "mp-asc": 1, "mp-desc": 1 };
if (VOTING) SORTS.votes = 1;
var WARDS = { any: "Any", safe: "Read-Only Safe", edit: "Can Edit" };
var OVERFLOW_MP = 250;

/* ---------- state ---------- */
var state = {
  tab: "spells", view: "picker", pane: "detail", id: "", enc: "", ward: "any",
  reserve: tierById[load("grimoire-reserve")] ? load("grimoire-reserve") : (tierById.mage ? "mage" : TIERS[0].id),
  overflow: load("grimoire-overflow") === "1", castable: load("grimoire-castable") === "1", buffs: false,
  school: "all", sort: SORTS[load("grimoire-sort")] ? load("grimoire-sort") : "encounter", q: "",
  fence: load("grimoire-fence") === "1", memo: false, rows: [], follow: false, key: ""
};
var specEl = $("spec"), listEl = $("list"), qEl = $("q"), toastEl = $("toast"), workEl = document.querySelector(".work");

/* ---------- mana ---------- */
var TPOS = TIERS.map(function (t, i) { return TIERS.length === 3 ? [28, 60, 100][i] : Math.round(100 * (i + 1) / TIERS.length); });
function reserve() { return tierById[state.reserve]; }
function castable(p) { return p.mp_cost <= reserve().maxMp; }
function needTier(p) { for (var i = 0; i < TIERS.length; i++) if (p.mp_cost <= TIERS[i].maxMp) return TIERS[i]; return TIERS[TIERS.length - 1]; }
function mpPos(mp) {
  var a = 0, b = 0;
  for (var i = 0; i < TIERS.length; i++) {
    if (mp <= TIERS[i].maxMp) return b + (TPOS[i] - b) * (mp - a) / (TIERS[i].maxMp - a);
    a = TIERS[i].maxMp; b = TPOS[i];
  }
  return 100;
}
function pipCount(p) { var c = p.mp_cost; return c <= 20 ? 1 : c <= 60 ? 2 : c <= 250 ? 3 : c <= 500 ? 4 : 5; }
function pips(p) { var n = pipCount(p), out = ""; for (var i = 1; i <= 5; i++) out += '<i' + (i <= n ? ' class="on"' : "") + "></i>"; return '<span class="pips" role="img" aria-label="Mana weight ' + n + ' of 5">' + out + "</span>"; }
function mpBadge(p) {
  var far = !castable(p);
  return '<span class="mp' + (far ? " far" : "") + '" title="' + esc(p.mp_label || p.mp_cost + " MP") + (far ? ". Needs " + esc(needTier(p).label) + " reserve" : "") + '">' + p.mp_cost + "<small>MP</small></span>";
}
function sigil(school, size) { var s = sc(school); return '<span class="sg sc-' + s + '" title="' + esc(SCHOOLS[s].label + ": " + SCHOOLS[s].short) + '">' + ico("sg-" + s, size || 18) + "</span>"; }
function wardOf(p) { return WARD[p.ward] || WARD["read-only"]; }
function wardOk(p) { return state.ward === "any" || (state.ward === "safe" ? p.ward === "read-only" : p.ward !== "read-only"); }
function wardIcon(p, size) { var w = wardOf(p); return '<span class="wi ' + w.cls + '" title="Ward: ' + w.label + '">' + ico(w.ico, size || 14) + "</span>"; }
function wardChip(p) { var w = wardOf(p); return '<span class="chip ' + w.cls + '" title="' + esc(w.hint) + '">' + ico(w.ico, 12) + w.label + "</span>"; }
function equipList(p) { return (p.requires || []).filter(function (r) { return r !== "none"; }); }
function equipChips(p) {
  var reqs = equipList(p);
  if (!reqs.length) return '<span class="chip quiet" title="' + esc((EQUIP.none || {}).hint || "") + '">' + esc((EQUIP.none || {}).label || "No catalysts") + "</span>";
  return reqs.map(function (r) { var m = EQUIP[r] || { label: r, hint: "" }; return '<span class="chip" title="' + esc(m.hint) + '">' + esc(m.label) + "</span>"; }).join("");
}

/* ---------- memorize + endorse controls ---------- */
function voteWord(id) { var n = voteN(id); return n + (n === 1 ? " endorsement" : " endorsements"); }
function voteBtn(p, compact) {
  if (!VOTING) return "";
  var on = Boolean(voted[p.id]);
  return '<button type="button" class="' + (compact ? "vpill" : "btn vote") + '" data-act="vote" data-id="' + esc(p.id) + '" aria-pressed="' + on + '" aria-label="' + (on ? "Endorsed" : "Endorse") + " " + esc(p.title) + ". " + voteWord(p.id) + '" title="' + (on ? "You endorsed this spell. Click to withdraw." : "Endorse this spell if it worked for you.") + '">' +
    ico("up", compact ? 10 : 11) + (compact ? "" : '<span class="vt-l">' + (on ? "Endorsed" : "Endorse") + "</span>") + '<b class="vt-n">' + voteN(p.id) + "</b></button>";
}
function memoBtn(p) {
  var on = Boolean(memo[p.id]);
  return '<button type="button" class="btn memo" data-act="memo" data-id="' + esc(p.id) + '" aria-pressed="' + on + '" aria-label="' + (on ? "Memorized" : "Memorize") + " " + esc(p.title) + '" title="' + (on ? "In your Memory Slots. Click to forget." : "Keep this spell in your Memory Slots.") + '">' +
    ico("star", 13, "st-off") + ico("starf", 13, "st-on") + '<span class="mm-l">' + (on ? "Memorized" : "Memorize") + "</span></button>";
}
function keeperChip() { return '<span class="chip keeper" title="Hand-picked by the keeper of this grimoire">' + ico("starf", 11) + "Keeper's Pick</span>"; }
function mageLink(m, text) { return '<a class="mg-lk" href="#mages/' + esc(m.id) + '" data-act="mage" data-id="' + esc(m.id) + '" title="' + esc(m.name + (m.title ? " · " + m.title : "")) + '">' + esc(text) + "</a>"; }
function sourceHtml(p) {
  var src = p.source || "", ms = magesOf[p.id] || [];
  if (!src || !ms.length) return esc(src);
  if (!/@[A-Za-z0-9_]+/.test(src)) return mageLink(ms[0], src);
  return esc(src).replace(/@([A-Za-z0-9_]+)/g, function (all, hdl) { var m = mageBy[hdl.toLowerCase()]; return m ? mageLink(m, all) : all; });
}

/* ---------- payload ---------- */
function today() { var d = new Date(); function z(n) { return (n < 10 ? "0" : "") + n; } return d.getFullYear() + "-" + z(d.getMonth() + 1) + "-" + z(d.getDate()); }
function branchName(id) { return "rip/" + id + "-" + today(); }
function fenceLines(id) {
  return [
    "Branch Shield. Do this before anything else:",
    "1. Run: git checkout -b " + branchName(id),
    "2. Work only on that branch. Do not push, merge into main/master, or deploy without my approval.",
    "3. Verify every change with real tests or browser checks, and report the exact output.",
    "",
    "---",
    ""
  ];
}
function payload(p) { return state.fence ? fenceLines(p.id).join("\n") + "\n" + p.prompt : p.prompt; }

/* ---------- toast + clipboard ---------- */
var toastTimer = 0;
function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add("on");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { toastEl.classList.remove("on"); }, 1900);
}
function copyText(text, done) {
  function fallback() {
    var ta = document.createElement("textarea");
    ta.value = text; ta.setAttribute("readonly", ""); ta.style.cssText = "position:fixed;top:0;left:0;opacity:0";
    body.appendChild(ta); ta.select();
    var ok = false;
    try { ok = document.execCommand("copy"); } catch (e) {}
    body.removeChild(ta);
    done(ok);
  }
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { done(true); }, fallback);
  else fallback();
}
function flash(btn) {
  if (!btn || !btn.classList) return;
  var lbl = btn.querySelector(".lbl");
  if (!lbl) { btn.classList.add("done"); setTimeout(function () { btn.classList.remove("done"); }, 1300); return; }
  if (btn._was != null) return;
  btn._was = lbl.innerHTML;
  lbl.textContent = "Copied";
  btn.classList.add("done");
  setTimeout(function () { lbl.innerHTML = btn._was; btn._was = null; btn.classList.remove("done"); }, 1300);
}
function copySpell(id, btn) {
  var p = byId[id];
  if (!p) return;
  var text = payload(p);
  copyText(text, function (ok) {
    if (!ok) { toast("Copy blocked. Select the incantation text instead."); return; }
    flash(btn);
    toast("Copied " + p.id + " · ~" + fmtTok(Math.max(1, Math.round(text.length / 4))) + " tok" + (state.fence ? " · with Branch Shield" : ""));
  });
}
function copyLink(btn) {
  copyText(location.href, function (ok) { if (ok) { flash(btn); toast("Link copied"); } else toast("Copy blocked"); });
}

/* ---------- routing ---------- */
function rawHash() { try { return decodeURIComponent(location.hash.slice(1)); } catch (e) { return location.hash.slice(1); } }
function encHash() { return state.enc ? "encounter/" + state.enc : "encounter"; }
function go(h, replace) {
  if (rawHash() !== h) {
    var url = h ? "#" + encodeURI(h) : location.pathname + location.search;
    try { history[replace ? "replaceState" : "pushState"](null, "", url); }
    catch (e) { location.hash = h; }
  }
  route();
}
function route() {
  var h = rawHash(), cut = h.indexOf("/"), head = cut < 0 ? h : h.slice(0, cut), arg = cut < 0 ? "" : h.slice(cut + 1);
  state.pane = "detail";
  if (byId[h]) { state.tab = "spells"; state.view = "sheet"; state.id = h; }
  else if (head === "mages" && M.length) {
    state.tab = "mages";
    mg.hit = mageBy[arg] ? arg : "";
    mg.jump = Boolean(mg.hit);
    if (mg.hit && mageList().indexOf(mageBy[arg]) < 0) { mg.rank = "all"; mg.school = "all"; mg.q = ""; }
  }
  else if (ext.route && ext.route(head, arg)) { /* private views */ }
  else {
    state.tab = "spells"; state.view = "picker";
    state.enc = (head === "encounter" || head === "goal") && encById[arg] ? arg : "";
  }
  render();
}
function showIndex() {
  if (state.tab !== "spells") go(state.view === "sheet" && byId[state.id] ? state.id : encHash());
  state.pane = "index";
  renderChrome();
}

/* ---------- chrome ---------- */
function renderChrome() {
  body.setAttribute("data-tab", state.tab);
  body.setAttribute("data-view", state.tab === "spells" ? state.view : state.tab);
  body.setAttribute("data-pane", state.pane);
  var spells = state.tab === "spells";
  each(document.querySelectorAll("[data-nav]"), function (b) {
    if (!b.classList.contains("tab")) return;
    var n = b.getAttribute("data-nav"), on;
    if (n === "picker") on = spells && state.view === "picker" && (!narrow.matches || state.pane === "detail");
    else if (n === "index") on = spells && (state.pane === "index" || state.view === "sheet");
    else on = state.tab === n;
    b.setAttribute("aria-pressed", String(Boolean(on)));
  });
  $("idxSpells").hidden = !spells;
  var full = state.tab === "mages" || Boolean(ext.full && ext.full());
  $("index").hidden = full;
  workEl.classList.toggle("full", full);
  if (ext.chrome) ext.chrome();
}
function renderMana() {
  var r = reserve();
  each(document.querySelectorAll('[data-act="reserve"]'), function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-tier") === state.reserve)); });
  $("gaugeFill").style.width = TPOS[TIERS.indexOf(r)] + "%";
  $("gauge").setAttribute("data-overflow", state.overflow ? "1" : "0");
  $("gaugeRead").innerHTML = "<b>" + r.maxMp + "</b> MP<span class=\"hint\"> · " + esc(r.planHint) + "</span>";
  $("gauge").title = r.label + " reserve: " + r.desc;
  var cost = $("gaugeCost"), p = state.tab === "spells" && state.view === "sheet" ? byId[state.id] : null;
  cost.hidden = !p;
  if (p) {
    cost.style.left = mpPos(p.mp_cost) + "%";
    cost.className = "gauge-cost" + (castable(p) ? "" : " far");
    cost.title = "This spell costs " + p.mp_cost + " MP";
  }
  var flags = { overflow: state.overflow, castable: state.castable, buffs: state.buffs, memo: state.memo };
  each(document.querySelectorAll('.tog[data-act="toggle"]'), function (b) { b.setAttribute("aria-pressed", String(Boolean(flags[b.getAttribute("data-key")]))); });
  var slots = memoCount(), slotEl = $("memoN");
  slotEl.textContent = slots;
  slotEl.hidden = !slots;
  var co = $("callout");
  co.hidden = !state.overflow;
  if (state.overflow) {
    var big = P.filter(function (x) { return x.mp_cost >= OVERFLOW_MP; }).length;
    var buffs = P.filter(function (x) { return x.mana_buff; }).length;
    var burn = encById["burn-tokens"];
    co.innerHTML = "<span><b>Mana Overflow.</b> " + big + " high-MP rituals (" + OVERFLOW_MP + "+ MP) are lit in gold. Burn spare quota before it resets.</span>" +
      (burn ? '<a class="lk" href="#encounter/burn-tokens" data-act="enc" data-enc="burn-tokens">Open the ' + esc(burn.epithet) + " loadout</a>" : "") +
      (buffs ? '<button type="button" class="lk" data-act="buffs">Short on mana instead? ' + buffs + " Mana-Saving Passives</button>" : "");
  }
}

/* ---------- index ---------- */
function schoolOk(p) {
  if (state.school === "all") return true;
  if (SCHOOLS[state.school]) return p.school === state.school;
  return Boolean(ext.school && ext.school(p, state.school));
}
function buildFilters() {
  var count = {};
  P.forEach(function (p) { count[p.school] = (count[p.school] || 0) + 1; });
  var html = '<button type="button" class="pill" data-act="school" data-school="all">All <b>' + P.length + "</b></button>";
  SCHOOL_IDS.forEach(function (s) {
    if (!count[s]) return;
    html += '<button type="button" class="pill" data-act="school" data-school="' + s + '" title="' + esc(SCHOOLS[s].short + ". " + SCHOOLS[s].tagline) + '">' + sigil(s, 14) + esc(SCHOOLS[s].label) + " <b>" + count[s] + "</b></button>";
  });
  if (ext.pills) html += ext.pills();
  $("schools").innerHTML = html;
}
function syncFilters() {
  each($("schools").querySelectorAll(".pill"), function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-school") === state.school)); });
  each(document.querySelectorAll("[data-sort]"), function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-sort") === state.sort)); });
  var note = $("schoolNote"), m = SCHOOLS[state.school];
  note.hidden = !m;
  if (m) note.innerHTML = "<b>" + esc(m.short) + ".</b> " + esc(m.tagline) + ".";
}
function visible() {
  var terms = words(state.q), g = !terms.length && !state.buffs && !state.memo && state.enc ? encById[state.enc] : null, hidden = 0;
  var list = P.filter(function (p) {
    if (!schoolOk(p)) return false;
    if (state.memo && !memo[p.id]) return false;
    if (state.buffs && !p.mana_buff) return false;
    if (g && !g.ids[p.id]) return false;
    for (var i = 0; i < terms.length; i++) if (p._hay.indexOf(terms[i]) < 0) return false;
    if (state.castable && !castable(p)) { hidden++; return false; }
    return true;
  });
  return { list: list, terms: terms, enc: g, hidden: hidden };
}
function homeRank(p) { var hm = home[p.id]; return hm ? E.indexOf(encById[hm.enc]) * 1000 + hm.i : 1e6; }
function groupsOf(v) {
  var list = v.list.slice();
  var flat = "";
  if (state.sort === "new") { flat = "Newest first"; list.sort(function (a, b) { return (b.date || "").localeCompare(a.date || "") || a.title.localeCompare(b.title); }); }
  else if (state.sort === "mp-asc") { flat = "Cheapest first"; list.sort(function (a, b) { return a.mp_cost - b.mp_cost || a.title.localeCompare(b.title); }); }
  else if (state.sort === "mp-desc") { flat = "Heaviest first"; list.sort(function (a, b) { return b.mp_cost - a.mp_cost || a.title.localeCompare(b.title); }); }
  else if (state.sort === "votes") {
    flat = "Most cast first";
    list.sort(function (a, b) { return voteN(b.id) - voteN(a.id) || (FAV[b.id] || 0) - (FAV[a.id] || 0) || (b.proof_bookmarks || 0) - (a.proof_bookmarks || 0) || b.mp_cost - a.mp_cost || a.title.localeCompare(b.title); });
  }
  else if (v.enc) list.sort(function (a, b) { return v.enc.ids[a.id] - v.enc.ids[b.id]; });
  if (v.enc) return [{ title: v.enc.epithet, enc: v.enc, items: list }];
  if (flat) return [{ title: (state.memo ? "Memory Slots · " : "") + flat, memo: state.memo, items: list }];
  list.sort(function (a, b) { return homeRank(a) - homeRank(b); });
  if (state.memo && !v.terms.length) return [{ title: "Memory Slots", memo: true, items: list }];
  if (v.terms.length) {
    function hit(p) { for (var i = 0; i < v.terms.length; i++) if (p._head.indexOf(v.terms[i]) < 0) return 1; return 0; }
    var ranked = list.map(function (p, i) { return { p: p, r: hit(p), i: i }; }).sort(function (a, b) { return a.r - b.r || a.i - b.i; }).map(function (x) { return x.p; });
    return [{ title: "Matches", items: ranked }];
  }
  var groups = [], by = {};
  list.forEach(function (p) {
    var k = home[p.id] ? home[p.id].enc : "";
    if (!by[k]) { by[k] = { title: k ? encById[k].epithet : "Unfiled", items: [] }; groups.push(by[k]); }
    by[k].items.push(p);
  });
  return groups;
}
function rowHtml(p, n) {
  var over = p.mp_cost >= OVERFLOW_MP, cur = state.tab === "spells" && state.view === "sheet" && state.id === p.id;
  var sub = state.buffs && p.mana_buff ? '<span class="row-s buff">' + esc(p.mana_buff) + "</span>"
    : '<span class="row-s' + (p.spell_name ? " epi" : "") + '">' + esc(p.spell_name || p.purpose) + (state.sort === "new" && p.date ? " · " + esc(p.date) : "") + "</span>";
  return '<a class="row' + (cur ? " cur" : "") + (over ? " over" : "") + (ext.rowCls ? ext.rowCls(p) : "") + '" href="#' + esc(p.id) + '" data-act="open" data-id="' + esc(p.id) + '"' + (cur ? ' aria-current="true"' : "") + ">" +
    sigil(p.school, 18) +
    '<span class="row-main"><span class="row-t">' + (n ? '<span class="row-n">' + (n < 10 ? "0" : "") + n + "</span> " : "") + esc(p.title) + "</span>" + sub + "</span>" +
    '<span class="row-meta">' + (memo[p.id] ? '<span class="row-star" title="Memorized">' + ico("starf", 11) + "</span>" : "") +
    (VOTING && (voteN(p.id) > 0 || state.sort === "votes") ? '<span class="row-v' + (voteN(p.id) ? "" : " zero") + '" title="' + voteWord(p.id) + '">' + ico("up", 8) + voteN(p.id) + "</span>" : "") +
    mpBadge(p) + wardIcon(p, 14) + (ext.dot ? ext.dot(p) : "") + "</span></a>";
}
function renderList() {
  var v = visible(), groups = groupsOf(v), rows = [], html = "";
  groups.forEach(function (g) {
    if (!g.items.length) return;
    html += '<div class="grp"><span class="eyebrow">' + (g.enc ? "Encounter · " : "") + esc(g.title) + "</span>" +
      (g.enc ? '<button type="button" class="lk" data-act="enc" data-enc="">Show all</button>' : g.memo ? '<button type="button" class="lk" data-act="toggle" data-key="memo">Show all</button>' : "") + "</div>";
    g.items.forEach(function (p) { rows.push(p.id); html += rowHtml(p, g.enc ? g.enc.ids[p.id] : 0); });
  });
  if (!rows.length) {
    html = state.memo && !memoCount()
      ? '<p class="none">No spells memorized yet. Open a spell and press Memorize to fill a Memory Slot. <button type="button" class="lk" data-act="toggle" data-key="memo">Show all spells</button></p>'
      : '<p class="none">No spells match.' + (v.hidden ? " " + v.hidden + " hidden by Castable Only." : "") + (state.q ? " Press Esc to clear the search." : "") +
        (state.memo ? ' <button type="button" class="lk" data-act="toggle" data-key="memo">Leave Memory Slots</button>' : "") + "</p>";
  }
  if (ext.listExtra && v.terms.length) html += ext.listExtra(v.terms);
  listEl.innerHTML = html;
  listEl.setAttribute("data-overflow", state.overflow ? "1" : "0");
  state.rows = rows;
  $("count").textContent = rows.length === P.length ? P.length + " spells" : rows.length + " of " + P.length + " spells" + (v.hidden ? " · " + v.hidden + " over reserve" : "");
  if (state.follow) {
    state.follow = false;
    var cur = listEl.querySelector(".row.cur");
    if (cur && cur.scrollIntoView) cur.scrollIntoView({ block: "nearest" });
  }
}

/* ---------- encounter picker ---------- */
function loadoutFor(g) {
  var steps = g.steps.map(function (s, i) { return { s: s, p: byId[s.id], n: i + 1 }; });
  var warded = steps.filter(function (x) { return wardOk(x.p); });
  var cast = warded.filter(function (x) { return castable(x.p); });
  return { steps: steps, pick: (cast.length ? cast : warded).slice(0, 3), offWard: steps.length - warded.length, offMana: warded.length - cast.length };
}
function num(n) { return (n < 10 ? "0" : "") + n; }
function reserveSeg(cls) {
  return '<div class="seg' + (cls ? " " + cls : "") + '" role="group" aria-label="Mana Reserve">' + TIERS.map(function (t) {
    return '<button type="button" data-act="reserve" data-tier="' + t.id + '" aria-pressed="' + (t.id === state.reserve) + '" title="' + esc(t.planHint + ". " + t.desc) + '">' + esc(t.label) + "<small>" + t.maxMp + "</small></button>";
  }).join("") + "</div>";
}
function relicHtml() {
  if (!PICK) return "";
  var p = byId[PICK.promptId], url = /^https?:\/\//.test(PICK.sourceUrl || "") ? PICK.sourceUrl : "";
  return '<aside class="relic"><p class="eyebrow">Relic of the Week · ' + esc(PICK.week) + "</p>" +
    '<h3><a href="#' + esc(p.id) + '" data-act="open" data-id="' + esc(p.id) + '">' + esc(p.title) + "</a></h3>" +
    "<p>" + esc(PICK.why) + "</p>" +
    '<div class="relic-foot"><button type="button" class="btn primary" data-act="copy" data-id="' + esc(p.id) + '">' + ico("copy", 13) + '<span class="lbl">Copy Incantation</span></button>' +
    '<a class="btn" href="#' + esc(p.id) + '" data-act="open" data-id="' + esc(p.id) + '">Inspect</a>' + voteBtn(p, true) + mpBadge(p) +
    (FAV[p.id] ? keeperChip() : "") +
    (PICK.engagementLabel ? '<span class="chip gold">' + esc(PICK.engagementLabel) + "</span>" : "") +
    (PICK.source ? (url ? '<a class="lk" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + esc(PICK.source) + "</a>" : '<span class="chip">' + esc(PICK.source) + "</span>") : "") +
    "</div></aside>";
}
function keeperHtml() {
  var favs = P.filter(function (p) { return FAV[p.id] && !(PICK && PICK.promptId === p.id); });
  if (!favs.length) return "";
  return '<aside class="kfav"><p class="eyebrow">' + ico("starf", 11) + "Keeper's Favorite" + (favs.length > 1 ? "s" : "") + "</p>" + favs.map(function (p) {
    return '<div class="kp"><h3><a href="#' + esc(p.id) + '" data-act="open" data-id="' + esc(p.id) + '">' + esc(p.title) + "</a></h3>" +
      (p.purpose ? "<p>" + rich(p.purpose) + "</p>" : "") +
      '<div class="relic-foot"><button type="button" class="btn" data-act="copy" data-id="' + esc(p.id) + '">' + ico("copy", 13) + '<span class="lbl">Copy</span></button>' + voteBtn(p, true) + mpBadge(p) + "</div></div>";
  }).join("") + "</aside>";
}
function featHtml() {
  var relic = relicHtml(), keeper = keeperHtml();
  return relic || keeper ? '<div class="feat' + (relic && keeper ? " two" : "") + '">' + relic + keeper + "</div>" : "";
}
function loadoutCard(x, first) {
  var p = x.p, far = !castable(p);
  return '<article class="lo' + (first ? " first" : "") + '">' +
    '<div class="lo-top"><div><div class="lo-n">' + num(x.n) + '</div></div><div class="lo-cost"><span class="lo-cr">' + voteBtn(p, true) + mpBadge(p) + "</span>" + (far ? '<span class="lo-need">Needs ' + esc(needTier(p).label) + "</span>" : "") + "</div></div>" +
    '<p class="eyebrow">' + esc(x.s.cue) + "</p>" +
    '<a class="lo-t" href="#' + esc(p.id) + '" data-act="open" data-id="' + esc(p.id) + '">' + sigil(p.school, 18) + "<span>" + esc(p.title) + "</span></a>" +
    '<p class="lo-why">' + rich(x.s.why) + "</p>" +
    '<div class="chips">' + wardChip(p) + (state.overflow && p.mp_cost >= OVERFLOW_MP ? '<span class="chip gold">Overflow burn</span>' : "") + (p.mana_buff ? '<span class="chip buff">' + esc(p.mana_buff) + "</span>" : "") + equipChips(p) + "</div>" +
    '<div class="lo-act"><button type="button" class="btn' + (first ? " primary" : "") + '" data-act="copy" data-id="' + esc(p.id) + '">' + ico("copy", 13) + '<span class="lbl">Copy Incantation</span></button>' +
    '<a class="btn slim" href="#' + esc(p.id) + '" data-act="open" data-id="' + esc(p.id) + '">Inspect</a></div></article>';
}
function renderPicker() {
  var g = encById[state.enc], r = reserve(), html = "";
  html += '<header class="pk-head"><p class="eyebrow">Encounter Picker</p><h1>What are you facing?</h1>' +
    '<p class="lede">Pick the problem. The grimoire deals the first casts in order, inside your ward and your mana.</p></header>';
  html += '<div class="pk-steps">' +
    '<div class="pk-step"><span class="pk-l"><i>1</i>Encounter</span><div class="pk-row">' + E.map(function (e, i) {
      return '<button type="button" class="enc" data-act="enc" data-enc="' + esc(e.id) + '" aria-pressed="' + (e.id === state.enc) + '" title="' + esc(e.think) + '">' + sigil(e.school, 15) + "<span>" + esc(e.epithet) + "</span>" + (i < 9 ? "<kbd>" + (i + 1) + "</kbd>" : "") + "</button>";
    }).join("") + "</div></div>" +
    '<div class="pk-step"><span class="pk-l"><i>2</i>Ward</span><div class="pk-row"><div class="seg gold" role="group" aria-label="Ward filter">' + Object.keys(WARDS).map(function (w) {
      return '<button type="button" data-act="ward" data-ward="' + w + '" aria-pressed="' + (w === state.ward) + '">' + WARDS[w] + "</button>";
    }).join("") + "</div></div></div>" +
    '<div class="pk-step pk-mana"><span class="pk-l"><i>3</i>Mana</span><div class="pk-row">' + reserveSeg("") + '<span class="hint">' + esc(r.planHint) + ". Same control as the Mana Bar.</span></div></div>" +
    "</div>";

  if (g) {
    var lo = loadoutFor(g), inPick = {};
    lo.pick.forEach(function (x) { inPick[x.p.id] = 1; });
    html += '<section class="pk-enc"><p class="eyebrow">' + sigilInline(g.school) + esc(g.label) + "</p>" +
      '<p class="think">' + esc(g.think) + "</p>" + (g.rule ? '<p class="rule">' + rich(g.rule) + "</p>" : "") + "</section>";
    if (lo.pick.length) {
      html += '<div class="loadout">' + lo.pick.map(function (x, i) { return loadoutCard(x, i === 0); }).join("") + "</div>";
      var notes = [];
      if (lo.offWard) notes.push(lo.offWard + " outside the " + WARDS[state.ward] + " ward");
      if (lo.offMana) notes.push(lo.offMana + " over your " + r.label + " reserve");
      html += '<p class="pk-note">Prepared loadout. Numbers follow the cast order below.' + (notes.length ? " Skipped: " + notes.join(", ") + "." : "") +
        (lo.offMana && state.reserve !== TIERS[TIERS.length - 1].id ? ' <button type="button" class="lk" data-act="reserve" data-tier="' + TIERS[TIERS.length - 1].id + '">Raise to ' + esc(TIERS[TIERS.length - 1].label) + "</button>" : "") + "</p>";
    } else {
      html += '<p class="pk-note">No spell in this encounter fits the ' + WARDS[state.ward] + ' ward. <button type="button" class="lk" data-act="ward" data-ward="any">Show any ward</button></p>';
    }
    if (ext.encounterExtra) html += ext.encounterExtra(g);
    html += '<div class="sec-h"><h2>Full cast order</h2><span>' + lo.steps.length + " spells</span></div><div>" + lo.steps.map(function (x) {
      var p = x.p, far = !castable(p);
      return '<div class="et-row' + (far ? " far" : "") + (inPick[p.id] ? " in" : "") + '"><span class="et-n">' + num(x.n) + "</span>" +
        '<div class="et-main"><a class="et-t" href="#' + esc(p.id) + '" data-act="open" data-id="' + esc(p.id) + '">' + sigil(p.school, 15) + "<span>" + esc(p.title) + "</span></a>" +
        '<p class="et-why"><b>' + esc(x.s.cue) + ".</b> " + rich(x.s.why) + "</p></div>" + mpBadge(p) + wardIcon(p, 15) +
        '<button type="button" class="btn" data-act="copy" data-id="' + esc(p.id) + '" aria-label="Copy ' + esc(p.title) + '">' + ico("copy", 13) + '<span class="lbl w">Copy</span></button></div>';
    }).join("") + "</div>";
  } else {
    html += '<div class="sec-h"><h2>First cast by encounter</h2><span>' + esc(r.label) + " reserve · " + WARDS[state.ward] + " ward</span></div><div>" + E.map(function (e) {
      var top = loadoutFor(e).pick[0];
      return '<div class="ov-row"><a class="ov-enc" href="#encounter/' + esc(e.id) + '" data-act="enc" data-enc="' + esc(e.id) + '">' + sigil(e.school, 18) + "<span><b>" + esc(e.epithet) + "</b><small>" + esc(e.think) + "</small></span></a>" +
        (top ? '<a class="ov-cast" href="#' + esc(top.p.id) + '" data-act="open" data-id="' + esc(top.p.id) + '"><span class="eyebrow">' + num(top.n) + '</span><span class="t">' + esc(top.p.title) + "</span>" + mpBadge(top.p) + "</a>" +
          '<button type="button" class="btn" data-act="copy" data-id="' + esc(top.p.id) + '" aria-label="Copy ' + esc(top.p.title) + '">' + ico("copy", 13) + '<span class="lbl">Copy</span></button>'
          : '<span class="ov-cast">Nothing fits this ward</span><span></span>') + "</div>";
    }).join("") + "</div>";
  }
  html += featHtml();
  specEl.innerHTML = '<div class="pad picker">' + html + "</div>";
}
function sigilInline(school) { return '<span class="sg sc-' + sc(school) + '" style="vertical-align:-3px;margin-right:6px">' + ico("sg-" + sc(school), 14) + "</span>"; }

/* ---------- spell sheet ---------- */
function codeHtml(p) {
  var out = "";
  if (state.fence) fenceLines(p.id).forEach(function (line) { out += '<span class="l add">' + esc(line) + "</span>"; });
  p.prompt.split("\n").forEach(function (line) { out += '<span class="l">' + esc(line) + "</span>"; });
  return out;
}
function renderCode() {
  var p = byId[state.id], code = $("code");
  if (!p || !code) return;
  var text = payload(p);
  code.innerHTML = codeHtml(p);
  var nl = text.split("\n").length;
  $("size").innerHTML = nl + (nl === 1 ? " line" : " lines") + " · ~" + fmtTok(Math.max(1, Math.round(text.length / 4))) + " tok" + (state.fence ? "<em>+ shield</em>" : "");
  $("fence").checked = state.fence;
  var lab = $("fenceLabel");
  lab.classList.toggle("want", p.ward === "branch-required" && !state.fence);
  lab.title = "Prepend a safety fence: git checkout -b " + branchName(p.id) + ", no push, merge, or deploy without approval." + (p.ward === "branch-required" ? " This spell's ward asks for it." : "");
}
function navLink(id, cls, label) {
  var p = byId[id];
  if (!p) return "";
  return '<a class="' + cls + '" href="#' + esc(id) + '" data-act="open" data-id="' + esc(id) + '"><small class="eyebrow">' + label + "</small><span>" + esc(p.title) + "</span></a>";
}
function renderSheet() {
  var p = byId[state.id];
  if (!p) { renderPicker(); return; }
  var s = sc(p.school), meta = SCHOOLS[s], r = reserve(), ok = castable(p), need = needTier(p), tier = tierById[p.mana_reserve] || need, ward = wardOf(p);
  var ctx = state.rows.indexOf(p.id) >= 0 ? state.rows : P.map(function (x) { return x.id; });
  var i = ctx.indexOf(p.id), prev = ctx[i - 1] || "", next = ctx[i + 1] || "";
  var time = String(p.mp_label || "").replace(/^\s*\d+\s*MP\s*[·|\-]\s*/i, "");
  var combos = (p.combos || []).map(function (id) { return byId[id]; }).filter(Boolean);
  var encs = encOf[p.id].map(function (id) { return encById[id]; });
  var src = /^https?:\/\//.test(p.source_url || "") ? p.source_url : "";
  var proof = [];
  if (p.proof_note) proof.push('<span class="stat-v" style="font-size:14px;color:var(--gold-ink)">' + esc(p.proof_note) + "</span>");
  else if (p.proof_bookmarks || p.proof_views) proof.push('<span class="stat-v" style="font-size:14px;color:var(--gold-ink)">' + [p.proof_bookmarks ? fmtTok(p.proof_bookmarks) + " saves" : "", p.proof_ratio ? p.proof_ratio + "x save/like" : "", p.proof_views ? fmtTok(p.proof_views) + " views" : ""].filter(Boolean).join(" · ") + "</span>");
  if (p.mana_buff) proof.push('<span class="chip buff" title="Mana Buff: this spell lowers what later casts cost">Mana Buff · ' + esc(p.mana_buff) + "</span>");
  var proofLabel = p.proof_note || p.proof_bookmarks || p.proof_views ? (p.mana_buff ? "Proof & Mana Buff" : "Proof") : p.mana_buff ? "Mana Buff" : "Provenance";
  var by = sourceHtml(p), byLine = proof.length && p.source ? by + " · " : "";
  if (!proof.length) proof.push('<span class="stat-v" style="font-size:14px"><span>' + (by || "Unattributed") + "</span></span>");
  proof.push('<span class="stat-s">' + byLine + (p.date ? "Inscribed " + esc(p.date) : "Field-tested prompt") + "</span>");

  var html = '<div class="sh-top"><button type="button" class="btn only-narrow" data-act="nav" data-nav="index">' + ico("left", 13) + "Spells</button>" +
    '<span class="sh-crumb only-wide">' + esc(meta.short) + " · " + esc(p.id) + "</span>" +
    '<span class="sh-acts">' + memoBtn(p) + voteBtn(p, false) + "</span>" +
    '<span class="sh-nav"><a class="icon-btn" ' + (prev ? 'href="#' + esc(prev) + '" data-act="open" data-id="' + esc(prev) + '"' : 'aria-disabled="true" style="opacity:.3;pointer-events:none"') + ' aria-label="Previous spell" title="Previous (k)">' + ico("left", 15) + "</a>" +
    '<a class="icon-btn" ' + (next ? 'href="#' + esc(next) + '" data-act="open" data-id="' + esc(next) + '"' : 'aria-disabled="true" style="opacity:.3;pointer-events:none"') + ' aria-label="Next spell" title="Next (j)">' + ico("right", 15) + "</a></span></div>";

  html += '<header><div class="sh-tags"><span class="sh-school sc-' + s + '">' + ico("sg-" + s, 20) + esc(meta.label) + "</span>" +
    '<span class="chip">' + esc(CAST[p.cast_type] || p.cast_type) + "</span>" + (FAV[p.id] ? keeperChip() : "") + (ext.seal ? ext.seal(p) : "") +
    (state.overflow && p.mp_cost >= OVERFLOW_MP ? '<span class="chip gold">Overflow burn</span>' : "") + "</div>" +
    (p.spell_name ? '<p class="sh-epi epi">' + esc(p.spell_name) + "</p>" : "") +
    "<h1>" + esc(p.title) + "</h1>" +
    (p.purpose ? '<p class="sh-purpose">' + rich(p.purpose) + "</p>" : "") +
    (p.when_to_use ? '<p class="sh-when"><b>Cast when.</b> ' + rich(p.when_to_use) + "</p>" : "") +
    (encs.length ? '<div class="sh-faced"><span class="eyebrow">Faced in</span>' + encs.map(function (g) { return '<a class="chip" href="#encounter/' + esc(g.id) + '" data-act="enc" data-enc="' + esc(g.id) + '">' + esc(g.epithet) + "</a>"; }).join("") + "</div>" : "") +
    "</header>";

  html += '<div class="stats">' +
    '<div class="stat"><span class="eyebrow">MP Cost</span><span class="stat-v num' + (ok ? "" : " far") + '">' + p.mp_cost + "<small>MP</small>" + pips(p) + "</span>" +
      '<span class="stat-s">' + (time ? "<b>" + esc(time) + "</b> · " : "") + esc(MODE[p.mana_mode] || p.mana_mode) + (MODE_HINT[p.mana_mode] ? ", " + MODE_HINT[p.mana_mode] : "") + "</span></div>" +
    '<div class="stat"><span class="eyebrow">Mana Reserve</span><span class="stat-v">' + esc(tier.label) + "</span>" +
      (ok ? '<span class="verdict ok">' + ico("check", 13) + "Castable on " + esc(r.label) + "</span>" : '<span class="verdict no">' + ico("cross", 13) + "Needs larger reserve</span>") +
      '<span class="stat-s">' + (ok ? "Up to " + tier.maxMp + " MP · " + esc(tier.planHint) : "Your " + esc(r.label) + " bar holds " + r.maxMp + ' MP. <button type="button" class="lk" data-act="reserve" data-tier="' + need.id + '">Raise to ' + esc(need.label) + "</button>") + "</span></div>" +
    '<div class="stat"><span class="eyebrow">Ward</span><span class="stat-v ward ' + ward.cls + '">' + ico(ward.ico, 16) + ward.label + '</span><span class="stat-s">' + ward.hint + "</span></div>" +
    '<div class="stat"><span class="eyebrow">Scope & Power</span><span class="stat-v">' + esc(SCOPE[p.scope] || p.scope) + '</span><span class="chips"><span class="chip' + (p.power === "breakthrough" ? " gold" : "") + '">' + esc(POWER[p.power] || p.power) + "</span></span></div>" +
    '<div class="stat"><span class="eyebrow">Equip Requirements</span><span class="stat-s">Model INT: <b>' + (p.model_int === "frontier" ? "Frontier" : "Any") + '</b></span><span class="chips">' + equipChips(p) + "</span></div>" +
    '<div class="stat"><span class="eyebrow">' + proofLabel + "</span>" + proof.join("") + "</div>" +
    "</div>";

  html += '<section class="inc" aria-label="Incantation"><div class="inc-bar"><div class="inc-l"><b>Incantation</b><span id="size"></span></div><div class="inc-r">' +
    '<label class="shield" id="fenceLabel"><input type="checkbox" id="fence"> Branch Shield <kbd>f</kbd></label>' +
    '<button type="button" class="btn" id="linkBtn" data-act="link">' + ico("link", 13) + '<span class="lbl"><span class="x">Copy </span>Link</span> <kbd>l</kbd></button>' +
    '<button type="button" class="btn primary" id="copyBtn" data-act="copy" data-id="' + esc(p.id) + '">' + ico("copy", 13) + '<span class="lbl">Copy<span class="x"> Incantation</span></span> <kbd>c</kbd></button>' +
    '</div></div><pre class="code" id="code" tabindex="0" aria-label="Incantation text"></pre></section>';

  if (combos.length) {
    html += '<div class="sec-h"><h2>Follow-Up Casts</h2><span>Combo chain</span></div><div class="combos">' + combos.map(function (c) {
      return '<a class="combo" href="#' + esc(c.id) + '" data-act="open" data-id="' + esc(c.id) + '">' + sigil(c.school, 18) +
        "<span style=\"min-width:0\"><b>" + esc(c.title) + "</b><span class=\"cs\">" + esc(CAST[c.cast_type] || c.cast_type) + " · " + esc(wardOf(c).label) + "</span></span>" + mpBadge(c) + "</a>";
    }).join("") + "</div>";
  }
  if (p.notes) {
    html += '<div class="sec-h"><h2>Notes</h2></div><div class="prose">' + p.notes.split(/\n\s*\n/).map(function (para) { return "<p>" + rich(para.trim()) + "</p>"; }).join("") + "</div>";
  }
  html += '<div class="sh-meta">' + (p.source ? "<span>Source " + (src ? '<a class="lk" href="' + esc(src) + '" target="_blank" rel="noopener noreferrer">' + esc(p.source) + "</a>" : esc(p.source)) + "</span>" : "") +
    (p.added ? "<span>Added " + esc(p.added) + "</span>" : "") +
    (p.tags || []).map(function (t) { return '<span class="tag">#' + esc(t) + "</span>"; }).join("") + "</div>";
  html += '<nav class="sh-foot" aria-label="Neighbouring spells">' + navLink(prev, "prev", "Previous") + navLink(next, "next", "Next") + "</nav>";
  specEl.innerHTML = '<article class="pad sheet">' + html + "</article>";
  renderCode();
}

/* ---------- hall of mages ---------- */
function fmtNum(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ","); }
function mageList() {
  var terms = words(mg.q);
  return M.filter(function (m) {
    if (mg.rank === "arch" && !m._arch) return false;
    if (mg.rank === "mage" && m._arch) return false;
    if (mg.school !== "all" && m.schools.indexOf(mg.school) < 0) return false;
    for (var i = 0; i < terms.length; i++) if (m._hay.indexOf(terms[i]) < 0) return false;
    return true;
  });
}
function portrait(m) {
  var s = m.primarySchool, init = (m.name || m.handle.replace(/^@/, "") || "?").charAt(0).toUpperCase();
  return '<span class="por sc-' + s + '"><span class="por-fb" aria-hidden="true">' + ico("sg-" + s, 40) + "<b>" + esc(init) + "</b></span>" +
    (m.portraitUrl && !mg.bad[m.id] ? '<img src="' + esc(m.portraitUrl) + '" alt="' + esc(m.name) + '" loading="lazy" decoding="async" data-mage="' + esc(m.id) + '">' : "") + "</span>";
}
function mageIdent(m, stats) {
  var r = RANKS[m.rank], url = /^https?:\/\//.test(m.profileUrl || "") ? m.profileUrl : "";
  var others = m.schools.filter(function (x) { return x !== m.primarySchool; });
  return '<div class="mg-id">' + (r.cls ? '<span class="crest ' + r.cls + '">' + r.label + "</span>" : "") +
    '<div class="mg-nm"><h3>' + esc(m.name) + "</h3>" + (url ? '<a class="mg-h" href="' + esc(url) + '" target="_blank" rel="noopener" title="Open ' + esc(m.handle) + ' on X">' + esc(m.handle) + "</a>" : '<span class="mg-h">' + esc(m.handle) + "</span>") + "</div>" +
    '<p class="mg-title epi">' + sigil(m.primarySchool, 15) + "<span>" + esc(m.title || r.label) + "</span></p>" +
    (stats ? '<p class="mg-stat"><span>' + m.spells.length + (m.spells.length === 1 ? " spell" : " spells") + " · " + fmtNum(m.mp) + " MP</span>" + others.map(function (x) { return sigil(x, 13); }).join("") + "</p>" : "") + "</div>";
}
function mageSpell(p, compact) {
  return '<li class="mg-sp"><a class="mg-sp-t" href="#' + esc(p.id) + '" data-act="open" data-id="' + esc(p.id) + '" title="' + esc(p.title) + '">' + (compact ? "" : sigil(p.school, 15)) + "<span>" + esc(p.title) + "</span></a>" + mpBadge(p) +
    '<button type="button" class="btn' + (compact ? "" : " sq") + '" data-act="copy" data-id="' + esc(p.id) + '" aria-label="Copy ' + esc(p.title) + '" title="Copy incantation">' + ico("copy", 13) + (compact ? '<span class="lbl">Copy</span>' : "") + "</button></li>";
}
function mageCard(m) {
  var arch = m._arch, cls = arch ? "arch" + (m.rank === "grand-archmage" ? " grand" : "") : "cmp";
  var spells = '<ul class="mg-spells">' + m.spells.map(function (p) { return mageSpell(p, !arch); }).join("") + "</ul>";
  return '<article class="mg-card ' + cls + (m.id === mg.hit ? " hit" : "") + '" id="mage-' + esc(m.id) + '"' + (m.id === mg.hit ? ' aria-current="true"' : "") + ">" +
    (arch ? '<div class="mg-top">' + portrait(m) + mageIdent(m, true) + "</div>" : portrait(m) + mageIdent(m, false)) + spells + "</article>";
}
function mageTier(title, list, compact) {
  if (!list.length) return "";
  var n = list.reduce(function (a, m) { return a + m.spells.length; }, 0);
  return '<div class="sec-h"><h2>' + title + "</h2><span>" + list.length + (list.length === 1 ? " caster · " : " casters · ") + n + (n === 1 ? " spell" : " spells") + '</span></div><div class="mg-grid' + (compact ? " cmp" : "") + '">' + list.map(mageCard).join("") + "</div>";
}
function renderMageBody() {
  var list = mageList(), el = $("mageBody");
  if (!el) return;
  each(specEl.querySelectorAll('[data-act="mrank"]'), function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-rank") === mg.rank)); });
  each(specEl.querySelectorAll('[data-act="mschool"]'), function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-school") === mg.school)); });
  el.innerHTML = list.length
    ? mageTier("Archmages", list.filter(function (m) { return m._arch; }), false) + mageTier("Mages", list.filter(function (m) { return !m._arch; }), true)
    : '<p class="none" style="padding-left:0">No mages match.' + (mg.q ? " Press Esc to clear the search." : "") + ' <button type="button" class="lk" data-act="mrank" data-rank="all" data-reset="1">Show the whole hall</button></p>';
}
function renderMages() {
  var arch = M.filter(function (m) { return m._arch; }).length;
  var forged = P.filter(function (p) { return magesOf[p.id]; }).length;
  var schools = SCHOOL_IDS.filter(function (x) { return M.some(function (m) { return m.schools.indexOf(x) >= 0; }); });
  specEl.innerHTML = '<div class="pad hall"><header class="hall-head"><div><p class="eyebrow">Provenance</p><h1>Hall of Mages &amp; Archmages</h1>' +
    '<p class="lede">' + M.length + " casters behind the " + forged + " spells in this codex. Tobi Lutke holds the Grand Archmage seat; Archmage rank is earned by spell originators.</p></div>" +
    '<label class="search">' + ico("search", 14) + '<input type="search" id="mageQ" placeholder="Search mages, schools, spells" aria-label="Search mages" autocomplete="off" autocapitalize="off" spellcheck="false" value="' + esc(mg.q) + '"><kbd>/</kbd></label></header>' +
    '<div class="mg-bar"><div class="pills" role="group" aria-label="Filter by rank">' + [["all", "All", M.length], ["arch", "Archmages", arch], ["mage", "Mages", M.length - arch]].map(function (r) {
      return '<button type="button" class="pill" data-act="mrank" data-rank="' + r[0] + '">' + r[1] + " <b>" + r[2] + "</b></button>";
    }).join("") + '</div><div class="pills mg-sch" role="group" aria-label="Filter by school">' + schools.map(function (x) {
      return '<button type="button" class="pill sq" data-act="mschool" data-school="' + x + '" aria-label="' + esc(SCHOOLS[x].label) + '" title="' + esc(SCHOOLS[x].label + ". " + SCHOOLS[x].short) + '"><span class="sg sc-' + x + '">' + ico("sg-" + x, 15) + "</span></button>";
    }).join("") + '</div></div><div id="mageBody"></div></div>';
  renderMageBody();
  if (mg.jump) {
    mg.jump = false;
    var id = mg.hit;
    setTimeout(function () {
      var el = $("mage-" + id);
      if (el && el.scrollIntoView) el.scrollIntoView({ block: el.offsetHeight > specEl.clientHeight - 32 ? "start" : "center" });
    }, 0);
  }
}

/* ---------- render ---------- */
function renderSpec() {
  if (state.tab === "mages") { renderMages(); return; }
  if (state.tab !== "spells") { ext.spec(); return; }
  if (state.view === "sheet") renderSheet(); else renderPicker();
}
function render() {
  renderChrome();
  renderMana();
  syncFilters();
  if (state.tab === "spells") renderList(); else if (state.tab !== "mages") ext.index();
  renderSpec();
  var key = state.tab + "|" + state.view + "|" + state.id + "|" + state.enc + "|" + (state.tab === "mages" ? mg.hit : ext.key ? ext.key() : "");
  if (key !== state.key) { state.key = key; specEl.scrollTop = 0; }
  var p = state.tab === "spells" && state.view === "sheet" ? byId[state.id] : null;
  document.title = (p ? p.title + " · " : state.tab === "mages" ? "Hall of Mages · " : "") + DATA.brand;
}

/* ---------- actions ---------- */
function setReserve(id) { if (!tierById[id]) return; state.reserve = id; save("grimoire-reserve", id); render(); }
function toggle(key) {
  state[key] = !state[key];
  if (key !== "buffs" && key !== "memo") save("grimoire-" + key, state[key] ? "1" : "0");
  render();
  if (key === "memo" && state.memo && (state.tab !== "spells" || narrow.matches)) showIndex();
}
function setMemo(id) {
  if (!byId[id]) return;
  var on = !memo[id];
  if (on) memo[id] = 1; else delete memo[id];
  saveSet("grimoire-memorized", memo);
  each(document.querySelectorAll('[data-act="memo"]'), function (b) {
    var p = byId[b.getAttribute("data-id")], lit = Boolean(p && memo[p.id]), l = b.querySelector(".mm-l");
    if (!p) return;
    b.setAttribute("aria-pressed", String(lit));
    b.setAttribute("aria-label", (lit ? "Memorized " : "Memorize ") + p.title);
    b.title = lit ? "In your Memory Slots. Click to forget." : "Keep this spell in your Memory Slots.";
    if (l) l.textContent = lit ? "Memorized" : "Memorize";
  });
  renderMana();
  if (state.tab === "spells") renderList();
  var n = memoCount();
  toast(on ? "Memorized · " + n + (n === 1 ? " Memory Slot filled" : " Memory Slots filled") : "Forgotten · removed from your Memory Slots");
}
function paintVotes() {
  each(document.querySelectorAll('[data-act="vote"]'), function (b) {
    var p = byId[b.getAttribute("data-id")];
    if (!p) return;
    var on = Boolean(voted[p.id]), l = b.querySelector(".vt-l"), c = b.querySelector(".vt-n");
    b.setAttribute("aria-pressed", String(on));
    b.setAttribute("aria-label", (on ? "Endorsed " : "Endorse ") + p.title + ". " + voteWord(p.id));
    b.title = on ? "You endorsed this spell. Click to withdraw." : "Endorse this spell if it worked for you.";
    if (l) l.textContent = on ? "Endorsed" : "Endorse";
    if (c) c.textContent = voteN(p.id);
  });
  if (state.tab === "spells") renderList();
}
function mergeVotes(obj, keep) {
  if (!obj || typeof obj !== "object") return;
  var next = {};
  Object.keys(obj).forEach(function (id) { var n = Number(obj[id]); if (byId[id] && isFinite(n) && n > 0) next[id] = Math.floor(n); });
  if (keep && votes[keep] != null) next[keep] = votes[keep];
  votes = next;
}
function fetchVotes() {
  if (!NET) return;
  try {
    fetch("/api/votes", { headers: { accept: "application/json" } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { if (d && d.votes && typeof d.votes === "object") { mergeVotes(d.votes, ""); paintVotes(); } })
      ["catch"](function () {});
  } catch (e) {}
}
function setVote(id) {
  if (!VOTING || !byId[id]) return;
  var on = !voted[id], delta = on ? 1 : -1;
  if (on) voted[id] = 1; else delete voted[id];
  votes[id] = Math.max(0, voteN(id) + delta);
  saveSet("grimoire-voted", voted);
  paintVotes();
  if (!NET) return;
  var seq = voteSeq[id] = (voteSeq[id] || 0) + 1;
  try {
    fetch("/api/vote/" + encodeURIComponent(id), { method: "POST", headers: { "content-type": "application/json", accept: "application/json" }, body: JSON.stringify({ delta: delta }) })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (!d || voteSeq[id] !== seq) return;
        mergeVotes(d.votes, id);
        if (typeof d.count === "number" && isFinite(d.count)) votes[id] = Math.max(0, Math.floor(d.count));
        if (typeof d.voted === "boolean") { if (d.voted) voted[id] = 1; else delete voted[id]; saveSet("grimoire-voted", voted); }
        paintVotes();
      })
      ["catch"](function () {});
  } catch (e) {}
}
function setSort(s) { if (!SORTS[s]) return; state.sort = s; save("grimoire-sort", s); render(); }
function setFence(on) {
  state.fence = Boolean(on);
  save("grimoire-fence", state.fence ? "1" : "0");
  if (state.tab === "spells" && state.view === "sheet") renderCode();
  else toast(state.fence ? "Branch Shield on. Copies include it." : "Branch Shield off.");
}
function setTheme(t) { root.setAttribute("data-theme", t); save("grimoire-theme", t); }
function toggleTheme() { setTheme(root.getAttribute("data-theme") === "light" ? "dark" : "light"); }
function setEnc(id, fromPicker) {
  if (id && encById[id] && !(fromPicker && state.view === "picker" && state.tab === "spells" && state.enc === id)) {
    go("encounter/" + id);
    var dealt = fromPicker && narrow.matches ? specEl.querySelector(".pk-enc") : null;
    if (dealt && dealt.scrollIntoView) dealt.scrollIntoView({ block: "start" });
  }
  else if (state.tab === "spells" && state.view === "sheet") { state.enc = ""; render(); }
  else go("encounter");
}
function move(d) {
  if (state.tab === "mages") {
    var ids = mageList().map(function (m) { return m.id; });
    if (!ids.length) return;
    var at = ids.indexOf(mg.hit), to = at < 0 ? (d > 0 ? 0 : ids.length - 1) : Math.max(0, Math.min(ids.length - 1, at + d));
    if (ids[to] !== mg.hit) go("mages/" + ids[to], true);
    return;
  }
  if (state.tab !== "spells") { if (ext.move) ext.move(d); return; }
  var rows = state.rows;
  if (!rows.length) return;
  var i = state.view === "sheet" ? rows.indexOf(state.id) : -1;
  var n = i < 0 ? (d > 0 ? 0 : rows.length - 1) : Math.max(0, Math.min(rows.length - 1, i + d));
  if (rows[n] === state.id && state.view === "sheet") return;
  state.follow = true;
  go(rows[n], state.view === "sheet");
}
function clearSearch() { state.q = ""; qEl.value = ""; renderList(); }

document.addEventListener("click", function (e) {
  var el = e.target && e.target.closest ? e.target.closest("[data-act]") : null;
  if (!el) return;
  if (el.tagName === "A" && (e.metaKey || e.ctrlKey || e.shiftKey || e.button)) return;
  e.preventDefault();
  var act = el.getAttribute("data-act");
  if (act === "nav") {
    var n = el.getAttribute("data-nav");
    if (n === "picker") go(encHash());
    else if (n === "index") showIndex();
    else go(n);
  }
  else if (act === "reserve") setReserve(el.getAttribute("data-tier"));
  else if (act === "toggle") toggle(el.getAttribute("data-key"));
  else if (act === "school") { state.school = el.getAttribute("data-school"); syncFilters(); renderList(); }
  else if (act === "sort") setSort(el.getAttribute("data-sort"));
  else if (act === "ward") { state.ward = el.getAttribute("data-ward"); render(); }
  else if (act === "enc") setEnc(el.getAttribute("data-enc"), el.classList.contains("enc"));
  else if (act === "open") go(el.getAttribute("data-id"));
  else if (act === "copy") copySpell(el.getAttribute("data-id") || state.id, el);
  else if (act === "link") copyLink(el);
  else if (act === "theme") toggleTheme();
  else if (act === "buffs") { state.buffs = true; state.school = "all"; render(); showIndex(); }
  else if (act === "memo") setMemo(el.getAttribute("data-id") || state.id);
  else if (act === "vote") setVote(el.getAttribute("data-id") || state.id);
  else if (act === "mage") go("mages/" + el.getAttribute("data-id"));
  else if (act === "mrank") {
    mg.rank = el.getAttribute("data-rank");
    if (el.getAttribute("data-reset")) { mg.school = "all"; mg.q = ""; if ($("mageQ")) $("mageQ").value = ""; }
    renderMageBody();
  }
  else if (act === "mschool") { var ms = el.getAttribute("data-school"); mg.school = mg.school === ms ? "all" : ms; renderMageBody(); }
  else if (ext.act) ext.act(act, el);
});
specEl.addEventListener("change", function (e) {
  if (e.target.id === "fence") setFence(e.target.checked);
  else if (ext.change) ext.change(e.target);
});
specEl.addEventListener("input", function (e) { if (e.target.id === "mageQ") { mg.q = e.target.value; renderMageBody(); } });
/* Portrait missing or offline: drop the image and let the sigil plate underneath stand in. Error events do not bubble, so capture. */
specEl.addEventListener("error", function (e) {
  var t = e.target, id = t && t.tagName === "IMG" ? t.getAttribute("data-mage") : "";
  if (!id) return;
  mg.bad[id] = 1;
  if (t.parentNode) t.parentNode.removeChild(t);
}, true);
qEl.addEventListener("input", function () { state.q = qEl.value; renderList(); });
window.addEventListener("hashchange", route);
function onNarrow() { renderChrome(); }
if (narrow.addEventListener) narrow.addEventListener("change", onNarrow); else if (narrow.addListener) narrow.addListener(onNarrow);

document.addEventListener("keydown", function (e) {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  var t = e.target, tag = t && t.tagName;
  var isSearch = tag === "INPUT" && t.type === "search";
  var typing = isSearch || tag === "TEXTAREA" || tag === "SELECT" || (tag === "INPUT" && t.type !== "checkbox") || (t && t.isContentEditable);
  if (e.key === "Escape") {
    if (isSearch) {
      if (t.value) { t.value = ""; t.dispatchEvent(new Event("input", { bubbles: true })); } else t.blur();
    }
    else if (state.tab === "mages") go(encHash());
    else if (state.q) clearSearch();
    else if (state.tab !== "spells") { if (ext.escape) ext.escape(); }
    else if (narrow.matches && state.pane === "detail" && state.view === "sheet") showIndex();
    else if (state.view === "sheet") go(encHash());
    else if (state.enc) go("encounter");
    return;
  }
  if (typing) {
    if (isSearch && t === qEl) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); move(e.key === "ArrowDown" ? 1 : -1); }
      else if (e.key === "Enter" && state.rows.length) { qEl.blur(); go(state.view === "sheet" && state.rows.indexOf(state.id) >= 0 ? state.id : state.rows[0]); }
    }
    return;
  }
  var k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (k === "/") {
    e.preventDefault();
    var target = state.tab === "mages" ? $("mageQ") : ext.searchEl ? ext.searchEl() : null;
    if (!target) { if (narrow.matches && state.pane !== "index") showIndex(); target = qEl; }
    target.focus(); target.select();
  }
  else if (k === "j" || k === "ArrowDown") { e.preventDefault(); move(1); }
  else if (k === "k" || k === "ArrowUp") { e.preventDefault(); move(-1); }
  else if (k === "c") {
    e.preventDefault();
    if (state.tab === "mages") {
      var hm = mageBy[mg.hit];
      if (hm) copySpell(hm.spells[0].id, specEl.querySelector('#mage-' + hm.id + ' [data-act="copy"]'));
      else toast("Press j or k to pick a mage, then c copies their first spell.");
    }
    else if (state.tab !== "spells") { if (ext.copy) ext.copy(); }
    else if (state.view === "sheet") copySpell(state.id, $("copyBtn"));
    else {
      var g = encById[state.enc], first = g ? loadoutFor(g).pick[0] : null;
      if (first) copySpell(first.p.id, specEl.querySelector('.lo [data-act="copy"]'));
      else toast("Pick an encounter first, then press c to copy cast 01.");
    }
  }
  else if (k === "l") { e.preventDefault(); copyLink($("linkBtn")); }
  else if (k === "f") { e.preventDefault(); setFence(!state.fence); }
  else if (k === "t") { e.preventDefault(); toggleTheme(); }
  else if (k === "g") { e.preventDefault(); go(encHash()); }
  else if (k === "m" && M.length) { e.preventDefault(); go("mages"); }
  else if (k === "n") { e.preventDefault(); if (state.tab !== "spells") go(encHash()); setSort(state.sort === "new" ? "encounter" : "new"); }
  else if (state.tab === "spells" && state.view === "picker" && /^[1-9]$/.test(k) && E[k - 1]) { e.preventDefault(); setEnc(E[k - 1].id, true); }
});
`;

const PRIVATE_JS = String.raw`
/* ---------- private: seal, forge, bound skills ---------- */
var R = DATA.repos || [], K = DATA.skills || [];
var repoBy = {}, skillBy = {};
R.forEach(function (r) { repoBy[r.slug] = r; r._hay = [r.slug, r.description, (r.stack || []).join(" "), r.lastCommitSubject].join(" ").toLowerCase(); });
K.forEach(function (s) { skillBy[s.id] = s; s._hay = [s.name, s.id, s.description, s.useWhen, s.notFor, s.school, (SCHOOLS[sc(s.school)] || {}).label].join(" ").toLowerCase(); });
var sealed = P.filter(function (p) { return p.public === false; }).length;
var REPO_FILTERS = [
  { id: "old", label: "Old >14d", test: function (r) { return r.idleDays > 14; } },
  { id: "active", label: "Active", test: function (r) { return r.idleDays <= 14; } },
  { id: "ui", label: "Web UI", test: function (r) { return r.hasUI; } },
  { id: "notests", label: "No Tests", test: function (r) { return !r.hasTests; } },
  { id: "all", label: "All", test: function () { return true; } }
];
var fs = { filter: "old", q: "", slug: "", spell: "", wrap: true, rows: [] };
var ks = { q: "", hit: "" };
if (!R.some(REPO_FILTERS[0].test)) fs.filter = "all";

var SEAL = '<span class="seal" title="Private Sanctum only. Never emitted into the public build.">SANCTUM</span>';
ext.seal = function (p) { return p.public === false ? SEAL : ""; };
ext.dot = function (p) { return '<i class="sdot' + (p.public === false ? "" : " off") + '"' + (p.public === false ? ' title="Sanctum sealed"' : "") + "></i>"; };
ext.rowCls = function (p) { return p.public === false ? " sealed" : ""; };
ext.school = function (p, id) { return id === "sanctum" && p.public === false; };
ext.pills = function () { return sealed ? '<button type="button" class="pill p-seal" data-act="school" data-school="sanctum" title="Spells sealed to this private edition"><i class="sdot"></i>Sanctum <b>' + sealed + "</b></button>" : ""; };

function skillTerms(terms) { return K.filter(function (s) { for (var i = 0; i < terms.length; i++) if (s._hay.indexOf(terms[i]) < 0) return false; return true; }); }
ext.listExtra = function (terms) {
  var hits = skillTerms(terms);
  if (!hits.length) return "";
  return '<div class="grp"><span class="eyebrow">Bound Skills · ' + hits.length + "</span></div>" + hits.slice(0, 12).map(function (s) {
    return '<a class="row" href="#skills/' + esc(s.id) + '" data-act="skill" data-id="' + esc(s.id) + '">' + sigil(s.school, 18) +
      '<span class="row-main"><span class="row-t" style="font-family:var(--mono);font-size:12.5px">' + esc(s.name) + '</span><span class="row-s">' + esc(s.useWhen || s.description) + "</span></span>" +
      '<span class="row-meta"><span class="eyebrow">Skill</span></span></a>';
  }).join("");
};
ext.encounterExtra = function (g) {
  var stop = { "this": 1, that: 1, with: 1, from: 1, into: 1, your: 1, what: 1, when: 1, have: 1, need: 1 };
  var keys = words([g.label, g.epithet, g.think].concat(g.steps.map(function (s) { return s.cue; })).join(" ").replace(/[^a-zA-Z0-9 ]/g, " ")).filter(function (w) { return w.length > 3 && !stop[w]; });
  var scored = K.map(function (s) {
    var n = 0;
    keys.forEach(function (w) { if (s._hay.indexOf(w) >= 0) n++; });
    return { s: s, n: n + (s.school === g.school ? 2 : 0), same: s.school === g.school };
  }).filter(function (x) { return x.same || x.n >= 3; }).sort(function (a, b) { return b.n - a.n; }).slice(0, 6);
  if (!scored.length) return "";
  return '<div class="sec-h"><h2>Matched Bound Skills</h2><span>Installed locally · ' + scored.length + '</span></div><div class="pk-skills">' + scored.map(function (x) {
    var s = x.s;
    return '<a class="pk-skill" href="#skills/' + esc(s.id) + '" data-act="skill" data-id="' + esc(s.id) + '"><b>' + esc(s.name) + "</b><small>" + esc(s.useWhen || s.description) + "</small></a>";
  }).join("") + "</div>";
};

ext.route = function (head, arg) {
  if (head === "forge") {
    state.tab = "forge";
    if (repoBy[arg]) fs.slug = arg; else state.pane = "index";
    return true;
  }
  if (head === "skills") { state.tab = "skills"; ks.hit = skillBy[arg] ? arg : ""; return true; }
  return false;
};
ext.key = function () { return state.tab === "forge" ? fs.slug : ""; };
ext.full = function () { return state.tab === "skills"; };
ext.chrome = function () { $("idxRepos").hidden = state.tab !== "forge"; };
ext.searchEl = function () {
  if (state.tab === "forge") { if (narrow.matches && state.pane !== "index") { state.pane = "index"; renderChrome(); } return $("repoQ"); }
  if (state.tab === "skills") return $("skillQ");
  return null;
};
ext.escape = function () { if (state.tab === "forge" && narrow.matches && state.pane === "detail") go("forge"); else go(encHash()); };
ext.move = function (d) {
  if (state.tab !== "forge" || !fs.rows.length) return;
  var i = fs.rows.indexOf(fs.slug), n = i < 0 ? 0 : Math.max(0, Math.min(fs.rows.length - 1, i + d));
  fs.spell = "";
  go("forge/" + fs.rows[n], true);
};

/* forge */
function repoList() {
  var f = REPO_FILTERS.filter(function (x) { return x.id === fs.filter; })[0] || REPO_FILTERS[4], terms = words(fs.q);
  return R.filter(function (r) {
    if (!f.test(r)) return false;
    for (var i = 0; i < terms.length; i++) if (r._hay.indexOf(terms[i]) < 0) return false;
    return true;
  }).sort(function (a, b) { return fs.filter === "active" ? a.idleDays - b.idleDays : b.idleDays - a.idleDays; });
}
ext.index = function () {
  $("repoPills").innerHTML = REPO_FILTERS.map(function (f) {
    return '<button type="button" class="pill" data-act="repofilter" data-filter="' + f.id + '" aria-pressed="' + (f.id === fs.filter) + '">' + f.label + " <b>" + R.filter(f.test).length + "</b></button>";
  }).join("");
  var list = repoList();
  fs.rows = list.map(function (r) { return r.slug; });
  if (!repoBy[fs.slug] || (!narrow.matches && fs.rows.length && fs.rows.indexOf(fs.slug) < 0 && state.pane !== "detail")) fs.slug = fs.rows[0] || fs.slug;
  if (!repoBy[fs.slug] && R.length) fs.slug = R[0].slug;
  $("repoList").innerHTML = list.length ? '<div class="grp"><span class="eyebrow">Local repos · ' + (fs.filter === "active" ? "freshest first" : "longest idle first") + "</span></div>" + list.map(function (r) {
    var cur = r.slug === fs.slug;
    return '<a class="row' + (cur ? " cur" : "") + '" href="#forge/' + esc(r.slug) + '" data-act="repo" data-slug="' + esc(r.slug) + '">' +
      '<i class="repo-st' + (r.idleDays > 14 ? " old" : "") + '"></i>' +
      '<span class="row-main"><span class="row-t" style="font-family:var(--mono);font-size:13px">' + esc(r.slug) + '</span><span class="row-s">' + esc((r.stack || []).join(" · ") || r.description) + "</span></span>" +
      '<span class="row-meta"><span class="mp' + (r.idleDays > 14 ? " far" : "") + '" style="opacity:1">' + r.idleDays + "<small>d</small></span></span></a>";
  }).join("") : '<p class="none">No repos match this filter.</p>';
  $("repoCount").textContent = list.length + " of " + R.length + " repos";
};
function equipFor(p, r) {
  return equipList(p).map(function (q) { return { req: q, label: (EQUIP[q] || {}).label || q, hint: (EQUIP[q] || {}).hint || "", status: (r.equip || {})[q] || "warn" }; });
}
var EQ_ICO = { met: "check", warn: "bang", missing: "cross" };
var EQ_WORD = { met: "Met", warn: "Check by hand", missing: "Missing" };
function equipHtml(p, r) {
  var checks = equipFor(p, r);
  if (!checks.length) return '<span class="eq met">' + ico("check", 12) + "No catalysts needed</span>";
  return checks.map(function (c) { return '<span class="eq ' + c.status + '" title="' + esc(EQ_WORD[c.status] + ". " + c.hint) + '">' + ico(EQ_ICO[c.status], 12) + esc(c.label) + "</span>"; }).join("");
}
function ready(p, r) { return equipFor(p, r).every(function (c) { return c.status !== "missing"; }); }
function scoped(p, r) {
  if (!fs.wrap) return p.prompt;
  var lines = [
    "Target repository: " + r.path + " (" + r.slug + ")",
    "Context: " + r.description + " | Stack: " + (r.stack || []).join(", ") + " | Last commit: " + r.lastCommitDate,
    "Branch Shield:",
    "- Create and work on a new git branch: " + branchName(p.id),
    "- Do not push, merge to main/master, or deploy without my approval.",
    "- Verify your changes with real commands or browser checks and report exact output."
  ];
  if (!r.hasTests) lines.push("- Note: No automated test suite was detected. Add or run a fast verification check before finishing.");
  return lines.concat(["", "---", "", p.prompt]).join("\n");
}
function sigChip(label, on) { return '<span class="eq ' + (on ? "met" : "missing") + '">' + ico(on ? "check" : "cross", 12) + label + "</span>"; }
function renderForge() {
  var r = repoBy[fs.slug];
  if (!r) { specEl.innerHTML = '<div class="pad"><p class="eyebrow">Repo Forge</p><p class="none" style="padding-left:0">No local repos were scanned for this build.</p></div>'; return; }
  var ideas = (r.ripIdeas || []).filter(function (x) { return byId[x.promptId]; }).slice(0, 3);
  if (!byId[fs.spell]) fs.spell = ideas.length ? ideas[0].promptId : (P[0] ? P[0].id : "");
  var p = byId[fs.spell];
  var html = '<div class="sh-top"><a class="btn only-narrow" href="#forge" data-act="nav" data-nav="forge">' + ico("left", 13) + "Repos</a>" +
    '<span class="sh-crumb only-wide">Repo Forge · equip checks against live repo signals</span></div>';
  html += '<header class="fg-head"><p class="eyebrow">Repo Forge</p><h1>' + esc(r.slug) + "</h1>" +
    (r.description ? '<p class="fg-desc">' + esc(r.description) + "</p>" : "") +
    '<p class="fg-path">' + esc(r.path) + "<br>Last commit " + esc(r.lastCommitDate) + (r.lastCommitSubject ? " · " + esc(r.lastCommitSubject) : "") + "</p>" +
    '<div class="fg-sig"><span class="eq ' + (r.idleDays > 14 ? "warn" : "met") + '">' + ico(r.idleDays > 14 ? "bang" : "check", 12) + "Idle " + r.idleDays + "d</span>" +
    sigChip("Web UI", r.hasUI) + sigChip("Tests", r.hasTests) + sigChip("Agent harness", r.hasAgent) + sigChip("Agent docs", r.hasDocs) +
    (r.stack || []).map(function (s) { return '<span class="eq plain">' + esc(s) + "</span>"; }).join("") + "</div></header>";

  html += '<div class="sec-h"><h2>Recommended casts</h2><span>Top ' + ideas.length + " for this repo</span></div>";
  html += ideas.length ? '<div class="recs">' + ideas.map(function (idea) {
    var sp = byId[idea.promptId], ok = ready(sp, r);
    return '<button type="button" class="rec" data-act="pickspell" data-id="' + esc(sp.id) + '" aria-pressed="' + (sp.id === fs.spell) + '">' +
      '<span class="rec-top"><span class="eyebrow">' + esc(idea.angle) + "</span>" + mpBadge(sp) + "</span>" +
      '<span class="rec-t">' + sigil(sp.school, 17) + "<span>" + esc(sp.title) + "</span></span>" +
      '<span class="rec-why">' + esc(idea.why) + "</span>" +
      '<span class="chips">' + '<span class="eq ' + (ok ? "met" : "missing") + '">' + ico(ok ? "check" : "cross", 12) + (ok ? "Ready to cast" : "Catalyst missing") + "</span>" + equipHtml(sp, r) + "</span></button>";
  }).join("") + "</div>" : '<p class="pk-note">No recommendations were scored for this repo. Pick any spell below.</p>';

  html += '<div class="fg-pick"><label class="eyebrow" for="fgSpell">Or cast any spell</label><select class="select" id="fgSpell">' + SCHOOL_IDS.map(function (s) {
    var items = P.filter(function (x) { return sc(x.school) === s; });
    return items.length ? '<optgroup label="' + esc(SCHOOLS[s].label + " · " + SCHOOLS[s].short) + '">' + items.map(function (x) {
      return '<option value="' + esc(x.id) + '"' + (x.id === fs.spell ? " selected" : "") + ">" + esc(x.title) + " (" + x.mp_cost + " MP)" + (x.public === false ? " · Sanctum" : "") + "</option>";
    }).join("") + "</optgroup>" : "";
  }).join("") + "</select></div>";

  if (p) {
    var text = scoped(p, r), ok2 = ready(p, r);
    html += '<section class="fg-cast"><div class="fg-bar"><span class="t">' + sigil(p.school, 17) + '<a href="#' + esc(p.id) + '" data-act="open" data-id="' + esc(p.id) + '">' + esc(p.title) + "</a>" + ext.seal(p) + "</span>" +
      '<label class="shield"><input type="checkbox" id="fgWrap"' + (fs.wrap ? " checked" : "") + "> Repo scope + Branch Shield</label></div>" +
      '<div class="fg-eq"><span class="eyebrow" style="margin-right:4px">Equip check</span><span class="eq ' + (ok2 ? "met" : "missing") + '">' + ico(ok2 ? "check" : "cross", 12) + (ok2 ? "Ready" : "Blocked") + "</span>" + equipHtml(p, r) + mpBadge(p) + wardChip(p) + "</div>" +
      '<pre class="fg-pre" id="fgPre" tabindex="0">' + esc(text) + "</pre>" +
      '<div class="fg-act"><button type="button" class="btn primary" id="fgCopy" data-act="copyscoped">' + ico("copy", 13) + '<span class="lbl">Copy Scoped Cast</span> <kbd>c</kbd></button>' +
      '<button type="button" class="btn" data-act="copycli">' + ico("copy", 13) + '<span class="lbl">Copy pl copy CLI</span></button>' +
      '<span class="chip quiet" style="align-self:center">' + (fs.wrap ? "git checkout -b " + esc(branchName(p.id)) : "Raw incantation, no wrapper") + "</span></div></section>";
  }
  specEl.innerHTML = '<div class="pad forge">' + html + "</div>";
}

/* bound skills */
function skillRows() {
  var terms = words(ks.q), list = skillTerms(terms), html = "";
  SCHOOL_IDS.forEach(function (s) {
    var items = list.filter(function (x) { return sc(x.school) === s; }).sort(function (a, b) { return a.name.localeCompare(b.name); });
    if (!items.length) return;
    html += '<section class="sk-sec"><div class="sk-sec-h">' + sigil(s, 18) + "<h2>" + esc(SCHOOLS[s].label) + "</h2><span>" + esc(SCHOOLS[s].short) + " · " + items.length + "</span></div>" +
      '<div class="sk-cols"><span class="eyebrow">Skill</span><span class="eyebrow">Use when</span><span class="eyebrow">Not for</span></div>' +
      items.map(function (x) {
        return '<div class="sk' + (x.id === ks.hit ? " hit" : "") + '" id="sk-' + esc(x.id) + '" title="' + esc(x.path) + '"><div><b class="n">' + esc(x.name) + "</b>" + (x.description && x.description !== x.useWhen ? '<span class="d">' + esc(x.description) + "</span>" : "") + "</div>" +
          '<div><span class="k eyebrow">Use when</span>' + esc(x.useWhen || "—") + "</div>" +
          '<div class="nf"><span class="k eyebrow">Not for</span>' + esc(x.notFor || "—") + "</div></div>";
      }).join("") + "</section>";
  });
  return html || '<p class="none" style="padding-left:0">No bound skills match.</p>';
}
function renderSkills() {
  specEl.innerHTML = '<div class="pad skills" style="max-width:1180px"><div class="sk-head"><div><p class="eyebrow">Bound Skills</p><h1>Skills installed on this machine</h1>' +
    '<p class="pk-note" style="margin-top:4px">' + K.length + " skills, grouped by school. The trigger cue says when to reach for one. The boundary says when not to.</p></div>" +
    '<label class="search">' + ico("search", 14) + '<input type="search" id="skillQ" placeholder="Search skills, triggers, boundaries" aria-label="Search bound skills" autocomplete="off" spellcheck="false" value="' + esc(ks.q) + '"><kbd>/</kbd></label></div>' +
    '<div id="skillRows">' + skillRows() + "</div></div>";
  if (ks.hit) { var el = $("sk-" + ks.hit); if (el && el.scrollIntoView) setTimeout(function () { el.scrollIntoView({ block: "center" }); }, 0); }
}
ext.spec = function () { if (state.tab === "forge") renderForge(); else renderSkills(); };
ext.copy = function () {
  if (state.tab !== "forge") return;
  var p = byId[fs.spell], r = repoBy[fs.slug];
  if (!p || !r) return;
  copyText(scoped(p, r), function (ok) { if (ok) { flash($("fgCopy")); toast("Copied " + p.id + " scoped to " + r.slug); } else toast("Copy blocked. Select the preview text instead."); });
};
ext.act = function (act, el) {
  if (act === "repo") { fs.spell = ""; go("forge/" + el.getAttribute("data-slug")); }
  else if (act === "repofilter") { fs.filter = el.getAttribute("data-filter"); var keep = state.pane; ext.index(); if (!narrow.matches) renderForge(); state.pane = keep; }
  else if (act === "pickspell") { fs.spell = el.getAttribute("data-id"); renderForge(); }
  else if (act === "copyscoped") ext.copy();
  else if (act === "copycli") { var id = fs.spell; copyText("pl copy " + id, function (ok) { if (ok) { flash(el); toast("Copied: pl copy " + id); } else toast("Copy blocked"); }); }
  else if (act === "skill") go("skills/" + el.getAttribute("data-id"));
};
ext.change = function (t) {
  if (t.id === "fgSpell") { fs.spell = t.value; renderForge(); }
  else if (t.id === "fgWrap") { fs.wrap = t.checked; renderForge(); }
};
$("repoQ").addEventListener("input", function (e) { fs.q = e.target.value; ext.index(); });
specEl.addEventListener("input", function (e) { if (e.target.id === "skillQ") { ks.q = e.target.value; ks.hit = ""; $("skillRows").innerHTML = skillRows(); } });
`;

const BOOT_JS = String.raw`
/* ---------- boot ---------- */
buildFilters();
if (!P.length) { listEl.innerHTML = '<p class="none">No spells inscribed yet.</p>'; specEl.innerHTML = '<div class="pad"><p class="none">No spells inscribed yet.</p></div>'; }
else { route(); fetchVotes(); }
`;

/* ------------------------------------------------------------------ */
/* Document                                                             */
/* ------------------------------------------------------------------ */

const ALL_REQUIREMENTS = Object.keys(EQUIP_REQ_LABELS) as EquipRequirement[];

/** Per-repo requirement statuses, taken from the schema's own equip check so the client never re-derives the rules. */
function equipStatusMap(repo: RepoProfile): Record<string, "met" | "warn" | "missing"> {
  const out: Record<string, "met" | "warn" | "missing"> = {};
  for (const check of evaluateEquipCheck(ALL_REQUIREMENTS, repo).checks) out[check.req] = check.status;
  return out;
}

function favicon(isPrivate: boolean): string {
  const stroke = isPrivate ? "%23c0453f" : "%23d4a64a";
  return (
    "data:image/svg+xml," +
    `%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20'%3E%3Crect width='20' height='20' rx='4' fill='%230c0d10'/%3E` +
    `%3Cpath d='M10 3.4 16.6 10 10 16.6 3.4 10Z' fill='none' stroke='${stroke}' stroke-width='1.6'/%3E` +
    `%3Ccircle cx='10' cy='10' r='1.8' fill='%23d4a64a'/%3E%3C/svg%3E`
  );
}

export function renderGrimoireHtml(input: GrimoireRenderInput): string {
  const isPrivate = input.mode === "private";

  // Defence in depth: the public edition drops sealed spells and private encounters even if a caller passes them.
  const spells: GrimoireSpellItem[] = isPrivate ? input.spells : input.spells.filter((s) => s.public !== false);
  const ids = new Set(spells.map((s) => s.id));
  const encounters: GrimoireEncounter[] = input.encounters
    .filter((g) => isPrivate || !g.privateOnly)
    .map((g) => ({ ...g, steps: g.steps.filter((s) => ids.has(s.id)) }))
    .filter((g) => g.steps.length > 0);
  const highlight = input.highlight && ids.has(input.highlight.promptId) ? input.highlight : null;
  const mages = (input.mages ?? [])
    .map((m) => ({ ...m, spellIds: m.spellIds.filter((id) => ids.has(id)) }))
    .filter((m) => m.spellIds.length > 0);
  const favorites = (input.favoriteIds ?? []).filter((id) => ids.has(id));
  const voting = input.votingEnabled === true;

  const brand = isPrivate ? "Private Sanctum" : "Grimoire";
  const data: Record<string, unknown> = {
    mode: input.mode,
    brand,
    generatedDate: input.generatedDate,
    spells,
    encounters,
    highlight,
    mages,
    favorites,
    voting,
    schools: SCHOOL_META,
    tiers: MANA_RESERVE_TIERS,
    equip: EQUIP_REQ_LABELS,
  };
  if (isPrivate) {
    data.repos = (input.repos ?? []).map((r) => ({ ...r, equip: equipStatusMap(r) }));
    data.skills = input.skills ?? [];
  }

  const sealedCount = spells.filter((s) => s.public === false).length;
  const description = isPrivate
    ? `Private Sanctum edition of Grimoire. ${spells.length} spells, ${sealedCount} sealed. Local only.`
    : `${spells.length} field-tested prompts for coding agents, indexed by problem, mana cost, and ward. Pick an encounter and copy the right spell in seconds.`;

  const reserveButtons = MANA_RESERVE_TIERS.map(
    (t) =>
      `<button type="button" data-act="reserve" data-tier="${h(t.id)}" aria-pressed="${t.id === "mage"}" title="${h(`${t.planHint}. ${t.desc}`)}">${h(t.label)}<small>${t.maxMp}<span class="w"> MP</span></small></button>`
  ).join("");
  const ticks = [28, 60]
    .slice(0, Math.max(0, MANA_RESERVE_TIERS.length - 1))
    .map((pos) => `<i class="gauge-tick" style="left:${pos}%"></i>`)
    .join("");

  const sorts: Array<[string, string, string]> = [
    ["encounter", "Encounter", "Group by encounter, in cast order"],
    ...(voting ? ([["votes", "Most Cast", "Most endorsed first, live community count"]] as Array<[string, string, string]>) : []),
    ["new", "Newest", "Newest first (n)"],
    ["mp-asc", "MP ↑", "Cheapest first"],
    ["mp-desc", "MP ↓", "Heaviest first"],
  ];

  const privateTabs = isPrivate
    ? `<button type="button" class="tab" data-act="nav" data-nav="forge" aria-pressed="false" title="Match spells to local repos">${icon("anvil", 15)}<span>Repo Forge</span></button>` +
      `<button type="button" class="tab" data-act="nav" data-nav="skills" aria-pressed="false" title="Installed local skills">${icon("rune", 15)}<span>Bound Skills</span></button>`
    : "";

  const privateIndex = isPrivate
    ? `<div class="idx" id="idxRepos" hidden>
        <div class="idx-head">
          <label class="search">${icon("search", 14)}<input type="search" id="repoQ" placeholder="Filter repos by name or stack" aria-label="Filter repos" autocomplete="off" autocapitalize="off" spellcheck="false"><kbd>/</kbd></label>
          <div class="pills" id="repoPills" role="group" aria-label="Repo filters"></div>
        </div>
        <nav class="list" id="repoList" aria-label="Local repos"></nav>
        <div class="idx-foot"><span id="repoCount"></span><span class="only-wide">~/Code</span></div>
      </div>`
    : "";

  const noscript = `<noscript><p><b>${h(brand)}</b> needs JavaScript for search, the Mana Bar, and copy buttons. The spells are listed here.</p><ul>${spells
    .map((s) => `<li><b>${h(s.title)}</b> (${s.mp_cost} MP). ${h(s.purpose)}</li>`)
    .join("")}</ul></noscript>`;

  return `<!doctype html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${h(brand)}</title>
<meta name="description" content="${h(description)}">
<meta name="color-scheme" content="dark light">
${isPrivate ? '<meta name="robots" content="noindex,nofollow">' : `<link rel="canonical" href="https://${PUBLIC_HOST}/">`}
<link rel="icon" href="${favicon(isPrivate)}">
<script>try{var t=localStorage.getItem("grimoire-theme");if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t)}catch(e){}</script>
<style>${CORE_CSS}${isPrivate ? PRIVATE_CSS : ""}</style>
</head>
<body data-mode="${input.mode}" data-tab="spells" data-view="picker" data-pane="detail">
${sprite(isPrivate)}
<header class="top">
  <div class="mast">
    <a class="brand" href="#encounter" data-act="nav" data-nav="picker" aria-label="${h(brand)} home">
      ${icon("tome", 20, "brand-mark")}
      <span class="brand-name">${h(brand)}</span>
      ${isPrivate ? '<span class="seal" title="Private Sanctum edition. Local only, never deployed.">SANCTUM</span>' : ""}
      <span class="brand-sub">${isPrivate ? "local only · never deployed" : PUBLIC_HOST}</span>
    </a>
    <nav class="tabs" aria-label="Views">
      <button type="button" class="tab" id="guideBtn" data-act="nav" data-nav="picker" aria-pressed="true" title="Not sure what to cast? Pick by encounter (g)">${icon("compass", 15)}<span>Encounters</span> <kbd>g</kbd></button>
      <button type="button" class="tab only-narrow" data-act="nav" data-nav="index" aria-pressed="false">${icon("list", 15)}<span>Spells</span></button>
      ${mages.length ? `<button type="button" class="tab" data-act="nav" data-nav="mages" aria-pressed="false" title="Hall of Mages &amp; Archmages: who forged each spell (m)">${icon("hat", 15)}<span>Mages</span> <kbd>m</kbd></button>` : ""}
      ${privateTabs}
    </nav>
    <button type="button" class="icon-btn" id="theme" data-act="theme" aria-label="Toggle dark or light codex" title="Toggle theme (t)">${icon("theme", 15)}</button>
  </div>
  <div class="mana" id="mana">
    <span class="mana-l">${icon("flask", 15)}<span class="eyebrow">Mana Reserve</span></span>
    <div class="seg" role="group" aria-label="Mana Reserve">${reserveButtons}</div>
    <div class="gauge" id="gauge" data-overflow="0">
      <div class="gauge-track"><div class="gauge-fill" id="gaugeFill"></div>${ticks}<i class="gauge-cost" id="gaugeCost" hidden></i></div>
      <span class="gauge-read" id="gaugeRead"></span>
    </div>
    <div class="toggles" role="group" aria-label="Mana filters">
      <button type="button" class="tog t-over" data-act="toggle" data-key="overflow" aria-pressed="false" title="Spare Quota / Before Reset: light up rituals of 250 MP and above"><span><span class="w">Mana </span>Overflow</span></button>
      <button type="button" class="tog" data-act="toggle" data-key="castable" aria-pressed="false" title="Hide spells that cost more than your Mana Reserve"><span>Castable<span class="w"> Only</span></span></button>
      <button type="button" class="tog t-buff" data-act="toggle" data-key="buffs" aria-pressed="false" title="Show only spells that cut or regenerate mana"><span><span class="w">Mana </span>Buffs</span></button>
      <button type="button" class="tog t-memo" data-act="toggle" data-key="memo" aria-pressed="false" title="Memory Slots: show only the spells you memorized">${icon("star", 12, "st-off")}${icon("starf", 12, "st-on")}<span>Memorized</span><b id="memoN" hidden></b></button>
    </div>
  </div>
  <div class="callout" id="callout" hidden></div>
</header>
<div class="work">
  <aside class="index" id="index">
    <div class="idx" id="idxSpells">
      <div class="idx-head">
        <label class="search">${icon("search", 14)}<input type="search" id="q" placeholder="Search ${spells.length} spells${isPrivate ? " and skills" : ""}" aria-label="Search spells" autocomplete="off" autocapitalize="off" spellcheck="false"><kbd>/</kbd></label>
        <div class="pills" id="schools" role="group" aria-label="Filter by school"></div>
        <p class="school-note" id="schoolNote" hidden></p>
        <div class="sorts" id="sorts" role="group" aria-label="Order the index">
          <span class="eyebrow">Sort</span>
          ${sorts.map(([id, label, title]) => `<button type="button" class="sort" data-act="sort" data-sort="${id}" aria-pressed="${id === "encounter"}" title="${h(title)}">${label}</button>`).join("")}
        </div>
      </div>
      <nav class="list" id="list" aria-label="Spells"></nav>
      <div class="idx-foot"><span id="count"></span><span class="only-wide" title="Inscribed ${h(input.generatedDate)}"><kbd>j</kbd> <kbd>k</kbd> move · <kbd>c</kbd> copy</span></div>
    </div>
    ${privateIndex}
  </aside>
  <main class="spec" id="spec" tabindex="-1">${noscript}</main>
</div>
<div class="toast" id="toast" role="status" aria-live="polite"></div>
<script id="grimoire-data" type="application/json">${safeJsonForScript(data)}</script>
<script>(function(){${CORE_JS}${isPrivate ? PRIVATE_JS : ""}${BOOT_JS}})();</script>
</body>
</html>
`;
}
