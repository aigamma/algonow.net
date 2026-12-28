"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/break-even-volume-for-a-distilled-student')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_two_prices_one_request_a_project_and_three_features',
  'The input is two prices for a million tokens, a request of 700 tokens in and 12 out, 60,000 examples, three costs of the project, and three features with their volume and the share that is escalated.'),
 ('python-constructs', 'correctness', L, 'test_prices_are_read_from_a_dictionary_and_money_is_written_with_a_format',
  'A price is read from a dictionary by its key, and tokens times a price for a million tokens over a million are dollars; a comma in a format puts commas between the thousands, a share is written as a percentage, math.ceil rounds up, a loop over a dictionary gives its keys, and None is asked for with is.'),
 ('request-cost', 'correctness', L, 'test_request_cost_turns_a_price_for_a_million_tokens_into_dollars_for_one_request',
  'request_cost gives 0.00228 dollars with the teacher and 0.0000748 with the student, equal to the exact fraction, with tokens in and tokens out each at their own price; the student costs a thirtieth.'),
 ('blended-cost', 'correctness', L, 'test_blended_cost_adds_the_teacher_for_the_share_that_is_escalated',
  'blended_cost is the price of the student when nothing is escalated and both prices when everything is, 416.80 dollars for a million requests at 15 percent, and more than the teacher alone when everything is escalated.'),
 ('one-time-cost', 'correctness', L, 'test_the_project_costs_what_its_parts_cost',
  'one_time_cost is 4,886.80 dollars: 136.80 for the labels of the teacher and 4,750.00 for the rest.'),
 ('shipped-two-prices', 'failure', L, 'test_what_shipped_compares_two_prices',
  'pays_shipped is True, also for the feature that is never repaid.'),
 ('break-even', 'correctness', L, 'test_break_even_is_the_cost_of_the_project_over_the_saving_of_a_request',
  'break_even is 2,216,035 requests when nothing is escalated and 2,622,799 at 15 percent, times the saving it is the cost of the project, it is None from a share of 96.8 percent, and it rises with the share.'),
 ('months', 'correctness', L, 'test_months_divide_the_break_even_by_the_volume_of_a_month',
  'months gives 65.6 for ticket routing, 1.2 for the spam filter, and None for legal review; twice the volume halves it; and rounded up it is the first whole month in which the bills, added up month after month, have crossed: 66 and 2.'),
 ('dollars', 'correctness', L, 'test_dollars_writes_an_amount_for_the_table',
  'dollars writes two decimals with commas between the thousands, and the minus sign of an amount below zero in front of the dollar sign.'),
 ('limits', 'failure', L, 'test_the_break_even_has_its_limits',
  'When the price of the teacher falls by half after the project, the 65.6 months of ticket routing become 136.6; the sum takes the volume to be the same for five and a half years; and the quality of the student is in it only as the share that it hands on.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions do not change the prices, the project, or the features.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that shows the 65.6 months it gave with a server, and writes nothing to stderr; as shipped the hosting is not looked at.'),
 ('starter-catches-constant', 'failure', L, 'test_starter_check_catches_a_version_that_takes_the_constant_and_not_what_it_is_handed',
  'A version that takes the constant and not the amount it is handed is caught by the first check, without hosting.'),
 ('starter-catches-below-zero', 'failure', L, 'test_starter_check_catches_a_version_that_gives_months_below_zero',
  'A version without a guard, which gives months below zero for a server that costs more than a month saves, is caught by the third check.'),
 ('starter-catches-lost-none', 'failure', L, 'test_starter_check_catches_a_version_that_asks_about_nothing_left_only_when_there_is_a_server',
  'A version that asks whether anything is left only when there is a server, and so loses the None of the worked example, is caught by the last check.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, which takes the hosting off the saving of each request as a share of the volume, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-hosting', 'correctness', L, 'test_answer_takes_the_server_off_the_saving_of_every_month',
  'The answer gives 336.4 months for ticket routing with a server of 60 dollars, None from 75 dollars and for a server that costs exactly what a month saves, 1.2 months for the spam filter, the worked example without a server, and rounded up the first whole month in which the bills have crossed.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, both carry the prices, the project, and the other functions of the worked solution, and the starter does not look at the hosting.'),
 ('costs-fixture', 'correctness', L, 'test_costs_fixture_is_the_lesson_input',
  'costs.json, which the animation runs on, holds exactly the prices, the request, the project, and the features that solution.py defines, with the hosting of the practice variation.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: what a million requests cost each way; the parts of the project; for each feature what a month costs each way, and the requests and the months to break even, with a server and without; and what shipped.'),
 ('grid', 'evaluation', M, 'test_the_grid_is_ten_volumes_and_21_shares',
  'The measurement is a grid of ten volumes, from 10,000 to 10,000,000 requests a month, and 21 shares of escalated requests, from none to all.'),
 ('grid-oracle', 'correctness', M, 'test_every_break_even_is_the_first_month_in_which_the_bills_cross',
  'For all 210 cells of the grid, with a server of 60 dollars and without one, the months rounded up are the first whole month in which the bills of each way, added up month after month in exact fractions, have crossed; and where there is no break-even they do not cross in a hundred years.'),
 ('grid-shipped', 'evaluation', M, 'test_half_of_the_grid_is_repaid_later_than_two_years_or_never',
  'Of the 210 cells the project is repaid within a year in 87, 41.4 percent, in the second year in 18, later in 95, and never in 10: 50.0 percent are later than two years or never, and what shipped says yes for all of them.'),
 ('no-saving-share', 'evaluation', M, 'test_a_request_saves_nothing_from_a_share_of_96_point_7_percent',
  'A request saves nothing from an escalated share of 96.7 percent; at exactly that share the saving is exactly nothing, and the functions give None and divide by nothing.'),
 ('volume-for-a-year', 'evaluation', M, 'test_ticket_routing_needs_218567_requests_a_month_to_be_repaid_in_a_year',
  'At 15 percent escalated, 218,567 requests a month repay the project in 12.0 months and 109,284 in 24.0.'),
 ('grid-hosting', 'evaluation', M, 'test_a_server_of_sixty_dollars_a_month_makes_71_cells_never',
  'With a server of 60 dollars a month, 71 cells of the grid are never repaid and 84 within a year; the spam filter goes from 1.17 to 1.19 months.'),
 ('lesson-numbers', 'evaluation', M, 'test_the_three_features_of_the_lesson_in_numbers',
  'For the lesson: ticket routing costs 91.20 dollars a month with the teacher and 16.67 with the student, saves 74.53, and is repaid after 5.5 years; the spam filter costs 4,560.00 against 377.60; and legal review costs 91.46 with the student.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'break-even-volume-for-a-distilled-student',
 'track': 'distillation',
 'language': 'python',
 'system': {
  'context': 'Orbit pays a large model for every ticket that it classifies. A proposal to distill a small student compared two prices: the student costs a thirtieth of the teacher for each request, so it pays for itself. The proposal left out what the project costs once, and the requests that the student still hands to the teacher. For a feature with forty thousand requests a month, the saving repays the project in more than five years.',
  'request': 'A worked Python example of one action: break_even(escalated), the number of requests after which a distillation project is repaid, or None when a request saves nothing; with months, which divides it by the volume of a month; from request_cost, blended_cost, and one_time_cost; beside pays_shipped, two prices compared; with the exact output for three features and one practice variation, a server with a fixed monthly cost.',
  'inputs': [
   'TEACHER and STUDENT, written inline in solution.py: the dollars for a million tokens in and out; TOKENS_IN and TOKENS_OUT, the tokens of one request; EXAMPLES, the tickets that the teacher labels; PROJECT, the other costs of the project; and FEATURES, three triples of a name, the requests a month, and the share that is escalated',
   'The practice variation adds HOSTING, the dollars a month for the server of the student',
  ],
  'outputs': [
   'request_cost, blended_cost, and one_time_cost return dollars; pays_shipped returns True or False; break_even returns a number of requests or None; months returns a number of months or None',
   'python solution.py prints what a million requests cost each way, what the project costs, what shipped said, and a row for each feature with the saving of a month, the requests to break even, and the months: 65.6, 1.2, and none; and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the saving of a month before and after the server and the months for each feature: 336.4, 1.2, and none; and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network; the prices are made up for the lesson',
   'Prices for a million tokens are turned into dollars for a request in one function; a break-even that does not exist is None and never a division by zero or a number below zero; the functions never modify their inputs',
   'What shipped is kept in the file, so that the two answers can be compared on the same features',
   'Ordinary Python only: import math, a dictionary with two prices, arithmetic with units, a function that uses another, a sum over a dictionary, a guard before a division, None with is None and is not None, a value that is replaced, math.ceil, formats with commas and percent, and assert with a message; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the prices, the project, the row for each feature, and OK',
   'Every break-even, rounded up, equals the first whole month found another way, by adding up the bills of each way month after month in exact fractions, for the lesson and for a grid of 210 volumes and shares',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for three wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on the grid: it says yes for all 210 cells, of which 87 are repaid within a year, 95 after more than two years, and 10 never',
  ],
 },
 'python': {'package': 'break_even', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/costs.json', 'description': 'The prices, the request, the project, and the features exactly as solution.py defines them, with the hosting of the practice variation; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('costs.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'What a million requests cost each way; the parts of the project; for each feature what a month costs each way, and the requests and the months to break even, with a server and without; and what shipped, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/BreakEvenViz.jsx',
  'description': 'A short animation of the worked example, about thirty-one seconds in all. Two charts show dollars against months, one for ticket routing over 72 months and one for the spam filter over 3. First the two prices for a million requests are written. Then a dot marks, in each chart, where the bill with the student starts: at the cost of the project. For ticket routing two lines are drawn month after month, the bill with the teacher from nothing and the bill with the student from the project, and a green dot marks where they meet, after 65.6 months. The same is drawn for the spam filter, where they meet after 1.2 months. A red line of text gives legal review, which costs more with the student and is never repaid. Lines at the bottom sum up each way and give the result of the practice variation. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/breakEvenModel.js, a JavaScript port of request_cost, blended_cost, one_time_cost, break_even, months, and the practice answer\'s months with its hosting, that runs on python/fixtures/costs.json. tests/break-even-volume-for-a-distilled-student-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions with every amount rounded to four decimals on both sides, and that for 48 combinations the months rounded up are the first whole month found by adding up the bills. The test also asserts that in each chart the bill with the teacher runs from nothing and the bill with the student from the cost of the project to their amounts at the last month, that the green dot stands at the month of the break-even and on both lines, that half of the months are drawn half way through, that the steps come in order, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
