---
id: mcp-safety-tasks-audit
title: "MCP Safety, Elicitation & Async Tasks Audit"
category: audit-and-review
spell_name: "Aegis of Bound Tools"
school: divination
cast_type: sorcery
mp_cost: 110
mp_label: "110 MP · 10–15m"
mana_reserve: mage
mana_mode: burst
ward: read-only
scope: workspace
power: high-leverage
encounters: ["find-bugs","tune-harness"]
model_int: frontier
requires: ["agent-harness"]
combos: ["agent-harness-efficiency"]
proof_note: "236 saves · 1.48x save/like · 40.7K views"
purpose: "Audit connected MCP servers and custom MCP code against Claude Code's MCP tasks and elicitation spec to catch unconfirmed destructive tools, blocking long-running tools, and broken task prerequisites."
when_to_use: "When running multiple MCP servers (email, messaging, databases, cloud, GitHub) or building custom MCP tools."
best_for: ["mcp-servers","comms","dot-claude","agent-setup"]
tags: ["mcp","security","elicitation","async-tasks","audit","claude-code","safety"]
source: "@Voxyz_ai"
source_url: "https://x.com/Voxyz_ai/status/2125302499548750250"
tweet_id: "2125302499548750250"
added: "2026-11-28"
archived: true
archive_reason: "Niche checklist repost (@Voxyz_ai); low daily signal."
---

# MCP Safety, Elicitation & Async Tasks Audit

## Prompt

Read the MCP tasks and elicitation sections of this doc: https://code.claude.com/docs/en/mcp

Then check the MCP servers I'm connected to, and any MCP server code in this repo (say so if there isn't any). Find three kinds of problems:
1. Tools that run for minutes (builds, test runs, exports, research): for my own code, tell me how to make them return a task; for other people's servers, tell me whether they support tasks.
2. Tools that fill in missing parameters on their own, or do something irreversible without confirming: they should ask me first through an elicitation. If an Elicitation hook I've set up would confirm these for me automatically, flag that too.
3. Anything in my setup that keeps tasks from working: go through the conditions the doc lists one by one, including version, environment variables, third-party providers, subagents and claude -p.

For each problem, name the tool or setting, what happens now, and the smallest change.

Show me your recommendations first. Don't change anything yet.

## Notes

Read-only safety audit from @Voxyz_ai (2125302499548750250) referencing https://claude.com/blog/skills-over-mcp-tasks-and-more. Always inspect recommendations before modifying hooks or MCP server configs.
