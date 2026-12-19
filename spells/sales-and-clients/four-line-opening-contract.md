---
id: four-line-opening-contract
title: "4-Line Anti-Micro-Gate Opening Contract"
category: sales-and-clients
spell_name: "Seal of Zero Ping-Pong"
variables: [{"name":"outcome","label":"One-Sentence Outcome","placeholder":"What done looks like"},{"name":"canonical_input","label":"Canonical Input / Source of Truth","placeholder":"e.g. docs/spec.md or accounts/client-slug/LOG.md"},{"name":"target_slot","label":"Target Output Path","placeholder":"e.g. src/worker.ts or docs/quote.html"},{"name":"pass_bar","label":"Deterministic Pass Bar","placeholder":"e.g. bun test && bun run build"},{"name":"stop_gate","label":"Single Human Stop Gate","default":"final price, destructive git change, or outbound send"}]
school: enchantment
cast_type: passive
mp_cost: 5
mp_label: "5 MP · Opener Ward"
mana_reserve: apprentice
mana_mode: passive
mana_buff: "-30% Miscasts (Kills Micro-Gates)"
ward: read-only
scope: diff
power: high-leverage
encounters: ["tune-harness"]
model_int: any
requires: ["none"]
combos: ["lead-agent-decision-queue","claudemd-session-friction-pruner"]
purpose: "Eliminate 30% micro-approval turns ('yes do it', 'yes update it') by giving the agent source of truth, target slot, pass bar, and stop boundary upfront."
when_to_use: "At the start of any customer proposal, demo spin-up, or multi-step repo task."
best_for: ["active-repos","daily-work","delegation"]
tags: ["contract","prompt-structure","anti-micro-gate","scoping","execution"]
source: "Operator Playbook"
source_url: ""
tweet_id: ""
added: "2026-11-28"
---

# 4-Line Anti-Micro-Gate Opening Contract

## Prompt

Task: {{outcome}}
1. Canonical input: {{canonical_input}}
2. Target output slot: {{target_slot}}
3. Deterministic pass bar: {{pass_bar}}
4. Stop only if: {{stop_gate}}

Execute end-to-end without pausing for intermediate approvals unless you hit #4 or an unexpected blocker.

## Notes

Structured upfront contract designed to cut multi-turn micro-approval ping-pong.
