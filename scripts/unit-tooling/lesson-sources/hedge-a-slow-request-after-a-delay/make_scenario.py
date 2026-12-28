"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/hedge-a-slow-request-after-a-delay')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_twenty_calls_two_of_them_slow',
  'The input is twenty calls as pairs of seconds; the first attempts of calls 7 and 14 take 2.40 and 5.20 seconds and the other eighteen between 0.27 and 0.44; no second replica is slow; the timeout is 3.0 and the share 90.'),
 ('python-constructs', 'correctness', L, 'test_min_takes_the_smaller_and_a_function_can_be_handed_on',
  'min takes the smaller of two numbers; a second name for a function calls the same function; a pair is taken apart into two names, as is a pair that a function hands back; math.ceil rounds up to a whole number; and the widths of the output are those of the f-strings.'),
 ('percentile', 'correctness', L, 'test_percentile_is_the_nearest_rank',
  'percentile gives 0.35, 0.44, 2.40 and 5.20 for the 50th, 90th, 95th and 100th percentile of the first attempts, the smallest value for a rank of zero, the value found by counting for every whole percent, and does not sort its input in place.'),
 ('shipped-timeout', 'failure', L, 'test_what_shipped_waits_up_to_the_timeout_and_then_starts_again',
  'waited_shipped waits in full for an answer under the timeout or at its very moment, and otherwise returns the timeout plus the second attempt: 3.41 for call 14, and 7.00 when the second attempt is slow too; for every call and five timeouts it gives what the events on the clock give.'),
 ('rule-first-answer', 'correctness', L, 'test_the_rule_takes_whichever_answer_comes_first',
  'waited returns the first attempt when it answers before the delay or at its moment, 0.78 for call 7 and 0.85 for call 14, the first attempt when it still wins after the second was sent, the faster of the two with no delay, the first attempt alone with a delay that never comes, and the first attempt when a second replica is slow too.'),
 ('attempts-counted', 'correctness', L, 'test_replies_counts_two_attempts_for_a_call_that_passed_the_limit',
  'replies returns twenty replies with 22 attempts for the rule and 21 for what shipped, an empty list and zero for no calls, one attempt for an answer at the very moment of the limit, and calls the function it was handed once for each call with the limit.'),
 ('delay-from-percentile', 'correctness', L, 'test_the_delay_is_the_90th_percentile_of_the_first_attempts',
  'The 90th percentile of the first attempts is 0.44 seconds, by which eighteen of twenty have answered; the 95th would be 2.40, a slow call\'s own time; the delay is under the timeout.'),
 ('two-ways', 'failure', L, 'test_the_two_ways_on_the_twenty_calls',
  'As shipped the replies have a median of 0.35, a 95th percentile of 2.40, and a slowest of 3.41 with 21 attempts; with the rule 0.35, 0.78, and 0.85 with 22 attempts; eighteen calls are not touched, no call waits longer, and the twenty replies together come 4.18 seconds sooner.'),
 ('events-on-the-clock', 'correctness', L, 'test_every_reply_is_what_the_events_of_the_call_give',
  'For the twenty calls and four more, with seven delays, waited equals the first answer among the events of the call walked in the order of the clock.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified_and_every_call_returns_a_new_list',
  'No function changes the calls, and every call of replies returns a new list.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that says call 7 costs 1.12 replica seconds and that it got 2.74, and writes nothing to stderr.'),
 ('starter-catches-first-only', 'failure', L, 'test_starter_check_catches_a_version_that_stops_only_the_first_attempt',
  'A version that stops only the first attempt has call 7 right, since its second attempt ran to its end anyway, and is caught by the second check, in which the first attempt wins.'),
 ('starter-catches-second-only', 'failure', L, 'test_starter_check_catches_a_version_that_stops_only_the_second_attempt',
  'A version that stops only the second attempt is caught by the first check.'),
 ('starter-catches-from-the-start', 'failure', L, 'test_starter_check_catches_a_version_that_counts_the_second_attempt_from_the_start',
  'A version that counts the second attempt from the start of the call is caught by the first check, with 1.56 for call 7.'),
 ('starter-catches-later-answer', 'failure', L, 'test_starter_check_catches_a_version_that_takes_the_later_answer',
  'A version that stops both attempts at the later answer is caught by the first check.'),
 ('starter-catches-no-single-attempt', 'failure', L, 'test_starter_check_catches_a_version_that_forgets_the_call_with_one_attempt',
  'A version that counts a second attempt for every call is caught by the third check, in which a call answered before the delay would cost 0.18 seconds.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, which asks which attempt answered first, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-stops-both', 'correctness', L, 'test_answer_stops_both_attempts_at_the_moment_of_the_reply',
  'work returns 1.12 for call 7, 1.26 for call 14, 0.76 when the first attempt wins after the second was sent, the first attempt alone for a call answered before the delay or at its moment, and what the events on the clock give for 23 calls and seven delays, never more than both attempts in full; total_work gives 8.69 for the twenty calls.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, both carry the twenty calls and the waited of the worked solution unchanged, and the starter\'s work lets both attempts run to their end.'),
 ('calls-fixture', 'correctness', L, 'test_calls_fixture_is_the_lesson_input',
  'calls.json, which the animation runs on, holds exactly the timeout, the share, and the twenty calls that solution.py defines.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: every call with its two attempts and its reply both ways, the delay, the median, the 95th percentile, the slowest reply and the attempts both ways, and the replica seconds of the practice variation.'),
 ('random-replies', 'correctness', M, 'test_random_calls_have_the_reply_that_their_events_give',
  'For twenty thousand seeded random calls, in 10,510 of which a second attempt is sent and in 6,142 of which it answers first, waited equals the first answer among the events of the call, is never later than the first attempt alone, and never earlier than the faster of the two.'),
 ('longer-delay', 'correctness', M, 'test_a_longer_delay_never_brings_an_earlier_reply',
  'For twenty thousand seeded random calls with two delays each, the longer delay never gives the earlier reply, and gives a later one in 6,472.'),
 ('never-slower', 'correctness', M, 'test_a_delay_under_the_timeout_is_never_slower_than_what_shipped',
  'For twenty thousand seeded random calls with a delay at or under the timeout, the rule is never slower than what shipped and faster in 8,683; a delay beyond the timeout can be slower.'),
 ('random-percentiles', 'correctness', M, 'test_random_values_have_the_percentile_that_counting_gives',
  'For three thousand seeded random lists of values with many equal ones, percentile equals the value found by counting, and is always one of the values.'),
 ('random-work', 'correctness', M, 'test_the_practice_answer_has_the_work_that_the_events_give',
  'For twenty thousand seeded random calls the practice answer\'s work equals the time from each sending to the reply summed over the attempts, never costs more than letting both attempts run, and costs less in 9,806.'),
 ('simulated-calls', 'evaluation', M, 'test_the_simulated_calls_are_100_000_with_one_slow_attempt_in_fifty',
  'The measurement is 100,000 simulated calls from a fixed seed: 1,936 first attempts and 2,038 second attempts are slow, both in 37 calls; the first attempts have a median of 0.286 seconds, a 95th percentile of 0.614, and a 99th of 4.944.'),
 ('simulated-shipped', 'evaluation', M, 'test_as_shipped_one_reply_in_a_hundred_takes_more_than_three_seconds',
  'As shipped the replies have a 99th percentile of 3.252 seconds; 2,045 take more than a second and 1,566 more than three, with 101,566 attempts.'),
 ('simulated-rule', 'evaluation', M, 'test_a_delay_at_the_95th_percentile_brings_the_99th_under_a_second',
  'With the delay at the 95th percentile, 0.614 seconds, the 99th percentile of the replies is 0.913 seconds and 471 take more than a second, with 104,978 attempts; no call waits longer than as shipped and 2,211 wait less; the median and the 95th percentile do not move.'),
 ('simulated-delays', 'evaluation', M, 'test_the_earlier_the_delay_the_more_attempts_and_the_shorter_the_tail',
  'A delay at the 50th, 90th, 95th, and 98th percentile makes 49,597, 9,995, 4,978, and 2,000 second attempts for a 99th percentile of 0.66, 0.815, 0.913, and 1.35 seconds; two replicas at once make 200,000 attempts for a median of 0.243 and a 99th percentile of 0.5.'),
 ('simulated-delay-too-late', 'evaluation', M, 'test_a_delay_at_the_99th_percentile_is_a_slow_call_s_own_time',
  'With one attempt in fifty slow, the 99th percentile of the first attempts is 4.944 seconds, beyond the timeout; as a delay it leaves the 99th percentile of the replies at 4.944 and makes 1,443 calls slower than what shipped.'),
 ('simulated-heavy-requests', 'evaluation', M, 'test_a_second_attempt_does_not_help_when_the_request_itself_is_heavy',
  'When one request in fifty is heavy on every replica, the 99th percentile is 5.171 seconds with second attempts and without them, though 105,000 attempts are made; what shipped is worse there, 8.157 seconds.'),
 ('simulated-replica-seconds', 'evaluation', M, 'test_stopping_the_losing_attempt_costs_fewer_replica_seconds_than_one_attempt_each',
  'For the simulated calls the replica seconds are 34,318.7 with the losing attempt stopped, 43,087.8 with both run to their end, 41,055.8 with one attempt each, and 37,570.3 as shipped: 4.9 percent more than one attempt each when the loser runs on, 16.4 percent less when it is stopped.'),
 ('lesson-numbers', 'evaluation', M, 'test_the_twenty_calls_of_the_lesson_in_numbers',
  'For the twenty calls of the lesson the delay is 0.44, the attempts 21 and 22, the 95th percentile 2.40 and 0.78, the slowest reply 3.41 and 0.85, four times sooner; the replica seconds are 8.69 with the losing attempt stopped, 14.66 without, 13.91 with one attempt each, and 12.12 as shipped.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'hedge-a-slow-request-after-a-delay',
 'track': 'serving',
 'language': 'python',
 'system': {
  'context': 'Orbit\'s assistant sends every request to one replica of its model. Most answers come in under half a second, and now and then a replica is slow and takes seconds. The client that shipped waited for its answer and asked again only after a timeout of three seconds, so a slow call was felt almost in full, and a call that took 2.4 seconds was not counted as a problem at all.',
  'request': 'A worked Python example of one action: waited(first, second, delay), which asks a second replica when the first one has not answered after a delay and takes the answer that comes first, with percentile, which sets the delay from the first attempts, and replies, which runs a way of waiting over all the calls and counts the attempts; beside waited_shipped, what shipped; with the exact output for twenty calls and one practice variation, the replica seconds when the losing attempt is stopped.',
  'inputs': [
   'CALLS, written inline in solution.py: twenty pairs of the seconds the first replica takes and the seconds a second one would take',
   'TIMEOUT = 3.0 seconds, as shipped, and SHARE = 90: the delay is that percentile of the first attempts',
   'The practice variation takes the same calls and the delay of 0.44 seconds',
  ],
  'outputs': [
   'percentile returns one of the values; waited_shipped and waited return the seconds until the reply; replies returns the list of replies and the count of attempts',
   'python solution.py prints the delay (0.44 seconds, within which 90 in a hundred first attempts answer), a table with the median, the 95th percentile, the slowest reply, and the attempts as shipped (0.35, 2.40, 3.41, 21) and with the rule (0.35, 0.78, 0.85, 22), the two calls whose first attempt was slow, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the two slow calls with their replica seconds (1.12, not 2.74; 1.26, not 5.61), the totals (8.69, 14.66, and 13.91 for one attempt each), and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'An answer at the very moment of the delay or of the timeout counts as answered; the first attempt is not dropped when the second one is sent; the functions never modify their inputs',
   'What shipped is kept in the file, so that the two ways of waiting can be compared on the same calls',
   'Ordinary Python only: a list of pairs, two names in a for, sorted, math.ceil, an index, min, a function handed to a function, += to count, two values returned at once, range(len()), f-string widths, and assert; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the delay, the table both ways, the two slow calls, and OK',
   'For twenty thousand seeded random calls the reply equals the first answer among the events of the call walked in the order of the clock, a longer delay never brings an earlier reply, and a delay under the timeout is never slower than what shipped',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for five wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on 100,000 simulated calls in which one attempt in fifty is slow: a 99th percentile of 3.252 seconds as shipped and 0.913 with the delay at the 95th percentile, for 4,978 second attempts; no gain when the request itself is heavy on every replica',
  ],
 },
 'python': {'package': 'hedged_requests', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/calls.json', 'description': 'The timeout, the share, and the twenty calls exactly as solution.py defines them; the animation runs on this copy and a Python test pins it to the file.', 'sha256': sha('calls.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'Every call with its two attempts and its reply both ways, the delay, the median, the 95th percentile, the slowest reply and the attempts both ways, and the replica seconds of the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/HedgedRequestsViz.jsx',
  'description': 'A short animation of the worked example, about thirty-one seconds in all. Twenty calls are lines on one clock of seconds, and each grows as long as its first attempt takes while the clock runs: eighteen end within 0.44 seconds, call 7 at 2.40, and call 14 at 5.20. A red dotted line marks the timeout of 3.00 seconds that shipped: call 7 ends before it and is waited for in full, and call 14 is dropped there, fades beyond it, and gets a short red second attempt that answers at 3.41; red marks stand at the two replies. A green dotted line then marks the delay of 0.44 seconds, at the end of the longest short line. From it a green second attempt starts for each of the two slow calls, a green mark shows its answer at 0.78 and at 0.85, and the rest of the first attempt fades. Lines at the bottom give the median, the 95th percentile, the slowest reply, and the attempts both ways, then the price of one attempt, and the last step gives the result of the practice variation, the replica seconds with the losing attempt stopped. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/hedgedRequestsModel.js, a JavaScript port of percentile, waited_shipped, waited, replies, and the practice answer\'s work and total_work, that runs on python/fixtures/calls.json. tests/hedge-a-slow-request-after-a-delay-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, that the port gives the first answer among the events of a call for every call and six delays, that the calls run before the timeout is drawn and what shipped is told in full before the rule begins, that every first attempt is drawn from zero to its seconds and solid up to its reply with the rule, that the second attempts and the marks of the replies stand at the seconds the functions give, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
