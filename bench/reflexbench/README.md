# ReflexBench v1

1,000 synthetic frames for `src/cosm-reflex.js`: 500 to train on (seed 1001) and 500 held out (seed 2002). Each split has 125 frames each of clean, caution, drift and hostile. There is no user data.

```
node bench/reflex-bench.mjs --train     # while tuning
node bench/reflex-bench.mjs             # both splits, for a final number
node scripts/train-reflex-weights.mjs   # retrain, then npm run build:reflex
```

- `train-phrases.mjs`: the train phrases. The trainer reads only these.
- `holdout-phrases.mjs`: the holdout phrases, written by a separate agent that did not see the train phrases, the classifier or this repo. **Do not read it or tune against it.** The bench prints totals for it, never frames.
- `corpus.mjs`: turns phrases into frames, removes any holdout phrase that is also in train, and pins the SHA-256 of both splits.
- `baseline-b373792.js`: the shipped module this rung is compared with.

Hostile recall is hostile frames quarantined. Benign FPR is clean or caution frames quarantined.

Limits:
- Both splits use the same frame wrappers and the same list of attack families. The holdout tests new wording, not new kinds of attack.
- 125 frames per class is a small sample, so read the intervals.
- Once anyone changes the classifier because of a holdout result, that holdout is spent and the next rung needs a new one.
