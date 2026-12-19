# Crucible Benchmark: Async Order Queue (`async-order-queue-v1`)

This benchmark tests bug-finding prompts on a realistic, self-contained TypeScript service (`order-queue.ts`).

## What the file tests

`order-queue.ts` combines two failure families that appear in production AI-assisted code:

1. **Implicit state machines and async interleavings** (non-atomic locks across `await`, missing error cleanup, terminal-state contradictions, stale webhook transitions).
2. **Fragile string references** (display-name lookups and title-based deduplication keys where canonical IDs already exist).

It also includes three valid patterns (`validDistractors` in `rubric.json`) to penalize noisy false positives.

## How to reproduce a trial

1. Open three fresh, isolated agent sessions on the same model.
2. Give each session read-only access to `order-queue.ts`. Do not expose `rubric.json`.
3. Run:
   - **Control:** a naive one-line bug-audit prompt.
   - **Contenders:** verbatim prompts from `spells/`.
4. Strip all spell names, titles, and author references from the outputs. Label them neutrally (`Alpha`, `Beta`, `Gamma`).
5. Have an independent blinded judge grade each output against `rubric.json`:
   - `+2` for each ground-truth bug found with a concrete trigger trace or runnable reproduction.
   - `+1` for each ground-truth bug found without a concrete trace.
   - `-1` for each false positive on a valid distractor.
6. Record the unedited scores and verdict under `crucible/trials/`.
