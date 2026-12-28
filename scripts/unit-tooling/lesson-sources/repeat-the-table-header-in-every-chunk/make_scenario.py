"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/repeat-the-table-header-in-every-chunk')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_a_table_of_seven_rows_under_a_header_of_two_lines',
  'The input is a table of nine lines of equal length: the names plan, seats, gigabytes, and euros, a rule under them, and seven rows, with a chunk size of four lines.'),
 ('python-constructs', 'correctness', L, 'test_a_range_with_a_step_and_a_slice_past_the_end_cut_a_list_into_pieces',
  'A range with a step gives the places where the pieces begin; a slice that runs past the end gives what is there and no error; a list plus a list is a new list; join puts a line break between lines; split at a bar and strip give the cells of a row; and a ValueError carries its message.'),
 ('shipped-by-lines', 'failure', L, 'test_what_shipped_cuts_the_lines_into_chunks_of_a_fixed_size',
  'by_lines gives chunks of four, four, and one line for the table, one chunk for a size of nine or more, and no chunk for no lines; for sizes from 1 to 11 it equals chunks made another way and holds every line once and in its order.'),
 ('with-header', 'correctness', L, 'test_with_header_begins_every_chunk_with_the_header_and_loses_no_row',
  'with_header gives four chunks of the header and two rows, two, two, and one; one chunk for a table that fits; no chunk for a table without rows; for sizes from 3 to 13 it equals chunks made another way, holds every row once and in its order, and no chunk is too long or a header alone.'),
 ('no-room', 'failure', L, 'test_with_header_refuses_a_size_that_has_no_room_for_a_row',
  'A size of two lines or fewer has no room for a row under the header, and with_header raises a ValueError that says so; three lines are enough.'),
 ('chunk-of', 'correctness', L, 'test_name_of_and_chunk_of_find_the_chunk_that_holds_a_row',
  'name_of gives the first cell of a row and an empty name for a line that is no row; chunk_of gives the chunk of Team each way, and None for a name that no row has, for a number of a row, and for a part of a name.'),
 ('readable', 'correctness', L, 'test_readable_counts_the_rows_in_a_chunk_that_begins_with_the_header',
  'readable gives 2 by lines and 7 with the header; by lines it is the rows of the first chunk only, for sizes from 1 to 11, and with the header all seven at every size.'),
 ('shipped-five-of-seven', 'failure', L, 'test_as_shipped_five_of_the_seven_rows_are_in_a_chunk_without_the_header',
  'As shipped two of the three chunks have no header: the rows of Team, Business, Scale, Campus, and Enterprise, five of seven.'),
 ('price', 'correctness', L, 'test_the_price_is_the_header_written_once_for_each_chunk',
  'With the header there are four chunks where there were three, and 15 lines where there were 9: the two lines of the header three more times.'),
 ('limits', 'failure', L, 'test_the_rule_has_its_limits',
  'With two lines of prose before the table the header is the end of a chunk as shipped and no row is with it; with_header has to be given the table alone, or it takes the prose for the header; and a chunk is counted in lines, so a table with forty columns still gives a long chunk.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions do not change the list of lines, and the chunks they return are new lists.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that names the chunk without the caption, and writes nothing to stderr; as shipped the caption is on the first chunk only, and that chunk has six lines where five are allowed.'),
 ('starter-catches-caption-at-end', 'failure', L, 'test_starter_check_catches_a_version_that_puts_the_caption_at_the_end',
  'A version that puts the caption at the end of every chunk is caught by the first check.'),
 ('starter-catches-no-room', 'failure', L, 'test_starter_check_catches_a_version_that_leaves_no_room_for_the_caption',
  'A version that puts the caption on chunks of the full size makes a chunk of six lines, and the second check catches it.'),
 ('starter-catches-lost-row', 'failure', L, 'test_starter_check_catches_a_version_that_steps_over_a_row',
  'A version that takes two rows and steps over three loses a row, and the last check catches it.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, with a while loop of its own, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-with-caption', 'correctness', L, 'test_answer_begins_every_chunk_with_the_caption_and_the_header',
  'The answer gives four chunks of the caption, the header, and two rows, two, two, and one; for sizes from 4 to 13 it equals chunks made another way, holds every row once, and no chunk is too long; a size of three lines or fewer raises a ValueError.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, both carry the table, with_header, and the two functions that find a row of the worked example, and the starter puts the caption on the first chunk only.'),
 ('table-fixture', 'correctness', L, 'test_table_fixture_is_the_lesson_input',
  'table.json, which the animation runs on, holds exactly the table, the size, and the lines of the header that solution.py defines, and the caption and the size of the practice file.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: the chunks each way as the places of their lines, the chunk of Team, the rows that can be read, the lines in all, and the practice variation as answered and as shipped.'),
 ('simulated-tables', 'evaluation', M, 'test_the_tables_are_400_seeded_tables_with_7647_rows',
  'The measurement is 400 seeded tables with 7,647 rows in all, of three to six columns and three to 117 rows; 146 of them fit in one chunk of eight lines.'),
 ('simulated-oracle', 'correctness', M, 'test_both_chunkers_are_the_ones_made_another_way_on_every_table',
  'On every one of the 400 tables both ways equal chunks made another way, and with the header every row is there once, under the header, in a chunk of at most eight lines.'),
 ('simulated-shipped', 'evaluation', M, 'test_by_lines_two_rows_in_seven_are_in_a_chunk_with_the_header',
  'By lines 2,176 of 7,647 rows are in a chunk with the header, in 1,204 chunks; only in the 146 tables that fit in one chunk is every row.'),
 ('simulated-header', 'evaluation', M, 'test_with_the_header_every_row_is_and_the_text_is_a_quarter_longer',
  'With the header all 7,647 rows are, in 1,425 chunks, with 10,497 lines where there were 8,447 and 501,632 characters where there were 404,188.'),
 ('simulated-questions', 'evaluation', M, 'test_a_question_about_one_cell_finds_a_chunk_that_can_be_read',
  'Of 2,000 seeded questions about one row of a table drawn at random, 1,182 find a chunk that also holds the names of the columns as shipped, and all 2,000 with the header.'),
 ('simulated-prose', 'evaluation', M, 'test_prose_before_the_table_moves_the_cuts_and_can_part_the_header_from_every_row',
  'With up to seven lines of prose before each table, 1,051 of 7,647 rows are in a chunk with their header as shipped, and on 100 of the 400 pages no row is.'),
 ('simulated-sizes', 'evaluation', M, 'test_the_size_of_a_chunk_trades_rows_without_a_header_for_headers_written_again',
  'In chunks of 4, 8, 16, and 32 lines, 800, 2,176, 3,932, and 5,683 rows can be read as shipped, and the header costs 83, 24, 9, and 2 in 100 more text.'),
 ('simulated-rivals', 'evaluation', M, 'test_two_rivals_the_whole_table_as_one_chunk_and_each_row_as_a_sentence',
  '254 of the 400 tables have more than eight lines, the longest 119. Each row as a sentence with the names of its columns takes 472,340 characters: 17 in 100 more than the tables, and 6 in 100 less than the header in chunks of eight lines.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'repeat-the-table-header-in-every-chunk',
 'track': 'rag',
 'language': 'python',
 'system': {
  'context': 'Orbit\'s help center has a table of its plans. The chunker that shipped cuts every page into chunks of four lines. So the first chunk of the table has the header, and the chunks after it have rows only: a name and three numbers, and nothing that says which number is the seats and which is the price. A question about the Team plan finds such a chunk, and the model has to guess.',
  'request': 'A worked Python example of one action: with_header(lines, size), which cuts a table into chunks that each begin with its header and have at most size lines in all, with every row in one chunk; with chunk_of, which finds the chunk of a row, and readable, which counts the rows in a chunk with the header; beside by_lines, which is what shipped; with the exact output for a table of seven rows and one practice variation, which puts a caption on every chunk as well.',
  'inputs': [
   'TABLE, SIZE, and HEAD, written inline in solution.py: a table of seven rows as nine lines, a chunk size of four lines, and a header of two lines',
   'The practice variation adds CAPTION, a line that says what the numbers of the table are, and has a chunk size of five lines',
  ],
  'outputs': [
   'by_lines and with_header return a list of chunks, each a new list of lines; chunk_of returns one of the chunks or None; readable returns a count',
   'python solution.py prints the chunk that holds the row of Team each way, then how many rows are in a chunk that says what the columns are, the price in lines, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the chunk of Team with its caption, how many chunks begin with the caption, the length of the longest, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network; no model is called',
   'Every chunk of a table begins with the header and is no longer than the size; every row is in one chunk, whole, and in its order; a size with no room for a row is refused with a ValueError; the functions never modify their inputs',
   'What shipped is kept in the file, so that the two ways can be compared on the same table',
   'Ordinary Python only: a list of lines, range with a step, a slice that runs past the end, two names set from two slices, a list plus a list, raise ValueError, split and strip for the cells of a row, a conditional expression, return inside two loops with None for nothing found, join with a line break, assert inside a loop, and assert with a message; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the chunk of Team each way, the two counts, the price, and OK',
   'Every list of chunks equals one made another way, for the lesson at many sizes and for 400 seeded tables, with no row lost, written twice, or cut',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for three wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on the seeded tables: 2,176 of 7,647 rows are in a chunk with their header by lines, and all of them with the header, for 24 in 100 more text',
  ],
 },
 'python': {'package': 'table_chunks', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/table.json', 'description': 'The table, the size of a chunk, and the lines of the header exactly as solution.py defines them, and the caption and the size of the practice file; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('table.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'The chunks each way as the places of their lines, the chunk of Team, the rows that can be read, the lines in all, and the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/TableChunksViz.jsx',
  'description': 'A short animation of the worked example, about thirty-one seconds in all. On the left the table comes in as nine lines, and then it comes apart into the three chunks that shipped, each a card with its lines. A strip at the left of a card is green when the chunk begins with the header and red when it does not: two of the three are red, with a note that says no header. The row of Team turns violet, with three numbers and a note that asks which is the seats. On the right the four chunks with the header come in one after the other, each under the names of the columns, with green strips, and beside the same row a note says seats: 25. Lines at the bottom give both results and the result of the practice variation. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/tableChunksModel.js, a JavaScript port of by_lines, with_header, name_of, chunk_of, and readable, and of the with_caption of the practice answer and of the practice file as shipped, that runs on python/fixtures/table.json. tests/repeat-the-table-header-in-every-chunk-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, and that for the lesson and 120 seeded tables at eight sizes the chunks equal ones made another way with no row lost. The test also asserts that the left column holds every line of the table once in the card of its chunk, that a strip is green exactly where a card begins with the header, that the right column holds the header four times and each row once and in its order, that the violet row stands in a card with a red strip and no header on the left and under the names of its columns on the right, that the note on the right reads the cell under seats, that the cards come apart and come in in order, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
