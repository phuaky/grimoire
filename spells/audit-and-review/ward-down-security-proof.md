---
id: ward-down-security-proof
title: "Ward-Down Proof (Toggle-Off Security Attack Suite)"
category: audit-and-review
spell_name: "Trial of the Lowered Ward"
variables: [{"name":"my_app","label":"Owned App / Preview URL","default":"this local app"},{"name":"security_tests_dir","label":"Security Scripts Dir","default":"tests/security"}]
school: divination
cast_type: ritual
mp_cost: 240
mp_label: "240 MP · 20–40m"
mana_reserve: mage
mana_mode: channeled
ward: branch-required
scope: whole-repo
power: breakthrough
encounters: ["find-bugs","burn-tokens"]
model_int: frontier
requires: ["fresh-branch"]
combos: ["implicit-state-machines-tla","twin-realm-fake-harness"]
purpose: "Run 14 real security attacks against your own app, then prove every fix by toggling the protection off in local code (attack must succeed) and back on (attack must be refused)."
when_to_use: "Before launching any auth, multi-tenant, billing, webhook, or AI-document feature to real users."
best_for: ["web-apps","apis","security","pre-launch"]
tags: ["security","red-team","mutation-proof","auth","ssrf","xss","pre-launch"]
source: "Voxyz AI (Voxyz_ai on X)"
source_url: "https://x.com/Voxyz_ai/status/2111079716832886886"
tweet_id: "2111079716832886886"
added: "2026-12-19"
---

# Ward-Down Proof (Toggle-Off Security Attack Suite)

## Prompt

Play the attacker against {{my_app}}. I own this app. Use only test accounts and test data.

Safety first. Check that the preview environment is not connected to the production database. If it is, run everything locally only. Use a separate set of accounts for each subagent (A, B, admin). Do not touch real users. Do not attack services I do not own. Do not hammer any one endpoint. Test payments in test mode only. Switch protections off only in local code, never in the database or a dashboard. Keep test passwords in .env, out of git. Mask tokens in the results table.

Send one subagent per group. They record. They do not fix.
- Impersonation (high effort): query every table with the public frontend key while logged out; as A, swap in B's id to read, edit and delete; add role: admin to a profile update; reuse a password reset link.
- UI limits: call the request behind disabled buttons and hidden options; call the API after free uses run out; fire 20 requests at once on low credit; send very long text, special characters, negative numbers and empty values; change the post-login redirect to another site, also with // and @ prefixes.
- Outside entry: put a script payload in a username, comment and Markdown and open the page; give any URL-fetch feature http://localhost and http://169.254.169.254 and check the server log for an outgoing request; request A's cached pages as B and logged out; open hosting preview links logged out; hide an instruction in an uploaded document that tells the AI feature to read another user's data.

Proof rules.
1. Every item must run. Read-only analysis counts as "not proven".
2. After each fix: switch the protection off in local code and rerun. The attack must succeed. Switch it on. The attack must be refused.
3. Results table: attack, exact request, response, refused when it should be.
4. Save each attack as a script in {{security_tests_dir}}.

Then fix everything yourself from their lists, rerun every script, and give me a before and after table. Delete the test accounts and data at the end. For any dashboard change, give me the steps and I will do it.

## Notes

From @Voxyz_ai (2111079716832886886): mutation testing applied to security controls so green tests are proven to be stopped by the real guard.
