"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/send-a-request-to-the-less-busy-of-two-replicas')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_a_report_of_four_replicas_and_a_burst_of_eight',
  'The input is a report of four replicas that hold 2, 0, 3, and 1 requests, a burst of eight requests, and the seed 7.'),
 ('python-constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'min with a key gives the first item whose key is the smallest; a generator with the same seed gives the same numbers again, each from 0 up to 1; int of a number times 4 is a place from 0 to 3; dict makes a copy of a dictionary of numbers that can be changed alone.'),
 ('shipped-one-replica', 'failure', L, 'test_as_shipped_every_request_of_a_burst_goes_to_the_same_replica',
  'As shipped the least busy replica of the report gets all eight requests of the burst and ends with 8, where the others hold 2, 3, and 1.'),
 ('two-at-random', 'correctness', L, 'test_two_at_random_gives_two_different_replicas_from_two_numbers',
  'two_at_random picks the first replica with one number and one of the others with a second; over 12,000 draws every ordered pair comes about as often and the two are never the same; a replica that is alone is picked twice with one number.'),
 ('less-busy', 'evaluation', L, 'test_less_busy_is_the_one_with_fewer_requests_in_the_report',
  'less_busy returns the one of two replicas with fewer requests in the report, whichever was drawn first, and the first of the two when both have as many.'),
 ('by-the-rule', 'evaluation', L, 'test_by_the_rule_a_burst_goes_to_the_replicas_that_were_drawn_and_no_other',
  'With the rule the least busy replica gets the five requests that drew it and the busiest holds 5; the same seed gives the same burst; with two replicas the rule sends what shipped sends; and on 200 seeded reports every request goes to the less busy of the two that were drawn for it.'),
 ('loads-and-told', 'correctness', L, 'test_loads_adds_the_sends_to_the_report_and_told_writes_them_in_one_line',
  'loads adds the sends to a copy of the report, and told writes the replicas in the order of their names in one line.'),
 ('inputs', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions leave the report as it was written.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK about the replica that got two requests since the report, and writes nothing to stderr.'),
 ('starter-catches-sent-only', 'failure', L, 'test_starter_check_catches_a_version_that_counts_only_what_was_sent',
  'A version that compares only what was sent leaves the report out, and is caught by the third check.'),
 ('starter-catches-changed', 'failure', L, 'test_starter_check_catches_a_version_that_changes_what_it_is_given',
  'A version that adds the sends into the report, or counts the send itself, changes what it is given, and is caught by the second check.'),
 ('starter-catches-tie', 'failure', L, 'test_starter_check_catches_a_version_in_which_the_second_wins_a_tie',
  'A version in which the second of the two wins a tie is caught by the fourth check.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version that builds a dictionary of what the two replicas hold prints expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py run alone exits 0 and prints expected-practice-output.txt byte for byte.'),
 ('answer-counts-sends', 'evaluation', L, 'test_answer_counts_what_was_sent_on_top_of_the_report',
  'The answer draws the same pairs and sends the fifth and the seventh request another way, so that the busiest replica holds 4; with nothing sent yet its comparison is that of the worked example.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'practice_answer.py and starter.py are the same file outside the marked region, and both have two_at_random, loads, and told of the worked example.'),
 ('burst-fixture', 'correctness', L, 'test_burst_fixture_is_the_lesson_input_and_the_numbers_of_its_seed',
  'python/fixtures/burst.json is the report, the burst, and the seed of the lesson files, with the sixteen numbers that the seeded generator gives; those numbers give the pairs that the generator gives.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'python/fixtures/expected-trace.json is what the lesson files do: where every request goes as shipped, the two replicas drawn for each request and where it goes by the rule, the loads after the burst both ways, and what both versions of the practice variation do.'),
 ('seeded-run', 'correctness', M, 'test_the_seeded_run_is_8_replicas_4_balancers_and_a_report_every_10_ticks',
  'The seeded run is 8 replicas of 4 slots, 4 balancers, 6,000 ticks, and a report every 10 ticks; about 19,000 requests are started for every way of picking, and the same seed gives the same run.'),
 ('seeded-least', 'failure', M, 'test_the_least_busy_of_all_by_an_old_report_waits_longer_than_a_pick_at_random',
  'With the report of ten ticks ago the least busy of all waits 19.85 ticks in the mean, where a replica picked at random waits 7.65 and the replicas in turn 4.30.'),
 ('seeded-two', 'evaluation', M, 'test_the_less_busy_of_two_cuts_the_mean_wait_to_two_ticks',
  'With the same old report the less busy of two waits 2.02 ticks in the mean, 99 requests in 100 wait under 19 ticks, and the longest line is 9.'),
 ('seeded-age', 'evaluation', M, 'test_the_older_the_report_the_longer_the_wait_of_the_least_busy_of_all',
  'With a report every tick the two ways are alike, 0.77 and 0.68; with one every 30 ticks the least busy of all waits 71.67 and the less busy of two 4.90.'),
 ('seeded-own-sends', 'evaluation', M, 'test_a_balancer_that_counts_its_own_sends_wins_alone_and_loses_among_sixteen',
  'A single balancer that adds its own sends to the report and takes the least busy of all waits 0.76 ticks; among 4 balancers it waits 3.59 and among 16 it waits 12.40. The less busy of two with the sends counted waits 1.29, 1.70, and 2.11.'),
 ('seeded-replicas', 'failure', M, 'test_with_more_replicas_the_least_busy_of_all_is_worse_and_the_rule_is_not',
  'With 32 replicas the least busy of all waits 111.22 ticks and the less busy of two 1.86.'),
 ('seeded-other-seed', 'evaluation', M, 'test_another_seed_tells_the_same_story',
  'With another seed the least busy of all waits 19.67 ticks, the less busy of two 2.04, a replica at random 7.75, and the replicas in turn 4.09.'),
 ('seeded-share', 'evaluation', M, 'test_the_least_busy_of_an_old_report_gets_two_requests_in_n_by_the_rule',
  'By the rule the replica with the fewest requests in the report gets 2 requests in every n, a half with 4 replicas and a quarter with 8, and the replica with the most gets none.'),
 ('seeded-burst', 'evaluation', M, 'test_the_burst_of_the_lesson_with_a_thousand_seeds',
  'With the seeds 0 to 999 the busiest replica holds 5 after the burst of the lesson most often, 4 in 271 runs, and 8 as shipped in 7.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'send-a-request-to-the-less-busy-of-two-replicas',
 'track': 'serving',
 'language': 'python',
 'system': {
  'context': 'Orbit runs its model on several replicas, behind balancers that share one report of the loads: how many requests each replica holds. The report is written again every few seconds. Every balancer sent every request to the replica that the report called the least busy, so until the next report all of them sent everything to the same replica, and it drowned while the others stood idle.',
  'request': 'A worked Python example of one action: two_at_random, which picks two replicas for a request, and less_busy, which sends it to the one that the report calls the less busy. With the pick that shipped beside it, the exact output for a report of four replicas and a burst of eight requests, and one practice variation that counts what the balancer has sent since the report.',
  'inputs': [
   'REPORT, BURST, and SEED, written inline in solution.py: the requests that each of four replicas holds by the report, the number of requests that come in before the next report, and the seed of the generator',
   'No network and no clock: a burst is a number of requests, and the report does not change while it comes in',
  ],
  'outputs': [
   'least_of_all returns the replica that shipped would pick; two_at_random returns two replicas; less_busy returns one of two; as_shipped and by_the_rule return where every request of a burst goes; loads returns what each replica holds after it',
   'python solution.py prints the report, where the burst goes as shipped with the loads after it, the two replicas drawn for each request and where it goes with the rule, the loads after that, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the burst request by request, the loads after it, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'Two different replicas are picked at random for each request, and it goes to the one with fewer requests in the report; the first of the two wins a tie; the report is not changed',
   'What shipped is in the file as least_of_all and as_shipped, on the same report and burst',
   'Ordinary Python only: min with a key, a generator with a seed and its random method, two results from one function, an empty list that counts as false, sorted and dict on a dictionary, max of the values, a list times a number, and assert with a message; no classes, regular expressions, or comprehensions',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: as shipped all 8 requests go to one replica, and with the rule that replica gets 5 and the busiest holds 5',
   'Every request goes to the less busy of the two replicas drawn for it for seeded reports, the two are never the same, and a replica that is alone still gets its requests',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for four wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'In a seeded run of 8 replicas behind 4 balancers with a report every 10 ticks the mean wait falls from 19.85 ticks to 2.02; the limits are measured too: the rule waits 4.90 ticks with a report every 30 ticks, a single balancer that counts its own sends waits 0.76, and with two replicas the rule sends what shipped sends',
  ],
 },
 'python': {'package': 'two_choices', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/burst.json', 'description': 'The report, the burst, and the seed exactly as the files define them, with the sixteen numbers that the seeded generator gives for the burst; the animation draws with these numbers and a Python test pins them to the files.', 'sha256': sha('burst.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'Where every request of the burst goes as shipped, the two replicas drawn for each request and where it goes by the rule, the loads and the busiest replica after the burst both ways, and the same for both versions of the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/TwoChoicesViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. Each half of the picture has a column of boxes for each of the four replicas: a gray box is a request of the report, and a box with a number is a request of the burst. On the left, as shipped, the eight requests stack on the replica that the report calls the least busy, until it holds 8. On the right, with the rule, a bar marks the two replicas that were drawn for each request, and its box goes on the less busy of the two. A number over every column then gives what the replica holds. Three lines give the results, and a last line the practice variation.',
  'correctness': 'The animation is driven by visuals/twoChoicesModel.js, a JavaScript port of least_of_all, two_at_random, less_busy, as_shipped, by_the_rule, and loads, and of both versions of less_busy of the practice variation, that really sends the burst of python/fixtures/burst.json both ways with the numbers of the seeded generator. tests/send-a-request-to-the-less-busy-of-two-replicas-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the Python suite derives from the lesson files, checks the port on seeded reports against picks worked out another way, and checks what is drawn at every sampled moment.',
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
