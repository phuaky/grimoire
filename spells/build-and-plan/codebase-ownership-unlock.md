---
id: codebase-ownership-unlock
title: "Single-Sentence Codebase Ownership Unlock"
category: build-and-plan
spell_name: "Rune of Full Ownership"
school: enchantment
cast_type: passive
mp_cost: 5
mp_label: "5 MP · Passive Rune"
mana_reserve: apprentice
mana_mode: passive
ward: read-only
scope: workspace
power: high-leverage
encounters: ["cut-bloat","tune-harness"]
model_int: any
requires: ["agent-docs"]
combos: ["could-this-be-simpler","accountable-repo-owner"]
purpose: "Stop frontier models from behaving like a timid guest who bolts on duplicate code and walks past nearby bugs."
when_to_use: "Paste into a project's CLAUDE.md/AGENTS.md or at the start of a refactor session when you want proactive cleanup."
best_for: ["active-repos","refactoring","claude-md"]
tags: ["ownership","refactor","cleanup","system-prompt","one-liner"]
source: "@bebuu_ai"
source_url: "https://x.com/bebuu_ai/status/2120080226801820156"
tweet_id: "2120080226801820156"
added: "2026-11-28"
archived: true
archive_reason: "One-sentence scribe repost (@bebuu_ai); too generic."
---

# Single-Sentence Codebase Ownership Unlock

## Prompt

This codebase is yours: what it's for and how it's built are your call, and you'll keep building on it.

## Notes

Reported from Anthropic's Claude Fable 5.2 prompting guide: shifts the agent from cautious guest patches to proactively merging duplicates and fixing adjacent bugs. Use on repos you actually own, not strict minimal-diff PRs.
