---
id: blast-radius-bug-triage
title: "Blast-Radius Bug Triage (Prevalence → Root Cause → Fix → Owner)"
category: audit-and-review
spell_name: "Alter-Ego Bug Hound"
variables: [{"name":"bug_report","label":"Bug Description (what, where, when)","placeholder":"e.g. Invoice PDF export fails on multi-page scans"}]
school: divination
cast_type: sorcery
mp_cost: 120
mp_label: "120 MP · 10–20m"
mana_reserve: mage
mana_mode: burst
ward: plan-first
scope: whole-repo
power: high-leverage
encounters: ["find-bugs"]
model_int: frontier
requires: ["fresh-branch"]
combos: ["feedback-top5-workers","implicit-state-machines-tla"]
purpose: "When one bug report lands, check how widespread it is before fixing it, then root-cause it in the code, propose a fix, and hand it to the right reviewer."
when_to_use: "The moment you or a user hits a bug and you need to know whether it is a one-off or a widespread issue, and get a reviewable fix to the right owner in minutes."
best_for: ["bug-reports","support-triage","production-issues","small-teams"]
tags: ["bug","triage","prevalence","root-cause","handoff","support"]
source: "@luke10ferrari (via @davidsenra)"
source_url: "https://www.youtube.com/watch?v=MCbHnlpwZf0&t=5493"
tweet_id: "2099136019572666507"
added: "2026-12-15"
---

# Blast-Radius Bug Triage (Prevalence → Root Cause → Fix → Owner)

## Prompt

I noticed this bug: {{bug_report}}.

1. Blast radius first: go to our support tickets, user feedback, error logs and monitoring to check whether I just got unlucky or whether this is a widespread issue. Report back with counts, first-seen date, affected segments (platform, version, plan, region) and 2–3 matching reports, so we know how to prioritize it.
2. Separately, look into the codebase for the root cause. Reproduce it if you can. Point to the exact files and lines, and explain why it happens.
3. If you find it, propose a minimal fix on a new branch with a test that fails before the fix and passes after it.
4. Name the owner who should review it (from git blame / CODEOWNERS / recent committers), and draft a short handoff note to them: impact, root cause, fix, how to verify. Do not merge or deploy.

If prevalence is near zero and the fix is risky, say so and recommend "log and wait" instead of a fix.

## Notes

Shared by Luca Ferrari (Bending Spoons CEO) on the David Senra podcast (https://www.youtube.com/watch?v=MCbHnlpwZf0&t=5493, ~1:32:03), relaying a prompt typed by the Evernote GM into Bending Spoons' internal Slack agent: check the support tool for "whether it's just I got unlucky or if it's a widespread phenomenon", report back for prioritization, inspect the codebase for root causes, propose a fix, and ping the lead engineer for review. Checking prevalence before patching stops teams from burning cycles on risky one-offs.
