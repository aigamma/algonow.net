import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/pack-shards-under-a-byte-limit')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte, in plain letters and digits only.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_nine_tickets_in_several_languages',
  'The input is nine tickets with an id and a text and a limit of 150 bytes; three texts are plain English, and the others have 2 to 36 bytes more than they have characters.'),
 ('bytes-of-a-character', 'correctness', L, 'test_a_character_is_one_to_four_bytes_in_utf8',
  'In UTF-8 a plain letter is 1 byte, an accented letter 2, a Japanese character 3, and the emoji 4, each of them one character to len; another encoding gives another number of bytes, and adding text to bytes raises TypeError.'),
 ('one-line-each', 'correctness', L, 'test_every_line_is_one_record_as_json_with_one_newline_at_its_end',
  'line_of writes a record as one line of JSON with a newline at its end and nowhere else, also when its text holds a newline; the line reads back as the record from text and from bytes, the keys are in a fixed order, and the nine lines have the sizes in characters and in bytes that the page lists.'),
 ('within-the-limit', 'correctness', L, 'test_no_shard_is_over_the_limit_and_every_shard_is_whole_lines',
  'pack gives five shards of 121, 69, 136, 130, and 52 bytes, each of them bytes, within the limit, and whole lines that read back as records of the input, and reports t6.'),
 ('nothing-lost', 'correctness', L, 'test_the_shards_together_are_exactly_the_lines_that_fit_in_their_order',
  'For six limits the shards joined together are exactly the lines of the records that fit, in their order, the records that do not fit are exactly those reported, and every record is in one shard or reported, none twice.'),
 ('only-when-needed', 'correctness', L, 'test_a_new_shard_starts_only_when_the_next_line_would_not_fit',
  'For six limits the first line of every next shard would not have fit in the shard before it, and the groups equal those of a packer written another way, which sees only a list of sizes.'),
 ('edge-of-the-limit', 'correctness', L, 'test_a_line_of_exactly_the_limit_fits_and_one_byte_more_does_not',
  'A line of exactly the limit gets a shard and one byte less of limit reports it; two lines that are the limit together share a shard, and with one byte less they are two shards.'),
 ('too-big-reported', 'failure', L, 'test_a_record_that_is_too_big_is_reported_and_is_in_no_shard',
  'The record whose line has 158 bytes is reported by its id and is in no shard; below the size of every line there are no shards and every record is reported; no empty shard is left where a record was too big.'),
 ('shipped-over-the-limit', 'failure', L, 'test_what_shipped_puts_three_of_five_shards_over_the_limit',
  'pack_shipped makes five shards of which three are over the limit in bytes, one of them with 114 characters and 152 bytes; in characters only the record that is too big by itself is over; it loses nothing, and gives that record a shard of its own.'),
 ('english-agrees', 'correctness', L, 'test_for_plain_english_text_the_two_packers_agree',
  'For five records of plain English text and four limits the shipped packer and the new one make the same shards.'),
 ('none-and-one', 'correctness', L, 'test_no_records_no_shards_and_one_large_limit_one_shard',
  'No records give no shards and nothing reported from either packer, and a limit above the 666 bytes of all nine lines gives one shard with every record.'),
 ('split-as-bytes', 'failure', L, 'test_a_shard_is_split_as_bytes_because_text_has_more_line_ends_than_json_escapes',
  'For three characters that json.dumps leaves as they are, str.splitlines cuts a line of text in two and bytes.splitlines does not, and a record with such a character is read back whole from its shard.'),
 ('escaped-alternative', 'evaluation', L, 'test_escaping_everything_makes_characters_and_bytes_the_same_and_the_lines_longer',
  'With every character that is not ASCII escaped, characters and bytes are the same for all nine lines, the line of the Japanese ticket has 137 bytes where it had 83, an escape is six plain characters, and both ways read back as the same records.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified_and_every_call_returns_new_lists',
  'No function changes the records, and every call of pack returns new lists.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that says the manifest has an entry for each of the 5 shards and got 0, and writes nothing to stderr.'),
 ('starter-catches-early-return', 'failure', L, 'test_starter_check_catches_a_version_that_returns_after_the_first_shard',
  'A version whose return stands inside the loop describes one shard, and is caught by the first check.'),
 ('starter-catches-names', 'failure', L, 'test_starter_check_catches_names_without_three_digits_or_counted_from_one',
  'Versions whose names have no leading zeros, or count from 1, are caught by the second check.'),
 ('starter-catches-characters', 'failure', L, 'test_starter_check_catches_a_size_in_characters',
  'A version that gives the size of a shard in characters, 118 where the bytes are 121, is caught by the third check.'),
 ('starter-catches-separator', 'failure', L, 'test_starter_check_catches_a_count_of_records_that_takes_the_newline_for_a_separator',
  'A version that counts one record more than there are newline bytes is caught by the third check.'),
 ('starter-catches-checksum', 'failure', L, 'test_starter_check_catches_a_checksum_that_is_cut_short_or_of_the_wrong_thing',
  'Versions whose checksum is cut to 12 characters, is the checksum of the name, is another kind of checksum, or is the checksum of the first shard for every shard are caught by the fourth check.'),
 ('two-step-version-reaches-output', 'correctness', L, 'test_a_version_that_counts_lines_and_feeds_the_hash_in_two_steps_also_prints_the_expected_output',
  'A version written another way, which counts the lines of a shard, pads the number with zfill, and feeds the hash with update, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-manifest', 'correctness', L, 'test_answer_describes_every_shard_by_name_records_bytes_and_checksum',
  'The answer gives each of the five shards its name, its records, its bytes, and the SHA-256 of its bytes as 64 lower-case characters, five different ones; it reproduces the two published test values of SHA-256, pads names to three digits or more so that they sort in order, and the practice file packs as the worked example does at every edge.'),
 ('changed-digit', 'evaluation', L, 'test_a_changed_digit_keeps_the_size_and_the_count_and_changes_the_checksum',
  'After one digit of an order number changes in a shard, one byte differs, the number of records and of bytes is the same, and the checksum is another one.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, and both carry the worked solution\'s limit, records, line_of, and pack unchanged.'),
 ('records-fixture', 'correctness', L, 'test_records_fixture_is_the_lesson_input_with_the_checksums_of_its_shards',
  'records.json, which the animation runs on, holds exactly the limit and the records that solution.py defines, and the checksums of the five shards, which are recomputed here.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: the size of every line in characters and in bytes, the shards as shipped and the shards measured in bytes with their ids and sizes, the record that is too big, how many shards are over the limit, and the manifest of the practice variation.'),
 ('random-whole-lines', 'correctness', M, 'test_random_records_are_packed_into_whole_lines_within_the_limit_with_nothing_lost',
  'For 1,500 seeded sets of random records, whose texts mix characters of one to four bytes with characters that JSON escapes and some that it does not, the shards are whole lines within the limit, together exactly the lines that fit, in order, with one newline byte for each record.'),
 ('random-groups', 'correctness', M, 'test_random_records_are_grouped_as_a_packer_that_sees_only_sizes_groups_them',
  'For 1,500 seeded sets of random records and limits the shards hold the records that a packer written another way, which sees only a list of sizes, puts together.'),
 ('random-plain-text', 'correctness', M, 'test_for_random_plain_text_the_shipped_packer_and_the_new_one_agree',
  'For 1,000 seeded sets of records of plain letters, digits, and spaces, 14,955 records in all, the shipped packer and the new one make the same shards.'),
 ('random-shipped', 'failure', M, 'test_what_shipped_is_never_over_the_limit_in_characters_and_may_be_in_bytes',
  'On 1,000 seeded sets of random records the shards of the shipped packer are never over the limit in characters, and 3,729 of its 4,516 shards are over it in bytes.'),
 ('random-manifest', 'correctness', M, 'test_the_manifest_of_random_shards_counts_their_lines_and_checks_their_bytes',
  'For 500 seeded sets of random records the manifest of the practice answer has for every shard its name, the number of its lines, its bytes, and the SHA-256 of its bytes, and its records add up with those reported to the records that went in.'),
 ('simulated-export', 'evaluation', M, 'test_the_simulated_export_has_20000_tickets_in_five_languages',
  'The simulated export has 20,000 tickets whose lines are 4,103,091 characters and 4,529,484 bytes: 1.00 bytes for a character in English, 1.04 to 1.06 in German, Spanish, and French, and 2.28 in Japanese.'),
 ('simulated-shipped', 'evaluation', M, 'test_as_shipped_62_of_63_shards_are_over_the_limit',
  'With a limit of 65,536 bytes the shipped packer makes 63 shards of which 62 are over the limit, the largest by 13.1%, while every one of them is within the limit in characters.'),
 ('simulated-bytes', 'evaluation', M, 'test_measured_in_bytes_70_shards_and_none_over_the_limit',
  'Measured in bytes the export is 70 shards, none over the limit, the largest 65,534 bytes, 99.8% full, with nothing lost and nothing too big.'),
 ('simulated-markets', 'evaluation', M, 'test_market_by_market_the_largest_shard_as_shipped_is_more_than_twice_the_limit',
  'When the same tickets arrive market by market, 34 of 63 shards are over the limit as shipped and the largest has 149,195 bytes, 127.7% over, while the new packer makes 70 shards within the limit.'),
 ('simulated-escaped', 'evaluation', M, 'test_escaping_everything_costs_18_percent_more_bytes_and_84_percent_for_japanese',
  'Escaping every character that is not ASCII makes the export 17.8% larger, and its Japanese tickets 84.2% larger.'),
 ('simulated-margin', 'evaluation', M, 'test_counting_characters_against_a_part_of_the_limit_is_safe_only_at_a_third',
  'Counting characters against 80% or half of the limit still leaves 5 or 8 shards over it when the tickets come market by market; against a third no shard is over, and there are 189 shards where 70 would do.'),
 ('simulated-fixed-count', 'evaluation', M, 'test_a_fixed_number_of_records_for_each_shard_is_over_the_limit_or_half_empty',
  'A fixed 289 records for each shard, which is what fits on average, puts 31 of 70 shards over the limit; a fixed 134, which is safe for the longest line of 487 bytes, makes 150 shards that are 46% full.'),
 ('lesson-numbers', 'evaluation', M, 'test_the_nine_tickets_of_the_lesson_in_numbers',
  'For the nine tickets of the lesson 3 of 5 shards are over the limit as shipped, one of them with 114 characters and 152 bytes, and 0 of 5 measured in bytes, with t6 reported.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'pack-shards-under-a-byte-limit',
 'track': 'data-pipelines',
 'language': 'python',
 'system': {
  'context': 'Orbit exports training records as JSON Lines, packed into shards for upload, and the store takes files of up to a fixed number of bytes. The packer that shipped measured a shard with len of its text, which counts characters. When tickets in French, German, Spanish, and Japanese came through, the shards were larger in bytes than they looked, and the upload refused them.',
  'request': 'A worked Python example of one action: pack(records, limit), which writes every record as a line of JSON, measures the line in the bytes it has when it is encoded, starts a new shard when the next line would not fit, never cuts a line, and reports a record whose line is over the limit by itself; beside pack_shipped, what shipped; with the exact output for nine tickets and one practice variation, manifest.',
  'inputs': [
   'RECORDS, written inline in solution.py: nine support tickets with an id and a text, in English, French, German, Spanish, and Japanese, one with an emoji and one with a long trace',
   'LIMIT, 150: the most bytes a shard may have, tiny so that the example fits on a page',
   'The practice variation adds nothing: it describes the shards that pack returns',
  ],
  'outputs': [
   'pack returns a list of shards as bytes, each of them whole lines and none over the limit, and a list of the ids of the records that are over the limit by themselves',
   'python solution.py prints the five shards as shipped with their sizes in characters and in bytes, three of them marked as over the limit, then the five shards measured in bytes, the record that is too big for any shard, t6, that 3 of 5 shards are over the limit as shipped and 0 of 5 measured in bytes, that the line of t4 has 47 characters and 83 bytes, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints for each of the five shards its name, its records, its bytes, and the start of its SHA-256 checksum, then that one changed digit leaves the records and the bytes of a shard as they were and changes its checksum, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network; nothing is written to disk, and the output is plain letters and digits whatever the terminal can show',
   'No shard is over the limit in bytes; every shard is whole lines; the shards joined together are exactly the lines of the records that fit, in their order; a new shard starts only when the next line would not fit; a line of exactly the limit fits; a record that does not fit by itself is reported by its id and is in no shard; the functions never modify their inputs',
   'What shipped is kept in the file, so that the two packers can be compared on the same records',
   'Ordinary Python only: str.encode and bytes.decode, len of text against len of bytes, bytes literals, a loop that closes a group and starts the next, continue, a tuple of two results, json.dumps with ensure_ascii and sort_keys, json.loads, bytes.splitlines, enumerate, f-string formats, and assert; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the five shards as shipped, the five shards measured in bytes, the record that is too big, the two closing lines, and OK',
   'For 1,500 seeded sets of random records with characters of one to four bytes the shards are whole lines within the limit and together exactly the lines that fit, in order, and they are grouped as a packer that sees only sizes groups them',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for nine wrong versions; a version written with a line count and a hash fed in two steps prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on a simulated export of 20,000 tickets in five languages with a limit of 65,536 bytes: 62 of 63 shards are over the limit as shipped, the largest by 13.1%, and by 127.7% when the tickets arrive market by market, where the new packer makes 70 shards and none is over',
  ],
 },
 'python': {'package': 'shard_packing', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/records.json', 'description': 'The limit and the nine records exactly as solution.py defines them, and the SHA-256 checksums of the five shards, which the animation shows and cannot work out in step with its drawing; a Python test pins the records to the files and recomputes the checksums.', 'sha256': sha('records.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'The size of every line in characters and in bytes, the shards as shipped and the shards measured in bytes with their ids, sizes, and whether they are over the limit, the record that is too big, the counts of shards over the limit, and the manifest of the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/ShardPackingViz.jsx',
  'description': 'A short animation of the worked example, about thirty-five seconds in all. Every line of JSON is a block as wide as its bytes, named with the id of its ticket. The dark part of a block is one byte for each character of the line, which is what the shipped packer counted, and the violet part is the further bytes of accented and Japanese characters and of the emoji. A dotted line marks the limit of 150 bytes. Five rows on top fill with the shards as shipped, line by line: t1 and t2; then t3 and t4, whose 114 characters fit and whose 152 bytes reach past the dotted line, with that part drawn in red; then t5; t6, which is 158 bytes by itself; and t7, t8, and t9, at 147 characters and 182 bytes. The size of each shard is written beside it in characters and in bytes, in red for the three that are over the limit. Five rows below then fill with the shards measured in bytes: t1 and t2; t3 alone, because t4 would not fit after it; t4 and t5; then t6 is shown in a row of its own as too big and reported; then t7 and t8; and t9. None of these rows reaches the dotted line. Lines at the bottom give the totals, 3 of 5 shards over the limit as shipped and 0 of 5 measured in bytes, and the last step shows one line of the manifest that the practice variation writes. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/shardPackingModel.js, a JavaScript port of line_of, pack_shipped, pack, and ids_in that runs on python/fixtures/records.json, counts characters as Python does and bytes with a UTF-8 encoder, and carries the checksums of the practice variation from that fixture. tests/pack-shards-under-a-byte-limit-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, that the port groups the records as a packer that sees only sizes does for eight limits and loses nothing, that lines arrive in the order of the records and a shard is measured only when its last line is in, that the blocks are as wide as the bytes of their lines, that red marks exactly the bytes beyond the limit and violet the bytes beyond one for each character, that the sizes of the shards over the limit are written in red, and that the captions carry the measured results in the numbers the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
