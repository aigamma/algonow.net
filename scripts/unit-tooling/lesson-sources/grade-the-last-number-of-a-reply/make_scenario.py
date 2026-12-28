"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/grade-the-last-number-of-a-reply')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_eight_replies_with_their_gold_answer_and_the_grade_of_a_person',
  'The input is eight different replies, each a sentence, with a gold answer that is a number written without commas and with the grade of a person: four right and four wrong.'),
 ('python-constructs', 'correctness', L, 'test_a_text_inside_a_text_and_a_text_read_as_a_number',
  'A text is found inside another by its signs, so 5 is in 15 and 1200 is not in 1,200; float reads 1200, 1200.0, and 1.2e3 as one number, raises ValueError for a word, and also reads nan and inf; a slice of an empty text is an empty text; and True counts as 1 when it is added to a number.'),
 ('shipped-contains', 'failure', L, 'test_what_shipped_marks_a_reply_right_when_the_gold_answer_is_somewhere_in_its_text',
  'contains marks five of the eight replies right: a 5 is found inside 15 and inside 0.25, and 1200 is not found in 1,200, nor 0.50 in 0.5.'),
 ('number-of', 'correctness', L, 'test_number_of_reads_a_word_as_a_number_or_gives_none',
  'number_of reads thirty words as a number or as None: commas, a money sign, a percent sign, brackets, a point in front, a minus sign, and an exponent are read; 12th, 7-day, 10:30, 1/2, nan, inf, and an empty word are not; equal to a number read by the decimal module.'),
 ('last-number', 'correctness', L, 'test_last_number_gives_the_last_number_of_a_reply_or_none',
  'last_number gives the last number of each of the eight replies, None for a reply without a number, and 0 for a reply whose last number is a zero; equal to the last of all numbers of the reply.'),
 ('by-last-number', 'correctness', L, 'test_by_last_number_compares_the_last_number_with_the_gold_answer_as_numbers',
  'by_last_number marks three of the eight replies right; 12.0 and 012 are 12, 1.2e3 is 1200, and minus 5 is not 5; equal to a grade made another way.'),
 ('shipped-three-of-eight', 'failure', L, 'test_as_shipped_three_of_the_eight_grades_are_those_of_a_person_and_by_the_rule_seven',
  'As shipped 3 of the 8 grades are those of the person, and by the rule 7 of 8: the eighth is the reply that goes on after its answer.'),
 ('no-number', 'correctness', L, 'test_a_reply_without_a_number_is_wrong_and_not_an_error',
  'A reply without a number, an empty reply, the word nan, a number word, and an ordinal give no number, and the grade False for any gold answer, also for 0.'),
 ('as-numbers', 'correctness', L, 'test_numbers_are_compared_as_numbers_and_not_as_texts',
  'Eight ways to write 1200 are right for a gold answer of 1200, and seven numbers that only look like it are wrong.'),
 ('limits', 'failure', L, 'test_the_rule_has_its_limits',
  'A number after the answer is taken for the answer; a wrong reply that ends on the gold answer is marked right; a percent sign is dropped, so 30% is not 0.3; and number words, ranges, and a year at the end are not understood.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions do not change the list of cases.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that shows the grade it gave, and writes nothing to stderr; as shipped it has the rule of the worked example, every rounded reply is marked wrong, and 3 of 7 grades are those of a person.'),
 ('starter-catches-too-small', 'failure', L, 'test_starter_check_catches_a_version_whose_tolerance_is_a_hundred_times_too_small',
  'A version whose tolerance is a hundred times too small still marks 3.14 wrong, and the first check catches it.'),
 ('starter-catches-fixed-distance', 'failure', L, 'test_starter_check_catches_a_version_that_allows_a_fixed_distance',
  'A version that allows a fixed distance of 0.01 marks 1,200 wrong for 1199.88, and the second check catches it.'),
 ('starter-catches-too-large', 'failure', L, 'test_starter_check_catches_a_version_whose_tolerance_is_ten_times_too_large',
  'A version whose tolerance is ten times too large lets 105 pass for 100, and the last check catches it.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, which compares the difference with a share of the larger number, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-tolerance', 'correctness', L, 'test_answer_counts_a_reply_within_one_in_a_hundred_as_right',
  'The answer gives the grade of the person for all seven replies; 99.5 and 100.9 are right for 100 and 98 and 102 are wrong; the distance is a share, so it works for millions and for thousandths; next to a gold answer of 0 only 0 is close; and it changes no grade of the worked example.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, both carry the two functions that read a number of the worked example, and the starter compares exactly.'),
 ('cases-fixture', 'correctness', L, 'test_cases_fixture_is_the_lesson_input',
  'cases.json, which the animation runs on, holds exactly the cases that solution.py defines, and the cases and the tolerance of the practice file.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: each case with the three grades, the place where the gold answer is found as a text, the last number and the word that holds it, the counts, and the practice variation as answered and as shipped.'),
 ('simulated-replies', 'evaluation', M, 'test_the_replies_are_4000_seeded_cases_of_two_models',
  'The measurement is 4,000 seeded replies of two made-up models, 2,000 each: the terse one is right in 1,429 and the wordy one in 1,245.'),
 ('simulated-oracle', 'correctness', M, 'test_the_numbers_and_the_grades_are_the_ones_made_another_way',
  'For all 4,000 replies, and for 4,000 more with answer markers, the last number and the grade equal the ones made another way.'),
 ('simulated-shipped', 'evaluation', M, 'test_as_shipped_one_grade_in_four_is_not_the_true_one',
  'As shipped 3,023 of 4,000 grades are true: 712 wrong replies are marked right, with the gold answer a number of its own in 422 and only a part of another number in 290, and 265 right replies are marked wrong, each of which writes its number with a comma.'),
 ('simulated-rule', 'evaluation', M, 'test_by_the_last_number_one_grade_in_eight_is_not_the_true_one',
  'By the last number 3,526 of 4,000 grades are true: 187 wrong replies end on the gold answer after the words and not, and 287 right replies give their working after the answer.'),
 ('simulated-order', 'evaluation', M, 'test_as_shipped_the_wordy_model_looks_better_than_the_terse_one',
  'The terse model is right in 1,429 of 2,000 replies and the wordy one in 1,245; as shipped they score 1,500 and 1,621, so their order is turned around, and by the last number 1,379 and 1,195.'),
 ('simulated-marker', 'evaluation', M, 'test_an_answer_marker_is_exact_where_it_is_there_and_blind_where_it_is_not',
  'Where the prompt asks for an answer marker, 2,995 of 4,000 replies have one and all their grades are true; 1,005 have none, 630 of them right; with those counted as wrong 3,370 grades are true, where the last number gives 3,567.'),
 ('simulated-whole-reply', 'evaluation', M, 'test_asking_that_the_whole_reply_be_the_answer_fails_every_reply_with_words',
  'Asking that the whole reply be the gold answer marks no wrong reply right, and 2,485 of the 2,674 right replies wrong.'),
 ('simulated-tolerance', 'evaluation', M, 'test_a_tolerance_takes_rounded_replies_and_some_near_misses_with_them',
  'Of 1,000 seeded replies, 669 state the gold answer rounded to three digits and the exact rule marks all of them wrong; with a tolerance of one in a hundred all 669 are right, and so are 78 wrong replies that miss by less than that.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'grade-the-last-number-of-a-reply',
 'track': 'evaluation',
 'language': 'python',
 'system': {
  'context': 'Orbit tests an assistant on questions whose answer is a number. The grader that shipped marked a reply as right when the gold answer was somewhere in its text. But a reply shows its working, so it holds many numbers. One that passed 12 on its way to 21 was marked right for a gold answer of 12, a gold 5 was found inside 15, and a right 1,200 was marked wrong for 1200. The model that wrote more got the higher score.',
  'request': 'A worked Python example of one action: by_last_number(gold, reply), which takes the last number of a reply, reads it as a number, and compares it with the gold answer as a number, with number_of, which reads a word as a number or gives None, and last_number; beside contains, which is what shipped; with the exact output for eight replies and one practice variation, which counts a rounded reply as right.',
  'inputs': [
   'CASES, written inline in solution.py: eight cases, each with the gold answer as a text, the reply, and True when a person who read the reply marked it as right',
   'The practice variation has seven replies that round their answer, and TOLERANCE, one in a hundred',
  ],
  'outputs': [
   'contains and by_last_number return True or False; number_of and last_number return a number or None',
   'python solution.py prints each case with the grade of what shipped, of the rule, and of the person, then how many grades of each are those of the person, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints each case with the grade of the rule and of the person, the number of grades that agree, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network; no model is called',
   'The signs before and after a number and the commas inside it are taken off before it is read; the words nan and inf are no numbers; a reply without a number is graded False, and nothing raises; the grade of the person is used to score the graders and never to grade; the functions never modify their inputs',
   'What shipped is kept in the file, so that the two graders can be compared on the same replies',
   'Ordinary Python only: a text inside a text with in, lstrip, rstrip, and replace, float inside try and except ValueError, a slice of the last sign, reversed over the words of a text, None for nothing found and is not None, a difference under a tolerance, a dictionary with True and False as keys, True counted as one, and assert with a message; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the eight rows, the two results, and OK',
   'Every number equals one read by the decimal module and every grade one made from all the numbers of a reply, for the lesson and for 8,000 seeded replies',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for three wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on the seeded replies: 3,023 of 4,000 grades are true as shipped and 3,526 by the last number, and as shipped the model that is right less often scores higher',
  ],
 },
 'python': {'package': 'last_number', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/cases.json', 'description': 'The eight cases exactly as solution.py defines them, and the cases and the tolerance of the practice file; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('cases.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'Each case with the three grades, the place where the gold answer is found as a text, the last number and the word that holds it, the counts, and the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/LastNumberViz.jsx',
  'description': 'A short animation of the worked example, about thirty-one seconds in all. Eight replies come in, one on a line, each with its gold answer in front and the grade of a person behind. Then a red line shows where the grader that shipped finds the gold answer as a text, under the 12 on the way to 21 and under the 5 inside 15, and its grade stands beside each reply; five of the eight turn red, because they are not the grade of the person. After that a green frame marks the last number of each reply, with the grade of the rule beside it; one turns red, for the reply that goes on after its answer. Lines at the bottom give both results and the result of the practice variation. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/lastNumberModel.js, a JavaScript port of contains, number_of, last_number, and by_last_number, and of the by_last_number of the practice answer, that runs on python/fixtures/cases.json. tests/grade-the-last-number-of-a-reply-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, that thirty-one words are read as the numbers that Python reads, and that for 600 seeded replies every number and every grade equals one made another way. The test also asserts that every reply has a line with its gold answer and the grade of the person, that the text under each red line is the gold answer and that the replies with a line are the ones that shipped marks right, that the text in each green frame is the last number of its reply with no number after it, that the rule marks a reply right exactly where the number in the frame is the gold answer, that a grade is red exactly where it is not the grade of the person, that the steps come in order, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
