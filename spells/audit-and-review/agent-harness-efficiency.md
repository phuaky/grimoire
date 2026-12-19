---
id: agent-harness-efficiency
title: "Agent Harness, Skill & MCP Token-Efficiency Audit"
category: audit-and-review
spell_name: "Conduit of Lean Mana"
job: harness-and-loops
school: enchantment
cast_type: ritual
mp_cost: 200
mp_label: "200 MP · 20–40m"
mana_reserve: mage
mana_mode: channeled
mana_buff: "-40% Spell Cost (Caching & Pruning)"
ward: branch-required
scope: whole-repo
power: breakthrough
encounters: ["tune-harness","cut-bloat"]
model_int: frontier
requires: ["agent-harness","fresh-branch","benchmark"]
combos: ["prose-to-code-ablation-audit","claudemd-session-friction-pruner"]
variables: [{"name":"repo_path","label":"Harness or Repo Path","placeholder":"e.g. agent harness or skill directory"}]
purpose: "Audit a Claude Code or multi-agent harness for prompt-cache breaks, eager tool and skill bloat, and subagent or compaction waste, then land ranked cuts that lower price-weighted cost per solved task with no quality loss."
when_to_use: "When agent runs, MCP setups, skill libraries, or subagent swarms feel slow or expensive, or after adding many tools or skills."
best_for: ["agent-repos","swarm","dot-claude"]
tags: ["harness","tokens","caching","compaction","mcp","skills","subagents","system-prompt","performance"]
source: "@ericzakariasson"
source_url: "https://x.com/ericzakariasson/status/2102853511637774551"
tweet_id: "2102853511637774551"
added: "2026-11-28"
---

# Agent Harness, Skill & MCP Token-Efficiency Audit

## Prompt

Target harness: {{repo_path}}

Goal: lower price-weighted cost per solved task, with no drop in task quality. Measure per task, not per request. Weight output, uncached input, and cached input tokens by their real prices. A change that shrinks each request but adds turns can cost more.

1. Prefix and cache stability. Map the exact request prefix: system prompt, tools, skills, injected context. Flag anything that breaks prompt-cache hits: timestamps or IDs in the prefix, unordered tool or skill lists, and system prompt changes in the middle of a session. Report the cache-hit rate if logs allow it.

2. Eager vs lazy loading. List every MCP tool schema and skill description sent on each turn, with its token count. These tokens are paid before any work starts. Mark each one keep-eager, make-lazy (load on demand), or delete.

3. Fan-out and compaction waste. Find subagents that re-read the same files, tool calls that return unbounded output, compaction that fires too often or drops facts and causes re-work, review loops that run many rounds on nitpicks, and frontier-model turns spent on search or formatting that a cheaper model or a script can do.

4. Ranked cuts. List changes by estimated savings per solved task. For each: what changes, how you estimated it, the quality risk, and how to roll back. Run a fixed smoke benchmark before and after each cut. Land only the cuts that hold quality. Put risky cuts behind a flag or in a proposal.

Report: baseline numbers, the ranked list, the cuts you landed with before/after results, and the gaps you could not measure.

## Notes

Compressed from @ericzakariasson's (Cursor) long harness-efficiency checklist and refocused on Claude Code and multi-agent harnesses. Kept the core rules: measure per solved task, weight by billing type, keep the prefix cache stable, and validate against a benchmark before you land a cut.
