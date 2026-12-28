"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/correct-a-judged-pass-rate-with-a-checked-sample')
assert (root / 'python' / 'pyproject.toml').is_file(), 'python/pyproject.toml is missing'
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_two_models_with_fifty_checked_answers_each',
  'The judge passed 815 of 1,000 answers of A and 848 of B; of each model 25 passed and 25 failed answers were checked: 24 and 21 of the passed ones are good, and 6 and 4 of the failed ones.'),
 ('constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'A text of two letters comes apart into two names, also where it is the key of a dictionary, and a text of one letter or of three does not; in on a text finds a part of it; a comparison can be chained; and a truth value times a number is the number or nothing.'),
 ('piles', 'correctness', L, 'test_piles_counts_the_checked_answers_of_each_verdict_and_the_good_ones',
  'piles adds up the checked answers of each verdict and the good ones among them; both piles are there also when one has no checked answer, the passed one first, whatever the order of the counts.'),
 ('piles-refuses', 'failure', L, 'test_piles_refuses_what_is_no_checked_answer',
  'A kind of checked answer with another letter, with a capital, with one letter or with three, or with its two letters the wrong way round raises ValueError, with a message that names the kind; and so does a count below 0.'),
 ('corrected-by-hand', 'correctness', L, 'test_corrected_is_each_pile_times_the_share_of_its_checked_answers_that_are_good',
  'For eleven small counts the corrected rate is what a calculation in fractions gives: a judge that is always right leaves the judged rate as it is, one that is always wrong turns it around, and a pile without answers needs no checked answer.'),
 ('corrected-refuses', 'failure', L, 'test_corrected_refuses_counts_that_are_no_counts_and_a_pile_without_a_checked_answer',
  'A pile that has answers and no checked one raises ValueError, and so do counts that are no counts: more answers passed than there are, fewer than none, or no answer at all; the counts are looked at before the checked answers.'),
 ('corrected-second-calculation', 'correctness', L, 'test_corrected_is_what_a_second_calculation_in_fractions_gives',
  'For seeded samples of checked answers the corrected rate is that of a second calculation in fractions with a counter for the pairs, and it lies between the shares of its two piles.'),
 ('lesson-rates', 'evaluation', L, 'test_the_judged_rate_puts_model_b_ahead_and_the_corrected_rate_model_a',
  'The judged rates are 81.5% and 84.8%, and the corrected ones 82.7% and 73.7%, as a calculation in fractions gives: the judge puts B ahead by 3.3 points, and with each pile weighed A is ahead by 9.0.'),
 ('plain-share', 'failure', L, 'test_the_share_of_good_answers_among_the_checked_ones_is_not_the_rate',
  'Thirty and 25 of the 50 checked answers are good, which is the rate only if the judge had passed half of the answers; and with one judged rate the model whose passed answers are more often good has the better rate.'),
 ('rounding', 'correctness', L, 'test_no_printed_number_is_near_a_rounding_edge',
  'No printed rate or lead of the three lesson files is within 0.01 points of a rounding edge.'),
 ('inputs', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions leave the counts and the checked answers as they were.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK about an unsure pile that was counted with the failed one, and writes nothing to stderr.'),
 ('starter-as-shipped', 'failure', L, 'test_starter_as_shipped_takes_an_unsure_answer_for_a_failed_one',
  'As shipped the 90 and 100 unsure answers count with the failed pile, which puts A at 78.6% and B at 70.0%; with two verdicts the practice file gives what the worked example gives.'),
 ('starter-catches-unweighed', 'failure', L, 'test_starter_check_catches_a_version_that_does_not_weigh_the_piles_by_all_answers',
  'A version that gives the share of good answers among the checked ones, and one that divides by the passed and failed answers alone, are reported by the first check, with the rate that each gives.'),
 ('starter-catches-verdicts-by-name', 'failure', L, 'test_starter_check_catches_a_version_that_knows_three_verdicts_by_name',
  'A version that knows three verdicts by name is reported by the second check when it raises for other verdicts, and by the third when it leaves them out.'),
 ('starter-catches-unchecked-pile', 'failure', L, 'test_starter_check_catches_a_version_that_leaves_out_a_pile_that_nobody_checked',
  'A version that leaves out a pile that has answers and no checked one is reported by the fourth check: that is an error.'),
 ('starter-catches-empty-pile', 'failure', L, 'test_starter_check_catches_a_version_that_wants_a_checked_answer_for_a_pile_without_answers',
  'A version that wants a checked answer for a pile without answers is reported by the fifth check.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'Two versions written another way, one that sums a list of terms and one with a counting loop, print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py run alone exits 0 and prints expected-practice-output.txt byte for byte: corrected A is at 81.0% and B at 72.6%.'),
 ('answer-every-verdict', 'evaluation', L, 'test_answer_makes_a_pile_of_every_verdict_that_has_answers',
  'For ten counts by verdict the answer gives what a calculation in fractions gives, whatever the letters of the verdicts are; a pile that has answers and no checked one, and counts without any answer, raise ValueError.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'practice_answer.py and starter.py are the same file outside the marked region, with the same counts and checked answers.'),
 ('seeded-world', 'correctness', M, 'test_the_judge_passes_more_answers_of_the_worse_model',
  'In 20,000 seeded answers of each model people call 16,484 of A good and 14,776 of B, and the judge passes 16,441 of A and 16,953 of B: 737 of the 3,516 bad answers of A, and 2,623 of the 5,224 bad answers of B.'),
 ('seeded-same-every-run', 'correctness', M, 'test_the_evaluation_is_the_same_on_every_run_and_another_seed_gives_another',
  'The seeded evaluation is the same on every run, and another seed gives another.'),
 ('seeded-shipped', 'failure', M, 'test_as_judged_the_order_of_the_two_models_is_right_in_21_of_1000_runs',
  'The judged rate is 5.2 points too high on average, and it puts the better model ahead in 21 of 1,000 runs.'),
 ('seeded-rule', 'evaluation', M, 'test_with_the_rule_the_order_is_right_in_868_runs_and_more_checked_answers_make_it_990',
  'With 25 checked answers of each pile the corrected rate is right on average and 5.1 points off in a typical run, and the order is right in 868 of 1,000 runs; with 50 of each pile in 947, and with 100 in 990.'),
 ('seeded-plain-of-piles', 'failure', M, 'test_the_share_of_good_answers_among_the_checked_ones_is_far_off_when_the_piles_are_equal',
  'Of 25 passed and 25 failed answers the share that people call good is 24 points under the rate of all answers, and the judged rate less the gap on those answers is 9 points over it.'),
 ('seeded-random-sample', 'evaluation', M, 'test_with_a_sample_from_all_answers_the_rule_is_no_worse_than_the_gap_and_better_than_the_sample_alone',
  'Of 50 answers drawn from all, the share that people call good puts the models in the right order in 805 of 1,000 runs, the judged rate less the gap in 892, a correction with the two rates of error of the judge in 809, and the rule in 901; with 100 answers in 910, 947, 873 and 958.'),
 ('seeded-better-judge', 'evaluation', M, 'test_with_a_better_judge_and_closer_models_the_judged_order_is_right_in_269_runs',
  'A judge that passes 98 in 100 good answers puts two close models in the right order in 269 of 1,000 runs, since it passes 25 in 100 bad answers of one and 8 of the other; with 100 checked answers of each pile the rule is right in 843.'),
 ('seeded-other-seed', 'evaluation', M, 'test_another_seed_gives_the_same_picture',
  'With another seed the judged order is right in 22 of 1,000 runs, and that of the rule in 880 with 25 checked answers of each pile and in 990 with 100.'),
 ('seeded-all-checked', 'correctness', M, 'test_the_rule_is_the_share_of_good_answers_when_every_answer_is_checked',
  'With every answer checked the rule gives exactly the share that people call good, and so do the three other ways.'),
 ('seeded-practice', 'evaluation', M, 'test_practice_an_unsure_answer_that_counts_as_failed_makes_the_rate_too_low',
  'With a judge that is unsure of 106 answers in 1,000 the practice file as shipped is 2.2 points too low on average and right about the order in 807 of 1,000 runs; with every verdict a pile of its own it is right on average and in 875.'),
 ('page-numbers', 'correctness', M, 'test_the_numbers_of_the_page_are_those_of_the_worked_example',
  'The passed pile of B adds 71.23 points and the failed pile 2.43; by the checked answers the judge passes about a fifth of the bad answers of A and about half of those of B; and people call 8 and 6 of 15 unsure answers good.'),
 ('checked-fixture', 'correctness', M, 'test_checked_fixture_is_the_lesson_input',
  'python/fixtures/checked.json is the counts and the checked answers of the worked example and those of the practice files.'),
 ('trace-fixture', 'correctness', M, 'test_expected_trace_is_what_the_solution_does',
  'python/fixtures/expected-trace.json is what the lesson files do: for each model its counts, its piles, its judged and its corrected rate and the share of all its checked answers that are good, and both versions of the practice variation.'),
 ('correcting-fixture', 'correctness', M, 'test_correcting_fixture_is_what_the_lesson_files_give_for_other_counts_and_checked_answers',
  'python/fixtures/correcting.json holds what the lesson files give for 29 counts with checked answers made by hand, 60 seeded samples, and 16 counts by verdict for both versions of the practice variation; the port of the functions that the animation runs on is held against it.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'correct-a-judged-pass-rate-with-a-checked-sample',
 'track': 'evaluation',
 'language': 'python',
 'system': {
  'context': 'Orbit compared two answer models with a judge model that says pass or fail. The judge passed 848 of 1,000 answers of model B and 815 of model A, so B shipped. But the judge passes a bad answer more easily when the answer is long, and B writes long answers. A judged rate is the rate of the judge, and not of the answers.',
  'request': 'A worked Python example of one action: have people check some answers that the judge passed and some that it failed, and let each pile count for its share of all answers, times the share of its checked answers that people call good. With the judged rate beside it on the same counts, the exact output, and one practice variation in which the judge has a third verdict.',
  'inputs': [
   'JUDGED, written inline in solution.py: for each of two models how many answers the judge passed, and how many answers there are',
   'CHECKED: for each model 50 checked answers, counted by two letters, what the judge said and what people said: 25 that the judge passed and 25 that it failed',
   'No files and no network: the checked answers of a model are a dictionary of four counts',
  ],
  'outputs': [
   'piles returns, for each verdict of the judge, how many checked answers it has and how many of them people call good; corrected the pass rate of all answers as people would give it',
   'python solution.py prints for each model the judged rate, the good answers among the checked ones of each pile and the corrected rate, then which model is ahead as judged and corrected, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the counts of three verdicts and the corrected rate of each model, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'A kind of checked answer that is none, counts that are no counts, and a pile that has answers and no checked one stop with ValueError; nothing is counted silently; the counts and the checked answers are not changed by the functions',
   'What shipped is in the file as the judged rate, passed over all',
   'Ordinary Python only: a key of two letters taken apart into two names, in on a dictionary and on a text, raise with a message, a truth value times a number, two dictionaries returned and taken apart, a chained comparison, a loop over pairs, continue, a share written as a percentage, and assert with a message; no classes, regular expressions, or comprehensions',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: as judged B is ahead by 3.3 points, and corrected A is ahead by 9.0',
   'The corrected rates are those of a calculation in fractions, by hand and on seeded samples, and with every answer checked the rule gives exactly the share that people call good',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for six wrong versions; two versions written another way print expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'On a seeded evaluation that is run 1,000 times the judged rates put the better model ahead in 21 runs and the rule in 868 with 25 checked answers of each pile and in 990 with 100; the rivals are measured too: the share of good answers among the checked ones, the judged rate less the gap, and a correction with the two rates of error of the judge',
  ],
 },
 'python': {'package': 'checked_sample', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/checked.json', 'description': 'The counts and the checked answers of the two models exactly as the file defines them, and the counts by verdict and the checked answers of the practice variation; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('checked.json')},
  {'path': 'python/fixtures/correcting.json', 'description': 'What the lesson files give for 29 counts with checked answers made by hand, with the name of the error where there is one, for 60 seeded samples of checked answers, and for 16 counts by verdict with both versions of the practice variation; the test of the animation holds its port of the functions against this file.', 'sha256': sha('correcting.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'For each model the answers that the judge passed and all its answers, the checked answers of each pile and the good ones among them, the judged rate and the corrected rate kept to nine digits, and the share of all checked answers that are good; then both versions of the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/CheckedSampleViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. A bar for each model stands for all its answers, with a red mark where the pile that the judge passed ends; the judged rates stand beside the bars, and the model with the higher one is marked as ahead. Then the checked answers come as small boxes under each pile, the good ones in green; the green grows inside each pile of the bar, as far as the share of its checked answers that are good; and the corrected rates put the other model ahead. A line says what the checked answers alone would give. Amber shows the practice variation, and three lines give the results.',
  'correctness': 'The animation is driven by visuals/checkedSampleModel.js, a JavaScript port of piles and corrected, and of both versions of corrected of the practice variation, that really weighs the piles of python/fixtures/checked.json. tests/correct-a-judged-pass-rate-with-a-checked-sample-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the Python suite derives from the lesson files, holds the port against python/fixtures/correcting.json for other counts and checked answers, and checks what is drawn at every sampled moment.',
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
assert all(v['check'] in {c['id'] for c in doc['checks']} for v in doc['visuals']), 'each visual cites a declared check'
assert doc['visuals'][0]['check'] == 'trace-fixture'
text = json.dumps(doc, indent=1, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
(root / 'scenario.json').write_bytes(text.encode('utf-8'))
print('scenario.json written:', len(doc['checks']), 'checks of', len(tests), 'tests')
