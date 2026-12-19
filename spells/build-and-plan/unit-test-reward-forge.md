---
id: unit-test-reward-forge
title: "Unit-Test Reward Forge (olmOCR-2 RLVR)"
category: build-and-plan
spell_name: "Crucible of Binary Truth"
variables: [{"name":"lab_dir","label":"RLVR Lab Directory","default":"lab/rlvr"},{"name":"base_checkpoint","label":"Starting SFT Checkpoint","default":"best SFT checkpoint"}]
school: transmutation
cast_type: ritual
mp_cost: 700
mp_label: "700 MP · GPU Run"
mana_reserve: archmage
mana_mode: channeled
ward: branch-required
scope: whole-repo
power: breakthrough
encounters: ["burn-tokens"]
model_int: frontier
requires: ["fresh-branch","benchmark"]
combos: ["autoresearch-night-shift","verification-first-rewrite"]
purpose: "Eliminate manual OCR/VLM labelling by rendering synthetic documents from invented JSON ground truth, compiling binary unit tests per document, and training with GRPO where reward equals tests passed."
when_to_use: "When fine-tuning a local VLM/OCR document reader on structured invoices, delivery orders, tables, or handwritten corrections."
best_for: ["vlm","ocr","rlvr","grpo","document-extraction"]
tags: ["rlvr","grpo","olmocr","vlm","ocr","synthetic-data","unit-tests"]
source: "Ai2 olmOCR 2 (arXiv 2510.19817)"
source_url: "https://arxiv.org/abs/2510.19817"
tweet_id: ""
added: "2026-12-19"
---

# Unit-Test Reward Forge (olmOCR-2 RLVR)

## Prompt

Build an RLVR stage for the document reader. Work only under {{lab_dir}}/.

1. Test schema. Each synthetic document ships with `tests.jsonl`. Every test is binary and executable:
   - `field_equals(path, value)` (document number, supplier, date, currency)
   - `line_count(doc, n)`
   - `line_field(doc, line_key, field, value)` (qty, unit, unit_price, amount)
   - `pack_math(line_key)` (`packs * pack_size == base_qty` within stated unit)
   - `absent(value)` (a struck-through value must NOT be returned as the quantity)
   - `correction_wins(line_key, value)` (the handwritten correction is the extracted value)
   - `no_extra_lines(doc)` (zero phantom line items not in ground truth)
   - `ref_set_equals(invoice, do_numbers)` (cross-document references match exactly)
2. Reward. `reward = passed / total` for that document. Add two binary format rewards: output parses against the JSON schema; output terminates cleanly. No edit distance, no LLM judge anywhere in the reward.
3. Trainer. Start from {{base_checkpoint}}. Use TRL `GRPOTrainer` (`reward_funcs=[unit_test_reward, schema_reward, eos_reward]`). On a single 96 GB GPU start with QLoRA and 8 completions per document to verify reward movement before scaling.
4. Separation. Training documents must come from template seeds that appear in NO eval split. Print the seed overlap count at start-up and abort if non-zero.
5. Report per-test-type pass rates before and after on dev only. Flag any test type that dropped.
6. Save the 20 worst-reward completions with their rendered page for error-taxonomy coding.

## Notes

Adapted from Ai2 olmOCR 2 (arXiv 2510.19817: +14.2 points on olmOCR-Bench via unit-test GRPO rewards). Keep an SFT checkpoint as fallback since GRPO optimizes pass@1.
