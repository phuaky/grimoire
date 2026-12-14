# Grimoire

An RPG-indexed spellbook of field-tested prompts for coding agents. Every spell carries real token-cost (`MP`), Mana Reserve tier, safety Ward, and Equip Requirements so you can choose the right prompt for the problem in seconds.

Live site: [grimoire.phuaky.com](https://grimoire.phuaky.com)

## Structure

- `spells/<category>/<id>.md` — Canonical public spells with YAML frontmatter stats (`school`, `cast_type`, `mp_cost`, `mana_reserve`, `ward`, `scope`, `power`, `requires`, `combos`).
- `assets/mages/<handle>.webp` — 25 painted dark-fantasy Archmage & Mage portraits copied into `dist/mages/` on build.
- `src/schema.ts` — Spell parser, mana reserve tiers, encounter maps, Mages roster builder, equip-check helper, and public-hygiene gate (`assertPublicClean`).
- `src/grimoire-renderer.ts` — Zero-dependency static HTML/CSS/JS renderer for the Grimoire (Encounters, Spell Sheets, Hall of Mages, Memorized Spells, and Live Voting).
- `src/worker.ts` — Cloudflare Worker serving `dist/` assets plus `GET /api/votes` and `POST /api/vote/:id` backed by Cloudflare KV.
- `src/build.ts` — Compiles `spells/` + `assets/mages/` into `dist/` and verifies public cleanliness.
- `wrangler.jsonc` — Cloudflare Workers Assets + KV deployment configuration.

## Commands

```bash
# Build the static site into dist/index.html
bun run build

# Run schema, mana, privacy, and render tests
bun test

# Build and preview locally
bun run open

# Deploy dist/ to grimoire.phuaky.com
bun run deploy
```

## Spell Metrics

- **School:** `divination` (audits and bug hunts), `purification` (cut bloat and delete), `transmutation` (refactors, UI, speed), `enchantment` (passive rules and mana buffs), `conjuration` (swarms, bots, media).
- **MP Cost:** Estimated token burn per cast (`1 MP ≈ 1K tokens`), independent of prompt text length.
- **Mana Reserve:** Minimum context and quota pool (`apprentice <= 60 MP`, `mage <= 250 MP`, `archmage > 250 MP`).
- **Ward:** Edit safety (`read-only`, `plan-first`, `branch-required`).
- **Equip Requirements:** Concrete prerequisites (`live-browser`, `benchmark`, `fresh-branch`, `git-history`, `agent-docs`).
