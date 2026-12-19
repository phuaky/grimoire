---
id: canonical-id-bug-hunt
title: "Fragile Name-Matching vs Canonical-ID Bug Hunt"
category: audit-and-review
spell_name: "True-Name Divination"
school: divination
cast_type: sorcery
mp_cost: 120
mp_label: "120 MP · 10–20m"
mana_reserve: mage
mana_mode: burst
ward: read-only
scope: whole-repo
power: high-leverage
encounters: ["find-bugs"]
model_int: frontier
requires: ["none"]
combos: ["implicit-state-machines-tla","agent-friendly-refactor"]
purpose: "Find every place AI-written code references objects by fragile display names, titles, or labels instead of stable canonical IDs, reproduce breakage, and design safe fixes."
when_to_use: "Before shipping an AI-built app or workflow where renaming a label, folder, or title could silently break downstream logic."
best_for: ["active-repos","old-projects","web-apps","data-pipelines"]
tags: ["bugs","ids","refactoring","reliability","dx","ax","audit"]
source: "@Voxyz_ai"
source_url: "https://x.com/Voxyz_ai/status/2123793505709428791"
tweet_id: "2123793505709428791"
added: "2026-11-28"
archived: true
archive_reason: "Lost Crucible Trial 001 (6/12 vs 12/12 naive baseline) — single-class tunnel vision missed all concurrency and deadlock bugs."
---

# Fragile Name-Matching vs Canonical-ID Bug Hunt

## Prompt

Find every object in this codebase that's referenced without a stable, canonical ID. List the file, the line and why each one is wrong. For any you can reproduce, write a small script and run it. Make the best decision that will elevate all three: the user experience (UX), developer experience (DX), and agent experience (AX) always, without breaking anything.

## Notes

Verbatim bug-hunting prompt from @Voxyz_ai (2123793505709428791). Especially effective on AI-generated CRUD apps, document matchers, and folder-based pipelines.
