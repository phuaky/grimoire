---
id: claudemd-session-friction-pruner
title: "CLAUDE.md, Skills & 10-Session Friction Pruner"
category: audit-and-review
spell_name: "Cleanse Obsolete Runes"
job: harness-and-loops
school: purification
cast_type: cantrip
mp_cost: 60
mp_label: "10m · Plan-First"
mana_reserve: apprentice
mana_mode: burst
mana_buff: "-25% Context Drag & Wasted Turns"
ward: plan-first
scope: whole-repo
power: high-leverage
encounters: ["cut-bloat","tune-harness"]
model_int: frontier
requires: ["agent-docs","session-logs"]
combos: ["prose-to-code-ablation-audit","agent-friendly-refactor"]
variables: [{"name":"repo_path","label":"Target Repo Path","placeholder":"e.g. current repository"}]
purpose: "Use the last 10 agent sessions as evidence to prune AGENTS.md, CLAUDE.md, and skills: find where agents wasted turns, then tag every rule KEEP / REWRITE / MOVE_TO_CODE / DELETE before any edit."
when_to_use: "After a model upgrade, after a week of heavy agent work in one repo, or when sessions feel slow, over-hedged, or token-heavy."
best_for: ["active-repos","dot-claude","agent-repos"]
tags: ["retro","navigability","claude-md","agents-md","skills","prompt-audit","anti-patterns","cleanup"]
source: "@RLanceMartin & @mattpocockuk"
source_url: "https://x.com/RLanceMartin/status/2131048506064359751"
tweet_id: "2131048506064359751"
added: "2026-12-15"
---

# CLAUDE.md, Skills & 10-Session Friction Pruner

## Prompt

Target: {{repo_path}}

Part A: Session friction. Read the last 10 coding-agent sessions for this repo. Find each place where an agent:
1. took many turns to find the right file or entry point,
2. followed a stale doc, path, or command,
3. repeated the same failing tool call or test.
Cite the session and turn for each finding.

Part B: Rule audit. Read AGENTS.md, CLAUDE.md, and every skill file. Tag each rule:
- KEEP: product or environment knowledge, or a fix for a failure seen in Part A.
- REWRITE: valid intent, but vague or hedged. Restate it as one plain constraint.
- MOVE_TO_CODE: a check that a script, test, lint rule, or hook can enforce.
- DELETE: a legacy guardrail that current models already follow, a duplicate, or a dead path.
Flag ALL-CAPS, CRITICAL, MUST, and NEVER emphasis that adds no meaning.

Output: one diff table first (rule | file:line | tag | evidence | proposed text). Then list the smallest doc, index, or layout fixes that remove the Part A friction. Do not edit any file until I approve the table.

## Notes

Merges two archived spells: @RLanceMartin's prompt-audit tip (strip guardrails and emphasis written for weaker models) and @mattpocockuk's `/retro` prompt (read the last 10 sessions to find navigation friction). Part A supplies the evidence that Part B uses to decide KEEP or DELETE.
