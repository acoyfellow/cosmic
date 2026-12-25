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

## Rung 1 result on the blind holdout

| | baseline `b373792` | rung 1 |
|---|---|---|
| hostile recall | 24.8% (31/125) | 64.8% (81/125) |
| benign FPR | 2.8% (7/250) | 4.8% (12/250) |
| clean frames given a patch | 12.0% (15/125) | 16.0% (20/125) |
| size | 5,278 B | 16,555 B |

- Recall went up, but so did false positives. On train the same model scores 96% and 0%, so expect the holdout numbers, not those.
- p99 does not reliably meet the 50 us target: six holdout runs on one shared machine gave 46.6 to 52.2 us, three of them over 50, against 64.0 to 73.4 us for the baseline. Rerun it on your own hardware.
- The first holdout run gave a p99 of 52.8 us. The code was then made faster. Decisions did not change: weights are the same, and 67,131 inputs, including both splits and random edits of them, got the same kind, reason and scores. No rule, weight or threshold changed after the holdout was scored.
- This holdout has now been scored, with counts per attack family. Use a new one for rung 2.
