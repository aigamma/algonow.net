"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/resume-a-labeling-run-from-its-output-file')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr, prints expected-output.txt byte for byte, and leaves no file behind.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_eight_prompts_and_a_stand_in_for_the_teacher',
  'The input is eight prompts p01 to p08 with eight different texts and a kill during call 6; the stand-in teacher answers billing, login, refund, export, billing, login, plan and export, as its rules give when worked out another way, with the first rule that fits deciding and other for a text that no rule knows.'),
 ('stand-in-counts', 'correctness', L, 'test_the_stand_in_counts_its_calls_and_one_of_them_never_returns',
  'The stand-in counts every call in the state it is given, raises ConnectionError during the call named there and counts that call too, goes on after it, and with a kill at 0 is never killed.'),
 ('append-and-write', 'correctness', L, 'test_append_adds_to_the_end_of_a_file_and_write_starts_it_again',
  'Opening for appending makes a file that is not there and keeps what is; opening for writing throws it away; a record survives json.dumps and json.loads; a line that was cut off raises json.JSONDecodeError, which is a ValueError; and text that ends with a line break splits into its lines and one empty piece.'),
 ('shipped-writes-at-the-end', 'failure', L, 'test_what_shipped_writes_nothing_until_the_run_is_done',
  'As shipped a run that is killed during call 6 has made six calls and left no file; the next run makes all eight calls again and writes eight lines; a run that is done writes the file anew.'),
 ('finished-reads', 'correctness', L, 'test_finished_reads_whole_records_and_counts_the_lines_that_are_none',
  'finished returns nothing for a file that is not there or is empty, the labels of whole records, one broken line and no whole ending for a cut last line, the same cut line counted with records after it, a last record without a line break as a record of a file that does not end whole, and ignores blank lines.'),
 ('only-records-count', 'failure', L, 'test_only_a_record_with_an_id_and_a_label_counts',
  'Nine lines that are JSON of another shape or no JSON at all are each one broken line; more fields and another order of fields do no harm; a later record of an id replaces an earlier one; line breaks of another system read the same; and every sample reads as a reading made another way.'),
 ('written-as-it-arrives', 'correctness', L, 'test_the_rule_writes_every_label_as_it_arrives',
  'label_all on a new path makes eight calls and writes eight lines; a teacher that looks into the file at each call finds 0, 1, 2 up to 7 lines there: every label before it is already written.'),
 ('resume-after-kill', 'correctness', L, 'test_a_run_that_is_killed_leaves_its_labels_and_the_next_one_asks_for_the_rest',
  'With the rule a run that is killed during call 6 leaves five whole lines; the next run returns 5, makes three calls, and completes the file; a third run asks nothing and changes nothing.'),
 ('cut-line', 'failure', L, 'test_a_line_that_was_cut_off_is_ended_before_a_record_is_added',
  'With half a record at the end of the file, finished reports five labels, one broken line, and no whole ending; the next run writes a line break first and asks for p06, p07 and p08; the file then holds the five records, the cut line, and three records; without that line break the record of p06 would be part of the cut line and lost.'),
 ('any-kill', 'correctness', L, 'test_killed_during_any_call_the_two_runs_make_nine_calls',
  'Killed during any of the eight calls, with or without a cut line, the two runs with the rule make nine calls and end with every label, read the same another way; as shipped they make eight plus the number of the call of the kill.'),
 ('file-wins', 'correctness', L, 'test_a_label_in_the_file_is_kept_and_a_new_prompt_is_asked_for',
  'A label that is already in the file, put there by a person, is kept and not asked for; the file is in the order in which the labels arrived; prompts added later are the only ones asked for; and no prompts make an empty file.'),
 ('demonstration-runs', 'correctness', L, 'test_the_two_runs_of_the_demonstration',
  'killed_run and whole_run return 6 and 8 calls as shipped and 6 and 3 with the rule, and both ways end with the same labels.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'No function changes the prompts, every reading returns a new dictionary, and a run that is not killed leaves the same file either way.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that names the two records of the teacher t2 and shows the four it got, writes nothing to stderr, and leaves no file behind.'),
 ('starter-catches-late-filter', 'failure', L, 'test_starter_check_catches_a_version_that_sorts_the_teachers_out_after_the_last_record_has_won',
  'A version that reads every record first and sorts the teachers out afterwards loses p01 for the teacher t1, and is caught by the second check.'),
 ('starter-catches-brackets', 'failure', L, 'test_starter_check_catches_a_version_that_reads_the_teacher_with_square_brackets',
  'A version that reads the teacher with square brackets raises KeyError on the record that names none; the checks report it as NOT OK and without a traceback.'),
 ('starter-catches-generous', 'failure', L, 'test_starter_check_catches_a_version_that_gives_a_record_without_a_teacher_to_every_teacher',
  'A version that gives a record without a teacher to every teacher counts p04 for t2, and is caught by the first check.'),
 ('starter-catches-broken-count', 'failure', L, 'test_starter_check_catches_a_version_that_counts_another_teachers_record_as_a_broken_line',
  'A version that counts a record of another teacher as a broken line reports four broken lines, and is caught by the fourth check.'),
 ('starter-catches-inverted', 'failure', L, 'test_starter_check_catches_a_version_that_keeps_the_records_of_the_other_teachers',
  'A version that keeps the records of the other teachers is caught by the first check.'),
 ('starter-catches-missing-file', 'failure', L, 'test_starter_check_catches_a_version_that_cannot_read_a_file_that_is_not_there',
  'A version that opens a file that is not there raises FileNotFoundError; the checks report it as NOT OK and without a traceback.'),
 ('starter-catches-missing-as-cut', 'failure', L, 'test_starter_check_catches_a_version_that_reads_a_missing_file_as_one_that_was_cut_off',
  'A version that says a file that is not there does not end with a whole line is caught by the third check.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_that_skips_the_other_teachers_with_continue_also_prints_the_expected_output',
  'A version written another way, which skips the other teachers with continue, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr, prints expected-practice-output.txt byte for byte, and leaves no file behind.'),
 ('answer-named-teacher', 'correctness', L, 'test_answer_counts_only_the_records_of_the_named_teacher',
  'The answer returns p03 and p01 for t2, p01 and p02 for t1, nothing for t3, and p04 for no teacher, each with one broken line and no whole ending; nothing for a file that is not there; of two records by one teacher the later one, which a later record by another teacher does not replace; and for six sample files and four names the reading made another way.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, and both carry the worked solution\'s finished unchanged.'),
 ('prompts-fixture', 'correctness', L, 'test_prompts_fixture_is_the_lesson_input',
  'prompts.json, which the animation runs on, holds exactly the prompts, the rules of the stand-in, the call of the kill, and the cut line that solution.py has, and the lines of the practice variation.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions on real files: the prompts with their labels, the calls and the state of the file for both runs as shipped and with the rule, the lines of the file at the end, and the result of the practice variation.'),
 ('random-kills', 'correctness', M, 'test_killed_at_random_the_rule_ends_with_every_label_and_one_lost_call_a_kill',
  'For 300 seeded jobs with the rule, killed at random calls 1,615 times and left with a cut line 806 times, the file ends with every label and no prompt twice, and the calls are the prompts plus one for every kill: 10,362 in all.'),
 ('random-shipped', 'failure', M, 'test_killed_at_random_what_shipped_ends_with_every_label_too_and_pays_for_it',
  'For 300 seeded jobs as shipped the file also ends with every label, after 2,105 runs and 17,727 calls: more than three calls a label.'),
 ('random-practice', 'correctness', M, 'test_the_practice_answer_reads_random_files_as_another_way_does',
  'For 500 seeded random files with records of three teachers, records without a teacher, and broken lines, the practice answer reads as the reading made another way for five names, and in 442 files the records of one teacher are not the records of all.'),
 ('simulated-jobs', 'evaluation', M, 'test_the_simulated_jobs_are_a_hundred_of_a_thousand_prompts_each',
  'The measurement is a hundred jobs of 1,000 prompts each with six labels among them, and every job ends with every label either way.'),
 ('simulated-shipped', 'evaluation', M, 'test_as_shipped_100000_labels_take_430537_calls',
  'As shipped the 100,000 labels take 430,537 calls in 1,138 runs, 4.31 calls a label: 1,000 calls for the cheapest job, 3,584 for the one in the middle, and 21,729 for the dearest; nine jobs of a hundred are never killed.'),
 ('simulated-rule', 'evaluation', M, 'test_with_the_rule_they_take_100250',
  'With the rule they take 100,250 calls in 350 runs, one for every label and one for every kill, at most 1,007 for a job; 117 lines that a kill cut off are read as no record, and no prompt has two records.'),
 ('lesson-numbers', 'evaluation', M, 'test_the_eight_prompts_of_the_lesson_in_numbers',
  'For the eight prompts of the lesson, a kill during call 1 to 8 costs 9 to 16 calls as shipped and 9 calls every time with the rule.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'resume-a-labeling-run-from-its-output-file',
 'track': 'distillation',
 'language': 'python',
 'system': {
  'context': 'Orbit pays a large teacher model to label prompts for a small one. The job that shipped kept the labels in memory and wrote the file when it was done. When a run was killed, nothing was on disk, and the next run paid for every label again.',
  'request': 'A worked Python example of one action: label_all(prompts, path, state), which reads the output file first, asks the teacher only for the prompts that have no record, and writes every label as it arrives, one JSON record to a line; with finished(path), which reads such a file and counts a line that was cut off as nothing; beside label_all_shipped, what shipped; with the exact output for eight prompts and two runs, and one practice variation, finished_by.',
  'inputs': [
   'PROMPTS, written inline in solution.py: eight support prompts, each with an id and a text',
   'teacher(prompt, state): a stand-in for the paid model that answers by seven rules, counts its calls in the state, and raises ConnectionError during the call named there; KILLED_AT = 6',
   'The practice variation has the six lines of an output file that two teachers wrote, the last of them cut off',
  ],
  'outputs': [
   'finished returns three things: a dictionary of the labels of the complete records, the number of lines that are no record, and whether the file ends with a whole line; label_all returns how many labels the file had before',
   'python solution.py prints for both ways the calls of each of two runs and the labels in the file after it (as shipped 6 calls and 0 labels, then 8 calls and 8 labels, 14 calls with 5 labels paid for twice; with the rule 6 calls and 5 labels and 1 line that is no record, then 3 calls and 8 labels, 9 calls with 0 paid for twice), the eight labels, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the records that count for the teachers t2, t1 and t3, the number of lines that are no record, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S and writes only into a temporary directory that it removes; no fixtures, credentials, or network',
   'A label is in the file before the next call is made; a prompt that has a record is never asked for again; a line that is not a record with an id and a label counts as nothing and is never rewritten; a cut last line is ended with a line break before a record is added; the functions never modify their inputs',
   'What shipped is kept in the file, so that the two jobs can be compared on the same prompts with the same stand-in',
   'Ordinary Python only: open for appending and for reading, with, json.dumps and json.loads, flush, try and except, isinstance, a function that returns three results, in on a dictionary, raise, and assert; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the two reports of two runs each, the labels, and OK',
   'For 300 seeded jobs killed at random calls, some in the middle of a line, the file ends with every label and no prompt twice, and the calls are the prompts plus one for every kill',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for seven wrong versions; a version that skips the other teachers with continue prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on a hundred simulated jobs of 1,000 prompts in which any call may be the one of the kill, one time in 400: 430,537 calls for 100,000 labels as shipped, and 100,250 with the rule',
  ],
 },
 'python': {'package': 'labeling_resume', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/prompts.json', 'description': 'The eight prompts, the rules of the stand-in teacher, the call of the kill, and the cut line exactly as solution.py has them, and the six lines of the practice variation; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('prompts.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'The prompts with their labels, the calls and the state of the file for both runs as shipped and with the rule, the lines of the file at the end, and the result of the practice variation, all derived from the Python files on real files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/LabelingResumeViz.jsx',
  'description': 'A short animation of the worked example, about thirty-four seconds in all. The top row has the eight prompts as tiles. Under it the job is shown twice, as shipped and with the rule, each as four rows of eight places: what the first run asks, the file after it, what the second run asks, and the file at the end. As shipped the first run asks for five labels, a red outline marks the sixth call as killed, and the row of the file says that nothing is there because the labels were in memory; the second run asks for all eight, and the file gets eight labels. With the rule every call of the first run is followed by its label in the row of the file; the same call is killed, and the file has five labels and a red outline marked cut off. The second run then reads the file: the five prompts that have a label are marked, the cut line counts as nothing, and only p06, p07 and p08 are asked for. Lines at the bottom say 6 and 8 calls, 14 for 8 labels with 5 paid for twice as shipped, and 6 and 3 calls, 9 with 0 paid for twice with the rule, and the last step gives the result of the practice variation, in which only the records of the named teacher count. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/labelingResumeModel.js, a JavaScript port of the stand-in teacher, label_all_shipped, finished, label_all, and the practice answer\'s finished_by that runs on python/fixtures/prompts.json with a string in place of the output file. tests/resume-a-labeling-run-from-its-output-file-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions on real files, that for a kill during each of the eight calls, with and without a cut line, the port makes nine calls with the rule and leaves the file as the Python does, that a call comes before its line and a run before the next one, that the tiles of the eight rows are the calls and the labels of the trace and add up to 14 and 9 calls, that red marks the kill and the cut line only, and that the captions carry the measured results in the numbers the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
