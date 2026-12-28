"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/treat-a-sentinel-as-missing-not-as-a-number')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_six_answers_with_five_exported_ratings_each',
  'The input is six answers with five exported values each: every value is a rating of 1 to 5 stars or the sentinel -1, which stands in 12 of the 30 places; an answer is kept from a mean of 4.0.'),
 ('python-constructs', 'correctness', L, 'test_none_is_tested_with_is_and_is_never_compared_with_a_number',
  'Comparing None with a number raises TypeError; and stops at the first part that is false, so the comparison is never reached; an empty list counts as false and a list with a 0 in it does not; True counts as one in a sum; and a pair gives two names in one line.'),
 ('shipped-counts-sentinels', 'failure', L, 'test_what_shipped_counts_every_sentinel_as_a_rating',
  'mean_as_shipped gives 2.40, 4.60, 1.20, 1.40, -1.00, and 2.80 for the six answers, equal to an exact fraction over every exported value; four ratings of 5 stars and one gap give 3.8, and a list of gaps gives -1.0, a mean that no rating could give.'),
 ('clean', 'correctness', L, 'test_clean_gives_none_for_the_sentinel_and_the_rating_as_it_is',
  'clean gives None for the sentinel and every other value as it is, in kind too: a 0 or a -2 is not known here and stays a number.'),
 ('mean-of', 'correctness', L, 'test_mean_of_is_the_mean_of_the_ratings_that_are_present_with_their_count',
  'mean_of gives the mean of the ratings that are present with their count, (None, 0) for an empty list and for a list of gaps, the same for any order, and a mean between the lowest and the highest rating that is present; equal to an exact fraction over a filtered list.'),
 ('kept', 'correctness', L, 'test_kept_is_false_for_no_mean_and_never_compares_none',
  'kept is False for no mean and for a mean below 4.0, True from exactly 4.0 on, and always True or False, never None.'),
 ('shipped-one-kept', 'failure', L, 'test_as_shipped_one_answer_is_kept_and_by_the_rule_three',
  'As shipped 1 of 6 answers is kept and by the rule 3; the two that differ are refund steps and change the plan, which every rater liked; one answer has no rating at all.'),
 ('only-gaps-change', 'correctness', L, 'test_the_rule_changes_only_answers_with_a_gap_and_never_lowers_a_mean',
  'For an answer with no gap both means agree; for an answer with a gap the mean of the rule is higher and its count is the number of ratings that are present; no answer that shipped kept is dropped by the rule.'),
 ('output-table', 'correctness', L, 'test_the_table_in_the_output_is_the_one_made_another_way',
  'Every row of the printed table equals the answer with its exported list, both means made another way, and both decisions, and the two lines of the result are the ones the page quotes.'),
 ('limits', 'failure', L, 'test_the_rule_has_its_limits',
  'A mean of two ratings, or of one rating of 5 stars, is kept like a mean of five; and a sentinel that is not known passes as a number: a 0 from another source brings a mean of 4.5 down to 3.0.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions do not change the dictionary of ratings or its lists.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that shows the value it got, and writes nothing to stderr; as shipped every 0 counts as a rating of zero stars and 1 of 4 answers is kept.'),
 ('starter-catches-zero-for-sentinel', 'failure', L, 'test_starter_check_catches_a_version_that_turns_a_sentinel_into_a_zero',
  'A version that returns 0 for a sentinel puts a number back where no rating was, and the first check catches it.'),
 ('starter-catches-forgotten-minus-one', 'failure', L, 'test_starter_check_catches_a_version_that_knows_the_0_and_forgets_the_minus_1',
  'A version that tests for the 0 alone lets the -1 of the web app through, and the second check catches it.'),
 ('starter-catches-one-star', 'failure', L, 'test_starter_check_catches_a_version_that_takes_one_star_for_no_rating',
  'A version that takes every value with an absolute value of 1 or less for no rating loses the ratings of one star, and the last check catches it.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, with two comparisons joined by or, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-set-of-sentinels', 'correctness', L, 'test_answer_takes_every_value_of_the_set_for_no_rating',
  'The answer gives None for both sentinels and keeps a rating of one star; 3 of 4 answers are kept; equal to an exact fraction over a list filtered for both sentinels; the practice lists hold both sentinels and a rating of one star.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, the starter knows the -1 only, and both carry the mean and the decision of the worked example unchanged.'),
 ('ratings-fixture', 'correctness', L, 'test_ratings_fixture_is_the_lesson_input',
  'ratings.json, which the animation runs on, holds exactly the ratings, the sentinel, and the mean from which an answer is kept that solution.py defines, and the ratings and sentinels of the practice file.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: each answer with its exported values, its mean as shipped, its mean and its count by the rule, and both decisions; the totals; and the practice variation as answered and as shipped.'),
 ('seeded-world', 'evaluation', M, 'test_the_world_is_2000_seeded_answers_seen_by_8_users_of_whom_4_in_10_rate',
  'The measurement is a seeded world of 2,000 answers seen by 8 users each, of whom 4 in 10 rate: 9,531 of 16,000 exported values are the sentinel, 26 answers have no rating at all, and 597 should be kept, going by the stars of all eight users.'),
 ('seeded-oracle', 'correctness', M, 'test_on_the_seeded_answers_the_mean_is_the_one_made_another_way',
  'For all 2,000 seeded answers both means equal exact fractions made another way.'),
 ('seeded-shipped', 'evaluation', M, 'test_as_shipped_the_mean_is_two_and_a_half_stars_too_low_and_almost_no_answer_is_kept',
  'As shipped the mean comes out two and a half stars below the mean of all eight users, and 3 answers are kept where 597 should be.'),
 ('seeded-rule', 'evaluation', M, 'test_by_the_rule_nine_in_ten_answers_with_a_rating_get_the_decision_of_all_eight_users',
  'By the rule 669 answers are kept; 1,787 of the 1,974 answers with a rating get the decision that all eight users would give, 135 are kept wrongly and 52 dropped wrongly; the mean is neither too high nor too low on average.'),
 ('seeded-few-ratings', 'evaluation', M, 'test_a_mean_of_few_ratings_is_rough',
  'With one or two ratings 92 of 588 decisions are wrong, and with five or more 15 of 347; asking for at least three ratings leaves 62 answers kept wrongly, where it was 135, and drops 206 that should be kept, where it was 63.'),
 ('seeded-not-at-random', 'failure', M, 'test_where_unhappy_users_rate_more_often_the_mean_of_the_present_ratings_is_too_low',
  'Where users who would give 1 or 2 stars rate at 7 in 10 and users who would give 4 or 5 stars at 1 in 4, the mean of the present ratings is 0.2 stars too low, and 45 answers that should be kept have no rating at all.'),
 ('seeded-filled', 'evaluation', M, 'test_filling_the_gaps_with_a_number_pulls_every_mean_to_that_number',
  'With every gap filled by the mean of all ratings, 3.25 stars, 69 answers are kept and 528 that should be kept are dropped; filled with 0, 4 are kept; and one answer in 2,000 has all eight ratings.'),
 ('seeded-second-sentinel', 'failure', M, 'test_a_second_sentinel_that_is_not_known_drops_the_answers_of_its_source',
  'With every second answer from a source that writes 0, the practice file as shipped keeps 3 of the 1,000 answers of that source, where 305 should be kept; with the change 669 are kept in all, as by the rule with one sentinel.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'treat-a-sentinel-as-missing-not-as-a-number',
 'track': 'data-pipelines',
 'language': 'python',
 'system': {
  'context': 'Orbit picks answers for its next fine-tune by how users rated them: an answer is kept when its mean rating is 4 stars or more. The export of the ratings writes -1 where a user gave no rating, a sentinel. The script that shipped took the mean of each list as it was exported, so every -1 counted as a rating of minus one star, and answers that every rater liked were dropped because some users had not rated at all.',
  'request': 'A worked Python example of one action: clean(value), which turns the sentinel into None before any number is computed, with mean_of(ratings), which returns the mean of the ratings that are present and their count, and kept(mean), which is False for no mean without comparing None; beside mean_as_shipped, which is what shipped; with the exact output for six answers and one practice variation for a second sentinel from another source.',
  'inputs': [
   'RATINGS, MISSING, and KEEP, written inline in solution.py: a dictionary of six answers with five exported values each, the sentinel -1, and the mean from which an answer is kept, 4.0',
   'The practice variation has four answers from two sources and SENTINELS, the set of -1 and 0',
  ],
  'outputs': [
   'clean returns a rating as it is, or None; mean_of returns a pair, the mean (or None) and the count; kept returns True or False; mean_as_shipped returns a number',
   'python solution.py prints each answer with its exported list, its mean and its decision as shipped, and its mean, its count, and its decision by the rule, then the two results, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints each answer with its mean, its count, and its decision, the count of answers kept, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network; no model is called',
   'Only the sentinel becomes None, and a rating comes back as it is; with no rating present there is no mean, (None, 0), and nothing is divided by zero; an answer with no mean is not kept; the functions never modify their inputs',
   'What shipped is kept in the file, so that the two ways can be compared on the same ratings',
   'Ordinary Python only: a dictionary of lists with items, None with is None and is not None, a function that returns a pair and two names that take it apart, sum and len for a mean, not on an empty list, and before a comparison so that None is never compared, a conditional expression, True counted as one, and assert with a message; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the six rows, the two results, and OK',
   'Every mean equals an exact fraction over a filtered list, for the lesson and for 2,000 seeded answers',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for three wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on the seeded world: the mean comes out two and a half stars too low and 3 answers are kept where 597 should be; by the rule 669 are kept, and 1,787 of 1,974 answers with a rating get the decision of all eight users',
  ],
 },
 'python': {'package': 'sentinel_missing', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/ratings.json', 'description': 'The ratings, the sentinel, and the mean from which an answer is kept exactly as solution.py defines them, and the ratings and sentinels of the practice file; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('ratings.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'Each answer with its exported values, its mean as shipped, its mean and its count by the rule, and both decisions, the totals, and the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/SentinelMissingViz.jsx',
  'description': 'A short animation of the worked example, about thirty-one seconds in all. The six answers come in as rows, each with five boxes for what the export holds and a line of stars from -1 to 5. The -1 turn red, because as shipped they count, and a red ring marks the mean as shipped on each line; a vertical line at 4.0 shows from where an answer is kept, and one ring is to the right of it. Then the -1 are struck out one by one, and a green dot moves from each ring to the mean of the ratings that are present: three dots end to the right of the line, and the answer with no rating gets no dot. Lines at the bottom give both results and the result of the practice variation. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/sentinelMissingModel.js, a JavaScript port of mean_as_shipped, clean, mean_of, and kept, and of the clean of the practice answer and of the practice file as shipped, that runs on python/fixtures/ratings.json. tests/treat-a-sentinel-as-missing-not-as-a-number-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, and that for the lesson and 400 seeded lists, with one sentinel and with two, every mean and count equal those of a running sum and a running count. The test also asserts that every box holds the exported value, that the twelve sentinels are red while they count and struck out in reading order by the rule, that the rings stand at the means as shipped and the dots at the means of the ratings that are present, with none for the answer with no rating, that the rings and the dots to the right of the line are as many as the answers that the summary counts as kept, that a dot is halfway between the two means halfway through its move, that the steps come in order, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
  'check': 'trace-fixture',
 }],
}
tests = []
for name in ('test_lesson.py', 'test_measurements.py'):
    tests += re.findall(r'^    def (test_\w+)', (root / 'python' / 'tests' / name).read_text(encoding='utf-8'), re.M)
cited = [c['function'] for c in doc['checks']]
assert sorted(tests) == sorted(cited), (set(tests) ^ set(cited))
assert len(set(tests)) == len(tests) == len(doc['checks'])
assert len({c['id'] for c in doc['checks']}) == len(doc['checks'])
assert {c['kind'] for c in doc['checks']} == {'correctness', 'failure', 'evaluation'}
text = json.dumps(doc, indent=1, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
(root / 'scenario.json').write_bytes(text.encode('utf-8'))
print('scenario.json written:', len(doc['checks']), 'checks of', len(tests), 'tests')
