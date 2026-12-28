"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/split-by-time-so-evaluation-is-the-future')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_twenty_tickets_on_the_weekdays_of_four_weeks',
  'The input is twenty tickets written in order of time, one on every weekday from 2026-03-02 to 2026-03-27; the cutoff 2026-03-23 is the Monday of the fourth week, and the topic passkey begins on that day, in tickets t16, t17 and t19.'),
 ('dates-and-text', 'correctness', L, 'test_dates_compare_in_order_of_time_and_text_does_so_only_in_one_spelling',
  'Dates compare in order of time, also across a month; text does so only with two digits for month and day: 2026-3-9 sorts after 2026-03-16 as text and is refused by date.fromisoformat, and 20260309 is read as that day while as text it sorts after a later one.'),
 ('round-for-the-cut', 'correctness', L, 'test_round_makes_the_cut_a_whole_number',
  'round gives a whole number for the cut, where int cuts a fraction off that is not always what it looks like (28 and 29 for 0.29 times 100), and at exactly a half round goes to the even number.'),
 ('shipped-shuffle', 'failure', L, 'test_what_shipped_shuffles_and_cuts',
  'split_shipped returns the shuffle of its seed cut after the share: fifteen named tickets for training and t16, t13, t04, t10 and t08 for evaluation; every ticket is on one side, the same seed gives the same split and another seed another, and five shares give the right sizes.'),
 ('shipped-knows-the-future', 'failure', L, 'test_as_shipped_the_router_is_graded_on_the_past_and_has_seen_the_new_topic',
  'As shipped all five evaluation tickets are older than the newest training ticket, no topic in the evaluation set is new, and the first passkey ticket is graded by a router that learned from the two later ones.'),
 ('split-by-time', 'correctness', L, 'test_the_split_by_time_puts_every_ticket_before_the_cutoff_into_training',
  'split_by_time returns t01 to t15 for training and t16 to t20 for evaluation; for each of the nineteen possible cutoffs it equals a split made another way, without the date type, and no evaluation ticket is from the past; a cutoff on a weekend gives the split of the Monday after.'),
 ('any-order-whole-days', 'correctness', L, 'test_the_order_of_the_list_does_not_matter_and_a_day_is_never_cut_in_two',
  'A shuffled or reversed list gives the same split, and with three tickets on the cutoff day all three go to evaluation, each side in order of day and then id.'),
 ('empty-side-refused', 'failure', L, 'test_a_cutoff_that_leaves_one_side_empty_is_refused',
  'A cutoff on or before the first ticket, after the last one, or with no tickets at all raises ValueError naming the cutoff and both counts; one ticket is enough for a side.'),
 ('not-a-date', 'failure', L, 'test_a_day_that_is_no_date_stops_the_split',
  'A cutoff or a ticket whose day is no date raises ValueError, and a day in another spelling is still compared as a day.'),
 ('from-the-past', 'correctness', L, 'test_from_the_past_counts_evaluation_tickets_older_than_the_newest_training_ticket',
  'from_the_past counts the evaluation tickets that are older than the newest training ticket wherever that one stands, does not count a ticket of the same day, and returns 0 for no evaluation tickets and for no training tickets.'),
 ('never-seen', 'correctness', L, 'test_never_seen_lists_each_new_topic_once_and_in_order',
  'never_seen lists the topics of the evaluation tickets that no training ticket has, each once and in order: passkey for the last week against the first three, and billing and export the other way round.'),
 ('ids', 'correctness', L, 'test_ids_joins_the_ids_with_spaces',
  'ids joins the ids of some tickets with spaces and gives an empty text for none, which is false.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified_and_every_call_returns_new_lists',
  'No function changes the tickets or their order, every call returns new lists, and the tickets themselves are handed on, not copies.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that names the day on which evaluation should start and shows the day it got, and writes nothing to stderr.'),
 ('starter-catches-last-training-ticket', 'failure', L, 'test_starter_check_catches_a_version_that_takes_the_last_training_ticket',
  'A version that returns the day of the last training ticket in place of the ticket after it is caught by the second check.'),
 ('starter-catches-no-sort', 'failure', L, 'test_starter_check_catches_a_version_that_does_not_sort',
  'A version that does not sort the tickets is caught by the third check, which hands them over newest first.'),
 ('starter-catches-date', 'failure', L, 'test_starter_check_catches_a_version_that_returns_a_date',
  'A version that returns a date in place of text is caught by the first check, which shows what it got as Python writes it.'),
 ('starter-catches-fixed-day', 'failure', L, 'test_starter_check_catches_a_version_with_the_day_written_into_it',
  'A version with the expected day written into it is caught by the second check.'),
 ('starter-catches-no-guard', 'failure', L, 'test_starter_check_catches_a_version_that_reads_past_the_last_ticket',
  'A version without a guard reads past the last ticket for a share of 1.0; the fourth check reports that as NOT OK and without a traceback.'),
 ('starter-catches-empty-training', 'failure', L, 'test_starter_check_catches_a_version_that_gives_training_nothing',
  'A version that refuses only a place past the last ticket returns the first day for a share of 0.0, and is caught by the fourth check.'),
 ('starter-catches-from-the-newest', 'failure', L, 'test_starter_check_catches_a_version_that_counts_from_the_newest_ticket',
  'A version that counts the place from the newest ticket is caught by the first check.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_that_sorts_the_text_of_the_days_also_prints_the_expected_output',
  'A version written another way, which sorts the text of the days and writes its guard differently, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-cutoff', 'correctness', L, 'test_answer_returns_the_day_of_the_first_ticket_after_the_training_part',
  'The answer returns the day of the ticket at the rounded place for seven shares, 2026-04-09 for 0.75 with eight tickets left for training and 2026-04-08 for 0.5 with six, the same for a shuffled list, the cutoff of the worked example for its twenty tickets, and ValueError naming the share for six shares that leave a side empty and for no tickets.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, and both carry the worked solution\'s day_of, split_by_time, and ids unchanged.'),
 ('tickets-fixture', 'correctness', L, 'test_tickets_fixture_is_the_lesson_input_with_the_shuffle_of_its_seed',
  'tickets.json, which the animation runs on, holds exactly the share, the seed, the cutoff, and the tickets that solution.py defines, the order that the shuffle of that seed gives, and the tickets of the practice variation.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: the tickets, both splits with the number of evaluation tickets from the past and the topics that training has not seen, the tickets of the new topic on either side of the shuffle, and the result of the practice variation.'),
 ('random-splits', 'correctness', M, 'test_random_tickets_are_split_as_another_way_splits_them',
  'For 1,996 seeded random sets of tickets with two days or more the split by time equals one made without the date type, puts every ticket on one side, has no evaluation ticket from the past and no day on both sides; the shuffle that shipped grades on the past in 1,886 of them and cuts a day in two in 1,545.'),
 ('random-practice', 'correctness', M, 'test_the_practice_answer_starts_evaluation_on_the_day_of_the_ticket_after_the_share',
  'For two thousand seeded random sets of tickets and six shares the practice answer returns the day of the ticket at the rounded place, training never gets more tickets than the share says and gets fewer in 631 of 1,954 splits, and 44 shares that leave a side empty are refused.'),
 ('simulated-history', 'evaluation', M, 'test_the_simulated_history_is_15000_tickets_of_which_one_in_four_belongs_to_a_burst',
  'The simulated history has 15,000 tickets over 150 days, 12,000 of them on hand; 178 phrases, 138 of which belong to a burst of three to ten days; 3,809 tickets are of a burst.'),
 ('simulated-shipped', 'evaluation', M, 'test_as_shipped_the_router_is_right_for_2280_of_2400_evaluation_tickets',
  'Graded on a shuffled fifth of the tickets on hand, the router is right for 2,280 of 2,400; 2,385 of those evaluation tickets are older than the newest training ticket, and none has a phrase that training did not have.'),
 ('simulated-by-time', 'evaluation', M, 'test_by_time_it_is_right_for_1848_of_2400',
  'Graded on the last 24 days, a split by time of the same sizes, the router is right for 1,848 of 2,400; no evaluation ticket is from the past, and 492 have a phrase that training did not have.'),
 ('simulated-after', 'evaluation', M, 'test_in_the_thirty_days_after_it_is_right_for_2315_of_3000',
  'In the thirty days after, the router trained on everything on hand is right for 2,315 of 3,000 tickets, 77.2 percent, where the shuffle had said 95.0 and the split by time 77.0; 693 of those tickets have a phrase never seen before.'),
 ('simulated-first-week', 'evaluation', M, 'test_the_first_week_after_the_cutoff_is_the_easiest',
  'In the evaluation period of the split by time the router is right for 573 of the 700 tickets of the first week and for 1,275 of the 1,700 after it.'),
 ('simulated-seeds', 'evaluation', M, 'test_no_seed_of_the_shuffle_tells_the_truth',
  'Four other seeds of the shuffle grade the router right for 2,303, 2,289, 2,297 and 2,298 of 2,400 tickets: between 95 and 96 percent.'),
 ('simulated-cutoff-from-share', 'evaluation', M, 'test_the_practice_answer_finds_the_cutoff_of_the_measurement_from_a_share',
  'The practice answer finds the cutoff of the measurement, 2026-04-11, from a share of 0.8 of the tickets on hand, and three other days for three other shares.'),
 ('lesson-numbers', 'evaluation', M, 'test_the_twenty_tickets_of_the_lesson_in_numbers',
  'For the twenty tickets of the lesson, five of five evaluation tickets are from the past as shipped and none by time, and three of the five evaluation tickets by time are of the topic that training never saw.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'split-by-time-so-evaluation-is-the-future',
 'track': 'data-pipelines',
 'language': 'python',
 'system': {
  'context': 'Orbit trains a ticket router on the tickets it has and holds some of them back to grade it. The split that shipped was random. Tickets about one new feature or one incident arrive within days of each other and resemble each other, so a random split puts some of them on each side, and the router is graded on tickets from before the ones it learned from. The grade was high, and the month after was not.',
  'request': 'A worked Python example of one action: split_by_time(tickets, cutoff), which returns the tickets from before the cutoff day for training and the tickets of that day and later for evaluation, each in order of time, and refuses a cutoff that leaves one side empty; beside split_shipped, what shipped, and two measures of what an evaluation set knows of the past; with the exact output for twenty tickets and one practice variation, cutoff_for.',
  'inputs': [
   'TICKETS, written inline in solution.py: twenty tickets, each with an id, a day as text, and a topic, one on every weekday of four weeks; a new topic begins in the fourth week',
   'SHARE = 0.75 and SEED = 4 for the shuffle that shipped, and CUTOFF = "2026-03-23", the first day of evaluation with the rule',
   'The practice variation has twelve tickets of five days and a share of 0.75',
  ],
  'outputs': [
   'split_by_time returns two lists, training and evaluation, each sorted by day and then id; from_the_past returns how many evaluation tickets are older than the newest training ticket; never_seen returns the topics of the evaluation tickets that no training ticket has',
   'python solution.py prints both splits with their ids, the count of evaluation tickets older than the newest training ticket (5 of 5 as shipped, 0 of 5 by time), and the topics in evaluation that training has not seen (none as shipped, passkey by time), and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the day on which evaluation starts (2026-04-09), both sides of the split, that training has 8 tickets where the share says 9, the day for a share of 0.5, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'Days are compared as dates, never as text; no day is on both sides of the split; each side comes back in order of day and id whatever the order of the list; a cutoff that leaves a side empty raises ValueError; the functions never modify their inputs',
   'What shipped is kept in the file, so that the two splits can be compared on the same tickets with the same measures',
   'Ordinary Python only: date.fromisoformat and comparisons of dates, a function that returns two lists, a copy with list(), random.Random(seed).shuffle, round, sorted with a key that is a tuple, a set, or for a default, raise ValueError, f-strings, and assert; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: both splits, the two measures of each, and OK',
   'For about two thousand seeded random sets of tickets with several on a day, the split by time equals one made another way, without the date type, with no evaluation ticket from the past and no day on both sides',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for seven wrong versions; a version that sorts the text of the days prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on a simulated history of 15,000 tickets in which one in four belongs to a burst of a few days: a router graded on a shuffled fifth is right for 95.0 percent, graded by a split by time of the same sizes for 77.0 percent, and in the thirty days after for 77.2 percent',
  ],
 },
 'python': {'package': 'time_split', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/tickets.json', 'description': 'The share, the seed, the cutoff, and the twenty tickets exactly as solution.py defines them, the order of ids that the shuffle of that seed gives, and the twelve tickets of the practice variation; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('tickets.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'The tickets, both splits with the number of evaluation tickets from the past and the topics that training has not seen, the tickets of the new topic on either side of the shuffle, and the result of the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/TimeSplitViz.jsx',
  'description': 'A short animation of the worked example, about thirty-one seconds in all. The top row fills with the twenty tickets as tiles in order of time, a week to a group with its first day above it, and a purple band appears under the three tickets of the new topic, passkey, in the last week. A second row then shows the split that shipped: the same twenty tiles, with an amber band on the five evaluation tickets t04, t08, t10, t13 and t16, which are spread over all four weeks. A red outline marks each of the five as older than the newest training ticket, and a line says that t16 is graded while t17 and t19 were learned from. A third row shows the split by time: a green line is drawn before 2026-03-23, the fifteen tickets before it are for training, and a green band marks the five from it on, t16 to t20, with a note that passkey is not in training. Lines at the bottom say that 5 of 5 evaluation tickets are from the past as shipped and 0 of 5 by time, and that both splits hold back 5 of 20 tickets, and the last step gives the result of the practice variation, in which the day is found from a share. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/timeSplitModel.js, a JavaScript port of split_shipped, split_by_time, from_the_past, never_seen, and the practice answer\'s cutoff_for that runs on python/fixtures/tickets.json, which carries the order that the shuffle of the lesson\'s seed gives. tests/split-by-time-so-evaluation-is-the-future-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, that the port splits as a comparison of the text of the days does for every cutoff, refuses the cutoffs and shares that leave a side empty, and rounds as Python does, that the tickets come before the splits and a split before its marks, that the bands of the two lower rows are the sides the functions give and red marks exactly the five evaluation tickets from the past, that the line of the cutoff stands between t15 and t16, and that the captions carry the measured results in the ids the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
