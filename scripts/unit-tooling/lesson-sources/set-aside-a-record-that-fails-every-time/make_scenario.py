"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/set-aside-a-record-that-fails-every-time')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_ten_tickets_and_three_of_them_have_a_fault',
  'The input is a limit of 3 tries, at most 10 runs, and ten tickets; the write of t4 times out once, the amount of t6 is no number, and the work on t9 kills the process.'),
 ('python-constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'A tuple is taken apart; the right side of an assignment is worked out first, so a float that fails writes nothing; float raises ValueError for n/a; except Exception catches a timeout, a memory error, and a connection error; get with a default counts; dict makes a copy.'),
 ('handle', 'correctness', L, 'test_handle_plays_three_faults',
  'handle gives the amount as a number; the write of t4 times out once and then works, and t6 and t9 fail every time; the copy of the timeouts is used up and the one in the file is not.'),
 ('as-shipped-run', 'failure', L, 'test_as_shipped_a_fault_ends_the_run_and_the_place_stays',
  'As shipped the first run dies at t4 and the second gets past it; from then on every run dies at t6 and the place stays in front of it; a stream without a fault is done in one run.'),
 ('count-before-work', 'correctness', L, 'test_by_the_rule_counts_a_try_before_the_work',
  'A run of the rule that dies at a ticket has left its try in the store though it wrote no row, and so has a run that is killed in the work.'),
 ('set-aside', 'correctness', L, 'test_by_the_rule_sets_a_ticket_aside_after_three_tries_and_moves_on',
  'With three tries in the store a ticket is set aside without a fourth, with the count that was found, and the same run goes on; with two tries it is tried once more.'),
 ('tried-again', 'evaluation', L, 'test_a_fault_that_passes_is_tried_again_and_written',
  'A write that times out once or twice is written on a later try; one that times out three times is set aside, though a fourth try would have worked.'),
 ('supervise', 'correctness', L, 'test_supervise_starts_a_run_again_after_every_crash',
  'supervise starts a run again when it returns before the end, starts a run that always crashes exactly as often as it may, logs where each run began and ended and how, and needs no run for an empty stream.'),
 ('shipped-stuck', 'failure', L, 'test_as_shipped_the_place_never_passes_the_bad_ticket',
  'As shipped 5 of 10 tickets are written after 10 runs and after 50: every run from the third on begins and ends in front of t6.'),
 ('rule-ends', 'evaluation', L, 'test_with_the_rule_the_stream_ends_and_two_tickets_are_set_aside',
  'With the rule the stream ends after 8 runs: 8 of 10 tickets written with the right amounts, t6 and t9 set aside after 3 tries each, t4 written on its second try, and every ticket written or set aside.'),
 ('at', 'correctness', L, 'test_at_names_the_ticket_at_a_place_or_the_end',
  'at gives the name of the ticket at a place, and the end for the place behind the last ticket.'),
 ('inputs', 'correctness', L, 'test_inputs_are_not_modified',
  'The supervisor leaves the tickets, the timeouts, and the list of tickets that kill the process as they are.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that names what it set aside, and writes nothing to stderr; as shipped the 7 tries of the outage set aside the good tickets t1 and t2.'),
 ('starter-catches-every-count', 'failure', L, 'test_starter_check_catches_a_version_that_takes_every_count_back',
  'A version that takes the count back for every error is caught by the first check: the ticket that fails every time is never set aside.'),
 ('starter-catches-skip', 'failure', L, 'test_starter_check_catches_a_version_that_skips_a_ticket_in_an_outage',
  'A version that catches the error of an outage and does not send it on is caught by the second check: the place moves past tickets that were never written.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'Two versions written another way, one that counts a try after the work except in an outage, and one that ends the run with return, make starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-outage', 'evaluation', L, 'test_answer_does_not_count_a_try_that_ends_in_an_outage',
  'With the answer t1 has one try after an outage of 7, the one that wrote it; an outage that outlasts the supervisor leaves the place where it was and sets nothing aside; the count is put back to what it was and the error is sent on.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, the practice file has the supervisor of the worked example, and as shipped it runs the rule of the worked example.'),
 ('tickets-fixture', 'correctness', L, 'test_tickets_fixture_is_the_lesson_input',
  'tickets.json, which the animation runs on, holds exactly the limits, the ten tickets, and the faults that the files define, with the tickets and the outage of the practice variation.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: for each way every run with the place where it began, the place where it ended, and how, and the store at the end; and the same for both versions of the practice variation.'),
 ('seeded-stream', 'evaluation', M, 'test_the_stream_is_5000_seeded_tickets_and_20_fail_every_time',
  'The seeded stream has 5,000 tickets and is the same for the same seed; 15 have an amount that is no number and 5 kill the process; the first of them stands at place 321.'),
 ('seeded-shipped', 'failure', M, 'test_as_shipped_the_stream_stops_at_the_first_ticket_that_fails_every_time',
  'As shipped 321 of 5,000 tickets are written after 2,000 runs, and the same 321 after 20,000.'),
 ('seeded-rule', 'evaluation', M, 'test_with_the_rule_every_ticket_that_fails_every_time_is_set_aside',
  'With at most 3 tries the stream ends after 204 runs: 4,964 tickets written with the right amounts, all 20 that fail every time set aside, and 16 good tickets set aside with them.'),
 ('seeded-outages', 'failure', M, 'test_the_good_tickets_that_the_rule_sets_aside_all_met_an_outage',
  'Without the three outages no good ticket is set aside; the 16 are what 50 tries against a store that was down cost, and three other seeded streams give 16, 15, and 16.'),
 ('seeded-limit', 'evaluation', M, 'test_a_low_limit_sets_good_tickets_aside_and_a_high_one_costs_runs',
  'A limit of 1 sets aside 142 good tickets, and 93 with no outage at all; limits of 2, 3, 5, and 8 set aside 28, 16, 9, and 4, in 184, 204, 244, and 304 runs.'),
 ('seeded-count-too-late', 'failure', M, 'test_a_count_that_is_written_after_the_failure_never_counts_a_killed_run',
  'A version that counts a failure in an except branch sets aside the ticket with a bad amount at place 321 and then stops for good at place 622, in front of the first ticket that kills the process.'),
 ('seeded-practice', 'evaluation', M, 'test_the_practice_answer_sets_no_good_ticket_aside_in_an_outage',
  'With the practice answer the same 50 tries in an outage set aside no good ticket; one outage of 300 tries sets aside 99 good tickets as shipped and none with the answer; a limit of 1 still sets aside 93.'),
 ('seeded-order', 'failure', M, 'test_later_tickets_of_a_customer_are_written_while_an_earlier_one_sits_aside',
  '46 later tickets of the same customers are written while one of the 20 sits aside; what shipped writes none out of turn, because it writes nothing behind the ticket.'),
 ('seeded-no-loss', 'correctness', M, 'test_no_ticket_is_lost_and_none_is_both_written_and_set_aside',
  'On the seeded stream every ticket is written or set aside and none is both, nothing is tried more than 3 times, and no ticket that fails every time is written.'),
 ('seeded-rule-another-way', 'correctness', M, 'test_the_rule_ends_where_a_count_without_a_loop_says',
  'On 400 small seeded streams and four limits on the runs the rule leaves the place, the rows, the side list, the counts, and the number of runs that a count without a loop over runs gives.'),
 ('seeded-shipped-another-way', 'correctness', M, 'test_what_shipped_ends_where_a_count_without_a_loop_says',
  'On the same streams what shipped ends where a count without a loop over runs says.'),
 ('work-counted', 'correctness', M, 'test_no_ticket_is_worked_on_again_after_it_is_written_or_set_aside',
  'On the ten tickets of the lesson the work is called 15 times either way: a run begins at the saved place, and a ticket that is set aside is never tried a fourth time.'),
 ('seeded-answer-is-rule', 'correctness', M, 'test_the_practice_answer_is_the_rule_when_the_store_is_never_down',
  'Without an outage the practice file as shipped and its answer leave the same store and the same runs as the rule.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'set-aside-a-record-that-fails-every-time',
 'track': 'data-pipelines',
 'language': 'python',
 'system': {
  'context': 'Orbit\'s pipeline reads refund tickets from a stream and writes one row for each. The worker saves its place after every ticket, and a supervisor starts a new run at the saved place after a crash. One ticket had an amount that was no number: every run died on it, and every ticket behind it waited. Of the ten tickets here, what shipped writes 5 and never passes the sixth.',
  'request': 'A worked Python example of one action: by_the_rule, a run that counts the tries for a ticket in the store before the work begins and sets a ticket aside with its count after three; with handle, as_shipped, a supervisor that starts a run again after every crash, the exact output for ten tickets, and one practice variation in which the tries of an outage must not be counted.',
  'inputs': [
   'LIMIT, MOST, TICKETS, BLIPS, and KILLS, written inline in solution.py: the tries for a ticket, the runs that the supervisor may start, ten tickets of a name and an amount, the ticket whose write times out once, and the ticket whose work kills the process',
   'No stream, no database, and no process that really dies: the tickets are a list, the store is a dictionary that outlives a run, and the faults are errors that handle raises. The practice variation plays an outage of 7 tries',
  ],
  'outputs': [
   'handle returns the amount of a ticket as a number or raises; as_shipped and by_the_rule do one run and change the store: the place, the rows, the count of tries for each ticket, and the tickets set aside with their counts; supervise returns the store and a log of the runs',
   'python solution.py prints for each way the runs, the tickets written, and the place, then the runs of the rule one by one, then the tickets that were set aside and the try on which t4 was written, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the runs, the tickets written, the ticket that was set aside, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'A try is counted in the store before the work on a ticket begins, under the name of the ticket, and a ticket that is set aside is kept with its count',
   'What shipped is in the file as as_shipped, and both ways run under the same supervisor',
   'Ordinary Python only: a tuple taken apart, get with a default, raise with the name of an error, a dictionary in a dictionary, a function handed to a function, a while with two conditions, try with except Exception as problem, the name of the kind of an error, a copy of a dictionary, and assert with a message; no classes, regular expressions, or comprehensions',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: both ways, the eight runs of the rule, the two tickets set aside, and OK',
   'With the rule a stream ends where a count without a loop over runs says, on 400 small seeded streams; every ticket is written or set aside, none is both, and nothing is tried more than three times',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for two wrong versions; two versions written another way print expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'On a seeded stream of 5,000 tickets what shipped stops after 321, and the rule writes 4,964 and sets aside all 20 tickets that fail every time; the limits are measured too: 16 good tickets are set aside in outages until the practice change, a limit of 1 sets aside 142, and a count that is written after the failure stops at the first ticket that kills the process',
  ],
 },
 'python': {'package': 'set_aside', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/tickets.json', 'description': 'The limits, the ten tickets, and their faults exactly as the files define them, with the tickets and the outage of the practice variation; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('tickets.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'For each way every run with the place where it began, the place where it ended, and how, and the store at the end; and the same for both versions of the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/SetAsideViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. Ten ticket boxes stand in a row, with a bar over the ticket at the saved place. As shipped, a red mark appears under a ticket for every run that dies on it: one under t4, and then nine under t6, while the bar stays over t6 and the four tickets behind it are never written. Then a second row runs the rule: t4 is written on its second try, t6 gets three marks and is then set aside with its count, the run goes on to t7 and t8, t9 gets three marks and is set aside, and t10 is written. A third row shows the practice variation, with seven amber marks for the tries of an outage that are counted against good tickets. Three lines at the bottom give the results.',
  'correctness': 'The animation is driven by visuals/setAsideModel.js, a JavaScript port of handle, as_shipped, by_the_rule, and supervise, and of the answer of the practice variation, that really runs the supervisor on python/fixtures/tickets.json. tests/set-aside-a-record-that-fails-every-time-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the Python suite derives from the lesson files, checks the port on seeded streams against a count without a loop over runs, and checks what is drawn at every sampled moment.',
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
