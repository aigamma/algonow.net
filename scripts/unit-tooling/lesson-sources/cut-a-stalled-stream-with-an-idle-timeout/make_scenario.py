"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/cut-a-stalled-stream-with-an-idle-timeout')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_five_streams_with_the_seconds_of_their_chunks',
  'The input is five streams with 4, 11, 4, 3, and 0 chunks in the order of their arrival; three have an end marker; the longest pause of a healthy stream is 9 seconds; the total limit is 120 seconds and the idle limit 10.'),
 ('python-constructs', 'correctness', L, 'test_a_pair_inside_a_pair_is_taken_apart_in_the_line_of_a_loop',
  'A pair inside a pair is taken apart in the line of a loop; the last item of an empty list raises IndexError, so the list is asked first; a pair gives two names in one line; and a text is filled to a set width.'),
 ('shipped-total-only', 'failure', L, 'test_what_shipped_waits_for_the_end_marker_or_for_the_total_limit',
  'total_only gives finished for the three healthy streams and timed out at 120.0 for the two broken ones; a pause of 109 seconds is not noticed; equal to a client played tick by tick.'),
 ('ended', 'correctness', L, 'test_ended_gives_the_limit_that_comes_first',
  'ended gives stalled at the last chunk plus the idle limit, and timed out at the total limit where that comes first; where the two fall on the same second it is a stall.'),
 ('with-idle', 'correctness', L, 'test_with_idle_ends_the_wait_after_ten_seconds_of_silence',
  'with_idle gives finished for the three healthy streams, stalled at 11.4 for the stalled one, and stalled at 10.0 for the one that never started; equal to a client played tick by tick for five idle limits.'),
 ('at-the-limit', 'correctness', L, 'test_a_pause_as_long_as_the_idle_limit_passes_and_the_limit_holds_before_the_first_chunk',
  'A chunk that comes exactly at the limit is still taken and one a tenth of a second later is not; the wait for the first chunk is a pause like any other, so a first chunk after 8 seconds passes a limit of 10 and not one of 5.'),
 ('total-still-holds', 'correctness', L, 'test_the_total_limit_still_ends_a_stream_that_never_pauses_for_long',
  'A stream with a chunk every 9 seconds never trips the idle limit, and the total limit ends its wait at 120; a chunk exactly at second 120 is still taken.'),
 ('shipped-waits-120', 'failure', L, 'test_as_shipped_the_two_broken_streams_wait_120_seconds_and_by_the_rule_about_10',
  'As shipped the five waits come to 340.5 seconds and by the rule to 121.9; the three healthy streams end the same way both times, and the rule never waits longer.'),
 ('output-table', 'correctness', L, 'test_the_table_in_the_output_is_the_one_made_another_way',
  'Every row of the printed table equals the stream with its count of chunks and both outcomes of a client played tick by tick, and the two lines of the result are the ones the page quotes.'),
 ('limits', 'failure', L, 'test_the_rule_has_its_limits',
  'A healthy stream with one pause of 12 seconds is cut, and so is one whose first chunk takes 22 seconds, where as shipped both finished; a stream that sends one chunk every 9.9 seconds is never cut by the idle limit.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions do not change the streams.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that shows the outcome it gave, and writes nothing to stderr; as shipped the healthy stream that thinks for 22 seconds is cut after 5, like the two broken ones.'),
 ('starter-catches-no-chunk', 'failure', L, 'test_starter_check_catches_a_version_that_forgets_the_first_limit_when_no_chunk_comes',
  'A version that uses the limit of the first chunk inside the loop only cuts a stream with no chunk at all after 5 seconds, and the second check catches it.'),
 ('starter-catches-first-for-all', 'failure', L, 'test_starter_check_catches_a_version_that_gives_every_pause_the_limit_of_the_first_chunk',
  'A version that gives every pause the limit of the first chunk lets a pause of 18 seconds pass, and the last check catches it.'),
 ('starter-catches-added-limits', 'failure', L, 'test_starter_check_catches_a_version_that_adds_the_two_limits_for_the_first_chunk',
  'A version that adds the two limits lets the first chunk take 35 seconds, and the second check catches it.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, which picks the limit by the number of the chunk, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-first-limit', 'correctness', L, 'test_answer_gives_the_first_chunk_a_limit_of_its_own',
  'The answer lets the stream that thinks first finish at 23.2, cuts the one that stalls after thinking at 23.5 and the one that never starts at 30.0; the two limits are apart, whichever is the longer; equal to a client played tick by tick for four pairs of limits; with one limit for both it is the rule of the worked example.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, the starter has one idle limit for every pause, and both end a wait as the worked example does.'),
 ('streams-fixture', 'correctness', L, 'test_streams_fixture_is_the_lesson_input',
  'streams.json, which the animation runs on, holds exactly the streams and the two limits that solution.py defines, and the streams and limits of the practice file.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: each stream with the seconds of its chunks and how it ends and when, as shipped and by the rule, the seconds of waiting in all, and the practice variation as answered and as shipped.'),
 ('seeded-world', 'evaluation', M, 'test_the_world_is_5000_seeded_streams_of_which_238_are_broken',
  'The measurement is 5,000 seeded streams: 4,762 healthy, 178 that stall, and 60 that never start; of the healthy ones 377 have a first chunk after more than 10 seconds and 71 a pause of more than 10 seconds between two chunks.'),
 ('seeded-oracle', 'correctness', M, 'test_on_the_seeded_streams_every_outcome_is_that_of_a_client_played_tick_by_tick',
  'For 1,500 seeded streams the outcomes as shipped, by the rule with two idle limits, and by the practice answer equal those of a client played tick by tick.'),
 ('seeded-shipped', 'evaluation', M, 'test_as_shipped_a_broken_stream_is_held_for_98_seconds_after_its_last_chunk',
  'As shipped all 238 broken streams wait to the total limit: 98.2 seconds of silence each on average.'),
 ('seeded-rule', 'evaluation', M, 'test_by_the_rule_no_broken_stream_is_silent_for_more_than_ten_seconds',
  'By the rule every broken stream is cut as stalled at most 10 seconds after its last chunk; 4,318 of 4,762 healthy streams end as they did before, and no stream waits longer.'),
 ('seeded-thinkers-cut', 'failure', M, 'test_one_idle_limit_for_every_pause_cuts_healthy_streams_that_think_first',
  'An idle limit of 10 seconds cuts 444 healthy streams: 377 before their first chunk, and 67 at a long pause later on.'),
 ('seeded-limit-sweep', 'evaluation', M, 'test_a_shorter_idle_limit_cuts_more_healthy_streams_and_a_longer_one_waits_longer',
  'Idle limits of 2, 5, 10, 20, and 30 seconds cut 2,852, 578, 444, 136, and 0 healthy streams, and let a broken stream be silent for as long as the limit.'),
 ('seeded-short-total', 'evaluation', M, 'test_a_shorter_total_limit_alone_cuts_most_healthy_streams',
  'A total limit of 30 seconds alone cuts 3,598 of 4,762 healthy streams, one of 60 seconds cuts 2,296, and one of 120 seconds cuts 25.'),
 ('seeded-first-limit', 'evaluation', M, 'test_a_limit_of_its_own_for_the_first_chunk_keeps_the_streams_that_think_first',
  'As the practice file ships, an idle limit of 5 seconds cuts 578 healthy streams; with 30 seconds for the first chunk it cuts 107, and an idle limit of 10 cuts 71; a stream that never starts then waits 30 seconds.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'cut-a-stalled-stream-with-an-idle-timeout',
 'track': 'serving',
 'language': 'python',
 'system': {
  'context': 'Orbit\'s client reads answers as streams of chunks. It waits up to 120 seconds for an answer, because a long answer takes that long and is worth the wait. One evening the model server stalled: streams began, a few chunks came, and then nothing. Every one of those requests held its connection and its user for the full 120 seconds before it failed.',
  'request': 'A worked Python example of one action: with_idle(times, done, total, idle), which ends the wait for a stream when no chunk has come for the idle limit, counted from the start or from the last chunk, or when the total limit is over, whichever comes first, and says which it was; beside total_only, which is what shipped; with the exact output for five streams and one practice variation for a model that thinks before its first chunk.',
  'inputs': [
   'STREAMS, TOTAL, and IDLE, written inline in solution.py: five streams, each with the seconds at which its chunks arrived and whether its end marker came, a total limit of 120 seconds, and an idle limit of 10 seconds',
   'The practice variation has four streams of a model that thinks first, an idle limit of 5 seconds, and FIRST, 30 seconds for the first chunk',
  ],
  'outputs': [
   'total_only, ended, and with_idle each return a pair: how the wait ends, as finished, stalled, or timed out, and the second at which it ends',
   'python solution.py prints each stream with its count of chunks and how its wait ends and when, as shipped and by the rule, then the seconds of waiting in all both ways, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints each stream with how its wait ends and when, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network; no model is called',
   'A chunk that comes exactly at a limit is still taken; the wait for the first chunk counts from second 0; the end marker comes with the last chunk; where the idle limit and the total limit fall on the same second it is a stall; the functions never modify their inputs',
   'What shipped is kept in the file, so that the two waits can be compared on the same streams',
   'Ordinary Python only: a dictionary of pairs taken apart in the line of a loop, the last item of a list behind a conditional expression, a function that returns a pair, the value before in a name of its own, a return from inside a loop, a small function used twice, text of a set width, and assert with a message; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the five rows, the two totals, and OK',
   'Every outcome equals that of a client played tick by tick, for the lesson with five idle limits and for 1,500 seeded streams',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for three wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on 5,000 seeded streams: every one of the 238 broken streams is waited for to the total limit, 98.2 seconds of silence each on average, and by the rule none is silent for more than 10 seconds, at the price of 444 healthy streams that are cut',
  ],
 },
 'python': {'package': 'idle_timeout', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/streams.json', 'description': 'The streams and the two limits exactly as solution.py defines them, and the streams and limits of the practice file; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('streams.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'Each stream with the seconds of its chunks and how it ends and when, as shipped and by the rule, the seconds of waiting in all, and the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/IdleTimeoutViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. The five streams come in as lines of 120 seconds, with a tick for each chunk. The wait as shipped grows as a bar above each line: grey up to the last chunk, and red through the silence of the two broken streams, to second 120. The idle limit appears as a short green length of 10 seconds. Then the wait by the rule grows as a bar under each line, and for the broken streams it ends after a green piece of 10 seconds. A note under each healthy stream gives its longest pause. Lines at the bottom give both results and the result of the practice variation. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/idleTimeoutModel.js, a JavaScript port of total_only, ended, and with_idle, and of the with_idle of the practice answer and of the practice file as shipped, that runs on python/fixtures/streams.json. tests/cut-a-stalled-stream-with-an-idle-timeout-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, and that for the lesson and 600 seeded streams, with four idle limits and three pairs of limits, every outcome equals that of a client played tick by tick. The test also asserts that every chunk is a tick at its second, that the wait as shipped is grey up to the last chunk and red through the silence to second 120, that the wait by the rule ends after a green piece as long as the idle limit, that a wait is never drawn past its clock and an outcome is written only when its wait is over, that the notes give the longest pause of each healthy stream, that the steps come in order, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
