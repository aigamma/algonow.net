"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/account-for-every-record-at-every-stage')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_24_tickets_of_three_products_and_18_labels',
  'The input is 24 tickets, 10 of the app, 5 of billing, and 9 of the web, each with an id, a product, and a text, and 18 labels; the six tickets without a label are every billing ticket and one of the app.'),
 ('python-constructs', 'correctness', L, 'test_dictionaries_sets_and_functions_as_values',
  'A field of a dictionary is read with square brackets, and an empty text counts as false; a set keeps a value once; a function is a value that can stand in a list beside its name and be called later; setdefault gives the inner dictionary that is there or puts a new one in; and a line is built piece by piece and its end stripped.'),
 ('stages', 'correctness', L, 'test_each_stage_returns_what_it_keeps_and_what_it_drops_with_a_reason',
  'Each of the four stages returns what it keeps and what it drops with a reason: parse drops r05 and r17 for no text, the filter r09 and r20 as too short, dedupe r12 and r18 as duplicates, and the join six tickets for no label; and an empty list gives two empty lists.'),
 ('stage-rules', 'correctness', L, 'test_the_stages_decide_as_their_names_say',
  'Three words are enough and two are not; the first record of a text is kept and every later one dropped; a capital makes another text; an empty text is no text; and the join keeps exactly the records whose id has a label.'),
 ('run-ledger', 'correctness', L, 'test_run_keeps_a_ledger_with_one_row_for_each_stage',
  'run returns the twelve tickets that are written and a ledger of four rows with what came in, what was kept, and what was dropped; every record has the fate that it has when it is followed on its own in one pass; the stages run in the order of the list, and with no stage every record is returned.'),
 ('check', 'correctness', L, 'test_check_finds_a_stage_that_does_not_account_for_what_it_got',
  'check returns nothing for the four stages, and names a stage that drops without a word, a stage that writes a record twice, and every such stage when there are two.'),
 ('tally', 'correctness', L, 'test_tally_counts_the_drops_by_reason_and_by_a_field',
  'tally counts the drops by reason and product, with the reasons in the order of the stages: under no label, 5 of billing and 1 of the app; it counts by any other field as well.'),
 ('shipped-one-number', 'failure', L, 'test_what_shipped_is_one_number',
  'shipped returns one number, 12, and that number does not say that nothing of the billing product is in it.'),
 ('limits', 'failure', L, 'test_the_ledger_has_its_limits',
  'A stage that changes every text and keeps every record adds up, and so does one record lost for one record reported by mistake; a reason is only as good as the words of its stage; and the tally fails for a field that the records do not have.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'run and tally do not change the tickets or the labels, and every run builds new lists.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK with the sentence of the check, 27 came in, 24 were kept, and 0 were dropped, and writes nothing to stderr; as shipped the newest versions are kept and nothing is said about the others.'),
 ('starter-catches-first-seen', 'failure', L, 'test_starter_check_catches_a_version_that_keeps_the_first_one_it_saw',
  'A version that keeps the first version it saw, and drops the newer ones, is caught by the second check.'),
 ('starter-catches-another-reason', 'failure', L, 'test_starter_check_catches_a_version_that_gives_another_reason',
  'A version that drops the right records with another reason is caught by the second check.'),
 ('starter-catches-moved', 'failure', L, 'test_starter_check_catches_a_version_that_moves_the_newest_to_the_end',
  'A version that moves the newest version of a ticket to the end is caught by the third check.'),
 ('starter-catches-later-not-newer', 'failure', L, 'test_starter_check_catches_a_version_that_takes_the_later_one_for_the_newer_one',
  'A version that takes the later record for the newer one is caught by the last check, with an older version that arrives late.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, which finds what was dropped afterwards by asking which records are not kept, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-newest', 'correctness', L, 'test_answer_says_which_versions_it_does_not_keep',
  'The answer keeps the newest version of each ticket where its first version stood and drops the three others as older versions, keeps the first of two records with one version, agrees with the newest versions found another way, makes a ledger of five stages that adds up, and does not change its input.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, both carry the tickets, the labels, the four stages, and the ledger of the worked solution, and the starter returns an empty list of drops.'),
 ('tickets-fixture', 'correctness', L, 'test_tickets_fixture_is_the_lesson_input',
  'tickets.json, which the animation runs on, holds exactly the 24 tickets and the labels that solution.py defines, with the three later versions of the practice variation.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: every ticket with its product; for each stage what it got, the ids it kept, and the ids it dropped with the reason; whether the ledger adds up; the drops by reason and product; what is written of each product; the one number that shipped; and the practice variation.'),
 ('simulated-export', 'evaluation', M, 'test_the_export_is_50000_tickets_of_four_products',
  'The measurement is a seeded export of 50,000 tickets, 22,512 of the app, 17,361 of the web, 6,153 of billing, and 3,974 of the api, with 49,253 labels when every product has them and 43,177 when the billing product has none.'),
 ('simulated-oracle', 'correctness', M, 'test_every_record_has_the_fate_that_it_has_when_it_is_followed_on_its_own',
  'For both exports of labels the fate of each of the 50,000 tickets is the one found another way in one pass, the ledger adds up, and every ticket is written or dropped with a reason.'),
 ('simulated-complete-labels', 'evaluation', M, 'test_with_every_label_nine_in_ten_tickets_of_each_product_are_written',
  'With every label the stages keep 48,971, 47,539, 45,639, and 44,955 tickets, and 90.0, 89.8, 89.9, and 90.0 percent of the four products are written.'),
 ('simulated-billing-lost', 'evaluation', M, 'test_without_the_billing_labels_the_one_number_is_an_eighth_lower',
  'Without the labels of the billing product the join keeps 39,426 of 45,639 tickets; the one number is 5,529 lower, 12.3 percent, and the first three stages are the same.'),
 ('simulated-tally', 'evaluation', M, 'test_the_tally_shows_that_the_loss_is_one_product',
  'The tally of the join counts 5,600 billing tickets among 6,213 without a label, 90.1 percent, where the complete export had 71, and 0 of the 6,153 billing tickets are written.'),
 ('simulated-silent-stage', 'evaluation', M, 'test_a_stage_that_drops_without_a_word_is_named_by_the_check',
  'A stream of 52,305 records with 2,305 later versions goes through the stage as shipped, which keeps 50,000 and reports no drop, and the check names it; the answer reports 2,305 drops, agrees with the newest versions found another way, and adds up.'),
 ('lesson-numbers', 'evaluation', M, 'test_the_24_tickets_of_the_lesson_in_numbers',
  'For the lesson: 12 tickets are written, which is the number that shipped; 60.0 percent of the app and 66.7 percent of the web; and five of the six records that the join drops are billing tickets.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'account-for-every-record-at-every-stage',
 'track': 'data-pipelines',
 'language': 'python',
 'system': {
  'context': 'Orbit\'s nightly pipeline turns exported tickets into training examples in four stages: parse, filter, dedupe, and a join with the labels. It printed one line, the number of examples written. For three weeks that number was lower than before and nobody saw it, because nobody knew what it should be. A change in the label export had left every ticket of the billing product without a label, and the join dropped them without a word.',
  'request': 'A worked Python example of one action: run(records, stages), which sends the records through stages that each return what they keep and what they drop with a reason, and keeps a ledger with one row for each stage; with check, which names a stage that does not account for all it got, and tally, which counts the drops by reason and by a field of the record; beside shipped, one number; with the exact output for 24 tickets and one practice variation, a stage that replaces records without saying so.',
  'inputs': [
   'RECORDS, written inline in solution.py: 24 dictionaries with an id, a product, and a text; LABELS, a dictionary from 18 of the ids to a label; SHORTEST, the three words a text needs; and STAGES, a list of pairs of a name and a function',
   'The practice variation adds EDITS, three later versions of two tickets, and a fifth stage',
  ],
  'outputs': [
   'Each stage returns a list of the records it keeps and a list of (record, reason) pairs; run returns what the last stage keeps and the ledger; check returns a list of sentences, empty when every stage adds up; tally returns {reason: {value of the field: count}}',
   'python solution.py prints the ledger of the four stages, that every stage accounts for all that it got, the drops by reason and product, what is written of each product, the one line that shipped, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints a ledger of five stages in which newest gets 27, keeps 24, and drops 3 as older versions, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'A stage never drops a record without returning it with a reason; the ledger is written by run and not by the stages; the functions never modify their inputs',
   'What shipped is kept in the file, so that the one number can be set beside the ledger',
   'Ordinary Python only: a list of dictionaries, an empty text as false, two lists built in one loop, a pair as an item, a set with add and in, functions as values in a list, a dictionary as a row, setdefault for a dictionary inside a dictionary, a line built piece by piece with rstrip, and assert on a dictionary; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the ledger, the drops by reason and product, what is written of each product, and OK',
   'The fate of every record that the ledger tells equals the fate found another way, in one pass over the records, for the lesson and for a seeded export of 50,000 tickets',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for four wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on the seeded export: without the labels of one product the one number is 12.3 percent lower, and the tally shows 5,600 of the 6,213 records that the join drops to be of that product, of which none is written',
  ],
 },
 'python': {'package': 'record_ledger', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/tickets.json', 'description': 'The 24 tickets, the labels, and the shortest text exactly as solution.py defines them, with the later versions of the practice variation; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('tickets.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'Every ticket with its product; for each stage what it got, the ids it kept, and the ids it dropped with the reason; whether the ledger adds up; the drops by reason and product; what is written of each product; the one number that shipped; and the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/RecordLedgerViz.jsx',
  'description': 'A short animation of the worked example, about thirty-one seconds in all. The 24 tickets appear as small squares in the color of their product, in a block of four rows. Then one column follows for each stage, in which every ticket keeps its place: a colored square for a ticket that the stage keeps, and a dark one for a ticket that is no longer there. Under each column stand the squares that the stage drops, with a red edge, the reason, and the sum that has to hold, such as 24 = 22 + 2. The join drops six, and five of them have the color of the billing product. Then a row for each product shows as many squares as tickets came in, filled for those that are written: 6 of 10, 0 of 5, and 6 of 9. Lines at the bottom give the one number that shipped, what the ledger says, and the result of the practice variation. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/recordLedgerModel.js, a JavaScript port of the four stages, run, check, tally, count, and the newest stage of the practice files as shipped and as answered, that runs on python/fixtures/tickets.json. tests/account-for-every-record-at-every-stage-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, and that every ticket has the fate found another way in one pass. The test also asserts that every ticket is a square in the color of its product that keeps its place from column to column, colored where the stage keeps it and dark where it does not, with no square once it is gone; that under each stage stand exactly the tickets it drops, in order, each with a red edge, with the reason and the sum; that the rows of the products are filled for what is written; that the steps come in order; and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
