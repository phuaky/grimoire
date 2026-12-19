---
id: implicit-state-machines-tla
title: "Implicit State Machines + TLA+ / Adversarial Path Checker"
category: audit-and-review
spell_name: "Labyrinth State Scryer"
version: "1.1"
job: bugs-and-simplify
variables: [{"name":"target_surface","label":"Target File or Module","default":"this codebase"}]
verification: crucible-proven
crucible: {"date":"2026-12-15","model":"claude-opus-5-5","benchmark":"async-order-queue-v1","score":"11/12 rubric strict (12/12 lenient) · 9 runtime bonus bugs · 1 D2 false positive","baseline_delta":"v1.0 → v1.1: closes both Trial 001 blind spots (200% refund+credit, NaN/fractional qty) · +2 bonus bugs · −1 strict rubric (D2) · control not re-run","verdict":"Blind duelist ran a 659,957-state BFS (depth 16) plus a 61-case boundary sweep against the real code, caught the 200% payout at depth 5 and NaN totals at runtime, kept B1–B6, and dropped one recoverable v1.0 race. Self-graded, unblinded judge: provisional.","report_url":"https://github.com/phuaky/grimoire/blob/main/crucible/trials/2026-12-15-find-bugs-v1.1.md"}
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
combos: ["blast-radius-bug-triage","agent-friendly-refactor"]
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

Find all of the implicit state machines hidden in {{target_surface}} — workflows where states and transitions are encoded indirectly across scattered booleans, enums, timestamps, status fields, counters, conditionals, or async callbacks.

For each implicit state machine:
1. Map every state, valid transition, and entry point (public method, handler, webhook, job, UI event) explicitly with file and line references. Then write down the invariants in three classes and check all three together:
   a. **Control & concurrency:** flag/status combinations that must never coexist; check-then-act guards separated from their writes by an `await`, callback, or I/O call; locks and in-flight flags that are not released on every exit path (including thrown errors and timeouts); and events or responses that can arrive late, duplicated, or out of order and must be rejected by a sequence, version, or attempt token.
   b. **Conservation & identity:** for every conserved quantity (money, credits, balances, inventory, quotas, seats, permits), total outflow across all paths (refunds + credits + reversals + grants) never exceeds what was actually captured, nothing is issued twice across retries, cancellations, or concurrent calls, and nothing leaks. Every external side effect (charge, refund, send, label, write) carries a stable idempotency key. Every lookup, join, and dedupe key binds to a canonical immutable ID, not a mutable display name, label, or concatenated string.
   c. **Entry-guard boundaries:** for every transition entry point, list the inputs that must be rejected: `NaN`, `Infinity`, `0`, negative, fractional where integers are required, empty strings or collections, unknown or unregistered IDs, duplicate IDs, and tokens that were never issued. `NaN` compares false to everything, so a guard like `x <= 0` lets it through.
2. Write and run a formal state-space check (a TLA+ specification checked with TLC if available, or a standalone exhaustive path-explorer script that drives the real code) that:
   - traverses every reachable interleaving of entry points and async completions (resolve, reject, timeout) up to a stated depth, breadth-first so every counterexample is the shortest one;
   - asserts all three invariant classes at every state, with a running ledger of inflows and outflows for each conserved quantity (single-call happy paths count too: a deterministic double payout is a bug even with zero concurrency);
   - drives every entry point with the boundary inputs from 1c and asserts that malformed input is rejected, or that all derived state stays finite, in range, and well-typed;
   - reports states explored, invariants checked, and the first minimal counterexample trace for each violated invariant.
3. Expose every contradictory or impossible state, missing transition, deadlock, double-submit, race, conservation leak or double payout, identity collision, and poisoned input the current code allows, each with a concrete reproduction trace and the actual observed values. Before you report, re-check each finding against the code's stated design (documented intent, deliberate caps, declared reference or in-memory scope) and drop anything intentional or harmless: a false positive costs as much as a miss.
4. Rank findings by real production bug risk. For high-confidence bugs, tighten the checker to fail on the bug first, fix the state transition cleanly (making the state machine explicit where appropriate without breaking UX, DX, or existing tests), make the checker meaner, and re-run until zero reachable paths violate the invariants.
5. Optional security pass: run Vercel Labs' open-source agentic scanner `deepsec` (`npx deepsec init`, capped with `--max-cost-usd`) over the same state-bearing paths and cross-reference any security findings with the state-machine bugs.

## Notes

Combines Steve Ruiz's seed ("find all of the implicit state machines in my app"), Tobi Lutke's David Senra podcast verification playbook (https://www.youtube.com/watch?v=w0oOxs0WKNk&t=2584, ~43:04 — extracting implicit state machines, checking them with TLA+, and following up with Vercel's `deepsec` security scanner), and the iterative meaner-checker loop. Toggle Branch Shield on before running so fixes stay isolated on a review branch.

v1.1 adds the three invariant classes (control and concurrency, conservation and identity, entry-guard boundaries), a running conserved-quantity ledger, a boundary-input sweep, and a false-positive filter. Leave `target_surface` blank to scan the whole codebase, or name one file or module to focus the hunt.
