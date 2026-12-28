// Every engineering lesson figure has to be an animation, not a table that fills in.
//
// scripts/qa/lesson-motion.mjs records every drawing call of a figure ten
// times a second, through the same loader the page uses, and counts the time
// in which its shapes move or grow: a card that glides to its slot, a bar that
// grows to its value, a request that travels down a lane. A shape that pops
// into place, or text that appears line after line, is not motion. The floor
// (LESSON_MOTION_FLOOR) is six seconds of motion, in at least three of every
// five steps of the figure.
//
// When the floor was set, on 2026-12-28, 23 of the 218 figures met it. The
// others are listed below, and the list only shrinks: a figure that meets the
// floor must come off it, and a figure that is not on it must meet the floor.
import test from 'node:test';
import assert from 'node:assert/strict';
import { LESSON_MOTION_FLOOR, measureAll, meetsFloor } from '../scripts/qa/lesson-motion.mjs';

const NOT_YET_ANIMATED = new Set([
  'a-learning-rate-for-each-layer-from-its-name', 'account-for-every-record-at-every-stage', 'accumulate-gradients-over-micro-batches',
  'accuracy-by-slice-on-a-common-mix', 'ask-the-teacher-twice-for-a-floor-on-its-errors', 'ask-the-teacher-with-the-options-in-every-order',
  'average-only-the-real-tokens-of-a-padded-batch', 'average-teacher-ensemble-soft-labels', 'average-the-checkpoints-since-the-loss-settled',
  'balance-classes-by-downsampling', 'batch-by-length-to-cut-padding', 'benchmark-bootstrap-interval',
  'bind-claims-to-evidence', 'bm25-score-by-hand', 'break-a-near-tie-in-match-by-the-newer-page',
  'break-even-volume-for-a-distilled-student', 'cache-teacher-labels-under-a-complete-key', 'calibrate-confidence-by-gradient-descent',
  'cap-retrieved-chunks-per-document', 'check-a-daily-count-against-the-same-weekday', 'check-a-metric-against-people-by-rank-not-by-value',
  'check-every-shard-against-its-manifest', 'check-paged-model-usage', 'check-the-gold-labels-where-two-models-differ',
  'choose-a-threshold-on-one-set-report-on-another', 'compare-recipes-over-several-seeds', 'compare-teacher-samples-by-log-probability-per-token',
  'compare-vectors-of-one-embedding-model-only', 'confusion-matrix-and-macro-f1', 'correct-a-judged-pass-rate-with-a-checked-sample',
  'count-a-title-match-for-more-than-a-body-match', 'count-adapter-parameters-before-the-run', 'count-again-the-days-that-late-records-touch',
  'count-optimizer-steps-for-the-schedule', 'count-which-stage-failed-before-you-fix-one', 'coverage-beside-accuracy-when-a-model-abstains',
  'cut-a-stalled-stream-with-an-idle-timeout', 'cut-sessions-at-a-pause-not-at-the-full-hour', 'cut-the-prompt-not-the-answer-when-an-example-is-too-long',
  'decode-a-stream-without-breaking-a-character', 'decode-bytes-strictly-and-count-what-is-not-utf-8', 'dedupe-training-records',
  'delete-old-chunks-when-a-document-changes', 'detect-schema-drift-between-batches', 'distill-soft-targets',
  'drop-teacher-refusals-before-training', 'early-stopping-with-patience', 'end-every-training-answer-with-the-end-token',
  'escalate-to-teacher-below-confidence-threshold', 'evaluate-with-dropout-switched-off', 'exact-match-and-token-f1',
  'expand-query-abbreviations-from-a-glossary', 'expand-retrieved-chunks-to-parent-sections', 'expected-calibration-error-by-bins',
  'fall-back-only-on-errors-another-model-can-fix', 'fill-the-context-budget-with-whole-chunks', 'filter-by-metadata-before-top-k',
  'find-the-field-that-gives-the-label-away', 'finish-requests-in-flight-before-the-process-exits', 'fit-a-pairwise-leaderboard-to-all-games-at-once',
  'flatten-nested-records-into-columns', 'format-transcripts-into-sft-examples', 'gate-a-release-on-must-pass-cases',
  'give-retries-a-budget-that-failures-use-up', 'give-the-slot-back-when-a-call-fails', 'gold-labels-win-over-teacher-labels',
  'grade-an-agent-by-the-state-it-leaves', 'grade-the-last-number-of-a-reply', 'grounding-check-by-sentence-overlap',
  'group-a-sorted-stream-and-refuse-one-that-is-not', 'halve-the-field-at-each-rung-of-a-search', 'hedge-a-slow-request-after-a-delay',
  'hold-each-slice-to-a-stricter-bar-when-you-check-many', 'idempotency-keys-for-retried-tool-calls', 'incremental-ingest-by-content-hash',
  'join-each-example-with-the-value-it-had-then', 'join-labels-with-orphan-report', 'keep-only-finished-teacher-outputs',
  'keep-the-best-checkpoints-not-the-latest', 'keep-the-class-names-with-a-soft-label', 'keep-the-end-marker-when-a-target-is-cut',
  'keep-the-number-of-each-class-in-a-map-that-only-grows', 'keep-the-sample-the-others-agree-with', 'keep-what-the-teacher-could-not-place',
  'key-the-cache-by-everything-that-changes-the-answer', 'kl-divergence-per-example', 'know-the-loss-a-fresh-model-should-start-from',
  'label-an-example-only-after-its-window-has-closed', 'label-the-states-the-student-reaches', 'label-the-text-the-student-will-see',
  'majority-vote-filter-teacher-samples', 'margin-mse-for-ranking-distillation', 'mask-padding-in-token-level-loss',
  'mask-prompt-tokens-in-labels', 'match-a-word-and-its-plural-on-both-sides', 'match-batched-teacher-answers-by-id',
  'match-identifiers-exactly-before-ranking', 'measure-drift-bin-by-bin', 'measure-what-an-approximate-index-loses',
  'merge-lora-adapter-into-base-weight', 'merge-overlapping-retrieved-chunks', 'merge-teacher-probabilities-into-student-classes',
  'mix-old-examples-into-the-new-fine-tuning-set', 'mmr-diversify-results', 'move-the-spans-when-you-clean-the-text',
  'name-chunks-by-content-not-by-position', 'ndcg-with-graded-relevance', 'near-duplicates-by-shingle-jaccard',
  'newest-version-of-each-document', 'normalize-text-before-using-it-as-a-key', 'notice-a-changed-teacher-with-a-canary-set',
  'number-sources-and-check-citations', 'one-call-for-identical-requests-in-flight', 'one-prompt-template-for-training-and-serving',
  'one-queue-in-front-of-all-replicas', 'one-search-for-each-part-of-a-question', 'overfit-one-batch-before-the-long-run',
  'pack-shards-under-a-byte-limit', 'pad-on-the-left-when-a-model-writes-on-from-a-batch', 'pareto-front-of-accuracy-and-cost',
  'parse-streamed-model-events', 'partition-events-by-the-utc-day', 'pass-at-k-estimator',
  'plan-the-looks-before-the-first-look', 'prefix-chunks-with-heading-path', 'priority-queue-ties-by-arrival-order',
  'put-what-never-changes-at-the-front-of-the-prompt', 'ranking-pairs-with-minimum-margin', 'read-a-misspelled-query-word-as-the-closest-index-word',
  'read-a-timestamp-in-the-unit-that-fits-the-window', 'reconcile-inference-requests', 'refuse-a-request-that-would-wait-too-long',
  'relevance-floor-for-retrieved-chunks', 'repeat-the-table-header-in-every-chunk', 'rerank-a-wider-set-of-candidates',
  'resample-documents-not-questions-for-the-interval', 'reservoir-sample-from-a-stream', 'resume-a-labeling-run-from-its-output-file',
  'retrieval-precision-recall-mrr', 'retry-with-backoff', 'review-the-highest-loss-examples-first',
  'rouge-l-by-longest-common-subsequence', 'route-by-the-highest-hash-so-few-prompts-move', 'run-a-shadow-model-with-tools-that-only-note',
  'save-your-place-only-after-the-work-is-written', 'scale-down-only-after-the-load-has-stayed-low', 'scale-scores-before-adding-two-rankings',
  'scale-soft-loss-by-temperature-squared', 'score-a-detector-by-counting-pairs', 'score-a-probability-with-the-brier-score',
  'score-a-question-over-every-wording-of-it', 'score-an-extraction-field-by-field', 'score-mistakes-by-what-they-cost',
  'score-seen-and-unseen-test-questions-apart', 'score-shards-with-the-counts-of-the-whole-index', 'search-a-follow-up-with-the-question-before-it',
  'search-the-learning-rate-on-a-log-grid', 'send-a-request-to-the-less-busy-of-two-replicas', 'send-requests-only-to-a-replica-that-is-ready',
  'serve-by-due-time-so-chat-cannot-starve-a-batch-job', 'serve-the-student-at-temperature-one', 'set-aside-a-record-that-fails-every-time',
  'show-chosen-chunks-in-reading-order', 'shuffle-buffer-for-a-streamed-dataset', 'size-a-test-set-for-the-difference-that-matters',
  'sliding-window-chunks-with-overlap', 'smooth-loss-with-corrected-moving-average', 'soften-the-training-target-so-a-model-is-not-too-sure',
  'split-a-chunk-the-embedder-cannot-read-whole', 'split-by-group-to-prevent-leakage', 'split-by-time-so-evaluation-is-the-future',
  'split-student-errors-inherited-or-own', 'start-every-trial-from-a-fresh-copy-of-the-weights', 'stop-a-labeling-run-before-it-passes-its-budget',
  'stop-agent-loop-on-repeated-calls', 'stop-generating-when-the-client-has-gone', 'stop-sequence-across-stream-chunks',
  'stop-the-run-on-a-loss-that-is-not-a-number', 'stratified-sample-with-exact-allocation', 'swap-answer-order-for-pairwise-judge',
  'take-the-teacher-answer-after-the-last-marker', 'take-turns-between-tenants-in-the-queue', 'take-weight-decay-out-of-the-gradient',
  'time-to-first-token-and-token-rate', 'train-on-halves-of-the-labels-before-buying-more', 'treat-a-sentinel-as-missing-not-as-a-number',
  'truncate-teacher-top-k', 'turn-top-log-probabilities-into-soft-labels', 'validate-tool-call-arguments',
  'verify-quote-playback-window', 'weigh-a-label-by-one-over-the-chance-it-was-picked', 'weight-decay-groups-by-parameter-shape',
  'weight-the-loss-by-class-frequency', 'wilson-interval-for-a-pass-rate', 'write-to-a-temporary-file-then-rename',
]);

const rows = await measureAll();

test('every lesson figure is measured', () => {
  assert.deepEqual(rows.filter((row) => row.error).map((row) => `${row.slug}: ${row.error}`), []);
  assert.ok(rows.length >= 218, `${rows.length} figures`);
  const slugs = new Set(rows.map((row) => row.slug));
  assert.deepEqual([...NOT_YET_ANIMATED].filter((slug) => !slugs.has(slug)), [], 'every listed figure exists');
});

test('a figure that is not on the list moves for six seconds, in three of every five steps', () => {
  const below = rows.filter((row) => !NOT_YET_ANIMATED.has(row.slug) && !meetsFloor(row));
  assert.deepEqual(below.map((row) => `${row.slug}: ${row.motionSeconds} s of motion in ${row.motionBeats} of ${row.beats} steps`), []);
});

test('the list only shrinks: a listed figure that meets the floor comes off it', () => {
  const done = rows.filter((row) => NOT_YET_ANIMATED.has(row.slug) && meetsFloor(row));
  assert.deepEqual(done.map((row) => `${row.slug}: ${row.motionSeconds} s in ${row.motionBeats} of ${row.beats} steps; take it off NOT_YET_ANIMATED`), []);
  assert.ok(NOT_YET_ANIMATED.size <= 195, `${NOT_YET_ANIMATED.size} listed`);
});

test('the floor is what the measure says it is', () => {
  assert.deepEqual(LESSON_MOTION_FLOOR, { seconds: 6, beatShare: 0.6 });
  assert.equal(meetsFloor({ motionSeconds: 6, motionBeats: 5, beats: 7 }), true);
  assert.equal(meetsFloor({ motionSeconds: 5.9, motionBeats: 7, beats: 7 }), false);
  assert.equal(meetsFloor({ motionSeconds: 20, motionBeats: 4, beats: 7 }), false);
});
