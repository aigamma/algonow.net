"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/weight-the-loss-by-class-frequency')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_twenty_tickets_of_which_two_need_a_person',
  'The input is twenty tickets of which t07 and t15 need a person, with a chance strictly between 0 and 1 from each of two checkpoints; at step 300 no chance is above 0.2, and the threshold is one half.'),
 ('python-constructs', 'correctness', L, 'test_logarithms_counts_and_the_lowest_entry_of_a_dictionary',
  'math.log gives the natural logarithm; get with 0 counts a label from the first time it is seen; zip walks two lists side by side, and sum counts the ones of a list of 0 and 1; min with a key gives the name with the lowest value; a number is written with three decimals or as a percentage; and two stars raise to a power.'),
 ('cross-entropy', 'correctness', L, 'test_cross_entropy_is_minus_the_logarithm_of_the_chance_of_the_true_label',
  'cross_entropy is minus the logarithm of the chance of a 1 for a ticket that needs a person and of the chance of a 0 for one that does not, and it rises as the chance of the true label falls.'),
 ('class-weights', 'correctness', L, 'test_class_weights_make_the_classes_weigh_the_same_in_total',
  'class_weights gives 0.5556 and 5.0 for eighteen and two tickets, so that each class weighs 10 in total; 0.75 and 1.5 for four and two; equal totals for three classes; and 1 for one class or for two of one size.'),
 ('shipped-plain-mean', 'failure', L, 'test_what_shipped_is_the_plain_mean_of_the_losses',
  'loss_shipped is the plain mean of the losses, 0.2706 for step 300 and 0.3249 for step 500, equal to the loss found another way class by class.'),
 ('weighted-mean', 'correctness', L, 'test_the_weighted_loss_counts_each_ticket_by_the_weight_of_its_class',
  'loss_weighted is 0.9296 for step 300 and 0.4269 for step 500, equal to the loss found another way class by class; with a weight of 1 for both classes it is the plain mean; and only the ratio of the weights matters.'),
 ('best-constant', 'correctness', L, 'test_one_chance_for_every_ticket_does_best_at_the_share_of_the_weight',
  'best_constant is the weight of the tickets with label 1 as a share of all the weight: 0.1 by the plain loss and 0.5 by the weighted loss, each within the step of a search over 999 values.'),
 ('flags', 'correctness', L, 'test_flags_counts_what_a_checkpoint_does_at_the_threshold',
  'flags gives no flag for step 300 and five for step 500, two found and three false alarms, and a chance of exactly one half is flagged.'),
 ('two-losses-two-checkpoints', 'failure', L, 'test_the_two_losses_keep_two_checkpoints',
  'The lower plain loss keeps step 300, which is also ahead by accuracy, 90 against 85 percent, and the lower weighted loss keeps step 500.'),
 ('limits', 'failure', L, 'test_the_weights_have_their_limits',
  'Under the weights the best single chance is one half where one ticket in ten needs a person, so the chance is no longer a rate; a class that the weights were not counted on has no weight; a chance of exactly 0 for the true label has no logarithm; and one ticket of a class among a thousand gets a weight of 500.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions do not change the tickets, and every call builds a new dictionary of weights.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that shows the full weights it gave for a power of 0, and writes nothing to stderr; as shipped every power gives the weights of the worked example.'),
 ('starter-catches-square-root', 'failure', L, 'test_starter_check_catches_a_version_that_always_takes_the_square_root',
  'A version that always takes the square root is caught by the first check, with a power of 1.'),
 ('starter-catches-straight-line', 'failure', L, 'test_starter_check_catches_a_version_that_goes_part_of_the_way_in_a_straight_line',
  'A version that goes part of the way from 1 to the full weight in a straight line is caught by the third check, with a power of one half.'),
 ('starter-catches-two-classes', 'failure', L, 'test_starter_check_catches_a_version_that_takes_the_classes_to_be_two',
  'A version that takes the number of classes to be two is caught by the last check, with three classes.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, with math.pow and two divisions, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-power', 'correctness', L, 'test_answer_raises_the_weight_of_a_class_to_a_power',
  'The answer gives 1 and 1 for a power of 0, 0.7454 and 2.2361 for one half, and the weights of the worked example for 1; for those powers the best single chance is 0.1, 0.25, and 0.5, and the loss keeps step 300, step 500, and step 500.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, both carry the tickets and the other functions of the worked solution, and the starter does not look at the power.'),
 ('tickets-fixture', 'correctness', L, 'test_tickets_fixture_is_the_lesson_input',
  'tickets.json, which the animation runs on, holds exactly the twenty tickets and the threshold that solution.py defines, with the three powers of the practice variation.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: every ticket with its label and its two chances; the weights; for each checkpoint the loss of each class, both mean losses, and what it flags; the checkpoint that each loss keeps; the best single chance of each loss; and the practice variation for three powers.'),
 ('simulated-tickets', 'evaluation', M, 'test_the_tickets_are_4000_to_fit_on_and_4000_to_test_on',
  'The measurement is 4,000 seeded tickets to fit on, 190 of which need a person, and 4,000 others to test on, with 189; the full weights are 0.5249 and 10.5263, and their square roots 0.7245 and 3.2444.'),
 ('simulated-oracle', 'correctness', M, 'test_every_loss_is_the_one_found_class_by_class',
  'On seeded sets of labels and chances every loss equals the one found class by class for the plain, the full, and the square root weights, the best single chance is the one that a search finds, and full weights always put it at one half.'),
 ('simulated-plain-fit', 'evaluation', M, 'test_fitted_to_the_plain_loss_the_classifier_finds_18_of_189',
  'Fitted to the plain loss, the classifier flags 22 of the 4,000 test tickets and finds 18 of the 189 that need a person, 9.5 percent, at 95.6 percent accuracy; its mean chance, 0.046, is the rate.'),
 ('simulated-full-weights', 'evaluation', M, 'test_fitted_to_the_full_weights_it_finds_152_and_raises_884_false_alarms',
  'Fitted to the full weights, it flags 1,036 and finds 152, 80.4 percent, with 884 false alarms; 14.7 percent of its flags are right, its accuracy is 77.0 percent, and its mean chance is 0.330.'),
 ('simulated-square-roots', 'evaluation', M, 'test_with_the_square_roots_it_finds_77_and_raises_141_false_alarms',
  'With the square roots of the weights it flags 218 and finds 77, 40.7 percent, with 141 false alarms, at 93.7 percent accuracy and a mean chance of 0.142.'),
 ('simulated-threshold', 'evaluation', M, 'test_the_plain_fit_with_a_threshold_at_the_rate_decides_like_the_full_weights',
  'The plain fit with its threshold at the rate, 0.0475, flags 1,037 and finds 152, and decides like the fit with full weights at one half for 3,999 of the 4,000 tickets.'),
 ('simulated-calibration', 'evaluation', M, 'test_with_full_weights_a_chance_of_one_half_is_a_rate_of_four_in_a_hundred',
  'Among the 645 test tickets to which the fit with full weights gives a chance of 0.4 to 0.6, 28 need a person: 4.3 percent.'),
 ('lesson-numbers', 'evaluation', M, 'test_the_twenty_tickets_of_the_lesson_in_numbers',
  'In the lesson a ticket that needs a person weighs nine times one that needs nobody; and in the measurement the full weights flag 23.2 percent of the tickets that need nobody.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'weight-the-loss-by-class-frequency',
 'track': 'fine-tuning',
 'language': 'python',
 'system': {
  'context': 'Orbit fine-tunes a classifier that says whether a support ticket needs a person. One ticket in ten does. The run kept the checkpoint with the lowest evaluation loss, and that checkpoint flags nothing: it gives every ticket a chance near one in ten, which is a low loss on the eighteen tickets that need nobody and a high loss on only two. It was 90 percent accurate and useless.',
  'request': 'A worked Python example of one action: loss_weighted(labels, chances, weights), the mean of the losses in which each example counts by the weight of its class, with class_weights, which gives each class the number of examples divided by the number of classes times its count; beside loss_shipped, the plain mean; with the exact output for twenty tickets and two checkpoints and one practice variation, the weights raised to a power.',
  'inputs': [
   'TICKETS, written inline in solution.py: twenty rows of an id, a label (1 for a ticket that needs a person), and the chance of a 1 that the checkpoint of step 300 and that of step 500 give it; and THRESHOLD, the chance from which a ticket is flagged',
   'The practice variation adds a power between 0 and 1 for the weights',
  ],
  'outputs': [
   'cross_entropy returns the loss of one ticket; class_weights returns a dictionary from each label to its weight; loss_shipped and loss_weighted return a mean loss; best_constant returns the one chance that does best for every ticket; flags returns the tickets flagged, those of them that need a person, and the false alarms',
   'python solution.py prints the weights, a row for each checkpoint with its plain loss, its weighted loss, what it flags and finds, its false alarms, and its accuracy; that the plain loss keeps step 300, which finds 0 of 2, and the weighted loss step 500, which finds 2 of 2; the best single chance of each loss; and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the weights, the best single chance, both losses, and the checkpoint kept for the powers 0, 0.5, and 1, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network; no model is trained in the lesson files',
   'The weights are counted on the labels and not set by hand; the weighted mean divides by the sum of the weights, so that only their ratio matters; the functions never modify their inputs',
   'What shipped is kept in the file, so that the two losses can be compared on the same checkpoints',
   'Ordinary Python only: import math and math.log, rows of four taken apart in a loop, counting with get, one dictionary built from another, zip, two sums and a division, three results from one function, sum on a list, min with a key, the formats .3f and .1%, and assert with a message; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the weights, the row for each checkpoint, the checkpoint that each loss keeps, and OK',
   'Every loss equals the one found another way, class by class, and the best single chance equals the one that a search over 999 values finds, for the lesson and for seeded sets',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for three wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured with a classifier fitted to 4,000 seeded tickets and tested on 4,000 others: fitted to the plain loss it finds 9.5 percent of the tickets that need a person, and fitted to the weights 80.4 percent with 884 false alarms and a mean chance of seven times the rate',
  ],
 },
 'python': {'package': 'class_weights', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/tickets.json', 'description': 'The twenty tickets and the threshold exactly as solution.py defines them, with the three powers of the practice variation; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('tickets.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'Every ticket with its label and its two chances; the weights; for each checkpoint the loss of each class, both mean losses, and what it flags; the checkpoint that each loss keeps; the best single chance of each loss; and the practice variation for three powers, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/ClassWeightsViz.jsx',
  'description': 'A short animation of the worked example, about thirty-one seconds in all. The twenty tickets stand side by side on an axis of chance from 0 to 1, and the two that need a person stand in a band of their own. A small dot for each ticket shows the chance that the checkpoint of step 300 gives it, none above 0.2. Then a larger dot shows the chance of step 500, and a line is drawn at one half: five dots are on or above it, both tickets that need a person and three others. Below, the loss of each checkpoint is a bar of two parts, what the eighteen tickets that need nobody add and what the two add. Added up plainly, the bar of step 300 is the shorter one, and it is marked as kept in red. Then the weights are written, and two more bars are drawn with them: the part of the two tickets is now the larger one, the bar of step 500 is the shorter, and it is marked as kept in green. Lines at the bottom sum up each way and give the result of the practice variation. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/classWeightsModel.js, a JavaScript port of cross_entropy, class_weights, loss_weighted, best_constant, flags, and the practice answer\'s class_weights with its power, that runs on python/fixtures/tickets.json. tests/weight-the-loss-by-class-frequency-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions with every number rounded to six decimals on both sides, that every loss equals the one found another way class by class, and that the best single chance is the one that a search over 999 values finds. The test also asserts that every ticket has two dots at the heights of its two chances, that a band marks exactly the two tickets that need a person, that a dot is on or above the line exactly when its ticket is flagged, that each bar has two parts whose lengths are the weighted losses of the two classes, that the shorter bar of each pair is the one marked as kept, that the steps come in order, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
