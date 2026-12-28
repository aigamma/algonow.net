"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/resample-documents-not-questions-for-the-interval')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_eight_documents_with_five_questions_each',
  'The input is eight documents with five results each, 30 right of 40; in six of the eight documents all five questions come out the same way; 2,000 resamples with the seed 7.'),
 ('python-constructs', 'correctness', L, 'test_a_seeded_generator_gives_the_same_numbers_again',
  'Two generators with the same seed give the same numbers, each from 0 up to 1; int cuts a number times a count down to a place in a list; a loop in a loop lays lists end to end; and a share prints as a percent.'),
 ('draw', 'correctness', L, 'test_draw_gives_a_whole_number_below_the_count_from_one_call_of_random',
  'draw gives each of 8 places about one time in eight over 8,000 draws, makes exactly one call of random, and gives the same number for the same seed.'),
 ('shipped-by-question', 'failure', L, 'test_what_shipped_draws_every_question_on_its_own',
  'by_question gives 2,000 scores between 50 and 92.5 in 100, each a count over 40, from 40 draws a resample; equal to scores made another way from the same draws; in the first resample 25 of the 40 questions come up, one of them five times.'),
 ('by-document', 'correctness', L, 'test_by_document_draws_whole_documents_with_all_their_questions',
  'by_document gives 2,000 scores between 27.5 and 100 in 100, from 8 draws a resample; equal to scores made another way; the first resample draws export twice and comes to 24 right of 40; every score is a sum of the right answers of 8 documents.'),
 ('interval', 'correctness', L, 'test_interval_takes_the_middle_95_in_100_of_the_scores',
  'interval leaves 25 scores in 1,000 under its low end and 25 above its high end, whatever the order of the list, and does not change the list; with very few scores its ends are rough.'),
 ('shipped-too-narrow', 'failure', L, 'test_the_interval_as_shipped_is_27_5_points_wide_and_by_document_52_5',
  'With the seed 7 the interval as shipped runs from 60.0 to 87.5 in 100 and the interval by document from 47.5 to 100, nearly twice as wide; both hold the measured accuracy.'),
 ('seeds', 'correctness', L, 'test_the_same_seed_gives_the_same_interval_and_another_seed_a_near_one',
  'The same seed gives the same interval; with five other seeds the ends move by one step of 2.5 points at most.'),
 ('one-question-each', 'correctness', L, 'test_with_one_question_for_each_document_both_ways_draw_the_same_scores',
  'When every document has one question, both ways give the very same scores from the same seed.'),
 ('limits', 'failure', L, 'test_the_rule_has_its_limits',
  'The upper end of the interval by document is 100 in 100 because exactly 51 of 2,000 resamples hold no wrong answer; and with two documents the interval runs from nothing to everything.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions change neither the documents nor a list of scores.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that shows the value it got, and writes nothing to stderr; as shipped the interval is put around 59.2 in 100, where the benchmark reports 79.2.'),
 ('starter-catches-per-document', 'failure', L, 'test_starter_check_catches_a_version_that_divides_by_the_number_of_documents',
  'A version that divides the right answers by the number of documents gives 2.0 where 0.8 is right, and the first check catches it.'),
 ('starter-catches-once-only', 'failure', L, 'test_starter_check_catches_a_version_that_counts_a_document_only_once',
  'A version that counts a document once when it was drawn twice is caught by the second check.'),
 ('starter-catches-rounding', 'failure', L, 'test_starter_check_catches_a_version_that_rounds_the_score',
  'A version that rounds the score to one decimal passes the first two checks and is caught by the last one.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, which lays all drawn answers end to end and takes their mean, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-pooled', 'correctness', L, 'test_answer_gives_the_right_answers_of_all_drawn_documents_over_all_their_questions',
  'The answer gives 19 of 24 for the six documents and an interval from 43.8 to 94.1 in 100; its scores equal those made another way; for documents of one size it gives the scores of the worked example.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, the starter takes the mean of the accuracies, and both draw and take the interval as the worked example does.'),
 ('documents-fixture', 'correctness', L, 'test_documents_fixture_is_the_lesson_input',
  'documents.json, which the animation runs on, holds exactly the documents, the number of resamples, and the seed that solution.py defines, and the documents of the practice file.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: the documents, the draws and the score of the first resample each way, how many of 2,000 resamples came to each count of right answers, both intervals, and the practice variation as answered and as shipped.'),
 ('seeded-world', 'evaluation', M, 'test_the_world_is_200_seeded_benchmarks_with_a_true_accuracy_of_72_75_in_100',
  'The measurement is 200 seeded benchmarks for each setting, with a true accuracy of 72.75 in 100: 5,834 of 8,000 answers are right, and in 981 of 1,600 documents all five questions come out the same way.'),
 ('seeded-oracle', 'correctness', M, 'test_on_a_seeded_benchmark_the_scores_are_the_ones_made_another_way',
  'For 20 seeded benchmarks the scores of both ways equal those made another way from the same draws.'),
 ('seeded-shipped', 'evaluation', M, 'test_as_shipped_the_interval_holds_the_true_accuracy_in_three_of_four_benchmarks',
  'With 8 documents of 5 questions the interval as shipped holds the true accuracy in 148 of 200 benchmarks and the interval by document in 179; they are 25.4 and 43.6 points wide on average.'),
 ('seeded-more-documents', 'evaluation', M, 'test_with_more_documents_the_interval_by_document_comes_near_95_in_100_and_the_one_that_shipped_does_not',
  'With 40 documents the interval as shipped holds the true accuracy in 146 of 200 benchmarks, and the interval by document in 184.'),
 ('seeded-few-documents', 'failure', M, 'test_with_four_documents_no_way_of_drawing_holds_the_true_accuracy_often_enough',
  'With 4 documents of 10 questions the interval as shipped holds the true accuracy in 96 of 200 benchmarks, and the interval by document in 141.'),
 ('seeded-independent', 'evaluation', M, 'test_where_every_question_stands_on_its_own_the_interval_that_shipped_is_the_right_one',
  'Where every question is right or wrong on its own, the interval as shipped holds the true accuracy in 193 of 200 benchmarks; by document it is 177, a little too narrow with 8 documents.'),
 ('seeded-one-each', 'evaluation', M, 'test_with_one_question_for_each_document_the_two_intervals_are_the_same',
  'With 40 documents of one question, both intervals hold the true accuracy in 190 of 200 benchmarks and are 26.3 points wide.'),
 ('seeded-two-each', 'evaluation', M, 'test_two_questions_from_each_document_already_make_the_interval_that_shipped_too_narrow',
  'With 20 documents of 2 questions the interval as shipped holds the true accuracy in 173 of 200 benchmarks, and the interval by document in 186.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'resample-documents-not-questions-for-the-interval',
 'track': 'evaluation',
 'language': 'python',
 'system': {
  'context': 'Orbit\'s benchmark has 40 questions, five written from each of eight help documents, and the questions of one document rise and fall together: when the retriever finds a document nearly all five come out right, and when it misses the document nearly all come out wrong. The report that shipped put an interval around the accuracy by drawing the 40 questions again and again, each on its own. The interval came out narrow, the next benchmark, on other documents, fell outside it, and the team searched for a regression that was not there.',
  'request': 'A worked Python example of one action: by_document(documents, rounds, rng), which resamples whole documents, each with all its questions, and interval(scores), which takes the middle 95 in 100 of the scores; beside by_question, which is what shipped; with the exact output for eight documents and one practice variation for documents of different sizes.',
  'inputs': [
   'DOCUMENTS, ROUNDS, and SEED, written inline in solution.py: for each of eight documents the results of its five questions, 1 for a right answer and 0 for a wrong one, 2,000 resamples, and the seed 7',
   'The practice variation has six documents with one to eight questions each',
  ],
  'outputs': [
   'draw returns a whole number below a count; by_question and by_document return a list of scores, one for each resample; interval returns a pair, the low end and the high end',
   'python solution.py prints the accuracy, then the interval as shipped and by the rule with their widths in points, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the accuracy of all questions and the interval by document, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network; no model is called',
   'A resample draws as many documents as the benchmark has, with replacement; a document that is drawn twice counts twice; a draw is one call of random(), whose numbers Python keeps the same for a seed from version to version; the functions never modify their inputs',
   'What shipped is kept in the file, so that the two intervals can be compared on the same answers',
   'Ordinary Python only: random.Random with a seed, a draw from random() and int, a loop in a loop, two counts in one line, sum and len of a list, sorted and a place by a share, a function that returns a pair, a percent in an f-string, and assert with a message; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the accuracy, the two intervals, and OK',
   'Every list of scores equals one made another way from the same draws, for the lesson and for 20 seeded benchmarks',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for three wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on seeded benchmarks whose true accuracy is known: with 8 documents of 5 questions the interval as shipped holds it in 148 of 200 benchmarks and the interval by document in 179, where an interval of 95 in 100 should hold it in about 190',
  ],
 },
 'python': {'package': 'cluster_bootstrap', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/documents.json', 'description': 'The documents, the number of resamples, and the seed exactly as solution.py defines them, and the documents of the practice file; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('documents.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'The documents, the draws and the score of the first resample each way, how many of 2,000 resamples came to each count of right answers, both intervals, and the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/ClusterBootstrapViz.jsx',
  'description': 'A short animation of the worked example, about thirty-one seconds in all. The eight documents come in at the left, each with five boxes for the results of its questions. The first resample as shipped is drawn: a dot appears under a question each time it is drawn, across all documents. At the right, the scores of 2,000 such resamples grow as red bars in one narrow hill, with their interval under them. Then the first resample by the rule is drawn: whole rows are framed in green, some twice and some not at all, and the scores of 2,000 such resamples grow as green bars that lie far apart, with their interval. A vertical line marks the measured accuracy in both. Lines at the bottom give both results and the result of the practice variation. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/clusterBootstrapModel.js, a JavaScript port of draw, by_question, by_document, and interval, and of the score_of of the practice answer and of the practice file as shipped, that runs on python/fixtures/documents.json with a port of the generator behind Python\'s random.Random. tests/resample-documents-not-questions-for-the-interval-viz.test.mjs asserts that the generator gives the numbers that Python printed for five seeds, that the trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, down to the count of resamples at every accuracy, and that the drawing and the interval give the right values for numbers handed out from a list. The test also asserts that every box holds the result of its question, that the dots under the questions are the draws of the first resample as shipped, that the frames and the counts of the rows are the draws of the first resample by the rule, that every bar has the height of its count, that the two intervals stand under their bars at the ends that the Python output prints, that the dots and the frames are never on the screen together, that the steps come in order, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
