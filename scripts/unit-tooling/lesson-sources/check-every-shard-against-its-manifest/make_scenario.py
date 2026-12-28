"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/check-every-shard-against-its-manifest')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_twelve_records_sorted_by_label_three_to_a_shard',
  'The input is twelve records with four labels, three of each, in the order of the labels, and three records to a shard: so a shard holds one label.'),
 ('python-constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'encode gives bytes and a slice of bytes is bytes; a text that ends with a line break splits into its lines and one empty piece; the SHA-256 of three known bytes is the known one; dict makes a copy that can lose a key; as text shard-10 comes before shard-2, and with three digits the names sort as the numbers do.'),
 ('write', 'correctness', L, 'test_write_cuts_the_records_into_shards_of_bytes',
  'write gives four shards of bytes with one record a line, names with three digits, and a last shard that takes what is left.'),
 ('manifest', 'correctness', L, 'test_manifest_of_holds_the_size_the_records_and_the_hash_of_every_shard',
  'manifest_of holds for every shard its size in bytes, its number of records, and the SHA-256 of its bytes: 135 bytes and 12 records in all.'),
 ('the-copy', 'correctness', L, 'test_copied_damages_the_copy_in_four_ways_and_leaves_the_source_alone',
  'In the copy one shard is gone, one stops in the middle of its second record, one byte of one shard is another, and one shard is there twice; the source is as it was.'),
 ('read', 'failure', L, 'test_read_takes_every_whole_line_of_every_file',
  'The loader that shipped reads the files in the order of their names and leaves out what stands after the last line break, without a word.'),
 ('shipped-ten-records', 'failure', L, 'test_what_shipped_reads_ten_records_and_says_nothing',
  'As shipped ten records are read: three of them twice, one changed, five of the twelve missing, and none with the label refund.'),
 ('check-names-all', 'evaluation', L, 'test_check_names_everything_that_is_wrong_with_the_copy',
  'The check names all four problems: another hash, 15 bytes where the manifest has 30, a missing shard, and a file that is not in the manifest.'),
 ('check-each-kind', 'evaluation', L, 'test_check_finds_nothing_in_a_good_copy_and_each_kind_of_damage_alone',
  'The check finds nothing in a good copy and names each kind of damage alone; a shard that is too long or empty is named by its size, and a shard with the bytes of another of the same size by its hash.'),
 ('check-order', 'correctness', L, 'test_check_reports_in_the_order_of_the_names_however_the_manifest_was_built',
  'A manifest that was read in another order, and files that were found in another order, give the same report.'),
 ('load', 'correctness', L, 'test_load_reads_no_record_until_the_check_finds_nothing',
  'The loader with the rule raises ValueError with the number of problems for a damaged copy, and gives the records of a good one.'),
 ('compared', 'correctness', L, 'test_compared_counts_what_is_twice_changed_and_missing',
  'compared knows a record by its first word and counts what was read twice, read with another text, or not read at all.'),
 ('inputs', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions leave the records, the shards, the manifest, and the copy as they are.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that names how many hashes were computed, and writes nothing to stderr; as shipped it computes the hash of the two shards that have the right size.'),
 ('starter-catches-first-problem', 'failure', L, 'test_starter_check_catches_a_version_that_stops_at_the_first_name_or_size',
  'A version that stops at the first name or size that is wrong is caught by the second check: 2 of 3 were named.'),
 ('starter-catches-no-hash', 'failure', L, 'test_starter_check_catches_a_version_that_computes_no_hash_at_all',
  'A version that computes no hash at all is caught by the third check: the changed byte is not found.'),
 ('starter-catches-first-hash', 'failure', L, 'test_starter_check_catches_a_version_that_stops_at_the_first_hash_that_is_right',
  'A version that stops at the first hash that is right is caught by the third check.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, with one loop over all the names and two lists, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-cheap-first', 'evaluation', L, 'test_answer_looks_at_every_name_and_size_first_and_hashes_only_when_all_are_right',
  'With the answer no hash is computed for a missing shard, a wrong size, or a file that the manifest does not have; with all of those right every shard is hashed, also after one hash was found wrong.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, and both have the records, the shards, the manifest, and the copy of the worked example.'),
 ('shards-fixture', 'correctness', L, 'test_shards_fixture_is_the_lesson_input',
  'shards.json, which the animation runs on, holds exactly the records and the number of records to a shard that the files define.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: the manifest of the source, the files that arrived, what the loader that shipped reads, what the check finds, and what the practice variation finds and hashes.'),
 ('seeded-run', 'evaluation', M, 'test_the_run_is_30_seeded_shards_and_800_damaged_copies',
  'The seeded run has 30 shards of 9,512 to 10,632 bytes, 303,315 bytes in all, 1,000 records for each of six labels, and 100 copies for each of eight kinds of damage; it is the same for the same seed.'),
 ('seeded-good-copy', 'correctness', M, 'test_a_good_copy_passes_every_check',
  'No check refuses a copy that is as the source wrote it.'),
 ('seeded-shipped', 'failure', M, 'test_what_shipped_reads_what_is_there_and_notices_nothing',
  'The loader that shipped reads all 800 copies without a word: 5,800 records where a shard is missing, 6,200 where one arrives twice; in 700 of the copies the records are not those of the source.'),
 ('seeded-names', 'failure', M, 'test_the_names_alone_notice_two_kinds_of_damage',
  'The names alone refuse 200 of the 800 copies: a shard that is missing, and one that arrives twice.'),
 ('seeded-sizes', 'evaluation', M, 'test_names_and_sizes_notice_all_but_a_changed_byte_and_read_no_byte',
  'Names and sizes refuse 700 of the 800 copies without reading a byte of a shard; the 100 that they pass are those with one changed byte.'),
 ('seeded-rule', 'evaluation', M, 'test_the_rule_notices_every_damaged_copy',
  'Names, sizes, and hashes refuse all 800 copies: every copy that is not the source byte for byte.'),
 ('seeded-one-size', 'failure', M, 'test_with_shards_of_one_size_only_the_hash_notices_two_shards_under_each_others_names',
  'When every shard has 8,200 bytes, two shards that changed places have the right sizes: the sizes pass all 100 such copies, and the hashes none.'),
 ('seeded-strict', 'failure', M, 'test_the_rule_also_refuses_a_copy_in_which_no_record_is_lost',
  'Two shards under each other\'s names hold every record of the source once, and the rule refuses all 100 such copies.'),
 ('seeded-sums', 'evaluation', M, 'test_a_check_sum_in_every_record_misses_what_is_not_inside_a_record',
  'A check sum at the end of every record notices 200 of the 800 copies, a changed byte and a record that is cut, and none of the six other kinds.'),
 ('seeded-missing-shard', 'failure', M, 'test_a_missing_shard_takes_a_fifth_of_one_label',
  'A missing shard is 200 records of one label, 800 of 1,000 are left; a shard that is cut in a record loses 3 to 197 records.'),
 ('seeded-practice', 'evaluation', M, 'test_the_practice_answer_hashes_an_eighth_of_the_bytes',
  'Over the 800 copies the practice file as shipped hashes 236 of 243 million bytes, and the answer 30 million; both refuse every copy.'),
 ('seeded-other-seeds', 'evaluation', M, 'test_other_seeded_runs_tell_the_same_story',
  'Two other seeded runs give the same counts: names and sizes pass the 100 copies with a changed byte, and the rule passes none.'),
 ('seeded-round-trip', 'correctness', M, 'test_read_gives_back_what_write_wrote',
  'On 60 seeded sets of records and shard sizes, read gives back what write wrote, and the manifest adds up to the records and bytes.'),
 ('seeded-byte-for-byte', 'correctness', M, 'test_the_check_refuses_exactly_the_copies_that_are_not_the_source_byte_for_byte',
  'On 200 seeded copies with no, one, or two kinds of damage, the check refuses exactly those that are not the source byte for byte.'),
 ('seeded-answer-agrees', 'correctness', M, 'test_the_practice_answer_names_what_the_rule_names_or_the_names_and_sizes_of_it',
  'On 200 seeded copies the practice answer names what the rule names when every name and size is right, and otherwise the names and sizes of it, with no hash computed.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'check-every-shard-against-its-manifest',
 'track': 'data-pipelines',
 'language': 'python',
 'system': {
  'context': 'Orbit\'s training set is written every night as shards, files with one record a line, and copied to the training machine. The loader that shipped read every file that it found there. One night a shard was missing, one stopped in the middle of a record, one had a changed byte, and one arrived twice; the loader left out the half record and the run trained on 10 records where the source had written 12, and nothing said so.',
  'request': 'A worked Python example of one action: manifest_of, which the source runs to write down the size and the SHA-256 of every shard, and check, which the loader runs before it reads a record and which names every shard that is missing, has another size, has another hash, or is not in the manifest. With the loader that shipped beside it, the exact output for twelve records in four shards and one damaged copy, and one practice variation that computes no hash while a name or a size is wrong.',
  'inputs': [
   'RECORDS and PER_SHARD, written inline in solution.py: twelve records sorted by their label, three to a shard',
   'No files: a shard is a value of bytes in a dictionary, and copied makes the copy of that night from the shards of the source',
  ],
  'outputs': [
   'write returns the shards; manifest_of returns a dictionary of dictionaries; read returns records; check returns a list of problems, empty for a good copy; load returns records or raises ValueError; compared returns three counts',
   'python solution.py prints what the source wrote, the files that arrived, what the loader that shipped read with its three counts, the four problems that the check names, the records read after a good copy, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the problems of that night with no hash computed, the changed byte found after four hashes, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'The manifest is written from the shards of the source; the check looks at the name, then the size, then the hash of a shard, and names every problem; no record is read while there is one',
   'What shipped is in the file as read, and the loader with the rule uses the same read after the check',
   'Ordinary Python only: text and bytes with encode and decode, range with a step and whole division, a number with three digits, a dictionary of dictionaries, hashlib, a copy of a dictionary and del, a slice of bytes and replace, all but the last piece, continue and elif, raise with try and except, and assert with a message; no classes, regular expressions, or comprehensions',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: as shipped 10 records read with 3 twice, 1 changed, and 5 missing; with the rule 4 problems named and no record read; 12 records after a good copy',
   'The check finds nothing in a good copy, names each kind of damage alone, and gives the same report however the manifest and the files are ordered',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for three wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'On 800 seeded damaged copies the loader that shipped notices none, the names 200, names and sizes 700, and the rule all 800; the limits are measured too: with shards of one size the sizes pass two shards under each other\'s names, and the rule refuses 100 copies in which no record is lost',
  ],
 },
 'python': {'package': 'shard_manifest', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/shards.json', 'description': 'The twelve records and the number of records to a shard exactly as the files define them; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('shards.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'The manifest of the source, the files that arrived, what the loader that shipped reads with its three counts, what the check finds, and what the practice variation finds and hashes, all derived from the Python files; the animation must replay it exactly, hashes included.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/ShardManifestViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. The upper row has the four shards of the source, each record a box with its name, and under each shard a line of the manifest with its size and the beginning of its hash. The lower row fills with the four files that arrived: the first shard, a second copy of it, the second shard, and the third with one whole record and a narrow box for a piece of the next; the place of the fourth stays empty. A line runs under the ten records that the loader that shipped reads. Then the check takes three steps and writes under every file what it finds: the names, where one shard is missing and one file is not in the manifest; the sizes, where one shard has 15 of 30 bytes and the piece of a record turns red; and the hashes, where one shard has another hash and its changed record turns red, and the first shard is as written. A last line gives the practice variation, and three lines at the bottom the results.',
  'correctness': 'The animation is driven by visuals/shardManifestModel.js, a JavaScript port of write, manifest_of, copied, read, check, and compared, and of both versions of check of the practice variation, with a SHA-256 of its own, that really writes, damages, and checks the shards of python/fixtures/shards.json. tests/check-every-shard-against-its-manifest-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the Python suite derives from the lesson files, checks its hash against the one of Node on texts of every length up to three blocks, checks the port on seeded records, and checks what is drawn at every sampled moment.',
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
