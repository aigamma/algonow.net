"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/refuse-a-request-that-would-wait-too-long')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_twelve_requests_four_times_faster_than_the_replica',
  'The input is twelve arrivals, one every half second from 0.0 to 5.5, a service time of 2.0 seconds and a patience of 5.0: four times as many requests as the replica can answer.'),
 ('python-constructs', 'correctness', L, 'test_max_picks_the_later_moment_and_none_stands_for_no_answer',
  'max gives the later of two moments; count gives the number of None in a list; is not None tells an answer from a refusal, and None is not an answer at the moment zero; continue goes on with the next one; and the widths of the output are those of the f-strings.'),
 ('shipped-every-request', 'failure', L, 'test_what_shipped_answers_every_request_in_its_turn',
  'run_shipped answers the twelve requests at 2.0, 4.0, and so on to 24.0, starts a request at once when the replica is idle, and answers three requests that come at the same moment one after another.'),
 ('rule-refuses', 'correctness', L, 'test_the_rule_refuses_a_request_whose_answer_could_not_come_in_time',
  'run answers requests 1, 2, 3, 7, and 11 at 2.0, 4.0, 6.0, 8.0, and 10.0 and refuses the other seven; an answer at the very moment the caller would leave is accepted, and with a quarter of a second less patience it is refused; with endless patience nothing is refused, and with less patience than one answer takes everything is.'),
 ('stepped-clock', 'correctness', L, 'test_both_ways_are_what_a_stepped_clock_gives',
  'For six sets of arrivals and five pairs of service time and patience, run_shipped and run give the moments that a clock stepped a quarter of a second at a time gives, with the line of waiting requests kept as a list.'),
 ('in-time', 'correctness', L, 'test_in_time_counts_the_answers_that_a_caller_still_waited_for',
  'in_time gives 3 for what shipped and 5 for the rule, counts an answer at the very moment the caller would leave, and does not count a refusal.'),
 ('busy-until', 'correctness', L, 'test_busy_until_is_the_last_answer',
  'busy_until gives 24.0 for what shipped and 10.0 for the rule, 0.0 for no requests or only refusals, and the latest answer whatever the order.'),
 ('never-late', 'correctness', L, 'test_with_the_rule_no_answer_comes_too_late_and_nobody_waits_for_the_refused',
  'For four values of the patience, every request that the rule accepts is answered in time, and the accepted requests are answered at the moments they would have if the refused ones had never come; as shipped the wait grows by a second and a half with every request.'),
 ('cell', 'correctness', L, 'test_cell_writes_what_happened_to_one_request',
  'cell writes an answer in time, an answer that is too late, and a refusal, each in its own words.'),
 ('two-ways', 'failure', L, 'test_the_two_ways_on_the_twelve_requests',
  'As shipped every request after the third is answered too late, 18 seconds of work for answers that nobody waited for; the rule refuses requests 4, 5, 6, 8, 9, 10, and 12, answers 1, 2, 3, 7, and 11, and the replica is free 14 seconds sooner.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified_and_every_call_returns_a_new_list',
  'No function changes the arrivals, and every call of run returns a new list.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that says request 4 should come back in 1.5 seconds and that it got 1.0, and writes nothing to stderr.'),
 ('starter-catches-negative', 'failure', L, 'test_starter_check_catches_a_version_that_can_give_less_than_nothing',
  'A version that can give a wait of less than nothing is caught by the second check, with -3.0 for a request that would be accepted now.'),
 ('starter-catches-until-free', 'failure', L, 'test_starter_check_catches_a_version_that_waits_until_the_replica_is_free',
  'A version that sends the caller away until the replica is free is caught by the first check, with 4.5 seconds: three longer than the caller has to stay away.'),
 ('starter-catches-no-service', 'failure', L, 'test_starter_check_catches_a_version_that_forgets_the_service_time',
  'A version that leaves the service time out is caught by the first check, with 0.0: the caller would come back at once and be refused again.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, which tries later moments a quarter of a second apart until one would be accepted, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-retry-after', 'correctness', L, 'test_answer_gives_the_moment_from_which_a_request_would_be_accepted',
  'The practice file refuses the requests that the worked example refuses, with the moments until which the replica is busy; retry_after gives 1.5, 1.0, 0.5, 1.5, 1.0, 0.5, and 1.5 seconds for them; a caller that comes back then would be accepted and a quarter of a second sooner would not; a request that would be accepted now gets 0.0.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, both carry the arrivals of the worked solution, their refused has the test of the worked rule, and the starter tells every caller one second.'),
 ('arrivals-fixture', 'correctness', L, 'test_arrivals_fixture_is_the_lesson_input',
  'arrivals.json, which the animation runs on, holds exactly the service time, the patience, and the twelve arrivals that solution.py defines.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: for every request when it arrives and when it is answered both ways, the totals both ways, and the practice variation.'),
 ('random-arrivals', 'correctness', M, 'test_random_arrivals_are_answered_as_a_stepped_clock_answers_them',
  'For 3,000 seeded random sets of arrivals, 21,280 requests in all, both ways give the moments of a stepped clock; no request that the rule accepts is answered late; the rule never answers fewer in time than what shipped and answers more in 824 sets; it refuses 5,897 requests and is never busy longer.'),
 ('random-hints', 'correctness', M, 'test_the_practice_answer_names_the_first_moment_of_acceptance',
  'For 2,503 refused requests in 2,000 seeded random sets, the practice answer gives a wait above zero after which the request would be accepted, and a quarter of a second sooner it would not.'),
 ('simulated-loads', 'evaluation', M, 'test_the_loads_are_5_000_requests_at_half_to_twice_what_the_replica_can_answer',
  'The measurement is 5,000 requests that arrive at random from a fixed seed, at 0.5, 0.9, 1.2, and 2.0 times what the replica can answer, over 20,329, 11,294, 8,470, and 5,082 seconds.'),
 ('simulated-shipped', 'evaluation', M, 'test_as_shipped_hardly_an_answer_comes_in_time_once_the_load_is_above_one',
  'As shipped the answers in time are 4,522, 1,827, 8, and 3 of 5,000 at the four loads, and the replica is busy until 10,003 seconds at a load of 1.2, where the arrivals end at 8,470.'),
 ('simulated-rule', 'evaluation', M, 'test_with_the_rule_the_replica_goes_on_answering_in_time_at_every_load',
  'With the rule the answers in time are 4,750, 4,154, 3,613, and 2,475 at the four loads, with 250, 846, 1,387, and 2,525 refusals and no late answer.'),
 ('simulated-places', 'evaluation', M, 'test_a_line_with_one_place_refuses_more_and_one_with_two_answers_too_late',
  'A line with one place answers 4,558, 3,879, 3,368, and 2,373 in time with no late answer; a line with two places answers 4,623, 3,624, 2,687, and 1,111 in time and 256, 740, 1,090, and 1,395 too late.'),
 ('simulated-collapse', 'evaluation', M, 'test_at_a_load_of_1_2_the_replica_that_shipped_works_for_nobody',
  'At a load of 1.2 the replica that shipped answers 8 requests in time and spends 9,984 seconds on answers that nobody waited for, with a longest wait of 1,539 seconds; the rule answers 3,613 in time, 72 percent.'),
 ('lesson-numbers', 'evaluation', M, 'test_the_twelve_requests_of_the_lesson_in_numbers',
  'For the twelve requests of the lesson: 3 in time, 9 late, and busy until 24.0 as shipped; 5 in time, 7 refused, and busy until 10.0 with the rule; a line with zero to three places answers 3, 4, 3, and 3 in time.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'refuse-a-request-that-would-wait-too-long',
 'track': 'serving',
 'language': 'python',
 'system': {
  'context': 'Orbit\'s model replica answers one request at a time, in two seconds, and a caller waits five seconds and then leaves. The server that shipped put every request in line, however long the line was. In a burst the line grew past five seconds, and from then on the replica spent its time on answers that nobody was waiting for: the burst was over in six seconds, and the replica was busy with it for twenty-four.',
  'request': 'A worked Python example of one action: run(arrivals, service, patience), which looks at the line when a request arrives and refuses the request at once when its answer could not come while the caller waits; with in_time and busy_until, which measure a run; beside run_shipped, what shipped; with the exact output for twelve arrivals and one practice variation, the seconds after which a refused caller should come back.',
  'inputs': [
   'ARRIVALS, written inline in solution.py: the moments at which twelve requests arrive, in order',
   'SERVICE = 2.0, the seconds the replica needs for one request, and PATIENCE = 5.0, the seconds a caller waits',
   'The practice variation takes the same arrivals',
  ],
  'outputs': [
   'run_shipped returns the moment each request is answered; run returns the same, with None for a request that was refused; in_time returns a count and busy_until a moment',
   'python solution.py prints a row for each request with its arrival and what happened to it both ways, then that 3 of 12 are answered in time as shipped, 9 after the caller left, busy until 24.0, and 5 of 12 with the rule, 7 refused at the door, busy until 10.0, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints for the seven refused requests the seconds after which to come back (1.5, 1.0, or 0.5), how many would have come back too early or too late when told one second, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'A request is refused when it arrives and takes none of the replica\'s time; an answer at the very moment the caller would leave counts as in time; the lists of answers are as long as the arrivals; the functions never modify their inputs',
   'What shipped is kept in the file, so that the two runs can be compared on the same arrivals',
   'Ordinary Python only: a list of numbers, one number that carries the state of the line, max, None for a refusal, continue, is not None, count on a list, a function that returns text, f-string widths, and assert; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the table of twelve requests, the two lines of totals, and OK',
   'For 3,000 seeded random sets of arrivals both runs equal the same replica run by a clock that is stepped a quarter of a second at a time, no request that the rule accepts is answered late, and the rule never answers fewer in time than what shipped',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for three wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on 5,000 requests that arrive at random at four loads: at 1.2 times what the replica can answer, 8 answers in time as shipped and 3,613 with the rule; at twice, 3 and 2,475',
  ],
 },
 'python': {'package': 'load_shedding', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/arrivals.json', 'description': 'The service time, the patience, and the twelve arrivals exactly as solution.py defines them; the animation runs on this copy and a Python test pins it to the file.', 'sha256': sha('arrivals.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'For every request when it arrives and when it is answered both ways, the totals both ways, and the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/LoadSheddingViz.jsx',
  'description': 'A short animation of the worked example, about thirty-one seconds in all. A clock of seconds runs across the picture from 0 to 24. At the top a numbered tick appears for each of the twelve arrivals, all within the first six seconds. Under them, in a row headed as shipped, the replica\'s answers appear as blocks of two seconds, one after another as a clock runs to 24: the first three green, and the other nine red; the words answered in time and answered after the caller left are written under the two groups. In a second row, headed with the rule, the arrivals are taken one by one: requests 1, 2, and 3 become green blocks, the numbers 4, 5, and 6 are added to a list of requests refused at the door, request 7 becomes a block that ends at 8, the numbers 8, 9, and 10 join the list, request 11 becomes a block that ends at 10, and 12 joins the list. The rest of that row stays empty, with the words free from 10.0 on. Lines at the bottom give the totals both ways, the test of the rule in numbers, and the result of the practice variation. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/loadSheddingModel.js, a JavaScript port of run_shipped, run, in_time, busy_until, and the practice answer\'s refused and retry_after, that runs on python/fixtures/arrivals.json. tests/refuse-a-request-that-would-wait-too-long-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, that the port gives the moments of a clock stepped a quarter of a second at a time for six sets of arrivals and five pairs of service time and patience, that every block is drawn from the start to the end of its answer, green when the caller still waited and red when not, with twelve blocks as shipped and five with the rule, that a tick stands at every arrival, that the rule begins after what shipped is told and refuses in the order of the arrivals, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
