---
id: repo-navigability-retro
title: "Repo Navigability Retro (/retro)"
category: audit-and-review
spell_name: "Pathfinder's Retrospect"
school: divination
cast_type: sorcery
mp_cost: 55
mp_label: "55 MP · 5–10m"
mana_reserve: apprentice
mana_mode: burst
mana_buff: "Cuts Wasted Search Turns"
ward: read-only
scope: whole-repo
power: tactical
encounters: ["find-bugs","tune-harness"]
model_int: any
requires: ["session-logs"]
combos: ["agent-friendly-refactor","prompt-antipattern-audit"]
purpose: "Inspect your last 10 coding-agent sessions to spot where agents burn turns hunting for context or hitting stale docs."
when_to_use: "After a week of heavy coding in a repo, or when sessions feel slow and token-heavy."
best_for: ["active-repos"]
tags: ["retro","navigability","docs","tokens","repo-hygiene","claude-md"]
source: "@mattpocockuk"
source_url: "https://x.com/mattpocockuk/status/2105951409887949107"
tweet_id: "2105951409887949107"
added: "2026-11-28"
archived: true
archive_reason: "Merged with prompt-antipattern-audit into claudemd-session-friction-pruner."
---

# Repo Navigability Retro (/retro)

## Prompt

Read my last 10 coding agent sessions for this repository and find concrete ways to make the repo easier for agents to navigate. Pinpoint where agents took too many turns to find relevant files, misread architecture, or relied on out-of-date docs. Propose the smallest high-leverage doc, index, or layout fixes with evidence from the session logs.

## Notes

Expanded slightly from @mattpocockuk's `/retro` prompt of the day while keeping the exact core ask.
