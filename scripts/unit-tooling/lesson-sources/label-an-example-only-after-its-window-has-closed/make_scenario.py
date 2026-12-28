"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/label-an-example-only-after-its-window-has-closed')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_eight_tickets_and_a_snapshot',
  'The input is eight tickets in the order they were opened, a snapshot on 2026-03-31, a window of 14 days, and one later escalation; every escalation on file lies on or after the opening and before the snapshot; five windows have closed and three are open, and a month later every window has closed.'),
 ('python-constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'One date less another is a timedelta whose days are a whole number, and text cannot be subtracted; None is not 0 though both count as false; get gives the value of a key or its second argument; a tuple is taken apart into names, and a formatted line pads at the left or at the right.'),
 ('days-between', 'correctness', L, 'test_days_between_counts_days_across_months_and_years',
  'days_between is 29 from March 2 to March 31 and -29 the other way, counts a leap day in 2028 and none in 2026, and for 400 seeded pairs of days from 2023 to 2029 equals the days counted one at a time on a calendar written out by hand.'),
 ('shipped-every-no', 'failure', L, 'test_as_shipped_gives_a_no_to_every_ticket_without_an_escalation_on_file',
  'As shipped the eight tickets are four yes and four no: the ticket of 2 days gets the same no as the ticket of 27 days, and a month later the no of t6 has become a yes.'),
 ('label-open-window', 'correctness', L, 'test_label_waits_while_the_window_is_open',
  'label gives 1, 0, 0, 0, 1 for the five closed windows and None for the three open ones; a ticket opened on March 17 has its label on March 31 and one opened on March 18 waits, with an escalation or without; a month later every ticket has its label.'),
 ('label-inside-window', 'correctness', L, 'test_label_counts_an_escalation_only_inside_the_window',
  'An escalation on the day of the opening or on the last day of the window is a yes, and one on the day after is a no; t3, escalated 22 days after it was opened, is a no for a window of 14 or 22 days and a yes for one of 23 or 30 days once that window has closed.'),
 ('label-another-way', 'correctness', L, 'test_label_agrees_with_a_label_made_another_way',
  'For 2,000 seeded tickets, windows, and snapshot days, label equals a label made from the days of the window written out as text on a calendar written by hand; each of the three answers comes up hundreds of times.'),
 ('label-never-changes', 'correctness', L, 'test_a_label_once_given_never_changes',
  'For 600 seeded tickets and 21 snapshots each, the label of the rule is None before day 14 and the same answer at every snapshot from day 14 on; as shipped a no becomes a yes at a later snapshot for more than 200 of them, and never the other way.'),
 ('label-refuses', 'failure', L, 'test_label_refuses_an_escalation_before_the_opening',
  'An escalation dated before the opening raises ValueError with both days in its message, also while the window is open; an escalation on the day of the opening is a yes.'),
 ('tally-changed', 'correctness', L, 'test_tally_and_changed_count_and_leave_their_input_alone',
  'tally counts yes, no, and not yet; changed gives the names whose label was given and is another one afterwards, in the order of the first dictionary, and does not count a label that was given later; neither changes its input, and the tickets stay as they were.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that shows what it got, and writes nothing to stderr; as shipped the day of the opening comes back; its copy of label agrees with the worked example to the day.'),
 ('starter-catches-date', 'failure', L, 'test_starter_check_catches_a_version_that_returns_a_date_and_not_its_text',
  'A version that returns the date and not its text is caught by the first check, which shows the value with its type.'),
 ('starter-catches-day-number', 'failure', L, 'test_starter_check_catches_a_version_that_adds_to_the_number_of_the_day',
  'A version that adds the window to the number of the day is caught by the second check, over the end of a month: it gives 2026-03-34.'),
 ('starter-catches-month-table', 'failure', L, 'test_starter_check_catches_a_version_with_a_table_of_month_lengths',
  'A version with a table of the lengths of the months written by hand is caught by the third check, in a leap year: it gives 2028-03-06.'),
 ('starter-catches-fixed-window', 'failure', L, 'test_starter_check_catches_a_version_with_the_window_written_in',
  'A version with a window of 14 days written into it is caught by the last check, with a window of 30 days.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, with toordinal and fromordinal, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-ready-on', 'correctness', L, 'test_answer_gives_the_first_day_on_which_a_snapshot_labels_the_ticket',
  'The answer gives 2026-04-03, 2026-04-07, and 2026-04-12 for the three waiting tickets, as text; for 300 seeded days and windows it is the same day as on the calendar written out by hand, the ticket has its label on that day, and it waits on the day before.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, and the practice file has the tickets and the label of the worked example.'),
 ('tickets-fixture', 'correctness', L, 'test_tickets_fixture_is_the_lesson_input',
  'tickets.json, which the animation labels, holds exactly the tickets, the day of the snapshot, the window, and what came later that solution.py defines.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: for each ticket its days on file, both labels on the day of the snapshot and a month later, and the day from which it can be labeled; and the totals.'),
 ('seeded-history', 'evaluation', M, 'test_the_history_is_12000_seeded_tickets_with_a_launch_20_days_before_the_snapshot',
  'The seeded history is 12,000 tickets, 100 a day up to the day before the snapshot; 609 of the 2,000 opened since the launch are about the new product; 1,322 are escalated at some time, half of them within 4 days, and 1,180 inside the window of 14 days.'),
 ('seeded-shipped', 'failure', M, 'test_as_shipped_93_labels_change_within_a_month_all_from_no_to_yes',
  'As shipped every ticket has a label, and a month later 93 have changed from no to yes, 85 of them among the 1,300 newest tickets; of those 1,300, 131 are a yes as shipped and 190 once their windows have closed.'),
 ('seeded-rule', 'evaluation', M, 'test_with_the_rule_no_label_changes_and_1300_tickets_wait',
  'With the rule 10,700 tickets have a label and the 1,300 of the last 13 days wait; no label has changed a month later or 90 days later, and every label equals the one made another way.'),
 ('seeded-age', 'failure', M, 'test_as_shipped_the_share_of_yes_depends_on_how_old_a_ticket_is',
  'Among the tickets of the old product, the newest week reads 4.5 percent yes as shipped where 8.6 percent is true, and the tickets of 60 days or more read 9.7 percent where 8.6 percent are a yes inside their window; the rule gives each group the share it has in the end.'),
 ('seeded-new-product', 'evaluation', M, 'test_the_new_product_looks_safer_as_shipped_than_it_is',
  'Of the 609 tickets about the new product 26.4 percent are escalated inside their window; as shipped 20.9 percent are a yes; the rule labels the 223 whose window has closed, and 24.7 percent of them are a yes.'),
 ('seeded-early-yes', 'failure', M, 'test_taking_the_early_yeses_too_makes_the_new_product_look_worse_than_it_is',
  'Adding a yes for each of the 131 waiting tickets with an escalation on file gives labels that are all true, and yet 42.9 percent of the labeled tickets of the new product are a yes, where 26.4 percent is true.'),
 ('seeded-window', 'evaluation', M, 'test_a_shorter_window_labels_sooner_and_misses_more_escalations',
  'A window of 3 days holds 39.7 percent of the escalations and makes 200 tickets wait; 7 days, 68.8 percent and 600; 14 days, 89.3 percent and 1,300; 21 days, 96.4 percent and 2,000; 30 days, 99.6 percent and 2,900; with 21 days or more no ticket of the new product has a label.'),
 ('seeded-late-records', 'failure', M, 'test_records_entered_late_can_still_change_a_label',
  'When the record of an escalation is entered up to 5 days late, 4 of the 10,700 labels of the rule change afterwards; with 2 more days of waiting 2 do, and with 5 more days none, while 500 more tickets wait.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'label-an-example-only-after-its-window-has-closed',
 'track': 'data-pipelines',
 'language': 'python',
 'system': {
  'context': 'Orbit trains a model that says whether a support ticket will be escalated to an engineer. The training set was built from a snapshot: a ticket with an escalation on file was a yes, and every other ticket was a no. But an escalation comes days after a ticket is opened, so a ticket opened two days ago got the same no as a ticket that was opened a month ago and never escalated.',
  'request': 'A worked Python example of one action: label(opened, escalated, today, window), which gives every ticket the same window, answers 1 or 0 only when the window has closed, and None for not yet; with the label that shipped, the exact output for eight tickets on the day of the snapshot and a month later, and one practice variation that returns the first day on which a waiting ticket can be labeled.',
  'inputs': [
   'TICKETS, TODAY, WINDOW, LATER, and MONTH_LATER, written inline in solution.py: eight tickets with the day each was opened and the day it was escalated or None, the day of the snapshot, a window of 14 days, the one escalation that came later, and the day a month later',
   'A day is text in the form 2026-03-31; the snapshot holds every day before its own; the practice variation has the same tickets and label',
  ],
  'outputs': [
   'days_between returns a whole number of days; as_shipped returns 1 or 0; label returns 1, 0, or None; tally returns three counts; changed returns a list of names',
   'python solution.py prints a row for each ticket with its days on file and both labels, the totals of both, what has changed a month later, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the day from which each waiting ticket can be labeled, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'The window of a ticket is its first 14 days, and the day it was opened is the first of them; a label is given only when all of those days are on file; an escalation before the opening is refused',
   'What shipped is kept in the file, so that both labels can be made from the same tickets',
   'Ordinary Python only: a list of tuples taken apart in the line of a loop, date.fromisoformat and one day less another as a number of days, None as a third answer asked with is None, a chain of returns, raise ValueError for a record that cannot be true, get with a default, three names from one return and an underscore, padding in a formatted line, join, and assert with a message; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the eight rows, both totals, the results of a month later, and OK',
   'days_between equals days counted one at a time on a calendar written out by hand, and label equals a label made from the days of the window written out as text, on seeded cases; a label of the rule is the same at every later snapshot',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for four wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'On a seeded history of 12,000 tickets 93 labels as shipped change within a month and no label of the rule does; the limits are measured too: 1,300 tickets wait, one escalation in ten comes after the window, and 4 labels change when records are entered late',
  ],
 },
 'python': {'package': 'label_window', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/tickets.json', 'description': 'The tickets, the day of the snapshot, the window, and what came later exactly as solution.py defines them; the animation labels this copy and a Python test pins it to the files.', 'sha256': sha('tickets.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'For each ticket its days on file, both labels on the day of the snapshot and a month later, and the day from which it can be labeled, with the totals, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/LabelWindowViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. Days run across, and each of the eight tickets has a row: a bar for its window of 14 days from the day it was opened, and a dot where it was escalated. A line marks the snapshot. The labels that shipped are written in red, a yes on each row with a dot and a no on every other row. Then the windows are drawn: filled where they have closed by the snapshot, and an outline where the line cuts them. The labels of the rule are written in green: a yes or a no for a closed window, and not yet for an open one. Then the line moves on a month: one more dot appears on the row of t6, every window fills, two more columns give the labels of that day, and a box marks the label that shipped and has changed. Lines at the bottom give both results and the result of the practice variation, with an amber mark at the day from which each waiting ticket can be labeled. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/labelWindowModel.js, a JavaScript port of days_between, as_shipped, label, tally, and changed, and of the ready_on of the practice answer, that really labels python/fixtures/tickets.json. tests/label-an-example-only-after-its-window-has-closed-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions. It also asserts, for 400 seeded days, windows, and snapshots, that days_between, label, and ready_on agree with a calendar written out by hand in the test; two other sets of tickets, on which the answers fall another way, are traced, captioned, and drawn. The test also asserts that every bar begins on the day of the opening and is 14 days long, that a bar is filled exactly when its window has closed by the day the line stands on, that the dot of the later escalation appears only when the line has passed its day, that the labels in the four columns are the ones of the trace, that one box stands on the label that changed, that the amber marks stand where the open bars end, that the steps come in order, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
