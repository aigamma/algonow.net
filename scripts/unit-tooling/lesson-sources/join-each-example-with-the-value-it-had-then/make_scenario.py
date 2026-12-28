"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/join-each-example-with-the-value-it-had-then')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_eleven_tickets_and_the_tier_of_five_customers_over_time',
  'The input is eleven tickets in the order of their days, five of them escalated, and five customers who all begin as standard, three of whom are raised to priority; every day is ten characters long.'),
 ('python-constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'Days with two digits for the month and the day compare as text in the order of time, and days without them do not; an index of -1 is the last item; a loop that stops with break keeps the last value before it; is None asks for None and nothing else; zip walks two lists together; a list inside a dictionary can be changed in place.'),
 ('latest', 'correctness', L, 'test_latest_is_the_last_change_whatever_the_day',
  'latest gives the tier of the last change: three of the five customers are priority today.'),
 ('as-of', 'correctness', L, 'test_as_of_is_the_last_change_before_the_day_and_none_when_there_is_no_earlier_one',
  'as_of gives the old tier on the day of a change and the new one from the day after, and None when there is no earlier change.'),
 ('as-of-same-day', 'evaluation', L, 'test_a_change_on_the_day_of_a_ticket_does_not_count',
  'elm was raised on the day of t08, after t08 had escalated: by the rule t08 is a standard ticket, and with the changes of the day itself it would have the tier that it brought about.'),
 ('as-of-never-later', 'correctness', L, 'test_as_of_never_takes_a_change_from_after_the_day',
  'For every ticket, what comes on its day or after it changes nothing: as_of gives the same tier when later changes are removed or added.'),
 ('shipped-today', 'failure', L, 'test_as_shipped_gives_every_ticket_the_tier_of_today',
  'As shipped all tickets of acme, cedar, and elm are priority tickets, whenever they were opened.'),
 ('rule-then', 'evaluation', L, 'test_by_the_rule_gives_every_ticket_the_tier_from_before_its_day',
  'With the rule t01 has no tier, because it was opened before the first record of delta, and acme, cedar, and elm are standard for the tickets that escalated first.'),
 ('five-of-eleven', 'failure', L, 'test_five_of_eleven_tickets_had_another_tier_then',
  'Five of eleven tickets had another tier then, and the three tickets after which a customer was raised are among them.'),
 ('counted', 'evaluation', L, 'test_counted_gives_for_each_tier_the_tickets_that_escalated_and_all_tickets',
  'As shipped 1 of 4 standard tickets and 4 of 7 priority tickets escalated; with the rule 4 of 7 standard tickets and 1 of 3 priority tickets: the other way round.'),
 ('report', 'correctness', L, 'test_report_prints_both_tiers_and_nothing_for_a_tier_that_is_not_known',
  'report prints a line for standard and one for priority, with 0 of 0 for a tier that has no ticket.'),
 ('inputs', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions leave the histories and the tickets as they are.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that names the customer, the day, and the day the change was written down, and writes nothing to stderr; as shipped the record is taken to have said what was in force.'),
 ('starter-catches-written-only', 'failure', L, 'test_starter_check_catches_a_version_that_looks_only_at_the_day_a_change_was_written_down',
  'A version that looks only at the day a change was written down takes a planned change too early and is caught by the second check.'),
 ('starter-catches-break', 'failure', L, 'test_starter_check_catches_a_version_that_stops_at_a_change_that_was_written_down_later',
  'A version with break in place of continue ends the search at a change that was written down later and is caught by the third check.'),
 ('starter-catches-same-day', 'failure', L, 'test_starter_check_catches_a_version_that_counts_a_change_on_the_day_it_was_written_down',
  'A version that counts a change on the day it was written down is caught by the fifth check.'),
 ('starter-catches-last-written', 'failure', L, 'test_starter_check_catches_a_version_that_takes_the_change_that_was_written_down_last',
  'A version that takes the change that was written down last is caught by the fourth check: the trial of elm was written down after priority had come into force.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version that keeps the changes that were known in a list and takes the last of them prints expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py run alone exits 0 and prints expected-practice-output.txt byte for byte.'),
 ('answer-record', 'evaluation', L, 'test_answer_gives_what_the_record_said_on_the_day',
  'The answer gives what the record said: for acme priority from the day after the change was written down, for cedar from the day after the planned change came into force, and for elm never the trial; three of nine tickets get another tier than was in force.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'practice_answer.py and starter.py are the same file outside the marked region, and in_force of both is as_of of the worked example for changes with three parts.'),
 ('tiers-fixture', 'correctness', L, 'test_tiers_fixture_is_the_lesson_input',
  'python/fixtures/tiers.json is the histories and the tickets of the lesson files, with those of the practice variation.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'python/fixtures/expected-trace.json is what the lesson files do: every ticket with the tier it gets as shipped and with the rule, both tables, the tickets that had another tier, and what both versions of the practice variation say.'),
 ('seeded-world', 'correctness', M, 'test_the_world_is_600_seeded_customers_and_their_tickets_over_360_days',
  'The seeded world is 600 customers and 3,258 tickets, 2,151 of them in the training days; 311 customers are priority at the end, and the same seed gives the same world.'),
 ('seeded-another-tier', 'failure', M, 'test_as_shipped_828_of_2151_training_tickets_get_a_tier_that_the_customer_did_not_have_then',
  'As shipped 828 of 2,151 training tickets get another tier than their customer had then: 365 of the 689 of the first 80 days and 174 of the 743 of the last 80; for 83 the tier is not known.'),
 ('seeded-tables', 'failure', M, 'test_as_shipped_the_table_says_that_a_standard_customer_hardly_ever_escalates',
  'An urgent ticket of a standard customer escalates 8 times in 100 in the table as shipped, 40 times with the rule, and 32 times in the days afterwards.'),
 ('seeded-promise', 'evaluation', M, 'test_as_shipped_the_model_promises_289_of_448_escalations_and_finds_114_of_246',
  'A rule that sends a ticket when its share is over a quarter promises 289 of 448 escalations as shipped and finds 114 of 246 afterwards; made with the tier from before the day it finds 173 of the 246.'),
 ('seeded-same-day', 'evaluation', M, 'test_with_the_changes_of_the_day_itself_34_escalations_are_counted_under_the_tier_that_they_brought_about',
  'Of 46 training tickets on the day of a change, 38 escalated, and 34 of these are standard tickets by the rule and priority tickets when the changes of their own day count.'),
 ('seeded-chance', 'evaluation', M, 'test_when_a_tier_changes_for_reasons_that_have_nothing_to_do_with_the_tickets_the_table_is_blurred',
  'In a world where a raise has nothing to do with the tickets and a priority customer escalates less, the table as shipped sends 392 tickets afterwards where the rule sends 272, and the rule is a day behind for 13 tickets.'),
 ('seeded-other-seeds', 'evaluation', M, 'test_other_seeded_worlds_tell_the_same_story',
  'Two other seeded worlds: as shipped 109 of 235 and 106 of 220 later escalations are found, and with the rule 149 and 158.'),
 ('seeded-binary-search', 'failure', M, 'test_a_binary_search_with_no_check_gives_83_tickets_the_tier_of_today',
  'A binary search with bisect_left and no check for a place of -1 gives 83 training tickets the tier of today; with the check it gives what as_of gives for every ticket.'),
 ('seeded-copies', 'evaluation', M, 'test_a_copy_of_the_table_is_never_ahead_and_a_weekly_one_is_behind_for_some_tickets',
  'A copy of the table made every day gives every ticket what the rule gives; one made every 7 days is behind for 16 tickets and one made every 30 days for 63; none is ahead of the day.'),
 ('seeded-record', 'evaluation', M, 'test_what_was_on_record_differs_from_what_was_in_force_for_19_training_tickets',
  'With raises written down up to nine days late, the record said standard where priority was in force for 19 training tickets.'),
 ('seeded-as-of-formula', 'correctness', M, 'test_as_of_against_the_latest_of_the_changes_that_are_before_the_day',
  'On 400 seeded histories as_of equals the latest of the changes that are before the day, and None when there is none.'),
 ('seeded-as-of-order', 'correctness', M, 'test_as_of_never_goes_back_as_the_days_go_on',
  'On 200 seeded histories the change that as_of takes never goes back as the day moves on.'),
 ('seeded-on-record-formula', 'correctness', M, 'test_on_record_against_the_changes_that_were_in_force_and_written_down_before_the_day',
  'On 400 seeded histories the practice answer equals the latest of the changes that were in force and written down before the day, and equals in_force when nothing is written down late.'),
 ('seeded-counted', 'correctness', M, 'test_counted_accounts_for_every_row',
  'On 200 seeded lists of rows the counts of counted add up to the rows and to the rows that escalated.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'join-each-example-with-the-value-it-had-then',
 'track': 'data-pipelines',
 'language': 'python',
 'system': {
  'context': 'Orbit trains a model that says how likely a ticket is to be escalated, and one of its inputs is the support tier of the customer. The training set was built by joining every ticket with the customer table as it is today. But support moves a customer to the priority tier after an escalation, so the tier of today is partly a result of what the model is asked to predict.',
  'request': 'A worked Python example of one action: as_of, which gives a ticket the tier from the last change before its day, and None when there is no earlier change, so that by_the_rule builds the training rows from what was known then. With the join that shipped beside it, the exact output for eleven tickets of five customers, and one practice variation for a change that was written down later than it came into force.',
  'inputs': [
   'HISTORY and TICKETS, written inline in solution.py: for each of five customers the days on which its tier changed, and eleven tickets with their customer, their day, and whether they escalated',
   'No database and no network: the history is a dictionary in the file',
  ],
  'outputs': [
   'latest returns the tier of today; as_of returns the tier from the last change before a day, or None; as_shipped and by_the_rule return a row for each ticket; counted returns, for each tier, the tickets that escalated and all tickets',
   'python solution.py prints both tables, the ticket whose tier is not known, the tickets that had another tier then, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the tickets that get another tier from the record than from what was in force, one of them in full, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'A ticket gets the tier from the last change before its day; a change on the day itself does not count; with no earlier change the tier is None, and never a later value',
   'What shipped is in the file as latest and as_shipped, on the same tickets',
   'Ordinary Python only: days as text that compare, a dictionary of lists of pairs, an index of -1, a loop that keeps the last value before a break, None and is None, zip, a list inside a dictionary changed in place, get with a default, join, and assert with a message; no classes, regular expressions, or comprehensions',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: as shipped 1 of 4 standard tickets and 4 of 7 priority tickets escalated, with the rule 4 of 7 and 1 of 3, and 5 of 11 tickets had another tier then',
   'as_of equals the latest of the changes before the day on seeded histories, never takes a change from the day or after it, and gives None when there is no earlier change',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for four wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'In a seeded world of 600 customers, 828 of 2,151 training tickets get another tier as shipped, and a rule that promised 289 of 448 escalations finds 114 of 246, against 173 with the tier from before the day; the limits are measured too: the rule is a day behind for the tickets of a day on which a tier changed, and a binary search with no check gives 83 tickets the tier of today',
  ],
 },
 'python': {'package': 'as_of', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/tiers.json', 'description': 'The changes of tier of the five customers and the eleven tickets exactly as the files define them, with the changes and tickets of the practice variation; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('tiers.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'Every ticket with the tier it gets as shipped and with the rule, the two tables of escalations by tier, the tickets that had another tier then, and what both versions of the practice variation say for its tickets, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/AsOfViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. A line for each of the five customers runs over the days, dark while the customer is standard and light from the day it is priority, with a mark for each ticket on its day, tall when it escalated. Over each mark stands the tier that the ticket gets as shipped, which is the tier at the right end of its line: all seven tickets of acme, cedar, and elm say priority. Under each mark stands the tier from before its day, which is the line that leads up to the mark: four of those seven say standard, and one ticket from before the first record says not known. A bar marks the five tickets for which the two differ. Three lines give the results, and a last line the practice variation.',
  'correctness': 'The animation is driven by visuals/asOfModel.js, a JavaScript port of latest, as_of, as_shipped, by_the_rule, and counted, and of both versions of on_record of the practice variation, that really joins the tickets of python/fixtures/tiers.json. tests/join-each-example-with-the-value-it-had-then-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the Python suite derives from the lesson files, checks the port on seeded histories against the same tiers found another way, and checks what is drawn at every sampled moment.',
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
