---
id: twin-realm-fake-harness
title: "Twin Realm (Digital-Twin Headless E2E)"
category: build-and-plan
spell_name: "Forge of the Twin Realm"
variables: [{"name":"app","label":"Target App","default":"this repository"},{"name":"twins_dir","label":"Twins Directory","default":"tests/twins"},{"name":"n","label":"Top User Flows","default":"5"}]
school: conjuration
cast_type: ritual
mp_cost: 400
mp_label: "400 MP · 30–60m"
mana_reserve: archmage
mana_mode: channeled
ward: branch-required
scope: whole-repo
power: breakthrough
encounters: ["find-bugs","burn-tokens"]
model_int: frontier
requires: ["fresh-branch","benchmark"]
combos: ["ward-down-security-proof","holdout-scenario-factory"]
purpose: "Build stateful digital-twin fake servers at the network edge for every third-party integration and drive the unmodified app headless against them, asserting only user-level outcomes."
when_to_use: "When unit mocks restate the code, flaky third-party APIs block fast E2E testing, or you want agents to ship verified changes with network egress blocked."
best_for: ["active-repos","e2e-testing","integrations","spare-tokens"]
tags: ["digital-twin","e2e","headless","stateful-mocks","testing","verification"]
source: "Peter Albert (peter_albert_ on X)"
source_url: "https://x.com/peter_albert_/status/2127679990468669698"
tweet_id: "2127679990468669698"
added: "2026-12-19"
---

# Twin Realm (Digital-Twin Headless E2E)

## Prompt

Build a digital-twin test realm for {{app}}. Do not change product behavior.

1. Inventory. List every third-party service this app calls (payments, mail, chat, storage, auth, LLM, webhooks). For each one give: the client module, every route we call, and the env var or config key that holds its base URL. A hard-coded base URL is a blocker. List it.
2. Twins. For each service, build a stateful fake server under {{twins_dir}} that mirrors only the routes we call. State lives in memory. Each test seeds it. A write must be visible to a later read (send a message, then search finds it). Add the failures we must survive: timeout, 429, 5xx, duplicate webhook, out-of-order webhook.
3. Headless driver. Give agents a programmatic way to drive the product without the UI (CLI or internal API), so a full user flow runs in seconds.
4. Flows. Write one headless E2E test for each of the top {{n}} user flows, against the twins. Assert user-level outcomes only. Never assert internal calls.
5. Fidelity proof. For each twin route, record one real sandbox-account exchange as a contract fixture. Assert the twin returns the same shape. A twin route with no fixture is "unproven".
6. Bite proof. For each flow, break the app once with a one-line fault. Show the test fails. Revert the fault.
7. Run the suite with network egress blocked. It must pass twice in a row.

Report a table: service, routes mirrored, contract fixtures, flows covered, bite proof, suite wall time. Stop before you wire this into CI. Show me the diff.

## Notes

Distilled from @peter_albert_ (2127679990468669698) on stateful Digital Twins for third-party APIs, hardened with contract-fixture fidelity checks and one-line bite proofs.
