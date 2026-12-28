"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/rerank-a-wider-set-of-candidates')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_sixteen_chunks_and_four_queries_with_their_answers',
  'The input is sixteen chunks, four queries with the chunk that answers each, a table of the slow scorer in which the answer of each query has the highest score, a floor of 0.05, five chunks to keep, and ten to read.'),
 ('python-constructs', 'correctness', L, 'test_a_sort_keeps_the_order_of_equal_items_and_a_function_can_be_handed_over',
  'sorted with a key keeps items with one key in the order they came in; a slice takes the first few, and all when there are fewer; get gives a default for a key that is missing; index gives a place; and a function is a value that a name can hold and call later.'),
 ('fast-scorer', 'correctness', L, 'test_the_fast_scorer_counts_the_words_of_the_query_that_a_chunk_holds',
  'cheap counts the words of the query that a chunk holds, whatever the capitals and the marks, and device is not devices.'),
 ('slow-scorer', 'correctness', L, 'test_the_slow_scorer_is_a_stand_in_that_looks_its_answer_up',
  'slow gives the score of the table, the floor for a chunk that is not in it, and a high score for an answer that shares no word with its query.'),
 ('best', 'correctness', L, 'test_best_gives_the_ids_that_a_scorer_rates_highest_in_a_steady_order',
  'best gives the ids that a scorer rates highest, all of them when more are asked for than there are, with equal scores in the order that came in, equal to the ids found another way by taking the best one again and again.'),
 ('shipped-fast-five', 'failure', L, 'test_what_shipped_hands_the_best_five_of_the_fast_scorer_to_the_model',
  'retrieve_shipped gives the best five of the fast scorer for each query; the answers stand in places 2, 8, 16, and 1 with the fast scorer, so two of the four are among the five.'),
 ('rerank', 'correctness', L, 'test_rerank_keeps_the_best_five_of_the_slow_scorer_among_the_best_ten_of_the_fast_one',
  'rerank returns the best five of the slow scorer among the best ten of the fast one and the ten reads, equal for three widths to a rerank written another way; the answer is first for three queries, and for the fourth when all sixteen chunks are read.'),
 ('rerank-arguments', 'correctness', L, 'test_the_width_and_the_two_scorers_are_handed_in',
  'With one scorer in both places the rerank is what shipped; a width under five gives fewer than five and a width over all reads all; and chunks that the slow scorer rates alike stay in the order of the fast one.'),
 ('limits', 'failure', L, 'test_the_rerank_has_its_limits',
  'An answer in place 16 of the first stage is not among the five at a width of ten; a chunk that shipped had among its five is lost when the slow scorer rates it low; and reading every chunk is 64 reads for four queries.'),
 ('place-and-found', 'correctness', L, 'test_place_and_found_say_where_a_chunk_stands',
  'place counts from one and gives None for a chunk that is not there, and found turns that into words for the table.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions do not change the chunks, the queries, the table, or the list of ids, and every call builds new lists.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that shows the 0.0 it measured, and writes nothing to stderr.'),
 ('starter-catches-rerank', 'failure', L, 'test_starter_check_catches_a_version_that_asks_the_rerank',
  'A version that asks the rerank and not the first stage is caught by the second check, with a chunk that the first stage passes on and the slow scorer drops.'),
 ('starter-catches-no-width', 'failure', L, 'test_starter_check_catches_a_version_that_does_not_look_at_the_width',
  'A version that does not look at the width is caught by the third check.'),
 ('starter-catches-one-for-none', 'failure', L, 'test_starter_check_catches_a_version_that_says_one_for_no_queries',
  'A version that gives a share of one for no queries is caught by the last check.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, which asks for the place of the answer in the whole order, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-first-stage-recall', 'correctness', L, 'test_answer_gives_the_share_of_the_answers_that_the_first_stage_passes_on',
  'The answer gives 0.25 at a width of 1, 0.5 from 2, 0.75 from 8, and 1.0 from 16, and 0.0 for no queries; at widths of 5, 10, and 16 the rerank keeps every answer that the first stage passes on.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, both carry the chunks, the queries, the scorers, and the functions of the worked solution, and the starter returns 0.0.'),
 ('chunks-fixture', 'correctness', L, 'test_chunks_fixture_is_the_lesson_input',
  'chunks.json, which the animation runs on, holds exactly the chunks, the queries, and the table of the slow scorer that solution.py defines.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: for every query the chunks in the order of the fast scorer with their counts, the five that shipped, what the slow scorer says about the ten candidates, the five that are kept, and where the answer stands each time; and what three widths find, cost, and pass on.'),
 ('simulated-scores', 'evaluation', M, 'test_the_scores_are_for_200_queries_and_1000_chunks',
  'The measurement is seeded scores of a fast and a slow scorer for 200 queries and 1,000 chunks, and seven widths from 5 to 1,000.'),
 ('simulated-oracle', 'correctness', M, 'test_every_rerank_is_the_one_that_taking_the_best_again_and_again_gives',
  'For 40 queries and three widths the rerank equals the one written another way, and so do the best 50 of the fast scorer.'),
 ('simulated-shipped', 'evaluation', M, 'test_as_shipped_41_of_200_answers_are_among_the_five',
  'As shipped 41 of the 200 answers are among the five, 20.5 percent, and 19 are first; with the fast scorer the answer of the middle query stands in place 29, and the worst in place 810.'),
 ('simulated-widths', 'evaluation', M, 'test_the_wider_the_first_stage_the_more_answers_are_among_the_five',
  'With the rerank 41, 61, 78, 124, 150, 175, and 200 answers are among the five at widths of 5, 10, 20, 50, 100, 200, and 1,000: from 20.5 to 100 percent.'),
 ('simulated-ceiling', 'correctness', M, 'test_the_rerank_keeps_every_answer_that_the_first_stage_passes_on',
  'At every one of the seven widths the rerank keeps, query for query, exactly the answers that the first stage passes on.'),
 ('simulated-reads', 'evaluation', M, 'test_the_slow_scorer_reads_as_many_chunks_as_the_width',
  'The slow scorer reads as many chunks for each query as the width: 20,000 reads for 200 queries at a width of 100, and 200,000 when it reads everything.'),
 ('lesson-numbers', 'evaluation', M, 'test_the_four_queries_of_the_lesson_in_numbers',
  'For the four queries of the lesson, widths of 5, 10, and 16 find 2, 3, and 4 answers for 20, 40, and 64 reads.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'rerank-a-wider-set-of-candidates',
 'track': 'rag',
 'language': 'python',
 'system': {
  'context': 'Orbit\'s help search scores every chunk of the documentation with a fast count of shared words, and hands the best five to the model. A slower scorer, a model that reads the question and a chunk together, judges far better, but it is too slow to read every chunk. So the answer was often not among the five: it used other words than the question.',
  'request': 'A worked Python example of one action: rerank(query, ids, wide, keep, first, second), which takes the best wide chunks of a first scorer, lets a second scorer order only those, and returns its best keep with the number of chunks it read; with best, the ids that a scorer rates highest; beside retrieve_shipped, the best five of the fast scorer; with the exact output for four queries and three widths and one practice variation, the share of the answers that the first stage passes on.',
  'inputs': [
   'CHUNKS, written inline in solution.py: sixteen pairs of an id and a text; QUERIES, four pairs of a query and the id of the chunk that answers it; SLOW, the scores of the slow scorer for the chunks that it rates above its floor; and KEEP and WIDE, five and ten',
   'The practice variation uses the same chunks and queries',
  ],
  'outputs': [
   'cheap and slow return a score for a query and a chunk; best returns a list of ids; retrieve_shipped returns five ids; rerank returns a list of ids and the number of chunks that the second scorer read',
   'python solution.py prints a row for each query with the place of its answer with the fast scorer, whether it is among the five as shipped and after the rerank, and the reads; a table of three widths with the answers found and the reads; and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints, for three widths, the answers that the first stage passes on and the answers that the rerank keeps, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network; the slow scorer is a stand-in that looks its scores up, so that no model is called',
   'The scorers are handed in as values; chunks with one score keep the order they came in, in both stages; the number of reads is returned with the list; the functions never modify their inputs',
   'What shipped is kept in the file, so that the two ways can be compared on the same queries',
   'Ordinary Python only: dict from a list of pairs, get with a default, a function handed over as a value, sorted with key=lambda, a slice for the first few, two results from one function, index, None for a chunk that is not there, a loop that adds up hits and reads, and assert with a message; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the row for each query, the table of the three widths, and OK',
   'Every list equals the one from a rerank written another way, which takes the best chunk again and again in place of sorting, for the lesson and for seeded scores of 200 queries and 1,000 chunks',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for three wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on the seeded scores: 41 of 200 answers are among the five, against 150 with a width of 100 and 200 with every chunk read, and at every width the rerank keeps exactly what the first stage passes on',
  ],
 },
 'python': {'package': 'wide_rerank', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/chunks.json', 'description': 'The sixteen chunks, the four queries, and the table of the slow scorer exactly as solution.py defines them; the animation runs on this copy and a Python test pins it to the file.', 'sha256': sha('chunks.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'For every query the chunks in the order of the fast scorer with their counts, the five that shipped, what the slow scorer says about the ten candidates, the five that are kept, and where the answer stands each time; and what three widths find, cost, and pass on, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/WideRerankViz.jsx',
  'description': 'A short animation of the worked example, about thirty-one seconds in all, for the query cancel subscription refund. The sixteen chunks appear as rows in the order of the fast scorer, each with its place, its id, its text, and the number of words it shares with the query; the chunk that answers the query stands on a band, in place eight. A red line is drawn after the fifth row, the cut as shipped, so the answer is under it. A white line is drawn after the tenth row: the slow scorer reads what stands above it. Then its score is written beside each of those ten rows, 0.93 for the answer, and the five rows that it rates highest get their new place in green, the answer in place one. Lines at the bottom give the count for all four queries each way and the result of the practice variation. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/wideRerankModel.js, a JavaScript port of words, cheap, slow, best, and rerank, that runs on python/fixtures/chunks.json. tests/rerank-a-wider-set-of-candidates-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, and that for every query and three widths the rerank equals one written another way, which takes the best chunk again and again. The test also asserts that the sixteen rows stand in the order of the fast scorer with their counts falling, that the one band is under the chunk that answers the query, that the two cuts stand after the fifth and the tenth row with the answer between them, that a slow score is written for exactly the ten rows above the second cut, that the new places are those of the trace, that the steps come in order, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
