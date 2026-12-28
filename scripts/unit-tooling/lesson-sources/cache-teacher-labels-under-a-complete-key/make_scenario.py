"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/cache-teacher-labels-under-a-complete-key')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_twelve_prompts_two_teachers_and_two_instructions',
  'The input is twelve different prompts, three of them about a refund and two about logging in, two instructions of which the new one has the class refund more, and four runs: two with teacher-v1 and the old instruction, and two with teacher-v2 and the new one.'),
 ('python-constructs', 'correctness', L, 'test_a_tuple_can_be_a_key_and_a_function_can_be_handed_on',
  'An equal tuple finds an entry of a dictionary though it is another object; one part that differs is another key; in looks at the keys; a list cannot be a key; a second name for a function is the same function; and the widths of the output are those of the f-strings.'),
 ('teacher', 'correctness', L, 'test_the_teacher_answers_by_fixed_rules_and_every_call_is_counted',
  'The stand-in teacher gives the pinned labels for teacher-v1 with the old instruction and for teacher-v2 with the new one, which differ at five prompts, records every call, and changes one answer with the instruction alone and another with the teacher alone.'),
 ('two-keys', 'correctness', L, 'test_the_two_keys',
  'key_shipped returns the prompt, whatever the teacher and the instruction; key_complete returns the tuple of the three; two teachers, two instructions, and twelve prompts have 48 keys with the rule and 12 as shipped.'),
 ('repeat-is-free', 'correctness', L, 'test_a_run_that_is_repeated_makes_no_calls_either_way',
  'With either key a first run asks the teacher for all twelve labels and files them under the keys that the function gives, and the same run again asks for none; a prompt that comes twice in one run is asked once.'),
 ('shipped-never-asks', 'failure', L, 'test_as_shipped_the_new_teacher_is_never_asked',
  'As shipped, a run with the new teacher and the new instruction after a run with the old ones makes 0 calls and returns the old teacher\'s labels: 5 of the 12 are stale, at the three refunds and the two tickets about logging in.'),
 ('rule-misses', 'correctness', L, 'test_with_the_rule_a_new_teacher_or_a_new_instruction_is_a_miss',
  'With the rule the same run makes 12 calls and returns the new teacher\'s labels with none stale, is cached in its turn, and a change of the teacher alone or of the instruction alone is a miss as well: 48 labels in the cache after four configurations.'),
 ('equals-no-cache', 'correctness', L, 'test_every_run_with_the_rule_gives_the_labels_of_a_run_without_a_cache',
  'For four configurations in three orders, every run with the rule returns the labels of the same run with no cache at all; as shipped only the runs of the first configuration do.'),
 ('going-back', 'correctness', L, 'test_going_back_to_the_old_teacher_costs_nothing_with_the_rule',
  'With the rule a return to the old teacher and the old instruction makes 0 calls and returns the first labels: both sets are in the cache, side by side.'),
 ('new-prompts', 'correctness', L, 'test_only_prompts_that_are_new_are_asked',
  'When three prompts are added, a run asks the teacher for those three only, with either key.'),
 ('stale-count', 'correctness', L, 'test_stale_counts_the_labels_that_the_teacher_would_not_give',
  'stale gives 0 for the old teacher\'s labels under the old configuration, 5 under the new one, 3 when the instruction alone is new, 2 when the teacher alone is new, and 0 for no prompts.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified_and_the_cache_is_only_added_to',
  'No function changes the prompts, no label that was cached is changed by a later run, and every call of label_all returns a new list.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that says two requests share the key mabc, and writes nothing to stderr.'),
 ('starter-catches-tuple', 'failure', L, 'test_starter_check_catches_a_version_that_returns_the_tuple',
  'A version that returns the tuple is caught by the first check: the key has to be text.'),
 ('starter-catches-missing-part', 'failure', L, 'test_starter_check_catches_a_version_that_leaves_a_part_out',
  'A version that leaves the teacher out of the text, and one that leaves the instruction out, are caught by the second check, which names the part that is missing.'),
 ('starter-catches-bar', 'failure', L, 'test_starter_check_catches_a_version_that_puts_a_bar_between_the_parts',
  'A version that puts a bar between the parts is caught by the fourth check, with a part that holds a bar.'),
 ('starter-catches-space', 'failure', L, 'test_starter_check_catches_a_version_that_puts_a_space_between_the_parts',
  'A version that puts a space between the parts is caught by the fourth check, with a part that holds a space.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, which quotes each part by itself and joins the three, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-text-key', 'correctness', L, 'test_answer_writes_the_parts_so_that_none_runs_into_the_next',
  'text_key returns text from which the three parts can be read back, for parts that hold quotes, bars, backslashes, line breaks, capitals, and nothing at all, so that no two of 121 pairs of parts share a key; the twelve prompts under two teachers have 24 keys; a capital letter makes another key.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, both carry the prompts and the two instructions of the worked solution, and the starter\'s text_key writes the three parts one after another.'),
 ('prompts-fixture', 'correctness', L, 'test_prompts_fixture_is_the_lesson_input',
  'prompts.json, which the animation runs on, holds exactly the two instructions, the four runs, and the twelve prompts that solution.py defines.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: for each of the four runs the calls made and the labels both ways, which labels are stale, the size of each cache, and the practice variation.'),
 ('random-series', 'correctness', M, 'test_random_series_of_runs_give_the_labels_of_runs_without_a_cache',
  'For 300 seeded random series of runs, 1,094 runs in all, every run with the rule returns the labels of a run with no cache, and its 5,651 calls are exactly the requests that were never made before; as shipped 425 of the runs return a set with wrong labels.'),
 ('random-text-keys', 'correctness', M, 'test_the_practice_answer_gives_two_requests_two_keys',
  'For 5,000 seeded random pairs of requests with awkward parts, the practice answer gives equal keys only to equal requests; written one after another, 4 pairs of different requests share a key.'),
 ('simulated-year', 'evaluation', M, 'test_the_year_is_2_000_prompts_labeled_twelve_times_in_five_configurations',
  'The measurement labels 2,000 prompts twelve times in a year with five configurations and seven changes, one of them back to an earlier configuration; against the first configuration the others differ in 382, 797, 783, and 767 labels.'),
 ('simulated-shipped', 'evaluation', M, 'test_as_shipped_the_teacher_is_asked_once_and_the_labels_go_stale',
  'As shipped the year is 2,000 calls, all in the first run, and the stale labels of the twelve runs are 0, 0, 382, 382, 797, 797, 382, 797, 783, 783, 767, 767: about four in ten from the fifth run on.'),
 ('simulated-rule', 'evaluation', M, 'test_with_the_rule_each_configuration_is_paid_for_once_and_no_label_is_stale',
  'With the rule the year is 10,000 calls, 2,000 at each first run of a configuration and none at the return to an earlier one, no label is stale, and the cache holds 10,000 labels.'),
 ('simulated-empty-on-change', 'evaluation', M, 'test_emptying_the_cache_on_every_change_pays_again_for_going_back',
  'Emptying the cache on every change makes 14,000 calls with no stale label and at most 2,000 labels in the cache; with no cache at all the year is 24,000 calls.'),
 ('lesson-numbers', 'evaluation', M, 'test_the_twelve_prompts_of_the_lesson_in_numbers',
  'For the twelve prompts of the lesson the four runs make 12 calls as shipped and 24 with the rule, the caches hold 12 and 24 labels, and 5 of the 12 labels of the last run are stale as shipped, 41.7 percent.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'cache-teacher-labels-under-a-complete-key',
 'track': 'distillation',
 'language': 'python',
 'system': {
  'context': 'Orbit labels its distillation set with a teacher model and keeps the labels in a cache, so that a run that is repeated does not pay for the same labels twice. The cache that shipped was keyed by the prompt alone. When the team moved to a newer teacher and gave it an instruction with one more class, the next run found every prompt in the cache, the new teacher was never asked, and the new training set was labeled by the old teacher.',
  'request': 'A worked Python example of one action: key_complete(model, instruction, prompt), which makes the key of a cached label out of everything that shapes the answer, with label_all, which labels a list of prompts through a cache with whatever key function it is handed, and stale, which counts the labels that the teacher would not give; beside key_shipped, what shipped; with the exact output for twelve prompts and four runs, and one practice variation, a key of text for a cache in a file.',
  'inputs': [
   'PROMPTS, written inline in solution.py: twelve support tickets as text',
   'OLD and NEW, two instructions of which the new one has the class refund more, and RUNS, four pairs of a teacher and an instruction',
   'teacher, a stand-in with fixed rules whose answer depends on the model, the instruction, and the prompt, and which records its calls',
  ],
  'outputs': [
   'key_shipped returns the prompt and key_complete a tuple of three; label_all returns the labels in the order of the prompts and adds what it had to ask for to the cache; stale returns a count',
   'python solution.py prints for each of the four runs the calls and the stale labels as shipped (12 and 0, 0 and 0, 0 and 5, 0 and 5) and with the rule (12 and 0, 0 and 0, 12 and 0, 0 and 0), then that 5 of 12 labels of the new set are not the new teacher\'s as shipped, the size of each cache (12 and 24), and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the key that two requests shared as shipped, their two keys as JSON lists, that the twelve prompts under two teachers have 24 keys, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'The cache is only added to; a run that is repeated makes no calls; the labels come back in the order of the prompts; the functions never modify the prompts',
   'What shipped is kept in the file, so that the two keys run through the same loop and can be compared',
   'Ordinary Python only: text constants, a list of pairs, a dictionary with not in, a tuple as a key, a function handed to a function, a list that counts calls, in on text, and and or, f-string widths, and assert; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the table of four runs, the two last lines, and OK',
   'For 300 seeded random series of runs every run with the rule returns the labels of the same run with no cache at all, and asks the teacher for exactly the requests that were never made before',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for five wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on a year in which 2,000 prompts are labeled twelve times in five configurations: 2,000 calls and about four stale labels in ten from the fifth run on as shipped, 10,000 calls and none stale with the rule, 14,000 calls when the cache is emptied on every change',
  ],
 },
 'python': {'package': 'label_cache', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/prompts.json', 'description': 'The two instructions, the four runs, and the twelve prompts exactly as solution.py defines them; the animation runs on this copy and a Python test pins it to the file.', 'sha256': sha('prompts.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'For each of the four runs the calls made and the labels both ways, which labels are stale, the size of each cache, and the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/LabelCacheViz.jsx',
  'description': 'A short animation of the worked example, about thirty-one seconds in all. The twelve prompts are listed in a column on the left. Beside them, under the words as shipped, is a column for the cache that is keyed by the prompt, and further right, under the words with the rule, two columns for the cache that is keyed by the teacher, the instruction, and the prompt: one for teacher-v1 with the old instruction, and one for teacher-v2 with the new instruction. The first run fills the column that shipped and the first column of the rule with the old teacher\'s labels, one cell for each prompt. When the teacher changes, each cell that shipped is outlined in turn as it is looked up and found. Then five of those cells turn red, and beside each stands the label that the new teacher gives: refund three times and account twice. With the rule the second column gets its name and fills with the new teacher\'s twelve labels in green, while the first column stays. Lines at the bottom give the calls and the stale labels of the runs, the totals of 12 and 24 calls, the sizes of the two caches, and the result of the practice variation. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/labelCacheModel.js, a JavaScript port of teacher, key_shipped, key_complete, label_all, stale, and the two text keys of the practice file, that runs on python/fixtures/prompts.json; where Python makes a tuple of the three parts, the port writes them as one text in which no part can run into the next. tests/cache-teacher-labels-under-a-complete-key-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, that the port asks the teacher as the Python does for a repeated run, a new teacher, a return to the old one, and a change of one part alone, that at the end of every step each column shows the labels its cache holds, with red on the five stale ones and the new teacher\'s label beside each, that nothing is marked before it is looked up and the rule begins after what shipped is told, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
