---
id: messy-repo-deep-rip
title: "Messy Repo Deep Rip (Delete, Simplify, Live-Browser Fix)"
category: audit-and-review
spell_name: "Purge of the Dormant Repo"
school: purification
cast_type: ritual
mp_cost: 600
mp_label: "600 MP · 30–60m"
mana_reserve: archmage
mana_mode: channeled
ward: branch-required
scope: whole-repo
power: breakthrough
encounters: ["cut-bloat","find-bugs","burn-tokens"]
model_int: frontier
requires: ["fresh-branch","live-browser"]
combos: ["agent-friendly-refactor","could-this-be-simpler"]
purpose: "Let a frontier model rip through an older or messy repository: delete dead code, simplify bloat, run the app in Chrome, screenshot every page, and fix high-confidence bugs."
when_to_use: "When you have spare tokens or a new model drops and you want to revive, clean up, or harden an old repo."
best_for: ["old-projects","web-apps","active-repos","spare-tokens"]
tags: ["spare-tokens","rip","cleanup","delete","simplify","browser","audit","revival"]
source: "@Voxyz_ai"
source_url: "https://x.com/Voxyz_ai/status/2124548469540974596"
tweet_id: "2124548469540974596"
added: "2026-11-28"
archived: true
archive_reason: "Low-signal repost (@Voxyz_ai); superseded by targeted active audits."
---

# Messy Repo Deep Rip (Delete, Simplify, Live-Browser Fix)

## Prompt

Read this entire project and find everything that's broken, inconsistent, inefficient, or no longer needed. Prefer deleting over simplifying, simplifying over optimizing, and optimizing over automating. Run my app, open every page in Chrome yourself and screenshot it. List the 5 biggest hierarchy and density problems first. Fix what you're sure about and list the rest for me to review.

## Notes

Work on a fresh branch so every deletion and cleanup commit is easy to inspect or revert. If the repo is a CLI/backend with no web UI, substitute running the full test suite and exercising every CLI entrypoint/endpoint end-to-end.
