---
id: agent-friendly-refactor
title: "Fix Recurring Agent Pitfalls in Architecture"
category: build-and-plan
spell_name: "Warden's Type-Lock Refactor"
school: transmutation
cast_type: sorcery
mp_cost: 220
mp_label: "220 MP · 15–30m"
mana_reserve: mage
mana_mode: burst
mana_buff: "Stops Repeat Mistakes Forever"
ward: plan-first
scope: whole-repo
power: high-leverage
encounters: ["find-bugs","tune-harness"]
model_int: frontier
requires: ["git-history"]
combos: ["prose-to-code-ablation-audit","claudemd-session-friction-pruner"]
purpose: "Stop micromanaging agents on the same mistakes by mining past commits/sessions and fixing root causes with types, constraints, and checks."
when_to_use: "When you notice yourself repeating the same correction across multiple coding sessions in the same repo."
best_for: ["active-repos"]
tags: ["architecture","refactor","constraints","types","guardrails","pstack"]
source: "@poteto"
source_url: "https://x.com/poteto/status/2106542593656111276"
tweet_id: "2106542593656111276"
added: "2026-11-28"
---

# Fix Recurring Agent Pitfalls in Architecture

## Prompt

Look through past git commits and recent coding-agent sessions in this repository to find the most common pitfalls agents fall into — whether code quality, duplicated state, brittle tests, performance, or recurring bugs.

Instead of adding more prose rules, design concrete architectural, type-level, linter, or test constraints that eliminate those mistakes structurally:

1. **Structural Guardrails:** Turn recurring failure modes into types, lints, schemas, or tests so agents cannot repeat them.
2. **Desire Paths (CLI & Tooling):** Mine recent session logs for commands, flags, or scripts agents repeatedly tried to call that failed (`command not found`, `unknown flag`, wrong path). Add aliases, wrapper scripts, or helpful error hints along those exact desire paths so future agents succeed on the first try.
3. **Crons Watch, Models Act:** Spot any recurring check, drift monitor, or polling loop where agents burn tokens just checking status. Replace the watch condition with a deterministic script/cron (`0` tokens) and wake a model only when a real threshold trips.

Answer your own open questions by checking the codebase or prototyping rather than deferring to me. Come back with a prioritized plan backed by real commit/session evidence, and wait for my approval before executing.

## Notes

Adapted from @poteto's `/correct` + `/architect` workflow prompt so it runs cleanly in any coding agent without requiring pstack, upgraded with Steve Yegge's Desire Paths CLI audit and "crons watch, models act" boundary.
