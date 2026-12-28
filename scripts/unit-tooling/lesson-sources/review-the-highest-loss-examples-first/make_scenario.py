"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/review-the-highest-loss-examples-first')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_twelve_examples_of_three_classes_with_three_wrong_labels',
  'The input is twelve examples, four with each of the labels bug, billing, and account, each with a probability for every class that adds up to one; the wrong labels are those of the examples 2, 7, and 10, and there is time to review 4.'),
 ('python-constructs', 'correctness', L, 'test_the_logarithm_of_zero_is_an_error_and_a_sort_key_can_have_two_parts',
  'math.log raises a ValueError for 0; a sort key of two parts sorts by the first and then by the second, and a minus sign turns the first around; enumerate can start at 1; a slice does not fail when the list is shorter; and the word in asks a set whether a number is in it.'),
 ('loss', 'correctness', L, 'test_loss_is_zero_for_a_sure_label_and_large_for_a_label_the_model_rules_out',
  'loss gives the twelve losses of the lesson, equal to ones made another way with a logarithm in base two: 0 for a label at a probability of 1, 20.723 for a label at 0, which counts as the floor, and the logarithm of two more for half the probability. Only the probability of the label counts, and a label that is not a class raises a KeyError.'),
 ('ranked', 'correctness', L, 'test_ranked_puts_the_highest_loss_first_and_of_equals_the_earlier_example',
  'ranked gives the examples in the order 7, 2, 10, 5, 12, 11, 6, 3, 8, 1, 9, 4, equal to an order made another way with two stable sorts; of equal losses the earlier example comes first, and the numbers are places in the list that is handed in.'),
 ('shipped-first-rows', 'failure', L, 'test_what_shipped_reviews_the_first_rows_and_finds_one_wrong_label',
  'first_in_file gives the examples 1 to 4, which hold one wrong label; in the order of the file the last wrong label is found with the tenth review.'),
 ('by-loss', 'correctness', L, 'test_by_loss_the_same_time_finds_all_three_wrong_labels',
  'highest_loss gives the examples 7, 2, 10, and 5, which hold all three wrong labels; three reviews by loss are exactly the three wrong labels; and a budget of 0, or one above the number of examples, does not fail.'),
 ('not-a-verdict', 'failure', L, 'test_a_high_loss_is_a_place_to_look_and_not_a_verdict',
  'The fourth review by loss goes to example 5, whose label is right: the model gives it 0.30 and another class 0.55. The wrong labels have a mean loss of 3.009 and the others 0.369. And a wrong label that the model agrees with is at the end of the list, where no review by loss finds it.'),
 ('file-order', 'failure', L, 'test_the_order_of_the_file_decides_what_shipped_finds_and_not_what_the_loss_finds',
  'With the file turned around, the highest losses are the same four examples, with all three wrong labels; with the wrong labels at the end of the file, the first rows hold none of them.'),
 ('found-and-told', 'correctness', L, 'test_found_counts_the_wrong_labels_among_some_examples_and_told_puts_numbers_into_words',
  'found counts the examples of a list that are in the set of wrong labels, and told joins numbers with a space.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions build new lists and change neither the examples nor the set of wrong labels.'),
 ('lesson-numbers-in-suite', 'correctness', L, 'test_the_twelve_examples_in_numbers',
  'For the twelve examples: 1 wrong label in the first four rows and 3 in the four highest losses; the model prefers another class than the label for the examples 2, 5, 7, and 10.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that shows what suggested gave, and writes nothing to stderr; as shipped the list shows a question mark.'),
 ('starter-catches-lowest', 'failure', L, 'test_starter_check_catches_a_version_that_takes_the_lowest_probability',
  'A version with min in place of max returns the class that the model finds least probable, and the first check catches it.'),
 ('starter-catches-alphabet', 'failure', L, 'test_starter_check_catches_a_version_that_takes_the_last_name_in_the_alphabet',
  'A version that calls max without a key compares the names and returns the last one in the alphabet, and the second check catches it.'),
 ('starter-catches-last-of-equals', 'failure', L, 'test_starter_check_catches_a_version_that_takes_the_last_of_equals',
  'A version that takes over on greater than or equal returns the last of two equal classes, and the last check catches it.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, with a loop over the items of the dictionary, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-suggested', 'correctness', L, 'test_answer_names_the_class_with_the_highest_probability_and_gives_that_probability',
  'The answer gives for all twelve examples the class with the highest probability and that probability, equal to ones found another way, and of several classes with the highest the first in the dictionary. For the three wrong labels the model is sure of another class, and for example 5 it says bug at only 0.55.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, both carry the examples, the loss, and the ranking of the worked example, and the starter returns a question mark.'),
 ('examples-fixture', 'correctness', L, 'test_examples_fixture_is_the_lesson_input',
  'examples.json, which the animation runs on, holds exactly the examples, the wrong labels, and the time to review that solution.py defines.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: each example with its label, the probability that the model gives the label, its loss, and whether the label is wrong; the order by loss; what each way reviews and finds; and the practice variation.'),
 ('simulated-set', 'evaluation', M, 'test_the_set_is_1000_examples_with_48_wrong_labels',
  'The measurement is a seeded set of 1,000 labeled points, three classes around three centers, with 48 labels flipped to another class; each example is scored by class centers that come from the other half of the set.'),
 ('simulated-oracle', 'correctness', M, 'test_the_ranking_is_the_one_made_another_way',
  'For the 1,000 examples the ranking equals the one made another way, and every example is in it once.'),
 ('simulated-model', 'evaluation', M, 'test_the_model_gives_the_true_class_for_883_examples_and_disagrees_with_155_labels',
  'The model that has not seen an example gives the true class for 883 of 1,000; it prefers another class than the label for 155 examples, 45 of them with a wrong label; and for 41 of the 48 wrong labels it names the true class.'),
 ('simulated-file-order', 'evaluation', M, 'test_in_the_order_of_the_file_a_review_of_50_finds_2_wrong_labels',
  'In the order of the file, reviews of 25, 50, 100, 150, and 200 examples find 1, 2, 3, 5, and 7 of the 48 wrong labels.'),
 ('simulated-by-loss', 'evaluation', M, 'test_by_loss_a_review_of_50_finds_37_of_the_48_wrong_labels',
  'By loss, reviews of 25, 50, 100, 150, and 200 examples find 25, 37, 41, 46, and 46 wrong labels. The first 25 places are all wrong labels. Three wrong labels are ones that the model agrees with, at the places 148, 212, and 303. The mean loss is 4.471 for the wrong labels and 0.284 for the others.'),
 ('simulated-disagreements', 'evaluation', M, 'test_the_first_50_examples_that_the_model_disagrees_with_hold_16_wrong_labels',
  'The examples where the model prefers another class, taken in the order of the file and not by loss: the first 50 hold 16 wrong labels, and all 155 hold 45.'),
 ('simulated-by-heart', 'evaluation', M, 'test_a_model_that_knows_the_set_by_heart_gives_every_label_the_same_loss',
  'One nearest neighbor, with each example as its own neighbor, gives every label the same loss, so the ranking is the order of the file and a review of 50 finds 2 wrong labels; seven neighbors, with no example as its own neighbor, find 30 in 50 and 41 in 100.'),
 ('simulated-second-annotator', 'evaluation', M, 'test_a_second_annotator_disagrees_on_90_examples_that_hold_all_48_wrong_labels',
  'A second annotator, who gets 43 labels wrong, disagrees with the file on 90 examples, and those hold all 48 wrong labels, at the price of 1,000 more labels; and for the lesson, 1 and 3 wrong labels.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'review-the-highest-loss-examples-first',
 'track': 'fine-tuning',
 'language': 'python',
 'system': {
  'context': 'Orbit is about to fine-tune a model on messages that contractors have labeled as bug, billing, or account. Some labels are wrong, and there is time to review only a few examples before the run. What shipped reviewed the first rows of the file. It found one wrong label, and the run went ahead with the others still in the set.',
  'request': 'A worked Python example of one action: highest_loss(examples, budget), which gives the examples to review, the ones where a checkpoint that has not seen them is most surprised by the label, with loss, which is minus the logarithm of the probability of the label, and ranked; beside first_in_file, which is what shipped; with the exact output for twelve examples and one practice variation, in which the review list also shows what the model would have said.',
  'inputs': [
   'EXAMPLES, WRONG, and BUDGET, written inline in solution.py: twelve pairs of a label and a dictionary with the probability that the checkpoint gives each of three classes, the numbers of the three examples whose label a full review later found to be wrong, and the number of examples that there is time to review',
   'The practice variation uses the same examples',
  ],
  'outputs': [
   'loss returns a number; ranked returns pairs of a loss and the number of an example, highest loss first; first_in_file and highest_loss return numbers of examples; found returns a count',
   'python solution.py prints for each example its label, the probability that the model gives that label, and its loss, then the examples that each way reviews with the wrong labels it finds, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the four examples with the highest loss, each with its label, its loss, and the class that the model says with its probability, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network; no model is called: the probabilities of the checkpoint are given',
   'The set of wrong labels is used only to count what a review finds, and no function reads it to rank; a probability of 0 has a floor, and a label that is not a class raises an error and is not ranked; of equal losses the earlier example comes first; the functions never modify their inputs',
   'What shipped is kept in the file, so that the two ways can be compared on the same examples',
   'Ordinary Python only: a pair with a dictionary in it, a set and the word in, math.log with a floor, a lookup that fails on purpose, enumerate from one with a pair taken apart in the for line, a sort key of two parts, a slice for the first few, range as a list, join, a value chosen in one line, print with two values, and assert with a message; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the loss of each example, the examples that each way reviews, the wrong labels it finds, and OK',
   'Every loss equals one made another way, with a logarithm in base two, and every ranking one made with two stable sorts, for the lesson and for 1,000 seeded examples',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for three wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on the seeded set: with time to review 50 of 1,000 examples, the order of the file finds 2 of the 48 wrong labels and the highest loss finds 37',
  ],
 },
 'python': {'package': 'loss_review', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/examples.json', 'description': 'The twelve examples, the numbers of the wrong labels, and the time to review exactly as solution.py defines them; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('examples.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'Each example with its label, the probability of the label, its loss, and whether the label is wrong, the order by loss, what each way reviews and finds, and the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/LossReviewViz.jsx',
  'description': 'A short animation of the worked example, about thirty-one seconds in all. The twelve examples are listed twice. A row has the number of an example, its label, the probability that the model gives the label, and a bar for its loss. On the left the examples come in one by one in the order of the file, and then their bars grow. A red line marks the first four rows, which were reviewed as shipped, and the wrong label of example 2 is marked. On the right the same examples come in sorted by loss, highest first. A green line marks the first four: the examples 7, 2, and 10 are marked as wrong labels, in both lists, and example 5 as a right label. Lines at the bottom give both results and the result of the practice variation. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/lossReviewModel.js, a JavaScript port of loss, ranked, first_in_file, highest_loss, and found, and of the suggested of the practice answer, that runs on python/fixtures/examples.json. tests/review-the-highest-loss-examples-first-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, and that every loss and every ranking equals one made another way, with a logarithm in base two and by counting the examples that go before each one, for the lesson and for seeded examples that hold equal losses. The test also asserts that each row of the left list is an example in the order of the file with its label, its probability, and a bar as long as its loss, that the right list holds the same examples from the longest bar to the shortest, that each line beside a list covers exactly its first four rows, that a wrong label is marked only when a review has found it, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
