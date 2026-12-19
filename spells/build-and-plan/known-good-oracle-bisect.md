---
id: known-good-oracle-bisect
title: "Known-Good Oracle Bisect Swarm"
category: build-and-plan
spell_name: "Carlini's Bisect Legion"
variables: [{"name":"target_system","label":"Target System","default":"the new implementation"},{"name":"known_good_reference","label":"Known-Good Reference Oracle","default":"the reference implementation"},{"name":"corpus","label":"Test Corpus","default":"the conformance suite"},{"name":"units","label":"Bisectable Units","default":"modules"}]
school: conjuration
cast_type: ritual
mp_cost: 800
mp_label: "800 MP · 60–180m"
mana_reserve: archmage
mana_mode: channeled
ward: branch-required
scope: whole-repo
power: breakthrough
encounters: ["burn-tokens","find-bugs"]
model_int: frontier
requires: ["fresh-branch","benchmark"]
combos: ["verification-first-rewrite","holdout-scenario-factory"]
purpose: "Split one giant failing rewrite or port into dozens of independent parallel tasks by bisecting against a known-good reference oracle and claiming tasks via git lock files."
when_to_use: "When porting, rewriting, or hardening a complex engine where a known-good reference exists and parallel agents keep colliding on the same monolithic failure."
best_for: ["rewrites","compilers","parsers","engines","spare-tokens"]
tags: ["swarm","oracle","bisect","git-locks","parallel-agents","carlini"]
source: "Nicholas Carlini (Anthropic)"
source_url: "https://www.anthropic.com/engineering/building-c-compiler"
tweet_id: ""
added: "2026-12-19"
---

# Known-Good Oracle Bisect Swarm

## Prompt

Mission: make {{target_system}} behave the same as {{known_good_reference}} on {{corpus}}.

You are one of several identical agents. You start in a fresh sandbox with no memory. Read README.md and PROGRESS.md before you do anything else.

1. CLAIM. Pick one failing item. Write current_tasks/<short-name>.txt, commit, push. If the push is rejected, another agent has the task. Pick a different one.
2. ORACLE, NOT OPINION. {{known_good_reference}} is ground truth. For a failure you cannot localise, build a hybrid run: send most {{units}} through the reference and only a subset through {{target_system}}. Halve the subset until one unit (or one pair of units) reproduces the failure. Fix only that.
3. FAST CHECK. Run `./test.sh --fast` before every push. It runs a 10% sample seeded by your agent id, so your sample is stable and other agents cover the rest. Run the full suite only when --fast is green.
4. QUIET HARNESS. Never print logs into your context. The harness prints a short summary and writes the rest to logs/. Each failure is one line: `ERROR <test-id> <reason>`. Use grep on that line.
5. NO REGRESSION. A push must not lower the pass count. If it does, revert your commit.
6. EXIT CLEAN. Pull, merge, push, delete your claim file. Append three lines to PROGRESS.md: what you fixed, what you tried that failed, the next best task.

Finish one task, then stop. The loop restarts you with a clean context.

## Notes

Distilled from Nicholas Carlini (Anthropic Engineering, Feb 2026) — 16 agents, ~2,000 sessions, building a 100k-line Rust C compiler that builds Linux 6.9. Always run unattended loops inside an isolated container sandbox.
