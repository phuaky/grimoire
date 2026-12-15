---
id: implicit-state-machines-tla
title: "Implicit State Machines + TLA+ / Adversarial Path Checker"
category: audit-and-review
spell_name: "Labyrinth State Scryer"
school: divination
cast_type: ritual
mp_cost: 280
mp_label: "280 MP · 20–40m"
mana_reserve: archmage
mana_mode: channeled
ward: read-only
scope: whole-repo
power: breakthrough
encounters: ["find-bugs"]
model_int: frontier
requires: ["none"]
combos: ["canonical-id-bug-hunt","agent-friendly-refactor"]
purpose: "Uncover latent race conditions, impossible flag combinations, and broken transitions by extracting hidden state machines and model-checking every reachable path."
when_to_use: "Before shipping stateful UI, async workflows, billing/order pipelines, or multi-step agent loops encoded across scattered booleans, status fields, and callbacks."
best_for: ["active-repos","stateful-apps","async-workflows","bug-hunting"]
tags: ["state-machines","tla-plus","formal-verification","bug-hunt","race-conditions","model-checking"]
source: "@tobi & @steveruizok (via @davidsenra, @azolotov)"
source_url: "https://x.com/azolotov/status/2125273542568853615"
tweet_id: "2125273542568853615"
added: "2026-12-14"
---

# Implicit State Machines + TLA+ / Adversarial Path Checker

## Prompt

Find all of the implicit state machines hidden in this codebase — workflows where states and transitions are encoded indirectly across scattered booleans, enums, timestamps, status fields, conditionals, or async callbacks.

For each implicit state machine:
1. Map every state, valid transition, and invariant explicitly with file and line references.
2. Write and run a formal state-space check (a TLA+ specification checked with TLC if available, or a standalone exhaustive path-explorer script) that traverses every reachable path and interleaving to break it.
3. Expose every contradictory or impossible state, missing transition, deadlock, double-submit, or race condition the current code allows, with a concrete reproduction trace.
4. Rank findings by real production bug risk. For high-confidence bugs, tighten the checker to fail on the bug first, fix the state transition cleanly (making the state machine explicit where appropriate without breaking UX, DX, or existing tests), make the checker meaner, and re-run until zero reachable paths violate the invariants.
5. Optional security pass: run Vercel Labs' open-source agentic scanner `deepsec` (`npx deepsec init`, capped with `--max-cost-usd`) over the same state-bearing paths and cross-reference any security findings with the state-machine bugs.

## Notes

Combines Steve Ruiz's seed ("find all of the implicit state machines in my app"), Tobi Lutke's David Senra podcast verification playbook (https://www.youtube.com/watch?v=w0oOxs0WKNk&t=2584, ~43:04 — extracting implicit state machines, checking them with TLA+, and following up with Vercel's `deepsec` security scanner), and the iterative meaner-checker loop. Toggle Branch Shield on before running so fixes stay isolated on a review branch.
