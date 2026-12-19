---
id: blind-ab-gauntlet
title: "Blind A/B Gauntlet (Unmarked Reference Bar)"
category: demos-and-visuals
spell_name: "Trial of the Unmarked Twin"
variables: [{"name":"artifact","label":"Your Artifact (page, demo, deck, proposal)","default":"this page"},{"name":"reference_comps","label":"2–3 World-Class Reference Comps","default":"the top 2 real-world examples in this category"},{"name":"critic_model","label":"Fresh Critic Model","default":"claude-fable-5-2"},{"name":"max_rounds","label":"Max Rounds","default":"5"},{"name":"budget","label":"Stop Budget","default":"30 minutes"}]
school: divination
cast_type: ritual
mp_cost: 220
mp_label: "220 MP · 20–45m"
mana_reserve: mage
mana_mode: channeled
ward: branch-required
scope: single-page
power: breakthrough
encounters: ["fix-ui","demos-docs","burn-tokens"]
model_int: frontier
requires: ["fresh-branch","live-browser"]
combos: ["could-this-be-simpler","reviewer-mock-rehearsal"]
purpose: "Eliminate agent self-grading on UI, demos, or proposals by pitting your artifact blind (unlabeled A vs B) against real world-class comps until 3 fresh critics in a row pick yours."
when_to_use: "Whenever a landing page, product demo, deck, or visual report looks 'fine' to the builder agent but still feels generic compared to top-tier work."
best_for: ["ui-polish","demos","proposals","landing-pages"]
tags: ["blind-ab","fresh-critic","taste","ui-audit","gauntlet","design"]
source: "Matt Shumer (via @businessbarista, @everestchris6)"
source_url: "https://x.com/businessbarista/status/2102070454081015890"
tweet_id: "2102070454081015890"
added: "2026-12-19"
---

# Blind A/B Gauntlet (Unmarked Reference Bar)

## Prompt

Artifact: {{artifact}} (page, demo, proposal, deck).
Reference bar: {{reference_comps}} (2–3 real, current, world-class examples of the same kind of thing. If I gave none, find them and show me the list before you start).

Run a blind gauntlet. The builder never grades its own work.

1. Screenshot my artifact and each comp at the same viewports (1440x900 and 390x844). Remove logos, names and URLs where you can.
2. Each round, spawn a critic with fresh context ({{critic_model}}). It sees only two unlabeled images, A and B, in random order. It does not know which is mine or what I intended. It returns: which is better, at most 5 ranked reasons, and a fix in numbers for each (px, contrast ratio, word count, seconds).
3. Fix the worst problem first. Re-render. Send to a NEW critic. Never reuse a critic.
4. Stop when 3 different fresh critics in a row pick mine, or after {{max_rounds}} rounds, or at {{budget}}. Do not stop because it "looks good".
5. For a pure taste choice, build both versions and let a blind critic pick. Do not argue it yourself.

Deliver: the critic log (round, pick, reasons, fix applied), before/after screenshots, the final win rate against each comp, and what a human should still check. If a cap hit before 3 wins, say so plainly and name the top unfixed problem.

## Notes

Combines Matt Shumer's Gauntlet Loop (@businessbarista 2102070454081015890) with @everestchris6 (2120175941616128277) on blind A/B taste selection.
