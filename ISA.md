# Ideal State Artifact — Grimoire (`grimoire.phuaky.com`)

## Goal

Provide a fast, self-contained **Grimoire** for coding-agent prompts where choosing the right spell for the right problem takes under 5 seconds using real token-cost (`MP`), Mana Reserve, safety Ward, and Equip Requirements.

## Acceptance Criteria

- [x] **C1 — Clean Standalone Public Repo:** `spells/` holds all 35 public spell `.md` cards with zero local home paths or private markers, verified by `assertPublicClean` across every tracked spell and the built `dist/index.html`.
- [x] **C2 — Complete Spell & Mana Stat Schema:** All 35 public spells carry valid frontmatter for `school`, `cast_type`, `mp_cost`, `mp_label`, `mana_reserve`, `mana_mode`, `ward`, `scope`, `power`, `encounters`, `model_int`, `requires`, and `combos` (with every combo pointing to a real spell).
- [x] **C3 — Interactive Static Build:** `bun run build` outputs a zero-dependency `dist/index.html` featuring the Mana Reserve gauge (`Apprentice`, `Mage`, `Archmage`), Mana Overflow toggle, Mana Buffs filter, 3-click Encounter Picker, School filtering, keyboard shortcuts (`/ j k c l f t g n`), Branch Shield toggle, and Follow-Up Combo Chains.
- [x] **C4 — Dual-Edition Renderer Support:** `renderGrimoireHtml` cleanly isolates optional `mode: "private"` sections (Sanctum seal, Repo Forge, Bound Skills) so zero private CSS/JS or labels ever appear in `mode: "public"` output.
- [x] **C5 — Automated & Visual Verification:** `bun test` passes 100%, and rendered pages pass headless Chrome checks across dark/light themes and desktop/mobile (`1440px`, `900px`, `375px`) viewports with zero JS errors or horizontal overflow.

## Verification Log

- **2026-12-14 — Unit & Hygiene Tests (`bun test`):** All 6 tests pass, asserting all 35 spell markdown files, `_highlight.json`, combo referential integrity, encounter coverage, equip-check logic, public build cleanliness, and private-mode isolation.
- **2026-12-14 — Headless Chrome Audit:** Verified Obsidian Dark, Parchment Light, Spell Sheet, Encounter Picker, and 375px Mobile views with `0` console/page errors and `0` horizontal overflow.
