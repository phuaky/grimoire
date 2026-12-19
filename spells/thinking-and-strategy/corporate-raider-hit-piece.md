---
id: corporate-raider-hit-piece
title: "Corporate Raider Day-One Hit Piece"
category: thinking-and-strategy
spell_name: "Fire-Sale Raider's Decree"
school: divination
cast_type: sorcery
mp_cost: 130
mp_label: "130 MP · 10–20m"
mana_reserve: mage
mana_mode: burst
ward: read-only
scope: workspace
power: high-leverage
encounters: ["cut-bloat","burn-tokens"]
model_int: frontier
requires: ["git-history"]
combos: ["currier-speed-magic-words-audit","could-this-be-simpler"]
purpose: "Break sunk-cost pride in your own repo, product, or business by having the agent play a corporate raider who just bought it at a fire sale: write the hit piece on the past, then the day-one turnaround list."
when_to_use: "Yearly or quarterly, or when a system you are proud of just does not work anymore and every review comes back polite."
best_for: ["old-repos","strategy-review","sunk-cost","annual-reset"]
tags: ["corporate-raider","hit-piece","sunk-cost","turnaround","ownership","strategy"]
source: "@tobi (via @davidsenra)"
source_url: "https://www.youtube.com/watch?v=ZSM2uFnJ5bs&t=3988"
tweet_id: ""
added: "2026-12-15"
variables: [{"name":"target_scope","label":"Target Repo, Product, or Business","default":"this repository and product"}]
---

# Corporate Raider Day-One Hit Piece

## Prompt

Play corporate raider. This {{target_scope}} went bankrupt and you bought it on a fire sale. Previous management (me) was crazy. You are marching in on day one, and we need to turn this place around.

Read the code, docs, git history, metrics and plans you can find. Then:

1. Write a hit piece on the past: every way the current architecture, processes, scope and decisions are wrong, wasteful or embarrassing. Back each charge with a file, commit, doc or number. Spare nothing I am obviously proud of. Judge the work, not the people.
2. Answer the competent-CEO question: "If a competent owner had run this from the start, what would they have put in place that does not exist today?"
3. Write the day-one to-do list: the top 5 moves ranked by impact. For each, say what to kill, what to keep, and the first concrete action this week.

Read-only. Change nothing.

## Notes

From Tobi Lutke on the David Senra podcast (https://www.youtube.com/watch?v=ZSM2uFnJ5bs&t=3988, ~1:06:28–1:08:32): "I love to take the view that I'm a corporate raider, and Shopify went bankrupt, and I bought it on a fire sale, and I'm marching in on day one… previous management was crazy… I literally write hit pieces on the past… all of the things that are wrong with the thing I somehow am really proud of." Tobi runs this yearly as a human exercise to break sunk-cost fallacy; adapting it as an agent prompt directly counters LLM politeness toward your own past work.
