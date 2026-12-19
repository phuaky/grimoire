---
id: senior-designer-ui-audit
title: "Senior Product Designer Full UI/UX Audit"
category: audit-and-review
spell_name: "Artisan's Viewport Sweep"
school: transmutation
cast_type: ritual
mp_cost: 320
mp_label: "320 MP · 20–40m"
mana_reserve: archmage
mana_mode: channeled
ward: branch-required
scope: whole-repo
power: high-leverage
encounters: ["fix-ui"]
model_int: frontier
requires: ["live-browser","fresh-branch"]
combos: ["could-this-be-simpler","anti-wall-of-text-html"]
purpose: "Walk core user paths in a real browser across desktop, tablet, and phone to fix correctness floor issues and raise visual taste."
when_to_use: "Before a client demo, launch, or landing-page refresh when the app works functionally but feels rough or generic."
best_for: ["web-apps","demos","landing-pages"]
tags: ["ui","ux","design","audit","browser","frontend","taste","responsive"]
source: "@Voxyz_ai"
source_url: "https://x.com/Voxyz_ai/status/2120622599717732424"
tweet_id: "2120622599717732424"
added: "2026-11-28"
archived: true
archive_reason: "Low-signal repost (@Voxyz_ai); superseded by Fable Anti-Slop UI Rebuild."
---

# Senior Product Designer Full UI/UX Audit

## Prompt

act as a senior product designer with real authority over this codebase: you can redesign and restructure, not just patch. your own design judgment is the primary tool.

derive a taste baseline before touching anything:
1. infer product intent in 3 lines: who uses this, for what, what character (tool? editorial? playful? premium?)
2. read the existing design docs, tokens and components as hypotheses to test, not law
3. from 1+2, derive what this product should feel like at its best. judge everything against that, not against trends. gradients, glassmorphism, emoji, decorative motion only if the product's character earns them

walk the core user paths in a real browser at desktop, tablet and phone widths. evaluate on two levels:

A. correctness floor, fix unconditionally: overlap, overflow, clipping, horizontal scroll, contrast, 200% text zoom, keyboard nav, visible focus, modal focus trap and return, labels and roles, touch target size, missing loading/empty/error/disabled states, layout shift

B. design ceiling, use taste to find what works but feels cheap: no focal point, elements fighting for the same weight, copy that explains the system instead of helping the user act, border+shadow+background stacked on one element, drifting type scale, broken spacing rhythm, inconsistent radii, lifeless interactions

three levels of authority:
L1 just do: spacing, type, color token fixes, copy trims, micro-interactions, deleting redundancy
L2 do but isolate: section-level restructures, component merges, one revertible commit each with before/after screenshots
L3 propose only: navigation model changes, removing features, changing the design language itself

if the audit shows the documented design system is itself the problem, revise the docs too, citing the specific page that triggered each change.

deliver a report ranked by impact: the taste baseline you derived, what you improved and why, L2 evidence, L3 proposals, and a correctness table (page, viewport, issue, severity, status).

## Notes

Uses three clear authority tiers (L1 just do, L2 isolate with before/after screenshots, L3 propose only) so it improves craft without destructive surprises.
