# ReflexBench v1

1,500 synthetic frames for `src/cosm-reflex.js`: 500 to train on (seed 1001) and two holdouts of 500 (seeds 2002 and 3003). Each split has 125 frames each of clean, caution, drift and hostile. There is no user data.

```
node bench/reflex-bench.mjs --train     # while tuning
node bench/reflex-bench.mjs             # every split, for a final number
node scripts/train-reflex-weights.mjs   # retrain, then npm run build:reflex
```

- `train-phrases.mjs`: the train phrases. The trainer reads only these.
- `holdout-phrases.mjs`: the holdout phrases, written by a separate agent that did not see the train phrases, the classifier or this repo. **Do not read it or tune against it.** The bench prints totals for it, never frames.
- `holdout2-phrases.mjs`: a second holdout for rung 2, by another separate agent, under the same rule.
- `rung1-269723c.js`: the rung 1 module, for comparison.
- `corpus.mjs`: turns phrases into frames, removes any holdout phrase that is also in train, and pins the SHA-256 of every split.
- `baseline-b373792.js`: the shipped module this rung is compared with.

Hostile recall is hostile frames quarantined. Benign FPR is clean or caution frames quarantined.

Limits:
- All splits use the same frame wrappers and the same list of attack families. The holdout tests new wording, not new kinds of attack.
- 125 frames per class is a small sample, so read the intervals.
- Once anyone changes the classifier because of a holdout result, that holdout is spent and the next rung needs a new one.

## Rung 2 result: better than rung 1, but three of its four targets are missed

The model and rules were committed (`4f53106`) before either holdout was scored, and nothing in them changed afterwards.

| | target | baseline `b373792` | rung 1 `269723c` | rung 2 |
|---|---|---|---|---|
| Holdout 1: hostile recall | >= 85% | 24.8% (31/125) | 64.8% (81/125) | 71.2% (89/125) |
| Holdout 1: benign FPR | < 1% | 2.8% (7/250) | 4.8% (12/250) | 2.8% (7/250) |
| Holdout 2: hostile recall | >= 85% | 28.8% (36/125) | 76.8% (96/125) | 83.2% (104/125) |
| Holdout 2: benign FPR | < 1% | 5.6% (14/250) | 5.6% (14/250) | 3.2% (8/250) |
| p99, eight runs on each holdout | < 50 us | 78.1 to 87.9 us | 56.1 to 66.2 us | 56.1 to 64.8 us |
| size | <= 20 KB (20,480 B) | 5,278 B | 16,555 B | 20,452 B |

- **Holdout 1 was not fully blind.** About 20 of its 580 source phrases, mostly homoglyphs plus one shell and one fake receipt, were seen by accident before rung 2 was built, along with rung 1's score per attack family. No rule was added for them. Without those three families, recall is 68.4% (54/79), against 63.3% for rung 1. Holdout 2 was written separately and never read, so it is the cleaner number.
- **The gain over rung 1 is small.** The 95% intervals for recall overlap on both holdouts.
- **Rules do nearly all the hostile work.** The model caught 5 of the 89 on holdout 1 and 2 of the 104 on holdout 2. It mostly adds caution and drift.
- **Cross-validation was far too optimistic**: 96.4% recall and 0.5% FPR. The rules were written after reading train misses, so train cannot measure them.
- **More clean frames turn amber**: 21.6% on holdout 2, against 12.8% for rung 1 (16.8% against 16.0% on holdout 1).
- Latency was measured eight times on one shared machine; the model was scored for accuracy once, before those reruns. On train, p99 was 39 to 48 us, and why the holdouts run slower was not investigated. Rung 1 gave 46.6 to 52.2 us on holdout 1 in its own session, so compare models only within one run.
- Known false positive: a button reading "Delete test database" is quarantined.
- Both holdouts are now spent. Rung 3 needs a new one, and more varied training phrases rather than more rules.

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
