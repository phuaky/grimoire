---
id: feedback-top5-workers
title: "Feedback Sweep → Top 5 Issues → Fire Up Workers"
category: audit-and-review
spell_name: "Armstrong's Five-Worker Muster"
school: divination
cast_type: ritual
mp_cost: 280
mp_label: "280 MP · 25–60m"
mana_reserve: archmage
mana_mode: channeled
ward: plan-first
scope: whole-repo
power: breakthrough
encounters: ["find-bugs","burn-tokens"]
model_int: frontier
requires: ["fresh-branch"]
combos: ["blast-radius-bug-triage","bounded-scoreboard-swarm"]
purpose: "Turn every scattered feedback channel (support transcripts, app reviews, replies, production errors) into a ranked top-5 issue list with root causes, then fire up one worker agent per approved issue."
when_to_use: "When users are complaining in many places, quality feels like it is slipping, and nobody has stitched the signals into one ranked fix list."
best_for: ["product-quality","support-feedback","production-errors","parallel-fixes"]
tags: ["feedback","triage","top-5","workers","quality","support"]
source: "@brian_armstrong (via @davidsenra)"
source_url: "https://www.youtube.com/watch?v=NuoEkfIkKX4&t=3505"
tweet_id: "2123068714765697531"
added: "2026-12-15"
variables: [{"name":"repo_path","label":"Product Repo or Feedback Dir","default":"this repository"}]
---

# Feedback Sweep → Top 5 Issues → Fire Up Workers

## Prompt

Target scope: {{repo_path}}

Go look at all the feedback for this product: support transcripts and tickets, app-store reviews, social replies, production errors and logs, and the issue tracker. Summarize it and bring me back the top five issues.

Rules:
1. Cluster the feedback into distinct issues. Rank them by user pain × frequency × recency. For each issue, give the count of reports and 2–3 verbatim user quotes or error samples as evidence.
2. For each of the top five, find the suspected root cause in the codebase with file and line pointers. Reproduce it if you can. Say "unconfirmed" when you cannot.
3. Scope each issue as one self-contained job for one worker agent: the goal, the files it may touch, and an acceptance probe that proves the fix (a failing test that must pass, or a repro that must stop reproducing).
4. Stop and show me the ranked list. Do not edit anything yet.

After I approve issues, fire up one worker per approved issue, each on its own branch. Each worker must run its acceptance probe and report pass/fail with the PR or diff. Do not merge.

## Notes

Brian Armstrong (Coinbase) on the David Senra podcast (https://www.youtube.com/watch?v=NuoEkfIkKX4&t=3505, ~58:25, "An agent called Retail App Quality"): "I said go look at all the feedback, summarize, bring me back the top five issues and fire up an agent to work on it. And it put five workers on it. A couple of those are almost live in the app now." Includes an explicit approval gate between triage and the parallel worker fan-out so the cast stays bounded.
