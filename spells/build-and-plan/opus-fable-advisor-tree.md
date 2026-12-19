---
id: opus-fable-advisor-tree
title: "Builder + Read-Only Specialists + Frontier Advisor Setup"
category: build-and-plan
spell_name: "Circle of Three Specialists"
school: conjuration
cast_type: summon
mp_cost: 140
mp_label: "140 MP · 10–20m"
mana_reserve: mage
mana_mode: burst
mana_buff: "Splits Cheap Scry vs Frontier INT"
ward: plan-first
scope: workspace
power: high-leverage
encounters: ["tune-harness"]
model_int: frontier
requires: ["agent-docs"]
combos: ["four-line-opening-contract","agent-harness-efficiency"]
purpose: "Set up a fast, clean subagent topology with a main builder, lightweight read-only search/grep/test specialists, and a frontier advisor consulted at key gates."
when_to_use: "When tuning a Claude Code / multi-agent workspace that burns too much budget or misses edge cases on hard tasks."
best_for: ["agent-setup","claude-code","coding-workflow"]
tags: ["subagents","advisor","delegation","claude-code","workflow","verification"]
source: "@KleosOperator"
source_url: "https://x.com/KleosOperator/status/2123088677404385568"
tweet_id: "2123088677404385568"
added: "2026-11-28"
archived: true
archive_reason: "Violates AGENTS.md ban on Haiku subagents; superseded by native Opus/Neon + Fable 5.2 + Carbon topology."
---

# Builder + Read-Only Specialists + Frontier Advisor Setup

## Prompt

- Opus 5.5 runs the main session and edits the code
- search maps the repo on Haiku 5.5, read-only
- grep finds every call site on Haiku 5.5
- test-runner runs the suite on Haiku 5.5 and reports only failures
- Fable 5.2 on call as advisor, reads the full transcript when consulted
- JEV routes micro-forks in milliseconds

Rebuild my Claude Code setup around this tree:
1. Run the main session on Opus 5.5 with Fable 5.2 as advisor.
2. Create three read-only Haiku 5.5 subagents: search (maps the repo), grep (finds call sites), test-runner (runs the suite, reports only failures).
3. Add one rule to CLAUDE.md: consult the advisor before a plan locks, after the same error twice, and before a task is marked done.
4. Route fast deterministic forks (tool choice, path selection, retries) through JEV.
Show me every change as a diff first. Nothing gets edited until I say go.

## Notes

Adjust subagent model names to match your current provider plan and budget policy.
