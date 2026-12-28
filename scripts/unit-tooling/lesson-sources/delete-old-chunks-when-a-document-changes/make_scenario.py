"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/delete-old-chunks-when-a-document-changes')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_three_documents_before_and_two_now',
  'The input is three documents of the night before and two of today: the refund policy went from five chunks to three and its window from 60 days to 30, exports got one chunk more, and trials was taken down.'),
 ('python-constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'A dictionary cannot be changed while a loop walks over it, and sorted gives a list of its own; rsplit with 1 cuts at the last # sign only; enumerate can count from 1; += makes a list longer; & gives what two sets share; pairs sort by their first part and then by their second.'),
 ('chunk-names', 'correctness', L, 'test_a_chunk_is_filed_under_its_document_and_its_place',
  'chunk_id joins a document and a place with a # sign, and document_of cuts a name at its last # sign, so a document may hold a # sign in its own name.'),
 ('shipped-leaves-old', 'failure', L, 'test_as_shipped_a_shorter_document_leaves_its_old_chunks_in_the_index',
  'As shipped the three chunks of today are written over the first three, and the fourth and fifth of the night before stay: the index says 30 days and 60 days.'),
 ('write', 'evaluation', L, 'test_write_removes_the_chunks_that_the_index_holds_for_the_document_and_the_new_text_does_not_have',
  'write removes and returns the fourth and fifth chunk; the same text again and a longer text remove nothing; names with gaps are all removed; a document called ab is not a part of a; a document with no text loses all its chunks.'),
 ('nightly', 'evaluation', L, 'test_nightly_as_shipped_removes_nothing_and_by_the_rule_removes_four_chunks',
  'On the second night the rule removes two chunks of refunds and both chunks of trials; a night with the same documents removes nothing; a night with no document removes every chunk.'),
 ('rule-is-a-new-start', 'evaluation', L, 'test_the_index_by_the_rule_is_the_index_that_a_new_start_would_give',
  'With the rule the index holds what the documents of today hold, as if built from nothing; as shipped it holds four chunks more.'),
 ('found', 'failure', L, 'test_found_gives_the_chunks_that_share_the_most_words_with_the_question',
  'As shipped the two best chunks for the question give two refund windows, 30 days and 60 days; with the rule the second is a chunk of today; equal chunks come in the order of their names.'),
 ('inputs', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions leave the documents of both nights as they are, and found leaves the index as it is.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that says how many chunks of the unread document were removed, and writes nothing to stderr.'),
 ('starter-catches-empty', 'failure', L, 'test_starter_check_catches_a_version_that_takes_an_empty_page_for_one_that_could_not_be_read',
  'A version with not chunks in place of is None keeps the chunks of a page that has no text, and is caught by the second check.'),
 ('starter-catches-taken-down', 'failure', L, 'test_starter_check_catches_a_version_that_takes_an_unread_document_for_one_that_was_taken_down',
  'A version that removes the chunks of an unread document with those of the documents that were taken down is caught by the first check.'),
 ('starter-catches-nothing-down', 'failure', L, 'test_starter_check_catches_a_version_that_takes_nothing_down',
  'A version that never removes the chunks of a document that is no longer listed is caught by the third check.'),
 ('starter-catches-untold', 'failure', L, 'test_starter_check_catches_a_version_that_does_not_say_what_could_not_be_read',
  'A version that keeps the chunks and names no unread document is caught by the fourth check.'),
 ('starter-catches-all-told', 'failure', L, 'test_starter_check_catches_a_version_that_names_every_document_as_unread',
  'A version that names every document as unread is caught by the fourth check.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version that walks the documents in the order of their names and tests with is not None prints expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py run alone exits 0 and prints expected-practice-output.txt byte for byte.'),
 ('answer-unread', 'evaluation', L, 'test_answer_keeps_the_chunks_of_a_document_that_could_not_be_read',
  'The answer removes six chunks and keeps the two of the unread document; a second night like it removes nothing more; a night in which no document can be read changes nothing.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'practice_answer.py and starter.py are the same file outside the marked region, and both have chunk_id, document_of, and write of the worked example.'),
 ('documents-fixture', 'correctness', L, 'test_documents_fixture_is_the_lesson_input',
  'python/fixtures/documents.json is the documents of both nights and the question of the lesson files, with the index and the documents of the practice variation.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'python/fixtures/expected-trace.json is what the lesson files do: the names in the index after the night before, as shipped, and by the rule, what was removed, what the question finds in each, and what both versions of the practice variation do.'),
 ('seeded-collection', 'correctness', M, 'test_the_collection_is_200_documents_at_the_start_and_fewer_after_a_year_of_edits',
  'The seeded collection has 200 documents with 878 chunks at the start and 135 with 471 after 52 weeks and 826 edits; the same seed gives the same collection.'),
 ('seeded-shipped', 'failure', M, 'test_as_shipped_769_of_the_1240_chunks_in_the_index_are_from_text_that_is_gone',
  'After a year the index as shipped holds 1,240 chunks, 769 of them from text that is gone: 487 of documents that were taken down and 282 of documents that got shorter. Their number fell in only 3 of the 52 weeks.'),
 ('seeded-rule', 'evaluation', M, 'test_with_the_rule_the_index_holds_every_week_what_the_documents_hold_and_nothing_else',
  'With the rule the index holds the chunks of the documents and nothing else in every one of the 53 weeks, and equals an index built from nothing.'),
 ('seeded-search', 'failure', M, 'test_as_shipped_239_of_300_searches_have_a_chunk_of_old_text_in_their_top_three',
  'Of 300 seeded questions 239 get at least one chunk of old text in their top three as shipped, and none with the rule.'),
 ('seeded-cost', 'evaluation', M, 'test_building_the_index_anew_every_week_writes_eight_times_the_chunks',
  'A new index every week writes 32,948 chunks in the year, where the documents that changed have 4,034; the rule as the file has it reads 5.3 million names of the index.'),
 ('seeded-outage', 'failure', M, 'test_a_night_in_which_the_source_lists_no_document_removes_every_chunk',
  'A night in which the source lists no document removes all 471 chunks by the rule, where what shipped would have kept its 1,240.'),
 ('seeded-unread', 'evaluation', M, 'test_a_night_in_which_eleven_documents_cannot_be_read_costs_their_chunks_as_the_practice_file_ships',
  'When eleven documents with 34 chunks cannot be read, the practice file as shipped removes the 34 chunks, and its answer keeps them and names the eleven.'),
 ('seeded-other-seed', 'evaluation', M, 'test_another_seeded_collection_tells_the_same_story',
  'Another seeded collection: 459 chunks in the documents, 1,249 in the index as shipped, and 260 of 300 questions with a chunk of old text.'),
 ('seeded-any-night', 'correctness', M, 'test_after_a_night_by_the_rule_the_index_is_the_documents_whatever_it_was_before',
  'For 300 seeded pairs of nights the index after a night by the rule is exactly the documents of that night, and what was removed is what the index held beyond them.'),
 ('seeded-found', 'correctness', M, 'test_found_gives_no_more_than_was_asked_for_and_the_most_shared_words_first',
  'On 200 seeded indexes found gives no more chunks than were asked for, the most shared words first, and equal ones in the order of their names.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'delete-old-chunks-when-a-document-changes',
 'track': 'rag',
 'language': 'python',
 'system': {
  'context': 'Orbit\'s assistant answers from an index of chunks, each filed under the name of its document and its place in it. A nightly job writes the chunks of every document that changed and removes nothing. The refund policy was cut from five chunks to three, so the old fourth and fifth stayed in the index, and the assistant went on reading a refund window that the policy no longer has.',
  'request': 'A worked Python example of one action: write, which removes every chunk that the index holds for a document and the new text does not have before it writes the chunks of today, and nightly, which also removes the chunks of a document that was taken down. With the write that shipped beside it, the exact output for the documents of two nights and one question, and one practice variation for a document that could not be read.',
  'inputs': [
   'BEFORE, NOW, and QUESTION, written inline in solution.py: three documents of the night before as lists of chunks, two of them as they are today, and one question about the refund window',
   'No vector store and no network: the index is a dictionary from the name of a chunk to its text, and the search counts shared words',
  ],
  'outputs': [
   'chunk_id returns the name of a chunk; document_of returns the document of a name; write_as_shipped and write each bring one document into the index, and write returns the names it removed; nightly returns the names removed in a night; found returns the chunks that share the most words with a question',
   'python solution.py prints the size of the index as shipped with the chunks of old text, the two chunks found for the question, the chunks removed by the rule, the size of the index and the chunks found then, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the chunks removed, the document that could not be read with the chunks it keeps, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'When a document is written again, every chunk that the index holds for it and the new text does not have is removed; when a document is taken down, all its chunks are removed; what was removed is returned',
   'What shipped is in the file as write_as_shipped, on the same documents',
   'Ordinary Python only: a name made with an f-string, rsplit from the right, enumerate with a start, collect first and then del, += on a list, sets and &, pairs that sort, a slice, and assert with a message; no classes, regular expressions, or comprehensions',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: 10 chunks as shipped with 4 from text that is gone and both refund windows found, and 6 chunks with the rule',
   'After a night by the rule the index is exactly the documents of that night for seeded pairs of nights, also when names have gaps or one name begins like another',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for five wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'On a seeded collection that is edited for a year the index as shipped holds 769 chunks of old text among 1,240 and 239 of 300 questions get one in their top three, and with the rule none; the limits are measured too: a night with no document listed removes all 471 chunks, and a new index every week writes eight times the chunks of the documents that changed',
  ],
 },
 'python': {'package': 'chunk_sync', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/documents.json', 'description': 'The documents of the night before and of today and the question exactly as the files define them, with the index and the documents of tonight of the practice variation; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('documents.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'The names in the index after the night before, as shipped, and by the rule, the names that the rule removed, the two chunks that the question finds in each index, and what both versions of the practice variation remove and report, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/ChunkSyncViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. Two lists have a row for each chunk: its name and its text. The left list is the index as it shipped: the nine chunks of the night before come first, and then the chunks of tonight are written over them. The fourth and fifth chunk of refunds and both chunks of trials stay and turn red, because they are from text that is gone. A mark stands before the two chunks that the question finds, and one of them is red. The right list is the index with the rule: the same six chunks of today, and the word removed in the four other rows. Three lines give the results, and a last line the practice variation.',
  'correctness': 'The animation is driven by visuals/chunkSyncModel.js, a JavaScript port of chunk_id, document_of, write_as_shipped, write, nightly, and found, and of both versions of nightly of the practice variation, that really keeps both indexes of python/fixtures/documents.json. tests/delete-old-chunks-when-a-document-changes-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the Python suite derives from the lesson files, checks the port on seeded documents against indexes built another way, and checks what is drawn at every sampled moment.',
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
assert all(v['check'] in {c['id'] for c in doc['checks']} for v in doc['visuals']), 'each visual cites a declared check'
assert doc['visuals'][0]['check'] == 'trace-fixture'
text = json.dumps(doc, indent=1, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
(root / 'scenario.json').write_bytes(text.encode('utf-8'))
print('scenario.json written:', len(doc['checks']), 'checks of', len(tests), 'tests')
