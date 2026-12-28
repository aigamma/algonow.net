"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/save-your-place-only-after-the-work-is-written')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_sixteen_events_in_batches_of_four',
  'The input is sixteen events with the ids e1 to e16 and sixteen different texts, batches of 4, and a first run that is killed after 7 actions; a run that is not killed takes 20 actions, 16 writes and 4 saves of the place.'),
 ('python-constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'A slice past the end of a list gives what is there; a list plus a list is a new list and leaves the first as it was; in and not in ask a dictionary for a key; dict makes a dictionary from pairs; break leaves a loop at once; a function is a value with a name.'),
 ('alive', 'correctness', L, 'test_alive_spends_one_action_and_says_no_when_none_is_left',
  'alive says yes three times for a fuel of 3 and no after that, and never says no for a fuel of -1.'),
 ('shipped-run', 'correctness', L, 'test_one_run_as_shipped_saves_the_place_before_it_writes',
  'One run of as_shipped that is killed after 7 actions returns False with the place at 8 and 5 events written; a run that is not killed returns True with every event written once; a job with nothing left to do is done without an action.'),
 ('rule-run', 'correctness', L, 'test_one_run_with_the_rule_writes_before_it_saves_the_place',
  'One run of by_the_rule that is killed after 7 actions returns False with 6 events written and the place at 4; a run that is not killed writes every event once; a last batch that is short moves the place by its own length.'),
 ('until-done', 'correctness', L, 'test_until_done_starts_the_job_again_until_it_is_done',
  'until_done starts a job again after every kill and leaves the last run alone, does not change its list of kills, and on 120 seeded lists of kills leaves behind for both jobs what a job played another way, from the list of its actions, leaves behind.'),
 ('shipped-loses', 'failure', L, 'test_as_shipped_the_rest_of_a_batch_is_lost_and_nothing_fails',
  'As shipped, killed after 7 actions, the store holds 13 of 16 events, e6, e7, and e8 are lost, and the place says 16; a second kill loses two more.'),
 ('rule-repeats', 'correctness', L, 'test_with_the_rule_a_kill_repeats_work_and_never_skips_it',
  'With the rule, killed after 7 actions, the store holds every event after 18 writes; on 120 seeded lists of kills every event is in the store, and after no kill is an event before the saved place missing.'),
 ('every-moment', 'evaluation', L, 'test_killed_at_every_moment_as_shipped_loses_at_sixteen_of_nineteen',
  'Killed once at each moment, the job that shipped loses 4, 3, 2, or 1 events at 16 of 19 moments and none at the three moments between two batches; with the rule a kill costs up to four writes and never an event.'),
 ('batch-too-long', 'failure', L, 'test_a_batch_that_never_fits_into_a_run_is_never_done',
  'Killed after every 2 actions, the rule writes the first two events 50 times and saves no place until it is left alone; what shipped is done in 5 runs, with 4 of 16 events in the store.'),
 ('lost-and-inputs', 'correctness', L, 'test_lost_names_the_events_that_are_not_in_the_store_and_inputs_are_not_modified',
  'lost names the ids that are not in the store, in the order of the stream, and the functions leave the list of events as it is.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that shows what it got, and writes nothing to stderr; as shipped write appends every event it is handed.'),
 ('starter-catches-by-text', 'failure', L, 'test_starter_check_catches_a_version_that_knows_events_by_their_text',
  'A version that knows an event by its text passes the first check and is caught by the second: two events with the same text and different ids are both kept.'),
 ('starter-catches-whole-event', 'failure', L, 'test_starter_check_catches_a_version_that_compares_the_whole_event',
  'A version that compares the whole event is caught by the third check, where an id comes again with another text, and so is a version that forgets to add a new id to its set.'),
 ('starter-catches-batch-skip', 'failure', L, 'test_starter_check_catches_a_version_that_skips_a_whole_batch_for_one_known_event',
  'A version that leaves out a whole batch because one of its events is known is caught by the last check: a batch that is half new adds its new half.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, which looks through the list for every event and keeps no set, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-appends-once', 'correctness', L, 'test_answer_appends_an_event_once_however_often_it_is_written',
  'The answer keeps each id once, in the order of first arrival, with the first text of an id, on the batches of the lesson and on 120 seeded ones; the job of the rule, killed after 7 actions, appends 18 events to a list as shipped and 16 with the answer.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, and the practice file has the batch size of the worked example.'),
 ('stream-fixture', 'correctness', L, 'test_stream_fixture_is_the_lesson_input',
  'stream.json, on which the animation runs its jobs, holds exactly the sixteen events, the size of a batch, and the moment of the kill that the files define.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: for each job every action of every run, written down while the real job runs, with what it leaves behind; what each job loses when it is killed once at every moment; and the list of the practice variation. Every run does the actions that follow its place, in order.'),
 ('seeded-streams', 'evaluation', M, 'test_the_streams_are_200_seeded_ones_of_400_events_with_seeded_kills',
  'The 200 seeded streams have 400 events each, 80,000 in all, and every run of a job is killed after 1 to 120 actions.'),
 ('seeded-shipped', 'failure', M, 'test_as_shipped_one_event_in_twelve_is_lost_and_every_stream_loses_some',
  'As shipped, with batches of 10, 6,402 of 80,000 events are lost, 8.00 percent, and not one of the 200 streams is whole; no event is written twice.'),
 ('seeded-rule', 'evaluation', M, 'test_with_the_rule_no_event_is_lost_and_one_write_in_eleven_is_a_repeat',
  'With the rule no event is lost in any stream and after no kill is an event before the saved place missing; 7,458 writes are repeats, 9.32 percent of the events, and the job needs 1,701 runs where what shipped needs 1,500.'),
 ('seeded-batch-size', 'evaluation', M, 'test_the_larger_the_batch_the_more_a_kill_costs_either_way',
  'With batches of 1, 5, 10, 25, 50, and 100 events, what shipped loses 1.65 to 46.87 percent of the events, and the rule repeats 1.66 to 262.65 percent of them and loses none.'),
 ('seeded-clean-stops', 'failure', M, 'test_killed_only_between_batches_as_shipped_loses_nothing',
  'A job that is only ever stopped after a whole batch loses nothing as shipped and repeats nothing with the rule, which is how the mistake passes its tests.'),
 ('seeded-list-sink', 'failure', M, 'test_a_list_as_the_sink_gets_second_copies_until_its_append_is_safe_to_repeat',
  'With a list as the sink, 50 streams of 400 events get 1,713 second copies with the rule; with the write of the practice answer every stream is in its list once, in order.'),
 ('seeded-livelock', 'failure', M, 'test_a_batch_that_is_longer_than_a_run_is_never_done',
  'With batches of 200 events and runs of at most 120 actions, the rule saves no place in 300 runs of any of 20 streams and writes 362,931 events that it has written before; batches of 100 are all done.'),
 ('seeded-another-way', 'correctness', M, 'test_both_jobs_are_what_jobs_played_another_way_leave_behind',
  'On 60 streams both jobs leave behind the place, the store, the number of writes, and the number of runs of jobs played another way.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'save-your-place-only-after-the-work-is-written',
 'track': 'data-pipelines',
 'language': 'python',
 'system': {
  'context': 'Orbit\'s pipeline reads ticket events from a stream in batches of 4, writes them to the training store, and saves its place in the stream, so that a job that is started again goes on where the last one stopped. The job that shipped saved its place first and wrote the batch after. Jobs are killed: by a deploy, by a full disk, by a machine that goes away. Killed between the two, the job had saved a place that its work had not reached, and the next run began after events that were never written. Nothing failed, and the store had fewer events than the stream.',
  'request': 'A worked Python example of one action: by_the_rule, a job that writes a batch first and saves its place after it, so that a kill repeats work and never skips it, with every event written under its own key; with alive, as_shipped, until_done, and lost, the exact output for sixteen events and a kill after seven actions, and one practice variation for a sink that can only be appended to.',
  'inputs': [
   'SIZE, KILLED_AFTER, and EVENTS, written inline in solution.py: the events in a batch, the actions of the first run before it is killed, and sixteen events, each with an id and a text',
   'No stream and no store outside the file: the stream is a list, the store a dictionary, and a kill is a count of actions that runs out. The practice variation has sixteen events and a list as its sink',
  ],
  'outputs': [
   'as_shipped and by_the_rule return True when a run is done and False when it is killed, and change the state they are handed; until_done returns what the runs leave behind; lost returns the ids that are not in the store',
   'python solution.py prints for each job how many events are in the store after a kill and a new start, what was lost or written twice, then at how many of 19 moments a single kill loses events, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints how many events were handed to write and how many are in the list, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'An action is the write of one event or the save of the place, and a job can be killed before any action; the kill is a count and not chance, so that every moment can be tried',
   'What shipped is in the file as as_shipped, and both jobs are started again by the same until_done',
   'Ordinary Python only: a dictionary for what a job leaves behind with a dictionary inside it, a slice past the end, a function that returns False from the middle of a loop, not, a write under a key, a function handed over as a value, a list plus a list, break, not in, and assert with a message; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: both jobs after a kill, the count over 19 moments, and OK',
   'Both jobs leave behind what jobs played another way leave behind, on seeded kills; with the rule every event is in the store and no event before a saved place is ever missing',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for four wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'On 200 seeded streams what shipped loses 8.00 percent of the events and the rule none, for 9.32 percent of repeated writes; the limits are measured too: a batch that is longer than a run is never done, and a list as the sink gets second copies until its append is made safe to repeat',
  ],
 },
 'python': {'package': 'stream_place', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/stream.json', 'description': 'The sixteen events, the size of a batch, and the moment of the kill exactly as the files define them; the animation runs its jobs on this copy and a Python test pins it to the files.', 'sha256': sha('stream.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'For each job every action of every run with what the job leaves behind, what each job loses when it is killed once at every moment, and the list of the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/StreamPlaceViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. The stream appears as a row of sixteen boxes in four batches, and under it the empty stores of two jobs. The job that shipped acts first: a short line under its row, the place that is saved, jumps to 4 before any box is filled, then four boxes fill, the line jumps to 8, one more box fills, and a red line marks where the job is killed after 7 actions. Its second run starts at 8 and fills the last two batches; three boxes of the second batch stay empty and are marked in red, while the place says 16. Then the job of the rule acts: four boxes fill and the line moves to 4, two more boxes fill, and the job is killed with the line still at 4. Its second run starts at 4, two boxes are marked as written 2 times, and every box is filled. A row of nineteen squares then shows a kill at every moment: red where the job that shipped loses events, at 16 of them, and green for the rule at all. Last, the list of the practice variation is drawn with its eighteen events, two of them a second copy in amber. Lines at the bottom give both results and the practice variation. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/streamPlaceModel.js, a JavaScript port of alive, as_shipped, by_the_rule, until_done, and lost, and of both versions of write, that really runs both jobs on python/fixtures/stream.json. tests/save-your-place-only-after-the-work-is-written-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions. It also asserts, on 120 seeded lists of kills with seeded batch sizes, that both jobs do exactly the actions of jobs played another way in the test, that the rule loses no event and never has an event missing before its saved place, and that a list holds every write of the rule with the write that shipped and every event once with the write of the practice answer; four other inputs, on which the words fall another way, are traced, captioned, and drawn. The test also asserts that after each action the filled boxes and the line of the place are those of the job, that as shipped the place is ahead of the store at many moments and with the rule at none, that the lost events are marked in red and the repeated ones counted, that the squares of the moments have the colors of the trace, that the steps come in order, and that the captions carry the measured results in the numbers the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
