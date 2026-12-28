"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/write-to-a-temporary-file-then-rename')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_six_tickets_and_today_two_more',
  'The input is yesterday\'s six tickets, t01 to t06, and tonight\'s eight, which are those six and two more; every ticket has an id and one of three labels; the source goes away after 3.'),
 ('python-constructs', 'correctness', L, 'test_a_generator_hands_out_one_value_at_a_time_and_with_closes_the_file',
  'A generator hands out one value each time it is asked and can raise part of the way; a with block closes its file when an error passes through it, and what was written before the error is in the file; json.dumps writes a colon and a comma with a space after each; os.path.join builds a path.'),
 ('export', 'correctness', L, 'test_export_hands_out_the_tickets_until_the_source_goes_away',
  'export hands out every ticket when it never fails, and for each failure point from 0 to 7 hands out that many tickets and then raises ConnectionError with its message; it hands out the tickets themselves, not copies.'),
 ('shipped-writes-in-place', 'failure', L, 'test_what_shipped_writes_into_the_file_itself',
  'write_shipped leaves the bytes of the records after a run that ends; after a source that goes away at 3 it leaves the first three records of the new file, which read cleanly, and nothing of the old one; a source that goes away at once leaves an empty file.'),
 ('rule-leaves-the-file', 'correctness', L, 'test_the_rule_leaves_the_file_alone_until_every_record_is_written',
  'write_then_rename leaves the new bytes and no temporary file after a run that ends; after a source that goes away the file is byte for byte the old one and the temporary file beside it holds what was written.'),
 ('flush-fsync-rename', 'correctness', L, 'test_the_bytes_are_forced_to_the_disk_before_the_rename',
  'For the worked function and the practice answer, os.fsync and os.replace are each called once and in that order, every byte is in the temporary file when fsync is called, the rename goes from the temporary name to the name of the file, and neither is called when the source goes away.'),
 ('every-moment', 'correctness', L, 'test_a_reader_finds_a_whole_file_at_every_moment_with_the_rule',
  'With the source stopped after 0 to 8 records, a reader finds that many records as shipped, and with the rule yesterday\'s six until tonight\'s eight are whole: a whole file at 9 of 9 moments, against 2 of 9 as shipped, one of them by chance.'),
 ('first-run', 'correctness', L, 'test_on_a_first_run_that_fails_the_rule_leaves_no_file_at_all',
  'On a first run that fails, the rule leaves no file under the real name, so that a reader fails and says so, and only the temporary file; as shipped there is a file, and it is short.'),
 ('leftover-temporary', 'correctness', L, 'test_a_temporary_file_left_by_a_failed_run_is_written_over_by_the_next',
  'A temporary file left by a failed run is started again from nothing by the next run, not added to, and is gone after a run that ends.'),
 ('one-line-each', 'correctness', L, 'test_each_record_is_one_line_of_json_whatever_its_text',
  'Records whose text holds a line break, quotes, and letters outside ASCII are each written on one line that ends with a line feed and no carriage return, the same bytes both ways, and read back equal; with no records an empty file takes the place of the old one.'),
 ('read', 'correctness', L, 'test_read_gives_the_records_and_fails_on_a_line_that_is_cut',
  'read returns the records of a whole file, raises ValueError for a file whose last line is cut, and returns an empty list for an empty file.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified_and_any_source_of_records_will_do',
  'Both ways of writing take a list, a tuple, an iterator, or a generator, and neither changes the tickets.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that says no error was raised and that the file now holds 0 records, and writes nothing to stderr.'),
 ('built-answer-passes', 'correctness', L, 'test_the_answer_as_built_here_passes_the_checks',
  'The answer as the tests build it, from which the wrong versions are derived, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('starter-catches-quiet', 'failure', L, 'test_starter_check_catches_a_version_that_leaves_quietly',
  'A version that removes the temporary file and returns without an error is caught by the check for the error: the file is safe, and nobody is told that the export was empty.'),
 ('starter-catches-late', 'failure', L, 'test_starter_check_catches_a_version_that_refuses_after_the_rename',
  'A version that raises its error after the rename is caught by the check of the file, which then holds 0 records.'),
 ('starter-catches-litter', 'failure', L, 'test_starter_check_catches_a_version_that_leaves_the_temporary_file',
  'A version that raises its error and leaves the empty temporary file is caught by the last check.'),
 ('starter-catches-length', 'failure', L, 'test_starter_check_catches_a_version_that_asks_for_the_length_of_the_source',
  'A version that asks for the length of the records before it writes is caught by the first check, which hands it a source that has no length.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, which asks the source for its first record before it opens the temporary file, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-refuses-empty', 'correctness', L, 'test_answer_refuses_an_export_with_no_records_and_leaves_the_file_as_it_was',
  'The practice answer raises ValueError for an empty list, tuple, iterator, and generator, leaves the bytes of the file and no temporary file each time, accepts one record, leaves the file alone when the source goes away, also before its first record, and makes no file on a first run with no records.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, both carry the tickets and the read of the worked solution unchanged, and the starter\'s write_then_rename is the worked one.'),
 ('tickets-fixture', 'correctness', L, 'test_tickets_fixture_is_the_lesson_input',
  'tickets.json, which the animation runs on, holds exactly the tickets of yesterday and of tonight and the failure point that solution.py defines.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions on real files: what the file and the temporary file hold after a run that failed, both ways, after the run again, at every moment of a write, and in the practice variation.'),
 ('random-rule', 'correctness', M, 'test_random_runs_leave_the_old_bytes_or_the_new_and_nothing_between',
  'For 400 seeded random pairs of an old and a new file, in 242 of which the source goes away, write_then_rename leaves the old bytes after a failure, with what was written in the temporary file, and the new bytes and no temporary file after a run that ends.'),
 ('random-shipped', 'failure', M, 'test_random_runs_as_shipped_leave_the_start_of_the_new_file',
  'For 400 seeded random pairs, in 243 of which the source goes away, write_shipped leaves the start of the new file, which reads cleanly, whatever the old file held.'),
 ('random-practice', 'correctness', M, 'test_the_practice_answer_refuses_nothing_but_an_export_with_no_records',
  'For 300 seeded random pairs the practice answer refuses the 29 exports that have no records, leaves the old bytes then, writes every other export, and never leaves a temporary file.'),
 ('cut-at-any-byte', 'evaluation', M, 'test_a_write_cut_at_any_byte_leaves_a_short_file_as_shipped',
  'When tonight\'s file of 270 bytes is cut at each of its 271 possible lengths, one cut leaves the whole file, 8 leave a short file in which every line parses, and 262 leave a last line that does not parse.'),
 ('cut-with-the-rule', 'evaluation', M, 'test_with_the_rule_a_cut_at_any_byte_leaves_yesterdays_file',
  'Whatever part of tonight\'s bytes the temporary file holds, the file under the real name is yesterday\'s; and a rename of a temporary file that is not whole puts a cut file in place, so the rename must come last.'),
 ('simulated-year', 'evaluation', M, 'test_the_year_of_nightly_runs_has_18_nights_on_which_the_source_goes_away',
  'The measurement is a seeded year of 365 nightly exports that grow from 40 to 1,860 records, in which the source goes away on 18 nights.'),
 ('simulated-shipped', 'evaluation', M, 'test_as_shipped_the_trainer_reads_a_short_file_on_18_mornings',
  'As shipped the trainer reads a short file on 18 mornings, with 57.8 percent of the records on average, between 6.4 and 99.5 percent, less than half on 8 of them, and fewer records than the morning before on 17.'),
 ('simulated-rule', 'evaluation', M, 'test_with_the_rule_the_file_is_whole_every_morning_and_at_most_two_nights_old',
  'With the rule the file is whole every morning of the year: one night old on 17 mornings and two nights old on one, after two failures in a row, and it never holds fewer records than the morning before.'),
 ('lesson-numbers', 'evaluation', M, 'test_the_tickets_of_the_lesson_in_numbers',
  'For the tickets of the lesson: 6 and 8 records in 202 and 270 bytes; after the failure the file holds 6 records and the temporary file 3, in 101 bytes; as shipped the trainer would read 37.5 percent of the records.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'write-to-a-temporary-file-then-rename',
 'track': 'data-pipelines',
 'language': 'python',
 'system': {
  'context': 'Orbit\'s pipeline writes its training tickets to one JSONL file every night, and the trainer reads that file in the morning. The job that shipped opened the file itself for writing. One night the source went away part of the way through: the file held the first records of the new export, read cleanly, and nothing said that it was short, and yesterday\'s complete file was gone.',
  'request': 'A worked Python example of one action: write_then_rename(path, records), which writes the records under a temporary name beside the file, flushes, forces the bytes to the disk, and puts the new file in place of the old one with one rename; with export, a source that can go away part of the way, and read; beside write_shipped, what shipped; with the exact output for eight tickets and one practice variation, an export with no records that is refused.',
  'inputs': [
   'YESTERDAY and TODAY, written inline in solution.py: six tickets with an id and a label, and those six with two more',
   'FAILS_AFTER = 3: the source goes away after three records',
   'The practice variation takes the same tickets',
  ],
  'outputs': [
   'write_shipped and write_then_rename return nothing and write one JSON object on each line of the file; read returns the list of records; export hands out tickets one at a time',
   'python solution.py prints what yesterday\'s file holds (6 records), what the file holds after the run that failed as shipped (3 records, which read cleanly) and with the rule (yesterday\'s 6, with the 3 new ones in a temporary file beside it), what it holds after the run again (8 records, and no temporary file), and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints that the empty export is refused, that the file still holds 6 records with no temporary file left, that an export of 8 records replaces the file as before, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S and works in a temporary folder that it removes; no fixtures, credentials, or network',
   'The temporary file is beside the real one; the rename is the last step and comes after the file is closed; the flush comes before the fsync; an error of the source passes through and leaves the file under the real name untouched; the functions never modify their inputs',
   'What shipped is kept in the file, so that the two ways of writing can be compared on the same run',
   'Ordinary Python only: lists of dictionaries, a generator with yield and raise, with and open, json.dumps and json.loads, os.replace, os.fsync, os.path.join, os.path.exists, tempfile.TemporaryDirectory, try and except, f-strings, and assert; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the four lines of what the files hold, and OK',
   'With the source stopped after every number of records from 0 to 8, a reader finds a whole file every time with the rule; for 400 seeded random pairs of files the bytes left are the old ones after a failure and the new ones after a run that ends; the flush, the fsync, and the rename come in that order',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for four wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on a seeded year of nightly runs in which the source goes away on 18 nights: a short file on 18 mornings as shipped, with 57.8 percent of the records on average, and a whole file every morning with the rule, at most two nights old',
  ],
 },
 'python': {'package': 'atomic_write', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/tickets.json', 'description': 'The tickets of yesterday and of tonight and the failure point exactly as solution.py defines them; the animation runs on this copy and a Python test pins it to the file.', 'sha256': sha('tickets.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'What the file and the temporary file hold after a run that failed, both ways, after the run again, at every moment of a write, and in the practice variation, all derived from the Python files on real files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/AtomicWriteViz.jsx',
  'description': 'A short animation of the worked example, about thirty-one seconds in all. Three files are drawn as boxes that hold up to eight records, each record a bar with the id and the label of a ticket. On the left, under the words as shipped, is one file with yesterday\'s six records. On the right, under the words with the rule, are the same file and an outline for a temporary file that does not exist yet. As shipped the file is opened and its six records vanish; three of tonight\'s records are written in another color, and a red mark with the words the source went away stands under the third. With the rule the temporary file appears and fills with the same three records up to the same red mark, while the file beside it keeps its six. For the run again the temporary file is emptied and filled with all eight records. Then the eight move across into the file in one step as the six fade, and the temporary file is gone. Under each box is the count of records a reader would find, and lines at the bottom give what was found both ways, what the run again leaves, what a reader can find at any moment, and the result of the practice variation. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/atomicWriteModel.js, a JavaScript port of export, write_shipped, write_then_rename, read, and the practice answer\'s write_then_rename, that runs on python/fixtures/tickets.json against files held in memory and writes each line as json.dumps does. tests/write-to-a-temporary-file-then-rename-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions on real files, that the port leaves yesterday\'s bytes in the file for every failure point and the start of the new file as shipped, that at the end of every step each box shows the records and the count that the functions leave, that the file of the rule holds the old records or the new ones at every sampled moment and the rename comes only when all eight are in the temporary file, that the red marks stand under the third record of both files that were being written, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
