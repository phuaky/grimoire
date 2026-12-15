---
id: transcript-to-operator-audit
title: "Transcript / Podcast -> Project & Business Audit Prompt Compiler"
category: thinking-and-strategy
spell_name: "Distill the Elder's Counsel"
school: divination
cast_type: sorcery
mp_cost: 75
mp_label: "75 MP · 5–10m"
mana_reserve: mage
mana_mode: burst
ward: read-only
scope: workspace
power: high-leverage
encounters: ["tune-harness"]
model_int: frontier
requires: ["loom-or-notes"]
combos: ["currier-speed-magic-words-audit","ambitious-prompt-history-audit"]
purpose: "Compile any founder, operator, or investor podcast transcript into a self-contained, local-evidence-grounded project and business audit prompt (zero persona roleplay)."
when_to_use: "Whenever you read or listen to a high-signal operator interview or podcast and want to turn their mental models and hard benchmarks into a reusable workspace audit."
best_for: ["strategy","prompt-coaching","agent-workflows","personal-os"]
tags: ["podcast","transcript","meta-prompt","compiler","strategy","pdi","audit","advisor"]
source: "Operator Playbook"
source_url: ""
tweet_id: ""
added: "2026-12-14"
---

# Transcript / Podcast -> Project & Business Audit Prompt Compiler

## Prompt

Read the attached transcript or podcast with an individual operator, founder, or investor. Do NOT summarize the episode and do NOT write a persona-roleplay prompt ("Act as [Name] and chat with me").

Extract the speaker's non-obvious operating mechanisms — contrarian distinctions, hard compression ratios/benchmarks, disqualifiers, and diagnostic tells — and compile them into a standalone, self-contained Project & Business Diagnostic Prompt I can run inside a coding/Chief-of-Staff agent across my repositories and business workspace.

Compilation rules:
1. Strip host banter, ad reads, biographical trivia, and generic startup truisms. Keep only load-bearing rules where standard operator intuition does X, the speaker's empirical scar tissue demands Y, and there is an observable tell in code, git velocity, product copy, pricing, or deal logs.
2. Make the compiled prompt 100% self-contained: inline the speaker's concrete benchmarks, ratios, and decision tests inside each cluster so an agent running the prompt later needs zero access to the original transcript.
3. Point the compiled prompt at real local evidence on disk — never have it ask me for a self-reported business summary first.

Output two sections only:

A. Distilled Operating Laws (3 to 5 bullets):
Each bullet formatted as `<Conventional Trap> -> <Speaker's Rule + Hard Benchmark/Tell>`.

B. Compiled Diagnostic Prompt (one clean copy-pasteable block) in this exact structure:

Read my active project repositories, recent git commit history and timestamps, business/account logs, landing pages and offer copy, and recent coding-agent session transcripts. Cluster my current projects and business moves by pattern and diagnose every place I engaged in "[Speaker's Core Failure Diagnosis]":

1. [Failure Pattern 1] over [Speaker's Counterfactual Standard]: places where I [observable anti-pattern in scope, speed, architecture, copy, or GTM] instead of [speaker's concrete mechanism + benchmark].
2. [Failure Pattern 2] over [Speaker's Counterfactual Standard]: places where I ...
3. [Failure Pattern 3] over [Speaker's Counterfactual Standard]: places where I ...
(Use 3 to 5 clusters total — zero generic platitudes.)

For each cluster:
- Quote or cite 2 to 3 concrete receipts from my repos, git log, account/deal docs, product copy, or session history, and explain how my framing, pace, or mental model constrained the business outcome.
- Rewrite each cited item as an ambitious "PDI" (Please Do Investigate / Execute) counterfactual move: crisp business/product mission + hard time and customer/revenue verification bar, zero startup theater or premature implementation prescriptions.

End with my top 3 recurring operator blind spots through [Speaker]'s lens and 1 copy-pasteable prompt I should run right now on my highest-leverage repo or business bottleneck. Do not edit any files.

## Notes

Replaces low-leverage "Act as [Guest]" persona roleplay with an adversarial, evidence-grounded diagnostic rubric modeled on the prompt-history PDI clustering pattern.
