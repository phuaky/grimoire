---
id: prose-to-code-ablation-audit
title: "Agent-Facing Prose to Executable Code + Blinded Ablation Eval"
category: audit-and-review
spell_name: "Trial of Blinded Ablation"
school: purification
cast_type: ritual
mp_cost: 550
mp_label: "550 MP · 30–60m"
mana_reserve: archmage
mana_mode: channeled
mana_buff: "Proves & Cuts Context Bloat"
ward: branch-required
scope: whole-repo
power: breakthrough
encounters: ["cut-bloat","tune-harness"]
model_int: frontier
requires: ["agent-docs","fresh-branch","benchmark"]
combos: ["agent-harness-efficiency","agent-friendly-refactor"]
proof_note: "60.5K saves · 2.51x save/like · 3.17M views"
purpose: "Convert unstructured agent-facing docs, rules, and skills into executable code, types, lints, and tests, then prove empirically via blinded A/B/C ablation what text actually earns its context window."
when_to_use: "When AGENTS.md, skills, or spec docs have grown large and you want to replace enforceable prose with CI checks and delete instructions that fail a pre-registered ablation eval."
best_for: ["active-repos","agent-repos"]
tags: ["ablation","eval","agents-md","skills","context-window","lints","tests","pruning"]
source: "@poteto"
source_url: "https://x.com/poteto/status/2128595523787431957"
tweet_id: "2128595523787431957"
added: "2026-12-13"
---

# Agent-Facing Prose to Executable Code + Blinded Ablation Eval

## Prompt

Audit all unstructured agent-facing text in this repo (AGENTS.md, skills, cursor rules, architecture/spec markdown docs) and replace as much of it as possible with executable code, types, lints, and tests. Then prove empirically what text actually earns its context window.

1. Inventory: list every doc, rule, and skill file, its byte size, and classify each claim into:
   - Restates code or types (delete)
   - Mechanically enforceable (convert into a linter, compiler check, typed API, or test, then delete the prose)
   - Irreducible judgment call (candidate to keep, only if concise)

2. Prune and enforce: move enforceable rules into CI/lints/tests first, delete the dead prose, and shrink root instructions to only what automated checks cannot catch.

3. Run a blinded ablation eval before keeping any remaining instructions/skills:
   - Pick 1 to 2 representative real tasks from this repo with an objective rubric and stress tests.
   - Pre-register a prune rule before running (for example: drop the larger text set unless its median beats the smaller set by at least 2 points).
   - Run 3 fresh isolated replicates per condition on clean commits that differ ONLY in the text under test:
     - A: full current instructions/skills
     - B: domain-only instructions
     - C: minimal root instructions only (0 skills/extra docs)
   - Audit transcripts for leaks (verify which files were actually opened vs just sitting in the system prompt).
   - Grade blinded diffs + built artifacts only (strip branch names, SHAs, and notes) using a separate judge model + automated probe tests.

4. Report the scorecard, which docs/skills were never opened, where extra text hurt or helped, and delete everything that fails the pre-registered prune rule. Turn any recurring failure modes into tests or lints, not new prose.

## Notes

Full 1,850-char tweet prompt captured via FxEmbed (local bookmark snapshot truncated at 1,000 chars). 60.5K bookmarks, 24.1K likes, 3.17M views (2.51x bookmark-to-like ratio).
