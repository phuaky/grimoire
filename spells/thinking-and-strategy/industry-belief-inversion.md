---
id: industry-belief-inversion
title: "Industry-Belief Inversion (Scraped-Corpus Market Heresy)"
category: thinking-and-strategy
spell_name: "Heresy of the Whole Market"
variables: [{"name":"market","label":"Target Market / Category","default":"this market"},{"name":"my_angle","label":"My Current Angle / Wedge","default":"my current wedge"},{"name":"corpus_dir","label":"Raw Corpus Output Dir","default":"research/corpus"}]
school: divination
cast_type: ritual
mp_cost: 260
mp_label: "260 MP · 25–45m"
mana_reserve: archmage
mana_mode: channeled
ward: read-only
scope: multi-repo
power: breakthrough
encounters: ["burn-tokens","demos-docs"]
model_int: frontier
requires: ["none"]
combos: ["corporate-raider-hit-piece","currier-speed-magic-words-audit"]
purpose: "Scrape competitor pricing, annual reports, 100+ reviews, and buyer forums into raw text, then invert the industry's unchallenged beliefs and steelman-attack your wedge."
when_to_use: "When evaluating a new market, product pivot, or channel wedge and ordinary market research only returns generic summaries."
best_for: ["market-research","strategy","positioning","spare-tokens"]
tags: ["market-research","inversion","beliefs","vc-steelman","corpus","strategy"]
source: "Guillaume Bardet (GuillaumeBardet on X)"
source_url: "https://x.com/GuillaumeBardet/status/2118657239217041552"
tweet_id: "2118657239217041552"
added: "2026-12-19"
---

# Industry-Belief Inversion (Scraped-Corpus Market Heresy)

## Prompt

Market: {{market}}. My current angle: {{my_angle}}.

Phase 1, raw material. Parallel workers, one source type each. Save raw text to {{corpus_dir}}. No summaries yet.
- 25–40 competitor sites: pricing pages, case studies, docs.
- The last 2–4 earnings calls or annual reports from the 3–5 largest incumbents.
- 100+ customer reviews (G2, Capterra, app stores, Google reviews).
- Every forum, Reddit or community thread where buyers vent about this category.
Public pages only. Record URL and date for every item. Report the count per source. If a source is thin, say so.

Phase 2, questions that force thinking. Answer only from the corpus. Cite item ids.
1. "What do the winners in this market know that their customers would never admit?"
2. "List the beliefs this whole industry takes for granted. For each one, what would need to happen for it to be false?" Mark each belief: already cracking (evidence) / stable / unknown.
3. Where does every source agree, where is every vendor blind, and which customer pain appears in reviews but in no vendor's pricing page or roadmap?

Phase 3, attack my angle. "Steelman this thesis like a top-tier VC would. Then show me exactly where it fails." Three rounds. After each round, rewrite the thesis in 2 sentences and attack the rewrite.

Deliver one page: the surviving thesis, the 3 beliefs it bets against, the evidence ids, and the 5 buyer conversations that would confirm or kill it (who, what to ask, which answer kills it). Label it HYPOTHESIS. Nothing here is validated until buyers say it.

## Notes

Distilled from @GuillaumeBardet (2118657239217041552): separates raw-corpus collection from non-summarizable inversion questions and 3-round VC steelman attacks.
