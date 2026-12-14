---
id: hillclimb-audit
title: "Hillclimbing & RL Applicability Audit (Any Project)"
category: audit-and-review
spell_name: "Oracle Gate Divination"
school: divination
cast_type: sorcery
mp_cost: 180
mp_label: "180 MP · 15–30m"
mana_reserve: mage
mana_mode: burst
mana_buff: "Prevents Wasted Swarm Casts"
ward: read-only
scope: whole-repo
power: breakthrough
encounters: ["burn-tokens","find-bugs"]
model_int: frontier
requires: ["none"]
combos: ["bounded-scoreboard-swarm","cracked-friend-10x-speed"]
purpose: "Ruthlessly audit any codebase to decide whether agentic hillclimbing or RL actually applies, separate deterministic guardrails from scorable optimization seams, red-team reward hacking, and output a minimum viable oracle spec."
when_to_use: "Whenever you want to check if continuous hillclimbing or RL makes sense in a repo—or uncover narrow hidden sub-problems (parsing, reading, ranking, latency, routing) worth turning into scorable loops."
best_for: ["active-repos","old-projects","ai-pipelines","data-pipelines","web-apps"]
tags: ["hillclimb","rl","evals","guardrails","optimization","audit","oracle"]
source: "Operator synthesis (@poteto, @simon_mo_)"
source_url: ""
tweet_id: ""
added: "2026-12-10"
---

# Hillclimbing & RL Applicability Audit (Any Project)

## Prompt

# Mission: Hillclimbing & RL Applicability Audit (Any Project)

Inspect this repository first — read the directory layout, core code, tests, scripts, data pipelines, and any existing benchmarks or evals. Do NOT brainstorm from vibes or generic ML clichés; ground every claim in real files and functions in this codebase.

Your job is twofold:
1. **Ruthlessly judge** whether autonomous hillclimbing or reinforcement learning (RL / bandits / post-training) actually applies here — and explicitly say **NO** where deterministic engineering beats optimization.
2. **Brainstorm hidden scorable seams** — narrow sub-problems inside this project where a small amount of instrumentation could unlock a genuine, high-leverage continuous optimization loop.

---

## Step 1 — Map the Project & Classify Every Sub-Problem

Break the codebase into its distinct functional subsystems (e.g., ingestion/parsing, extraction/OCR, retrieval/ranking, matching/rules, latency/query hot paths, routing/model selection, test/CI speed, scheduling/allocation, outbound/copy experiments, UI/CRUD).

For each subsystem, assign it to ONE regime:
- **Regime 0 — Human Taste / Product Discovery (DO NOT automate):** What to build, UX layout, positioning, customer decisions. No objective oracle exists.
- **Regime 1 — Deterministic Guardrails (DO NOT hillclimb — encode as code):** Exact business rules, ledger invariants, auth/permissions, state transitions. Fix these with strict types, lints, property-based invariants, and differential tests — not hillclimbing.
- **Regime 2 — Agentic Code / Pipeline Hillclimbing (Best fit for most real projects):** Searching over code, preprocessing, prompts, schemas, heuristics, query plans, or model routing against an offline benchmark + blind held-out gate.
- **Regime 3 — True RL / Contextual Bandits / Model Post-Training (Rare — prove the bar is met):** Updating model weights (GRPO/DPO/LoRA) or online policies. ONLY recommend this if we have thousands+ repeatable episodes, cheap verifiable rewards, and strong evidence that Regime 2 (code/prompt/routing hillclimbing) hits a ceiling.

---

## Step 2 — Score Every Regime 2 / 3 Candidate on the 5-Gate Litmus Test

For every candidate seam (both obvious ones AND non-obvious hidden seams), score **PASS / PARTIAL / FAIL** on all 5 gates:

1. **Objective Two-Gate Oracle:** Can we define BOTH a **Hard Safety Ceiling** (zero regressions, fail-closed honesty, invariant checks) AND a **Continuous Scalar Score** (exact accuracy, recall@k, p95 latency, cost/unit, conversion) without relying on fragile LLM-as-judge vibes?
2. **Realistic Distribution + Blind Held-Out:** Do we already have (or can we cheaply log/shadow) realistic inputs that reflect messy real-world traffic — AND can we lock a blind held-out split so the optimizing agent cannot overfit or reward-hack?
3. **Non-Trivial Search Space:** Is the solution space genuinely combinatorial/noisy (rendering/DPI/OCR, messy real-world parsers, retrieval/ranking, kernel/query perf, multi-model cost/quality routing) — or could a human just fix the 3 bugs deterministically in an afternoon?
4. **Fast Feedback Loop:** Can one candidate evaluate end-to-end in seconds to minutes (with a <60s Fast Gate canary before the full eval)?
5. **Real Business Leverage:** If this scalar improves by 20–50%, does it actually move customer usage, revenue, gross margin, or reliability — or is it polishing an unused bottleneck?

---

## Step 3 — Red-Team Reward Hacking

For the top 1–3 candidates that survive Step 2, explicitly try to **break your own proposed metric**:
- How would a clever, lazy agent cheat the scalar while making the real product worse? (e.g., hallucinating confident answers instead of abstaining, dropping hard rows, caching/mocking away edge cases, overfitting to dev fixtures, shifting latency into memory/cost)
- What exact **Hard Safety Gate** or **blind held-out rule** makes that cheat impossible?

---

## Step 4 — Deliverable (Be Concrete and Concise)

Return:
1. **Executive Verdict (`GO` / `BUILD ORACLE FIRST` / `NO-GO — USE DETERMINISTIC GUARDRAILS`)** in 2–3 sentences. Do not force a `GO` if none genuinely clears the 5 gates.
2. **Subsystem Regime Table:** `| Subsystem | Files | Regime (0/1/2/3) | Why |`
3. **Top Candidate Seams (max 3, ranked by ROI):** For each:
   - Exact editable surface (file paths) vs. immutable surface (what the loop must NEVER touch)
   - **Gate 1 (Hard Safety Ceiling)** + **Gate 2 (Scalar Objective)**
   - **Biggest reward-hacking risk** and the concrete countermeasure
   - **Minimum Viable Oracle:** what's missing today (dataset, shadow logging, scorer script) and the smallest build (<= 1 day) to make it runnable
   - **Expected payoff** (what real user/business metric moves)
4. **Hidden / Creative Angles Considered & Rejected:** 2–3 tempting ideas in this repo that *sound* like RL/hillclimbing on paper but fail the litmus test (and why), so we don't waste time on them later.
5. **Ready-to-Run Hillclimb Spec (ONLY for the #1 `GO` seam, if one exists):** Give a tight 15-line execution spec (Fast Gate command, Full Dev command, Blind Held-Out command, editable files, round budget, and promotion rule) so we can run Round 1 immediately.

## Notes

Distilled from our review of agent-native guardrails, Lauren Tan's deterministic verification hierarchy, and Simon Mo's autonomous inference hillclimbing loop. Designed to say NO-GO honestly on pure CRUD/product work while uncovering narrow scorable seams.
