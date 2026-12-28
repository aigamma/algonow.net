"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/take-the-teacher-answer-after-the-last-marker')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_twelve_outputs_and_four_labels',
  'The input is twelve different outputs, t01 to t12, of plain characters, and four labels; two outputs hold the marker twice and one not at all.'),
 ('python-constructs', 'correctness', L, 'test_partition_gives_three_parts_and_strip_takes_the_characters_to_remove',
  'partition cuts a text in three at the first place of a marker and rpartition at the last; without the marker the middle part is empty and rpartition puts the whole text in its last part; strip with a value removes those characters from both ends only; two values are returned at once and one is None; dict makes a dictionary from pairs.'),
 ('shipped-first-marker', 'failure', L, 'test_what_shipped_takes_whatever_follows_the_first_marker',
  'label_shipped gives eleven different labels for the twelve outputs, five of them one of the four: a second marker and what follows it are part of the label, and an output without a marker is a label as a whole.'),
 ('clean', 'correctness', L, 'test_clean_removes_spaces_line_ends_and_full_stops_around_the_answer',
  'clean removes spaces, line ends, and full stops around the answer and makes it lower case; it touches nothing inside the answer and no other sign, and a note on the next line stays with the answer.'),
 ('read', 'correctness', L, 'test_read_takes_what_follows_the_last_marker_and_keeps_it_only_as_a_label',
  'read gives a label for nine outputs and a reason for three; a label without the marker is not an answer; nothing or another word after the marker is not a label; the labels are the ones that are handed in; and of three markers the last decides.'),
 ('read-from-the-end', 'correctness', L, 'test_read_agrees_with_walking_back_from_the_end_of_the_output',
  'For the twelve outputs and twelve hard texts, read gives what a walk back from the end of the text gives, one place at a time, with the cleaning done by hand.'),
 ('collect', 'correctness', L, 'test_collect_gives_the_pairs_to_train_on_and_the_pairs_set_aside',
  'collect gives nine pairs of a ticket and a label and three pairs of a ticket and a reason, in the order of the outputs; every output is in one of the two lists, and only labels are kept.'),
 ('short', 'correctness', L, 'test_short_puts_a_text_on_one_line_and_cuts_it',
  'short writes a line end as a stroke between spaces, leaves a text of the width as it is, and cuts a longer one to the width with three points at its end.'),
 ('limits', 'failure', L, 'test_the_rule_has_its_limits',
  'A remark after the answer that holds the marker and a label is read as the answer; a marker in another spelling and signs around the label are set aside and not guessed; and a marker that the customer wrote counts like one of the teacher.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'collect does not change the outputs or the labels, and every call builds new lists.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that shows the note it kept with the answer, and writes nothing to stderr; as shipped its clean is that of the worked example, and the three new outputs are all set aside.'),
 ('starter-catches-first-line-as-is', 'failure', L, 'test_starter_check_catches_a_version_that_takes_the_first_line_as_it_stands',
  'A version that takes the first line as it stands is caught by the second check, where the answer is one line below the marker and the first line is empty.'),
 ('starter-catches-no-guard', 'failure', L, 'test_starter_check_catches_a_version_that_expects_a_line_to_be_there',
  'A version that asks for the first line without looking whether there is one raises IndexError for nothing after the marker, and is caught by the third check and reported without a traceback.'),
 ('starter-catches-invented-word', 'failure', L, 'test_starter_check_catches_a_version_that_makes_a_word_out_of_nothing',
  'A version that gives back a word for nothing after the marker is caught by the third check, which wants the empty text.'),
 ('starter-catches-uncleaned', 'failure', L, 'test_starter_check_catches_a_version_that_keeps_the_full_stop_and_the_capital',
  'A version that takes the right line and does not clean it is caught by the last check, with a capital and a full stop.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, a loop over the lines that returns the first one with any text, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-first-line', 'correctness', L, 'test_answer_takes_the_first_line_that_holds_any_text',
  'The answer takes the first line after the marker that holds any text, cleaned as before, and the empty text for nothing; the twelve outputs of the worked example are read as before; of fifteen outputs eleven are kept and four set aside; a note on the same line still spoils the answer.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, both carry the outputs, read, and collect of the worked solution, and the starter has the clean of the worked example.'),
 ('outputs-fixture', 'correctness', L, 'test_outputs_fixture_is_the_lesson_input',
  'outputs.json, which the animation runs on, holds exactly the marker, the labels, and the twelve outputs that solution.py defines, with the three outputs of the practice variation.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: for every output its length, the places of its markers, where the shipped label begins and what it is, where the label of the rule begins, what follows the last marker, the same cleaned, and the label or the reason; then the totals and the practice variation.'),
 ('random-texts', 'correctness', M, 'test_texts_put_together_at_random_are_read_as_by_walking_back_from_the_end',
  'For 20,000 seeded texts put together from pieces, of which 7,534 hold the marker, read gives what the walk back from the end gives, always a label or a reason and never both, and 850 are read as a label.'),
 ('kept-are-labels', 'correctness', M, 'test_whatever_is_kept_is_one_of_the_labels_handed_in',
  'For 2,000 seeded lists of random texts and random sets of labels, every output is kept or set aside, every kept label is one of the labels handed in, every reason is one of the two, and the order is that of the outputs.'),
 ('simulated-outputs', 'evaluation', M, 'test_the_outputs_are_5000_of_eight_kinds',
  'The measurement is 5,000 seeded teacher outputs of eight kinds: 3,434 plain, 366 with capitals or a full stop, 405 with the marker in the reasoning, 191 without a marker, 148 with another word, 139 with two labels, 110 with nothing after the marker, and 207 with a note below; 4,412 hold a decision.'),
 ('simulated-shipped', 'evaluation', M, 'test_what_shipped_writes_464_different_labels_into_the_training_file',
  'What shipped writes 464 different labels; only the 3,434 plain outputs get the label that the teacher meant; a wrong label that is one of the four does not occur; and the 588 outputs without a decision are examples too.'),
 ('simulated-rule', 'evaluation', M, 'test_the_rule_keeps_4205_examples_and_every_one_has_the_label_that_was_meant',
  'The rule keeps 4,205 examples, every one with the label that was meant, and sets aside 604 as not a label and 191 for no marker, in agreement with the walk from the end for all 5,000; the 207 outputs with a note below hold a decision and are set aside.'),
 ('simulated-practice', 'evaluation', M, 'test_the_practice_answer_keeps_the_207_outputs_with_a_note_below',
  'The practice answer keeps 4,412 examples, every output with a decision and no other, each with the label that was meant, and sets aside 397 as not a label and 191 for no marker.'),
 ('lesson-numbers', 'evaluation', M, 'test_the_twelve_outputs_of_the_lesson_in_numbers',
  'For the twelve outputs of the lesson: eleven different labels as shipped and five examples with one of the four; nine kept and three set aside with the rule; four of the nine kept examples had another label as shipped.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'take-the-teacher-answer-after-the-last-marker',
 'track': 'distillation',
 'language': 'python',
 'system': {
  'context': 'Orbit distills a large model into a small classifier of support tickets. The teacher is asked to reason first and to end with a line that starts with the marker Answer: and holds one of four labels. The parser that shipped took whatever followed the first marker. Where the reasoning itself contained the marker, a piece of the reasoning became the label, and an output without a marker became a label as a whole. The training file had eleven different labels where the task has four.',
  'request': 'A worked Python example of one action: read(output, labels), which gives the label that follows the last marker when it is one of the labels, or the reason why there is none; with clean, which removes the spaces, line ends, and full stops around an answer, and collect, which gives the pairs to train on and the pairs set aside; beside label_shipped, what shipped; with the exact output for twelve outputs and one practice variation, a note under the answer.',
  'inputs': [
   'OUTPUTS, written inline in solution.py: twelve pairs of a ticket id and the text that the teacher wrote',
   'MARKER, the text that the answer follows, and LABELS, the set of four labels',
   'The practice variation adds MORE, three outputs with text below the answer or nothing after the marker',
  ],
  'outputs': [
   'label_shipped and clean return a text; read returns a label and None, or None and a reason (no marker, or not a label); collect returns a list of (ticket, label) pairs and a list of (ticket, reason) pairs',
   'python solution.py prints a row for each output with the label as shipped and the label after the last marker or the reason; the totals (as shipped 12 examples with 11 different labels and 5 with one of the 4; with the rule 9 examples with 4 different labels and 3 set aside); and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints that t13 and t14 are kept, that t15 is set aside, that 11 of 15 outputs are kept and 4 set aside, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'Only a label from the set that is handed in is ever kept; every output is in exactly one of the two lists, in the order of the outputs; the functions never modify their inputs',
   'What shipped is kept in the file, so that the two parsers can be compared on the same outputs',
   'Ordinary Python only: a set and in, partition and rpartition with three names for three parts, strip with a value, lower, two values returned at once, is None, two lists built in one loop, dict from pairs, a slice, join, an index of minus one, and assert; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the row for each output, the two totals, and OK',
   'read gives what a walk back from the end of the text gives, for the twelve outputs, for 20,000 seeded texts put together from pieces, and for 5,000 seeded teacher outputs',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for four wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on 5,000 seeded teacher outputs of eight kinds: 464 different labels, and the label that was meant for the plain outputs only; the rule keeps 4,205 examples, each with the label that was meant, and sets 795 aside',
  ],
 },
 'python': {'package': 'answer_marker', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/outputs.json', 'description': 'The marker, the labels, and the twelve outputs exactly as solution.py defines them, with the three outputs of the practice variation; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('outputs.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'For every output its length, the places of its markers, the label that shipped and where it begins, what follows the last marker, the same cleaned, and the label or the reason; then the totals and the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/AnswerMarkerViz.jsx',
  'description': 'A short animation of the worked example, about thirty-one seconds in all. The twelve outputs appear as gray strips, each as long as its text, with a white tick where the marker stands: two ticks in two of them, and none in one. Then the part that shipped as the label turns red, from the first marker to the end, and the whole strip where there is no marker, and the label that shipped is written beside it, in red where it is not one of the four. Then the part after the last marker turns green over the red, so that in the two outputs with two markers a red piece of reasoning is left between the ticks. On the right, the text after the last marker is written in quotes, then the same text cleaned, then the label in green or the words set aside with the reason. Lines at the bottom give the totals as shipped and with the rule, and the result of the practice variation. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/answerMarkerModel.js, a JavaScript port of label_shipped, clean, read, collect, short, and the practice answer\'s clean, that runs on python/fixtures/outputs.json. tests/take-the-teacher-answer-after-the-last-marker-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, that the port reads the twelve outputs and nine hard texts as a walk back from the end of the text does, that every strip is as long as its text with a tick at every marker, red from the first marker to the end and green from the last, with green drawn over red, that the labels beside the strips are those of the two parsers with their colors, that the right column shows the text after the last marker, then the cleaned text, then the verdict, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
