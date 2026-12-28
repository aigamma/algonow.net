"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/score-mistakes-by-what-they-cost')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_twenty_tickets_two_models_and_six_costs',
  'The input is the true queue of twenty tickets, 6 outages, 6 billing, and 8 questions, the choices of two models, and a cost for every kind of mistake and for no right answer.'),
 ('python-constructs', 'correctness', L, 'test_a_tuple_is_a_key_and_zip_makes_the_pairs',
  'A pair is a key like any other and zip makes the pairs; items gives a key with its count, taken apart in the for line; max and min over a dictionary give the first name with the highest and the lowest score; and a key that is missing raises a KeyError.'),
 ('right', 'correctness', L, 'test_right_counts_the_tickets_in_their_own_queue',
  'right gives 18 for model A, which is wrong for the tickets 5 and 17, and 17 for model B, which is wrong for the tickets 4, 9, and 16.'),
 ('confusion', 'correctness', L, 'test_confusion_counts_every_pair_of_a_true_and_a_chosen_queue',
  'confusion gives the tables of both models, equal to tables made another way from a full grid of the queues; every ticket is in a table once, a row adds up to the tickets of its true queue, and a column to the tickets that were given that queue.'),
 ('total-cost', 'correctness', L, 'test_total_cost_is_the_count_times_the_cost_for_every_kind_of_mistake',
  'total_cost gives 120 minutes for model A and 40 for model B, equal to the cost added up ticket by ticket, and nothing for no mistakes; a mistake without a cost raises a KeyError.'),
 ('shipped-by-accuracy', 'failure', L, 'test_what_shipped_picks_the_model_with_the_most_right_answers',
  'by_accuracy picks model A, whatever the order of the models, and of two that are right equally often the first.'),
 ('by-cost', 'correctness', L, 'test_by_cost_picks_the_model_with_the_cheapest_mistakes',
  'by_cost picks model B; when every mistake costs the same the cost is the number of mistakes and the two ways agree; and a model that is never wrong wins both ways.'),
 ('choice-follows-costs', 'failure', L, 'test_the_choice_depends_on_the_costs',
  'To double every cost changes nothing, and with a cost of 10 minutes for an outage among the questions model A would be the cheaper one: one more right answer, and three times the cost as the costs stand.'),
 ('lists-in-step', 'failure', L, 'test_the_two_lists_have_to_be_in_step',
  'zip stops at the shorter list without a word: the functions do not check that the two lists have one length.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions do not change the queues, the costs, the tickets, or the models, and every call builds a new dictionary.'),
 ('lesson-numbers-in-suite', 'correctness', L, 'test_the_twenty_tickets_in_numbers',
  'For the twenty tickets: 18 right and 120 minutes for model A, 17 right and 40 minutes for model B, and the two picks A and B.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that shows the queue it chose, and writes nothing to stderr; as shipped every mistake costs the same, so the most probable queue is chosen.'),
 ('starter-catches-opposite-mistake', 'failure', L, 'test_starter_check_catches_a_version_that_reads_the_cost_of_the_opposite_mistake',
  'A version that reads the cost of the opposite mistake files the second ticket as a question, and the first check catches it.'),
 ('starter-catches-no-chances', 'failure', L, 'test_starter_check_catches_a_version_that_leaves_the_chances_out',
  'A version that adds up the costs without the chances sends every ticket to the outage queue, and the second check catches it.'),
 ('starter-catches-dearest-only', 'failure', L, 'test_starter_check_catches_a_version_that_counts_the_dearest_mistake_only',
  'A version that counts only the dearest possible mistake gives 18.0 where the sum is 19.0, and the last check catches it.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, with a loop over the items of the chances, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-expected-cost', 'correctness', L, 'test_answer_counts_every_possible_mistake_with_its_cost_and_its_chance',
  'The answer equals a sum made another way for six tickets and three queues; two of the six tickets get another queue than the most probable one, for 25.2 minutes against 34.7; with one cost for every mistake it gives the chance of a mistake and decide chooses the most probable queue; and no queue is cheaper than the one that is chosen.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, both carry the queues and the costs of the worked example, and the starter returns the chance of a mistake.'),
 ('tickets-fixture', 'correctness', L, 'test_tickets_fixture_is_the_lesson_input',
  'tickets.json, which the animation runs on, holds exactly the queues, the costs, the true queues, and the choices of the two models that solution.py defines, and the six tickets of the practice file.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: the queues, the cost of every kind of mistake, and for each model its right answers, its table as rows of true queues, and the cost of its mistakes; the model that each way picks; and the practice variation.'),
 ('simulated-tickets', 'evaluation', M, 'test_the_tickets_are_5000_with_272_outages',
  'The measurement is 5,000 seeded tickets, 272 outages, 1,709 billing, and 3,019 questions, each with chances that add up to one.'),
 ('simulated-oracle', 'correctness', M, 'test_the_table_and_the_cost_are_the_ones_made_another_way',
  'For both ways to decide on the 5,000 tickets the table and the cost equal the ones made another way.'),
 ('simulated-calibration', 'evaluation', M, 'test_the_chances_are_right_on_average',
  'Of 195 tickets with a chance of 0.2 to 0.4 for an outage, 54 are outages, 27.7 percent, for a mean chance of 29.5.'),
 ('simulated-most-probable', 'evaluation', M, 'test_the_most_probable_queue_is_right_for_84_3_percent_and_costs_14155_minutes',
  'To choose the most probable queue is right for 4,214 of 5,000 tickets, files 147 of the 272 outages elsewhere and 61 other tickets as outages, and makes mistakes that cost 14,155 minutes.'),
 ('simulated-lowest-cost', 'evaluation', M, 'test_the_lowest_expected_cost_is_right_for_81_1_percent_and_costs_12530_minutes',
  'To choose the queue with the lowest expected cost is right for 4,056 of 5,000 tickets, files 83 outages elsewhere and 234 other tickets as outages, and makes mistakes that cost 12,530 minutes; 533 tickets get another queue than the most probable one.'),
 ('simulated-two-picks', 'evaluation', M, 'test_by_right_answers_and_by_cost_two_ways_to_decide_are_picked',
  'Compared by right answers the most probable queue wins, and compared by cost the lowest expected cost; the chances said 14,625 and 12,280 minutes beforehand.'),
 ('simulated-one-cost', 'correctness', M, 'test_with_one_cost_for_every_mistake_the_two_ways_decide_alike',
  'With one cost for every mistake, decide chooses the most probable queue for all 5,000 tickets, and the cost is the number of mistakes.'),
 ('lesson-numbers', 'evaluation', M, 'test_the_twenty_tickets_of_the_lesson_in_numbers',
  'For the lesson: 18 right and 120 minutes, 17 right and 40 minutes, and 25.2 minutes for the six tickets of the practice variation.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'score-mistakes-by-what-they-cost',
 'track': 'evaluation',
 'language': 'python',
 'system': {
  'context': 'Orbit routes every ticket to one of three queues: outage, billing, or question. Two models were compared on 20 tickets. Model A was right for 18 and model B for 17, so A shipped. But both mistakes of A are outages that it filed as questions, where they wait an hour, and the mistakes of B are small ones.',
  'request': 'A worked Python example of one action: total_cost(counts, cost), which takes the count of every pair of a true and a chosen queue and gives the cost of the mistakes, with confusion, which makes those counts, and by_cost, which picks the model whose mistakes cost the least; beside by_accuracy, which picks the model with the most right answers; with the exact output for two models on twenty tickets and one practice variation, in which the costs decide which queue is chosen.',
  'inputs': [
   'QUEUES, COST, TRUTH, and MODELS, written inline in solution.py: three queues, the cost in minutes of each of the six kinds of mistake under a pair of a true and a chosen queue, the true queue of twenty tickets, and the queue that each of two models chose',
   'The practice variation adds TICKETS, six tickets with a chance for each queue',
  ],
  'outputs': [
   'right returns a count; confusion returns a dictionary from a pair of queues to a count; total_cost returns a number of minutes; by_accuracy and by_cost return the name of a model',
   'python solution.py prints for each model its right answers, its table of true and chosen queues, and the cost of its mistakes, then the model that each way picks, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints for six tickets the most probable queue and the queue with the lowest expected cost, each with its expected cost, the two sums, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network; no model is called: the choices of the models are given',
   'The table keeps the true queue and the chosen queue apart; a mistake without a cost raises an error and is not free; the right answers are reported beside the cost; the functions never modify their inputs',
   'What shipped is kept in the file, so that the two ways can be compared on the same tickets',
   'Ordinary Python only: a tuple as a dictionary key, zip for the pairs, counting with get, items with a pair taken apart in the for line, a lookup that fails on purpose, max and min over a dictionary with key=lambda, a percent format, a line built in a loop with rstrip, and assert with a message; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the two tables, the right answers, the costs, the two picks, and OK',
   'Every table equals one made another way, from a full grid of the queues, and every cost one added up ticket by ticket, for the lesson and for 5,000 seeded tickets',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for three wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on the seeded tickets: the way to decide that wins by right answers, 84.3 percent against 81.1, makes mistakes that cost 14,155 minutes against 12,530',
  ],
 },
 'python': {'package': 'mistake_cost', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/tickets.json', 'description': 'The queues, the costs, the true queues, and the choices of the two models exactly as solution.py defines them, and the six tickets of the practice file; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('tickets.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'The queues, the cost of every kind of mistake, for each model its right answers, its table, and the cost of its mistakes, the model that each way picks, and the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/MistakeCostViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. Each model has a table: a row is the true queue, and a column is the queue that the model chose. First the table of model A fills in, row by row: 18 tickets on the diagonal in white, and 2 outages in the column of the questions, in red in a red frame. Then the table of model B, with 3 mistakes in two cells. Under the tables stand the right answers, 90 and 85 percent, and model A is marked as picked by right answers. Then the costs come: the list of what each kind of mistake costs, and in each cell with mistakes the minutes that one of them costs. Under each table stands the sum, 2 times 60 is 120 minutes and 10 and 2 times 15 is 40 minutes, and model B is marked as picked by cost. Lines at the bottom give both ways to compare and the result of the practice variation. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/mistakeCostModel.js, a JavaScript port of right, confusion, total_cost, by_accuracy, and by_cost, and of the expected_cost and decide of the practice answer, that runs on python/fixtures/tickets.json. tests/score-mistakes-by-what-they-cost-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, and that both tables and both costs equal ones made another way, by counting the tickets of every pair one by one and by adding up the cost ticket by ticket. The test also asserts that every cell holds the count of its pair, a right answer in white and a mistake in red in a red frame, that exactly the cells with mistakes say what one of them costs, that the right answers and the sums stand under their tables with the two picks marked, that the pick that shipped is made before any cost is shown, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
