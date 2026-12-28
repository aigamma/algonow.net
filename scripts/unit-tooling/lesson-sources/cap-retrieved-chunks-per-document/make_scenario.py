"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/cap-retrieved-chunks-per-document')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_twelve_chunks_seven_of_them_from_one_handbook',
  'The input is twelve scored chunks written from the best score down with twelve different scores: seven from the handbook, two from the refund policy, two from the billing questions, and one from the release notes; room for 5, a cap of 2, and two answering chunks that stand fourth and seventh.'),
 ('python-constructs', 'correctness', L, 'test_get_gives_a_count_that_may_not_be_there_and_zip_walks_two_lists',
  'get gives its second value for a key that is not there; zip pairs two lists; sorted with a key of a pair puts the best score first and equal scores by name; a slice takes the first of a list; one of two texts is picked on one line; continue goes on with the next one and break ends the loop.'),
 ('by-score', 'correctness', L, 'test_by_score_puts_the_best_first_and_equal_scores_by_id',
  'by_score returns the chunks from the best score down whatever the order they come in, and chunks of equal score in order of id.'),
 ('shipped-best-scores', 'failure', L, 'test_what_shipped_takes_the_best_scores_whatever_they_come_from',
  'top_shipped returns the five best scores, four of them from the handbook; with three places the handbook alone; all twelve when there is room for more; and nothing for no room.'),
 ('rule-cap', 'correctness', L, 'test_the_rule_passes_over_a_chunk_whose_document_has_its_share',
  'top_capped returns handbook#12, handbook#13, refund-policy#2, billing-faq#4, and release-notes#5 for a cap of 2; no document has more than the cap for caps of 1 to 7; a cap of 4 changes nothing; a cap of 1 gives four chunks; no room, a cap of nothing, a cap below nothing, and no chunks give an empty list.'),
 ('equals-pool', 'correctness', L, 'test_every_capped_list_is_the_best_of_each_documents_best',
  'For room for 0 to 13 chunks and caps of 1 to 8, top_capped returns the list found another way: the best chunks of every document first, and then the best of that pool; the order in which the chunks come does not matter.'),
 ('count-and-answering', 'correctness', L, 'test_count_and_answering',
  'count gives 7 for the handbook, 1 for the release notes, and 0 for a document that is not there; answering gives 2 for all twelve chunks, 1 for the first four, and 0 for the first three.'),
 ('two-ways', 'failure', L, 'test_the_two_ways_on_the_twelve_chunks',
  'As shipped the context holds 4 chunks of the handbook and 1 answering chunk; with the rule 2 and 2; handbook#07 and handbook#14 make room for billing-faq#4 and release-notes#5; the scores in the context add up to 3.94 as shipped and 3.78 with the rule; every document has a place.'),
 ('cell', 'correctness', L, 'test_cell_writes_a_chunk_with_its_score_and_a_mark_when_it_answers',
  'cell writes the id, the score, and the word answers for a chunk that answers, and every cell is as wide as the next.'),
 ('equal-scores', 'correctness', L, 'test_equal_scores_are_taken_in_order_of_id_under_the_cap',
  'Among chunks of equal score the cap takes them in order of id: with a cap of 1 one from each document, with a cap of 2 two from the first.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified_and_the_chunks_themselves_are_handed_on',
  'No function changes the chunks, the chunks themselves are handed on, and every call returns a new list.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that says the fifth place is left empty and that it got 4 chunks, and writes nothing to stderr.'),
 ('built-answer-passes', 'correctness', L, 'test_the_answer_as_built_here_passes_the_checks',
  'The answer as the tests build it, from which the wrong versions are derived, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('starter-catches-everything', 'failure', L, 'test_starter_check_catches_a_version_that_adds_everything_that_was_passed_over',
  'A version that adds everything that was passed over is caught by the first check, with 12 chunks.'),
 ('starter-catches-worst', 'failure', L, 'test_starter_check_catches_a_version_that_fills_in_the_worst_of_them',
  'A version that fills in from the wrong end of the list is caught by the second check: it gives the place to billing-faq#1.'),
 ('starter-catches-unsorted', 'failure', L, 'test_starter_check_catches_a_version_that_leaves_the_filled_chunk_at_the_end',
  'A version that leaves the chunk it filled in at the end of the list is caught by the second check, which wants the five in order of score.'),
 ('starter-catches-cap', 'failure', L, 'test_starter_check_catches_a_version_whose_cap_is_one_too_high',
  'A version whose cap lets one chunk too many in gives the right five for a cap of 1 and is caught by the third check, with a cap of 2.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, which calls the worked function and then adds the best chunks that are not yet chosen, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-fills', 'correctness', L, 'test_answer_fills_the_places_that_the_cap_leaves_free',
  'The practice answer gives the fifth place to handbook#13 for a cap of 1, fills three places when there is room for seven, returns for room for 0 to 13 and caps of 0 to 8 the list found another way with every place filled that there are chunks for, and returns the capped list unchanged when the cap leaves no place free.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, both carry the chunks and by_score of the worked solution, and the worked top_capped is in the starter twice: as top_capped_shipped, and as the place to start from.'),
 ('chunks-fixture', 'correctness', L, 'test_chunks_fixture_is_the_lesson_input',
  'chunks.json, which the animation runs on, holds exactly the size of the context, the cap, the answering chunks, and the twelve scored chunks that solution.py defines.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: the twelve chunks in order of score with what each way does with them, the two contexts with their counts, and the practice variation.'),
 ('random-caps', 'correctness', M, 'test_random_lists_have_the_capped_list_that_the_pool_gives',
  'For 4,000 seeded random lists with equal scores and crowded documents, top_capped returns the list found another way, in order of score, with no document over its cap; it changes nothing when no document has more than its share of the best k, differs from what shipped in 1,076 lists, and leaves a place empty in 682.'),
 ('random-fills', 'correctness', M, 'test_the_practice_answer_fills_every_place_there_are_chunks_for',
  'For 4,000 seeded random lists the practice answer returns the list found another way, fills every place that there are chunks for, keeps every chunk that the cap chose, and fills in at least one chunk in 611 lists.'),
 ('simulated-queries', 'evaluation', M, 'test_the_simulated_queries_are_500_and_seven_in_ten_have_an_answer_that_is_spread',
  'The measurement is 500 simulated queries of 25 scored chunks each from a fixed seed: in 362 the answer is two chunks in two short documents, 724 chunks in all, and in 138 it is a procedure of three chunks in the long document, 414 in all.'),
 ('simulated-shipped', 'evaluation', M, 'test_as_shipped_the_long_document_takes_seven_places_in_ten',
  'As shipped the long document takes 1,818 of 2,500 places, 73 percent; the context holds 326 of 724 chunks of the spread answers, 45 percent, and all of the answer in 72 queries; and 331 of 414 chunks of the procedures, 80 percent, and all of the procedure in 68.'),
 ('simulated-rule', 'evaluation', M, 'test_with_a_cap_of_two_an_answer_that_is_spread_is_found_more_often',
  'With a cap of 2 the context holds 494 of 724 chunks of the spread answers, 68 percent, and all of the answer in 163 queries; 177 of 414 chunks of the procedures, 43 percent, and never a whole procedure; the long document takes 991 places.'),
 ('simulated-caps', 'evaluation', M, 'test_a_procedure_of_three_chunks_in_one_document_never_fits_under_a_cap_of_two',
  'For caps of 1, 2, 3, and 4 the chunks of spread answers in the context are 565, 494, 408, and 344, and the chunks of procedures 105, 177, 243, and 302; a whole procedure is in the context in 0, 0, 17, and 47 queries.'),
 ('simulated-totals', 'evaluation', M, 'test_in_all_the_two_ways_find_about_as_many_answering_chunks',
  'Of 1,138 answering chunks, 657 are in the context as shipped and 671 with a cap of 2; the whole answer is in the context in 140 queries as shipped and 163 with the cap.'),
 ('lesson-numbers', 'evaluation', M, 'test_the_twelve_chunks_of_the_lesson_in_numbers',
  'For the twelve chunks of the lesson: 4 chunks of the handbook and 1 answering chunk as shipped, from 2 documents; 2 and 2 with the rule; scores of 3.94 and 3.78 in the context.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'cap-retrieved-chunks-per-document',
 'track': 'rag',
 'language': 'python',
 'system': {
  'context': 'Orbit\'s assistant answers from retrieved chunks, and its context has room for five. The retriever that shipped took the five best scores. One long handbook uses the words of nearly every question, so four of the five chunks came from it, a chunk that held half of the answer stayed outside, and the assistant answered from one document where the answer lay in two.',
  'request': 'A worked Python example of one action: top_capped(scored, k, cap), which walks the chunks from the best score down, passes over a chunk when its document already has its share, and stops when the context is full; with by_score, the order, and count and answering, which measure a context; beside top_shipped, what shipped; with the exact output for twelve chunks and one practice variation, filling the places that a cap leaves free.',
  'inputs': [
   'SCORED, written inline in solution.py: twelve chunks, each with an id, the document it comes from, and a score',
   'K = 5, the chunks that fit in the context, and CAP = 2, the most that one document may put there',
   'ANSWERS: the ids of the two chunks that answer the question',
  ],
  'outputs': [
   'by_score, top_shipped, and top_capped return lists of the chunks themselves, from the best score down; count and answering return a number; cell returns one chunk as text',
   'python solution.py prints the two contexts side by side (as shipped handbook#12, handbook#13, handbook#07, refund-policy#2, handbook#14; with the rule handbook#12, handbook#13, refund-policy#2, billing-faq#4, release-notes#5) with a mark at the chunks that answer, then 4 of 5 from the handbook and 1 of 2 answering chunks as shipped, 2 of 5 and 2 of 2 with the rule, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the five chunks for a cap of 1 with handbook#13 marked as filled in, that a cap of 2 fills all five places, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'Chunks of equal score are taken in order of id; the result is in order of score; a cap below one lets nothing in; the functions never modify their inputs and hand on the chunks themselves',
   'What shipped is kept in the file, so that the two contexts can be compared on the same chunks',
   'Ordinary Python only: a list of dictionaries, sorted with a key of a pair, a slice, a dictionary of counts with get, continue and break, one of two values on a line, zip, rstrip, f-string widths, and assert; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the first line, the two contexts side by side, the two last lines, and OK',
   'For 4,000 seeded random lists with equal scores and crowded documents the capped list equals one found another way, the best chunks of every document first and then the best of that pool, and no document is over its cap',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for four wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on 500 simulated queries with one long document that matches every question: for answers that are spread, 45 percent of the answering chunks in the context as shipped and 68 percent with a cap of 2; for procedures in one document, 80 percent as shipped and 43 percent with the cap',
  ],
 },
 'python': {'package': 'document_cap', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/chunks.json', 'description': 'The size of the context, the cap, the answering chunks, and the twelve scored chunks exactly as solution.py defines them; the animation runs on this copy and a Python test pins it to the file.', 'sha256': sha('chunks.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'The twelve chunks in order of score with what each way does with them, the two contexts with their counts, and the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/DocumentCapViz.jsx',
  'description': 'A short animation of the worked example, about thirty-one seconds in all. The twelve chunks appear as a numbered list from the best score down, each with a bar as long as its score in the color of its document, and its score beside it; the color of the handbook fills most of the upper rows. The word answers is written in green at the fourth and the seventh chunk. In a column headed as shipped, the five best rows are marked as in the context, one after another: three of the handbook, the refund policy, and a fourth of the handbook. In a column headed with the rule, the walk goes down the list: the first two chunks of the handbook are marked as in the context, the third is marked passed over in red, the refund policy goes in, two more of the handbook are passed over, the billing questions go in, another of the handbook is passed over, and the release notes take the fifth place, where the walk stops; the three rows below stay empty. Lines at the bottom give the counts of handbook chunks and answering chunks both ways, the scores that stay outside and the scores that come in, and the result of the practice variation. A key names the color of each document. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/documentCapModel.js, a JavaScript port of by_score, top_shipped, top_capped, count, answering, and the practice answer\'s top_capped, that runs on python/fixtures/chunks.json. tests/cap-retrieved-chunks-per-document-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, that the port returns the list found another way for room for 0 to 13 chunks and caps from below zero to 8, that at the end of every step each column marks exactly the chunks that its function chose and the four that were passed over, that every bar is as long as its score and in the color of its document, that the walk decides the rows from the top down and begins after what shipped is told, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
