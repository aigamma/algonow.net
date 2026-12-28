"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/take-turns-between-tenants-in-the-queue')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_eleven_requests_of_three_tenants',
  'The input is eleven requests in the order of arrival: eight of acme in the tick 0, a batch job, one of bolt in the tick 1, one of core in the tick 2, and one more of bolt in the tick 4.'),
 ('python-constructs', 'correctness', L, 'test_pop_takes_an_item_out_of_a_list_and_an_empty_list_counts_as_false',
  'pop with a place takes that item out of the list and hands it back, and three names take a tuple apart; a list times a number gives a place for each request; get with a default gives -1 for a key that is not there; a while loop goes on while a list holds something; setdefault groups values by key; and index gives the place of a value.'),
 ('first-come', 'correctness', L, 'test_first_come_always_names_the_request_that_came_first',
  'first_come names the place 0 whatever is waiting and whoever was served last.'),
 ('take-turns', 'correctness', L, 'test_take_turns_names_the_first_request_of_the_tenant_that_was_served_longest_ago',
  'take_turns names the first waiting request of the tenant that was served longest ago: a tenant that was never served goes first, of two such tenants the one whose request came first, and of the requests of one tenant the one that came first.'),
 ('shipped-order', 'failure', L, 'test_what_shipped_serves_in_the_order_of_arrival',
  'First come, first served, the requests are served in the ticks 0 to 10 in the order of arrival, as a running clock gives it: bolt waits 7 and 6 ticks and core 7, behind all eight requests of the batch job.'),
 ('turns-order', 'correctness', L, 'test_by_turns_a_tenant_with_one_request_is_served_in_the_tick_it_arrives',
  'By turns the order is acme, bolt, core, acme, bolt, and then acme six times, equal to an order made another way with a line for each tenant; bolt and core do not wait, and acme waits 0, 3, 5, 6, 7, 8, 9, and 10 ticks.'),
 ('served-once', 'correctness', L, 'test_every_request_is_served_once_and_never_before_it_arrives',
  'For six lists of requests, both orders equal the ones made another way, every request is served once and never before it arrives, the same ticks are used both ways, so the waiting in all is the same, and the requests of one tenant are served in the order they came.'),
 ('idle-tick', 'correctness', L, 'test_a_tick_with_nothing_waiting_is_idle',
  'A tick with nothing waiting is idle: a request that arrives in the tick 5 is served in the tick 5, and no request at all gives an empty list.'),
 ('waits-of', 'correctness', L, 'test_waits_of_groups_the_waits_by_tenant_and_told_puts_them_into_words',
  'waits_of groups the waits by tenant, in the order the tenants first came, and told gives the mean and the longest of some waits in words.'),
 ('limits', 'failure', L, 'test_the_turns_have_their_limits',
  'The batch job pays: its mean wait goes from 3.5 to 6.0 ticks and its longest from 7 to 10. A customer who sends under two names gets two turns, and the others wait. With six other tenants in the line, the second request of a tenant waits 7 ticks.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'A chooser only looks: neither way to choose changes the waiting list or the ticks of the last service, and serve does not change the requests and builds a new list on every call.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that shows what admit gave, and writes nothing to stderr; as shipped every request is let in, and the order is the one of the worked example.'),
 ('starter-catches-everybody', 'failure', L, 'test_starter_check_catches_a_version_that_counts_the_requests_of_everybody',
  'A version that compares the length of the whole queue with the limit refuses bolt, which has nothing waiting, and the second check catches it.'),
 ('starter-catches-too-early', 'failure', L, 'test_starter_check_catches_a_version_that_refuses_one_request_too_early',
  'A version with a limit that is one too low refuses the fifth request, and the last check catches it.'),
 ('starter-catches-too-many', 'failure', L, 'test_starter_check_catches_a_version_that_lets_one_request_too_many_in',
  'A version that lets a sixth request in is caught by the first check.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, with the count method of a list of the tenants, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-cap', 'correctness', L, 'test_answer_lets_a_tenant_have_no_more_than_the_cap_waiting',
  'The answer refuses a tenant with five requests waiting and lets in a tenant with four, or with none while five of another tenant wait. With a limit of 5, three requests of the batch job are refused and nobody else is touched; a limit that nobody reaches changes nothing; a limit of 0 refuses everything; the limit counts what is waiting, so a request that has been served has left its place; and a refused request is never served.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, both carry the requests and the take_turns of the worked example, and the starter lets every request in.'),
 ('requests-fixture', 'correctness', L, 'test_requests_fixture_is_the_lesson_input',
  'requests.json, which the animation runs on, holds exactly the requests that solution.py defines and the limit of the practice file.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: the requests, the tenants in the order they first came, for each way to choose the tick in which every request is served and the waits of each tenant, and the practice variation with the requests that are refused.'),
 ('simulated-load', 'evaluation', M, 'test_the_load_is_3462_requests_for_5000_ticks',
  'The measurement is a seeded load of 3,462 requests in 5,000 ticks, 0.69 for each tick: a batch tenant that sends 200 requests at once every 1,000 ticks, and twenty tenants with a person waiting, each of which sends a request in one tick of 40.'),
 ('simulated-oracle', 'correctness', M, 'test_both_orders_are_the_ones_made_another_way',
  'On the 3,462 requests both orders equal the ones made another way.'),
 ('simulated-first-come', 'evaluation', M, 'test_first_come_a_person_waits_41_ticks_on_average',
  'First come, first served, a request of a person waits 41.27 ticks on average, the median is 1, the 95th percentile 172, and the longest 200, and 959 of 2,462 wait more than ten ticks.'),
 ('simulated-turns', 'evaluation', M, 'test_by_turns_a_person_waits_half_a_tick_on_average',
  'By turns a request of a person waits 0.55 ticks on average, the 95th percentile is 3, and the longest 16, and one request waits more than ten ticks.'),
 ('simulated-batch-pays', 'evaluation', M, 'test_the_batch_tenant_waits_twice_as_long_by_turns_and_the_waiting_in_all_is_the_same',
  'The batch tenant pays: its mean wait goes from 99.9 ticks to 200.1 and its longest from 201 to 424. The waiting in all is 201,504 ticks both ways, and neither way leaves a tick idle while a request waits.'),
 ('simulated-fixed-rate', 'evaluation', M, 'test_a_fixed_rate_for_the_batch_tenant_leaves_the_model_idle_in_525_ticks',
  'A fixed rate for the batch tenant, one request in three ticks: a request of a person waits 1.13 ticks on average, the batch tenant 299.3 with a longest wait of 601, and in 525 ticks nothing is served while a batch request is held back.'),
 ('simulated-cap', 'evaluation', M, 'test_with_a_cap_of_50_only_requests_of_the_batch_tenant_are_refused',
  'With a limit of 50 waiting requests for a tenant, 750 of the 1,000 batch requests are refused and no request of anybody else, and the longest wait of the batch tenant is 120 ticks; a limit of 200 refuses nothing.'),
 ('lesson-numbers', 'evaluation', M, 'test_the_eleven_requests_of_the_lesson_in_numbers',
  'For the lesson: waits of 28, 13, and 7 ticks for acme, bolt, and core first come, first served, and 48, 0, and 0 by turns, 48 ticks in all both ways; and the three requests that the practice variation refuses.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'take-turns-between-tenants-in-the-queue',
 'track': 'serving',
 'language': 'python',
 'system': {
  'context': 'Orbit serves the model of several customers, its tenants, from one queue, in the order of arrival. One tenant, acme, started a batch job and put eight requests into the queue at once. Two other tenants, bolt and core, each with a person waiting at a screen, came a moment later and stood behind all eight. Their requests take one tick each, and they waited seven.',
  'request': 'A worked Python example of one action: take_turns(waiting, last_served), which names the first waiting request of the tenant that was served longest ago, with serve, which serves one request in each tick and asks a function that is handed in which one; beside first_come, which is what shipped; with the exact output for eleven requests of three tenants and one practice variation, in which a tenant can have only so many requests waiting.',
  'inputs': [
   'REQUESTS, written inline in solution.py: eleven pairs of the tick a request arrives and the tenant that sent it, in the order of arrival; one request is served in each tick',
   'The practice variation adds CAP, the most requests that one tenant may have waiting',
  ],
  'outputs': [
   'first_come and take_turns return a place in the waiting list; serve returns for each request the tick in which it is served; waits_of returns a dictionary from a tenant to the list of its waits',
   'python solution.py prints for each tick the tenant that is served, first come first served and by turns, then the mean and the longest wait of each tenant each way, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints for each request the tick in which it is served, or that it is refused, the number of refused requests, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network; no model is called: a request takes one tick',
   'A chooser only looks and names a place; the requests of one tenant keep the order in which they came; no tick is left idle while a request waits; the same input gives the same order on every run; the functions never modify their inputs',
   'What shipped is kept in the file, so that the two ways can be compared on the same requests',
   'Ordinary Python only: a list of pairs, a function handed over as a value, a list times a number with None for not yet, while with or and a list as a condition, pop with a place and a tuple taken apart into three names, get with a default, a loop that keeps the best place, setdefault to group by key, zip with a pair in the for line, index for the place of a value, and assert with a message; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the tenant that is served in each tick each way, the waits of each tenant, and OK',
   'Every order of service equals one made another way, first come first served by a running clock and the turns with a line for each tenant, for the lesson, for five other lists of requests, and for 3,462 seeded requests',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for three wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on the seeded load: first come, first served, 959 of 2,462 requests of people wait more than ten ticks, and by turns one does, while the waiting in all is the same',
  ],
 },
 'python': {'package': 'fair_turns', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/requests.json', 'description': 'The eleven requests exactly as solution.py defines them, and the limit of the practice file; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('requests.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'The requests, the tenants, for each way to choose the tick in which every request is served and the waits of each tenant, and the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/FairTurnsViz.jsx',
  'description': 'A short animation of the worked example, about thirty-one seconds in all. The eleven requests are drawn twice on one axis of ticks, 0 to 10. A cell is one tick, and the name in it is the tenant whose request is served in that tick, in the color of that tenant. A row above shows the tick in which the requests arrive: eight of acme in the tick 0, and bolt, core, and bolt in the ticks 1, 2, and 4. First the requests are served in the order of arrival, tick by tick: acme fills the ticks 0 to 7, and white lines under the cells show the waits of bolt and core, 7, 7, and 6 ticks. Then the same requests are served by turns: bolt and core are served in the ticks in which they arrive, and a mark under the last three cells shows that the batch job of acme is done three ticks later. A line beside each picture gives the mean and the longest wait of each tenant, and lines at the bottom give both results and the result of the practice variation. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/fairTurnsModel.js, a JavaScript port of first_come, take_turns, serve, and waits_of, and of the admit of the practice answer, that runs on python/fixtures/requests.json. tests/take-turns-between-tenants-in-the-queue-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, and that both orders, with and without a limit on the waiting requests of a tenant, equal ones made another way, by a running clock and with a line for each tenant, for the lesson and for seeded loads. The test also asserts that every tick is a cell with the name and the color of the tenant whose request is served in it, that each wait of the small tenants is a line from the tick the request arrives to the tick it is served, with the wait in words, that no two lines lie over each other, that by turns there are three marks and no line, that the mark of the batch job lies under the three ticks after the tick 7, that no cell is drawn before the clock of its picture has reached its tick, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
