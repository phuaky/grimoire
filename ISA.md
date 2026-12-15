# Ideal State Artifact — Grimoire (`grimoire.phuaky.com`)

## Goal

Provide a fast, self-contained **Grimoire** for coding-agent prompts where choosing the right spell for the right problem takes under 5 seconds using real token-cost (`MP`), Mana Reserve, safety Ward, Equip Requirements, personal Memorized Spells, live community Endorsements, and a Hall of Mages & Archmages crediting every spell author.

## Acceptance Criteria

- [x] **C1 — Clean Standalone Public Repo:** `spells/` holds all 37 public spell `.md` cards with zero local home paths or private markers, verified by `assertPublicClean` across every tracked spell and the built `dist/index.html`.
- [x] **C2 — Complete Spell & Mana Stat Schema:** All 37 public spells carry valid frontmatter for `school`, `cast_type`, `mp_cost`, `mp_label`, `mana_reserve`, `mana_mode`, `ward`, `scope`, `power`, `encounters`, `model_int`, `requires`, and `combos` (with every combo pointing to a real spell).
- [x] **C3 — Interactive Static Build:** `bun run build` outputs a zero-dependency `dist/index.html` + 25 `dist/mages/*.webp` portraits featuring the Mana Reserve gauge (`Apprentice`, `Mage`, `Archmage`), Mana Overflow toggle, Mana Buffs filter, Memorized Spells (`localStorage` + Keeper's Pick), 3-click Encounter Picker, School filtering, keyboard shortcuts (`/ j k c l f t g m n`), Branch Shield toggle, and Follow-Up Combo Chains.
- [x] **C4 — Hall of Mages & Archmages (`#mages`):** Groups all 37 spells by the 25 builders who forged them (`Grand Archmage`, `Archmage`, `Mage`) with custom painted dark-fantasy portraits, primary school sigils, total MP, X links, clickable spell ledgers, and clickable `@handle` provenance links from every Spell Sheet.
- [x] **C5 — Live Community Voting (`worker.ts` + Cloudflare KV):** `GET /api/votes` and `POST /api/vote/:id` power live Endorse toggles with per-client idempotency and a `Most Cast` sort on `grimoire.phuaky.com`, cleanly disabled in offline/private builds.
- [x] **C6 — Dual-Edition Renderer Isolation & Verification:** `renderGrimoireHtml` cleanly isolates optional `mode: "private"` sections so zero private labels appear in `mode: "public"`, `bun test` passes 100%, and headless Chrome verifies dark/light + 1440/900/375px viewports with zero errors or overflow.

## Verification Log

- **2026-12-14 — Unit, Portrait & Worker Voting Tests (`bun test`):** 7/7 tests pass, asserting all 35 spell files, `_highlight.json`, all 25 `dist/mages/*.webp` portraits, `assertPublicClean`, combo integrity, equip checks, private-mode isolation, and Cloudflare Worker `GET /api/votes` + idempotent `POST /api/vote/:id`.
- **2026-12-14 — Headless Chrome Audit:** Verified Obsidian Dark, Parchment Light, Hall of Mages, Spell Sheet (Memorize + Endorse + Keeper's Pick), Encounter Picker, and 375px Mobile views with `0` console/page errors and `0` horizontal overflow.
- **2026-12-14 — Transcript Compiler & NFX Speed Audit Spells (`bun test` + `bun run build`):** Added `transcript-to-operator-audit` and `currier-speed-magic-words-audit` (`37` public spells, `45` total with Private Sanctum); 17/17 tests (848 assertions) pass across `grimoire` and `PromptLibrary`.
