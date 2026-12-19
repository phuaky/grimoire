---
id: holdout-scenario-factory
title: "Holdout Scenario Factory"
category: build-and-plan
spell_name: "Wall of the Unseen Trial"
variables: [{"name":"product","label":"Product / App","default":"this product"},{"name":"user_type","label":"Target User","default":"real end user"},{"name":"n_scenarios","label":"Scenario Count","default":"10"},{"name":"k","label":"Runs Per Scenario","default":"3"},{"name":"bar","label":"Satisfaction Bar","default":"0.90"}]
school: conjuration
cast_type: ritual
mp_cost: 600
mp_label: "600 MP · 45–90m"
mana_reserve: archmage
mana_mode: channeled
ward: branch-required
scope: whole-repo
power: breakthrough
encounters: ["find-bugs","burn-tokens"]
model_int: frontier
requires: ["fresh-branch"]
combos: ["twin-realm-fake-harness","known-good-oracle-bisect"]
purpose: "Prevent builder agents from gaming or rewriting tests by storing end-to-end user scenarios outside the repo and scoring real recorded trajectories with fresh-context judges."
when_to_use: "When both implementation and tests are agent-written and you need real proof that the product actually satisfies a user."
best_for: ["agent-factories","e2e-verification","product-builds","spare-tokens"]
tags: ["holdout","scenarios","fresh-judge","satisfaction","strongdm","verification"]
source: "Justin McCarthy (StrongDM AI)"
source_url: "https://factory.strongdm.ai/"
tweet_id: ""
added: "2026-12-19"
---

# Holdout Scenario Factory

## Prompt

We build {{product}} with a holdout wall. There are three roles. Each role has its own working directory. A role must never read another role's directory.

ROLE A: BUILDER (works in repo/)
- Input: specs/*.md only. You cannot see scenarios/.
- Build until your own tests pass. You may write any tests you want. They do not count.

ROLE B: SCENARIO AUTHOR (works in scenarios/, outside the repo)
- Write end-to-end user stories for {{user_type}}. Each story has: starting state, the user's goal in the user's words, the steps a real user would try, and what a satisfied user would see at the end.
- Write {{n_scenarios}} stories. Include wrong turns, retries, and hostile input.
- Never describe implementation. Never share a story with the builder.

ROLE C: JUDGE (fresh context for each trajectory)
- Input: one scenario and one recorded trajectory of the running product. No source code.
- Answer: would this user be satisfied? Reply SATISFIED or NOT, plus one sentence.
- Report satisfaction = satisfied trajectories / all trajectories. Run each scenario {{k}} times, because one pass proves little.

LOOP: Builder ships. Judge scores. The builder receives only the satisfaction number and the judge's one-sentence reasons, never the scenario text.
Stop when satisfaction >= {{bar}} on two runs in a row.

TWINS: for each third-party service the product calls, build a behavioural clone so scenarios run fast without rate limits.

## Notes

Distilled from StrongDM AI Software Factory (Feb 2026) and Simon Willison's review. Solves the "agent rewrites the tests to pass" failure mode with a hard holdout boundary.
