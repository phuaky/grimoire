import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

export type SpellSchool =
  | "divination"
  | "purification"
  | "transmutation"
  | "enchantment"
  | "conjuration";

export type CastType = "cantrip" | "sorcery" | "ritual" | "passive" | "summon";

export type ManaReserveTier = "apprentice" | "mage" | "archmage";

export type ManaMode = "burst" | "channeled" | "passive";

export type WardLevel = "read-only" | "plan-first" | "branch-required";

export type SpellScope =
  | "diff"
  | "single-page"
  | "whole-repo"
  | "multi-repo"
  | "workspace";

export type PowerCeiling = "tactical" | "high-leverage" | "breakthrough";

export type ModelIntTier = "any" | "frontier";

export type EquipRequirement =
  | "none"
  | "fresh-branch"
  | "live-browser"
  | "benchmark"
  | "git-history"
  | "session-logs"
  | "agent-docs"
  | "agent-harness"
  | "screenshots"
  | "loom-or-notes"
  | "sample-packet";

export interface SpellStats {
  spell_name?: string;
  school: SpellSchool;
  cast_type: CastType;
  mp_cost: number;
  mp_label: string;
  mana_reserve: ManaReserveTier;
  mana_mode: ManaMode;
  mana_buff?: string;
  ward: WardLevel;
  scope: SpellScope;
  power: PowerCeiling;
  encounters: string[];
  model_int: ModelIntTier;
  requires: EquipRequirement[];
  combos: string[];
  proof_note?: string;
}

export interface SpellCard extends SpellStats {
  id: string;
  title: string;
  category: string;
  purpose: string;
  when_to_use: string;
  best_for: string[];
  tags: string[];
  source: string;
  source_url: string;
  tweet_id: string;
  added: string;
  posted: string;
  date: string;
  ripTier: "deep-rip" | "quick-pass" | "playbook";
  path: string;
  prompt: string;
  notes: string;
  /** `false` means Private Sanctum only — never emitted into public builds. */
  public: boolean;
}

export interface GrimoireSpellItem extends Omit<SpellCard, "path" | "best_for"> {
  best_for?: string[];
  prompt_tokens: number;
  /** Optional proof metrics (from weekly highlight / fx-cache when available) */
  proof_bookmarks?: number;
  proof_views?: number;
  proof_ratio?: number;
}

export interface GrimoireHighlight {
  week: string;
  promptId: string;
  title: string;
  source: string;
  sourceUrl: string;
  why: string;
  engagementLabel?: string;
}

export interface RepoProfile {
  slug: string;
  path: string;
  bucket: "old" | "active";
  lastCommitDate: string;
  idleDays: number;
  lastCommitSubject: string;
  description: string;
  stack: string[];
  hasUI: boolean;
  hasTests: boolean;
  hasAgent: boolean;
  hasDocs: boolean;
  ripIdeas: Array<{
    promptId: string;
    angle: string;
    why: string;
  }>;
}

export interface BoundSkillItem {
  id: string;
  name: string;
  description: string;
  useWhen: string;
  notFor: string;
  school: SpellSchool;
  path: string;
}

export type MageRank = "grand-archmage" | "archmage" | "mage";

export interface GrimoireMage {
  id: string;
  handle: string;
  name: string;
  rank: MageRank;
  title: string;
  primarySchool: SpellSchool;
  schools: SpellSchool[];
  spellIds: string[];
  totalMp: number;
  profileUrl: string;
  portraitUrl: string;
}

export interface EncounterStep {
  id: string;
  cue: string;
  why: string;
}

export interface GrimoireEncounter {
  id: string;
  label: string;
  /** Short evocative RPG encounter name */
  epithet: string;
  /** Plain-English problem statement */
  think: string;
  /** How to pick the first spell vs the second */
  rule: string;
  school: SpellSchool;
  privateOnly?: boolean;
  steps: EncounterStep[];
}

export const SCHOOL_META: Record<
  SpellSchool,
  { label: string; tagline: string; short: string; order: number }
> = {
  divination: {
    label: "Divination",
    tagline: "Scry hidden bugs, race conditions, and wasted turns",
    short: "Audits & Bug Hunts",
    order: 1,
  },
  purification: {
    label: "Purification",
    tagline: "Burn dead code, bloated rules, and unnecessary layers",
    short: "Cut Bloat & Delete",
    order: 2,
  },
  transmutation: {
    label: "Transmutation",
    tagline: "Reshape architecture, runtime speed, UI taste, and deliverables",
    short: "Refactors, UI & Speed",
    order: 3,
  },
  enchantment: {
    label: "Enchantment",
    tagline: "Passive runes and mana buffs engraved into your agent setup",
    short: "Passive Rules & Mana",
    order: 4,
  },
  conjuration: {
    label: "Conjuration",
    tagline: "Summon swarms, persistent bots, mockups, and launch films",
    short: "Swarms, Bots & Media",
    order: 5,
  },
};

export const MANA_RESERVE_TIERS: Array<{
  id: ManaReserveTier;
  label: string;
  maxMp: number;
  planHint: string;
  desc: string;
}> = [
  {
    id: "apprentice",
    label: "Apprentice",
    maxMp: 60,
    planHint: "Free / Quick Window",
    desc: "Cantrips, passives, and tight single-pass checks (<= 60 MP)",
  },
  {
    id: "mage",
    label: "Mage",
    maxMp: 250,
    planHint: "Pro / Standard Session",
    desc: "Focused audits, UI passes, and scoped refactors (<= 250 MP)",
  },
  {
    id: "archmage",
    label: "Archmage",
    maxMp: 1000,
    planHint: "Max / Ultra / 200K+ Ctx",
    desc: "Full-repo rituals, swarms, ablation evals, and Mana Overflow burns",
  },
];

export const EQUIP_REQ_LABELS: Record<EquipRequirement, { label: string; hint: string }> = {
  none: { label: "No catalysts", hint: "Cast anywhere with zero setup" },
  "fresh-branch": { label: "Fresh Git Branch", hint: "Isolate edits behind a Branch Shield" },
  "live-browser": { label: "Live Browser / Web UI", hint: "App runs in Chrome for real-viewport checks" },
  benchmark: { label: "Runnable Benchmark", hint: "Needs a measurable test or speed harness" },
  "git-history": { label: "Git History", hint: "Reads past commits to spot patterns" },
  "session-logs": { label: "Agent Session Logs", hint: "Reads recent Claude/Codex transcripts" },
  "agent-docs": { label: "AGENTS.md / CLAUDE.md", hint: "Repo has agent instruction or skill files" },
  "agent-harness": { label: "Agent / MCP Harness", hint: "Repo runs prompts, tools, or MCP servers" },
  screenshots: { label: "9–12 Screenshots", hint: "Needs captured app stills or product photos" },
  "loom-or-notes": { label: "Recording / Call Notes", hint: "Needs a client walkthrough or discovery notes" },
  "sample-packet": { label: "Real Client Samples", hint: "Needs anonymized or live client documents" },
};

export const PUBLIC_SEED_BATCH_DATE = "2026-11-28";

export const DEEP_RIP_IDS = new Set([
  "messy-repo-deep-rip",
  "senior-designer-ui-audit",
  "accountable-repo-owner",
  "agent-harness-efficiency",
  "agent-friendly-refactor",
  "new-tool-codebase-audit",
  "weekly-harsh-1on1",
  "mockup-first-web-design",
  "pure-code-motion-video",
  "launch-video-template",
  "reverse-ambitious-prompt",
  "mcp-safety-tasks-audit",
  "canonical-id-bug-hunt",
  "prose-to-code-ablation-audit",
  "hillclimb-audit",
  "cracked-friend-10x-speed",
  "implicit-state-machines-tla",
  "verification-first-rewrite",
]);

export const QUICK_PASS_IDS = new Set([
  "could-this-be-simpler",
  "codebase-ownership-unlock",
  "repo-navigability-retro",
  "prompt-antipattern-audit",
  "anti-wall-of-text-html",
  "orwell-writing-rules",
  "four-line-opening-contract",
  "google-ai-plan-perks-audit",
  "ambitious-prompt-history-audit",
]);

export function classifyRipTier(id: string): "deep-rip" | "quick-pass" | "playbook" {
  if (DEEP_RIP_IDS.has(id)) return "deep-rip";
  if (QUICK_PASS_IDS.has(id)) return "quick-pass";
  return "playbook";
}

/** UTC date (YYYY-MM-DD) an X post was created, decoded from its Snowflake ID. */
export function tweetDateFromId(tweetId: string | undefined): string {
  if (!tweetId || !/^\d{15,}$/.test(tweetId)) return "";
  const posted = new Date(Number((BigInt(tweetId) >> 22n) + 1288834974657n));
  return Number.isNaN(posted.getTime()) ? "" : posted.toISOString().slice(0, 10);
}

/** Date that ranks a prompt in "Newest". */
export function publicSortDate(added: string, posted: string): string {
  if (added > PUBLIC_SEED_BATCH_DATE) return posted > added ? posted : added;
  return posted || added;
}

export const GRIMOIRE_ENCOUNTERS: GrimoireEncounter[] = [
  {
    id: "cut-bloat",
    label: "Cut bloat",
    epithet: "Bloat & Dead Code",
    think: "This repo or diff is heavy. Delete what it does not need and make it direct.",
    rule: "Cast 01 right after any draft or PR (5 MP). For a whole repo, raise a Branch Shield and cast 02.",
    school: "purification",
    steps: [
      { id: "could-this-be-simpler", cue: "Any plan or diff", why: "5 MP cantrip. Paste after a plan, PR, or draft to cut abstractions and edge-case bloat." },
      { id: "messy-repo-deep-rip", cue: "Whole repo", why: "600 MP purification ritual. Deletes dead code first, simplifies second, runs Chrome and fixes sure bugs." },
      { id: "cracked-friend-10x-speed", cue: "Need 5x–10x speed", why: "1-sentence bluff with 300 MP depth. Anchors the agent to a 10x existence proof to force algorithmic wins." },
      { id: "codebase-ownership-unlock", cue: "Timid agent", why: "Passive rune. Engraved in AGENTS.md so the model merges duplicates instead of bolting on layers." },
      { id: "accountable-repo-owner", cue: "Process mess", why: "31-point owner sweep for scattered docs, flaky checks, and agent friction." },
      { id: "prompt-antipattern-audit", cue: "Bloated rules", why: "Audits CLAUDE.md and skills, tagging rules KEEP / REWRITE / MOVE / DELETE before touching files." },
      { id: "prose-to-code-ablation-audit", cue: "Prove what to cut", why: "Turns enforceable prose into lints/tests, then runs a blinded A/B/C ablation to prune non-earning docs." },
      { id: "corporate-raider-hit-piece", cue: "Sunk-cost pride", why: "Read-only corporate raider audit: writes a ruthless hit piece on your own past work and a day-one turnaround list." },
      { id: "agent-harness-efficiency", cue: "Runs burn too much MP", why: "Maps your agent harness and cuts price-weighted token cost per completed task without quality loss." },
    ],
  },
  {
    id: "find-bugs",
    label: "Find real bugs",
    epithet: "Hidden Bugs & Fragile State",
    think: "Give me a ruthless audit. Expose what is broken, racy, or silently fragile.",
    rule: "01 and 02 hunt specific bug classes and prove hits with a script or path checker. 03 stops repeat bugs forever.",
    school: "divination",
    steps: [
      { id: "canonical-id-bug-hunt", cue: "Before shipping", why: "Finds objects matched by fragile display names instead of stable canonical IDs and writes repro scripts." },
      { id: "implicit-state-machines-tla", cue: "Stateful / async flows", why: "Extracts hidden state machines from scattered booleans and model-checks impossible states and races." },
      { id: "blast-radius-bug-triage", cue: "User hit a bug", why: "Checks support & error prevalence first, root-causes in code, proposes a tested fix, and drafts the owner handoff." },
      { id: "feedback-top5-workers", cue: "Scattered complaints", why: "Sweeps support, reviews, and errors into a ranked top-5 issue list and fires up one worker per approved issue." },
      { id: "reviewer-mock-rehearsal", cue: "Before a big review", why: "Mines a reviewer's past comments to predict what they will flag on your diff or proposal before the real meeting." },
      { id: "agent-friendly-refactor", cue: "Same mistake again", why: "Mines git history and sessions for repeat pitfalls, then locks them out with types, lints, and tests." },
      { id: "messy-repo-deep-rip", cue: "Broad sweep", why: "Audits the whole repo with the app open in Chrome, fixing high-confidence bugs and listing the rest." },
      { id: "weekly-harsh-1on1", cue: "Review my week", why: "Read-only tech-lead audit of 7 days of git commits and sessions: velocity vs busywork and landmines." },
      { id: "repo-navigability-retro", cue: "Sessions feel slow", why: "Reads your last 10 sessions to spot where agents burned turns hunting context or hitting stale docs." },
      { id: "mcp-safety-tasks-audit", cue: "You run MCP servers", why: "Read-only safety check for unconfirmed destructive MCP tools, blocking tools, and broken async tasks." },
    ],
  },
  {
    id: "fix-ui",
    label: "Fix the UI",
    epithet: "Rough UI & Dense Screens",
    think: "The interface works, but feels cramped, generic, or misaligned.",
    rule: "Have a live app? Cast 01. Redesigning from scratch? Cast 02 first so the agent does not code blind. 03 fixes one dense page.",
    school: "transmutation",
    steps: [
      { id: "senior-designer-ui-audit", cue: "Existing app", why: "Walks desktop, tablet, and phone paths in a real browser to fix layout bugs and elevate visual taste." },
      { id: "mockup-first-web-design", cue: "New or redesign", why: "Generates visual mockups for approval first, then builds and diffs real screenshots against the design." },
      { id: "anti-wall-of-text-html", cue: "One dense page", why: "Restructures a dense HTML report into diagrams, 3–5 item groups, and toggles verified at 375px." },
      { id: "could-this-be-simpler", cue: "After any UI draft", why: "5 MP cantrip to strip extra boxes, controls, and chrome before shipping." },
    ],
  },
  {
    id: "burn-tokens",
    label: "Burn spare tokens",
    epithet: "Mana Overflow (Before Reset)",
    think: "My mana bar is full before quota resets. Dump it into a high-upside ritual.",
    rule: "No metric yet? Cast 01 on an idle repo. Want an autonomous loop? Cast 02 before building one so you do not waste a swarm.",
    school: "conjuration",
    steps: [
      { id: "messy-repo-deep-rip", cue: "No metric, old repo", why: "The flagship Mana Overflow ritual. Point at an older repo on a fresh branch and let it rip." },
      { id: "hillclimb-audit", cue: "Want an eval loop", why: "Read-only 5-gate audit deciding where hillclimbing/RL truly applies and outputting an oracle spec." },
      { id: "bounded-scoreboard-swarm", cue: "Have a scoreboard", why: "Summons 1 bounded wave of 3–5 parallel workers tied to a real scoreboard without runaway loops." },
      { id: "verification-first-rewrite", cue: "Patching keeps failing", why: "Writes the executable acceptance oracle and traffic replay first, then rebuilds the module net-new against it." },
      { id: "cracked-friend-10x-speed", cue: "Hot path feels maxed", why: "Give it a benchmark and let it hunt algorithmic and allocation breakthroughs for a 5x–10x speedup." },
      { id: "new-tool-codebase-audit", cue: "New model dropped", why: "Researches a new release and maps the top 3 concrete upgrades onto your repo." },
      { id: "reverse-ambitious-prompt", cue: "No target in mind", why: "Uses your full project history to surface 3 high-upside breakthroughs you are overlooking." },
      { id: "currier-speed-magic-words-audit", cue: "Moving too slow?", why: "Audits repos, deal logs, and copy against NFX's 8-day speed bar, zero market risk, and upstream magic words." },
      { id: "google-ai-plan-perks-audit", cue: "Unused AI perks", why: "Finds hidden Mana Flasks (credits, GPUs, tools) in top-tier subscriptions and maps them to repos." },
    ],
  },
  {
    id: "tune-harness",
    label: "Tune the harness",
    epithet: "Mana Drain & Babysitting",
    think: "I keep approving tiny steps and repeating corrections. Upgrade the rig itself.",
    rule: "01 costs four lines per task and cuts 30% miscasts. 02 upgrades your multi-agent topology. 05 cuts raw token cost.",
    school: "enchantment",
    steps: [
      { id: "four-line-opening-contract", cue: "Every task", why: "Passive opener: source of truth, target slot, pass bar, stop gate. Kills micro-approval ping-pong." },
      { id: "opus-fable-advisor-tree", cue: "Rework agent tree", why: "Wires a main builder, read-only search/test specialists, and a frontier advisor at key gates." },
      { id: "ambitious-prompt-history-audit", cue: "Am I micromanaging?", why: "Clusters your real prompt history to catch cramped instructions and rewrite them to high ambition." },
      { id: "transcript-to-operator-audit", cue: "Operator podcast", why: "Compiles any founder or investor transcript into a self-contained failure-mode and PDI diagnostic prompt." },
      { id: "agent-friendly-refactor", cue: "Same fix twice", why: "Converts recurring agent mistakes into hard types, lints, and tests so you stop repeating yourself." },
      { id: "agent-harness-efficiency", cue: "High token burn", why: "Cuts price-weighted token cost per completed task via prompt caching, tool pruning, and compaction." },
      { id: "second-brain-conflict-rules", cue: "Context drift", why: "Passive rune: agent reads company + personal notes first and quotes any contradiction before editing." },
      { id: "lighten-cognitive-load", cue: "Too many threads", why: "Proposes systems, routines, and subagents that keep output high while slashing mental overhead." },
      { id: "lead-agent-decision-queue", cue: "Give an agent a job", why: "Assigns one standing area owner that proposes top 5 opportunities and reports only via a prioritized yes/no queue." },
      { id: "chief-of-staff-bootstrap", cue: "New persistent bot", why: "Makes a bot draft its own charter, prompt, and minimal org chart instead of over-engineering upfront." },
    ],
  },
  {
    id: "demos-docs",
    label: "Demos and docs",
    epithet: "Demos, Articles & Scrolls",
    think: "I need to show the work: a launch reel, X article, landing copy, or client memo.",
    rule: "Writing anything? Equip 01 first. Then pick by artifact: 02–03 for video, 04 for an X article, 05–07 for client work.",
    school: "transmutation",
    steps: [
      { id: "orwell-writing-rules", cue: "Any writing", why: "Passive writing enchantment: 6 anti-slop rules for crisp READMEs, proposals, and outbound." },
      { id: "launch-video-template", cue: "Launch reel", why: "Beat-synced keynote film in one HTML file from 9–12 screenshots, with 4 approval stills first." },
      { id: "pure-code-motion-video", cue: "Motion explainer", why: "1080p 60fps GSAP + Three.js motion film rendered in code with storyboard and visual critic gates." },
      { id: "viral-x-article-workflow", cue: "Long-form X article", why: "7-step workflow pairing title, thumbnail, early payoff, and proof into a save-worthy post." },
      { id: "offer-and-ad-copy-pipeline", cue: "Landing page / ads", why: "Mines real customer language to write direct-response, proof-heavy, and agitation copy without slop." },
      { id: "client-loom-to-skill", cue: "Client recording", why: "Turns a 5-min client Loom into a numbered SOP, audit-optimize-automate table, and starter spec." },
      { id: "methodology-appendix", cue: "Data-backed memo", why: "Appends verbatim queries, derivation math, rebuild commands, and known gaps for 100% reproducibility." },
    ],
  },
];

export function encounterPlays(
  prompts: Array<{ id: string; ripTier: string; purpose: string }>,
  includePrivate = false,
  extraEncounters: GrimoireEncounter[] = []
): GrimoireEncounter[] {
  const ids = new Set(prompts.map((p) => p.id));
  const homed = new Set<string>();
  const allEncounters = [...GRIMOIRE_ENCOUNTERS, ...extraEncounters];
  const goals = allEncounters
    .filter((g) => includePrivate || !g.privateOnly)
    .map((g) => ({ ...g, steps: g.steps.filter((s) => ids.has(s.id)) }))
    .filter((g) => g.steps.length);
  for (const g of goals) for (const s of g.steps) homed.add(s.id);
  const unfiled = prompts.filter((p) => !homed.has(p.id));
  if (unfiled.length) {
    goals.push({
      id: "more",
      label: "More spells",
      epithet: "Unfiled Scrolls",
      think: "Spells not yet assigned to an encounter.",
      rule: "",
      school: "divination",
      steps: unfiled.map((p) => ({ id: p.id, cue: p.ripTier, why: p.purpose })),
    });
  }
  return goals;
}

export const PUBLIC_FORBIDDEN_PATTERNS: Array<{ name: string; re: RegExp }> = [
  { name: "macos-home-path", re: /\/Users\/[a-z0-9._-]+\//i },
  { name: "linux-home-path", re: /\/home\/[a-z0-9._-]+\//i },
  { name: "windows-home-path", re: /C:\\Users\\[a-z0-9._-]+\\/i },
  { name: "private-flag", re: /^public:\s*false\b/m },
  { name: "private-sanctum-ui", re: /Private Sanctum|Repo Forge|Bound Skills/ },
];

export function sanitizePublicText(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

export function sanitizePublicSource(source: string): string {
  return sanitizePublicText(source) || "Operator Playbook";
}

export function sanitizePublicTags(tags: string[]): string[] {
  return tags.map((t) => t.trim()).filter(Boolean);
}

export function assertPublicClean(
  text: string,
  extraPatterns: Array<{ name: string; re: RegExp }> = []
): void {
  const hits: string[] = [];
  for (const { name, re } of [...PUBLIC_FORBIDDEN_PATTERNS, ...extraPatterns]) {
    const m = text.match(re);
    if (m) hits.push(`${name} (${m[0]})`);
  }
  if (hits.length) {
    throw new Error(`Public Grimoire failed privacy check — forbidden tokens found: ${hits.join(", ")}`);
  }
}

export function parseFrontmatter(raw: string): { meta: Record<string, unknown>; body: string } {
  if (!raw.startsWith("---\n")) return { meta: {}, body: raw };
  const end = raw.indexOf("\n---", 4);
  if (end === -1) return { meta: {}, body: raw };
  const header = raw.slice(4, end);
  const body = raw.slice(end + 4).replace(/^\r?\n/, "");
  const meta: Record<string, unknown> = {};
  const lines = header.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^\s/.test(line)) continue;
    const idx = line.indexOf(":");
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim();
    const valRaw = line.slice(idx + 1).trim();
    if (!key) continue;
    if (valRaw === ">" || valRaw === "|" || valRaw === ">-" || valRaw === "|-") {
      const blockLines: string[] = [];
      while (i + 1 < lines.length && (/^\s+/.test(lines[i + 1]) || lines[i + 1].trim() === "")) {
        i++;
        blockLines.push(lines[i].trim());
      }
      meta[key] = blockLines.filter(Boolean).join(valRaw.startsWith("|") ? "\n" : " ").trim();
      continue;
    }
    if (valRaw.startsWith("[") || valRaw.startsWith('"')) {
      try {
        meta[key] = JSON.parse(valRaw);
        continue;
      } catch {
        // fall through
      }
    }
    if (valRaw === "true" || valRaw === "false") {
      meta[key] = valRaw === "true";
      continue;
    }
    if (/^\d+(\.\d+)?$/.test(valRaw)) {
      meta[key] = Number(valRaw);
      continue;
    }
    meta[key] = valRaw.replace(/^['"]|['"]$/g, "");
  }
  return { meta, body };
}

export function extractSections(body: string): { prompt: string; notes: string } {
  const promptHeader = /^##\s+Prompt\s*$/m;
  const notesHeader = /^##\s+Notes\s*$/m;
  const pm = promptHeader.exec(body);
  if (!pm) return { prompt: body.trim(), notes: "" };
  const afterPrompt = body.slice(pm.index + pm[0].length);
  const nm = notesHeader.exec(afterPrompt);
  if (!nm) return { prompt: afterPrompt.trim(), notes: "" };
  return {
    prompt: afterPrompt.slice(0, nm.index).trim(),
    notes: afterPrompt.slice(nm.index + nm[0].length).trim(),
  };
}

export function defaultSpellStats(id: string, category: string, ripTier: "deep-rip" | "quick-pass" | "playbook"): SpellStats {
  const schoolByCat: Record<string, SpellSchool> = {
    "audit-and-review": "divination",
    "build-and-plan": "transmutation",
    "demos-and-visuals": "conjuration",
    "sales-and-clients": "transmutation",
    "thinking-and-strategy": "divination",
    "writing-and-comms": "enchantment",
  };
  const mp = ripTier === "deep-rip" ? 300 : ripTier === "quick-pass" ? 25 : 100;
  return {
    school: schoolByCat[category] || "divination",
    cast_type: ripTier === "deep-rip" ? "ritual" : ripTier === "quick-pass" ? "cantrip" : "sorcery",
    mp_cost: mp,
    mp_label: ripTier === "deep-rip" ? `${mp} MP · 20–45m` : ripTier === "quick-pass" ? `${mp} MP · 2–5m` : `${mp} MP · 10–20m`,
    mana_reserve: mp <= 60 ? "apprentice" : mp <= 250 ? "mage" : "archmage",
    mana_mode: ripTier === "deep-rip" ? "channeled" : "burst",
    ward: ripTier === "deep-rip" ? "branch-required" : "read-only",
    scope: ripTier === "deep-rip" ? "whole-repo" : "diff",
    power: ripTier === "deep-rip" ? "high-leverage" : "tactical",
    encounters: [],
    model_int: mp >= 150 ? "frontier" : "any",
    requires: ripTier === "deep-rip" ? ["fresh-branch"] : ["none"],
    combos: [],
  };
}

export function loadSpellsFromDir(spellsDir: string): SpellCard[] {
  if (!existsSync(spellsDir)) return [];
  const cards: SpellCard[] = [];
  const categories = readdirSync(spellsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith("."))
    .map((d) => d.name)
    .sort();

  for (const cat of categories) {
    const catDir = join(spellsDir, cat);
    const files = readdirSync(catDir)
      .filter((f) => f.endsWith(".md"))
      .sort();
    for (const file of files) {
      const fullPath = join(catDir, file);
      const raw = readFileSync(fullPath, "utf8");
      const { meta, body } = parseFrontmatter(raw);
      const { prompt, notes } = extractSections(body);
      const id = String(meta.id || file.replace(/\.md$/, ""));
      const category = String(meta.category || cat);
      const ripTier = classifyRipTier(id);
      const fallback = defaultSpellStats(id, category, ripTier);
      const added = /^\d{4}-\d{2}-\d{2}$/.test(String(meta.added || "")) ? String(meta.added) : "";
      const tweetId = String(meta.tweet_id || "");
      const posted = tweetDateFromId(tweetId);
      const mpCost = typeof meta.mp_cost === "number" ? meta.mp_cost : fallback.mp_cost;

      cards.push({
        id,
        title: String(meta.title || id),
        category,
        purpose: String(meta.purpose || ""),
        when_to_use: String(meta.when_to_use || ""),
        best_for: Array.isArray(meta.best_for) ? meta.best_for.map(String) : [],
        tags: Array.isArray(meta.tags) ? meta.tags.map(String) : [],
        source: String(meta.source || ""),
        source_url: String(meta.source_url || ""),
        tweet_id: tweetId,
        added,
        posted,
        date: publicSortDate(added, posted),
        ripTier,
        path: fullPath,
        prompt,
        notes,
        public: meta.public !== false,
        spell_name: meta.spell_name ? String(meta.spell_name) : undefined,
        school: (meta.school as SpellSchool) || fallback.school,
        cast_type: (meta.cast_type as CastType) || fallback.cast_type,
        mp_cost: mpCost,
        mp_label: meta.mp_label ? String(meta.mp_label) : fallback.mp_label,
        mana_reserve: (meta.mana_reserve as ManaReserveTier) || fallback.mana_reserve,
        mana_mode: (meta.mana_mode as ManaMode) || fallback.mana_mode,
        mana_buff: meta.mana_buff ? String(meta.mana_buff) : undefined,
        ward: (meta.ward as WardLevel) || fallback.ward,
        scope: (meta.scope as SpellScope) || fallback.scope,
        power: (meta.power as PowerCeiling) || fallback.power,
        encounters: Array.isArray(meta.encounters) ? meta.encounters.map(String) : fallback.encounters,
        model_int: (meta.model_int as ModelIntTier) || fallback.model_int,
        requires: Array.isArray(meta.requires) ? (meta.requires.map(String) as EquipRequirement[]) : fallback.requires,
        combos: Array.isArray(meta.combos) ? meta.combos.map(String) : fallback.combos,
        proof_note: meta.proof_note ? String(meta.proof_note) : undefined,
      });
    }
  }
  return cards;
}

export function sanitizeSpellForPublic(card: SpellCard): GrimoireSpellItem {
  const prompt = card.prompt.trim();
  return {
    id: card.id,
    title: card.title,
    category: card.category,
    purpose: sanitizePublicText(card.purpose),
    when_to_use: sanitizePublicText(card.when_to_use),
    tags: sanitizePublicTags(card.tags),
    source: sanitizePublicSource(card.source),
    source_url: card.source_url,
    tweet_id: card.tweet_id,
    added: card.added,
    posted: card.posted,
    date: card.date,
    ripTier: card.ripTier,
    prompt,
    prompt_tokens: Math.max(1, Math.round(prompt.length / 4)),
    notes: sanitizePublicText(card.notes),
    public: true,
    spell_name: card.spell_name,
    school: card.school,
    cast_type: card.cast_type,
    mp_cost: card.mp_cost,
    mp_label: card.mp_label,
    mana_reserve: card.mana_reserve,
    mana_mode: card.mana_mode,
    mana_buff: card.mana_buff,
    ward: card.ward,
    scope: card.scope,
    power: card.power,
    encounters: card.encounters.filter((e) => e !== "client-delivery"),
    model_int: card.model_int,
    requires: card.requires,
    combos: card.combos,
    proof_note: card.proof_note ? sanitizePublicText(card.proof_note) : undefined,
  };
}

export function spellForPrivate(card: SpellCard): GrimoireSpellItem {
  const prompt = card.prompt.trim();
  return {
    id: card.id,
    title: card.title,
    category: card.category,
    purpose: card.purpose,
    when_to_use: card.when_to_use,
    best_for: card.best_for,
    tags: card.tags,
    source: card.source,
    source_url: card.source_url,
    tweet_id: card.tweet_id,
    added: card.added,
    posted: card.posted,
    date: card.date,
    ripTier: card.ripTier,
    prompt,
    prompt_tokens: Math.max(1, Math.round(prompt.length / 4)),
    notes: card.notes,
    public: card.public,
    spell_name: card.spell_name,
    school: card.school,
    cast_type: card.cast_type,
    mp_cost: card.mp_cost,
    mp_label: card.mp_label,
    mana_reserve: card.mana_reserve,
    mana_mode: card.mana_mode,
    mana_buff: card.mana_buff,
    ward: card.ward,
    scope: card.scope,
    power: card.power,
    encounters: card.encounters,
    model_int: card.model_int,
    requires: card.requires,
    combos: card.combos,
    proof_note: card.proof_note,
  };
}

export function safeJsonForScript(obj: unknown): string {
  return JSON.stringify(obj)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026");
}

export interface GrimoireRenderInput {
  mode: "public" | "private";
  generatedDate: string;
  spells: GrimoireSpellItem[];
  encounters: GrimoireEncounter[];
  highlight?: GrimoireHighlight | null;
  /** Hall of Mages & Archmages roster (derived from spell provenance) */
  mages?: GrimoireMage[];
  /** Curated Keeper favorites pinned by default */
  favoriteIds?: string[];
  /** When true, enables live community voting against /api/votes and /api/vote/:id */
  votingEnabled?: boolean;
  /** Private Sanctum edition only: local git repos with Equip-Check + Mana-Overflow matcher */
  repos?: RepoProfile[];
  /** Private Sanctum edition only: installed local skills unified alongside spells */
  skills?: BoundSkillItem[];
}

const MAGE_PROFILES: Record<
  string,
  { handle: string; name: string; titleOverride?: string; rankOverride?: MageRank; deprioritize?: boolean }
> = {
  // Grand Archmage & Archmages: earned explicitly by real builders who originate spells.
  tobi: { handle: "@tobi", name: "Tobi Lutke", rankOverride: "grand-archmage" },
  poteto: { handle: "@poteto", name: "Lauren", rankOverride: "archmage" },
  brian_armstrong: { handle: "@brian_armstrong", name: "Brian Armstrong", rankOverride: "archmage" },
  dhh: { handle: "@dhh", name: "DHH", rankOverride: "archmage" },
  kuanyu: { handle: "@kuanyu", name: "phuaky", rankOverride: "archmage", titleOverride: "Grimoire Keeper" },

  // Builder Mages (originators & practitioners)
  garrytan: { handle: "@garrytan", name: "Garry Tan" },
  ericzakariasson: { handle: "@ericzakariasson", name: "Eric Zakariasson" },
  luke10ferrari: { handle: "@luke10ferrari", name: "Luca Ferrari" },
  steveruizok: { handle: "@steveruizok", name: "Steve Ruiz" },
  rlancemartin: { handle: "@RLanceMartin", name: "Lance Martin" },
  mattpocockuk: { handle: "@mattpocockuk", name: "Matt Pocock" },
  simon_mo_: { handle: "@simon_mo_", name: "Simon Mo" },
  shpigford: { handle: "@Shpigford", name: "Josh Pigford" },
  thekitze: { handle: "@thekitze", name: "Kitze" },
  everestchris6: { handle: "@everestchris6", name: "Chris" },
  shannholmberg: { handle: "@shannholmberg", name: "Shann" },
  coreyganim: { handle: "@coreyganim", name: "Corey Ganim" },
  alexfinn: { handle: "@AlexFinn", name: "Alex Finn" },
  kleosoperator: { handle: "@KleosOperator", name: "Kleos" },
  twoclipping: { handle: "@twoclipping", name: "Zero" },
  lifemaximised: { handle: "@lifemaximised", name: "Max" },
  av1dlive: { handle: "@Av1dlive", name: "Avid" },

  // Scribes / Curators / Reposters: never Archmage, sorted after original builders
  voxyz_ai: { handle: "@Voxyz_ai", name: "Vox", rankOverride: "mage", titleOverride: "Scribe", deprioritize: true },
  bebuu_ai: { handle: "@bebuu_ai", name: "Bebu", rankOverride: "mage", titleOverride: "Scribe", deprioritize: true },
  boringmarketer: { handle: "@boringmarketer", name: "The Boring Marketer", rankOverride: "mage", titleOverride: "Scribe", deprioritize: true },
};

const RANK_ORDER: Record<MageRank, number> = {
  "grand-archmage": 0,
  archmage: 1,
  mage: 2,
};

/**
 * Removes `(via @handle)` segments. Podcast hosts and clip sharers who relay a
 * spell are credited in `source` but are not its authors, so they never enter
 * the Hall of Mages.
 */
export function stripViaAttribution(source: string): string {
  return (source || "").replace(/\(\s*via\b[^)]*\)/gi, " ").replace(/\s+/g, " ").trim();
}

export function extractMageIdsFromSource(source: string): string[] {
  const raw = stripViaAttribution(source);
  const handles = (raw.match(/@[A-Za-z0-9_]+/g) || []).map((h) => h.slice(1).toLowerCase());
  if (handles.length) return Array.from(new Set(handles));
  if (/^operator\b/i.test(raw)) return ["kuanyu"];
  return [];
}

export function buildMagesRoster(
  spells: GrimoireSpellItem[],
  portraitBaseUrl = "./mages"
): GrimoireMage[] {
  const byId = new Map<string, { spells: GrimoireSpellItem[]; rawHandle: string }>();

  for (const s of spells) {
    if (s.public === false) continue;
    const rawHandles = stripViaAttribution(s.source).match(/@[A-Za-z0-9_]+/g) || [];
    const ids = extractMageIdsFromSource(s.source);
    for (const id of ids) {
      const matchedRaw = rawHandles.find((h) => h.slice(1).toLowerCase() === id);
      const rawHandle = matchedRaw || MAGE_PROFILES[id]?.handle || `@${id}`;
      if (!byId.has(id)) byId.set(id, { spells: [], rawHandle });
      byId.get(id)!.spells.push(s);
    }
  }

  const mages: GrimoireMage[] = [];
  for (const [id, entry] of byId.entries()) {
    const profile = MAGE_PROFILES[id];
    const handle = profile?.handle || entry.rawHandle;
    const name = profile?.name || handle.replace(/^@/, "");
    const sortedSpells = [...entry.spells].sort((a, b) => b.mp_cost - a.mp_cost || a.id.localeCompare(b.id));

    const schoolCounts = new Map<SpellSchool, number>();
    for (const s of sortedSpells) {
      schoolCounts.set(s.school, (schoolCounts.get(s.school) || 0) + 1);
    }
    const schools = [...schoolCounts.entries()]
      .sort((a, b) => b[1] - a[1] || SCHOOL_META[a[0]].order - SCHOOL_META[b[0]].order)
      .map(([sc]) => sc);
    const primarySchool: SpellSchool = schools[0] || "divination";

    // Archmage & Grand Archmage are explicit honors for spell originators — raw tweet volume never auto-promotes.
    const rank: MageRank = profile?.rankOverride ?? "mage";
    const rankLabel = rank === "grand-archmage" ? "Grand Archmage" : rank === "archmage" ? "Archmage" : "Mage";
    const title = profile?.titleOverride
      ? `${profile.titleOverride} · ${SCHOOL_META[primarySchool].label}`
      : `${rankLabel} of ${SCHOOL_META[primarySchool].label}`;

    mages.push({
      id,
      handle,
      name,
      rank,
      title,
      primarySchool,
      schools,
      spellIds: sortedSpells.map((s) => s.id),
      totalMp: sortedSpells.reduce((acc, s) => acc + s.mp_cost, 0),
      profileUrl: `https://x.com/${handle.replace(/^@/, "")}`,
      portraitUrl: `${portraitBaseUrl.replace(/\/$/, "")}/${id}.webp`,
    });
  }

  return mages.sort(
    (a, b) =>
      RANK_ORDER[a.rank] - RANK_ORDER[b.rank] ||
      (MAGE_PROFILES[a.id]?.deprioritize ? 1 : 0) - (MAGE_PROFILES[b.id]?.deprioritize ? 1 : 0) ||
      b.spellIds.length - a.spellIds.length ||
      b.totalMp - a.totalMp ||
      a.id.localeCompare(b.id)
  );
}

export function evaluateEquipCheck(
  requires: EquipRequirement[],
  repo: Pick<RepoProfile, "hasUI" | "hasTests" | "hasAgent" | "hasDocs">
): { ready: boolean; checks: Array<{ req: EquipRequirement; label: string; status: "met" | "warn" | "missing" }> } {
  const checks: Array<{ req: EquipRequirement; label: string; status: "met" | "warn" | "missing" }> = [];
  for (const req of requires) {
    if (req === "none") continue;
    const label = EQUIP_REQ_LABELS[req]?.label || req;
    if (req === "live-browser") {
      checks.push({ req, label, status: repo.hasUI ? "met" : "missing" });
    } else if (req === "benchmark") {
      checks.push({ req, label, status: repo.hasTests ? "met" : "warn" });
    } else if (req === "agent-docs") {
      checks.push({ req, label, status: repo.hasDocs ? "met" : "missing" });
    } else if (req === "agent-harness") {
      checks.push({ req, label, status: repo.hasAgent ? "met" : "missing" });
    } else if (req === "fresh-branch" || req === "git-history" || req === "session-logs") {
      checks.push({ req, label, status: "met" });
    } else {
      checks.push({ req, label, status: "warn" });
    }
  }
  const ready = checks.every((c) => c.status !== "missing");
  return { ready, checks };
}
