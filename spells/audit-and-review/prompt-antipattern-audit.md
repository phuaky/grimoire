---
id: prompt-antipattern-audit
title: "CLAUDE.md, Skills & Prompts Anti-Pattern Audit"
category: audit-and-review
spell_name: "Cleanse Obsolete Runes"
school: purification
cast_type: sorcery
mp_cost: 60
mp_label: "60 MP · 5–10m"
mana_reserve: apprentice
mana_mode: burst
mana_buff: "Stops Passive Context Drain"
ward: plan-first
scope: whole-repo
power: high-leverage
encounters: ["cut-bloat","tune-harness"]
model_int: frontier
requires: ["agent-docs"]
combos: ["prose-to-code-ablation-audit","codebase-ownership-unlock"]
purpose: "Audit your CLAUDE.md, AGENTS.md, skills, and system prompts to strip obsolete guardrails and emphasis-heavy anti-patterns that hobble frontier models."
when_to_use: "After a major model upgrade or when an agent over-hedges, ignores instructions, or wastes context on legacy rules."
best_for: ["active-repos","dot-claude","agent-repos"]
tags: ["prompt-audit","claude-md","agents-md","skills","cleanup","anti-patterns"]
source: "@RLanceMartin"
source_url: "https://x.com/RLanceMartin/status/2102575471502528989"
tweet_id: "2102575471502528989"
added: "2026-11-28"
archived: true
archive_reason: "Merged with repo-navigability-retro into claudemd-session-friction-pruner."
---

# CLAUDE.md, Skills & Prompts Anti-Pattern Audit

## Prompt

Audit this repository's AGENTS.md, CLAUDE.md, skill files, and system prompts for anti-patterns that hobble frontier models:
1. Flag legacy guardrails written for older/weaker models that capable models already handle by default.
2. Flag ALL-CAPS emphasis traps (MUST/NEVER/IMPORTANT) and vague admonitions that conflict with user intent or cause literal-model spiraling.
3. Flag duplicated instructions, stale file paths, and bloated static context that should be discoverable on demand.
4. Output a line-by-line diff proposal tagging each rule as KEEP (product/env knowledge or observed failure fix), REWRITE (plain constraint/definition), MOVE (on-demand doc), or DELETE, with your reasoning. Do not edit files until I approve.

## Notes

Inspired by @RLanceMartin's `/claude-api prompt-audit` tip; works in any harness without requiring a specific plugin.
