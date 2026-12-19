---
id: ambitious-prompt-history-audit
title: "Insufficiently Ambitious Prompting Audit (Prompt-History Clustering)"
category: thinking-and-strategy
spell_name: "Scry the Timid Caster"
school: divination
cast_type: sorcery
mp_cost: 110
mp_label: "110 MP · 10–15m"
mana_reserve: mage
mana_mode: burst
ward: read-only
scope: workspace
power: high-leverage
encounters: ["tune-harness"]
model_int: frontier
requires: ["session-logs"]
combos: ["claudemd-session-friction-pruner","cracked-friend-10x-speed"]
purpose: "Cluster your real coding-agent prompt history to catch where narrow, prescriptive instructions capped the model's search space, and rewrite them into high-ambition PDI prompts."
when_to_use: "Weekly or monthly when your agent sessions feel like tedious project management, incremental patching, or micromanaged babysitting."
best_for: ["prompt-coaching","agent-workflows","weekly-review","claude-code"]
tags: ["prompt-history","ambition","pdi","clustering","coaching","meta-prompt"]
source: "@tobi & @dhh (via @davidsenra)"
source_url: "https://x.com/davidsenra/status/2124518974197321782"
tweet_id: "2124518974197321782"
added: "2026-12-14"
---

# Insufficiently Ambitious Prompting Audit (Prompt-History Clustering)

## Prompt

Read my recent coding-agent session transcripts and full user prompt history across projects. Cluster my prompts by pattern and diagnose every place I engaged in "insufficiently ambitious prompting":

1. Project-managing the *how* instead of the outcome: places where my prompt prematurely prescribed a tool, layer, or patch before letting you question whether that was the right problem or architecture.
2. Incrementalism over root-cause deletion or redesign: places where I asked for a timid local tweak when a structural simplification, formal invariant check, or 10x target was within reach.
3. Low-leverage back-and-forth: multi-turn nudges caused by withholding the real mission statement, pass bar, or benchmark up front.

For each cluster:
- Quote 2 to 3 verbatim prompts from my history and explain how my framing constrained your search space.
- Rewrite each quoted prompt as an ambitious "PDI" (Please Do Investigate) prompt: crisp mission/problem statement + hard verification bar, zero premature implementation prescriptions.

End with my top 3 recurring prompting blind spots and 1 copy-pasteable prompt I should run right now on my highest-activity repo. Do not edit any files.

## Notes

Distilled from Tobi Lutke's David Senra podcast breakdown of "insufficiently ambitious prompting" (https://www.youtube.com/watch?v=w0oOxs0WKNk&t=2154, ~35:54 — pulling an engineer's full prompt history, clustering it, and showing where preconceived assumptions constrained the model) combined with DHH's "PDI" (Please Do Investigate) mission-statement prompting (https://www.youtube.com/watch?v=AabK-NTWK5s&t=1168, ~19:28: "this should be faster... I don't want to project manage. I want a PDI.").
