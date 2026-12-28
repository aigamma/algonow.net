"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/show-chosen-chunks-in-reading-order')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_seven_chunks_of_three_documents',
  'The input is seven chunks of three documents, each with its document, its place, a score of its own, and a text; four go into the prompt; the chunk with the highest score is the last step of the guide.'),
 ('python-constructs', 'correctness', L, 'test_a_pair_as_a_sort_key_orders_by_its_first_item_and_then_by_its_second',
  'Pairs are compared by their first items, and by their second items only when the first are equal; a key with a minus sign puts the highest first, and equal keys keep their order; enumerate counts from 0; sorted gives a new list; and a slice past the end is the whole list.'),
 ('shipped-best-first', 'failure', L, 'test_what_shipped_lists_the_best_chunks_best_first',
  'by_score gives guide 4, guide 1, faq 2, and guide 3 for four chunks; nothing for a k of 0 and all seven for a k past the end; chunks with the same score keep the order in which they came; the scores are the k largest for every k.'),
 ('reading-order', 'correctness', L, 'test_in_reading_order_puts_the_chunks_of_a_document_in_the_order_of_their_places',
  'in_reading_order gives guide 1, guide 3, guide 4, and faq 2; equal to a listing made with a group for each document, for every number of chosen chunks.'),
 ('document-order', 'correctness', L, 'test_the_document_of_the_best_chunk_comes_first_and_the_others_follow_in_the_order_of_their_best_chunk',
  'With three documents, each stands where its best chunk stood in the list, and the document of the best chunk comes first, whichever way the list is turned.'),
 ('same-chunks', 'correctness', L, 'test_the_rule_shows_the_same_chunks_and_changes_only_their_order',
  'The rule shows the same four chunks in another order, leaves a listing in reading order as it is, and keeps the order of the scores when every chunk comes from another document.'),
 ('places', 'correctness', L, 'test_places_gives_the_places_of_one_document_in_the_order_of_a_listing',
  'places gives 4, 1, 3 for the guide as shipped and 1, 3, 4 by the rule, and an empty list for a document that is not shown.'),
 ('shipped-last-step-first', 'failure', L, 'test_as_shipped_the_last_step_of_the_guide_comes_first',
  'As shipped the listing begins with delete the data of the old workspace, two pairs of steps stand the wrong way round, and a chunk of the questions page stands between two steps; by the rule no pair is out of order.'),
 ('output-listings', 'correctness', L, 'test_the_listings_in_the_output_are_the_ones_made_another_way',
  'Both printed listings equal the ones made another way, line for line, and the two lines of the result are the ones the page quotes.'),
 ('limits', 'failure', L, 'test_the_rule_has_its_limits',
  'By the rule the best chunk stands third, step 2 of the guide stays missing and nothing says so, two chunks with the same place keep the order of their scores, and a weak chunk of the first document stands before a strong chunk of the second.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions change neither the list of chunks nor the list of the chosen chunks.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that shows the lines it got, and writes nothing to stderr; as shipped the texts follow each other and nothing says that a step is missing.'),
 ('starter-catches-late-gap', 'failure', L, 'test_starter_check_catches_a_version_that_marks_the_gap_after_the_later_chunk',
  'A version that adds the gap after the later chunk puts it one line too low, and the first check catches it.'),
 ('starter-catches-every-pair', 'failure', L, 'test_starter_check_catches_a_version_that_marks_a_gap_between_any_two_chunks_of_a_document',
  'A version that marks a gap between any two chunks of a document marks places 3 and 4, which follow each other, and the second check catches it.'),
 ('starter-catches-no-document', 'failure', L, 'test_starter_check_catches_a_version_that_compares_the_places_and_forgets_the_document',
  'A version that compares the places without the document marks a gap where another document begins, and the last check catches it.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, with a loop over the numbers of the lines and the line before taken apart, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-gaps', 'correctness', L, 'test_answer_marks_a_gap_only_between_two_chunks_of_one_document_with_a_place_missing',
  'The answer marks one gap between places 1 and 3 of the guide; several places that are missing make one gap; a document that begins at place 2 gets none in front; equal to a listing made another way.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, the starter gives the texts one after another, and both carry the four chosen chunks of the worked example in reading order.'),
 ('chunks-fixture', 'correctness', L, 'test_chunks_fixture_is_the_lesson_input',
  'chunks.json, which the animation runs on, holds exactly the question, the chunks, and the number of chunks shown that solution.py defines, and the listing and the gap text of the practice file.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: the seven chunks, the four chosen as shipped, the same four by the rule, the places of the steps of the first document in both, and the practice variation as answered and as shipped.'),
 ('seeded-questions', 'evaluation', M, 'test_the_questions_are_1000_seeded_lists_of_48_chunks_with_a_run_of_steps',
  'The measurement is 1,000 seeded questions over 6 documents of 8 chunks: the four best chunks come from one document in 307 questions and from two in 693.'),
 ('seeded-oracle', 'correctness', M, 'test_on_the_seeded_questions_the_listing_is_the_one_made_another_way',
  'For 2, 4, and 8 chunks shown, the chosen chunks have the highest scores and every listing in reading order equals one made with a group for each document.'),
 ('seeded-shipped', 'evaluation', M, 'test_as_shipped_the_steps_of_a_document_are_out_of_order_in_most_questions',
  'As shipped at least one pair of steps stands the wrong way round in 866 of 1,000 questions, 1,913 pairs in all; in 291 the listing begins with the last of the chosen steps, and in 386 a chunk of another document stands between two steps.'),
 ('seeded-rule', 'evaluation', M, 'test_by_the_rule_no_step_is_out_of_order_and_the_same_chunks_are_shown',
  'By the rule no pair is out of order, the same four chunks are shown in every question, and the document of the best chunk comes first in all 1,000.'),
 ('seeded-more-chunks', 'evaluation', M, 'test_the_more_chunks_are_shown_the_more_often_they_are_out_of_order',
  'With 2, 3, 4, 6, and 8 chunks shown, the steps are out of order as shipped in 368, 663, 866, 962, and 980 of 1,000 questions.'),
 ('seeded-best-not-first', 'failure', M, 'test_by_the_rule_the_best_chunk_is_no_longer_first_in_most_questions',
  'By the rule the best chunk stands first in 365 questions, second in 311, third in 243, and last in 81.'),
 ('seeded-missing-step', 'failure', M, 'test_a_step_that_was_not_chosen_stays_missing',
  'In 423 questions the first document is shown with a step missing between two of its steps; 646 chunks would fill those gaps.'),
 ('seeded-gaps', 'evaluation', M, 'test_the_practice_answer_marks_the_gaps_and_the_practice_file_as_shipped_marks_none',
  'The practice answer marks 580 gaps in 484 questions; as the practice file ships, none is marked.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'show-chosen-chunks-in-reading-order',
 'track': 'rag',
 'language': 'python',
 'system': {
  'context': 'Orbit\'s support assistant answers from chunks of the help pages. For the question how do I move my data to another workspace, it found the right chunks of the guide and put them into the prompt best first. The best chunk was the last step of the guide, so the answer began with it: delete the data of the old workspace. Some users did that first.',
  'request': 'A worked Python example of one action: in_reading_order(chosen), which shows the chunks that were chosen by score document by document, the document of the best chunk first, and inside a document in the order of the places; beside by_score, which is what shipped; with the exact output for seven chunks and one practice variation that marks the place of a step that was not chosen.',
  'inputs': [
   'QUESTION, CHUNKS, and K, written inline in solution.py: a question, seven chunks as tuples of a document, a place in the document, a score, and a text, and the number of chunks that go into the prompt, 4',
   'The practice variation has the four chosen chunks in reading order and GAP, the text of the line for a place that is missing',
  ],
  'outputs': [
   'by_score and in_reading_order return a list of chunks; places returns the places of the chunks of one document in the order of a listing',
   'python solution.py prints the four chosen chunks as shipped and by the rule, then the order of the steps of the guide both ways, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the texts of the listing with the line of the gap, the count of gaps, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network; no model is called',
   'The rule shows the same chunks and changes only their order; the document of the best chunk comes first; chunks with the same score, or with the same place, keep the order in which they came; the functions never modify their inputs',
   'What shipped is kept in the file, so that the two listings can be compared on the same chunks',
   'Ordinary Python only: a list of tuples, sorted with a key and a minus sign for highest first, a slice, enumerate, a dictionary that remembers the first place of each document, a pair as a sort key, four names in the line of a loop, and assert with a message; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the two listings, the two results, and OK',
   'Every listing in reading order equals one made with a group for each document, for the lesson and for 1,000 seeded questions with 2, 4, and 8 chunks shown',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for three wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on the seeded questions: with four chunks shown, the steps of a document are out of order in 866 of 1,000 questions as shipped and in none by the rule, which shows the same chunks in every question',
  ],
 },
 'python': {'package': 'reading_order', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/chunks.json', 'description': 'The question, the chunks, and the number of chunks shown exactly as solution.py defines them, and the listing and the gap text of the practice file; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('chunks.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'The seven chunks, the four chosen as shipped, the same four by the rule, the places of the steps of the first document in both, and the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/ReadingOrderViz.jsx',
  'description': 'A short animation of the worked example, about thirty-one seconds in all. The seven chunks come in at the top, as they stand in their pages, and the three with the lowest scores turn grey. The four that are chosen fill the listing at the left, best first, and the place 4 of the guide turns red, because it stands before earlier steps. Then the same four chunks move, one after another, to the listing at the right, where they stand in reading order, with the places of the guide in green. Lines at the bottom give both results, and in the practice variation an amber line of its own appears between place 1 and place 3 of the guide. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/readingOrderModel.js, a JavaScript port of by_score, in_reading_order, and places, and of the with_gaps of the practice answer and of the practice file as shipped, that runs on python/fixtures/chunks.json. tests/show-chosen-chunks-in-reading-order-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, and that for the lesson and 400 seeded lists of chunks, with six numbers of chunks shown, the chosen chunks equal those found by taking the highest score out of the list again and again and every listing in reading order equals one made with a group for each document. The test also asserts that the seven chunks stand at the top in the order of the pages and the three that are not chosen turn grey, that the left listing holds the four chosen chunks best first with the one place in red, that one chunk moves at a time and is halfway between its two lines halfway through its move, that the right listing fills in reading order and holds the same four chunks, that read from the top it is what the practice answer prints once the line of the gap is in, that the steps come in order, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
