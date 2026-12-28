"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/decode-bytes-strictly-and-count-what-is-not-utf-8')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte; the output is plain ASCII.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_seven_records_as_bytes',
  'The input is seven records as bytes, of 20, 25, 30, 20, 24, 22, and 15 bytes, and the two encodings in their order; one record is plain ASCII, and the same word is written with two bytes for its accented letter in one record and with one byte in another.'),
 ('python-constructs', 'correctness', L, 'test_bytes_are_not_text_until_they_are_decoded',
  'Five bytes make four characters, a byte is a number, and bytes never equal text; a strict decode of bytes that are not UTF-8 raises UnicodeDecodeError, errors ignored drop the byte, and errors replaced put a mark in its place; pass lets a loop go on; None can be a key; ascii writes a character outside plain letters by its number.'),
 ('shipped-ignoring', 'failure', L, 'test_what_shipped_drops_every_byte_that_is_not_utf_8',
  'ignoring gives caf where the word had an accent, a price without its euro sign, and a record without its odd byte: one byte is dropped from each of the last three records; equal to UTF-8 read by hand, with bad bytes left out, for the records and five more byte strings.'),
 ('decode', 'correctness', L, 'test_decode_reads_a_record_with_the_first_encoding_that_fits',
  'decode reads four records as utf-8 and two as cp1252, with the accented letter and the euro sign in place, and gives None for the last; the two ways to write the word give the same text; equal to both encodings read by hand, UTF-8 by its own rules and Windows-1252 from its table.'),
 ('decode-whole', 'failure', L, 'test_a_record_is_read_whole_with_one_encoding_and_never_in_parts',
  'A record that holds both ways of writing is no UTF-8 as a whole, so all of it is read as Windows-1252, and its UTF-8 part comes out as two wrong signs.'),
 ('decode-order', 'failure', L, 'test_utf_8_is_tried_first_because_it_refuses_what_is_not_utf_8',
  'Read as Windows-1252, a UTF-8 record comes out with two or three wrong signs for each letter and no error; Windows-1252 reads 123 of the 128 bytes from 0x80 on, and UTF-8 reads none of them when it stands alone.'),
 ('decode-neither', 'failure', L, 'test_a_record_that_fits_neither_is_set_aside',
  'Each of the five bytes that Windows-1252 leaves undefined makes a record fit neither encoding; the bytes of a record that is set aside stay as they are.'),
 ('shipped-three-bytes', 'failure', L, 'test_as_shipped_three_bytes_are_dropped_and_by_the_rule_none',
  'As shipped 3 bytes are dropped; by the rule 4 records are read as utf-8, 2 as cp1252, and 1 is set aside, and every record that is read can be written back to the very same bytes.'),
 ('output-table', 'correctness', L, 'test_the_table_in_the_output_is_the_one_made_another_way',
  'Every row of the printed table equals the record read both ways by hand, and the two lines of the result are the ones the page quotes.'),
 ('limits', 'failure', L, 'test_the_rule_has_its_limits',
  'A UTF-8 record that was cut in the middle of a character, or has one bad byte, passes as Windows-1252 with wrong signs; a plain record of the old helpdesk counts as utf-8; and the same byte is a euro sign in Windows-1252 and a control sign in Latin-1.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'Both functions leave the records as they are and give text, or None.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that shows what it got, and writes nothing to stderr; as shipped the first id of the file begins with an invisible sign and is not known.'),
 ('starter-catches-cut', 'failure', L, 'test_starter_check_catches_a_version_that_cuts_the_first_sign_off_every_record',
  'A version that cuts the first sign off every record is caught by the second check, with a record that has no mark.'),
 ('starter-catches-replace', 'failure', L, 'test_starter_check_catches_a_version_that_takes_every_mark_out',
  'A version that takes every mark out of the text is caught by the third check, with a mark that is not at the start.'),
 ('starter-catches-lstrip', 'failure', L, 'test_starter_check_catches_a_version_that_strips_the_three_bytes_as_a_set',
  'A version that strips the three bytes from the left takes any of them off the start, breaks a character that begins with the same byte, and is caught by the last check.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, which removes the three bytes as a prefix before it decodes, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-mark', 'correctness', L, 'test_answer_skips_one_mark_at_the_start_and_nothing_else',
  'The answer skips one mark at the start; a second mark, a mark in the middle, and a character that begins with the same byte are kept as text; a UTF-8 record without a mark is read as the worked example reads it, and bytes that are not UTF-8 still raise an error.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, and both files are plain ASCII.'),
 ('records-fixture', 'correctness', L, 'test_records_fixture_is_the_lesson_input',
  'records.json, which the animation runs on, holds exactly the records and the encodings that solution.py defines, sixty seeded byte strings, and the records of the practice file.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: each record with its text as shipped, its text and encoding by the rule, and the bytes dropped, the totals, the same for sixty seeded byte strings, and the practice variation.'),
 ('seeded-world', 'evaluation', M, 'test_the_world_is_10000_seeded_records_from_two_helpdesks',
  'The measurement is 10,000 seeded records: 7,938 sound ones from the new helpdesk and 2,008 from the old one, 54 damaged by one byte, and 3,076 with a word outside plain ASCII.'),
 ('seeded-oracle', 'correctness', M, 'test_on_the_seeded_records_both_functions_are_the_ones_made_by_hand',
  'For all 10,000 records both functions equal the two encodings read by hand.'),
 ('seeded-shipped', 'evaluation', M, 'test_as_shipped_every_record_of_the_old_helpdesk_with_an_accent_loses_it',
  'As shipped 650 records come out wrong: all 645 sound records of the old helpdesk that hold a word outside plain ASCII, and 5 damaged ones; no sound record of the new helpdesk; 1,335 bytes are dropped.'),
 ('seeded-rule', 'evaluation', M, 'test_by_the_rule_every_sound_record_is_read_as_it_was_meant',
  'By the rule 9,301 records are read as utf-8, 697 as cp1252, and 2 are set aside; no sound record comes out wrong; 1,363 plain records of the old helpdesk count as utf-8.'),
 ('seeded-damaged', 'failure', M, 'test_a_damaged_record_mostly_passes_as_the_second_encoding',
  'Of 54 damaged records 2 are set aside and 52 pass as cp1252 and come out wrong; what shipped put 49 of the 54 right by accident.'),
 ('seeded-rivals', 'evaluation', M, 'test_marking_the_place_or_reading_everything_with_one_encoding',
  'With errors replaced, 699 records carry a mark, 1,335 marks in all; with Latin-1 for every record 2,721 come out wrong; with the two encodings tried the other way round, 2,126.'),
 ('seeded-source', 'evaluation', M, 'test_where_the_source_is_known_a_damaged_record_of_the_new_helpdesk_is_set_aside',
  'Each record read strictly with the encoding of its own helpdesk: 9,946 right; 44 set aside, which is every damaged record of the new helpdesk; and 10 wrong, the damaged records of the old one.'),
 ('seeded-mark', 'evaluation', M, 'test_a_byte_order_mark_spoils_the_first_record_of_every_file',
  'The sound records of the new helpdesk in 80 files of 100: as the practice file ships, the first record of all 80 files is wrong; with the change none is, and the other 7,858 records are the same both ways.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'decode-bytes-strictly-and-count-what-is-not-utf-8',
 'track': 'data-pipelines',
 'language': 'python',
 'system': {
  'context': 'Orbit\'s support tickets come from two helpdesks, as bytes. The new one writes UTF-8. The old one writes Windows-1252, in which a letter with an accent is a single byte. The loader that shipped read everything as UTF-8 and told Python to ignore what it could not decode, so every accented letter and every euro sign from the old helpdesk vanished without a word. The model was trained on those texts, and nobody knew how many there were.',
  'request': 'A worked Python example of one action: decode(data), which reads a record strictly as UTF-8, reads one that fails with the second known encoding, strictly too, and returns None for one that fits neither, with the name of the encoding so that every kind can be counted; beside ignoring, which is what shipped; with the exact output for seven records and one practice variation that skips a byte order mark at the start of a file.',
  'inputs': [
   'RECORDS and ENCODINGS, written inline in solution.py: seven records as bytes, and the two encodings, utf-8 and cp1252, in the order in which they are tried',
   'The practice variation has four records of one export file, the first of which begins with a byte order mark, and the set of ids that are known',
  ],
  'outputs': [
   'ignoring returns text; decode returns a pair: the text and the name of the encoding, or None and None for a record that is set aside',
   'python solution.py prints each record as shipped and by the rule, with the encoding that it was read with, then the bytes dropped as shipped and the count of each kind by the rule, and OK; every text is printed with ascii(), so the output is plain ASCII',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints each id as known or not known, the count of known ids, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network; no model is called and none is trained',
   'A record is read whole with one encoding; both reads are strict, so no byte is ever dropped; a record that is read can be written back to the very same bytes; the functions never modify their inputs',
   'What shipped is kept in the file, so that the two reads can be compared on the same records',
   'Ordinary Python only: bytes written with escapes, decode with an encoding, a loop over a tuple, try with except and pass, a return from inside a loop, a function that returns a pair, None as a result and as a key of a dictionary, ascii, and assert with a message; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the seven rows, the two results, and OK',
   'Every record equals one read by hand, UTF-8 by its own rules and Windows-1252 from its table, for the lesson and for 10,000 seeded records',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for three wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on the seeded records: 650 of 10,000 come out wrong and 1,335 bytes are dropped as shipped; by the rule no sound record comes out wrong, and the limit is measured too: 52 of 54 damaged records pass as the second encoding',
  ],
 },
 'python': {'package': 'strict_decode', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/records.json', 'description': 'The records, as hex, and the encodings exactly as solution.py defines them, sixty seeded byte strings that hold the animation to Python, and the records of the practice file; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('records.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'Each record with its text as shipped, its text and encoding by the rule, and the bytes dropped, the totals, the same for the sixty seeded byte strings, and the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/StrictDecodeViz.jsx',
  'description': 'A short animation of the worked example, about thirty-one seconds in all. The seven records come in as rows, each with its text as the loader that shipped reads it, and nothing looks broken. Then a red mark appears at each place where a byte was dropped, with the byte under it. Then the rule reads each record strictly as UTF-8: four fit, and three do not. Those three are read with the second encoding: two fit, with the sign that was lost back in green at the very place of the mark, and one fits neither and is set aside. A tally counts each kind. Lines at the bottom give both results and the result of the practice variation. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/strictDecodeModel.js, which reads UTF-8 byte by byte by its own rules and Windows-1252 from its table, as a JavaScript port of ignoring and decode and of the text_of of the practice answer, and runs on python/fixtures/records.json. tests/decode-bytes-strictly-and-count-what-is-not-utf-8-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, sixty seeded byte strings included, and that for the lesson, those strings, and 600 more seeded byte strings with the edges of the rules among them, both encodings equal the decoders that the platform brings along, every one of the 256 bytes is read as Windows-1252 reads it, and the bytes that were dropped, put back at their places, give the record again. The test also asserts that every text as shipped stands in its row, that a red mark stands at the place of each dropped byte with the byte under it and nowhere else, that the strict read names four records utf-8 and three not, that the sign that is read back is green and stands at the very place of the mark, that the record that fits neither is set aside with its count of bytes, that the tally is that of the Python output, that the steps come in order, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
