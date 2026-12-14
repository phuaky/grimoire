---
id: bounded-scoreboard-swarm
title: "Bounded 1-Wave Scoreboard Swarm (Anti-Loop Factory)"
category: build-and-plan
spell_name: "Summon Bounded Wave"
school: conjuration
cast_type: summon
mp_cost: 800
mp_label: "800 MP · 45–90m"
mana_reserve: archmage
mana_mode: channeled
ward: branch-required
scope: whole-repo
power: breakthrough
encounters: ["burn-tokens"]
model_int: frontier
requires: ["fresh-branch","benchmark"]
combos: ["hillclimb-audit","could-this-be-simpler"]
purpose: "Launch a high-ROI, 1-wave parallel agent sprint tied to a real scoreboard without runaway auto-discovery, worktree sprawl, or 4-round synthetic review loops."
when_to_use: "When delegating parallel implementation or verification cards across isolated worktrees or a scheduled sprint dispatcher."
best_for: ["active-repos","swarm","parallel-sprints","verification-engineering"]
tags: ["swarm","factory","parallel","scoreboard","audit","anti-loop","worktrees"]
source: "Operator Playbook"
source_url: ""
tweet_id: ""
added: "2026-12-01"
---

# Bounded 1-Wave Scoreboard Swarm (Anti-Loop Factory)

## Prompt

Run a **1-wave bounded parallel sprint** on this repository. Enforce these hard anti-churn laws strictly:

1. **Scoreboard Baseline First (Read-Only, <=15 min):**
   - Measure the real-world scoreboard before writing code (exact benchmark/corpus counts, failing tests, or live user blockers).
   - Rank candidate gaps by measured scoreboard lift. Reject speculative features when external usage = 0 or >3 prior branches sit unmerged.

2. **1 Bounded Wave Only (`autoDiscover: false`):**
   - Scope **3 to 5 narrow, single-seam cards max** (60-90 min budget).
   - Never bundle 5+ rules or features into one kitchen-sink card. Give each worker isolated file/worktree ownership and one clear acceptance probe.
   - Auto-stop (and disable any recurring schedule) the moment this wave finishes. Never invent Wave 2 tasks to keep lanes busy.

3. **Materiality-Gated Cross-Check (Max 1 Fix Round):**
   - Run 1 cross-family or independent review per completed card.
   - A reviewer may `FAIL` a card **only** for:
     (a) a measured regression or false positive on the real corpus/money/safety invariants,
     (b) a broken build or failing test, or
     (c) a security or privacy leak.
   - Theoretical synthetic edge cases with zero corpus impact must be logged as non-blocking notes — **never** loop into Round 2-4 nitpick ping-pong and **never** auto-spawn rescue cards.

4. **Measure Delta & Clean Up:**
   - Merge only passing cards onto a single integration branch, re-run the real scoreboard, and report the exact before/after delta.
   - Prune merged or discarded worktrees before finishing.

## Notes

Distilled from post-mortems of a 48h 96-card weekend swarm (50% unmerged feature sprawl under `autoDiscover: true`) and a 6h overnight 10-min schedule (8/11 bundled cards trapped in 4-round synthetic parser nitpick loops while narrow single-seam cards went 3/3).
