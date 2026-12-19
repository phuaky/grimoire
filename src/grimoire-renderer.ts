/**
 * Grimoire renderer.
 *
 * renderGrimoireHtml() returns one self-contained HTML document: inline CSS, an inline
 * JSON data island, and inline JS. No web fonts. The page makes three kinds of request,
 * and all fail soft: mage portraits (lazy images with an inline fallback), the vote API,
 * and the peer cast receipt API. The two APIs are called only when input.votingEnabled is
 * true and the page is served over http(s). Their code (VOTE_JS, RECEIPT_JS) is not emitted
 * at all when voting is off, so the private edition carries no network call.
 *
 * The screen answers one question: "what job are you running?"
 *   Top bar      one row. Wordmark (home), then in the private edition the pinned business
 *                spines, an Other-repo select and a Client select, then search and a More menu.
 *                Every secondary view (memorized, flat sort, project variables, mages, skills,
 *                repos, Dusty Shelf, theme) sits behind More.
 *   Sidebar      the daily jobs from input.jobs. The first spell of a job is its #1 go-to.
 *                With a spine active, spells and jobs that do not serve it dim in place.
 *   Home board   one card per job: the #1 spell with Copy and Open, then the backups.
 *   Spell sheet  title, one "cast when" line, two badges, the variable strip, then the prompt
 *                and its Copy button. Proof, cast log and provenance sit below the prompt.
 *
 * Variables     {{var}} slots fill live. A value resolves in this order: typed for the active
 *                project (localStorage), the Client select (client_slug), the active project
 *                (a pinned spine seeds its whole vars profile; any repo seeds repo, repo_path,
 *                stack, branch), then the spell default. Copy always yields plain text.
 * Daily Hotbar  when any active spell carries cadence "hotbar", the page splits into two decks.
 *                The Daily Hotbar (default, # or #hotbar) is a numbered list and a one-screen card
 *                deck of the casts run every day; keys 1-9 and 0 open slots 01-10. Rare Rituals
 *                (#rituals) is the job board over every other spell. Search, the flat sorts and
 *                Memorized span both decks. With no hotbar spell none of this is emitted or shown.
 * Dusty Shelf   spells with archived: true leave the jobs, search, mages and highlight.
 *                They stay reachable at #vault and at their own #id.
 * Cast Log      private edition only. Baked initialReceipts merge with localStorage receipts
 *                and drive the Field-Tested tier, the index mark and the Proven sort offline.
 *
 * Two editions share one shell. Private-only CSS, markup, data (repos, skills, spines,
 * clients, receipts) and JS are emitted only when input.mode === "private". The Peer Cast
 * Receipts panel and the Amend Spell link are emitted only in the public edition.
 *
 * The client code lives in String.raw blocks, so backslashes reach the browser untouched.
 * Those blocks must not contain a backtick or a dollar-brace pair.
 */
import {
  EQUIP_REQ_LABELS,
  SCHOOL_META,
  buildJobBuckets,
  evaluateEquipCheck,
  safeJsonForScript,
  type EquipRequirement,
  type GrimoireJobBucket,
  type GrimoireRenderInput,
  type GrimoireSpellItem,
  type LocalCastReceipt,
  type PinnedSpineProfile,
  type RepoProfile,
  type SpellSchool,
} from "./schema";

const PUBLIC_HOST = "grimoire.phuaky.com";
/** GitHub edit path for a public spell card: <base>/<category>/<id>.md opens a fork-and-PR editor. */
const AMEND_BASE_URL = "https://github.com/phuaky/grimoire/edit/main/spells";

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
  braces: '<path d="M7.6 3.4c-1.7 0-2.4.8-2.4 2.3v1.9c0 1.2-.6 2-1.8 2.4 1.2.4 1.8 1.2 1.8 2.4v1.9c0 1.5.7 2.3 2.4 2.3M12.4 3.4c1.7 0 2.4.8 2.4 2.3v1.9c0 1.2.6 2 1.8 2.4-1.2.4-1.8 1.2-1.8 2.4v1.9c0 1.5-.7 2.3-2.4 2.3"/>',
  // Dusty Shelf: a lidded archive box.
  shelf: '<path d="M3 4.4h14v3.3H3ZM4.4 7.7v7.4a1.5 1.5 0 0 0 1.5 1.5h8.2a1.5 1.5 0 0 0 1.5-1.5V7.7M8 11h4"/>',
  folder: '<path d="M2.8 6.2a1.6 1.6 0 0 1 1.6-1.6h3.1l1.8 1.9h6.3a1.6 1.6 0 0 1 1.6 1.6v6.1a1.6 1.6 0 0 1-1.6 1.6H4.4a1.6 1.6 0 0 1-1.6-1.6Z"/>',
  term: '<path d="m4.4 6.4 3.6 3.6-3.6 3.6M10.6 14h5"/>',
  more: '<circle cx="4.6" cy="10" r="1.25" fill="currentColor" stroke="none"/><circle cx="10" cy="10" r="1.25" fill="currentColor" stroke="none"/><circle cx="15.4" cy="10" r="1.25" fill="currentColor" stroke="none"/>',
};

function symbol(id: string, inner: string, width: number): string {
  return `<symbol id="i-${id}" viewBox="0 0 20 20"><g fill="none" stroke="currentColor" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">${inner}</g></symbol>`;
}

function sprite(isPrivate: boolean): string {
  const privateOnly = new Set(["anvil", "rune", "folder", "term"]);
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
  --proven:#34d399;--proven-wash:rgba(52,211,153,.10);--proven-edge:rgba(52,211,153,.5);
  --field:#42b9d1;--field-wash:rgba(66,185,209,.11);--field-edge:rgba(66,185,209,.5);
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
  --proven:#0b7a55;--proven-wash:rgba(11,122,85,.09);--proven-edge:rgba(11,122,85,.5);
  --field:#0d6f86;--field-wash:rgba(13,111,134,.09);--field-edge:rgba(13,111,134,.45);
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

/* top bar: one row */
.top{position:relative;z-index:20;background:var(--shell);border-bottom:1px solid var(--brass);min-width:0}
.mast{display:flex;align-items:center;gap:8px 14px;min-height:48px;padding:0 12px 0 16px;min-width:0}
.brand{display:flex;align-items:center;gap:9px;flex:none;min-width:0}
.brand-mark{color:var(--gold)}
.brand-name{font:600 17.5px/1 var(--serif);letter-spacing:.012em;white-space:nowrap}
.brand:hover .brand-name{color:var(--gold-ink)}
.ctx{display:flex;align-items:center;justify-content:center;gap:6px;flex:1 1 auto;min-width:0;overflow-x:auto;scrollbar-width:none}
.ctx::-webkit-scrollbar{display:none}
.spines{display:inline-flex;flex:none;border:1px solid var(--line);border-radius:4px;background:var(--page)}
.spine{height:28px;padding:0 11px;border-left:1px solid var(--line);font-size:12.5px;font-weight:500;color:var(--ink-2);white-space:nowrap}
.spine:first-child{border-left:0;border-radius:3px 0 0 3px}
.spine:last-child{border-radius:0 3px 3px 0}
.spine:hover{color:var(--ink);background:var(--card)}
.spine[aria-pressed="true"]{background:var(--gold-wash);color:var(--gold-ink);font-weight:600;box-shadow:inset 0 -2px 0 var(--gold)}
.spine[data-slug=""][aria-pressed="true"]{background:var(--card);color:var(--ink);box-shadow:inset 0 -2px 0 var(--brass)}
.sel{position:relative;display:inline-flex;align-items:center;flex:none;height:30px;min-width:0;border:1px solid var(--line);border-radius:4px;background:var(--page)}
.sel::after{content:"";position:absolute;right:10px;top:50%;width:5px;height:5px;margin-top:-4px;border-right:1.5px solid var(--muted);border-bottom:1.5px solid var(--muted);transform:rotate(45deg);pointer-events:none}
.sel-k{padding-left:9px;font-size:11.5px;color:var(--muted);white-space:nowrap;pointer-events:none}
.sel select{height:28px;max-width:168px;min-width:0;padding:0 25px 0 8px;border:0;border-radius:4px;background:none;font:500 12.5px/1.2 var(--sans);color:var(--ink-2);text-overflow:ellipsis;cursor:pointer;-webkit-appearance:none;appearance:none}
.sel select:focus{outline:none}
.sel:hover{border-color:var(--brass)}
.sel:focus-within{border-color:var(--gold)}
.sel[data-on="1"]{border-color:var(--gold-edge);background:var(--gold-wash)}
.sel[data-on="1"] select{color:var(--gold-ink);font-weight:600}
.sel[data-on="1"]::after{border-color:var(--gold-ink)}
.mast-r{display:flex;align-items:center;gap:6px;flex:none;margin-left:auto;min-width:0}
.search{position:relative;display:block}
.search .ico{position:absolute;left:10px;top:50%;margin-top:-7px;color:var(--muted);pointer-events:none}
.search input{width:100%;height:32px;padding:0 34px 0 32px;border:1px solid var(--line);border-radius:4px;background:var(--page);font-size:13.5px;-webkit-appearance:none;appearance:none}
.search input::placeholder{color:var(--muted)}
.search input:focus{outline:none;border-color:var(--gold)}
.search kbd{position:absolute;right:9px;top:50%;margin-top:-8px;pointer-events:none}
.search input:focus~kbd,.search input:not(:placeholder-shown)~kbd{display:none}
.mast .search{width:236px}
.mast .search input{height:30px}
.bar-btn{display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 10px 0 8px;border:1px solid var(--line);border-radius:4px;background:var(--page);font-size:12.5px;font-weight:500;color:var(--ink-2);white-space:nowrap}
.bar-btn:hover{color:var(--ink);border-color:var(--brass)}
.bar-btn[aria-expanded="true"]{color:var(--gold-ink);border-color:var(--gold-edge);background:var(--gold-wash)}
.bar-btn b,.mi b{font:600 10.5px/1 var(--mono);font-variant-numeric:tabular-nums}
.bar-btn b{color:var(--gold-ink)}
.icon-btn{display:inline-grid;place-items:center;width:30px;height:30px;border-radius:3px;color:var(--ink-2);flex:none}
.icon-btn:hover{background:var(--card);color:var(--ink)}
.icon-btn[disabled]{opacity:.3;cursor:default}

/* more menu */
.menu{position:absolute;right:10px;top:43px;z-index:46;width:268px;max-width:calc(100vw - 20px);padding:5px;border:1px solid var(--brass);border-radius:6px;background:var(--card);box-shadow:0 16px 44px rgba(0,0,0,.42)}
.mi{display:flex;align-items:center;gap:10px;width:100%;height:34px;padding:0 9px;border-radius:4px;font-size:13px;font-weight:500;color:var(--ink-2);white-space:nowrap}
.mi:hover,.mi:focus-visible{background:var(--hover);color:var(--ink)}
.mi>.ico{color:var(--muted)}
.mi .t{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis}
.mi b{color:var(--muted)}
.mi[aria-current="true"]{color:var(--gold-ink);background:var(--gold-wash)}
.mi[aria-current="true"]>.ico,.mi[aria-current="true"] b{color:inherit}
.menu hr{height:1px;margin:5px 4px;border:0;background:var(--line)}
.menu-keys{padding:6px 9px 5px;font-size:11px;line-height:1.9;color:var(--muted)}
.lk{color:var(--gold-ink);text-decoration:underline;text-decoration-color:var(--gold-edge);text-underline-offset:3px;font-weight:500}
.lk:hover{text-decoration-color:currentColor}

/* layout */
.work{display:grid;grid-template-columns:clamp(264px,23vw,324px) minmax(0,1fr);min-height:0;min-width:0}
.work.full{grid-template-columns:minmax(0,1fr)}
.index{display:flex;flex-direction:column;min-height:0;min-width:0;border-right:1px solid var(--line);background:var(--shell)}
.idx{display:flex;flex-direction:column;min-height:0;flex:1}
.idx-head{display:grid;gap:8px;padding:10px 12px 8px;border-bottom:1px solid var(--line)}
.idx-bar{display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px;padding:9px 12px 8px 14px;border-bottom:1px solid var(--line);background:var(--page);min-width:0}
.idx-bar .eyebrow{flex:1;min-width:0;color:var(--gold-ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.idx-bar .lk{font-size:11.5px;white-space:nowrap}
.sorts{display:flex;align-items:center;gap:2px;flex:1 1 100%;font-size:12px;min-width:0}
.sort{height:24px;padding:0 7px;border-radius:3px;color:var(--muted);font-weight:500;white-space:nowrap}
.sort:hover{color:var(--ink)}
.sort[aria-pressed="true"]{color:var(--ink);background:var(--card);box-shadow:inset 0 0 0 1px var(--line)}
.pills{display:flex;flex-wrap:wrap;gap:4px}
.pill{display:inline-flex;align-items:center;gap:5px;height:26px;padding:0 8px;border:1px solid var(--line);border-radius:3px;font-size:12px;font-weight:500;color:var(--ink-2);white-space:nowrap}
.pill:hover{color:var(--ink);border-color:var(--brass)}
.pill b{font:500 10.5px/1 var(--mono);color:var(--muted)}
.pill[aria-pressed="true"]{border-color:var(--gold-edge);color:var(--ink);background:var(--gold-wash)}
.list{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:0 0 14px}
.job-h{position:sticky;top:0;z-index:2;display:flex;align-items:baseline;gap:8px;padding:13px 12px 5px 14px;background:var(--shell);min-width:0}
.job-n{flex:none;font:600 11.5px/1 var(--mono);color:var(--gold-ink)}
.job-t{min-width:0;font-size:12.5px;font-weight:650;letter-spacing:.012em;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.job-c{flex:none;margin-left:auto;font:500 10.5px/1 var(--mono);color:var(--muted);font-variant-numeric:tabular-nums}
.job-h.dim>*{opacity:.42}
.grp{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:13px 12px 5px 14px}
.row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:center;min-height:30px;padding:5px 12px;border-left:2px solid transparent;min-width:0}
.row:hover{background:var(--page)}
.row.cur{background:var(--card);border-left-color:var(--gold)}
.row.dim{opacity:.42}
.row.dim:hover,.row.dim.cur{opacity:.9}
.row-main{display:flex;align-items:center;gap:7px;min-width:0}
.row-t{min-width:0;font-size:13.5px;font-weight:500;line-height:1.32;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.row-t.mono{font-family:var(--mono);font-size:12.5px}
.row-s{display:block;font-size:12px;line-height:1.3;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.row-meta{display:inline-flex;align-items:center;gap:7px;flex:none}
.row.r2{grid-template-columns:14px minmax(0,1fr) auto;gap:10px;padding:7px 12px}
.row.r2 .row-main{display:block}
.goto{flex:none;padding:2px 5px 1px;border-radius:2px;font:700 9px/1.25 var(--mono);letter-spacing:.04em;color:var(--gold-ink);background:var(--gold-wash);box-shadow:inset 0 0 0 1px var(--gold-edge);white-space:nowrap}
.tm{flex:none;min-width:30px;font:500 11px/1 var(--mono);font-variant-numeric:tabular-nums;color:var(--muted);text-align:right;white-space:nowrap}
.sk-b{flex:none;padding:2px 4px 1px;border-radius:2px;font:700 8.5px/1.25 var(--sans);letter-spacing:.1em;color:var(--field);box-shadow:inset 0 0 0 1px var(--field-edge);white-space:nowrap}
.row-star{display:inline-flex;color:var(--gold)}
.row-v{display:inline-flex;align-items:center;gap:3px;font:600 11px/1 var(--mono);font-variant-numeric:tabular-nums;color:var(--ink-2)}
.row-v .ico{color:var(--muted)}
.row-v.zero{opacity:.4}
.row-d{font:500 10.5px/1 var(--mono);color:var(--muted);white-space:nowrap}
.none{padding:22px 16px;color:var(--muted);font-size:13px;line-height:1.5}
.idx-foot{display:flex;justify-content:space-between;gap:10px;padding:7px 12px;border-top:1px solid var(--line);font-size:11.5px;color:var(--muted);white-space:nowrap}
.idx-foot span{overflow:hidden;text-overflow:ellipsis}
.idx-foot span:first-child{flex:none}
.spec{min-width:0;min-height:0;overflow-y:auto;overscroll-behavior:contain;background:var(--page);container-type:inline-size}
.spec:focus{outline:none}
.pad{max-width:960px;padding:16px 36px 72px}
.pad.home{max-width:1180px}

/* shared atoms */
.btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;height:30px;padding:0 11px;border:1px solid var(--brass);border-radius:3px;background:var(--card);font-size:12.5px;font-weight:600;color:var(--ink);white-space:nowrap}
.btn:hover{border-color:var(--gold-edge);background:var(--hover)}
.btn:active,.vpill:active{transform:translateY(1px)}
.btn.primary{background:var(--gold);border-color:var(--gold);color:var(--on-gold)}
.btn.primary:hover{filter:brightness(1.07)}
.btn.primary kbd{border-color:currentColor;color:inherit;opacity:.65}
.btn.big{height:32px;padding:0 14px;font-size:13px}
.btn.gold{border-color:var(--gold-edge);color:var(--gold-ink);background:var(--gold-wash)}
.btn.gold:hover{background:var(--gold);border-color:var(--gold);color:var(--on-gold)}
.btn.done{border-color:var(--ok);color:var(--ok);background:var(--ok-wash)}
.btn.primary.done,.btn.gold.done{background:var(--ok);border-color:var(--ok);color:var(--on-gold)}
.btn.sq{width:30px;padding:0}
.btn[disabled]{opacity:.55;cursor:default}
.chip{display:inline-flex;align-items:center;gap:5px;max-width:100%;min-height:22px;padding:2px 7px;border:1px solid var(--line);border-radius:3px;font-size:11.5px;font-weight:500;line-height:1.3;color:var(--ink-2)}
.chip.gold{color:var(--gold-ink);border-color:var(--gold-edge);background:var(--gold-wash)}
.chip.buff{color:var(--ok);border-color:var(--ok);background:var(--ok-wash)}
.chip.quiet{border-style:dashed;color:var(--muted)}
.chip.keeper{border-radius:999px;padding:2px 9px 2px 7px;color:var(--gold-ink);border-color:var(--gold-edge);background:linear-gradient(180deg,var(--gold-wash),transparent)}
a.chip:hover,button.chip:hover{border-color:var(--gold-edge);color:var(--ink)}
.chips{display:flex;flex-wrap:wrap;gap:5px;align-items:center;min-width:0}
.sec-h{display:flex;align-items:baseline;justify-content:space-between;gap:12px;margin:30px 0 10px;padding-bottom:7px;border-bottom:1px solid var(--line)}
.sec-h h2{font:600 15px/1.3 var(--serif);letter-spacing:.02em}
.sec-h span{font-size:12px;color:var(--muted)}
.pk-note{margin-top:12px;font-size:12.5px;color:var(--muted)}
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
.mg-lk{font-weight:600;color:inherit;text-decoration:underline;text-decoration-color:var(--gold-edge);text-underline-offset:3px}
.mg-lk:hover{color:var(--gold-ink);text-decoration-color:currentColor}

/* home board: one card per job */
.hm-head{display:flex;flex-wrap:wrap;align-items:baseline;gap:3px 18px}
.hm-head h1{font:600 24px/1.25 var(--serif);letter-spacing:-.002em}
.hm-ctx{min-width:0;font-size:12.5px;line-height:1.5;color:var(--ink-2)}
.hm-ctx b{font-weight:600;color:var(--gold-ink)}
.hm-ctx code{font:11.5px var(--mono);color:var(--ink)}
.jobs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:12px}
.jc{display:flex;flex-direction:column;gap:8px;padding:12px 14px 10px;border:1px solid var(--brass);border-radius:6px;background:var(--card);min-width:0}
.jc.dim{opacity:.5}
.jc.dim:hover,.jc.dim:focus-within{opacity:1}
.jc-h{display:flex;align-items:baseline;gap:9px;min-width:0}
.jc-n{flex:none;font:600 19px/1 var(--serif);color:var(--gold-ink);font-variant-numeric:lining-nums tabular-nums}
.jc-h h2{min-width:0;font:600 16px/1.3 var(--serif);letter-spacing:.012em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.jc-c{flex:none;margin-left:auto;font:500 11px/1 var(--mono);color:var(--muted);white-space:nowrap}
.jc-hint{min-height:2.9em;margin-top:-3px;font-size:12.5px;line-height:1.45;color:var(--ink-2);display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}
.jc-go{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:3px 12px;align-items:center;padding:9px 9px 9px 13px;border:1px solid var(--gold-edge);border-radius:4px;background:var(--page);box-shadow:inset 2px 0 0 var(--gold);min-width:0}
.jc-go-t{display:flex;align-items:center;gap:8px;min-width:0;font-size:14.5px;font-weight:600;line-height:1.3}
.jc-go-t .t{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.jc-go-t:hover .t{text-decoration:underline;text-decoration-color:var(--gold-edge);text-underline-offset:3px}
.jc-go-s{display:flex;align-items:center;gap:7px;min-width:0;font-size:11.5px;line-height:1.3;color:var(--muted);white-space:nowrap;overflow:hidden}
.jc-go-s .need{color:var(--warn);font-weight:600}
.jc-act{grid-column:2;grid-row:1/span 2;display:flex;gap:6px}
.jc-more{display:grid}
.jc-b{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:center;min-height:25px;padding:1px 4px 1px 13px;border-radius:3px;font-size:13px;color:var(--ink-2);min-width:0}
.jc-b:hover{background:var(--hover);color:var(--ink)}
.jc-b.dim{opacity:.5}
.jc-b .t{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.jc-all{align-self:flex-start;margin:auto 0 0 13px;font-size:12px}
.relic{display:flex;align-items:baseline;gap:6px 12px;margin-top:14px;padding:9px 14px;border:1px solid var(--line);border-left:2px solid var(--gold);border-radius:0 4px 4px 0;background:var(--shell);font-size:12.5px;color:var(--ink-2);min-width:0}
.relic .eyebrow,.relic .lk,.relic .chip{flex:none;white-space:nowrap}
.relic-w{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}

/* spell sheet: title, one line, two badges, variables, prompt */
.sh-crumb{display:flex;align-items:center;gap:8px;min-height:20px;font-size:11.5px;color:var(--muted);min-width:0}
.sh-crumb a,.sh-back{display:inline-flex;align-items:center;gap:5px;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sh-crumb a:hover,.sh-back:hover{color:var(--ink)}
.sh-crumb .n{font:600 11px/1 var(--mono);color:var(--gold-ink)}
.sh-r1{display:flex;align-items:flex-start;gap:12px;margin-top:1px}
.sheet h1{flex:1;min-width:0;font:600 25px/1.22 var(--serif);letter-spacing:-.003em;overflow-wrap:anywhere}
.sh-acts{display:flex;gap:6px;flex:none}
.sh-r2{display:flex;align-items:flex-start;gap:8px 18px;margin-top:6px}
.sh-when{flex:1;min-width:0;font-size:14px;line-height:1.5;color:var(--ink-2);display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}
.sh-badges{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:6px;flex:none;max-width:58%;padding-top:1px}
.w-safe{color:var(--ok)}.w-plan{color:var(--warn)}.w-branch{color:var(--danger)}
.cost{display:inline-flex;align-items:center;gap:6px;min-height:22px;padding:2px 9px 2px 7px;border:1px solid var(--line);border-radius:3px;font-size:11.5px;font-weight:600;line-height:1.3;white-space:nowrap}
.cost b{font:600 11.5px/1.3 var(--mono);color:var(--ink);font-variant-numeric:tabular-nums}
.inc{margin-top:14px;border:1px solid var(--line);border-radius:4px;background:var(--inset)}
.inc-bar{position:sticky;top:0;z-index:5;display:flex;align-items:center;justify-content:space-between;gap:6px 12px;flex-wrap:wrap;padding:7px 8px 7px 14px;border-bottom:1px solid var(--line);border-radius:4px 4px 0 0;background:var(--card)}
.inc-l{display:flex;align-items:baseline;gap:10px;min-width:0}
.inc-l b{font:600 14px/1.2 var(--serif);letter-spacing:.03em}
.inc-l span{font:500 11.5px/1.2 var(--mono);color:var(--muted);white-space:nowrap}
.inc-l em{font-style:normal;color:var(--ok);margin-left:6px}
.inc-l em.sc{color:var(--gold-ink)}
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
.prose{font-size:13.5px;line-height:1.6;color:var(--ink-2);max-width:74ch;overflow-wrap:anywhere}
.prose p+p{margin-top:9px}
.prose code,.cru-v code{font:12.5px var(--mono);padding:1px 4px;border-radius:3px;background:var(--card);color:var(--ink)}
.sh-foot{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px;margin-top:26px;padding-top:14px;border-top:1px solid var(--line)}
.sh-foot a{display:grid;gap:2px;padding:9px 12px;border:1px solid var(--line);border-radius:4px;min-width:0}
.sh-foot a:hover{border-color:var(--gold-edge);background:var(--card)}
.sh-foot a.next{text-align:right;grid-column:2}
.sh-foot span{font-size:13.5px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}

/* quiet one-line bars under the prompt: crucible proof, cast log */
.strip{display:flex;flex-wrap:wrap;align-items:center;gap:6px 14px;margin-top:10px;padding:8px 9px 8px 14px;border:1px solid var(--line);border-radius:4px;background:var(--card);font-size:12.5px;line-height:1.45;color:var(--ink-2);min-width:0;scroll-margin-top:12px}
.strip-k{display:inline-flex;align-items:center;gap:9px;flex:none;font:600 13.5px/1.2 var(--serif);letter-spacing:.03em;color:var(--ink);white-space:nowrap}
.strip-m{flex:1 1 220px;min-width:0;overflow-wrap:anywhere}
.strip-m b{font-weight:600;color:var(--ink)}
.strip-a{display:flex;align-items:center;gap:12px;flex:none;margin-left:auto}
.strip-a .lk{font-size:12px}
.strip.cru{border-color:var(--gold-edge);box-shadow:inset 2px 0 0 var(--proven)}
.strip.cru .strip-m b{color:var(--proven)}
.cru-v{flex:1 1 100%;min-width:0;padding-top:7px;border-top:1px solid var(--line);font-size:13px;line-height:1.5;overflow-wrap:anywhere}
.cru-v b{font-weight:600;color:var(--ink)}

/* details & provenance */
.dt{margin-top:10px;border:1px solid var(--line);border-radius:4px;background:var(--shell);min-width:0}
.dt>summary{display:flex;align-items:center;gap:10px;min-height:38px;padding:0 14px;cursor:pointer;list-style:none;user-select:none;-webkit-user-select:none}
.dt>summary::-webkit-details-marker{display:none}
.dt>summary::before{content:"";flex:none;width:6px;height:6px;margin:0 3px 0 1px;border-right:1.5px solid var(--muted);border-bottom:1.5px solid var(--muted);transform:rotate(-45deg);transition:transform .15s}
.dt[open]>summary::before{transform:rotate(45deg)}
.dt>summary b{flex:none;font:600 13.5px/1.2 var(--serif);letter-spacing:.03em}
.dt>summary span{min-width:0;font-size:12px;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dt>summary:hover b{color:var(--gold-ink)}
.dt-b{display:grid;gap:14px;padding:4px 14px 14px;border-top:1px solid var(--line)}
.dt-kv{display:grid;grid-template-columns:104px minmax(0,1fr);gap:9px 16px;margin:10px 0 0;font-size:13px;line-height:1.5}
.dt-kv dt{padding-top:1px;font-size:12px;color:var(--muted)}
.dt-kv dd{margin:0;min-width:0;color:var(--ink-2);overflow-wrap:anywhere}
.dt-kv dd b{font-weight:600;color:var(--ink)}
.dt-kv .tag{font:11.5px var(--mono);color:var(--muted);margin-right:8px}
.dt-act{display:flex;flex-wrap:wrap;align-items:center;gap:8px}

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

/* verification tiers */
.slot{display:contents}
.tier{display:inline-flex;align-items:center;gap:7px;max-width:100%;min-width:0;min-height:22px;padding:2px 9px 2px 8px;border:1px solid var(--line);border-radius:3px;font-size:11.5px;font-weight:600;line-height:1.3;color:var(--muted);white-space:nowrap}
.tier::before{content:"";flex:none;width:6px;height:6px;border-radius:50%;box-shadow:inset 0 0 0 1.5px currentColor;opacity:.8}
.tier>span{min-width:0;overflow:hidden;text-overflow:ellipsis}
.tier small{font:500 11px/1.3 var(--mono);font-variant-numeric:tabular-nums;color:var(--ink-2)}
.tier.t1{border-style:dashed}
.tier.t2{color:var(--field);border-color:var(--field-edge);background:var(--field-wash)}
.tier.t2::before{background:currentColor;box-shadow:none;opacity:1}
.tier.t3{color:var(--proven);border-color:var(--gold-edge);background:linear-gradient(180deg,var(--proven-wash),var(--gold-wash));box-shadow:inset 0 1px 0 var(--gold-edge)}
.tier.t3::before{border-radius:0;transform:rotate(45deg);margin:0 1px;background:currentColor;box-shadow:0 0 0 1.5px var(--gold-edge);opacity:1}
button.tier:hover{border-color:currentColor}
.vdot{flex:none;display:block;width:6px;height:6px;border-radius:50%;background:var(--field)}
.vdot.v3{border-radius:0;transform:rotate(45deg);background:var(--proven);box-shadow:0 0 0 1.5px var(--gold-edge)}
.row-p{display:inline-flex;align-items:center;gap:5px;padding:0 2px;font:600 11px/1 var(--mono);font-variant-numeric:tabular-nums;color:var(--ink-2)}

/* project variables panel */
.pp{position:absolute;right:12px;top:43px;z-index:45;display:flex;flex-direction:column;width:432px;max-width:calc(100vw - 24px);max-height:calc(100vh - 64px);max-height:calc(100dvh - 64px);border:1px solid var(--brass);border-radius:4px;background:var(--card);box-shadow:0 16px 44px rgba(0,0,0,.42)}
.pp-h{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 8px 8px 14px;border-bottom:1px solid var(--line)}
.pp-h b{font:600 15px/1.2 var(--serif);letter-spacing:.02em}
.pp-b{display:grid;gap:12px;min-height:0;padding:12px 14px 13px;overflow-y:auto;overscroll-behavior:contain}
.pp-f{display:none;gap:6px}
.pp-f .proj-sel{display:flex}
.pp-l{font-size:12.5px;line-height:1.5;color:var(--ink-2)}
.pp-l b{color:var(--ink);font-weight:600}
.pp-l code,.pp-k,.vf-k{font-family:var(--mono)}
.pp-l code{font-size:11.5px;color:var(--ink)}
.pp-rows{display:grid;gap:7px}
.pp-row{display:grid;grid-template-columns:minmax(0,136px) minmax(0,1fr) 26px;gap:8px;align-items:center;min-width:0}
.pp-k{display:block;min-width:0;font-size:11.5px;font-weight:500;line-height:1.3;color:var(--ink);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pp-k small{display:block;font:400 10.5px/1.3 var(--sans);color:var(--muted)}
.pp-in,.vf-in{width:100%;min-width:0;height:32px;padding:0 9px;border:1px solid var(--line);border-radius:3px;background:var(--page);font:12.5px/1.2 var(--mono);-webkit-appearance:none;appearance:none}
.pp-in::placeholder,.vf-in::placeholder{color:var(--muted);opacity:.85}
.pp-in:focus,.vf-in:focus{outline:none;border-color:var(--gold)}
.pp-in[aria-invalid="true"]{border-color:var(--danger)}
.pp-x{display:grid;place-items:center;width:26px;height:26px;border-radius:3px;color:var(--muted)}
.pp-x:hover{background:var(--hover);color:var(--ink)}
.pp-add{display:grid;grid-template-columns:minmax(0,136px) minmax(0,1fr) auto;gap:8px;padding-top:12px;border-top:1px solid var(--line)}
.pp-add .btn{height:32px}
.pp-foot{display:flex;align-items:baseline;justify-content:space-between;gap:10px;font-size:12px;line-height:1.4;color:var(--muted)}
.pp-foot b{font-weight:600;color:var(--ink-2)}
.pp-foot .lk{flex:none}

/* variable strip on the spell sheet */
.vars{margin-top:14px;border:1px solid var(--line);border-radius:4px 4px 0 0;background:var(--shell);min-width:0}
.inc.joined{margin-top:-1px;border-radius:0 0 4px 4px}
.inc.joined .inc-bar{border-radius:0}
.vars-h{display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;min-height:34px;padding:4px 12px 4px 14px}
.vars-h>b{font:600 14px/1.2 var(--serif);letter-spacing:.03em}
.vpl{display:inline-flex;align-items:center;gap:6px;height:20px;padding:0 9px 0 7px;border-radius:999px;font:600 11px/1 var(--sans);white-space:nowrap}
.vpl::before{content:"";width:6px;height:6px;border-radius:50%;background:currentColor}
.vpl.ok{color:var(--proven);background:var(--proven-wash);box-shadow:inset 0 0 0 1px var(--proven-edge)}
.vpl.warn{color:var(--warn);background:var(--warn-wash);box-shadow:inset 0 0 0 1px var(--warn)}
.vars-r{display:flex;flex-wrap:wrap;align-items:center;justify-content:flex-end;gap:4px 12px;margin-left:auto;min-width:0;font-size:12px;color:var(--muted)}
.vars-r b{font-weight:600;color:var(--gold-ink)}
.vars-g{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px 16px;padding:9px 14px 11px;border-top:1px solid var(--line)}
.vars-g.one{grid-template-columns:minmax(0,1fr)}
.vars-g.many{grid-template-columns:repeat(3,minmax(0,1fr))}
.vf{display:grid;grid-template-columns:minmax(0,128px) minmax(0,1fr);gap:8px;align-items:center;min-width:0}
.vars-g.many .vf{grid-template-columns:minmax(0,104px) minmax(0,1fr)}
.vf-k{min-width:0;font:500 11.5px/1.3 var(--mono);color:var(--ink-2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.vf[data-on="0"] .vf-k{color:var(--warn)}
.vf-in{height:30px;border-left:2px solid var(--warn)}
.vf[data-on="1"] .vf-in{border-left-color:var(--proven)}
.vf-in:focus{border-left-color:var(--gold)}
.v-filled,.v-empty{padding:1px 2px;border-radius:2px;-webkit-box-decoration-break:clone;box-decoration-break:clone}
.v-filled{background:var(--proven-wash);box-shadow:inset 0 -1px 0 var(--proven-edge)}
.v-empty{background:var(--warn-wash);color:var(--warn);box-shadow:inset 0 -1px 0 var(--warn)}

/* dusty shelf */
.idx-vault{display:flex;align-items:center;gap:6px;padding:5px 12px 7px;font-size:11px;line-height:1.3;color:var(--muted);opacity:.62;white-space:nowrap}
.idx-vault span{min-width:0;overflow:hidden;text-overflow:ellipsis}
.idx-vault:hover,.idx-vault:focus-visible,.idx-vault.cur{opacity:1;color:var(--ink-2)}
.vt-head{display:flex;flex-wrap:wrap;gap:10px 18px;align-items:flex-end;justify-content:space-between}
.vt-head h1{font:600 22px/1.25 var(--serif);margin-top:3px;color:var(--ink-2)}
.vt-head .lede{margin-top:4px;color:var(--muted);font-size:13.5px;max-width:64ch}
.vt-head .search{flex:1 1 240px;max-width:340px}
.vt-list{margin-top:6px}
.vt-row{display:grid;grid-template-columns:16px minmax(0,1fr) minmax(0,1.45fr) 54px;gap:3px 14px;align-items:start;padding:10px 4px;border-top:1px solid var(--line);min-width:0}
.vt-row:first-child{border-top:0}
.vt-row:hover{background:var(--shell)}
.vt-row .sg{margin-top:2px;opacity:.5;filter:saturate(.35)}
.vt-main{min-width:0}
.vt-t{display:block;font-size:13.5px;font-weight:600;line-height:1.35;color:var(--ink-2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.vt-row:hover .vt-t{color:var(--ink)}
.vt-s{display:block;font-size:12px;line-height:1.35;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.vt-why{min-width:0;font-size:12.5px;line-height:1.45;color:var(--ink-2);overflow-wrap:anywhere}
.vt-why i{display:inline-block;margin-right:7px;padding:0 5px;border-radius:2px;font:700 9.5px/16px var(--sans);font-style:normal;letter-spacing:.1em;text-transform:uppercase;color:var(--danger);box-shadow:inset 0 0 0 1px var(--danger);opacity:.85;vertical-align:1px}
.vt-row .tm{margin-top:3px}
.shelf-note{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:6px 12px;margin-bottom:16px;padding:10px 14px;border:1px dashed var(--brass);border-radius:4px;background:var(--shell);font-size:13px;line-height:1.45;color:var(--ink-2)}
.shelf-note>.ico{color:var(--muted)}
.shelf-note div{min-width:0;overflow-wrap:anywhere}
.shelf-note b{display:block;font:600 13.5px/1.3 var(--serif);letter-spacing:.03em;color:var(--ink)}
.shelf-note .lk{flex:none;font-size:12.5px}
.sheet.shelved h1{color:var(--ink-2)}

.toast{position:fixed;left:50%;bottom:22px;z-index:60;transform:translate(-50%,12px);max-width:calc(100vw - 32px);padding:8px 13px;border:1px solid var(--gold-edge);border-radius:4px;background:var(--card);color:var(--ink);font-size:12.5px;font-weight:500;box-shadow:0 8px 28px rgba(0,0,0,.35);opacity:0;pointer-events:none;transition:opacity .16s,transform .16s;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.toast.on{opacity:1;transform:translate(-50%,0)}
noscript{display:block;padding:24px 28px;max-width:70ch}
noscript li{margin:6px 0;color:var(--ink-2)}
noscript b{color:var(--ink)}

@container (max-width:900px){
  .vars-g.many{grid-template-columns:repeat(2,minmax(0,1fr))}
  .vars-g.many .vf{grid-template-columns:minmax(0,128px) minmax(0,1fr)}
}
@container (max-width:640px){
  .jobs{grid-template-columns:minmax(0,1fr)}
  .jc-hint{min-height:0}
  .sh-r2{flex-direction:column}
  .sh-badges{justify-content:flex-start;max-width:none}
  .vars-g.many{grid-template-columns:repeat(2,minmax(0,1fr))}
  .vf,.vars-g.many .vf{grid-template-columns:minmax(0,98px) minmax(0,1fr)}
  .inc-bar kbd{display:none}
  .dt-kv{grid-template-columns:minmax(0,1fr);gap:1px 0}
  .dt-kv dd{margin-bottom:9px}
  .relic{flex-wrap:wrap}
  .relic-w{flex-basis:100%;white-space:normal}
  .vt-row{grid-template-columns:16px minmax(0,1fr) auto}
  .vt-row .tm{grid-column:3;grid-row:1}
  .vt-why{grid-column:2/-1;grid-row:2}
  .vt-head .lede{font-size:13px}
  .vt-head .search{flex-basis:100%;max-width:none}
  .shelf-note{align-items:start}
  .shelf-note>.ico{margin-top:2px}
  .shelf-note .lk{grid-column:2;justify-self:start}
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
@container (max-width:520px){
  .vars-g,.vars-g.many{grid-template-columns:minmax(0,1fr)}
  .vf,.vars-g.many .vf{grid-template-columns:minmax(0,128px) minmax(0,1fr)}
}
@container (max-width:460px){
  .jc-go{grid-template-columns:minmax(0,1fr)}
  .jc-act{grid-column:1;grid-row:auto;margin-top:5px}
  .jc-act .btn{flex:1 1 0}
}
@media (max-width:1340px){.mast .search{width:196px}}
@media (max-width:1240px){
  body[data-ctx="1"] .mast{flex-wrap:wrap}
  body[data-ctx="1"] .ctx{order:3;flex:1 1 100%;justify-content:flex-start;padding-bottom:8px}
  .pad{padding:16px 26px 72px}
}
@media (max-width:860px){
  .only-narrow{display:inline-flex!important}
  .only-wide,.w{display:none!important}
  kbd{display:none}
  .mast{min-height:46px;padding:0 10px 0 12px;gap:6px 10px}
  .brand-name{font-size:16px}
  .mast-r{flex:1 1 0}
  .mast .search{flex:1 1 0;width:auto;min-width:0}
  .mast .search input,.search input{height:38px;font-size:16px}
  .bar-btn{height:38px;padding:0 10px}
  .spine{height:34px;padding:0 12px}
  .sel{height:36px}
  .sel select{height:34px;font-size:14px}
  .menu{right:8px;top:45px}
  .mi{height:42px;font-size:14px}
  .menu-keys{display:none}
  .pp{left:8px;right:8px;top:45px;width:auto;max-width:none;max-height:calc(100vh - 62px);max-height:calc(100dvh - 62px)}
  .pp-in,.vf-in{height:40px;font-size:16px}
  .pp-row{grid-template-columns:minmax(0,1fr) 30px;gap:4px 8px}
  .pp-row .pp-in{grid-column:1/-1;grid-row:2}
  .pp-x{grid-column:2;grid-row:1;width:30px;height:28px}
  .pp-add{grid-template-columns:minmax(0,1fr) minmax(0,1fr) auto}
  .pp-add .btn{height:40px}
  .work{grid-template-columns:minmax(0,1fr)}
  .index{border-right:0}
  body[data-pane="detail"] .index{display:none}
  body[data-pane="index"] .spec{display:none}
  .pill{height:32px;padding:0 10px}
  .pill.sq{width:32px}
  .sort{height:32px;padding:0 10px}
  .row{min-height:44px;padding:8px 12px}
  .row-t{font-size:14.5px}
  .job-h{padding-top:15px}
  .job-t{font-size:13px}
  .idx-vault{padding:7px 12px 9px}
  .pad{padding:12px 16px 56px}
  .btn{height:38px;font-size:13.5px}
  .btn.big{height:40px}
  .icon-btn{width:38px;height:38px}
  .btn.sq,.mg-sp .btn.sq{width:38px}
  .mg-sp .btn{height:38px}
  .mg-sp{padding:4px 0}
  .vpill{height:32px;padding:0 10px}
  .hm-head h1{font-size:21px}
  .jc-b{min-height:36px}
  .sh-back{height:30px;padding:0 9px 0 6px;border:1px solid var(--brass);border-radius:3px;color:var(--ink-2);font-weight:600}
  .sheet h1{font-size:22px}
  .sh-acts .mm-l,.sh-acts .vt-l{display:none}
  .sh-acts .btn.memo{width:38px;padding:0}
  .sh-acts .btn.vote .vt-n{border-left:0;padding-left:0;margin-left:0}
  .inc-bar{padding:8px}
  .inc-l{flex:1 1 100%;padding-left:4px}
  .inc-r{flex:1 1 100%}
  .inc-r .btn.primary{flex:1 1 120px}
  .shield{height:38px;padding:0 10px;border:1px solid var(--brass);border-radius:3px}
  .shield input{width:16px;height:16px}
  .x-cli{display:none}
  .code{font-size:12.5px}
  .code .l{padding:0 12px 0 40px}
  .code .l::before{width:28px}
  .strip-a{margin-left:0;flex:1 1 100%;justify-content:space-between}
  .sh-foot{grid-template-columns:minmax(0,1fr)}
  .sh-foot a.next{grid-column:1;text-align:left}
  .tier,.cost{min-height:26px}
}
@media (max-width:420px){.brand .seal{display:none}}
@media (prefers-reduced-motion:reduce){*{transition:none!important}}
`;

const PRIVATE_CSS = String.raw`
:root{--seal:#b63c3c;--seal-ink:#e9a39b;--seal-wash:rgba(182,60,60,.12)}
:root[data-theme="light"]{--seal:#a8302f;--seal-ink:#8f2725;--seal-wash:rgba(168,48,47,.08)}
.brand-mark{color:var(--seal)}
.seal{display:inline-flex;align-items:center;height:19px;padding:0 8px;border-radius:999px;background:var(--seal-wash);color:var(--seal-ink);font:600 10.5px/1 var(--sans);letter-spacing:.04em;white-space:nowrap;flex:none;box-shadow:inset 0 0 0 1px var(--seal-wash)}
.repo-st{width:8px;height:8px;border-radius:50%;justify-self:center;background:var(--ok)}
.repo-st.old{background:var(--warn)}
.fg-head h1{font:600 24px/1.2 var(--mono);letter-spacing:-.01em;margin-top:3px;overflow-wrap:anywhere}
.fg-top{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:30px;margin-bottom:6px}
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
.rec-t{font-size:14px;font-weight:600;line-height:1.3}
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

/* personal cast log */
.lg-2{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);gap:13px 14px}
.lg-un{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;margin-top:10px;padding:8px 9px 8px 14px;border:1px dashed var(--gold-edge);border-radius:4px;background:var(--gold-wash);font-size:12.5px;line-height:1.45;color:var(--ink-2)}
.lg-un>span{flex:1 1 240px;min-width:0}
.lg-un b{font-weight:600;color:var(--ink)}
.rc-tag{font:500 10.5px/1.3 var(--sans);letter-spacing:.02em;color:var(--muted);white-space:nowrap}
.rc-tag.un{color:var(--gold-ink)}
.rc-rm{margin-left:auto;font-size:12px;color:var(--muted)}
.rc-rm:hover{color:var(--danger)}
@container (max-width:640px){.lg-2{grid-template-columns:minmax(0,1fr)}}
@media (max-width:860px){
  .fg-head h1{font-size:21px}
  .recs{grid-template-columns:minmax(0,1fr)}
  .fg-act .btn{flex:1 1 auto}
  .select{height:40px;font-size:16px}
  .sk-cols{display:none}
  .sk{grid-template-columns:minmax(0,1fr);gap:6px}
  .sk-cols+.sk{border-top:0}
  .sk .k{display:block;margin-bottom:1px}
}
`;

/** Daily Hotbar deck. Emitted only when at least one active spell carries cadence "hotbar". */
const HOTBAR_CSS = String.raw`
/* deck switcher */
.seg{display:inline-flex;gap:2px;padding:2px;border:1px solid var(--line);border-radius:5px;background:var(--page);min-width:0}
.seg-b{display:inline-flex;align-items:center;justify-content:center;gap:5px;height:26px;min-width:0;padding:0 11px;border-radius:3px;font-size:12.5px;font-weight:600;color:var(--muted);white-space:nowrap}
.seg-b b{font:600 10.5px/1 var(--mono);font-variant-numeric:tabular-nums}
.seg-b:hover{color:var(--ink)}
.seg-b[aria-pressed="true"]{color:var(--ink);background:var(--card);box-shadow:inset 0 0 0 1px var(--brass)}
.seg-b[data-deck="hotbar"][aria-pressed="true"]{color:var(--gold-ink);background:var(--gold-wash);box-shadow:inset 0 0 0 1px var(--gold-edge)}
.deck{padding:9px 10px 8px;border-bottom:1px solid var(--line)}
.deck .seg{display:flex}
.deck .seg-b{flex:1 1 0;padding:0 4px;font-size:12px}

/* slot keycap, deck tags */
.kc{flex:none;display:inline-grid;place-items:center;min-width:24px;height:20px;padding:0 3px;border:1px solid var(--brass);border-bottom-width:2px;border-radius:4px;background:var(--page);font:600 10.5px/1 var(--mono);font-variant-numeric:tabular-nums;color:var(--muted)}
.kc.g{color:var(--gold-ink);border-color:var(--gold-edge);background:var(--gold-wash)}
.dk{flex:none;padding:2px 5px 1px;border-radius:2px;font:700 8.5px/1.25 var(--sans);letter-spacing:.1em;color:var(--muted);box-shadow:inset 0 0 0 1px var(--line);white-space:nowrap}
.dk.d{color:var(--gold-ink);background:var(--gold-wash);box-shadow:inset 0 0 0 1px var(--gold-edge)}
.sh-crumb .dk{padding:3px 7px 2px;font-size:9px}

/* sidebar: the numbered hotbar list */
.row.hb{grid-template-columns:auto minmax(0,1fr) auto;gap:10px;min-height:37px;padding:6px 12px 6px 10px}
.row.hb:first-child{margin-top:6px}
.row.hb .row-t{font-size:14px}
.row.hb.dim{opacity:.62}
.row.hb.dim:hover,.row.hb.dim.cur{opacity:1}
.hb-more{margin:8px 0 0;padding:11px 14px 2px;border-top:1px solid var(--line);font-size:12px;line-height:1.5;color:var(--muted)}

/* home: the one-screen hotbar deck */
.hm-top{display:flex;flex-wrap:wrap;align-items:center;gap:6px 18px}
.hm-l{display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 16px;flex:1 1 0;min-width:0}
.hm-top h1{font:600 24px/1.25 var(--serif);letter-spacing:-.002em;white-space:nowrap}
.hm-top .seg{flex:none;align-self:flex-start}
.hm-lede{min-width:0;max-width:92ch;font-size:13.5px;line-height:1.5;color:var(--ink-2)}
.hm-lede b{font-weight:600;color:var(--gold-ink)}
.pad.home.hbd{padding-bottom:28px}
.hb-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px 12px;margin-top:14px}
.hc{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:4px 11px;align-items:center;padding:10px 10px 10px 12px;border:1px solid var(--brass);border-radius:6px;background:var(--card);min-width:0;cursor:pointer}
.hc:hover,.hc:focus-within{border-color:var(--gold-edge)}
.hc.dim{opacity:.62}
.hc.dim:hover,.hc.dim:focus-within{opacity:1}
.hc>.kc{min-width:30px;height:26px;font-size:12px}
.hc-h{display:flex;align-items:center;gap:4px 9px;min-width:0}
.hc-t{min-width:0;font-size:15px;font-weight:600;line-height:1.3;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.hc:hover .hc-t{text-decoration:underline;text-decoration-color:var(--gold-edge);text-underline-offset:3px}
.hc-m{display:inline-flex;align-items:center;gap:5px;flex:none;height:20px;padding:0 8px 0 6px;border:1px solid var(--line);border-radius:999px;font:500 11.5px/1 var(--sans);font-variant-numeric:tabular-nums;white-space:nowrap}
.hc-m span{color:var(--ink-2)}
.hc-a{display:flex;gap:6px;flex:none}
.hc-w{grid-column:2/-1;font-size:12.5px;line-height:1.45;color:var(--ink-2);display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}
.btn.fill{color:var(--ink-2)}
.btn.fill>.ico{color:var(--warn)}
.btn.fill:hover{color:var(--ink)}

@container (max-width:880px){
  .hm-l{display:contents}
  .hm-top h1{order:1;flex:1 1 auto}
  .hm-top .seg{order:2}
  .hm-lede{order:3;flex:1 1 100%}
  .hb-grid{grid-template-columns:minmax(0,1fr);gap:5px;margin-top:10px}
  .hc{padding:5px 8px 5px 11px;gap:1px 11px}
  .hc .btn{height:26px}
  .hc-w{-webkit-line-clamp:1}
}
@container (max-width:460px){
  .hb-grid{gap:8px}
  .hc{align-items:start;padding:9px 9px 9px 11px;gap:4px 10px}
  .hc-h{flex-wrap:wrap}
  .hc-t{flex:1 1 100%;white-space:normal}
  .hc-w{-webkit-line-clamp:2}
  .hc-a .open,.btn.fill .x{display:none}
}
@media (max-width:860px){
  .seg-b{height:34px}
  .row.hb{min-height:46px}
  .row.hb .row-t{font-size:15px}
  .kc{min-width:28px;height:24px;font-size:11.5px}
  .hb-more{padding:14px 14px 6px;font-size:13px}
  .hm-top h1{font-size:21px}
  .hc .btn{height:38px}
  .sh-back.sq{padding:0 7px}
}
`;

/** Cast receipt panels: Peer Cast Receipts (public, voting on) and the Personal Cast Log (private). */
const RECEIPT_CSS = String.raw`
.rcp{scroll-margin-top:12px}
.rcp .sec-h{align-items:center}
.rc-none,.rc-msg{font-size:13.5px;line-height:1.5;color:var(--ink-2);max-width:74ch}
.rc-msg{margin-top:10px;font-size:12.5px;color:var(--muted)}
.rc-sum{display:flex;flex-wrap:wrap;align-items:center;gap:12px 26px;padding:13px 16px;border:1px solid var(--line);border-radius:4px;background:var(--card);min-width:0}
.rc-fig{display:grid;gap:4px;min-width:0}
.rc-fig b{font:600 21px/1 var(--mono);font-variant-numeric:tabular-nums}
.rc-fig b small{font-size:11px;font-weight:500;margin-left:2px;color:var(--ink-2)}
.rc-fig span{font-size:11.5px;line-height:1.3;color:var(--muted)}
.rc-mix{flex:1 1 230px;display:grid;gap:7px;min-width:0}
.rc-bar{display:flex;gap:2px;height:8px;border-radius:4px;overflow:hidden}
.rc-bar i{min-width:4px}
.rc-bar .hit,.rc-leg .hit{background:var(--ok)}
.rc-bar .partial,.rc-leg .partial{background:var(--warn)}
.rc-bar .miss,.rc-leg .miss{background:var(--danger)}
.rc-leg{display:flex;flex-wrap:wrap;gap:3px 14px;font-size:12px;color:var(--ink-2);font-variant-numeric:tabular-nums}
.rc-leg span{display:inline-flex;align-items:center;gap:6px;white-space:nowrap}
.rc-leg i{width:7px;height:7px;border-radius:1px}
.rc-leg b{font-weight:600;color:var(--ink)}
.rc-last{flex:1 1 100%;padding-top:10px;border-top:1px solid var(--line);font-size:12px;color:var(--muted);overflow-wrap:anywhere}
.rc-last b{font-weight:600;color:var(--ink-2)}
.rc-form{display:grid;gap:13px;margin-top:10px;padding:14px 16px 15px;border:1px solid var(--gold-edge);border-radius:4px;background:var(--shell);box-shadow:inset 0 2px 0 var(--gold);min-width:0}
.rc-f{display:grid;gap:6px;min-width:0;align-content:start}
.rc-f>label,.rc-f>.lab{display:flex;align-items:baseline;justify-content:space-between;gap:10px;font-size:12px;font-weight:600;color:var(--ink-2)}
.rc-f small{font-size:11.5px;font-weight:400;color:var(--muted);font-variant-numeric:tabular-nums}
.rc-in{width:100%;min-width:0;height:34px;padding:0 10px;border:1px solid var(--line);border-radius:3px;background:var(--page);font-size:13.5px;-webkit-appearance:none;appearance:none}
.rc-in::placeholder{color:var(--muted)}
.rc-in:focus{outline:none;border-color:var(--gold)}
.rc-in[aria-invalid="true"]{border-color:var(--danger)}
.rc-in[type="number"]{font-family:var(--mono);font-variant-numeric:tabular-nums;-moz-appearance:textfield}
.rc-in[type="number"]::-webkit-inner-spin-button{-webkit-appearance:none;margin:0}
.rc-2{display:grid;grid-template-columns:minmax(0,1fr) 168px;gap:13px 14px}
.rc-vd{display:flex;flex-wrap:wrap;gap:6px}
.rc-vd label{position:relative;display:inline-flex;cursor:pointer}
.rc-vd input{position:absolute;left:0;top:0;width:100%;height:100%;margin:0;opacity:0;cursor:pointer}
.rc-vd span{display:inline-flex;align-items:center;gap:7px;height:32px;padding:0 14px 0 11px;border:1px solid var(--line);border-radius:999px;background:var(--page);font-size:12.5px;font-weight:600;color:var(--ink-2);white-space:nowrap}
.rc-vd span::before{content:"";width:7px;height:7px;border-radius:50%;box-shadow:inset 0 0 0 1.5px currentColor;opacity:.75}
.rc-vd label:hover span{border-color:var(--brass);color:var(--ink)}
.rc-vd input:checked+span::before{background:currentColor;opacity:1}
.rc-vd input:checked+.hit{color:var(--ok);border-color:var(--ok);background:var(--ok-wash)}
.rc-vd input:checked+.partial{color:var(--warn);border-color:var(--warn);background:var(--warn-wash)}
.rc-vd input:checked+.miss{color:var(--danger);border-color:var(--danger);background:var(--danger-wash)}
.rc-vd input:focus-visible+span{outline:2px solid var(--gold);outline-offset:1px}
.rc-err{padding:8px 11px;border:1px solid var(--danger);border-radius:3px;background:var(--danger-wash);color:var(--danger);font-size:12.5px;font-weight:500;line-height:1.45}
.rc-act{display:flex;flex-wrap:wrap;align-items:center;gap:8px 10px}
.rc-fine{font-size:12px;color:var(--muted)}
.btn[disabled]{opacity:.55;cursor:default}
.btn.primary[disabled]:hover{filter:none}
.rc-list{list-style:none;margin:6px 0 0;padding:0}
.rc{display:grid;gap:6px;padding:11px 2px;border-top:1px solid var(--line);min-width:0}
.rc:first-child{border-top:0}
.rc-top{display:flex;flex-wrap:wrap;align-items:center;gap:5px 9px;min-width:0}
.vd{display:inline-flex;align-items:center;height:19px;padding:0 7px;border-radius:2px;font:700 9.5px/1 var(--sans);letter-spacing:.13em;white-space:nowrap}
.vd.hit{color:var(--ok);background:var(--ok-wash);box-shadow:inset 0 0 0 1px var(--ok)}
.vd.partial{color:var(--warn);background:var(--warn-wash);box-shadow:inset 0 0 0 1px var(--warn)}
.vd.miss{color:var(--danger);background:var(--danger-wash);box-shadow:inset 0 0 0 1px var(--danger)}
.rc-top .chip{overflow-wrap:anywhere}
.rc-top time,.rc-mp{font:500 11.5px/1.3 var(--mono);color:var(--muted);font-variant-numeric:tabular-nums;white-space:nowrap}
.rc-mp{color:var(--mana-ink)}
.rc-proof{margin-left:auto;font-size:12px;white-space:nowrap}
.rc-note{font-size:13.5px;line-height:1.5;max-width:74ch;overflow-wrap:anywhere}
.rc-more{margin-top:8px;font-size:12.5px}
@container (max-width:640px){
  .rc-2{grid-template-columns:minmax(0,1fr)}
  .rc-sum{gap:12px 22px;padding:12px 13px}
}
@media (max-width:860px){
  .rc-in{height:40px;font-size:16px}
  .rc-vd{display:grid;grid-template-columns:repeat(3,minmax(0,1fr))}
  .rc-vd span{width:100%;height:38px;justify-content:center;padding:0 8px}
  .rc-form{padding:13px 13px 14px}
  .rc-act .btn{flex:1 1 auto}
  .rc-fine{flex:1 1 100%}
  .rc-form .chip{min-height:30px;padding:2px 10px}
}
`;

/* ------------------------------------------------------------------ */
/* Client JS                                                            */
/* ------------------------------------------------------------------ */

const CORE_JS = String.raw`
"use strict";
var DATA = JSON.parse(document.getElementById("grimoire-data").textContent);
var ALL = DATA.spells || [], SCHOOLS = DATA.schools, EQUIP = DATA.equip;
/* P is the active codex. SHELF holds archived scrolls: reachable at #vault and by their own #id, absent everywhere else. */
var P = ALL.filter(function (p) { return !p.archived; }), SHELF = ALL.filter(function (p) { return p.archived; });
/* Daily Hotbar: the spells cast every day, in slot order. Every other active spell is a Rare Ritual. With no hotbar spell the page keeps the plain job board. */
var HB = P.filter(function (p) { return p.cadence === "hotbar"; }).sort(function (a, b) { return (a.hotbar_slot || 99) - (b.hotbar_slot || 99) || String(a.title).localeCompare(String(b.title)); });
var HOT = HB.length > 0, RIT = P.filter(function (p) { return p.cadence !== "hotbar"; });
HB.forEach(function (p, i) { p._slot = i + 1; });
function slotNo(p) { return (p._slot < 10 ? "0" : "") + p._slot; }
/* Slots 01 to 09 answer to keys 1 to 9, slot 10 to key 0. */
function slotKey(p) { return p._slot <= 9 ? String(p._slot) : p._slot === 10 ? "0" : ""; }
var root = document.documentElement, body = document.body;
var ext = {};
var narrow = window.matchMedia("(max-width: 860px)");

function $(id) { return document.getElementById(id); }
function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;"); }
function load(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function save(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
function each(list, fn) { Array.prototype.forEach.call(list, fn); }
function words(s) { return String(s || "").toLowerCase().split(/\s+/).filter(Boolean); }
function bare() { return Object.create(null); }
function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
function ico(name, size, cls) { return '<svg class="ico' + (cls ? " " + cls : "") + '" width="' + size + '" height="' + size + '" aria-hidden="true"><use href="#i-' + name + '"/></svg>'; }
function fmtTok(n) { return n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, "") + "K" : String(n); }
function rich(s) { return esc(s).replace(/\x60([^\x60]+)\x60/g, "<code>$1</code>"); }
function httpUrl(u) { u = String(u == null ? "" : u).trim(); return /^https?:\/\//i.test(u) ? u : ""; }
function txt(v) { return String(v == null ? "" : v).trim(); }

/* ---------- indexes ---------- */
var SCHOOL_IDS = Object.keys(SCHOOLS).sort(function (a, b) { return SCHOOLS[a].order - SCHOOLS[b].order; });
var byId = {};
ALL.forEach(function (p) { byId[p.id] = p; });
function live(id) { var p = byId[id]; return Boolean(p && !p.archived); }
function shelved(id) { var p = byId[id]; return Boolean(p && p.archived); }
function sc(x) { return SCHOOLS[x] ? x : SCHOOL_IDS[0]; }
function varRe() { return /\{\{\s*([a-zA-Z][a-zA-Z0-9_]*)\s*\}\}/g; }
/* Search words from the problem map: a spell answers to every problem it was filed under. */
var encWords = {};
(DATA.encounters || []).forEach(function (g) {
  (g.steps || []).forEach(function (s) { if (byId[s.id]) encWords[s.id] = (encWords[s.id] || "") + " " + [g.label, g.epithet, s.cue].join(" "); });
});

/* ---------- jobs: ids[0] of a job is its go-to spell ---------- */
var JOBS = [], jobBy = {}, jobOf = {};
function addJob(j) {
  /* A hotbar spell lives on the Daily Hotbar only, so no spell shows in both decks. */
  var seen = {}, ids = (j.spellIds || []).filter(function (id) { if (!live(id) || byId[id]._slot || jobOf[id] || seen[id]) return false; seen[id] = 1; return true; });
  if (!ids.length) return;
  var m = /^\s*\d+\s*[.)]\s*(.+)$/.exec(txt(j.label));
  var job = { id: String(j.id), n: JOBS.length + 1, name: m ? m[1] : txt(j.label) || String(j.id), hint: txt(j.hint), spines: Array.isArray(j.spines) ? j.spines.map(String) : [], ids: ids };
  JOBS.push(job);
  jobBy[job.id] = job;
  ids.forEach(function (id, i) { jobOf[id] = { job: job, i: i }; });
}
(DATA.jobs || []).forEach(addJob);
addJob({ id: "more", label: "More spells", hint: "Spells not filed under a job yet.", spellIds: P.filter(function (p) { return !jobOf[p.id] && !p._slot; }).map(function (p) { return p.id; }) });

/* ---------- run time: read from the label ("320 MP · 20–45m", "15m · Plan-First"), else estimated from the cost ---------- */
function estTime(mp) { return mp <= 10 ? "1m" : mp <= 30 ? "3m" : mp <= 60 ? "5m" : mp <= 100 ? "10m" : mp <= 160 ? "15m" : mp <= 250 ? "20m" : mp <= 400 ? "30m" : mp <= 600 ? "45m" : "60m+"; }
function timeOf(p) {
  var raw = txt(p.mp_label), u = "(m|min|mins|minutes|h|hr|hrs|hours)(?![a-z])";
  var range = new RegExp("(\\d+)\\s*(?:[\\u2013\\u2014-]|to)\\s*(\\d+)\\s*" + u, "i").exec(raw);
  if (range) { var ru = range[3].charAt(0).toLowerCase(); return { short: range[2] + ru, long: range[1] + "–" + range[2] + ru }; }
  var one = new RegExp("(\\d+)\\s*" + u, "i").exec(raw);
  if (one) { var ou = one[1] + one[2].charAt(0).toLowerCase(); return { short: ou, long: ou }; }
  if (/ongoing|always|standing/i.test(raw)) return { short: "∞", long: "Ongoing" };
  var est = estTime(Number(p.mp_cost) || 0);
  return { short: est, long: (p.cast_type === "passive" ? "Paste once · " : "~") + est };
}
function timeTag(p) { return '<span class="tm" title="' + esc("Typical run: " + p._tm.long) + '">' + esc(p._tm.short) + "</span>"; }

var PICK = DATA.highlight && live(DATA.highlight.promptId) ? DATA.highlight : null;
ALL.forEach(function (p) {
  var m = SCHOOLS[sc(p.school)], jo = jobOf[p.id];
  p._hay = [p.title, p.spell_name, p.id, p.purpose, p.when_to_use, (p.tags || []).join(" "), p.school, m.label, m.short, p.cast_type, p.source, p.archive_reason, p.skill_pointer, (p.encounters || []).join(" "),
    encWords[p.id] || "", jo ? jo.job.name : "", p._slot ? "daily hotbar" : ""].join(" ").toLowerCase();
  p._head = [p.title, p.spell_name, p.id].join(" ").toLowerCase();
  p._cr = p.crucible && typeof p.crucible === "object" && !Array.isArray(p.crucible) ? p.crucible : null;
  p._spines = Array.isArray(p.spines) ? p.spines.map(String) : [];
  p._tm = timeOf(p);
  /* Variable slots: {{tokens}} in prompt order, dressed with the spell's own spec, then any spec the prompt does not use. */
  var spec = bare(), seen = bare(), vars = [], re = varRe(), hit;
  (Array.isArray(p.variables) ? p.variables : []).forEach(function (v) {
    var n = v ? txt(v.name) : "";
    if (/^[a-zA-Z][a-zA-Z0-9_]*$/.test(n)) spec[n] = { name: n, label: txt(v.label), placeholder: txt(v.placeholder), def: txt(v["default"]) };
  });
  p.prompt = String(p.prompt == null ? "" : p.prompt);
  while ((hit = re.exec(p.prompt))) if (!seen[hit[1]]) { seen[hit[1]] = 1; vars.push(spec[hit[1]] || { name: hit[1], label: "", placeholder: "", def: "" }); }
  Object.keys(spec).forEach(function (n) { if (!seen[n]) vars.push(spec[n]); });
  p._vars = vars;
  p._repoVar = Boolean(seen.repo || seen.repo_path);
});

/* ---- favourites, memory slots, votes ---- */
var FAV = {};
(DATA.favorites || []).forEach(function (id) { if (live(id)) FAV[id] = 1; });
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
  var spells = (m.spellIds || []).filter(live).map(function (id) { return byId[id]; });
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
  "read-only": { label: "Read-Only", cls: "w-safe", ico: "shield", hint: "Reads and reports. It does not edit files." },
  "plan-first": { label: "Plan-First", cls: "w-plan", ico: "plan", hint: "Proposes a plan and waits before it edits." },
  "branch-required": { label: "New Branch", cls: "w-branch", ico: "branch", hint: "Edits files. Cast it on a fresh git branch." }
};
var SCOPE = { diff: "Diff / Draft", "single-page": "Single Page", "whole-repo": "Whole Repo", "multi-repo": "Multi-Repo", workspace: "Workspace" };
var POWER = { tactical: "Tactical", "high-leverage": "High-Leverage", breakthrough: "Breakthrough" };
var SORTS = { jobs: 1, proven: 1, "new": 1 };
if (VOTING) SORTS.votes = 1;
function wardOf(p) { return WARD[p.ward] || WARD["read-only"]; }
function sigil(school, size) { var s = sc(school); return '<span class="sg sc-' + s + '" title="' + esc(SCHOOLS[s].label + ": " + SCHOOLS[s].short) + '">' + ico("sg-" + s, size || 18) + "</span>"; }
function equipList(p) { return (p.requires || []).filter(function (r) { return r !== "none"; }); }
function equipChips(p) {
  var reqs = equipList(p);
  if (!reqs.length) return '<span class="chip quiet" title="' + esc((EQUIP.none || {}).hint || "") + '">Nothing to set up</span>';
  return reqs.map(function (r) { var m = EQUIP[r] || { label: r, hint: "" }; return '<span class="chip" title="' + esc(m.hint) + '">' + esc(m.label) + "</span>"; }).join("");
}
/* The one cost-and-safety badge: how long it runs and what it may touch. */
function costBadge(p) {
  var w = wardOf(p);
  return '<span class="cost ' + w.cls + '" title="' + esc("Typical run: " + p._tm.long + ". " + w.hint) + '">' + ico(w.ico, 12) + "<b>" + esc(p._tm.long) + "</b>· " + w.label + "</span>";
}

/* ---------- state ---------- */
var state = {
  tab: "spells", view: "home", pane: "detail", id: "", sort: "jobs", q: "",
  fence: load("grimoire-fence") === "1", memo: false, rows: [], follow: false, key: "", details: false, menu: false, jump: "",
  /* deck: which half of the codex the index and the home board show. It lives in the hash, so a fresh open is always the hotbar. */
  deck: "hotbar", fill: false
};
function deckIs(d) { return HOT && state.deck === d; }
function homeHash() { return deckIs("rituals") ? "rituals" : ""; }
var specEl = $("spec"), listEl = $("list"), qEl = $("q"), toastEl = $("toast"), workEl = document.querySelector(".work");

/* ---------- verification tiers ---------- */
/* Tier 3 Crucible-Proven and static tier 2 come from spell fields. Live tier 2 comes from RSTATS: peer receipts in public, the cast log in private. */
var RSTATS = {}, NOSTAT = { hits: 0, partials: 0, misses: 0, total: 0 };
/* Who logged the casts. The private edition swaps this for its own cast log wording. */
var PROOF = { by: "by peers", none: "no peer cast receipts yet", jump: "Jump to the peer cast receipts." };
function rstat(id) { var s = RSTATS[id]; return s && s.total > 0 ? s : null; }
function tierOf(p) { return p._cr || p.verification === "crucible-proven" ? 3 : rstat(p.id) || p.verification === "field-tested" ? 2 : 1; }
function hitPct(s) { return Math.round(100 * s.hits / s.total); }
function castWord(n) { return n + (n === 1 ? " cast" : " casts"); }
function firstPart(v) { return txt(v).split(/\s+·\s+/)[0] || ""; }
/* "12/12 rubric · 7 bonus bugs" gives "12/12" for the badge. */
function scoreShort(p) { var head = p._cr ? firstPart(p._cr.score) : "", m = /^\S*\d\S*/.exec(head); return m ? m[0] : head; }
function tierInfo(p) {
  var t = tierOf(p), s = rstat(p.id);
  if (t === 3) return { t: 3, label: "Crucible-Proven", detail: scoreShort(p), title: p._cr ? "Beat a naive baseline in a blinded Crucible trial" + (txt(p._cr.benchmark) ? " on " + txt(p._cr.benchmark) : "") + "." : "Marked Crucible-Proven by the keeper." };
  if (t === 2 && s) return { t: 2, label: "Field-Tested", detail: castWord(s.total) + " · " + hitPct(s) + "% hit", title: s.hits + " of " + castWord(s.total) + " logged " + PROOF.by + " " + (s.hits === 1 ? "was a full hit" : "were full hits") + ". " + s.partials + " partial, " + s.misses + " miss." };
  if (t === 2) return { t: 2, label: "Field-Tested", detail: "", title: "Marked field-tested by the keeper, " + PROOF.none + "." };
  return { t: 1, label: "Unverified", detail: "", title: "No Crucible trial and " + PROOF.none + "." };
}
function tierBadge(p, to) {
  var x = tierInfo(p), inner = "<span>" + x.label + (x.detail ? "<small> · " + esc(x.detail) + "</small>" : "") + "</span>";
  if (!to) return '<span class="tier t' + x.t + '" title="' + esc(x.title) + '">' + inner + "</span>";
  return '<button type="button" class="tier t' + x.t + '" data-act="jump" data-to="' + to + '" title="' + esc(x.title + (to === "crucible" ? " Jump to the trial proof." : " " + PROOF.jump)) + '">' + inner + "</button>";
}
function tierSlot(p) { return tierBadge(p, p._cr ? "crucible" : ext.proofId ? ext.proofId(p) : ""); }
function paintTier() {
  var slot = $("tierSlot"), p = byId[state.id];
  if (slot && p && state.tab === "spells" && state.view === "sheet") slot.innerHTML = tierSlot(p);
}
/* Index mark: an emerald diamond for Crucible-Proven, a teal dot for Field-Tested, nothing for the rest. */
function tierMark(p) {
  var x = tierInfo(p), s = rstat(p.id);
  if (x.t === 1) return "";
  var tip = x.label + (x.detail ? " · " + x.detail : "");
  return '<span class="row-p" role="img" aria-label="' + esc(tip) + '" title="' + esc(tip) + '"><i class="vdot v' + x.t + '"></i>' + (state.sort === "proven" && x.t === 2 && s ? hitPct(s) + "%" : "") + "</span>";
}
/* Wilson lower bound (95%) of k successes in n casts: a hit rate that a thin sample cannot inflate. */
function wilson(k, n) {
  if (!n) return 0;
  var z = 1.96, ph = k / n, zz = z * z;
  return (ph + zz / (2 * n) - z * Math.sqrt((ph * (1 - ph) + zz / (4 * n)) / n)) / (1 + zz / n);
}
function jobRank(p) { var jo = jobOf[p.id]; return p._slot ? p._slot : jo ? jo.job.n * 1000 + jo.i : 1e6; }
function provenCmp(a, b) {
  var x = rstat(a.id) || NOSTAT, y = rstat(b.id) || NOSTAT;
  return tierOf(b) - tierOf(a) ||
    wilson(y.hits, y.total) - wilson(x.hits, x.total) ||
    wilson(y.hits + y.partials, y.total) - wilson(x.hits + x.partials, x.total) ||
    x.misses - y.misses ||
    voteN(b.id) - voteN(a.id) || (FAV[b.id] || 0) - (FAV[a.id] || 0) || (b.proof_bookmarks || 0) - (a.proof_bookmarks || 0) || jobRank(a) - jobRank(b);
}
var TIER_GROUPS = [[3, "Crucible-Proven"], [2, "Field-Tested"], [1, "Unverified"]];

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
  return '<button type="button" class="btn memo" data-act="memo" data-id="' + esc(p.id) + '" aria-pressed="' + on + '" aria-label="' + (on ? "Memorized" : "Memorize") + " " + esc(p.title) + '" title="' + (on ? "Memorized. Click to forget." : "Keep this spell one click away under More, Memorized.") + '">' +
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

/* ---------- active project: the pinned spines first, then any other local repo ---------- */
/* A value resolves in this order: typed for the active project, the picked client, seeded by the project, the spell default, empty. */
var REPOS = Array.isArray(DATA.repos) ? DATA.repos : [], CLIENTS = Array.isArray(DATA.clients) ? DATA.clients.map(String) : [];
var projBy = bare(), alias = bare(), SPINES = [], OTHER = [];
function trimPath(s) { return txt(s).replace(/\/+$/, ""); }
(Array.isArray(DATA.spines) ? DATA.spines : []).forEach(function (s) {
  if (!s || !txt(s.slug) || own(projBy, s.slug)) return;
  var vars = bare(), src = s.vars && typeof s.vars === "object" ? s.vars : {};
  Object.keys(src).forEach(function (k) { if (/^[a-zA-Z][a-zA-Z0-9_]*$/.test(k) && txt(src[k])) vars[k] = txt(src[k]); });
  var path = trimPath(s.repoPath) || trimPath(vars.repo_path);
  var repo = REPOS.filter(function (r) { return r && (r.slug === s.slug || r.slug === vars.repo || (path && trimPath(r.path) === path)); })[0] || null;
  var o = {
    slug: String(s.slug), label: txt(s.label) || String(s.slug), short: txt(s.shortLabel) || txt(s.label) || String(s.slug),
    path: path || (repo ? trimPath(repo.path) : ""), stack: Array.isArray(s.stack) && s.stack.length ? s.stack : repo ? repo.stack || [] : [],
    vars: vars, repo: vars.repo || (repo ? repo.slug : String(s.slug)), pinned: true
  };
  projBy[o.slug] = o;
  SPINES.push(o);
  if (repo) alias[repo.slug] = o.slug;
});
REPOS.forEach(function (r) {
  if (!r || !r.slug || own(alias, r.slug) || own(projBy, r.slug)) return;
  var o = { slug: r.slug, label: r.slug, short: r.slug, path: txt(r.path), stack: r.stack || [], vars: bare(), repo: r.slug, pinned: false, idle: r.idleDays };
  projBy[o.slug] = o;
  OTHER.push(o);
});
/* A repo that backs a pinned spine resolves to the spine, so its variable profile comes along. */
function projSlug(slug) { slug = slug == null ? "" : String(slug); return own(projBy, slug) ? slug : own(alias, slug) ? alias[slug] : ""; }
function loadObj(k) { try { var o = JSON.parse(load(k) || "{}"); return o && typeof o === "object" && !Array.isArray(o) ? o : {}; } catch (e) { return {}; } }
var PROJ_KEY = "grimoire-active-project", VARS_KEY = "grimoire-project-vars-v1", SCOPE_KEY = "grimoire-scope-project", CLIENT_KEY = "grimoire-client";
var proj = { slug: projSlug(load(PROJ_KEY)), vars: loadObj(VARS_KEY), scope: load(SCOPE_KEY) === "1", open: false, client: CLIENTS.indexOf(load(CLIENT_KEY) || "") >= 0 ? load(CLIENT_KEY) : "" };
function activeProj() { return own(projBy, proj.slug) ? projBy[proj.slug] : null; }
function spineOn() { var r = activeProj(); return r && r.pinned ? r : null; }
function pvars(slug, make) {
  var k = slug || "_", m = own(proj.vars, k) ? proj.vars[k] : null;
  if (!m || typeof m !== "object" || Array.isArray(m)) { m = {}; if (make) proj.vars[k] = m; }
  return m;
}
function saveVars() {
  Object.keys(proj.vars).forEach(function (k) { var m = proj.vars[k]; if (!m || typeof m !== "object" || !Object.keys(m).length) delete proj.vars[k]; });
  save(VARS_KEY, JSON.stringify(proj.vars));
}
/* What a project seeds: the repo basics, its whole pinned variable profile, a branch name. The picked client rides on top. */
function seeds(slug, p) {
  var r = own(projBy, slug) ? projBy[slug] : null, out = bare();
  if (r) {
    out.repo = r.repo; out.repo_path = r.path; out.stack = (r.stack || []).join(", ");
    Object.keys(r.vars).forEach(function (k) { out[k] = r.vars[k]; });
    if (p) out.branch = branchName(p.id);
  }
  if (proj.client) out.client_slug = proj.client;
  return out;
}
function seedNames(slug) { var s = seeds(slug, null); return Object.keys(s).filter(function (k) { return k !== "client_slug" && txt(s[k]); }).concat(own(projBy, slug) ? ["branch"] : []); }
function varState(p, slug) {
  var saved = pvars(slug), seed = seeds(slug, p), map = bare(), filled = 0;
  var list = p._vars.map(function (v) {
    var auto = txt(seed[v.name]), autoSrc = !auto ? "" : v.name === "client_slug" && auto === proj.client ? "client" : "project";
    if (!auto && v.def) { auto = v.def; autoSrc = "default"; }
    var has = own(saved, v.name) && typeof saved[v.name] === "string", value = has ? saved[v.name].trim() : auto;
    if (value) { map[v.name] = value; filled++; }
    return { v: v, value: value, raw: has ? saved[v.name] : auto, src: has ? "saved" : autoSrc, auto: auto };
  });
  return { list: list, map: map, total: list.length, open: list.length - filled };
}
function setVar(p, name, value) {
  var m = pvars(proj.slug, true), row = varState(p, proj.slug).list.filter(function (x) { return x.v.name === name; })[0];
  if (row && value === row.auto) delete m[name]; else m[name] = value;
  saveVars();
}
function fillPrompt(p, slug) {
  var map = varState(p, slug).map;
  return p.prompt.replace(varRe(), function (all, n) { return map[n] || all; });
}
function markVars(line, map) {
  var out = "", last = 0, re = varRe(), m;
  while ((m = re.exec(line))) {
    out += esc(line.slice(last, m.index)) + (map[m[1]]
      ? '<span class="v-filled" title="{{' + m[1] + '}}">' + esc(map[m[1]]) + "</span>"
      : '<span class="v-empty" title="Unfilled variable">' + esc(m[0]) + "</span>");
    last = m.index + m[0].length;
  }
  return out + esc(line.slice(last));
}
function scopeFor(p, slug) { var r = own(projBy, slug || "") ? projBy[slug] : null; return r && proj.scope && !p._repoVar ? r : null; }
function scopeLines(r) { var stack = (r.stack || []).join(", "); return ["Target project: " + r.label + " (" + r.path + (stack ? " · " + stack : "") + ")", ""]; }
function branchFor(p) { var m = pvars(proj.slug), b = own(m, "branch") ? m.branch : ""; return typeof b === "string" && b.trim() ? b.trim() : branchName(p.id); }
function varWord(n) { return n + (n === 1 ? " var" : " vars"); }
function fenceLines(p) {
  return [
    "Branch Shield. Do this before anything else:",
    "1. Run: git checkout -b " + branchFor(p),
    "2. Work only on that branch. Do not push, merge into main/master, or deploy without my approval.",
    "3. Verify every change with real tests or browser checks, and report the exact output.",
    "",
    "---",
    ""
  ];
}
/* Plain text only: the branch fence, then the optional project scope line, then the prompt with every filled variable substituted. */
function payload(p) {
  var r = scopeFor(p, proj.slug);
  return (state.fence ? fenceLines(p).join("\n") + "\n" : "") + (r ? scopeLines(r).join("\n") + "\n" : "") + fillPrompt(p, proj.slug);
}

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
    if (!ok) { toast("Copy blocked. Select the prompt text instead."); return; }
    flash(btn);
    var open = varState(p, proj.slug).open;
    toast("Copied " + p.id + " · ~" + fmtTok(Math.max(1, Math.round(text.length / 4))) + " tok" + (state.fence ? " · with Branch Shield" : "") + (open ? " · " + varWord(open) + " unfilled" : ""));
  });
}
function copyLink(btn) {
  copyText(location.href, function (ok) { if (ok) { flash(btn); toast("Link copied"); } else toast("Copy blocked"); });
}

/* ---------- routing ---------- */
function rawHash() { try { return decodeURIComponent(location.hash.slice(1)); } catch (e) { return location.hash.slice(1); } }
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
  state.menu = false;
  if (byId[h]) {
    state.tab = "spells"; state.view = "sheet"; state.id = h;
    /* The index follows the open spell into its deck. */
    if (!byId[h].archived) state.deck = byId[h]._slot ? "hotbar" : "rituals";
  }
  else if (h === "vault" && SHELF.length) { state.tab = "spells"; state.view = "vault"; }
  else if (head === "mages" && M.length) {
    state.tab = "mages";
    mg.hit = mageBy[arg] ? arg : "";
    mg.jump = Boolean(mg.hit);
    if (mg.hit && mageList().indexOf(mageBy[arg]) < 0) { mg.rank = "all"; mg.school = "all"; mg.q = ""; }
  }
  else if (ext.route && ext.route(head, arg)) { /* private views */ }
  else { state.tab = "spells"; state.view = "home"; state.deck = h === "rituals" ? "rituals" : "hotbar"; }
  render();
}
function showIndex() {
  if (state.tab !== "spells") go(state.view === "sheet" && byId[state.id] ? state.id : "");
  state.pane = "index";
  renderChrome();
}

/* ---------- chrome ---------- */
function renderChrome() {
  body.setAttribute("data-tab", state.tab);
  body.setAttribute("data-view", state.tab === "spells" ? state.view : state.tab);
  body.setAttribute("data-pane", state.pane);
  if (HOT) {
    body.setAttribute("data-deck", state.deck);
    each(document.querySelectorAll(".seg-b"), function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-deck") === state.deck)); });
  }
  var spells = state.tab === "spells";
  $("idxSpells").hidden = !spells;
  var full = state.tab === "mages" || Boolean(ext.full && ext.full());
  $("index").hidden = full;
  workEl.classList.toggle("full", full);
  var vl = $("vaultLk");
  if (vl) vl.classList.toggle("cur", spells && (state.view === "vault" || (state.view === "sheet" && shelved(state.id))));
  /* The flat list is a detour. Its strip shows only while a sort or the memorized filter is on. */
  var bar = $("idxBar"), flat = state.sort !== "jobs";
  bar.hidden = !(flat || state.memo);
  $("idxBarT").textContent = (state.memo ? "Memorized · " + memoCount() : "All spells") + (flat ? "" : " · by job");
  each(bar.querySelectorAll("[data-sort]"), function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-sort") === state.sort)); });
  paintMenu();
  if (ext.chrome) ext.chrome();
}
function paintMenu() {
  var menu = $("menu"), btn = $("guideBtn"), spells = state.tab === "spells";
  menu.hidden = !state.menu;
  btn.setAttribute("aria-expanded", String(state.menu));
  $("memoN").textContent = memoCount();
  var on = { memo: spells && state.memo, browse: spells && state.sort !== "jobs", vars: proj.open, vault: spells && state.view === "vault" };
  each(menu.querySelectorAll("[data-go]"), function (b) {
    var k = b.getAttribute("data-go");
    if (own(on, k) ? on[k] : state.tab === k) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current");
  });
  $("themeT").textContent = root.getAttribute("data-theme") === "light" ? "Dark theme" : "Light theme";
}
function toggleMenu(open) {
  state.menu = open == null ? !state.menu : Boolean(open);
  if (state.menu && proj.open) toggleProj(false);
  paintMenu();
  if (state.menu && !narrow.matches) { var first = $("menu").querySelector(".mi"); if (first) first.focus(); }
}

/* ---------- spine relevance ---------- */
/* With a pinned spine active, a spell fits when it names that spine, or names none and its job is open to it. */
function spineFits(p) {
  var s = spineOn();
  if (!s) return true;
  if (p._spines.length) return p._spines.indexOf(s.slug) >= 0;
  var jo = jobOf[p.id];
  return !jo || !jo.job.spines.length || jo.job.spines.indexOf(s.slug) >= 0;
}
function jobFits(job) { return job.ids.some(function (id) { return spineFits(byId[id]); }); }
/* The go-to is the first spell of the job that fits the active spine. */
function goTo(job) {
  for (var i = 0; i < job.ids.length; i++) if (spineFits(byId[job.ids[i]])) return job.ids[i];
  return job.ids[0];
}

/* ---------- index: the jobs ---------- */
function visible() {
  var terms = words(state.q);
  /* One deck at a time, until a search, a sort or the memorized filter asks for every spell. */
  var wide = !HOT || terms.length > 0 || state.memo || state.sort !== "jobs";
  var list = P.filter(function (p) {
    if (!wide && Boolean(p._slot) !== (state.deck === "hotbar")) return false;
    if (state.memo && !memo[p.id]) return false;
    for (var i = 0; i < terms.length; i++) if (p._hay.indexOf(terms[i]) < 0) return false;
    return true;
  });
  return { list: list, terms: terms, mixed: HOT && wide };
}
function groupsOf(v) {
  var list = v.list.slice(), pre = v.terms.length ? "Matches · " : "";
  if (state.sort === "new") return [{ title: pre + "Newest first", items: list.sort(function (a, b) { return (b.date || "").localeCompare(a.date || "") || a.title.localeCompare(b.title); }) }];
  if (state.sort === "votes") return [{ title: pre + "Most cast first", items: list.sort(function (a, b) { return voteN(b.id) - voteN(a.id) || (FAV[b.id] || 0) - (FAV[a.id] || 0) || (b.proof_bookmarks || 0) - (a.proof_bookmarks || 0) || jobRank(a) - jobRank(b); }) }];
  if (state.sort === "proven") {
    list.sort(provenCmp);
    var tiers = [];
    TIER_GROUPS.forEach(function (x) {
      var items = list.filter(function (p) { return tierOf(p) === x[0]; });
      var rated = x[0] === 2 && items.some(function (p) { return rstat(p.id); });
      if (items.length) tiers.push({ title: x[1] + (rated ? " · hit rate" : ""), items: items });
    });
    return tiers;
  }
  list.sort(function (a, b) { return jobRank(a) - jobRank(b); });
  if (v.terms.length) {
    function miss(p) { for (var i = 0; i < v.terms.length; i++) if (p._head.indexOf(v.terms[i]) < 0) return 1; return 0; }
    return [{ title: "Matches", items: list.map(function (p, i) { return { p: p, r: miss(p), i: i }; }).sort(function (a, b) { return a.r - b.r || a.i - b.i; }).map(function (x) { return x.p; }) }];
  }
  var inList = {};
  list.forEach(function (p) { inList[p.id] = 1; });
  var groups = JOBS.map(function (job) { return { job: job, items: job.ids.filter(function (id) { return inList[id]; }).map(function (id) { return byId[id]; }) }; });
  /* The hotbar deck is a bare numbered list. Next to the jobs (Memorized) it is one more titled group, first. */
  var daily = list.filter(function (p) { return p._slot; });
  if (daily.length) groups.unshift({ hot: !v.mixed, daily: true, title: "Daily Hotbar", items: daily });
  return groups;
}
function keycap(p) {
  var k = slotKey(p);
  return '<span class="kc' + (k ? " g" : "") + '" title="Daily Hotbar slot ' + slotNo(p) + (k ? ". Press " + k + " on the hotbar." : "") + '">' + slotNo(p) + "</span>";
}
function deckTag(p) { return p._slot ? '<span class="dk d" title="Daily Hotbar slot ' + slotNo(p) + '">DAILY</span>' : '<span class="dk" title="Rare Ritual">RITUAL</span>'; }
/* A row is the title, a status mark, and a time hint. Nothing else. kind "hb" leads with the slot keycap; kind "tag" names the deck. */
function rowHtml(p, first, kind) {
  var cur = state.tab === "spells" && state.view === "sheet" && state.id === p.id, hb = kind === "hb";
  return '<a class="row' + (hb ? " hb" : "") + (cur ? " cur" : "") + (spineFits(p) ? "" : " dim") + '" href="#' + esc(p.id) + '" data-act="open" data-id="' + esc(p.id) + '"' + (cur ? ' aria-current="true"' : "") + ' title="' + esc(p.when_to_use || p.purpose || p.title) + '">' +
    (hb ? keycap(p) : "") +
    '<span class="row-main"><span class="row-t">' + esc(p.title) + "</span>" + (first ? '<span class="goto" title="The go-to spell for this job">#1</span>' : "") + "</span>" +
    '<span class="row-meta">' + (kind === "tag" ? deckTag(p) : "") + (p.skill_pointer ? '<span class="sk-b" title="' + esc("Routes to the installed skill " + p.skill_pointer) + '">SKILL</span>' : "") + tierMark(p) +
    (memo[p.id] ? '<span class="row-star" title="Memorized">' + ico("starf", 11) + "</span>" : "") +
    (VOTING && state.sort === "votes" ? '<span class="row-v' + (voteN(p.id) ? "" : " zero") + '" title="' + voteWord(p.id) + '">' + ico("up", 8) + voteN(p.id) + "</span>" : "") +
    (state.sort === "new" && p.date ? '<span class="row-d">' + esc(p.date.slice(5)) + "</span>" : timeTag(p)) + "</span></a>";
}
function renderList() {
  var v = visible(), groups = groupsOf(v), rows = [], html = "";
  groups.forEach(function (g) {
    if (!g.items.length) return;
    var first = g.job ? goTo(g.job) : "", kind = g.hot ? "hb" : v.mixed && !g.job && !g.daily ? "tag" : "";
    if (!g.hot) html += g.job
      ? '<div class="job-h' + (jobFits(g.job) ? "" : " dim") + '" id="job-' + esc(g.job.id) + '" title="' + esc(g.job.hint) + '"><span class="job-n">' + g.job.n + '</span><span class="job-t">' + esc(g.job.name) + '</span><span class="job-c">' + g.items.length + "</span></div>"
      : '<div class="grp"><span class="eyebrow">' + esc(g.title) + "</span></div>";
    g.items.forEach(function (p) { rows.push(p.id); html += rowHtml(p, p.id === first, kind); });
  });
  var deckOnly = HOT && !v.mixed;
  if (deckOnly && state.deck === "hotbar" && rows.length && RIT.length) html += '<p class="hb-more">Need heavy artillery? <a class="lk" href="#rituals" data-act="deck" data-deck="rituals">Browse ' + RIT.length + (RIT.length === 1 ? " Rare Ritual" : " Rare Rituals") + " →</a></p>";
  if (!rows.length) {
    html = state.memo && !memoCount()
      ? '<p class="none">Nothing memorized yet. Open a spell and press Memorize to keep it here. <button type="button" class="lk" data-act="jobs">Back to the jobs</button></p>'
      : '<p class="none">No spells match.' + (state.q ? " Press Esc to clear the search." : "") + (state.memo ? ' <button type="button" class="lk" data-act="jobs">Leave Memorized</button>' : "") + "</p>";
  }
  if (ext.listExtra && v.terms.length) html += ext.listExtra(v.terms);
  listEl.innerHTML = html;
  state.rows = rows;
  $("count").textContent = deckOnly ? (state.deck === "hotbar" ? HB.length + (HB.length === 1 ? " daily cast" : " daily casts") : RIT.length + (RIT.length === 1 ? " rare ritual" : " rare rituals"))
    : rows.length === P.length ? P.length + " spells" : rows.length + " of " + P.length + " spells";
  if (state.jump) {
    var head = $("job-" + state.jump);
    state.jump = "";
    if (head) listEl.scrollTop = head.offsetTop;
  }
  else if (state.follow) {
    var cur = listEl.querySelector(".row.cur");
    if (cur && cur.scrollIntoView) cur.scrollIntoView({ block: "nearest" });
  }
  state.follow = false;
}
function showJob(id) {
  if (!jobBy[id]) return;
  state.sort = "jobs"; state.memo = false; state.q = ""; qEl.value = "";
  state.jump = id;
  if (state.tab !== "spells" || deckIs("hotbar")) go(HOT ? "rituals" : ""); else { renderChrome(); renderList(); }
  if (narrow.matches) { showIndex(); var head = $("job-" + id); if (head) listEl.scrollTop = head.offsetTop; }
}
/* Switch deck. On a phone the index stays up, so the tap shows the other list, not the other board. */
function setDeck(d) {
  var keep = narrow.matches && state.pane === "index";
  state.sort = "jobs"; state.memo = false; state.q = ""; qEl.value = "";
  go(d === "rituals" ? "rituals" : "");
  if (keep) { state.pane = "index"; renderChrome(); }
  listEl.scrollTop = 0;
}
/* Open a spell ready to cast: the caret lands in its first unfilled variable, or on Copy Prompt when nothing is missing. */
function openFill(id) {
  if (!byId[id]) return;
  state.fill = true;
  go(id);
}

/* ---------- home board: one card per job ---------- */
function ctxLine() {
  var r = activeProj(), bits = [];
  if (r) {
    var names = seedNames(r.slug);
    bits.push("Fills " + names.slice(0, 4).map(function (n) { return "<code>" + esc(n) + "</code>"; }).join(" ") + (names.length > 4 ? " +" + (names.length - 4) + " more" : "") + " in every spell");
  }
  if (proj.client) bits.push("Client <b>" + esc(proj.client) + "</b>");
  if (!bits.length) bits.push(SPINES.length ? "Pick a spine above to pre-fill every spell. The #1 on each card is the go-to." : "The #1 on each card is the go-to. Copy it, or open it to fill its variables.");
  return '<p class="hm-ctx">' + bits.join(" · ") + "</p>";
}
function jobCard(job) {
  var gid = goTo(job), g = byId[gid], st = varState(g, proj.slug), x = tierInfo(g);
  var rest = job.ids.filter(function (id) { return id !== gid; }).map(function (id) { return byId[id]; });
  var backs = rest.filter(spineFits).concat(rest.filter(function (p) { return !spineFits(p); })).slice(0, 3);
  var extra = rest.length - backs.length;
  return '<section class="jc' + (jobFits(job) ? "" : " dim") + '" aria-label="' + esc(job.name) + '">' +
    '<div class="jc-h"><span class="jc-n">' + job.n + "</span><h2>" + esc(job.name) + '</h2><span class="jc-c">' + job.ids.length + (job.ids.length === 1 ? " spell" : " spells") + "</span></div>" +
    (job.hint ? '<p class="jc-hint" title="' + esc(job.hint) + '">' + esc(job.hint) + "</p>" : "") +
    '<div class="jc-go"><a class="jc-go-t" href="#' + esc(g.id) + '" data-act="open" data-id="' + esc(g.id) + '" title="' + esc(g.when_to_use || g.purpose || g.title) + '"><span class="goto">#1</span><span class="t">' + esc(g.title) + "</span></a>" +
    '<span class="jc-go-s"><span>' + esc(g._tm.long) + " · " + wardOf(g).label + "</span>" + (x.t > 1 ? '<i class="vdot v' + x.t + '"></i><span>' + x.label + "</span>" : "") +
    (g.skill_pointer ? '<span class="sk-b">SKILL</span>' : "") + (st.open ? '<span class="need">' + varWord(st.open) + " to fill</span>" : "") + "</span>" +
    '<span class="jc-act"><button type="button" class="btn gold" data-act="copy" data-id="' + esc(g.id) + '" aria-label="Copy ' + esc(g.title) + '">' + ico("copy", 13) + '<span class="lbl">Copy #1</span></button>' +
    '<a class="btn" href="#' + esc(g.id) + '" data-act="open" data-id="' + esc(g.id) + '">Open</a></span></div>' +
    (backs.length ? '<div class="jc-more">' + backs.map(function (p) {
      return '<a class="jc-b' + (spineFits(p) ? "" : " dim") + '" href="#' + esc(p.id) + '" data-act="open" data-id="' + esc(p.id) + '" title="' + esc(p.when_to_use || p.purpose || p.title) + '"><span class="t">' + esc(p.title) + '</span><span class="row-meta">' +
        (p.skill_pointer ? '<span class="sk-b">SKILL</span>' : "") + tierMark(p) + timeTag(p) + "</span></a>";
    }).join("") + "</div>" : "") +
    (extra > 0 ? '<button type="button" class="lk jc-all" data-act="job" data-job="' + esc(job.id) + '">+ ' + extra + " more in this job</button>" : "") + "</section>";
}
function relicHtml() {
  if (!PICK) return "";
  var p = byId[PICK.promptId];
  return '<aside class="relic"><span class="eyebrow">Relic of the week</span><a class="lk" href="#' + esc(p.id) + '" data-act="open" data-id="' + esc(p.id) + '">' + esc(p.title) + "</a>" +
    '<span class="relic-w" title="' + esc(PICK.why) + '">' + esc(PICK.why) + "</span>" + (PICK.engagementLabel ? '<span class="chip gold">' + esc(PICK.engagementLabel) + "</span>" : "") + "</aside>";
}
/* ---------- home with a hotbar: the Daily Hotbar deck, or the Rare Rituals job board ---------- */
function segHtml() {
  function b(d, label, tip) { return '<button type="button" class="seg-b" data-act="deck" data-deck="' + d + '" aria-pressed="' + (state.deck === d) + '" title="' + esc(tip) + '">' + label + "</button>"; }
  return '<div class="seg" role="group" aria-label="Deck">' + b("hotbar", "Daily Hotbar · <b>" + HB.length + "</b>", "The casts you run every day (g)") +
    b("rituals", "Rare Rituals (" + JOBS.length + (JOBS.length === 1 ? " Job)" : " Jobs)"), RIT.length + " weekly and monthly spells, filed by job") + "</div>";
}
function hotLede() {
  var r = activeProj(), n = Math.min(9, HB.length), keys = n > 1 ? "1–" + n : "1";
  var pre = r ? "Pre-filled from <b>" + esc(r.label) + "</b>" + (proj.client ? " + client <b>" + esc(proj.client) + "</b>" : "") : proj.client ? "Pre-filled with client <b>" + esc(proj.client) + "</b>" : "";
  var tip = pre ? pre + '<span class="only-wide">. Press ' + keys + " to jump</span>."
    : SPINES.length ? 'Pick a Spine above to pre-fill<span class="only-wide">, or press ' + keys + " to jump</span>."
    : '<span class="only-wide">Press ' + keys + " to jump.</span>";
  return '<p class="hm-lede">The casts you run every day, worded at Archmage caliber. ' + tip + "</p>";
}
/* The pill reads the spell's own short label ("1m · Read/Finish") when it has one, else the run time and the ward. */
function wardWord(p) {
  var raw = txt(p.mp_label);
  return /^\d+\s*(?:[–-]\s*\d+\s*)?(?:m|min|mins|h|hr|hrs)\s*·\s*\S/i.test(raw) ? raw : p._tm.short + " · " + wardOf(p).label;
}
/* A task variable is one that only typing can fill: no spine, client or spell default seeds it ({{symptom}}, {{draft_or_intent}}). */
function taskVars(st) { return st.list.filter(function (x) { return !x.auto; }).length; }
/* One hotbar card: slot, title, time and ward, when to tap it, and one action. A spell copies in one click only when the spine, the
   client and its defaults fill every variable. A spell with a task variable always opens on it, so a value typed for an earlier cast
   is never copied unseen. */
function hotCard(p) {
  var st = varState(p, proj.slug), ask = taskVars(st), w = wardOf(p), x = tierInfo(p), when = txt(p.when_to_use) || txt(p.purpose), id = esc(p.id);
  return '<article class="hc' + (spineFits(p) ? "" : " dim") + '" data-act="hbopen" data-id="' + id + '">' + keycap(p) +
    '<div class="hc-h"><a class="hc-t" href="#' + id + '" data-act="hbopen" data-id="' + id + '">' + esc(p.title) + "</a>" +
    '<span class="hc-m ' + w.cls + '" title="' + esc("Typical run: " + p._tm.long + ". " + w.hint) + '">' + ico(w.ico, 11) + "<span>" + esc(wardWord(p)) + "</span></span>" +
    (p.skill_pointer ? '<span class="sk-b" title="' + esc("Routes to the installed skill " + p.skill_pointer) + '">SKILL</span>' : "") +
    (x.t > 1 ? '<i class="vdot v' + x.t + '" role="img" aria-label="' + esc(x.label) + '" title="' + esc(x.label + (x.detail ? " · " + x.detail : "")) + '"></i>' : "") + "</div>" +
    '<span class="hc-a">' + (ask
      ? '<button type="button" class="btn fill" data-act="hbopen" data-id="' + id + '" aria-label="Fill and copy ' + esc(p.title) + '" title="' + esc(varWord(ask) + " to fill for this cast. Opens on the first one. Enter copies.") + '">' + ico("braces", 13) + '<span>Fill<span class="x"> &amp; Copy</span></span></button>'
      : '<button type="button" class="btn gold" data-act="copy" data-id="' + id + '" aria-label="Copy ' + esc(p.title) + '" title="Copy now. Nothing to fill.">' + ico("copy", 13) + '<span class="lbl">Copy</span></button>' +
        '<a class="btn open" href="#' + id + '" data-act="open" data-id="' + id + '">Open</a>') + "</span>" +
    (when ? '<p class="hc-w" title="' + esc(when) + '">' + rich(when) + "</p>" : "") + "</article>";
}
function hotHome() {
  return '<div class="pad home hbd"><header class="hm-top"><div class="hm-l"><h1>Daily Hotbar</h1>' + hotLede() + "</div>" + segHtml() + "</header>" +
    '<div class="hb-grid">' + HB.map(hotCard).join("") + "</div></div>";
}
function ritHome() {
  var n = Math.min(9, JOBS.length);
  return '<div class="pad home"><header class="hm-top"><div class="hm-l"><h1>Rare Rituals</h1>' +
    '<p class="hm-lede">Weekly and monthly heavy artillery' + (n > 1 ? '<span class="only-wide">. Press 1–' + n + " to open a job's #1</span>" : "") + ".</p></div>" + segHtml() + "</header>" +
    '<div class="jobs">' + JOBS.map(jobCard).join("") + "</div>" + relicHtml() + "</div>";
}
function renderHome() {
  if (HOT) { specEl.innerHTML = state.deck === "rituals" ? ritHome() : hotHome(); return; }
  var r = activeProj();
  specEl.innerHTML = '<div class="pad home"><header class="hm-head"><h1>' + (r ? "Working in " + esc(r.label) + " — pick a job" : "What job are you running?") + "</h1>" + ctxLine() + "</header>" +
    '<div class="jobs">' + JOBS.map(jobCard).join("") + "</div>" + relicHtml() + "</div>";
}

/* ---------- spell sheet ---------- */
function codeHtml(p) {
  var out = "", map = varState(p, proj.slug).map, r = scopeFor(p, proj.slug);
  function add(line) { out += '<span class="l add">' + esc(line) + "</span>"; }
  if (state.fence) fenceLines(p).forEach(add);
  if (r) scopeLines(r).forEach(add);
  p.prompt.split("\n").forEach(function (line) { out += '<span class="l">' + markVars(line, map) + "</span>"; });
  return out;
}
function renderCode() {
  var p = byId[state.id], code = $("code");
  if (!p || !code) return;
  var text = payload(p), r = scopeFor(p, proj.slug);
  code.innerHTML = codeHtml(p);
  var nl = text.split("\n").length;
  $("size").innerHTML = nl + (nl === 1 ? " line" : " lines") + " · ~" + fmtTok(Math.max(1, Math.round(text.length / 4))) + " tok" + (state.fence ? "<em>+ branch</em>" : "") + (r ? '<em class="sc">+ ' + esc(r.short) + "</em>" : "");
  $("fence").checked = state.fence;
  var lab = $("fenceLabel");
  lab.classList.toggle("want", p.ward === "branch-required" && !state.fence);
  lab.title = "Prepend a Branch Shield: git checkout -b " + branchFor(p) + ", no push, merge, or deploy without approval." + (p.ward === "branch-required" ? " This spell edits files and asks for it." : "");
}

/* ---------- variable strip ---------- */
function srcWord(x) {
  if (x.src === "saved") return x.value ? "edited" : "cleared";
  if (x.src === "project") return "from " + (activeProj() ? activeProj().short : "the project");
  if (x.src === "client") return "from the Client picker";
  return x.src === "default" ? "spell default" : "unfilled";
}
function pillText(st) { return st.open ? varWord(st.open) + " to fill" : st.total === 1 ? "1 var filled" : "All " + st.total + " filled"; }
function varField(x) {
  var v = x.v;
  return '<label class="vf" data-name="' + v.name + '" data-on="' + (x.value ? 1 : 0) + '" data-task="' + (x.auto ? 0 : 1) + '" title="' + esc((v.label ? v.label + " · " : "") + srcWord(x)) + '">' +
    '<code class="vf-k">' + v.name + "</code>" +
    '<input class="vf-in" type="text" data-var="' + v.name + '" value="' + esc(x.raw) + '" placeholder="' + esc(v.placeholder || v.label || v.name) + '" aria-label="' + esc((v.label || v.name) + " ({{" + v.name + "}})") + '" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"></label>';
}
function varFrom(st) {
  var r = activeProj(), from = [];
  if (r && st.list.some(function (x) { return x.src === "project"; })) from.push("<b>" + esc(r.short) + "</b>");
  if (st.list.some(function (x) { return x.src === "client"; })) from.push("client <b>" + esc(proj.client) + "</b>");
  return from.length ? "Pre-filled from " + from.join(" + ") : '<span class="only-wide"><kbd>v</kbd> next gap · <kbd>Enter</kbd> copy</span>';
}
/* The strip shows only this spell's variables, already filled from the spine, the client and saved edits. */
function varsHtml(p) {
  var st = varState(p, proj.slug);
  if (!st.total) return "";
  var edited = st.list.some(function (x) { return x.src === "saved"; });
  return '<section class="vars" id="vars" aria-label="Variables"><div class="vars-h"><b>Variables</b>' +
    '<span class="vpl ' + (st.open ? "warn" : "ok") + '" id="varPill" role="status">' + pillText(st) + "</span>" +
    '<span class="vars-r"><span id="varFrom">' + varFrom(st) + "</span>" +
    '<button type="button" class="lk" id="varReset" data-act="varreset" title="Drop your edits for this spell and restore the project and default values"' + (edited ? "" : " hidden") + ">Reset</button></span></div>" +
    '<div class="vars-g' + (st.total === 1 ? " one" : st.total > 8 ? " many" : "") + '">' + st.list.map(varField).join("") + "</div></section>";
}
function paintVarMeta(p) {
  var st = varState(p, proj.slug), by = {}, pill = $("varPill"), reset = $("varReset"), from = $("varFrom");
  st.list.forEach(function (x) { by[x.v.name] = x; });
  if (pill) { pill.className = "vpl " + (st.open ? "warn" : "ok"); pill.textContent = pillText(st); }
  if (from) from.innerHTML = varFrom(st);
  each(specEl.querySelectorAll("#vars .vf"), function (f) {
    var x = by[f.getAttribute("data-name")];
    if (!x) return;
    f.setAttribute("data-on", x.value ? "1" : "0");
    f.title = (x.v.label ? x.v.label + " · " : "") + srcWord(x);
  });
  if (reset) reset.hidden = !st.list.some(function (x) { return x.src === "saved"; });
}
function onSheet() { return state.tab === "spells" && state.view === "sheet" && Boolean(byId[state.id]); }
function paintVars() {
  if (!onSheet()) { if (state.tab === "spells" && state.view === "home") renderHome(); else if (ext.varsChanged) ext.varsChanged(); return; }
  var slot = $("varSlot"), inc = $("inc"), html = varsHtml(byId[state.id]);
  if (slot) slot.innerHTML = html;
  if (inc) inc.classList.toggle("joined", Boolean(html));
  renderCode();
}

/* ---------- spell sheet ---------- */
function navLink(id, cls, label) {
  var p = byId[id];
  if (!p) return "";
  return '<a class="' + cls + '" href="#' + esc(id) + '" data-act="open" data-id="' + esc(id) + '"><small class="eyebrow">' + label + "</small><span>" + esc(p.title) + "</span></a>";
}
function deltaShort(p) { return p._cr ? firstPart(p._cr.baseline_delta) : ""; }
/* One bar under the prompt: the headline figures, where it was tested, the verdict, and the report. */
function crucibleHtml(p) {
  var c = p._cr;
  if (!c) return "";
  var url = httpUrl(c.report_url), head = [firstPart(c.score), deltaShort(p)].filter(Boolean).join(" · ");
  var meta = [txt(c.benchmark), txt(c.model), txt(c.date)].filter(Boolean).join(" · ");
  var more = [txt(c.score), txt(c.baseline_delta)].filter(Boolean).join(" · ");
  return '<section class="strip cru" id="crucible" aria-label="Crucible proof"><span class="strip-k"><i class="vdot v3"></i>Crucible Proof</span>' +
    '<span class="strip-m" title="' + esc(more) + '"><b>' + esc(head || "Proven in a blinded trial") + "</b>" + (meta ? " · " + esc(meta) : "") + "</span>" +
    (url ? '<span class="strip-a"><a class="btn" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">Read Trial Report ↗</a></span>' : "") +
    (txt(c.verdict) ? '<p class="cru-v"><b>Verdict.</b> ' + rich(txt(c.verdict)) + "</p>" : "") + "</section>";
}
function detailsHtml(p) {
  var combos = (p.combos || []).filter(live).map(function (id) { return byId[id]; });
  var src = httpUrl(p.source_url), rows = [], by = sourceHtml(p);
  function row(k, v) { if (v) rows.push("<dt>" + k + "</dt><dd>" + v + "</dd>"); }
  if (p.spell_name) row("Spell name", '<span class="epi">' + esc(p.spell_name) + "</span>");
  if (p.purpose && p.when_to_use) row("Purpose", rich(p.purpose));
  if (txt(p.when_to_use).length > 150) row("Cast when", rich(p.when_to_use));
  row("Needs", '<span class="chips">' + equipChips(p) + "</span>");
  row("Reach", esc([SCOPE[p.scope] || p.scope, POWER[p.power] || p.power, p.model_int === "frontier" ? "Frontier model" : "Any model"].filter(Boolean).join(" · ")));
  if (p.proof_note) row("Field proof", esc(p.proof_note));
  else if (p.proof_bookmarks || p.proof_views) row("Field proof", esc([p.proof_bookmarks ? fmtTok(p.proof_bookmarks) + " saves" : "", p.proof_ratio ? p.proof_ratio + "x save/like" : "", p.proof_views ? fmtTok(p.proof_views) + " views" : ""].filter(Boolean).join(" · ")));
  if (p.mana_buff) row("Saves", esc(p.mana_buff));
  if (combos.length) row("Follow-ups", '<span class="chips">' + combos.map(function (c) { return '<a class="chip" href="#' + esc(c.id) + '" data-act="open" data-id="' + esc(c.id) + '" title="' + esc(c.when_to_use || c.purpose || "") + '">' + esc(c.title) + " · " + esc(c._tm.short) + "</a>"; }).join("") + "</span>");
  if (p.notes) row("Notes", '<div class="prose">' + p.notes.split(/\n\s*\n/).map(function (para) { return "<p>" + rich(para.trim()) + "</p>"; }).join("") + "</div>");
  row("Source", (by || "Unattributed") + (src ? ' · <a class="lk" href="' + esc(src) + '" target="_blank" rel="noopener noreferrer">Original post ↗</a>' : ""));
  row("Filed", esc([p.added ? "Added " + p.added : "", "v" + txt(p.version || "1.0").replace(/^v/i, ""), p.id].filter(Boolean).join(" · ")) +
    ((p.tags || []).length ? "<br>" + p.tags.map(function (t) { return '<span class="tag">#' + esc(t) + "</span>"; }).join("") : ""));
  var hint = [p.source, combos.length ? combos.length + (combos.length === 1 ? " follow-up" : " follow-ups") : "", p.notes ? "notes" : "", equipList(p).length ? equipList(p).length + " to set up" : ""].filter(Boolean).join(" · ");
  return '<details class="dt" id="details"' + (state.details ? " open" : "") + "><summary><b>Details &amp; Provenance</b><span>" + esc(hint) + "</span></summary>" +
    '<div class="dt-b"><dl class="dt-kv">' + rows.join("") + '</dl><div class="dt-act">' +
    '<button type="button" class="btn" id="linkBtn" data-act="link">' + ico("link", 13) + '<span class="lbl">Copy Link</span> <kbd>l</kbd></button>' +
    (FAV[p.id] ? keeperChip() : "") + (ext.sheetMeta ? ext.sheetMeta(p) : "") + "</div></div></details>";
}
function skillPill(p) {
  if (!p.skill_pointer) return "";
  var id = ext.skillId ? ext.skillId(p.skill_pointer) : "", tip = "Routes to an installed skill. Invoke it in your agent instead of pasting a wall of text.";
  return id ? '<a class="chip gold" href="#skills/' + esc(id) + '" data-act="skill" data-id="' + esc(id) + '" title="' + tip + '">Skill Pointer · ' + esc(p.skill_pointer) + "</a>"
    : '<span class="chip gold" title="' + tip + '">Skill Pointer · ' + esc(p.skill_pointer) + "</span>";
}
function renderSheet() {
  var p = byId[state.id];
  if (!p) { renderHome(); return; }
  var old = Boolean(p.archived), jo = jobOf[p.id], r = activeProj();
  var ctx = old ? shelfList().map(function (x) { return x.id; }) : state.rows.indexOf(p.id) >= 0 ? state.rows : P.slice().sort(function (a, b) { return jobRank(a) - jobRank(b); }).map(function (x) { return x.id; });
  var i = ctx.indexOf(p.id), prev = i > 0 ? ctx[i - 1] : "", next = i >= 0 ? ctx[i + 1] || "" : "";
  var when = txt(p.when_to_use) || txt(p.purpose);

  var html = '<div class="sh-crumb">' + (old
      ? '<a class="sh-back" href="#vault" data-act="vault">' + ico("left", 11) + "Dusty Shelf</a><span>Archived scroll</span>"
      : HOT
      /* With two decks the crumb is the way back to this spell's deck, and the pill names the deck. */
      ? '<button type="button" class="sh-back sq only-narrow" data-act="nav" data-nav="index" aria-label="Spell list" title="Spell list">' + ico("list", 13) + "</button>" +
        (p._slot
          ? '<a href="#" data-act="home" title="Back to the Daily Hotbar (g)">' + ico("left", 11) + "Daily Hotbar</a>" +
            '<span class="dk d" title="' + esc("Cast every day." + (slotKey(p) ? " Press " + slotKey(p) + " on the hotbar to open it." : "")) + '">DAILY HOTBAR #' + slotNo(p) + "</span>"
          : (jo
            ? '<a href="#rituals" data-act="jobhome" data-job="' + esc(jo.job.id) + '" title="Back to Rare Rituals, at this job">' + ico("left", 11) + '<span class="n">' + jo.job.n + ".</span>" + esc(jo.job.name) + "</a>" +
              (goTo(jo.job) === p.id ? '<span class="goto" title="The go-to spell for this job">#1</span>' : "")
            : '<a href="#rituals" data-act="deck" data-deck="rituals">' + ico("left", 11) + "Rare Rituals</a>") +
            '<span class="dk" title="A weekly or monthly spell, off the Daily Hotbar">RARE RITUAL</span>')
      : '<button type="button" class="sh-back only-narrow" data-act="nav" data-nav="index">' + ico("left", 11) + "Spells</button>" +
        (jo ? '<a href="#" data-act="home" title="Back to the job board (g)"><span class="n">' + jo.job.n + "</span>" + esc(jo.job.name) + "</a>" + (goTo(jo.job) === p.id ? '<span class="goto" title="The go-to spell for this job">#1</span>' : "") : "")) + "</div>";

  if (old) html += '<aside class="shelf-note" role="note">' + ico("shelf", 16) + "<div><b>Dusty Shelf · Archived Scroll</b>" +
    esc(p.archive_reason || "Archived by the keeper. No reason recorded.") + '</div><a class="lk" href="#vault" data-act="vault">Back to the Dusty Shelf</a></aside>';

  html += '<header><div class="sh-r1"><h1>' + esc(p.title) + '</h1><span class="sh-acts">' + (old ? "" : memoBtn(p) + voteBtn(p, false)) + "</span></div>" +
    '<div class="sh-r2"><p class="sh-when"' + (when.length > 150 ? ' title="' + esc(when) + '"' : "") + ">" + rich(when) + "</p>" +
    '<span class="sh-badges">' + costBadge(p) + '<span class="slot" id="tierSlot">' + tierSlot(p) + "</span>" + skillPill(p) + "</span></div></header>";

  var strip = varsHtml(p);
  html += '<div id="varSlot">' + strip + "</div>";
  html += '<section class="inc' + (strip ? " joined" : "") + '" id="inc" aria-label="Prompt"><div class="inc-bar"><div class="inc-l"><b>Prompt</b><span id="size"></span></div><div class="inc-r">' +
    (r && !p._repoVar ? '<label class="shield" title="Prepend one line that names the project, its path, and its stack."><input type="checkbox" id="scope"' + (proj.scope ? " checked" : "") + "> Scope to " + esc(r.short) + "</label>" : "") +
    '<label class="shield" id="fenceLabel"><input type="checkbox" id="fence"> New Branch <kbd>f</kbd></label>' +
    (ext.incTools ? ext.incTools(p) : "") +
    '<button type="button" class="btn big' + (old ? "" : " primary") + '" id="copyBtn" data-act="copy" data-id="' + esc(p.id) + '">' + ico("copy", 14) + '<span class="lbl">Copy Prompt</span> <kbd>c</kbd></button>' +
    '</div></div><pre class="code" id="code" tabindex="0" aria-label="Prompt text"></pre></section>';

  html += crucibleHtml(p);
  if (ext.sheetAfter) html += ext.sheetAfter(p);
  html += detailsHtml(p);
  html += '<nav class="sh-foot" aria-label="Neighbouring spells">' + navLink(prev, "prev", "Previous") + navLink(next, "next", "Next") + "</nav>";
  specEl.innerHTML = '<article class="pad sheet' + (old ? " shelved" : "") + '">' + html + "</article>";
  renderCode();
  if (ext.sheetReady) ext.sheetReady(p);
}

/* ---------- project bar + project variables panel ---------- */
var PROJ_VARS = ["client_slug", "target_ui", "audience", "target_surface"];
var varUse = bare(), varSpec = bare();
P.forEach(function (p) {
  p._vars.forEach(function (v) {
    varUse[v.name] = (varUse[v.name] || 0) + 1;
    if (!varSpec[v.name] || (!varSpec[v.name].label && v.label)) varSpec[v.name] = v;
  });
});
function projCount() { var m = pvars(proj.slug), n = 0; Object.keys(m).forEach(function (k) { if (txt(m[k])) n++; }); return n; }
function projOptions() {
  function opt(r) { return '<option value="' + esc(r.slug) + '">' + esc(r.slug) + "</option>"; }
  var fresh = OTHER.filter(function (r) { return r.idle <= 14; }).sort(function (a, b) { return a.idle - b.idle || a.slug.localeCompare(b.slug); });
  var idle = OTHER.filter(function (r) { return !(r.idle <= 14); }).sort(function (a, b) { return a.slug.localeCompare(b.slug); });
  return '<option value="">' + (SPINES.length ? "Other" : "None") + "</option>" + (fresh.length ? '<optgroup label="Active">' + fresh.map(opt).join("") + "</optgroup>" : "") +
    (idle.length ? '<optgroup label="Idle over 14 days">' + idle.map(opt).join("") + "</optgroup>" : "");
}
/* Panel rows: what the project seeds, then variables that more than one spell shares, then whatever is already saved. */
function projNames() {
  var out = [], seen = bare();
  function add(n) { if (!seen[n]) { seen[n] = 1; out.push(n); } }
  seedNames(proj.slug).forEach(add);
  Object.keys(varUse).filter(function (n) { return varUse[n] > 1 || PROJ_VARS.indexOf(n) >= 0; }).sort(function (a, b) { return varUse[b] - varUse[a] || a.localeCompare(b); }).forEach(add);
  Object.keys(pvars(proj.slug)).sort().forEach(add);
  return out;
}
function panelRow(n) {
  var m = pvars(proj.slug), r = activeProj(), spec = varSpec[n] || {}, use = varUse[n] || 0, has = own(m, n) && typeof m[n] === "string";
  var auto = n === "branch" && r ? "rip/<spell-id>-" + today() : txt(seeds(proj.slug, null)[n]);
  return '<div class="pp-row"><label class="pp-k" for="pv-' + n + '" title="' + esc(spec.label || n) + '">{{' + n + "}}<small>" + (use ? use + (use === 1 ? " spell" : " spells") : auto ? "from the project" : "custom") + "</small></label>" +
    '<input class="pp-in" id="pv-' + n + '" type="text" data-pvar="' + n + '" value="' + esc(has ? m[n] : "") + '" placeholder="' + esc(auto ? "auto · " + auto : spec.placeholder || spec.label || "not set") + '" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false">' +
    '<button type="button" class="pp-x" data-act="pvardel" data-var="' + n + '" aria-label="Clear ' + n + '" title="Clear the saved value"' + (has ? "" : " hidden") + ">" + ico("cross", 11) + "</button></div>";
}
function panelFoot() {
  var n = projCount(), r = activeProj();
  return "<span>" + (n ? "<b>" + n + "</b> typed" : "Nothing typed") + " for <b>" + esc(r ? r.label : "no project") + "</b>. Stored only in this browser.</span>" +
    '<button type="button" class="lk" data-act="pvarclear"' + (Object.keys(pvars(proj.slug)).length ? "" : " hidden") + ">Clear all</button>";
}
function renderPanel() {
  var el = $("projPanel"), r = activeProj();
  if (!el) return;
  el.innerHTML = '<div class="pp-h"><b>Project Variables</b><button type="button" class="icon-btn" data-act="projopen" aria-label="Close project variables">' + ico("cross", 13) + "</button></div>" +
    '<div class="pp-b"><p class="pp-l">' + (r
      ? "<b>" + esc(r.label) + "</b> fills " + seedNames(r.slug).length + " variables in every spell. Type a value to override one for this project."
      : "Fill a variable once. Every spell that uses it picks it up." + (SPINES.length || OTHER.length ? " Pick a project in the top bar and it fills the path, stack, and branch for you." : "")) + "</p>" +
    '<div class="pp-rows">' + projNames().map(panelRow).join("") + "</div>" +
    '<form class="pp-add" id="ppAdd" novalidate><input class="pp-in" id="ppName" type="text" placeholder="new_variable" aria-label="New variable name" maxlength="40" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false">' +
    '<input class="pp-in" id="ppVal" type="text" placeholder="value" aria-label="New variable value" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"><button type="submit" class="btn">Add</button></form>' +
    '<div class="pp-foot" id="ppFoot">' + panelFoot() + "</div></div>";
}
function paintProj() {
  var r = activeProj(), n = projCount(), pin = r ? (r.pinned ? r.slug : null) : "";
  body.setAttribute("data-proj", r ? "1" : "0");
  each(document.querySelectorAll(".spine"), function (b) { b.setAttribute("aria-pressed", String(pin !== null && b.getAttribute("data-slug") === pin)); });
  var sel = $("projSel"), cs = $("clientSel"), btn = $("projBtn"), panel = $("projPanel");
  if (sel) { sel.value = r && !r.pinned ? r.slug : ""; sel.parentNode.setAttribute("data-on", r && !r.pinned ? "1" : "0"); }
  if (cs) { cs.value = proj.client; cs.parentNode.setAttribute("data-on", proj.client ? "1" : "0"); }
  if (btn) btn.setAttribute("aria-expanded", String(proj.open));
  each(document.querySelectorAll(".pv-n"), function (el) { el.textContent = n; el.hidden = !n; });
  if (panel) panel.hidden = !proj.open;
}
function toggleProj(open) {
  var panel = $("projPanel");
  if (!panel) return;
  proj.open = open == null ? !proj.open : Boolean(open);
  if (proj.open) { state.menu = false; renderPanel(); }
  paintProj();
  paintMenu();
  if (proj.open && !narrow.matches) { var first = panel.querySelector(".pp-in"); if (first) first.focus(); }
}
function setProject(slug) {
  proj.slug = projSlug(slug);
  save(PROJ_KEY, proj.slug);
  if (ext.projChange) ext.projChange();
  if (proj.open) renderPanel();
  paintProj();
  render();
  var r = activeProj();
  toast(r ? r.label + " active · " + seedNames(r.slug).length + " variables pre-filled" : "No project · variables stay as typed");
}
function setClient(c) {
  proj.client = CLIENTS.indexOf(c) >= 0 ? c : "";
  save(CLIENT_KEY, proj.client);
  /* The picker wins: drop any hand-typed client_slug so one click reaches every spell. */
  if (proj.client) { Object.keys(proj.vars).forEach(function (k) { var m = proj.vars[k]; if (m && typeof m === "object") delete m.client_slug; }); saveVars(); }
  if (proj.open) renderPanel();
  paintProj();
  render();
  toast(proj.client ? "Client " + proj.client + " · fills {{client_slug}} in every spell" : "Client cleared");
}
function setScope(on) {
  proj.scope = Boolean(on);
  save(SCOPE_KEY, proj.scope ? "1" : "0");
  renderCode();
}
function panelChanged() {
  saveVars();
  paintProj();
  if ($("ppFoot")) $("ppFoot").innerHTML = panelFoot();
  paintVars();
}
function panelInput(t) {
  var n = t.getAttribute ? t.getAttribute("data-pvar") : "";
  if (!n) return;
  var m = pvars(proj.slug, true), x = t.parentNode.querySelector(".pp-x");
  if (t.value === "") delete m[n]; else m[n] = t.value;
  if (x) x.hidden = t.value === "";
  panelChanged();
}
function panelAdd() {
  var nameEl = $("ppName"), valEl = $("ppVal"), n = nameEl.value.trim().replace(/^\{\{\s*|\s*\}\}$/g, "");
  if (!/^[a-zA-Z][a-zA-Z0-9_]*$/.test(n)) { nameEl.setAttribute("aria-invalid", "true"); nameEl.focus(); toast("Name a variable with letters, digits, or underscores."); return; }
  pvars(proj.slug, true)[n] = valEl.value;
  saveVars();
  renderPanel();
  paintProj();
  paintVars();
  var made = $("pv-" + n);
  if (made) made.focus();
}

/* ---------- dusty shelf (archived scrolls) ---------- */
var shelfQ = "";
function lostTrial(p) { return /crucible/i.test(p.archive_reason || ""); }
function shelfList() {
  var terms = words(shelfQ);
  return SHELF.filter(function (p) { for (var i = 0; i < terms.length; i++) if (p._hay.indexOf(terms[i]) < 0) return false; return true; })
    .sort(function (a, b) { return (lostTrial(b) ? 1 : 0) - (lostTrial(a) ? 1 : 0) || a.title.localeCompare(b.title); });
}
function shelfRows() {
  var list = shelfList();
  if (!list.length) return '<p class="none" style="padding-left:0">No archived scrolls match.' + (shelfQ ? " Press Esc to clear the search." : "") + "</p>";
  return list.map(function (p) {
    return '<a class="vt-row" href="#' + esc(p.id) + '" data-act="open" data-id="' + esc(p.id) + '">' + sigil(p.school, 16) +
      '<span class="vt-main"><span class="vt-t">' + esc(p.title) + '</span><span class="vt-s">' + esc(p.source || "Unattributed") + "</span></span>" +
      '<span class="vt-why">' + (lostTrial(p) ? "<i>Lost trial</i>" : "") + esc(p.archive_reason || "Archived by the keeper. No reason recorded.") + "</span>" + timeTag(p) + "</a>";
  }).join("");
}
function shelfCount() { var n = shelfList().length; return n === SHELF.length ? SHELF.length + (SHELF.length === 1 ? " scroll" : " scrolls") : n + " of " + SHELF.length + " scrolls"; }
function renderShelf() {
  specEl.innerHTML = '<div class="pad vault"><header class="vt-head"><div><p class="eyebrow">Dusty Shelf</p><h1>Archived Scrolls</h1>' +
    '<p class="lede">Demoted, superseded, or Crucible-failed scrolls. Hidden from the jobs and from search.</p></div>' +
    '<label class="search">' + ico("search", 14) + '<input type="search" id="vaultQ" placeholder="Search ' + SHELF.length + ' archived scrolls" aria-label="Search archived scrolls" autocomplete="off" autocapitalize="off" spellcheck="false" value="' + esc(shelfQ) + '"><kbd>/</kbd></label></header>' +
    '<div class="sec-h"><h2>Why each one left the codex</h2><span id="shelfCount">' + shelfCount() + '</span></div><div class="vt-list" id="shelfBody">' + shelfRows() + "</div></div>";
}

/* ---------- hall of mages ---------- */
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
    (stats ? '<p class="mg-stat"><span>' + m.spells.length + (m.spells.length === 1 ? " spell" : " spells") + "</span>" + others.map(function (x) { return sigil(x, 13); }).join("") + "</p>" : "") + "</div>";
}
function mageSpell(p, compact) {
  return '<li class="mg-sp"><a class="mg-sp-t" href="#' + esc(p.id) + '" data-act="open" data-id="' + esc(p.id) + '" title="' + esc(p.title) + '">' + (compact ? "" : sigil(p.school, 15)) + "<span>" + esc(p.title) + "</span></a>" + timeTag(p) +
    '<button type="button" class="btn' + (compact ? "" : " sq") + '" data-act="copy" data-id="' + esc(p.id) + '" aria-label="Copy ' + esc(p.title) + '" title="Copy prompt">' + ico("copy", 13) + (compact ? '<span class="lbl">Copy</span>' : "") + "</button></li>";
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
  if (state.view === "sheet") renderSheet(); else if (state.view === "vault") renderShelf(); else renderHome();
}
function render() {
  renderChrome();
  if (state.tab === "spells") renderList(); else if (state.tab !== "mages") ext.index();
  renderSpec();
  var key = state.tab + "|" + state.view + "|" + (state.view === "home" ? homeHash() : "") + "|" + state.id + "|" + (state.tab === "mages" ? mg.hit : ext.key ? ext.key() : "");
  if (key !== state.key) { state.key = key; specEl.scrollTop = 0; }
  if (state.fill) {
    state.fill = false;
    /* First an empty variable, then a task variable still holding an earlier cast's value (selected, so typing replaces it), then Copy Prompt. */
    var gap = onSheet() ? specEl.querySelector('.vf[data-on="0"] .vf-in') || specEl.querySelector('.vf[data-task="1"] .vf-in') || $("copyBtn") : null;
    if (gap) { gap.focus(); if (gap.select && gap.value) gap.select(); }
  }
  var p = state.tab === "spells" && state.view === "sheet" ? byId[state.id] : null;
  document.title = (p ? p.title + " · " : state.tab === "mages" ? "Hall of Mages · " : state.tab === "spells" && state.view === "vault" ? "Dusty Shelf · " : state.tab === "spells" && deckIs("rituals") ? "Rare Rituals · " : ext.title ? ext.title() : "") + DATA.brand;
}

/* ---------- actions ---------- */
function toSpells() { if (state.tab !== "spells") go(""); }
function setSort(s) {
  if (!SORTS[s]) return;
  toSpells();
  state.sort = s;
  renderChrome();
  renderList();
  listEl.scrollTop = 0;
  if (narrow.matches && s !== "jobs") showIndex();
}
function setMemoFilter(on) {
  toSpells();
  state.memo = Boolean(on);
  renderChrome();
  renderList();
  listEl.scrollTop = 0;
  if (narrow.matches && state.memo) showIndex();
}
function backToJobs() { state.sort = "jobs"; state.memo = false; renderChrome(); renderList(); }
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
    b.title = lit ? "Memorized. Click to forget." : "Keep this spell one click away under More, Memorized.";
    if (l) l.textContent = lit ? "Memorized" : "Memorize";
  });
  renderChrome();
  if (state.tab === "spells") renderList();
  var n = memoCount();
  toast(on ? "Memorized · " + n + (n === 1 ? " spell" : " spells") + " under More" : "Forgotten · removed from Memorized");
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
/* The vote API calls live in VOTE_JS, which is emitted only when voting is on. */
function fetchVotes() { if (ext.pullVotes) ext.pullVotes(); }
function setVote(id) {
  if (!VOTING || !byId[id]) return;
  var on = !voted[id], delta = on ? 1 : -1;
  if (on) voted[id] = 1; else delete voted[id];
  votes[id] = Math.max(0, voteN(id) + delta);
  saveSet("grimoire-voted", voted);
  paintVotes();
  if (ext.pushVote) ext.pushVote(id, delta);
}
function setFence(on) {
  state.fence = Boolean(on);
  save("grimoire-fence", state.fence ? "1" : "0");
  if (state.tab === "spells" && state.view === "sheet") renderCode();
  else toast(state.fence ? "New Branch on. Copies start with the Branch Shield." : "New Branch off.");
}
function setTheme(t) { root.setAttribute("data-theme", t); save("grimoire-theme", t); paintMenu(); }
function toggleTheme() { setTheme(root.getAttribute("data-theme") === "light" ? "dark" : "light"); }
function move(d) {
  if (state.tab === "mages") {
    var ids = mageList().map(function (m) { return m.id; });
    if (!ids.length) return;
    var at = ids.indexOf(mg.hit), to = at < 0 ? (d > 0 ? 0 : ids.length - 1) : Math.max(0, Math.min(ids.length - 1, at + d));
    if (ids[to] !== mg.hit) go("mages/" + ids[to], true);
    return;
  }
  if (state.tab !== "spells") { if (ext.move) ext.move(d); return; }
  var rows = state.view === "vault" || (state.view === "sheet" && shelved(state.id)) ? shelfList().map(function (p) { return p.id; }) : state.rows;
  if (!rows.length) return;
  var i = state.view === "sheet" ? rows.indexOf(state.id) : -1;
  var n = i < 0 ? (d > 0 ? 0 : rows.length - 1) : Math.max(0, Math.min(rows.length - 1, i + d));
  if (rows[n] === state.id && state.view === "sheet") return;
  state.follow = true;
  go(rows[n], state.view === "sheet");
}
function clearSearch() { state.q = ""; qEl.value = ""; renderList(); }
function menuGo(k) {
  toggleMenu(false);
  if (k === "memo") setMemoFilter(!(state.tab === "spells" && state.memo));
  else if (k === "browse") { if (state.tab === "spells" && state.sort !== "jobs") backToJobs(); else setSort("proven"); }
  else if (k === "vars") toggleProj();
  else if (k === "theme") toggleTheme();
  else if (k === "vault") go("vault");
  else go(k);
}

document.addEventListener("click", function (e) {
  var el = e.target && e.target.closest ? e.target.closest("[data-act]") : null;
  if (!el) return;
  if (el.tagName === "A" && (e.metaKey || e.ctrlKey || e.shiftKey || e.button)) return;
  e.preventDefault();
  var act = el.getAttribute("data-act");
  if (act === "home") go("");
  else if (act === "nav") showIndex();
  else if (act === "more") toggleMenu();
  else if (act === "menu") menuGo(el.getAttribute("data-go"));
  else if (act === "spine") setProject(el.getAttribute("data-slug"));
  else if (act === "sort") setSort(el.getAttribute("data-sort"));
  else if (act === "jobs") backToJobs();
  else if (act === "job") showJob(el.getAttribute("data-job"));
  else if (act === "deck") setDeck(el.getAttribute("data-deck"));
  else if (act === "hbopen") openFill(el.getAttribute("data-id"));
  else if (act === "jobhome") { if (jobBy[el.getAttribute("data-job")]) state.jump = el.getAttribute("data-job"); go("rituals"); }
  else if (act === "open") go(el.getAttribute("data-id"));
  else if (act === "copy") copySpell(el.getAttribute("data-id") || state.id, el);
  else if (act === "link") copyLink(el);
  else if (act === "memo") setMemo(el.getAttribute("data-id") || state.id);
  else if (act === "vote") setVote(el.getAttribute("data-id") || state.id);
  else if (act === "mage") go("mages/" + el.getAttribute("data-id"));
  else if (act === "jump") { var jt = $(el.getAttribute("data-to")); if (jt && jt.scrollIntoView) jt.scrollIntoView({ block: "start" }); }
  else if (act === "vault") go("vault");
  else if (act === "projopen") toggleProj();
  else if (act === "varreset") {
    var vp = byId[state.id], vm = pvars(proj.slug);
    if (vp) { vp._vars.forEach(function (v) { delete vm[v.name]; }); saveVars(); paintProj(); if (proj.open) renderPanel(); paintVars(); toast("Variables reset to the project and spell defaults"); }
  }
  else if (act === "pvardel") { delete pvars(proj.slug)[el.getAttribute("data-var")]; saveVars(); renderPanel(); paintProj(); paintVars(); }
  else if (act === "pvarclear") { delete proj.vars[proj.slug || "_"]; saveVars(); renderPanel(); paintProj(); paintVars(); toast("Typed variables cleared"); }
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
  else if (e.target.id === "scope") setScope(e.target.checked);
  else if (ext.change) ext.change(e.target);
});
specEl.addEventListener("input", function (e) {
  var t = e.target, name = t.getAttribute ? t.getAttribute("data-var") : "";
  if (t.id === "mageQ") { mg.q = t.value; renderMageBody(); }
  else if (t.id === "vaultQ") { shelfQ = t.value; $("shelfBody").innerHTML = shelfRows(); $("shelfCount").textContent = shelfCount(); }
  else if (name && onSheet()) {
    /* Every keystroke: save, repaint the preview, leave the strip alone so the caret stays put. */
    setVar(byId[state.id], name, t.value);
    renderCode();
    paintVarMeta(byId[state.id]);
    paintProj();
    if (proj.open) renderPanel();
  }
});
/* Remember whether Details is open, so a repaint does not fold it. The toggle event does not bubble, so capture. */
specEl.addEventListener("toggle", function (e) { if (e.target && e.target.id === "details") state.details = e.target.open; }, true);
(function () {
  var panel = $("projPanel"), pick = $("projSel"), client = $("clientSel");
  if (pick) { pick.innerHTML = projOptions(); pick.addEventListener("change", function () { setProject(pick.value); pick.blur(); }); }
  if (client) client.addEventListener("change", function () { setClient(client.value); client.blur(); });
  /* A click outside the menu or the panel closes it. Capture phase, so the target is still in the document. */
  document.addEventListener("click", function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    if (state.menu && !t.closest("#menu") && !t.closest('[data-act="more"]')) toggleMenu(false);
    if (proj.open && !t.closest("#projPanel") && !t.closest('[data-act="projopen"]') && !t.closest('[data-go="vars"]')) toggleProj(false);
  }, true);
  if (!panel) return;
  panel.addEventListener("input", function (e) { if (e.target.removeAttribute) e.target.removeAttribute("aria-invalid"); panelInput(e.target); });
  panel.addEventListener("submit", function (e) { e.preventDefault(); if (e.target.id === "ppAdd") panelAdd(); });
})();
/* Portrait missing or offline: drop the image and let the sigil plate underneath stand in. Error events do not bubble, so capture. */
specEl.addEventListener("error", function (e) {
  var t = e.target, id = t && t.tagName === "IMG" ? t.getAttribute("data-mage") : "";
  if (!id) return;
  mg.bad[id] = 1;
  if (t.parentNode) t.parentNode.removeChild(t);
}, true);
/* The one search box lives in the top bar. Typing always lands on the spell list. */
qEl.addEventListener("input", function () {
  state.q = qEl.value;
  if (state.tab !== "spells") go(""); else renderList();
  listEl.scrollTop = 0;
  if (narrow.matches && state.q && state.pane !== "index") showIndex();
});
window.addEventListener("hashchange", route);
function onNarrow() { renderChrome(); }
if (narrow.addEventListener) narrow.addEventListener("change", onNarrow); else if (narrow.addListener) narrow.addListener(onNarrow);

document.addEventListener("keydown", function (e) {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  var t = e.target, tag = t && t.tagName;
  var isSearch = tag === "INPUT" && t.type === "search";
  var typing = isSearch || tag === "TEXTAREA" || tag === "SELECT" || (tag === "INPUT" && t.type !== "checkbox") || (t && t.isContentEditable);
  if (e.key === "Escape") {
    if (state.menu) { toggleMenu(false); $("guideBtn").focus(); }
    else if (proj.open) { toggleProj(false); if (typing) t.blur(); }
    else if (isSearch) {
      if (t.value) { t.value = ""; t.dispatchEvent(new Event("input", { bubbles: true })); } else t.blur();
    }
    else if (typing) t.blur();
    else if (state.tab === "mages") go("");
    else if (state.q) clearSearch();
    else if (state.tab !== "spells") { if (ext.escape) ext.escape(); }
    else if (state.view === "vault") go("");
    else if (state.view === "sheet" && shelved(state.id)) go("vault");
    else if (narrow.matches && state.pane === "detail" && state.view === "sheet") showIndex();
    else if (state.view === "sheet") go(homeHash());
    else if (state.sort !== "jobs" || state.memo) backToJobs();
    else if (deckIs("rituals")) go("");
    return;
  }
  if (state.menu && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
    var items = Array.prototype.slice.call($("menu").querySelectorAll(".mi")), at = items.indexOf(document.activeElement);
    e.preventDefault();
    items[(at + (e.key === "ArrowDown" ? 1 : items.length - 1)) % items.length].focus();
    return;
  }
  if (typing) {
    if (isSearch && t === qEl) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); move(e.key === "ArrowDown" ? 1 : -1); }
      else if (e.key === "Enter" && state.rows.length) { qEl.blur(); go(state.view === "sheet" && state.rows.indexOf(state.id) >= 0 ? state.id : state.rows[0]); }
    }
    /* Enter in a variable field copies the filled prompt. */
    else if (e.key === "Enter" && t.getAttribute("data-var") && onSheet()) { e.preventDefault(); copySpell(state.id, $("copyBtn")); }
    return;
  }
  var k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (k === "/") {
    e.preventDefault();
    var target = state.tab === "mages" ? $("mageQ") : state.tab === "spells" && state.view === "vault" ? $("vaultQ") : ext.searchEl ? ext.searchEl() : null;
    (target || qEl).focus(); (target || qEl).select();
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
    else if (state.view === "vault") toast("Open a scroll first, then press c to copy it.");
    else if (deckIs("hotbar")) toast("Press 1 to " + Math.min(9, HB.length) + " to open a hotbar slot, then c copies it.");
    else toast("Press 1 to " + Math.min(9, JOBS.length) + " to open a job's #1 spell, then c copies it.");
  }
  else if (k === "l") { e.preventDefault(); copyLink($("linkBtn")); }
  else if (k === "f") { e.preventDefault(); setFence(!state.fence); }
  else if (k === "t") { e.preventDefault(); toggleTheme(); }
  else if (k === "g") { e.preventDefault(); go(""); }
  else if (k === "m" && M.length) { e.preventDefault(); go("mages"); }
  else if (k === "p" && $("projPanel")) { e.preventDefault(); toggleProj(); }
  else if (k === "v" && onSheet()) {
    var field = specEl.querySelector('.vf[data-on="0"] .vf-in') || specEl.querySelector(".vf-in");
    if (field) { e.preventDefault(); field.focus(); field.select(); }
  }
  else if (k === "n") { e.preventDefault(); setSort(state.sort === "new" ? "jobs" : "new"); }
  else if (state.tab === "spells" && state.view === "home" && deckIs("hotbar") && /^[0-9]$/.test(k)) {
    /* Hotbar keys: 1 to 9 open slots 01 to 09, 0 opens slot 10. preventDefault keeps the digit out of the field that takes focus. */
    var hs = HB[k === "0" ? 9 : k - 1];
    if (hs) { e.preventDefault(); openFill(hs.id); }
  }
  else if (state.tab === "spells" && state.view === "home" && /^[1-9]$/.test(k) && JOBS[k - 1]) { e.preventDefault(); go(goTo(JOBS[k - 1])); }
});
`;

const PRIVATE_JS = String.raw`
/* ---------- private: all repos, installed skills, cast log ---------- */
var R = DATA.repos || [], K = DATA.skills || [];
var repoBy = {}, skillBy = {};
R.forEach(function (r) { repoBy[r.slug] = r; r._hay = [r.slug, r.description, (r.stack || []).join(" "), r.lastCommitSubject].join(" ").toLowerCase(); });
K.forEach(function (s) { skillBy[s.id] = s; s._hay = [s.name, s.id, s.description, s.useWhen, s.notFor, s.school, (SCHOOLS[sc(s.school)] || {}).label].join(" ").toLowerCase(); });
var REPO_FILTERS = [
  { id: "old", label: "Old >14d", test: function (r) { return r.idleDays > 14; } },
  { id: "active", label: "Active", test: function (r) { return r.idleDays <= 14; } },
  { id: "ui", label: "Web UI", test: function (r) { return r.hasUI; } },
  { id: "notests", label: "No Tests", test: function (r) { return !r.hasTests; } },
  { id: "all", label: "All", test: function () { return true; } }
];
var fs = { filter: "all", q: "", slug: "", spell: "", wrap: true, rows: [] };
var ks = { q: "", hit: "" };

function skillKey(v) { return String(v == null ? "" : v).toLowerCase().replace(/[^a-z0-9]/g, ""); }
function skillTerms(terms) { return K.filter(function (s) { for (var i = 0; i < terms.length; i++) if (s._hay.indexOf(terms[i]) < 0) return false; return true; }); }
/* A spell's skill pointer ("/Video") resolves to the installed skill of the same name, when there is one. */
ext.skillId = function (ptr) {
  var k = skillKey(ptr), hit = k ? K.filter(function (s) { return skillKey(s.name) === k || skillKey(s.id) === k; })[0] : null;
  return hit ? hit.id : "";
};
ext.listExtra = function (terms) {
  var hits = skillTerms(terms);
  if (!hits.length) return "";
  return '<div class="grp"><span class="eyebrow">Installed skills · ' + hits.length + "</span></div>" + hits.slice(0, 12).map(function (s) {
    return '<a class="row" href="#skills/' + esc(s.id) + '" data-act="skill" data-id="' + esc(s.id) + '" title="' + esc(s.useWhen || s.description) + '">' +
      '<span class="row-main"><span class="row-t mono">' + esc(s.name) + '</span></span><span class="row-meta"><span class="sk-b">SKILL</span></span></a>';
  }).join("");
};

ext.route = function (head, arg) {
  if (head === "forge") {
    state.tab = "forge";
    if (repoBy[arg]) fs.slug = arg;
    else {
      /* Bare #forge opens on the repo you are working in, not the freshest one. */
      var cur = activeProj();
      if (cur && repoBy[cur.repo]) fs.slug = cur.repo;
      state.pane = "index";
    }
    return true;
  }
  if (head === "skills") { state.tab = "skills"; ks.hit = skillBy[arg] ? arg : ""; return true; }
  return false;
};
ext.key = function () { return state.tab === "forge" ? fs.slug : ""; };
ext.title = function () { return state.tab === "forge" ? "All Repos · " : state.tab === "skills" ? "Installed Skills · " : ""; };
ext.full = function () { return state.tab === "skills"; };
ext.chrome = function () { $("idxRepos").hidden = state.tab !== "forge"; };
ext.searchEl = function () {
  if (state.tab === "forge") { if (narrow.matches && state.pane !== "index") { state.pane = "index"; renderChrome(); } return $("repoQ"); }
  if (state.tab === "skills") return $("skillQ");
  return null;
};
ext.escape = function () { if (state.tab === "forge" && narrow.matches && state.pane === "detail") go("forge"); else go(""); };
ext.move = function (d) {
  if (state.tab !== "forge" || !fs.rows.length) return;
  var i = fs.rows.indexOf(fs.slug), n = i < 0 ? 0 : Math.max(0, Math.min(fs.rows.length - 1, i + d));
  fs.spell = "";
  go("forge/" + fs.rows[n], true);
};

/* all repos */
function repoList() {
  var f = REPO_FILTERS.filter(function (x) { return x.id === fs.filter; })[0] || REPO_FILTERS[4], terms = words(fs.q);
  return R.filter(function (r) {
    if (!f.test(r)) return false;
    for (var i = 0; i < terms.length; i++) if (r._hay.indexOf(terms[i]) < 0) return false;
    return true;
  }).sort(function (a, b) { return fs.filter === "old" ? b.idleDays - a.idleDays : a.idleDays - b.idleDays; });
}
function isActive(r) { return Boolean(proj.slug) && projSlug(r.slug) === proj.slug; }
ext.index = function () {
  $("repoPills").innerHTML = REPO_FILTERS.map(function (f) {
    return '<button type="button" class="pill" data-act="repofilter" data-filter="' + f.id + '" aria-pressed="' + (f.id === fs.filter) + '">' + f.label + " <b>" + R.filter(f.test).length + "</b></button>";
  }).join("");
  var list = repoList();
  fs.rows = list.map(function (r) { return r.slug; });
  if (!repoBy[fs.slug] || (!narrow.matches && fs.rows.length && fs.rows.indexOf(fs.slug) < 0 && state.pane !== "detail")) fs.slug = fs.rows[0] || fs.slug;
  if (!repoBy[fs.slug] && R.length) fs.slug = R[0].slug;
  $("repoList").innerHTML = list.length ? '<div class="grp"><span class="eyebrow">Local repos · ' + (fs.filter === "old" ? "longest idle first" : "freshest first") + "</span></div>" + list.map(function (r) {
    var cur = r.slug === fs.slug;
    return '<a class="row r2' + (cur ? " cur" : "") + '" href="#forge/' + esc(r.slug) + '" data-act="repo" data-slug="' + esc(r.slug) + '">' +
      '<i class="repo-st' + (r.idleDays > 14 ? " old" : "") + '"></i>' +
      '<span class="row-main"><span class="row-t mono" style="display:block">' + esc(r.slug) + '</span><span class="row-s">' + esc((r.stack || []).join(" · ") || r.description) + "</span></span>" +
      '<span class="row-meta">' + (isActive(r) ? '<span class="goto">ACTIVE</span>' : "") + '<span class="tm">' + r.idleDays + "d</span></span></a>";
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
  if (!checks.length) return '<span class="eq met">' + ico("check", 12) + "Nothing to set up</span>";
  return checks.map(function (c) { return '<span class="eq ' + c.status + '" title="' + esc(EQ_WORD[c.status] + ". " + c.hint) + '">' + ico(EQ_ICO[c.status], 12) + esc(c.label) + "</span>"; }).join("");
}
function ready(p, r) { return equipFor(p, r).every(function (c) { return c.status !== "missing"; }); }
/* This view fills variables from the repo on screen, with that repo's saved values, whatever the active project is. */
function scoped(p, r) {
  var prompt = fillPrompt(p, projSlug(r.slug));
  if (!fs.wrap) return prompt;
  var lines = [
    "Target repository: " + r.path + " (" + r.slug + ")",
    "Context: " + r.description + " | Stack: " + (r.stack || []).join(", ") + " | Last commit: " + r.lastCommitDate,
    "Branch Shield:",
    "- Create and work on a new git branch: " + branchName(p.id),
    "- Do not push, merge to main/master, or deploy without my approval.",
    "- Verify your changes with real commands or browser checks and report exact output."
  ];
  if (!r.hasTests) lines.push("- Note: No automated test suite was detected. Add or run a fast verification check before finishing.");
  return lines.concat(["", "---", "", prompt]).join("\n");
}
function sigChip(label, on) { return '<span class="eq ' + (on ? "met" : "missing") + '">' + ico(on ? "check" : "cross", 12) + label + "</span>"; }
function renderForge() {
  var r = repoBy[fs.slug];
  if (!r) { specEl.innerHTML = '<div class="pad"><p class="eyebrow">All Repos</p><p class="none" style="padding-left:0">No local repos were scanned for this build.</p></div>'; return; }
  var ideas = (r.ripIdeas || []).filter(function (x) { return live(x.promptId); }).slice(0, 3);
  if (!live(fs.spell)) fs.spell = ideas.length ? ideas[0].promptId : (P[0] ? P[0].id : "");
  var mine = isActive(r), p = byId[fs.spell];
  var html = '<div class="fg-top"><a class="btn only-narrow" href="#forge" data-act="repos">' + ico("left", 13) + 'Repos</a><p class="eyebrow only-wide">All Repos · ' + R.length + " scanned</p>" +
    '<button type="button" class="btn memo" data-act="setproj" data-slug="' + esc(r.slug) + '" aria-pressed="' + mine + '" title="' + (mine ? "This repo fills the variables in every spell. Click to clear it." : "Fill {{repo}}, {{repo_path}}, {{stack}}, and {{branch}} in every spell from this repo.") + '">' +
    ico("folder", 13) + '<span class="mm-l">' + (mine ? "Active" : "Set Active") + "</span></button></div>";
  html += '<header class="fg-head"><h1>' + esc(r.slug) + "</h1>" +
    (r.description ? '<p class="fg-desc">' + esc(r.description) + "</p>" : "") +
    '<p class="fg-path">' + esc(r.path) + "<br>Last commit " + esc(r.lastCommitDate) + (r.lastCommitSubject ? " · " + esc(r.lastCommitSubject) : "") + "</p>" +
    '<div class="fg-sig"><span class="eq ' + (r.idleDays > 14 ? "warn" : "met") + '">' + ico(r.idleDays > 14 ? "bang" : "check", 12) + "Idle " + r.idleDays + "d</span>" +
    sigChip("Web UI", r.hasUI) + sigChip("Tests", r.hasTests) + sigChip("Agent harness", r.hasAgent) + sigChip("Agent docs", r.hasDocs) +
    (r.stack || []).map(function (s) { return '<span class="eq plain">' + esc(s) + "</span>"; }).join("") + "</div></header>";

  html += '<div class="sec-h"><h2>Recommended casts</h2><span>Top ' + ideas.length + " for this repo</span></div>";
  html += ideas.length ? '<div class="recs">' + ideas.map(function (idea) {
    var sp = byId[idea.promptId], ok = ready(sp, r);
    return '<button type="button" class="rec" data-act="pickspell" data-id="' + esc(sp.id) + '" aria-pressed="' + (sp.id === fs.spell) + '">' +
      '<span class="rec-top"><span class="eyebrow">' + esc(idea.angle) + "</span>" + timeTag(sp) + "</span>" +
      '<span class="rec-t">' + esc(sp.title) + "</span>" +
      '<span class="rec-why">' + esc(idea.why) + "</span>" +
      '<span class="chips">' + '<span class="eq ' + (ok ? "met" : "missing") + '">' + ico(ok ? "check" : "cross", 12) + (ok ? "Ready to cast" : "Setup missing") + "</span>" + equipHtml(sp, r) + "</span></button>";
  }).join("") + "</div>" : '<p class="pk-note">No recommendations were scored for this repo. Pick any spell below.</p>';

  function spellOpt(x) { return '<option value="' + esc(x.id) + '"' + (x.id === fs.spell ? " selected" : "") + ">" + esc(x.title) + " (" + esc(x._tm.short) + ")</option>"; }
  html += '<div class="fg-pick"><label class="eyebrow" for="fgSpell">Or cast any spell</label><select class="select" id="fgSpell">' +
    (HOT ? '<optgroup label="Daily Hotbar">' + HB.map(spellOpt).join("") + "</optgroup>" : "") + JOBS.map(function (job) {
    return '<optgroup label="' + esc(job.n + ". " + job.name) + '">' + job.ids.map(function (id) { return spellOpt(byId[id]); }).join("") + "</optgroup>";
  }).join("") + "</select></div>";

  if (p) {
    var text = scoped(p, r), ok2 = ready(p, r);
    html += '<section class="fg-cast"><div class="fg-bar"><span class="t"><a href="#' + esc(p.id) + '" data-act="open" data-id="' + esc(p.id) + '">' + esc(p.title) + "</a></span>" +
      '<label class="shield"><input type="checkbox" id="fgWrap"' + (fs.wrap ? " checked" : "") + "> Repo scope + New Branch</label></div>" +
      '<div class="fg-eq"><span class="eq ' + (ok2 ? "met" : "missing") + '">' + ico(ok2 ? "check" : "cross", 12) + (ok2 ? "Ready" : "Blocked") + "</span>" + equipHtml(p, r) + costBadge(p) + "</div>" +
      '<pre class="fg-pre" id="fgPre" tabindex="0">' + esc(text) + "</pre>" +
      '<div class="fg-act"><button type="button" class="btn primary" id="fgCopy" data-act="copyscoped">' + ico("copy", 13) + '<span class="lbl">Copy Scoped Prompt</span> <kbd>c</kbd></button>' +
      '<button type="button" class="btn" data-act="copycli">' + ico("term", 13) + '<span class="lbl">pl copy</span></button>' +
      '<span class="chip quiet" style="align-self:center">' + (fs.wrap ? "git checkout -b " + esc(branchName(p.id)) : "Raw prompt, no wrapper") + "</span></div></section>";
  }
  specEl.innerHTML = '<div class="pad forge">' + html + "</div>";
}

/* installed skills */
function skillRows() {
  var terms = words(ks.q), list = skillTerms(terms), html = "";
  SCHOOL_IDS.forEach(function (s) {
    var items = list.filter(function (x) { return sc(x.school) === s; }).sort(function (a, b) { return a.name.localeCompare(b.name); });
    if (!items.length) return;
    html += '<section class="sk-sec"><div class="sk-sec-h">' + sigil(s, 18) + "<h2>" + esc(SCHOOLS[s].short) + "</h2><span>" + items.length + "</span></div>" +
      '<div class="sk-cols"><span class="eyebrow">Skill</span><span class="eyebrow">Use when</span><span class="eyebrow">Not for</span></div>' +
      items.map(function (x) {
        return '<div class="sk' + (x.id === ks.hit ? " hit" : "") + '" id="sk-' + esc(x.id) + '" title="' + esc(x.path) + '"><div><b class="n">' + esc(x.name) + "</b>" + (x.description && x.description !== x.useWhen ? '<span class="d">' + esc(x.description) + "</span>" : "") + "</div>" +
          '<div><span class="k eyebrow">Use when</span>' + esc(x.useWhen || "—") + "</div>" +
          '<div class="nf"><span class="k eyebrow">Not for</span>' + esc(x.notFor || "—") + "</div></div>";
      }).join("") + "</section>";
  });
  return html || '<p class="none" style="padding-left:0">No installed skills match.</p>';
}
function renderSkills() {
  specEl.innerHTML = '<div class="pad skills" style="max-width:1180px"><div class="sk-head"><div><p class="eyebrow">Installed Skills</p><h1>Skills installed on this machine</h1>' +
    '<p class="pk-note" style="margin-top:4px">' + K.length + " skills. The trigger cue says when to reach for one. The boundary says when not to.</p></div>" +
    '<label class="search">' + ico("search", 14) + '<input type="search" id="skillQ" placeholder="Search skills, triggers, boundaries" aria-label="Search installed skills" autocomplete="off" spellcheck="false" value="' + esc(ks.q) + '"><kbd>/</kbd></label></div>' +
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
  else if (act === "repos") go("forge");
  else if (act === "repofilter") { fs.filter = el.getAttribute("data-filter"); var keep = state.pane; ext.index(); if (!narrow.matches) renderForge(); state.pane = keep; }
  else if (act === "pickspell") { fs.spell = el.getAttribute("data-id"); renderForge(); }
  else if (act === "copyscoped") ext.copy();
  else if (act === "copycli") { if (byId[fs.spell]) copyCli(plCopyCli(byId[fs.spell], projSlug(fs.slug)), el); }
  else if (act === "sheetcli") { if (byId[state.id]) copyCli(plCopyCli(byId[state.id], proj.slug), el); }
  else if (act === "setproj") setProject(isActive(repoBy[el.getAttribute("data-slug")] || {}) ? "" : el.getAttribute("data-slug"));
  else if (act === "skill") go("skills/" + el.getAttribute("data-id"));
  else if (act === "lgopen") lgOpen(state.id);
  else if (act === "lgshow") { lg.show[state.id] = !lg.show[state.id]; paintLog(state.id); }
  else if (act === "lgmodel") {
    lgDraft(state.id).model = el.getAttribute("data-v");
    if ($("lgModel")) { $("lgModel").value = lgDraft(state.id).model; $("lgModel").removeAttribute("aria-invalid"); }
    if ($("lgNote")) $("lgNote").focus();
  }
  else if (act === "lgmore") { lg.more[state.id] = 1; paintLog(state.id); }
  else if (act === "lgdel") lgRemove(state.id, el.getAttribute("data-id"));
  else if (act === "lgcli") {
    var cmds = lgUnsavedList(state.id).slice().reverse().map(plLogCli);
    if (cmds.length) copyCli(cmds.join("\n"), el);
  }
};
ext.varsChanged = function () { if (state.tab === "forge") renderForge(); };

/* ---------- pl CLI lines ---------- */
function shq(v) { return '"' + String(v).replace(/[\\"$\x60]/g, "\\$&") + '"'; }
function sharg(v) { return /^[A-Za-z0-9_\/.:@%+=,~-]+$/.test(v) ? v : shq(v); }
/* pl copy applies the project seeds and the spell defaults itself, so only the values that differ ride along as --var. */
function plCopyCli(p, slug) {
  var r = own(projBy, slug || "") ? projBy[slug] : null, out = "pl copy " + p.id + (r && r.path ? " --repo " + sharg(r.path) : "");
  varState(p, slug).list.forEach(function (x) { if (x.value && (x.value !== x.auto || x.src === "client")) out += " --var " + x.v.name + "=" + shq(x.value); });
  return out;
}
function plLogCli(r) {
  return "pl log " + r.spellId + " --verdict " + r.verdict + " --model " + shq(r.model) + (r.repo ? " --repo " + shq(r.repo) : "") + (r.actualMp ? " --mp " + r.actualMp : "") + " --note " + shq(r.note);
}
function copyCli(text, btn) {
  copyText(text, function (ok) { if (ok) { flash(btn); toast("Copied: " + text.split("\n")[0] + (text.indexOf("\n") >= 0 ? " …" : "")); } else toast("Copy blocked"); });
}
ext.incTools = function () {
  return '<button type="button" class="btn x-cli" data-act="sheetcli" aria-label="Copy pl copy CLI" title="Copy the pl copy command for this cast, with --repo and a --var flag for each value you changed">' + ico("term", 13) + '<span class="lbl">pl copy</span></button>';
};

/* ---------- personal cast log (offline: baked receipts + localStorage, no network) ---------- */
PROOF = { by: "in your cast log", none: "no casts logged yet", jump: "Jump to your cast log." };
var LOG_KEY = "grimoire-local-receipts-v1", LOG_MODELS = ["Claude Opus 5.5", "Claude Fable 5.2", "Gemini 4 Neon", "Gemini 4 Carbon"];
var lg = { disk: bare(), local: bare(), open: "", draft: bare(), err: "", more: bare(), show: bare() };
function castDay(v) { v = String(v == null ? "" : v); return /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : ""; }
function cleanCast(r, spellId, disk) {
  if (!r || typeof r !== "object" || !own(VERDICT, r.verdict)) return null;
  var mp = Number(r.actualMp), id = cleanLine(r.id, 48);
  if (!id) return null;
  return { id: id, spellId: spellId, verdict: r.verdict, model: cleanLine(r.model, 60), repo: cleanLine(r.repo, 80), actualMp: isFinite(mp) && mp >= 1 && mp <= 100000 ? Math.round(mp) : 0, note: cleanLine(r.note, 300), date: castDay(r.date), disk: disk };
}
function castSig(r) { return [r.verdict, r.model, r.repo, r.note, r.actualMp].join("|"); }
function saveLocal() {
  var out = {};
  Object.keys(lg.local).forEach(function (id) {
    if (!lg.local[id].length) return;
    out[id] = lg.local[id].map(function (r) {
      var o = { id: r.id, spellId: r.spellId, verdict: r.verdict, model: r.model, note: r.note, date: r.date };
      if (r.repo) o.repo = r.repo;
      if (r.actualMp) o.actualMp = r.actualMp;
      return o;
    });
  });
  save(LOG_KEY, JSON.stringify(out));
}
/* Newest first. Baked and browser receipts share one list, one receipt per id. */
function castsOf(id) {
  return (lg.local[id] || []).concat(lg.disk[id] || []).sort(function (a, b) { return b.date.localeCompare(a.date) || (a.disk ? 1 : 0) - (b.disk ? 1 : 0) || b.id.localeCompare(a.id); });
}
function lgUnsavedList(id) { return castsOf(id).filter(function (r) { return !r.disk; }); }
function recount(id) {
  var list = castsOf(id), s = { hits: 0, partials: 0, misses: 0, total: list.length, lastModel: "", lastDate: "", lastRepo: "" };
  if (!list.length || !byId[id]) { delete RSTATS[id]; return; }
  list.forEach(function (r) { if (r.verdict === "hit") s.hits++; else if (r.verdict === "partial") s.partials++; else s.misses++; });
  s.lastModel = list[0].model; s.lastDate = list[0].date; s.lastRepo = list[0].repo;
  RSTATS[id] = s;
}
(function () {
  var baked = DATA.receipts && typeof DATA.receipts === "object" ? DATA.receipts : {}, stored = loadObj(LOG_KEY), onDisk = bare(), pruned = false;
  Object.keys(baked).forEach(function (id) {
    if (!byId[id] || !Array.isArray(baked[id])) return;
    var seen = bare();
    lg.disk[id] = baked[id].map(function (r) { return cleanCast(r, id, true); }).filter(function (r) { if (!r || seen[r.id]) return false; seen[r.id] = 1; onDisk[r.id] = 1; return true; });
  });
  /* A browser receipt already on disk is dropped: same id, or the same cast persisted with pl log (which mints its own id). */
  Object.keys(stored).forEach(function (id) {
    if (!Array.isArray(stored[id])) return;
    var seen = bare(), sigs = bare();
    (lg.disk[id] || []).forEach(function (r) { var k = castSig(r); sigs[k] = (sigs[k] || 0) + 1; });
    lg.local[id] = stored[id].map(function (r) { return cleanCast(r, id, false); }).filter(function (r) {
      if (!r || seen[r.id]) return false;
      seen[r.id] = 1;
      var k = castSig(r);
      if (onDisk[r.id]) { pruned = true; return false; }
      if (sigs[k] > 0) { sigs[k]--; pruned = true; return false; }
      return true;
    });
  });
  if (pruned) saveLocal();
  Object.keys(lg.disk).concat(Object.keys(lg.local)).forEach(recount);
})();

function projRepo() { var r = activeProj(); return r ? r.repo : ""; }
function lgDraft(id) {
  var d = lg.draft[id] || (lg.draft[id] = { verdict: "hit", model: load("grimoire-receipt-model") || "", repo: projRepo(), repoSet: false, note: "" });
  if (!d.repoSet) d.repo = projRepo();
  return d;
}
/* One line: how many casts, the hit rate, and the last model. */
function lgLine(p) {
  var s = rstat(p.id);
  if (!s) return "0 casts logged";
  return "<b>" + castWord(s.total) + "</b> · " + hitPct(s) + "% hit" + (s.partials ? " · " + s.partials + " partial" : "") + (s.misses ? " · " + s.misses + " miss" : "") +
    (s.lastModel ? " · Last: " + esc(s.lastModel) : "") + (s.lastDate ? " · " + esc(s.lastDate) : "");
}
function lgBtns(p) {
  var open = lg.open === p.id, n = castsOf(p.id).length;
  return (n ? '<button type="button" class="lk" data-act="lgshow" aria-expanded="' + Boolean(lg.show[p.id]) + '" aria-controls="lgList">' + (lg.show[p.id] ? "Hide casts" : "Show casts") + "</button>" : "") +
    '<button type="button" class="btn" data-act="lgopen" aria-expanded="' + open + '" aria-controls="lgFormSlot">' + (open ? "Close" : "+ Log Cast") + "</button>";
}
function lgUnsaved(p) {
  var n = lgUnsavedList(p.id).length;
  if (!n) return "";
  return '<div class="lg-un"><span><b>' + castWord(n) + "</b> " + (n === 1 ? "lives" : "live") + " only in this browser. Run the copied line in a terminal to write " + (n === 1 ? "it" : "them") + " to disk.</span>" +
    '<button type="button" class="btn" id="lgCli" data-act="lgcli" title="Copy one pl log command per browser-only cast">' + ico("term", 13) + '<span class="lbl">Copy pl log CLI</span></button></div>';
}
function lgItem(r) {
  return '<li class="rc"><div class="rc-top"><span class="vd ' + r.verdict + '">' + VERDICT[r.verdict].toUpperCase() + "</span>" + (r.model ? '<span class="chip">' + esc(r.model) + "</span>" : "") +
    (r.repo ? '<span class="chip quiet">' + esc(r.repo) + "</span>" : "") + (r.date ? "<time>" + esc(r.date) + "</time>" : "") +
    (r.disk ? '<span class="rc-tag" title="Baked from the cast log on disk">on disk</span>'
      : '<span class="rc-tag un" title="Stored in this browser. Persist it with pl log.">browser only</span><button type="button" class="lk rc-rm" data-act="lgdel" data-id="' + esc(r.id) + '">Remove</button>') + "</div>" +
    (r.note ? '<p class="rc-note">' + esc(r.note) + "</p>" : "") + "</li>";
}
function lgList(p) {
  var list = castsOf(p.id), show = lg.more[p.id] ? list : list.slice(0, 5);
  if (!list.length || !lg.show[p.id]) return "";
  return '<ul class="rc-list" aria-label="Logged casts">' + show.map(lgItem).join("") + "</ul>" +
    (list.length > show.length ? '<button type="button" class="lk rc-more" data-act="lgmore">Show all ' + castWord(list.length) + "</button>" : "");
}
function lgForm(p) {
  var d = lgDraft(p.id);
  return '<form class="rc-form" id="lgForm" novalidate aria-label="Log a cast">' +
    '<div class="rc-f"><span class="lab" id="lgVdL">How did the cast land?</span><div class="rc-vd" role="radiogroup" aria-labelledby="lgVdL">' + Object.keys(VERDICT).map(function (v) {
      return '<label title="' + VERDICT_HINT[v] + '"><input type="radio" name="verdict" value="' + v + '"' + (d.verdict === v ? " checked" : "") + '><span class="' + v + '">' + VERDICT[v] + "</span></label>";
    }).join("") + "</div></div>" +
    '<div class="lg-2"><div class="rc-f"><label for="lgModel">Model</label><input class="rc-in" id="lgModel" name="model" type="text" maxlength="60" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Which model cast it?" value="' + esc(d.model) + '">' +
    '<div class="chips">' + LOG_MODELS.map(function (m) { return '<button type="button" class="chip" data-act="lgmodel" data-v="' + esc(m) + '">' + esc(m) + "</button>"; }).join("") + "</div></div>" +
    '<div class="rc-f"><label for="lgRepo">Repo <small>optional</small></label><input class="rc-in" id="lgRepo" name="repo" type="text" maxlength="80" list="lgRepos" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Where you cast it" value="' + esc(d.repo) + '">' +
    '<datalist id="lgRepos">' + R.map(function (r) { return '<option value="' + esc(r.slug) + '">'; }).join("") + "</datalist></div></div>" +
    '<div class="rc-f"><label for="lgNote">Note <small id="lgCount">' + d.note.length + ' / 300</small></label><input class="rc-in" id="lgNote" name="note" type="text" maxlength="300" autocomplete="off" placeholder="One line: what it found, fixed, or missed" value="' + esc(d.note) + '"></div>' +
    '<p class="rc-err" id="lgErr" role="alert"' + (lg.err ? "" : " hidden") + ">" + esc(lg.err) + "</p>" +
    '<div class="rc-act"><button type="submit" class="btn primary">Log Cast</button><button type="button" class="btn" data-act="lgopen">Cancel</button>' +
    '<span class="rc-fine">Saved in this browser. Nothing leaves this machine.</span></div></form>';
}
function logPanel(p) {
  return '<section class="rcp" id="castlog" aria-label="Personal Cast Log"><div class="strip"><span class="strip-k">Cast Log</span><span class="strip-m" id="lgSum">' + lgLine(p) + '</span><span class="strip-a" id="lgBtn">' + lgBtns(p) + "</span></div>" +
    '<div id="lgFormSlot">' + (lg.open === p.id ? lgForm(p) : "") + '</div><div id="lgNoteSlot">' + lgUnsaved(p) + '</div><div id="lgList">' + lgList(p) + "</div></section>";
}
/* Repaint everything a new or removed cast touches: the bar, the tier badge, the index mark, and the Proven order. */
function paintLog(id) {
  var p = byId[id];
  if (!p || !onSheet() || state.id !== id) return;
  paintTier();
  if ($("lgBtn")) $("lgBtn").innerHTML = lgBtns(p);
  if ($("lgSum")) $("lgSum").innerHTML = lgLine(p);
  if ($("lgFormSlot")) $("lgFormSlot").innerHTML = lg.open === id ? lgForm(p) : "";
  if ($("lgNoteSlot")) $("lgNoteSlot").innerHTML = lgUnsaved(p);
  if ($("lgList")) $("lgList").innerHTML = lgList(p);
}
function lgError(msg, el) {
  lg.err = msg;
  var box = $("lgErr");
  if (box) { box.textContent = msg; box.hidden = !msg; }
  if (el) { el.setAttribute("aria-invalid", "true"); el.focus(); }
}
function lgOpen(id) {
  if (!byId[id]) return;
  lg.err = "";
  lg.open = lg.open === id ? "" : id;
  paintLog(id);
  var first = lg.open ? $(lgDraft(id).model ? "lgNote" : "lgModel") : specEl.querySelector('#lgBtn [data-act="lgopen"]');
  if (first) first.focus();
  if (lg.open && $("lgForm") && $("lgForm").scrollIntoView) $("lgForm").scrollIntoView({ block: "nearest" });
}
function lgSubmit() {
  var id = state.id, p = byId[id], d = lg.draft[id];
  if (!p || !d) return;
  var model = cleanLine(d.model, 60), repo = cleanLine(d.repo, 80), note = cleanLine(d.note, 300);
  if (!own(VERDICT, d.verdict)) return lgError("Pick a verdict: Hit, Partial, or Miss.");
  if (model.length < 2) return lgError("Name the model that cast it.", $("lgModel"));
  if (note.length < 3) return lgError("Write a one-line note. pl log needs one to write the cast to disk.", $("lgNote"));
  var r = { id: Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 6), spellId: id, verdict: d.verdict, model: model, repo: repo, actualMp: 0, note: note, date: today(), disk: false };
  (lg.local[id] = lg.local[id] || []).unshift(r);
  saveLocal();
  recount(id);
  save("grimoire-receipt-model", model);
  delete lg.draft[id];
  lg.open = "";
  lg.err = "";
  lg.show[id] = 1;
  renderList();
  paintLog(id);
  var x = tierInfo(p), cli = $("lgCli");
  toast("Cast logged · " + x.label + (x.detail ? " · " + x.detail : ""));
  if (cli) cli.focus();
}
function lgRemove(id, rid) {
  if (!lg.local[id]) return;
  lg.local[id] = lg.local[id].filter(function (r) { return r.id !== rid; });
  saveLocal();
  recount(id);
  renderList();
  paintLog(id);
  toast("Cast removed from this browser");
}
ext.proofId = function () { return "castlog"; };
ext.sheetAfter = logPanel;
ext.projChange = function () { if (lg.open && $("lgRepo") && !lgDraft(lg.open).repoSet) $("lgRepo").value = projRepo(); };
specEl.addEventListener("input", function (e) {
  var t = e.target;
  if (!t || !t.name || !t.closest || !t.closest("#lgForm")) return;
  var d = lgDraft(state.id);
  if (t.name === "verdict") { if (t.checked) d.verdict = t.value; }
  else if (own(d, t.name)) d[t.name] = t.value;
  if (t.name === "repo") d.repoSet = true;
  t.removeAttribute("aria-invalid");
  if (t.name === "note" && $("lgCount")) $("lgCount").textContent = t.value.length + " / 300";
  if (lg.err) lgError("");
});
specEl.addEventListener("submit", function (e) { if (e.target && e.target.id === "lgForm") { e.preventDefault(); lgSubmit(); } });
/* Esc inside the form closes the form, not the spell sheet. */
specEl.addEventListener("keydown", function (e) {
  if (e.key !== "Escape" || !e.target.closest || !e.target.closest("#lgForm")) return;
  e.stopPropagation();
  lgOpen(state.id);
});
ext.change = function (t) {
  if (t.id === "fgSpell") { fs.spell = t.value; renderForge(); }
  else if (t.id === "fgWrap") { fs.wrap = t.checked; renderForge(); }
};
$("repoQ").addEventListener("input", function (e) { fs.q = e.target.value; ext.index(); });
specEl.addEventListener("input", function (e) { if (e.target.id === "skillQ") { ks.q = e.target.value; ks.hit = ""; $("skillRows").innerHTML = skillRows(); } });
`;

/** Public edition only: the Challenge / Amendment PR link on every Spell Sheet. */
const PUBLIC_JS = String.raw`
/* ---------- public: propose an amendment ---------- */
var AMEND = typeof DATA.amendBase === "string" ? DATA.amendBase : "";
if (AMEND) ext.sheetMeta = function (p) {
  return '<a class="btn amend" href="' + esc(AMEND + "/" + encodeURIComponent(p.category) + "/" + encodeURIComponent(p.id) + ".md") + '" target="_blank" rel="noopener noreferrer" title="Open a Challenge PR — beat the incumbent on a real benchmark or tie with fewer tokens">' + ico("branch", 13) + "Amend Spell (PR)</a>";
};
`;

/** Verdict vocabulary shared by the public Peer Cast Receipts and the private Personal Cast Log. Emitted before either. */
const RC_SHARED_JS = String.raw`
var VERDICT = { hit: "Hit", partial: "Partial", miss: "Miss" };
var VERDICT_HINT = { hit: "It did what the spell promises.", partial: "Useful, but it needed steering or missed part of the job.", miss: "It did not work." };
function cleanLine(v, max) { return String(v == null ? "" : v).replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, max); }
`;

/** Vote API calls. Emitted only when voting is on, so an edition without voting holds no network call at all. */
const VOTE_JS = String.raw`
/* ---------- live votes (voting on, http only) ---------- */
if (NET) {
  ext.pullVotes = function () {
    try {
      fetch("/api/votes", { headers: { accept: "application/json" } })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) {
          if (!d) return;
          var fresh = Boolean(ext.stats && ext.stats(d));
          if (d.votes && typeof d.votes === "object") mergeVotes(d.votes, "");
          else if (!fresh) return;
          paintVotes();
          if (fresh) paintTier();
        })
        ["catch"](function () {});
    } catch (e) {}
  };
  ext.pushVote = function (id, delta) {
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
  };
}
`;

/** Peer Cast Receipts. Emitted only in the public edition with voting on; every hook is wired only when NET is true. */
const RECEIPT_JS = String.raw`
/* ---------- peer cast receipts (public edition, voting on, http only) ---------- */
var RC_MODELS = ["Claude Opus 5.5", "Claude Fable 5.2", "Gemini 4 Neon", "GPT-5"];
var RC_DAY = 864e5, RC_LOG_KEY = "grimoire-receipts";
var rc = { cache: {}, busy: {}, fail: {}, open: "", draft: {}, sending: false, err: "", more: {}, logged: {} };
try {
  var rcSaved = JSON.parse(load(RC_LOG_KEY) || "{}");
  if (rcSaved && typeof rcSaved === "object") Object.keys(rcSaved).forEach(function (id) { var t = Number(rcSaved[id]); if (byId[id] && t && Date.now() - t < RC_DAY) rc.logged[id] = t; });
} catch (e) {}

function cleanStats(raw) {
  if (!raw || typeof raw !== "object") return null;
  function n(v) { v = Number(v); return isFinite(v) && v > 0 ? Math.floor(v) : 0; }
  var s = { hits: n(raw.hits), partials: n(raw.partials), misses: n(raw.misses), total: 0, mpSum: n(raw.mpSum), mpCount: n(raw.mpCount), lastModel: cleanLine(raw.lastModel, 48), lastDate: /^\d{4}-\d{2}-\d{2}$/.test(raw.lastDate) ? raw.lastDate : "" };
  s.total = s.hits + s.partials + s.misses;
  return s.total ? s : null;
}
function cleanReceipts(list) {
  return (Array.isArray(list) ? list : []).filter(function (r) { return r && typeof r === "object" && VERDICT[r.verdict]; }).map(function (r) {
    var mp = Number(r.actualMp);
    return { verdict: r.verdict, model: cleanLine(r.model, 48), note: cleanLine(r.note, 240), date: /^\d{4}-\d{2}-\d{2}$/.test(r.date) ? r.date : "", actualMp: isFinite(mp) && mp >= 1 && mp <= 5000 ? Math.round(mp) : 0, proofUrl: httpUrl(r.proofUrl) };
  });
}
function setStats(id, raw) { var s = cleanStats(raw); if (s) RSTATS[id] = s; else delete RSTATS[id]; }
function statSig(id) { var s = rstat(id); return s ? s.total + ":" + s.hits + ":" + s.partials : ""; }
function loggedToday(id) { var t = rc.logged[id]; return Boolean(t && Date.now() - t < RC_DAY); }
function markLogged(id) { rc.logged[id] = Date.now(); save(RC_LOG_KEY, JSON.stringify(rc.logged)); }
function sheetIs(id) { return state.tab === "spells" && state.view === "sheet" && state.id === id; }

function rcToggle(p) {
  if (loggedToday(p.id) && rc.open !== p.id) return '<span class="chip buff" title="One receipt per spell per day. Come back tomorrow to log another cast.">' + ico("check", 12) + "Receipt logged today</span>";
  var open = rc.open === p.id;
  return '<button type="button" class="btn" data-act="rcopen" aria-expanded="' + open + '" aria-controls="rcFormSlot">' + (open ? "Close" : "Log Cast Receipt") + "</button>";
}
function rcSummary(p) {
  var s = rstat(p.id);
  if (!s) return '<p class="rc-none">No peer receipts yet. Cast this spell on real work, then log the first hit, partial, or miss.</p>';
  var parts = [["hit", s.hits, s.hits === 1 ? "hit" : "hits"], ["partial", s.partials, s.partials === 1 ? "partial" : "partials"], ["miss", s.misses, s.misses === 1 ? "miss" : "misses"]];
  var said = parts.map(function (x) { return x[1] + " " + x[2]; }).join(", ");
  var avg = s.mpCount ? Math.round(s.mpSum / s.mpCount) : 0;
  return '<div class="rc-sum">' +
    '<div class="rc-fig"><b>' + s.total + "</b><span>" + (s.total === 1 ? "receipt" : "receipts") + "</span></div>" +
    '<div class="rc-fig" title="Full hits only. Partials and misses are counted apart."><b>' + hitPct(s) + "%</b><span>full-hit rate</span></div>" +
    '<div class="rc-mix"><div class="rc-bar" role="img" aria-label="' + said + '">' + parts.filter(function (x) { return x[1]; }).map(function (x) {
      return '<i class="' + x[0] + '" style="flex:' + x[1] + ' 1 0" title="' + x[1] + " " + x[2] + " · " + Math.round(100 * x[1] / s.total) + '%"></i>';
    }).join("") + '</div><div class="rc-leg">' + parts.map(function (x) { return '<span><i class="' + x[0] + '"></i><b>' + x[1] + "</b>" + x[2] + "</span>"; }).join("") + "</div></div>" +
    (avg ? '<div class="rc-fig" title="Mean of the actual MP that ' + s.mpCount + (s.mpCount === 1 ? " caster" : " casters") + ' reported. The spell lists ' + p.mp_cost + ' MP."><b>' + avg + "<small>MP</small></b><span>avg actual · listed " + p.mp_cost + "</span></div>" : "") +
    (s.lastModel || s.lastDate ? '<p class="rc-last">Last cast' + (s.lastModel ? " on <b>" + esc(s.lastModel) + "</b>" : "") + (s.lastDate ? " · " + esc(s.lastDate) : "") + "</p>" : "") + "</div>";
}
function rcItem(r) {
  return '<li class="rc"><div class="rc-top"><span class="vd ' + r.verdict + '">' + VERDICT[r.verdict].toUpperCase() + "</span>" + (r.model ? '<span class="chip">' + esc(r.model) + "</span>" : "") +
    (r.actualMp ? '<span class="rc-mp">' + r.actualMp + " MP</span>" : "") + (r.date ? "<time>" + esc(r.date) + "</time>" : "") +
    (r.proofUrl ? '<a class="lk rc-proof" href="' + esc(r.proofUrl) + '" target="_blank" rel="noopener noreferrer nofollow ugc">Proof ↗</a>' : "") + "</div>" +
    (r.note ? '<p class="rc-note">' + esc(r.note) + "</p>" : "") + "</li>";
}
function rcList(p) {
  var list = rc.cache[p.id], s = rstat(p.id);
  if (!list) {
    if (rc.fail[p.id]) return '<p class="rc-msg">Could not read the receipt ledger. <button type="button" class="lk" data-act="rcretry">Try again</button></p>';
    return s ? '<p class="rc-msg">Reading the ledger…</p>' : "";
  }
  if (!list.length) return "";
  var show = rc.more[p.id] ? list : list.slice(0, 5);
  return '<ul class="rc-list" aria-label="Recent cast receipts">' + show.map(rcItem).join("") + "</ul>" +
    (list.length > show.length ? '<button type="button" class="lk rc-more" data-act="rcmore">Show all ' + list.length + " receipts</button>"
      : s && s.total > list.length ? '<p class="rc-msg">Showing the latest ' + list.length + " of " + s.total + " receipts.</p>" : "");
}
function rcDraft(id) { return rc.draft[id] || (rc.draft[id] = { verdict: "hit", model: load("grimoire-receipt-model") || "", mp: "", note: "", proof: "" }); }
function rcForm(p) {
  var d = rcDraft(p.id);
  return '<form class="rc-form" id="rcForm" novalidate aria-label="Log a cast receipt">' +
    '<div class="rc-f"><span class="lab" id="rcVdL">How did the cast land?</span><div class="rc-vd" role="radiogroup" aria-labelledby="rcVdL">' + Object.keys(VERDICT).map(function (v) {
      return '<label title="' + VERDICT_HINT[v] + '"><input type="radio" name="verdict" value="' + v + '"' + (d.verdict === v ? " checked" : "") + '><span class="' + v + '">' + VERDICT[v] + "</span></label>";
    }).join("") + "</div></div>" +
    '<div class="rc-2"><div class="rc-f"><label for="rcModel">Model</label><input class="rc-in" id="rcModel" name="model" type="text" required minlength="2" maxlength="48" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Which model cast it?" value="' + esc(d.model) + '">' +
    '<div class="chips">' + RC_MODELS.map(function (m) { return '<button type="button" class="chip" data-act="rcmodel" data-v="' + esc(m) + '">' + esc(m) + "</button>"; }).join("") + "</div></div>" +
    '<div class="rc-f"><label for="rcMp">Actual MP <small>optional</small></label><input class="rc-in" id="rcMp" name="mp" type="number" inputmode="numeric" min="1" max="5000" step="1" placeholder="Listed ' + p.mp_cost + '" value="' + esc(d.mp) + '"></div></div>' +
    '<div class="rc-f"><label for="rcNote">Receipt note <small id="rcCount">' + d.note.length + ' / 240</small></label><input class="rc-in" id="rcNote" name="note" type="text" required minlength="8" maxlength="240" autocomplete="off" placeholder="One line: what it found, fixed, or missed" value="' + esc(d.note) + '"></div>' +
    '<div class="rc-f"><label for="rcProof">Proof URL <small>optional · PR, gist, or post</small></label><input class="rc-in" id="rcProof" name="proof" type="url" inputmode="url" maxlength="260" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="https://" value="' + esc(d.proof) + '"></div>' +
    '<p class="rc-err" id="rcErr" role="alert"' + (rc.err ? "" : " hidden") + ">" + esc(rc.err) + "</p>" +
    '<div class="rc-act"><button type="submit" class="btn primary" id="rcSend"' + (rc.sending ? " disabled" : "") + ">" + (rc.sending ? "Logging…" : "Log Receipt") + '</button><button type="button" class="btn" data-act="rcopen">Cancel</button>' +
    '<span class="rc-fine">Public and anonymous. One receipt per spell per day.</span></div></form>';
}
function rcPanel(p) {
  return '<section class="rcp" id="receipts" aria-label="Peer Cast Receipts"><div class="sec-h"><h2>Peer Cast Receipts</h2><span id="rcBtn">' + rcToggle(p) + "</span></div>" +
    '<div id="rcSum">' + rcSummary(p) + '</div><div id="rcFormSlot">' + (rc.open === p.id ? rcForm(p) : "") + '</div><div id="rcList">' + rcList(p) + "</div></section>";
}
function paintReceipts(id) {
  var p = byId[id];
  if (!p || !sheetIs(id)) return;
  paintTier();
  if ($("rcBtn")) $("rcBtn").innerHTML = rcToggle(p);
  if ($("rcSum")) $("rcSum").innerHTML = rcSummary(p);
  if ($("rcList")) $("rcList").innerHTML = rcList(p);
}
function paintForm(id) {
  var p = byId[id], slot = $("rcFormSlot");
  if (!p || !slot || !sheetIs(id)) return;
  slot.innerHTML = rc.open === id ? rcForm(p) : "";
  if ($("rcBtn")) $("rcBtn").innerHTML = rcToggle(p);
}
function loadReceipts(id, force) {
  if (rc.busy[id] || (rc.cache[id] && !force)) return;
  rc.busy[id] = 1;
  delete rc.fail[id];
  function done(d) {
    var was = statSig(id);
    delete rc.busy[id];
    if (d && Array.isArray(d.receipts)) { rc.cache[id] = cleanReceipts(d.receipts); setStats(id, d.stats); }
    else rc.fail[id] = 1;
    if (statSig(id) !== was && state.tab === "spells") renderList();
    paintReceipts(id);
  }
  try {
    fetch("/api/receipts/" + encodeURIComponent(id), { headers: { accept: "application/json" } })
      .then(function (r) { return r.ok ? r.json() : null; })
      ["catch"](function () { return null; })
      .then(done);
  } catch (e) { done(null); }
}
function rcError(msg, el) {
  rc.err = msg;
  var box = $("rcErr");
  if (box) { box.textContent = msg; box.hidden = !msg; }
  if (el) { el.setAttribute("aria-invalid", "true"); el.focus(); }
}
function rcBusy(on) {
  rc.sending = on;
  var b = $("rcSend");
  if (b) { b.disabled = on; b.textContent = on ? "Logging…" : "Log Receipt"; }
}
function sendReceipt() {
  var id = state.id, p = byId[id], d = rc.draft[id];
  if (!p || !d || rc.sending) return;
  var model = cleanLine(d.model, 60), note = cleanLine(d.note, 300), mpRaw = String(d.mp).trim(), proof = String(d.proof).trim(), mp = 0;
  if (!VERDICT[d.verdict]) return rcError("Pick a verdict: Hit, Partial, or Miss.");
  if (model.length < 2 || model.length > 48) return rcError("Name the model that cast it, in 2 to 48 characters.", $("rcModel"));
  if (mpRaw) {
    mp = Number(mpRaw);
    if (!isFinite(mp) || mp < 1 || mp > 5000) return rcError("Actual MP must be a number from 1 to 5000. Leave it blank if you did not measure it.", $("rcMp"));
    mp = Math.round(mp);
  }
  if (note.length < 8 || note.length > 240) return rcError("Write a one-line receipt note of 8 to 240 characters.", $("rcNote"));
  if (proof && !/^https?:\/\/\S+$/i.test(proof)) return rcError("Proof must be a link that starts with https://", $("rcProof"));
  var payload = { verdict: d.verdict, model: model, note: note };
  if (mp) payload.actualMp = mp;
  if (proof) payload.proofUrl = proof;
  rcError("");
  rcBusy(true);
  function done(res) {
    rcBusy(false);
    var out = res.d && typeof res.d === "object" ? res.d : null;
    if (res.status === 201 && out) {
      rc.cache[id] = cleanReceipts(Array.isArray(out.receipts) ? out.receipts : [out.receipt].concat(rc.cache[id] || []));
      setStats(id, out.stats);
      markLogged(id);
      save("grimoire-receipt-model", model);
      delete rc.draft[id];
      if (rc.open === id) rc.open = "";
      if (state.tab === "spells") renderList();
      paintForm(id);
      paintReceipts(id);
      var x = tierInfo(p);
      toast("Receipt logged · " + x.label + (x.detail ? " · " + x.detail : ""));
      return;
    }
    if (res.status === 429) { markLogged(id); if (sheetIs(id) && $("rcBtn")) $("rcBtn").innerHTML = rcToggle(p); }
    rcError(out && typeof out.error === "string" && out.error ? out.error
      : res.status === 429 ? "You already logged a receipt for this spell today."
      : res.status ? "The ledger refused this receipt (" + res.status + "). Try again." : "Could not reach the ledger. Check your connection and try again.");
  }
  try {
    fetch("/api/receipts/" + encodeURIComponent(id), { method: "POST", headers: { "content-type": "application/json", accept: "application/json" }, body: JSON.stringify(payload) })
      .then(function (r) { return r.json().then(function (j) { return { status: r.status, d: j }; }, function () { return { status: r.status, d: null }; }); })
      ["catch"](function () { return { status: 0, d: null }; })
      .then(done);
  } catch (e) { done({ status: 0, d: null }); }
}
function rcOpen(id) {
  rc.err = "";
  rc.open = rc.open === id ? "" : id;
  paintForm(id);
  var first = rc.open ? $(rcDraft(id).model ? "rcNote" : "rcModel") : specEl.querySelector('#rcBtn [data-act="rcopen"]');
  if (first) first.focus();
  if (rc.open && $("rcForm") && $("rcForm").scrollIntoView) $("rcForm").scrollIntoView({ block: "nearest" });
}
if (NET) {
  ext.proofId = function () { return "receipts"; };
  ext.sheetAfter = rcPanel;
  ext.sheetReady = function (p) { loadReceipts(p.id); };
  /* Boot stats ride on the one /api/votes response. A spell whose own receipts already loaded keeps its fresher numbers. */
  ext.stats = function (boot) {
    var all = boot.receiptStats;
    if (!all || typeof all !== "object") return false;
    var next = {};
    Object.keys(all).forEach(function (id) {
      if (!byId[id]) return;
      var s = rc.cache[id] ? RSTATS[id] : cleanStats(all[id]);
      if (s) next[id] = s;
    });
    Object.keys(rc.cache).forEach(function (id) { if (RSTATS[id]) next[id] = RSTATS[id]; });
    RSTATS = next;
    if (sheetIs(state.id) && byId[state.id]) paintReceipts(state.id);
    return true;
  };
  ext.act = function (act, el) {
    var id = state.id;
    if (act === "rcopen") rcOpen(id);
    else if (act === "rcmodel") {
      rcDraft(id).model = el.getAttribute("data-v");
      var m = $("rcModel");
      if (m) { m.value = rcDraft(id).model; m.removeAttribute("aria-invalid"); }
      if ($("rcNote")) $("rcNote").focus();
    }
    else if (act === "rcmore") { rc.more[id] = 1; paintReceipts(id); }
    else if (act === "rcretry") { loadReceipts(id, true); paintReceipts(id); }
  };
  specEl.addEventListener("input", function (e) {
    var t = e.target;
    if (!t || !t.name || !t.closest || !t.closest("#rcForm")) return;
    var d = rcDraft(state.id);
    if (t.name === "verdict") { if (t.checked) d.verdict = t.value; }
    else if (d[t.name] != null) d[t.name] = t.value;
    t.removeAttribute("aria-invalid");
    if (t.name === "note" && $("rcCount")) $("rcCount").textContent = t.value.length + " / 240";
    if (rc.err) rcError("");
  });
  specEl.addEventListener("submit", function (e) { if (e.target && e.target.id === "rcForm") { e.preventDefault(); sendReceipt(); } });
  /* Esc inside the form closes the form, not the spell sheet. */
  specEl.addEventListener("keydown", function (e) {
    if (e.key !== "Escape" || !e.target.closest || !e.target.closest("#rcForm")) return;
    e.stopPropagation();
    rcOpen(state.id);
  });
}
`;

const BOOT_JS = String.raw`
/* ---------- boot ---------- */
paintProj();
if (!P.length) { listEl.innerHTML = '<p class="none">No spells inscribed yet.</p>'; specEl.innerHTML = '<div class="pad"><p class="none">No spells inscribed yet.</p></div>'; renderChrome(); }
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

/**
 * The job buckets the page shows. Every active spell lands in exactly one bucket: a caller's bucket first,
 * then a trailing "More spells" bucket for anything the caller left out, so no spell can go missing.
 */
function resolveJobs(input: GrimoireRenderInput, active: GrimoireSpellItem[], isPrivate: boolean): GrimoireJobBucket[] {
  const ids = new Set(active.map((s) => s.id));
  const placed = new Set<string>();
  const source = input.jobs?.length ? input.jobs : buildJobBuckets(active);
  const jobs: GrimoireJobBucket[] = [];
  for (const j of source) {
    const spellIds = j.spellIds.filter((id) => ids.has(id) && !placed.has(id));
    for (const id of spellIds) placed.add(id);
    if (!spellIds.length) continue;
    jobs.push({
      id: j.id,
      order: j.order,
      label: j.label,
      shortLabel: j.shortLabel,
      hint: j.hint,
      // Spine hints name private repos, so they never reach the public edition.
      ...(isPrivate && j.spines?.length ? { spines: j.spines } : {}),
      spellIds,
    });
  }
  const loose = active.filter((s) => !placed.has(s.id)).map((s) => s.id);
  if (loose.length) {
    jobs.push({
      id: "more" as GrimoireJobBucket["id"],
      order: jobs.length + 1,
      label: "More spells",
      shortLabel: "More",
      hint: "Spells not filed under a job yet.",
      spellIds: loose,
    });
  }
  return jobs;
}

export function renderGrimoireHtml(input: GrimoireRenderInput): string {
  const isPrivate = input.mode === "private";

  // Defence in depth: the public edition drops sealed spells, spine tags, and private context even if a caller passes them.
  const spells: GrimoireSpellItem[] = isPrivate
    ? input.spells
    : input.spells.filter((s) => s.public !== false).map(({ spines: _spines, ...rest }) => rest);
  // Dusty Shelf: archived scrolls stay in the data so #vault and their own #id resolve, but every default surface
  // (jobs, highlight, mages, favorites, counts, noscript) is built from the active set only.
  const active = spells.filter((s) => s.archived !== true);
  const shelved = spells.length - active.length;
  const allIds = new Set(spells.map((s) => s.id));
  const ids = new Set(active.map((s) => s.id));
  // The old encounter map no longer has a screen. Its labels and cues stay as search words only.
  const encounters = input.encounters
    .filter((g) => isPrivate || !g.privateOnly)
    .map((g) => ({
      label: g.label,
      epithet: g.epithet,
      steps: g.steps.filter((s) => ids.has(s.id)).map((s) => ({ id: s.id, cue: s.cue })),
    }))
    .filter((g) => g.steps.length > 0);
  const jobs = resolveJobs(input, active, isPrivate);
  // Daily Hotbar: spells cast every day. With none, the page is the plain job board and no hotbar markup or CSS ships.
  const hotbarCount = active.filter((s) => s.cadence === "hotbar").length;
  const ritualCount = active.length - hotbarCount;
  const hasHotbar = hotbarCount > 0;
  const highlight =input.highlight && ids.has(input.highlight.promptId) ? input.highlight : null;
  const mages = (input.mages ?? [])
    .map((m) => ({ ...m, spellIds: m.spellIds.filter((id) => ids.has(id)) }))
    .filter((m) => m.spellIds.length > 0);
  const favorites = (input.favoriteIds ?? []).filter((id) => ids.has(id));
  const voting = input.votingEnabled === true;
  // Peer Cast Receipts never ship in the private edition, whatever the caller passes.
  const receipts = voting && !isPrivate;
  const repos = isPrivate ? input.repos ?? [] : [];
  const skills = isPrivate ? input.skills ?? [] : [];
  const spines: PinnedSpineProfile[] = isPrivate ? (input.pinnedSpines ?? []).filter((s) => s && s.slug) : [];
  const clients = isPrivate ? [...new Set((input.clientSlugs ?? []).map((c) => String(c).trim()).filter(Boolean))] : [];
  const hasVars = spells.some((s) => (s.variables?.length ?? 0) > 0 || /\{\{\s*[a-zA-Z][a-zA-Z0-9_]*\s*\}\}/.test(s.prompt));
  // The variables panel shows when there is a project to pick or a variable to fill.
  const showProject = repos.length > 0 || spines.length > 0 || hasVars;
  // The context group (spines, other repo, client) is private only.
  const showCtx = spines.length > 0 || repos.length > 0 || clients.length > 0;

  const brand = "Grimoire";
  const data: Record<string, unknown> = {
    mode: input.mode,
    brand: isPrivate ? "Grimoire · Personal" : brand,
    generatedDate: input.generatedDate,
    spells,
    encounters,
    jobs,
    highlight,
    mages,
    favorites,
    voting,
    schools: SCHOOL_META,
    equip: EQUIP_REQ_LABELS,
  };
  if (!isPrivate) data.amendBase = AMEND_BASE_URL;
  if (isPrivate) {
    data.repos = repos.map((r) => ({ ...r, equip: equipStatusMap(r) }));
    data.skills = skills;
    data.spines = spines;
    data.clients = clients;
    // Personal Cast Log: receipts baked from disk. The page merges them with its own localStorage receipts.
    const baked: Record<string, LocalCastReceipt[]> = {};
    for (const [id, list] of Object.entries(input.initialReceipts ?? {})) {
      if (allIds.has(id) && Array.isArray(list) && list.length) baked[id] = list;
    }
    data.receipts = baked;
  }

  const sealedCount = active.filter((s) => s.public === false).length;
  const description = isPrivate
    ? `Private Sanctum edition of Grimoire. ${
        hasHotbar ? `${hotbarCount} on the Daily Hotbar, ${ritualCount} Rare Rituals` : `${active.length} spells in ${jobs.length} jobs`
      }, ${sealedCount} private. Local only.`
    : `${active.length} prompts for coding agents, sorted by the job you are running. Pick a job and copy the right prompt in seconds.`;

  const sorts: Array<[string, string, string]> = [
    ["proven", "Proven", "Crucible-Proven first, then Field-Tested by confidence-adjusted hit rate, then Unverified"],
    ...(voting ? ([["votes", "Most Cast", "Most endorsed first, live community count"]] as Array<[string, string, string]>) : []),
    ["new", "Newest", "Newest first (n)"],
  ];

  const spineGroup = spines.length
    ? `<div class="spines" role="group" aria-label="Business spine"><button type="button" class="spine" data-act="spine" data-slug="" aria-pressed="true" title="No spine. Variables stay as typed.">All</button>${spines
        .map((s) => {
          const fills = Object.keys(s.vars ?? {}).length;
          return `<button type="button" class="spine" data-act="spine" data-slug="${h(s.slug)}" aria-pressed="false" title="${h(
            `${s.label || s.slug}. Fills ${fills} variables in every spell.${s.repoPath ? ` ${s.repoPath}` : ""}`
          )}">${h(s.shortLabel || s.label || s.slug)}</button>`;
        })
        .join("")}</div>`
    : "";
  const repoSelect = repos.length
    ? `<label class="sel" data-on="0" title="${spines.length ? "Any other local repo" : "Active project"}. It fills {{repo}}, {{repo_path}}, {{stack}}, and {{branch}} in every spell.">${
        spines.length ? "" : '<span class="sel-k">Project</span>'
      }<select id="projSel" aria-label="${spines.length ? "Other local repo" : "Active project"}"><option value="">${spines.length ? "Other" : "None"}</option></select></label>`
    : "";
  const clientSelect = clients.length
    ? `<label class="sel" data-on="0" title="Client. Fills {{client_slug}} in every spell."><span class="sel-k">Client</span><select id="clientSel" aria-label="Client"><option value="">None</option>${clients
        .map((c) => `<option value="${h(c)}">${h(c)}</option>`)
        .join("")}</select></label>`
    : "";
  const ctx = showCtx ? `<div class="ctx" role="group" aria-label="Working context">${spineGroup}${repoSelect}${clientSelect}</div>` : "";

  const menuItem = (go: string, ico: string, label: string, tail = "", href = ""): string =>
    href
      ? `<a class="mi" role="menuitem" href="${href}" data-act="menu" data-go="${go}">${icon(ico, 15)}<span class="t">${label}</span>${tail}</a>`
      : `<button type="button" class="mi" role="menuitem" data-act="menu" data-go="${go}">${icon(ico, 15)}<span class="t">${label}</span>${tail}</button>`;
  const menu =
    menuItem("memo", "star", "Memorized", '<b id="memoN">0</b>') +
    menuItem("browse", "list", "Sort &amp; filter all spells", `<b>${active.length}</b>`) +
    (showProject ? menuItem("vars", "braces", "Project variables", '<b class="pv-n" hidden></b><kbd>p</kbd>') : "") +
    "<hr>" +
    (mages.length ? menuItem("mages", "hat", "Hall of Mages", "<kbd>m</kbd>", "#mages") : "") +
    (isPrivate ? menuItem("skills", "rune", "Installed Skills", `<b>${skills.length}</b>`, "#skills") : "") +
    (isPrivate ? menuItem("forge", "anvil", "All Repos", `<b>${repos.length}</b>`, "#forge") : "") +
    (shelved ? menuItem("vault", "shelf", `Dusty Shelf · ${shelved} archived`, "", "#vault") : "") +
    "<hr>" +
    menuItem("theme", "theme", '<span id="themeT">Light theme</span>', "<kbd>t</kbd>") +
    '<p class="menu-keys"><kbd>/</kbd> search · <kbd>j</kbd> <kbd>k</kbd> move · <kbd>c</kbd> copy · <kbd>v</kbd> variables · <kbd>f</kbd> new branch · <kbd>g</kbd> ' +
    (hasHotbar ? "hotbar · <kbd>1</kbd>–<kbd>9</kbd> slots" : "jobs") +
    "</p>";

  const homeName = hasHotbar ? "Daily Hotbar" : "Job board";
  const deckSwitch = hasHotbar
    ? `<div class="deck"><div class="seg" role="group" aria-label="Deck"><button type="button" class="seg-b" data-act="deck" data-deck="hotbar" aria-pressed="true" title="The casts you run every day (g)">Daily Hotbar · <b>${hotbarCount}</b></button><button type="button" class="seg-b" data-act="deck" data-deck="rituals" aria-pressed="false" title="Weekly and monthly spells, filed by job">Rare Rituals · <b>${ritualCount}</b></button></div></div>`
    : "";

  const privateIndex = isPrivate
    ? `<div class="idx" id="idxRepos" hidden>
        <div class="idx-head">
          <label class="search">${icon("search", 14)}<input type="search" id="repoQ" placeholder="Filter repos by name or stack" aria-label="Filter repos" autocomplete="off" autocapitalize="off" spellcheck="false"><kbd>/</kbd></label>
          <div class="pills" id="repoPills" role="group" aria-label="Repo filters"></div>
        </div>
        <nav class="list" id="repoList" aria-label="Local repos"></nav>
        <div class="idx-foot"><span id="repoCount"></span><a class="lk" href="#" data-act="home">${hasHotbar ? "Back to hotbar" : "Back to jobs"}</a></div>
      </div>`
    : "";

  const byId = new Map(active.map((s) => [s.id, s]));
  const noscript = `<noscript><p><b>${h(brand)}</b> needs JavaScript for search, variables, and copy buttons. The spells are listed here by job.</p><ul>${jobs
    .flatMap((j) => j.spellIds.map((id) => `<li><b>${h(byId.get(id)?.title ?? id)}</b> (${h(j.label)}). ${h(byId.get(id)?.purpose ?? "")}</li>`))
    .join("")}</ul></noscript>`;

  return `<!doctype html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${h(isPrivate ? "Grimoire · Personal" : brand)}</title>
<meta name="description" content="${h(description)}">
<meta name="color-scheme" content="dark light">
${isPrivate ? '<meta name="robots" content="noindex,nofollow">' : `<link rel="canonical" href="https://${PUBLIC_HOST}/">`}
<link rel="icon" href="${favicon(isPrivate)}">
<script>try{var t=localStorage.getItem("grimoire-theme");if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t)}catch(e){}</script>
<style>${CORE_CSS}${hasHotbar ? HOTBAR_CSS : ""}${receipts || isPrivate ? RECEIPT_CSS : ""}${isPrivate ? PRIVATE_CSS : ""}</style>
</head>
<body data-mode="${input.mode}" data-tab="spells" data-view="home" data-pane="detail" data-ctx="${showCtx ? 1 : 0}"${hasHotbar ? ' data-deck="hotbar"' : ""}>
${sprite(isPrivate)}
<header class="top">
  <div class="mast">
    <a class="brand" href="#" data-act="home" aria-label="${h(brand)} home: the ${hasHotbar ? "Daily Hotbar" : "job board"}" title="${homeName} (g)">
      ${icon("tome", 20, "brand-mark")}
      <span class="brand-name">${h(brand)}</span>
      ${isPrivate ? '<span class="seal" title="Private Sanctum edition. Local only, never deployed.">Personal</span>' : ""}
    </a>
    ${ctx}
    <div class="mast-r">
      <label class="search">${icon("search", 14)}<input type="search" id="q" placeholder="Search ${active.length} spells${skills.length ? " and skills" : ""}" aria-label="Search spells" autocomplete="off" autocapitalize="off" spellcheck="false"><kbd>/</kbd></label>
      ${
        showProject && !isPrivate
          ? `<button type="button" class="bar-btn" id="projBtn" data-act="projopen" aria-expanded="false" aria-controls="projPanel" title="Variables: fill a {{variable}} once for every spell (p)">${icon("braces", 14)}<span class="w">Variables</span><b class="pv-n" hidden></b></button>`
          : ""
      }
      <button type="button" class="bar-btn" id="guideBtn" data-act="more" aria-haspopup="true" aria-expanded="false" aria-controls="menu" title="More: memorized, sort, variables, mages, shelf, theme">${icon("more", 15)}<span class="w">More</span></button>
    </div>
  </div>
  <div class="menu" id="menu" role="menu" aria-label="More" hidden>${menu}</div>
  ${showProject ? '<div class="pp" id="projPanel" role="dialog" aria-label="Project Variables" hidden></div>' : ""}
</header>
<div class="work">
  <aside class="index" id="index">
    <div class="idx" id="idxSpells">
      ${deckSwitch}
      <div class="idx-bar" id="idxBar" hidden>
        <span class="eyebrow" id="idxBarT">All spells</span>
        <button type="button" class="lk" data-act="jobs" title="${hasHotbar ? "Back to the deck (Esc)" : "Back to the jobs (Esc)"}">${hasHotbar ? "Back to deck" : "Back to jobs"}</button>
        <div class="sorts" id="sorts" role="group" aria-label="Order all spells">
          ${sorts.map(([id, label, title]) => `<button type="button" class="sort" data-act="sort" data-sort="${id}" aria-pressed="false" title="${h(title)}">${label}</button>`).join("")}
        </div>
      </div>
      <nav class="list" id="list" aria-label="${hasHotbar ? "Spells in this deck" : "Spells by job"}"></nav>
      <div class="idx-foot"><span id="count"></span><span class="only-wide" title="Inscribed ${h(input.generatedDate)}"><kbd>j</kbd> <kbd>k</kbd> move · <kbd>c</kbd> copy</span></div>
      ${shelved ? `<a class="idx-vault" id="vaultLk" href="#vault" data-act="vault" title="Archived scrolls. Kept out of the jobs and out of search.">${icon("shelf", 12)}<span>Dusty Shelf · ${shelved} archived</span></a>` : ""}
    </div>
    ${privateIndex}
  </aside>
  <main class="spec" id="spec" tabindex="-1">${noscript}</main>
</div>
<div class="toast" id="toast" role="status" aria-live="polite"></div>
<script id="grimoire-data" type="application/json">${safeJsonForScript(data)}</script>
<script>(function(){${CORE_JS}${receipts || isPrivate ? RC_SHARED_JS : ""}${isPrivate ? PRIVATE_JS : PUBLIC_JS}${voting ? VOTE_JS : ""}${receipts ? RECEIPT_JS : ""}${BOOT_JS}})();</script>
</body>
</html>
`;
}
