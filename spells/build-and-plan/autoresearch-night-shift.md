---
id: autoresearch-night-shift
title: "Autoresearch Night Shift (Fixed-Budget Keep-or-Revert)"
category: build-and-plan
spell_name: "Karpathy's Eternal Watch"
variables: [{"name":"target_metric","label":"Frozen Eval Metric","default":"dev_pass"},{"name":"time_budget","label":"Fixed Wall-Clock Budget Per Run","default":"15 minutes"}]
school: conjuration
cast_type: ritual
mp_cost: 650
mp_label: "650 MP · Overnight"
mana_reserve: archmage
mana_mode: channeled
ward: branch-required
scope: whole-repo
power: breakthrough
encounters: ["burn-tokens","cut-bloat"]
model_int: frontier
requires: ["fresh-branch","benchmark"]
combos: ["unit-test-reward-forge","cracked-friend-10x-speed"]
purpose: "Run an autonomous overnight hillclimb with a frozen eval file, one editable lab folder, a fixed wall-clock budget per experiment, and git keep-or-revert."
when_to_use: "When optimizing a model, prompt, parser, or hot path against a real automated benchmark and you want dozens of disciplined one-change experiments overnight."
best_for: ["ml-evals","performance","vlm-tuning","overnight-runs"]
tags: ["autoresearch","karpathy","hillclimb","keep-or-revert","overnight","benchmark"]
source: "Andrej Karpathy; Tobi Lütke (Shopify)"
source_url: "https://github.com/karpathy/autoresearch"
tweet_id: ""
added: "2026-12-19"
---

# Autoresearch Night Shift (Fixed-Budget Keep-or-Revert)

## Prompt

Setup:
1. Create branch `autoresearch/<date-tag>` from main. It must not exist yet.
2. Read: README.md, `frozen/eval.py` (DO NOT MODIFY), `lab/train.py`, `lab/config.yaml`, `ledger/taxonomy.md`.
3. Confirm dev and holdout splits exist. Never open the sealed test split.
4. Create `ledger/results.tsv` with the header only. The first run is the unmodified baseline.

Rules:
- You CAN edit: anything under `lab/` (model/prompt/config/hyperparameters/augmentation/decoding).
- You CANNOT: edit `frozen/`, install packages, read holdout items, change the time budget, or copy any test item into training data.
- Metric: `{{target_metric}}`, printed by `frozen/eval.py`. Higher is better.
- Budget: every run stops at {{time_budget}} wall clock. Fixed budget makes every run comparable so the loop cannot win by training longer.
- Simplicity tie-break: equal score with less code or config is a keep. A tiny gain that adds ugly complexity is a discard.
- One change per experiment. Write the hypothesis in `ledger/hypotheses.md` BEFORE the run, naming the failure category it targets.

Loop:
1. Check git state.
2. Take the next hypothesis. Edit `lab/` for that one change. `git commit`.
3. Run train + eval redirected to `run.log` (never tee full logs into your context).
4. Grep summary metrics from `run.log`. Empty = crash (`tail -n 50 run.log`, fix if trivial, else log `crash` and revert).
5. Append to `ledger/results.tsv`: commit, metric, status, hypothesis, target_category.
6. If `{{target_metric}}` beats best by more than the noise floor, mark `candidate` and request a holdout check. Otherwise `git reset --hard` to the last kept commit.
7. Every 10 experiments, re-read `ledger/taxonomy.md` and the last 10 rows. Stop repeating ideas that failed twice.

NEVER STOP until manually interrupted or the explicit run cap is reached.

## Notes

Adapted from karpathy/autoresearch (`program.md`) and Shopify's autoresearch generalization (~100 experiments overnight; Liquid 53% faster).
