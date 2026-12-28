"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/cut-sessions-at-a-pause-not-at-the-full-hour')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_twelve_messages_of_two_users_in_five_conversations',
  'The input is twelve different messages of two users on one day, in five conversations, in order, and with a pause of 30 minutes.'),
 ('python-constructs', 'correctness', L, 'test_a_time_is_read_with_fromisoformat_and_a_difference_is_a_number_of_minutes',
  'datetime.fromisoformat reads a time, one time minus another is a span whose total seconds divided by 60 are the minutes; a slice gives the hour or the clock time; times written the same way sort as text; setdefault, a tuple as a key, the last list, zip over neighbors, and a slice that turns a list around behave as the file uses them.'),
 ('gap', 'correctness', L, 'test_gap_gives_the_minutes_between_two_times',
  'gap gives 7 minutes from 09:50 to 09:57, 10 over midnight, 120 over the end of a month, and a negative number backwards, equal to one counted with the calendar for all 144 pairs of the lesson.'),
 ('ordered', 'correctness', L, 'test_ordered_puts_the_messages_by_user_and_then_by_time',
  'ordered puts a mixed log by user and by time for each user, with the date before the clock time, in a new list.'),
 ('shipped-by-hour', 'failure', L, 'test_what_shipped_makes_a_session_of_one_user_in_one_clock_hour',
  'by_hour gives six sessions for the twelve messages: it parts 09:59 from 10:00, keeps 10:00 and 10:59 together, and takes the same clock hour on another day for another session; equal to sessions made another way.'),
 ('by-pause', 'correctness', L, 'test_by_pause_starts_a_session_where_the_gap_is_over_the_pause',
  'by_pause gives four sessions for the twelve messages; a gap of exactly the pause is not over it; another user is another session; and for ten pauses the number of sessions is two users and one more for every gap over the pause, equal to sessions made another way.'),
 ('names', 'correctness', L, 'test_names_gives_every_message_its_user_and_the_number_of_its_session',
  'names gives every one of the twelve messages its user and the number of its session, both ways.'),
 ('whole', 'correctness', L, 'test_whole_counts_the_conversations_that_come_out_as_exactly_one_session',
  'whole gives 1 of 5 by clock hour and 3 of 5 by pause; the order inside a session does not matter; a part of a conversation is not whole, and neither is a session with two conversations in it.'),
 ('over-midnight', 'correctness', L, 'test_a_chat_over_midnight_is_one_session_by_pause_and_two_by_clock_hour',
  'Three messages from 23:52 to 00:04 are one session by pause and two by clock hour.'),
 ('limits', 'failure', L, 'test_the_rule_has_its_limits',
  'Two conversations twelve minutes apart are one session; a user who comes back after forty-one minutes is cut in two, and a longer pause keeps that chat whole; and with a pause of a day no conversation is whole.'),
 ('inputs-and-order', 'correctness', L, 'test_inputs_are_not_modified_and_the_order_of_the_log_does_not_matter',
  'The functions do not change the log, the lists they return are new, and a log in another order gives the same sessions.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that shows the number of sessions that by_pause gave, and writes nothing to stderr; as shipped the button is not looked at, and 3 of 5 conversations are whole.'),
 ('starter-catches-button-before', 'failure', L, 'test_starter_check_catches_a_version_that_looks_at_the_button_of_the_message_before',
  'A version that looks at the button of the message before is caught by the first check.'),
 ('starter-catches-empty-session', 'failure', L, 'test_starter_check_catches_a_version_that_adds_an_empty_session',
  'A version with a second if that appends another list makes an empty session at a first message with the button, and the second check catches it.'),
 ('starter-catches-no-pause', 'failure', L, 'test_starter_check_catches_a_version_in_which_the_button_takes_the_place_of_the_pause',
  'A version in which the button takes the place of the pause is caught by the last check.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, which looks at the last message of the open session, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-by-pause', 'correctness', L, 'test_answer_starts_a_session_at_new_chat_and_at_a_pause',
  'The answer gives five sessions with 5 of 5 conversations whole and no empty session; with no button pressed it is the rule of the worked example, and with the button before every message every message is a session; equal to sessions made another way for four pauses and five logs.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, both carry the gap, the order, the names, and the count of the worked example, and the starter has the condition of the worked example.'),
 ('messages-fixture', 'correctness', L, 'test_messages_fixture_is_the_lesson_input',
  'messages.json, which the animation runs on, holds exactly the messages and the pause that solution.py defines, and the messages of the practice file with the button.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: for each user the messages with their times, their conversations, and the minutes between them, the sessions each way as first and last places, the counts, and the practice variation as answered and as shipped.'),
 ('simulated-log', 'evaluation', M, 'test_the_log_is_9966_seeded_messages_of_400_users_in_1426_conversations',
  'The measurement is a seeded log of 9,966 different messages from 400 users in 1,426 conversations, from 2026-03-02 to 2026-03-04.'),
 ('simulated-oracle', 'correctness', M, 'test_both_ways_are_the_ones_made_another_way_on_the_log',
  'On the seeded log both ways equal sessions made another way, the gap equals one counted with the calendar, a log in another order gives the same sessions, and every message is in exactly one session.'),
 ('simulated-hour', 'evaluation', M, 'test_by_clock_hour_half_of_the_conversations_come_out_whole',
  'By clock hour 733 of 1,426 conversations are whole; each of the 588 that run over a full hour is cut there, and 105 sessions hold more than one conversation.'),
 ('simulated-pause', 'evaluation', M, 'test_by_pause_two_thirds_come_out_whole_and_both_mistakes_remain',
  'With a pause of 30 minutes 948 of 1,426 conversations are whole; 234 are cut at a long gap, and 140 sessions hold more than one conversation.'),
 ('simulated-sweep', 'evaluation', M, 'test_a_longer_pause_cuts_less_and_glues_more',
  'From a pause of 5 minutes to one of 4 hours the cut conversations fall from 909 to 0 and the glued sessions rise from 23 to 323; the most whole conversations, 1,020, are at 15 minutes.'),
 ('simulated-chosen-pause', 'evaluation', M, 'test_the_pause_chosen_on_a_read_sample_is_close_to_the_best',
  'On the 135 conversations of 40 users, 15 minutes is the best pause tried; for the other 360 users it gives 916 of 1,291 whole, where the best pause tried gives 920 and a pause of 30 minutes 861.'),
 ('simulated-day', 'evaluation', M, 'test_the_calendar_day_glues_where_the_clock_hour_cuts',
  'One session for a user and a calendar day leaves 197 of 1,426 conversations whole: 411 sessions hold more than one conversation, and the 31 conversations that run over midnight are cut.'),
 ('simulated-button', 'evaluation', M, 'test_new_chat_helps_for_the_users_who_press_it',
  'With 168 of 400 users pressing New chat at the start of their 605 conversations, the practice answer makes 1,049 of 1,426 conversations whole, where it is 948 without the button; the glued sessions fall from 140 to 80.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'cut-sessions-at-a-pause-not-at-the-full-hour',
 'track': 'data-pipelines',
 'language': 'python',
 'system': {
  'context': 'Orbit builds fine-tuning conversations from its chat log. A message has a user and a time, and no conversation number. The job that shipped put the messages of one user in one clock hour into one session. So a chat that ran from 09:50 to 10:06 was cut in two at ten o\'clock, and two chats in the same hour were glued together. Half a conversation is a bad training example: the answer is there, and the question is not.',
  'request': 'A worked Python example of one action: by_pause(messages, pause), which puts the messages of each user in the order of their times and starts a new session where the gap to the message before is over the pause, with gap, which gives the minutes between two times, and whole, which counts the conversations that come out as exactly one session; beside by_hour, which is what shipped; with the exact output for twelve messages and one practice variation, in which a New chat button starts a session too.',
  'inputs': [
   'MESSAGES and PAUSE, written inline in solution.py: twelve messages, each with its user, its time, and the conversation that a person who read the log put it in, and a pause of 30 minutes',
   'The practice variation adds a fourth part to each message: "new" when the user pressed New chat just before it',
  ],
  'outputs': [
   'gap returns minutes; ordered, by_hour, and by_pause return new lists; names returns a dictionary from a message to the name of its session; whole returns two numbers',
   'python solution.py prints each message with its session by clock hour and by pause, then the number of sessions and of whole conversations each way, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints each message with its button and its session, the number of sessions and of whole conversations, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network; no model is called',
   'A gap of exactly the pause is not over it; the order of the log does not matter; the conversation that a person wrote down is used to score the sessions and never to cut them; the functions never modify their inputs',
   'What shipped is kept in the file, so that the two ways can be compared on the same messages',
   'Ordinary Python only: datetime.fromisoformat and a difference of two times in minutes, slices of a text, sorted with a tuple as its key, setdefault, a tuple as a dictionary key, a value carried through a loop, the last list of a list, two values returned together, zip over neighbors, assert inside a loop, and assert with a message; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the twelve rows, the two results, and OK',
   'Every gap equals one counted with the calendar, and every list of sessions equals one made another way, for the lesson and for a seeded log of 9,966 messages',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for three wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on the seeded log: by clock hour 733 of 1,426 conversations are whole, and with a pause of 30 minutes 948, with both kinds of mistakes counted for nine pauses',
  ],
 },
 'python': {'package': 'pause_sessions', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/messages.json', 'description': 'The messages and the pause exactly as solution.py defines them, and the messages of the practice file with the button; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('messages.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'For each user the messages with their times, their conversations, and the minutes between them, the sessions each way, the counts, and the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/PauseSessionsViz.jsx',
  'description': 'A short animation of the worked example, about thirty-one seconds in all. Two rows of boxes show the messages of the two users, each box with its time, and under it the conversation that a person put it in, in a color of its own. Then the minutes between two messages appear between the boxes. Red lines over the boxes mark the six sessions by clock hour: the full hour cuts refund and export in two, and login and invoice share one session. Green lines under the boxes mark the four sessions by pause, which end where the gap is over thirty minutes, and those numbers turn green. Lines at the bottom give both results and the result of the practice variation, whose five sessions are amber lines. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/pauseSessionsModel.js, a JavaScript port of gap, ordered, by_hour, by_pause, and whole, and of the by_pause of the practice answer and of the practice file as shipped, that runs on python/fixtures/messages.json. tests/cut-sessions-at-a-pause-not-at-the-full-hour-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, and that every function equals one made another way for the lesson and for three seeded logs with five pauses. The test also asserts that every message has a box with its time and with the color and the word of its conversation, that the numbers between the boxes are the minutes between those messages, that the red lines are the six sessions by clock hour with the full hour over each place where a conversation is cut, that a green line begins exactly where the number before it is over the pause and that those numbers are green, that an amber line begins at a pause or at a message with New chat, that the steps come in order, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
