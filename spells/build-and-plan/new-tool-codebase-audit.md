---
id: new-tool-codebase-audit
title: "New AI Model/Tool Integration & Leverage Audit"
category: build-and-plan
spell_name: "Arcane Relic Reconnaissance"
variables: [{"name":"new_tool","label":"New Tool or Model (+ URL)","placeholder":"e.g. Claude Fable 5.2 or Bun 1.4"}]
school: divination
cast_type: sorcery
mp_cost: 160
mp_label: "160 MP · 10–20m"
mana_reserve: mage
mana_mode: burst
ward: read-only
scope: whole-repo
power: high-leverage
encounters: ["burn-tokens"]
model_int: frontier
requires: ["none"]
combos: ["agent-harness-efficiency","ambitious-prompt-history-audit"]
purpose: "Deep-research a newly released AI model, API, or tool and surface both optimizations and brand-new product/backend capabilities for a repo."
when_to_use: "Whenever a major new model, SDK, or capability drops and you want to see where it upgrades an active or older project."
best_for: ["active-repos","old-projects","product-strategy","ai-apps"]
tags: ["research","new-model","integration","audit","roadmap","evals"]
source: "@Shpigford + @shannholmberg"
source_url: "https://x.com/Shpigford/status/2100913659438309434"
tweet_id: "2100913659438309434"
added: "2026-11-28"
---

# New AI Model/Tool Integration & Leverage Audit

## Prompt

A new AI model/tool has just been released: {{new_tool}}.

1. Research its actual capabilities, constraints, latency, and pricing as of today.
2. Inspect this repository's instructions, docs, prompts, and code to find:
   - Existing tasks it could replace, speed up, or evaluate (sorting, extraction, verification, routing).
   - Brand-new capabilities we could ship on either the customer-facing side or the backend/admin side.
3. For the top 3 candidates, specify: required inputs, reference checks, output schema, failure mode if wrong/uncertain, setup effort, and how to benchmark quality/speed/cost against our current approach.
4. Mark unknown costs or performance as unknown and recommend ONE concrete task to test first on real reviewed examples.

## Notes

Combines @Shpigford's codebase opportunity prompt (2100913659438309434) with @shannholmberg's workspace evaluation rigor (2101751911481573598).
