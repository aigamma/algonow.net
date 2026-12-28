"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/keep-the-sample-the-others-agree-with')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_four_prompts_with_three_samples_each_and_three_marked_as_off',
  'The input is four prompts with three different samples each; three of the twelve samples are marked as off: the first sample of two prompts, and the last sample of one.'),
 ('python-constructs', 'correctness', L, 'test_sets_share_words_and_floats_that_should_be_equal_can_differ',
  'Two sets give their words in common and all their words; the same sum of floats in another order can differ in its last digit, so equal is tested with room for a rounding error; a dictionary read with get gives an empty text where there is no mark; and an empty set counts as false.'),
 ('words', 'correctness', L, 'test_words_gives_the_words_of_a_text_in_small_letters_without_the_signs_at_their_ends',
  'words gives the words of a text in small letters, without the signs at both ends of a word and with a sign inside a word kept; a word that is said three times is one word; equal to a list made another way, also for capitals and for space at the end.'),
 ('overlap', 'correctness', L, 'test_overlap_is_the_share_of_all_words_that_both_texts_have',
  'overlap gives 6 of 7 for the two refund samples, 1.0 for the same words in another order, 0.0 for no word in common and for two empty texts; it is the same both ways round and equal to an exact fraction for all 144 pairs of the lesson.'),
 ('agreement', 'correctness', L, 'test_agreement_is_the_mean_overlap_of_a_sample_with_the_other_samples',
  'agreement gives 0.00, 0.43, and 0.43 for the refund prompt, an empty list for no samples, 0.0 for one sample, and the one overlap for two samples; equal to the mean of each row of the table of overlaps, counted with exact fractions.'),
 ('shipped-first', 'failure', L, 'test_what_shipped_keeps_the_first_sample',
  'first gives the first sample of each prompt, whatever it says.'),
 ('agreed', 'correctness', L, 'test_agreed_keeps_the_sample_with_the_highest_agreement_and_of_equal_ones_the_earliest',
  'agreed keeps the sample with the highest agreement for the four prompts, the earlier of two equal ones, and the first where nobody agrees with anybody; for every order of the samples of a prompt, and for all 120 orders of five samples, it is the earliest of the samples whose agreement is exactly the highest.'),
 ('shipped-two-of-four', 'failure', L, 'test_as_shipped_two_of_the_four_kept_samples_were_marked_as_off_and_by_agreement_none',
  'As shipped 2 of the 4 kept samples were marked as off, and by agreement 0 of 4; for two prompts both ways keep the same sample.'),
 ('letters-and-signs', 'correctness', L, 'test_small_letters_and_signs_do_not_change_which_sample_is_kept',
  'The same samples in capitals and with other signs at the end give the same agreement and the same choice.'),
 ('limits', 'failure', L, 'test_the_rule_has_its_limits',
  'A wrong number is one word: the sample with 30 days has the highest agreement of its three. Two samples that went off the same way agree with each other, where all three differ the first is kept, and a sample that repeats itself is not seen.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions do not change the lists of samples, and agreement returns a new list.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that shows the overlap that it gave, and writes nothing to stderr; as shipped it has the overlap of the worked example, and the sample with the wrong number is kept for the first prompt.'),
 ('starter-catches-has-a-number', 'failure', L, 'test_starter_check_catches_a_version_that_asks_only_whether_both_texts_have_a_number',
  'A version that asks only whether both texts have a number lets 5 and 30 agree, and the first check catches it.'),
 ('starter-catches-number-in-common', 'failure', L, 'test_starter_check_catches_a_version_that_asks_for_a_number_in_common',
  'A version that asks for a number in common gives 0.0 to two texts without numbers, and the second check catches it.'),
 ('starter-catches-one-is-enough', 'failure', L, 'test_starter_check_catches_a_version_for_which_one_number_in_common_is_enough',
  'A version for which one number in common is enough lets 5 to 7 days agree with 5 days, and the last check catches it.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, which looks for a number among the words that only one text has, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-overlap', 'correctness', L, 'test_answer_gives_no_overlap_to_two_texts_with_different_numbers',
  'The answer gives 0.0 to two texts with different numbers, also when one has a number and the other none, and the overlap of the worked example otherwise; it keeps a right sample for all four prompts; equal to an exact fraction for all pairs, and its choice is the earliest of the exactly best samples. Its price is tested too: with a sample that is off beside a right one and a wrong number, nobody agrees and the first is kept.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, both carry the words, the agreement, and the choice of the worked example, and the starter has its overlap.'),
 ('samples-fixture', 'correctness', L, 'test_samples_fixture_is_the_lesson_input',
  'samples.json, which the animation runs on, holds exactly the prompts, the samples, and the marked samples that solution.py defines, and those of the practice file.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: for each prompt its samples with their agreement and their mark, the overlap of each pair with the two counts behind it, the sample that each way keeps, the counts, and the practice variation as answered and as shipped.'),
 ('simulated-teacher', 'evaluation', M, 'test_the_stand_in_teacher_gives_25000_samples_for_5000_prompts',
  'The measurement is a seeded stand-in for a teacher: 5,000 prompts with five samples each, of which 20,045 are right, 2,511 are off, and 2,444 state a wrong number.'),
 ('simulated-oracle', 'correctness', M, 'test_the_overlap_and_the_choice_are_the_ones_made_another_way',
  'For every one of the 5,000 prompts, with three samples and with five, the kept sample is the earliest of the samples whose agreement is exactly the highest, and the overlap equals an exact fraction.'),
 ('simulated-shipped', 'evaluation', M, 'test_as_shipped_one_kept_sample_in_five_is_not_a_right_one',
  'Of the 5,000 first samples 526 are off and 484 state a wrong number: 1,010 kept samples that are not right.'),
 ('simulated-three', 'evaluation', M, 'test_by_agreement_of_three_samples_one_in_fourteen_is_not_a_right_one',
  'By agreement of three samples 101 kept samples are off and 265 state a wrong number: 366. With two right samples of three the kept one is right in 1,917 of 1,964 prompts, and with one right sample in 170 of 440.'),
 ('simulated-five', 'evaluation', M, 'test_by_agreement_of_five_samples_one_in_sixty_is_not_a_right_one',
  'By agreement of five samples 3 kept samples are off and 80 state a wrong number: 83, for five calls of the teacher for each prompt.'),
 ('simulated-vote', 'evaluation', M, 'test_the_text_that_most_samples_have_word_for_word_is_the_first_sample',
  'No two of the five samples of a prompt are the same text, so a vote on whole texts keeps the first sample: 1,010 that are not right.'),
 ('simulated-same-mistake', 'evaluation', M, 'test_a_mistake_that_most_samples_share_is_kept_more_often_than_before',
  'Where 1,061 of 1,500 samples state the same wrong number, the first sample is wrong for 364 of 500 prompts, and the agreed one for 390.'),
 ('simulated-numbers', 'evaluation', M, 'test_numbers_that_must_match_trade_wrong_numbers_for_samples_that_are_off',
  'With numbers that must match and three samples, 181 kept samples state a wrong number where it was 265, and 180 are off where it was 101: 361 against 366. With five samples it is 27 against 83.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'keep-the-sample-the-others-agree-with',
 'track': 'distillation',
 'language': 'python',
 'system': {
  'context': 'Orbit distills a support model. For each prompt the teacher is asked three times, so that the answers vary in their wording. The job that shipped kept the first of the three as the target for the student. Now and then a sample goes off: it answers another question, or it refuses. When that sample came first, it was kept, and the student learned it.',
  'request': 'A worked Python example of one action: agreed(samples), which keeps the sample with the highest agreement, the mean share of words that it has in common with the other samples of its prompt, and of equal ones the earliest; with words, overlap, and agreement; beside first, which is what shipped; with the exact output for four prompts and one practice variation, in which two texts with different numbers do not agree.',
  'inputs': [
   'SAMPLES and OFF, written inline in solution.py: four prompts with three samples of the teacher each, and the three samples that a person who read all twelve marked as off',
   'The practice variation has four prompts in which two samples state a wrong number',
  ],
  'outputs': [
   'words returns a set; overlap returns a share from 0.0 to 1.0; agreement returns a list with one share for each sample; first and agreed return one of the samples',
   'python solution.py prints each prompt with the agreement of its samples and the sample that each way keeps, then how many kept samples were marked as off each way, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints each prompt with its samples and the kept one, the number of kept samples that were marked as off, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network; no model is called',
   'Of samples with equal agreement the earliest is kept, and a later sample has to be higher by more than a rounding error; one sample alone is kept as it is; the marks of a person are used to score the choice and never to make it; the functions never modify their inputs',
   'What shipped is kept in the file, so that the two ways can be compared on the same samples',
   'Ordinary Python only: a dictionary from a text to a list with items and values, a set of words built in a loop with lower, split, and strip, the words in common and all words of two sets, a conditional expression against dividing by zero, a nested loop with enumerate, a maximum with room for a rounding error, a dictionary read with get, a function handed over as a value, in with a set, assert inside a loop, and assert with a message; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the four prompts with their samples, the two results, and OK',
   'Every overlap equals an exact fraction, and every choice is the earliest of the samples whose agreement is exactly the highest, for the lesson in every order and for 5,000 seeded prompts',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for three wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on the seeded samples: 1,010 of 5,000 first samples are not right, and 366 by agreement of three samples, with the cases that agreement cannot see measured as well',
  ],
 },
 'python': {'package': 'agreed_sample', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/samples.json', 'description': 'The prompts, their samples, and the samples marked as off exactly as solution.py defines them, and those of the practice file; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('samples.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'For each prompt its samples with their agreement and their mark, the overlap of each pair, the sample that each way keeps, the counts, and the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/AgreedSampleViz.jsx',
  'description': 'A short animation of the worked example, about thirty-one seconds in all. Four prompts come in, each with three samples of the teacher, one line for a sample; a sample that a person marked as off is violet. A red square marks the first sample of each prompt, which is what shipped, and for two prompts it is a violet one. Then the overlaps of the first prompt are written out pair by pair, with the words in common and all words. A bar grows on every line to the agreement of its sample, with the number beside it; a sample that went off has no bar. A green square marks the sample with the highest agreement, the earliest of equal ones. Lines at the bottom give both results and the result of the practice variation. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/agreedSampleModel.js, a JavaScript port of words, overlap, agreement, first, and agreed, and of the overlap of the practice answer, that runs on python/fixtures/samples.json. tests/keep-the-sample-the-others-agree-with-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, and that for the lesson, the practice file, and 400 seeded lists of samples, in three orders each, the kept sample is the earliest of the samples whose agreement is exactly the highest, counted with whole numbers. The test also asserts that every sample has a line with its text under its prompt and that the violet lines are the marked samples, that the length of each bar and the number beside it are the agreement of that sample, that the red square stands on the first line of each prompt and the green square on the line with the longest bar, that the red squares on violet lines are the kept samples that the summary counts, that the panel gives the three overlaps of the first prompt and the mean that the line shows, that the steps come in order, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
