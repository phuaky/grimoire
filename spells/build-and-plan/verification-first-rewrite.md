---
id: verification-first-rewrite
title: "Verification Engineering First, Then Net-New Rewrite"
category: build-and-plan
spell_name: "Oracle-Forged Rebirth"
variables: [{"name":"target_surface","label":"System / Module to Rewrite","placeholder":"e.g. md/read/ or src/billing/"},{"name":"target_language","label":"Target Language","default":"TypeScript (or safest fit)"}]
school: transmutation
cast_type: ritual
mp_cost: 420
mp_label: "420 MP · 45–120m"
mana_reserve: archmage
mana_mode: channeled
ward: branch-required
scope: whole-repo
power: breakthrough
encounters: ["burn-tokens","cut-bloat"]
model_int: frontier
requires: ["fresh-branch","benchmark"]
combos: ["implicit-state-machines-tla","cracked-friend-10x-speed"]
purpose: "Specify what a system truly should be as executable acceptance tests (plus real-traffic replay) first, then rebuild it net-new against that oracle instead of patching legacy code."
when_to_use: "When a module, service, or internal tool is so patched that incremental fixes keep failing, and a weekend net-new rewrite would be cheaper if you could prove it is correct."
best_for: ["legacy-modules","rewrites","internal-tools","safer-language-ports"]
tags: ["verification","acceptance-tests","rewrite","oracle","spec-first","rust"]
source: "@tobi (via @davidsenra)"
source_url: "https://www.youtube.com/watch?v=w0oOxs0WKNk&t=2215"
tweet_id: "2124518974197321782"
added: "2026-12-15"
---

# Verification Engineering First, Then Net-New Rewrite

## Prompt

Do not write new implementation code yet. First do the verification engineering for {{target_surface}}.

Phase 1: Specify (with me)
1. Read the current implementation, its tests, docs and call sites. Write down what the system truly should be: inputs and outputs, states, invariants, error behavior, performance bounds and edge cases. Mark each item as "observed in current code" or "intended". List contradictions for me to decide.

Phase 2: Build the oracle
2. Turn the spec into executable acceptance tests that prove "the thing that was created is good". Include a replay of real fixtures or recorded production traffic if available, and a differential test against the current implementation for the behavior we keep.
3. Run the oracle against the current code. Show me the spec, the pass/fail table and every known-bug test. Stop for my approval.

Phase 3: Rebuild against the oracle
4. On a fresh branch, build a completely net-new implementation (in {{target_language}}) that passes the oracle. Do not port the old code line by line.
5. Report pass/fail per acceptance test, a benchmark old vs new, the lines deleted vs added, and any spec item you could not satisfy. Do not merge or switch traffic.

## Notes

From Tobi Lutke on the David Senra podcast (https://www.youtube.com/watch?v=w0oOxs0WKNk&t=2215, ~36:55 and ~45:07): "most of the work ends up becoming verification engineering, which is like creating acceptance tests" and "against these formal verification methods, maybe unit tests, maybe production traffic, you will rebuild a completely net new code base in a safer language." He describes rewriting Shopify's internal source-repository system as a weekend project (~55:48). Pair with implicit-state-machines-tla to harvest invariants for the spec.
