---
id: reviewer-mock-rehearsal
title: "Mock-Reviewer Rehearsal (Predict What the Reviewer Will Say)"
category: audit-and-review
spell_name: "Echo of the Reviewer"
variables: [{"name":"reviewer","label":"Reviewer Name / Role","placeholder":"e.g. Tobi or client finance lead"},{"name":"reviewer_handle","label":"GitHub Handle","placeholder":"e.g. tobi"},{"name":"artifact","label":"Target Diff / Proposal","placeholder":"e.g. PR #42 or scope doc"}]
school: divination
cast_type: sorcery
mp_cost: 90
mp_label: "90 MP · 8–15m"
mana_reserve: mage
mana_mode: burst
ward: read-only
scope: diff
power: high-leverage
encounters: ["find-bugs","demos-docs"]
model_int: frontier
requires: ["git-history"]
combos: ["could-this-be-simpler","corporate-raider-hit-piece"]
purpose: "Mine a reviewer's past review comments to predict, ranked by likelihood, what they will say about your current proposal or diff, so you fix it before the real review."
when_to_use: "Before a PR review, design review, phase-gate meeting, or client deliverable when the reviewer's history (PR comments, memo feedback, client notes) is available."
best_for: ["pr-review","design-review","client-deliverables","phase-gates"]
tags: ["review","rehearsal","prediction","feedback-history","pre-review"]
source: "@tobi (via @davidsenra)"
source_url: "https://www.youtube.com/watch?v=ZSM2uFnJ5bs&t=3829"
tweet_id: ""
added: "2026-12-15"
---

# Mock-Reviewer Rehearsal (Predict What the Reviewer Will Say)

## Prompt

Mock-do the review before the real one.

1. Read {{reviewer}}'s past review history that you can reach: PR review comments (`gh pr list --search "reviewed-by:{{reviewer_handle}}"` / `gh api` review comments), issue and design-doc comments, or the feedback notes I point you to.
2. Build a short model of how they review: what they always flag, what they approve fast, their pet peeves and the questions they always ask. Quote 1–2 real past comments for each pattern.
3. Mock-review {{artifact}} as them. List what they will probably say, ranked by likelihood. For each item, cite the past comments that predict it, and suggest the fix.
4. Mark the items I can fix in under 10 minutes. Do not edit anything.

## Notes

From Tobi Lutke on the David Senra podcast (https://www.youtube.com/watch?v=ZSM2uFnJ5bs&t=3829, ~1:03:49–1:04:20). At Shopify, teams heading into a phase-transition review "can use an AI to preview what the transition will be like because it's trained on all the other reviews I've ever done. So they can sort of mock-do it and figure out what I will probably say. That saves me a lot of time." Works for any reviewer whose feedback history you can read, including a client's past notes.
