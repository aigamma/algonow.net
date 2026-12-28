"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/name-chunks-by-content-not-by-position')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_one_document_before_and_after_an_edit',
  'The input is one document of six different chunks before an edit and seven after it: one chunk is new, one was changed, every chunk below the new one has moved down one place, and five questions have their gold chunks at the first five places.'),
 ('python-constructs', 'correctness', L, 'test_a_hash_takes_bytes_and_gives_the_same_text_for_the_same_bytes',
  'A SHA-256 hash of the same bytes is the same 64 hexadecimal signs every time; a text has to be encoded to bytes first, or TypeError is raised; a slice takes the first signs; enumerate gives each item with its place, from zero or from another start; in asks a dictionary for a key; and a function is handed over as a value.'),
 ('shipped-by-place', 'failure', L, 'test_what_shipped_names_a_chunk_by_its_place',
  'id_shipped is the document and the place whatever the text is; after the edit, five of the six ids hold another text than before.'),
 ('id-by-content', 'correctness', L, 'test_id_by_content_depends_on_the_document_and_the_words_and_on_nothing_else',
  'id_by_content gives the six ids of the lesson, the same for any place and any spaces or line breaks, another for another document, for a missing full stop, for a small letter, and for a split word; it equals an id made another way, with the words fed to the hash one at a time; and it is the document, a stroke, and twelve signs.'),
 ('index', 'correctness', L, 'test_index_is_a_dictionary_from_each_id_to_its_text',
  'index gives a dictionary from each id to its text, of six entries before the edit and seven after it; five ids by content are in both versions, those of the five texts that did not change.'),
 ('check', 'correctness', L, 'test_check_says_same_text_another_text_or_gone',
  'check says same text when the id holds the text, another text when it holds something else, and gone when the id is not in the new index.'),
 ('review', 'correctness', L, 'test_review_gives_the_gold_id_of_each_question_and_what_it_points_at',
  'review gives, by place, one gold id at the same text and four at another text, and by content four at the same text and one gone, each verdict the one that a search for the text itself gives; without an edit both ways are right; and a place past the end of a shorter document is gone.'),
 ('count', 'correctness', L, 'test_count_counts_the_rows_with_one_status',
  'count gives the number of rows with one status: 1, 4, and 0 by place, and 4, 0, and 1 by content.'),
 ('limits', 'failure', L, 'test_the_rule_has_its_limits',
  'Two chunks with the same text in one document have one id, so the index holds two chunks of three; the smallest correction of a text makes a new id, so its gold id is gone; and twelve signs of the hash are 48 bits.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions do not change the chunks or the questions, and every call of index builds a new dictionary.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that says two chunks with the same text got one id, and writes nothing to stderr; as shipped, ids gives every chunk the id of its text.'),
 ('starter-catches-first-numbered', 'failure', L, 'test_starter_check_catches_a_version_that_numbers_the_first_chunk_as_well',
  'A version that gives the first chunk with a text a number as well is caught by the second check, since every id that is in use would change.'),
 ('starter-catches-always-two', 'failure', L, 'test_starter_check_catches_a_version_that_gives_every_later_chunk_the_same_number',
  'A version that gives every later chunk the number two is caught by the third check, where the second and the third chunk with a text collide.'),
 ('starter-catches-raw-text', 'failure', L, 'test_starter_check_catches_a_version_that_counts_texts_as_they_are_written',
  'A version that counts the texts as they are written passes the first three checks and is caught by the last, with two texts of the same words and other spaces.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, which counts the earlier chunks with the same id in a list, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-numbers', 'correctness', L, 'test_answer_gives_a_later_chunk_with_the_same_text_its_number',
  'The answer gives six different ids for six chunks where the text alone gives four: the first chunk with a text keeps the plain id, the second ends in -2 and the third in -3; each text has its own count, the count starts again in every document, and a document without a repeated text has the ids of the worked example.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, both carry the id_by_content of the worked solution, and the starter gives every chunk the id of its text.'),
 ('chunks-fixture', 'correctness', L, 'test_chunks_fixture_is_the_lesson_input_with_the_hash_of_every_text',
  'chunks.json, which the animation runs on, holds exactly the document, the chunks before and after, the questions, and the chunks of the practice variation that the files define, with the twelve signs that id_by_content gives for each of the nine different texts.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: the chunks before and after, where each chunk went, the id of each gold chunk both ways with what it points at and at which place, the totals, and the practice variation.'),
 ('random-texts', 'correctness', M, 'test_the_id_of_a_text_does_not_depend_on_its_spaces_or_its_place',
  'For 5,000 seeded texts written with random spaces, tabs, and line breaks, at random places, the id is that of the plain text and that of the hash fed word by word; the 3,668 different texts have 3,668 different ids.'),
 ('random-repeats', 'correctness', M, 'test_ids_with_numbers_are_all_different_and_the_first_of_a_text_is_plain',
  'For 2,000 seeded documents made of a few short texts, in which 2,757 chunks repeat an earlier text, the practice answer gives every chunk an id of its own, the plain id for the first chunk with a text and the plain id with its number for a later one.'),
 ('simulated-documents', 'evaluation', M, 'test_the_documents_are_200_of_which_154_were_edited',
  'The measurement is 200 seeded documents with 6,062 chunks before the edits and 6,130 after them; 154 documents were edited; and each of the 4,000 verdicts is the one that a search for the text gives.'),
 ('simulated-by-place', 'evaluation', M, 'test_by_place_724_gold_ids_point_at_another_text',
  'By place, of 2,000 gold ids, 1,265 point at the same text after the edits, 724 at another text, and 11 at nothing.'),
 ('simulated-by-content', 'evaluation', M, 'test_by_content_no_gold_id_points_at_another_text',
  'By content, 1,916 gold ids point at the same text and 84 are gone, none points at another text, and the 6,062 chunks have 6,062 different ids.'),
 ('short-hash', 'evaluation', M, 'test_a_hash_that_is_cut_too_short_gives_two_texts_one_id',
  'Among 200,000 seeded texts, a hash cut to four signs repeats an earlier one 137,635 times, cut to six 1,219 times, cut to eight 3 times, and cut to twelve never.'),
 ('lesson-numbers', 'evaluation', M, 'test_the_five_questions_of_the_lesson_in_numbers',
  'For the five questions of the lesson: by place one gold id at the same text and four at another; by content four at the same text and one gone; five ids are in both versions of the document.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'name-chunks-by-content-not-by-position',
 'track': 'rag',
 'language': 'python',
 'system': {
  'context': 'Orbit\'s retrieval evaluation names the right chunk for each question by its id, and the id was the name of the document and the place of the chunk in it. Then one sentence was added near the top of the handbook. Every chunk below it moved down one place, and four of five gold ids pointed at another text. The evaluation reported that retrieval had collapsed, and nothing in retrieval had changed.',
  'request': 'A worked Python example of one action: id_by_content(document, place, text), which makes the id of a chunk from its document and the start of a hash of its own text with single spaces; with index, which maps each id to its text, check, which says what an id points at after an edit (the same text, another text, or nothing), and review, which does that for the gold chunk of every question; beside id_shipped, what shipped; with the exact output for one document before and after an edit and one practice variation, a number for a text that stands more than once.',
  'inputs': [
   'DOCUMENT, BEFORE, and AFTER, written inline in solution.py: the name of a document and its chunks before and after an edit that adds one sentence and changes one',
   'GOLD: five questions, each with the place of its gold chunk before the edit',
   'The practice variation has CHUNKS, six chunks in which one sentence stands three times',
  ],
  'outputs': [
   'id_shipped and id_by_content return an id; index returns a dictionary from id to text; check returns same text, another text, or gone; review returns a list of (gold id, status) pairs; count returns a number',
   'python solution.py prints the five questions with their gold chunks, a row for each with its id by place and its id by content and what each points at after the edit, the totals (as shipped 1 same text, 4 another text, 0 gone; by content 4 same text, 0 another text, 1 gone), and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints that six chunks have 4 different ids without the change and 6 with it, the six ids with their texts, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'The id by content depends on the document and the words of the text only: not on the place, and not on spaces or line breaks; the hash is hashlib\'s, which is the same in every run, and not the built-in hash',
   'What shipped is kept in the file, with the same three values as the new id function, so that either can be handed to index and review',
   'Ordinary Python only: import, encode, hashlib.sha256 with hexdigest, a slice, split and join, enumerate, a function handed over as a value, in on a dictionary, an early return, f-string widths, and assert; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the questions, the row for each, the two totals, and OK',
   'Every id equals one made another way, with the words fed to the hash one at a time, and every verdict is the one that a search for the text itself gives, for the lesson and for 200 seeded documents',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for three wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on 200 seeded documents with 2,000 gold chunks: by place 724 gold ids point at another text after the edits; by content none does, 1,916 are found, and 84 are named as gone',
  ],
 },
 'python': {'package': 'chunk_ids', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/chunks.json', 'description': 'The document, its chunks before and after the edit, the questions, and the chunks of the practice variation exactly as the files define them, with the twelve signs of the hash of every text, written by the Python run; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('chunks.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'The chunks before and after the edit, where each chunk went, the id of each gold chunk both ways with what it points at and at which place, the totals, and the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/ChunkIdsViz.jsx',
  'description': 'A short animation of the worked example, about thirty-one seconds in all. The six chunks of the handbook before the edit appear as boxes in a column on the left, five of them with the number of their question. The seven chunks after the edit appear in a column on the right, and the two boxes whose text was not there before get a violet edge. Then an arrow is drawn from each gold chunk straight across to the box at the same place: green for the first, which holds the same text, and red for the other four, which hold another text. Then an arrow is drawn from each gold chunk to the box that holds the same text now: straight for the first, and slanting down one place for three, all green. The gold chunk whose text was changed gets a short white line that ends in the word gone. Lines at the bottom give the totals by place and by content, and the result of the practice variation. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/chunkIdsModel.js, a JavaScript port of id_shipped, id_by_content, index, check, review, count, and the practice answer\'s ids, that runs on python/fixtures/chunks.json. A browser has no hash that answers at once, so the twelve signs of each text come from the fixture, where the Python run wrote them and a Python test pins them to the real function. tests/name-chunks-by-content-not-by-position-viz.test.mjs asserts that the trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, that each verdict is the one that looking for the text itself gives, that every arrow by place runs to the same row and is green only where that row holds the same text, that every arrow by content ends at the box with the same text, that the changed chunk has the line and the word gone and no arrow, that the chunks stand in their columns with the numbers of the questions and an edge on each new text, that each step comes after the one before, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
