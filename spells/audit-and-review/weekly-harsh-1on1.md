---
id: weekly-harsh-1on1
title: "Weekly Harsh Tech-Lead 1:1 Audit"
category: audit-and-review
spell_name: "Mirror of Unflinching Truth"
school: divination
cast_type: sorcery
mp_cost: 90
mp_label: "90 MP · 5–12m"
mana_reserve: mage
mana_mode: burst
ward: read-only
scope: multi-repo
power: high-leverage
encounters: ["find-bugs"]
model_int: frontier
requires: ["git-history","session-logs"]
combos: ["ambitious-prompt-history-audit","lighten-cognitive-load"]
purpose: "Audit your last 7 days of git commits and Claude sessions for real velocity vs busywork, recurring traps, and planted landmines."
when_to_use: "End of week, before planning next sprint, or when feeling busy without tangible progress."
best_for: ["active-repos","personal-coaching"]
tags: ["audit","retro","1on1","self-review","git","claude-sessions","coaching"]
source: "@Voxyz_ai"
source_url: "https://x.com/Voxyz_ai/status/2124125687283958118"
tweet_id: "2124125687283958118"
added: "2026-11-28"
archived: true
archive_reason: "Generic roleplay repost (@Voxyz_ai); unverified fluff."
---

# Weekly Harsh Tech-Lead 1:1 Audit

## Prompt

Read the last 7 days of git log in this repo (with change stats) and the last 7 days of this project's sessions in ~/.claude/projects/. Then run a 1:1 on me like a sharp-eyed tech lead and evaluate how I'm doing as a developer.

Rules: be direct, don't spare my feelings. Back every judgment with a specific commit or conversation. If the data doesn't show something, skip it, don't make it up. Focus on my commit rhythm, rework, testing habits and where I kept getting stuck. If the sessions are too long, read only my own messages first. Read only, change nothing.

Give it to me in this structure:
1. One-line verdict: was I actually moving this week, or just busy?
2. What I really did well: the most valuable output or calls, with evidence.
3. Habits holding me back: the traps I keep stepping in and the changes I patched over, named directly.
4. Landmines I'm planting: if I keep working like this, where it's most likely to hurt the project within a month.
5. 3 commitments for the next two weeks: concrete changes I can check against git log in two weeks.

## Notes

Read-only audit. Run from any active repo root to evaluate your real commit rhythm, rework, testing habits, and prompting patterns.
