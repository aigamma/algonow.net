"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/measure-what-an-approximate-index-loses')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_sixteen_chunks_four_centers_and_five_queries',
  'The input is sixteen chunks with sixteen different names and vectors, four centers whose cells hold 5, 5, 4, and 2 chunks, five queries, three chunks for a search, and a target of 0.90.'),
 ('python-constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'math.dist gives the distance between two points of any number of coordinates; pairs sort by their first part and then by their second; a slice past the end gives what there is; the intersection of two sets holds what they share; one list is added to another.'),
 ('cells', 'correctness', L, 'test_cells_of_puts_every_chunk_into_the_cell_of_its_nearest_center',
  'cells_of puts every chunk into the cell of its nearest center, the first of two equally near ones, leaves a center without chunks an empty cell, and agrees with cells made another way on 60 seeded indexes.'),
 ('exact', 'correctness', L, 'test_exact_gives_the_nearest_chunks_nearest_first',
  'exact returns the names of the nearest chunks, nearest first, all of them when fewer are there than asked for, and agrees with a search made another way on 60 seeded indexes.'),
 ('approximate', 'correctness', L, 'test_approximate_measures_only_the_cells_of_the_nearest_centers',
  'approximate measures the cells of the nearest centers, as many as there are probes, and returns the nearest chunks among them with their number; with every cell searched it is the exact search; it agrees with a search made another way on 60 seeded indexes.'),
 ('shipped-loses-neighbors', 'failure', L, 'test_as_shipped_one_probe_finds_nine_of_fifteen_neighbors',
  'With one probe the five queries find 2, 3, 1, 1, and 2 of their three true neighbors, measuring 5, 5, 4, 2, and 5 chunks.'),
 ('across-a-border', 'failure', L, 'test_the_neighbor_that_is_missed_lies_just_across_a_border',
  'For q1 the missed neighbor c1 is 2.16 away and in another cell, and the search with one probe returns c8, which is 3.51 away; the distances of the trace on the page are those of the functions.'),
 ('recall', 'correctness', L, 'test_recall_is_the_share_of_the_true_neighbors_that_are_found',
  'recall returns 0.60, 0.93, 1.00, and 1.00 for 1 to 4 probes, with 4.2, 8.0, 12.8, and 16.0 chunks measured; on 40 seeded indexes more probes never find less and never measure less.'),
 ('more-neighbors', 'failure', L, 'test_the_more_neighbors_a_search_asks_for_the_more_of_them_one_probe_loses',
  'With one probe the nearest chunk alone is found for 4 of 5 queries, and of the 8 nearest chunks under a half are found.'),
 ('probes-for', 'correctness', L, 'test_probes_for_is_the_smallest_number_of_probes_that_reaches_the_target',
  'probes_for returns 1 for targets up to 0.60, 2 up to 0.93, 3 up to 1.00, and every cell for a target that nothing reaches; a recall of exactly the target counts.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions leave the chunks, the centers, the queries, and the cells as they are.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that shows what it got, and writes nothing to stderr; as shipped the practice file has the search of the worked example, which gives q4 two names.'),
 ('starter-catches-one-more', 'failure', L, 'test_starter_check_catches_a_version_that_always_measures_one_more_cell',
  'A version that always measures one more cell is caught by the second check: q2 had enough chunks in its own cell.'),
 ('starter-catches-every-cell', 'failure', L, 'test_starter_check_catches_a_version_that_measures_every_cell_when_one_is_short',
  'A version that measures every cell as soon as one is short is caught by the third check: q4 needs one more cell and no further.'),
 ('starter-catches-past-the-end', 'failure', L, 'test_starter_check_catches_a_version_that_runs_past_the_last_cell',
  'A version that goes on without asking whether a cell is left is caught by the last check, on an index with two chunks.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, with a while loop over the places of the cells, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-searches-on', 'correctness', L, 'test_answer_goes_on_to_the_next_cell_while_it_has_too_few_chunks',
  'The answer gives q4 its three neighbors with one probe by measuring one more cell, measures no more than the worked example where that one had enough chunks, gives both chunks of an index with two, and raises the recall with one probe to 11 of 15; on 60 seeded indexes it always gives as many names as were asked for.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, and the practice file has the chunks, the centers, the queries, the cells, the exact search, and the recall of the worked example.'),
 ('vectors-fixture', 'correctness', L, 'test_vectors_fixture_is_the_lesson_input',
  'vectors.json, on which the animation runs its searches, holds exactly the chunks, the centers, the queries, the number of chunks for a search, and the target that the files define.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: the cells, for every query its true neighbors, the order of the cells, and what the search finds with each number of probes, the recall with each number of probes, the number that the rule chooses, and the practice variation.'),
 ('seeded-index', 'evaluation', M, 'test_the_index_is_1500_seeded_vectors_in_40_cells_with_200_queries',
  'The seeded index is 1,500 vectors of 8 numbers in 40 cells of 14 to 99 vectors, with 200 queries; its cells and its exact search agree with ones made another way.'),
 ('seeded-shipped', 'failure', M, 'test_as_shipped_one_probe_finds_under_half_of_the_ten_nearest',
  'With one probe the recall of the ten nearest is 0.4675: all ten are found for 2 of 200 queries and the nearest one for 123, with 2.9 percent of the vectors measured.'),
 ('seeded-curve', 'evaluation', M, 'test_recall_rises_with_the_probes_and_so_does_the_work',
  'With 1, 2, 3, 4, 6, 8, 12, and 16 probes the recall is 0.4675, 0.698, 0.8275, 0.893, 0.9555, 0.985, 0.998, and 1.0, for 2.9 to 39.0 percent of the vectors measured.'),
 ('seeded-rule', 'evaluation', M, 'test_the_rule_chooses_6_probes_for_a_recall_of_95_in_100',
  'The rule chooses 5, 6, and 9 probes for targets of 0.90, 0.95, and 0.99; 6 probes measure 6.5 times fewer vectors than exact search, and the first 50 queries alone choose 6 as well.'),
 ('seeded-border', 'failure', M, 'test_one_probe_loses_most_near_a_border',
  'With one probe the quarter of the queries that lie deepest in their cell get a recall of 0.654, and the quarter nearest to a border 0.346.'),
 ('seeded-sample', 'evaluation', M, 'test_fifty_queries_give_the_recall_to_about_a_hundredth',
  'Four samples of 50 queries put the recall with 6 probes between 0.944 and 0.960, where all 200 give 0.9555.'),
 ('seeded-more-neighbors', 'evaluation', M, 'test_the_more_neighbors_are_asked_for_the_more_are_lost',
  'One probe finds the nearest vector for 0.615 of the queries, and 0.5767, 0.4675, and 0.4263 of the 3, 10, and 20 nearest; no cell holds fewer than 10 vectors, so the practice variation changes nothing in this index.'),
 ('seeded-new-data', 'failure', M, 'test_new_vectors_with_the_old_centers_cost_recall_and_work',
  'After 750 vectors of a new kind are added to the old cells, 6 probes find 0.911 of the neighbors of queries about them and measure 406 vectors where they measured 231; with centers found again they find 0.982 and measure 336.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'measure-what-an-approximate-index-loses',
 'track': 'rag',
 'language': 'python',
 'system': {
  'context': 'Orbit\'s help search keeps a vector for every chunk of its knowledge base and finds the chunks whose vectors are nearest to the vector of a question. To be fast, the index sorts the chunks into cells around a few centers, and a search measures only the cell whose center is nearest to the question: one probe. That shipped as it came, and the answers looked fine. But a chunk just across the border of a cell is never measured, so some of the nearest chunks were missing from such answers, and nobody had counted how many.',
  'request': 'A worked Python example of one action: recall, which measures an approximate search against exact search on a set of queries, and probes_for, which returns the smallest number of probes whose recall reaches a target; with cells_of, exact, and approximate, the exact output for sixteen chunks, four cells, and five queries, and one practice variation for a cell that holds fewer chunks than a search asks for.',
  'inputs': [
   'K, TARGET, CHUNKS, CENTERS, and QUERIES, written inline in solution.py: the number of chunks a search returns, the recall to reach, sixteen chunks with a name and a vector of two numbers, four centers, and five queries with a name and a vector',
   'The vectors are given; no model embeds anything in the lesson file. The practice variation has the same chunks, centers, and queries',
  ],
  'outputs': [
   'cells_of returns the cells; exact and approximate return the names of the nearest chunks, and approximate also how many chunks it measured; recall returns the share of true neighbors found and the mean number of chunks measured; probes_for returns a number of probes',
   'python solution.py prints for every query what exact search finds, what one probe finds, and how many are the same, then the recall and the chunks measured with 1 to 4 probes, the number of probes that the rule chooses, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the three chunks that q4 gets with one probe, the recall with one probe, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'The index is the simplest approximate one: cells around given centers, and a search of the nearest cells; the vectors have two numbers so that they can be drawn, and the functions take vectors of any length',
   'What shipped is the same function with one probe, so that every number of probes can be measured on the same chunks and queries',
   'Ordinary Python only: a pair of a name and a tuple, math.dist, a list of empty lists, the best so far in a loop, pairs that sort by themselves and a slice, one list added to another, what two sets share, two values from one function, a return from inside a loop, and assert with a message; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the table of five queries, the recall with 1 to 4 probes, the number of probes of the rule, and OK',
   'The cells and both searches equal ones made another way on seeded indexes; with every cell searched the approximate search is the exact one, and more probes never find less',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for three wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'On a seeded index of 1,500 vectors one probe finds 0.4675 of the ten nearest and 6 probes 0.9555 at 15.4 percent of the work of exact search; the limits are measured too: the loss is largest near a border, grows with the number of neighbors asked for, and returns when new vectors are added to old cells',
  ],
 },
 'python': {'package': 'approximate_index', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/vectors.json', 'description': 'The chunks, the centers, the queries, the number of chunks for a search, the target, and the query of the practice variation exactly as the files define them; the animation runs its searches on this copy and a Python test pins it to the files.', 'sha256': sha('vectors.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'The cells, for every query its true neighbors, the order of the cells, and what the search finds with each number of probes, with the recall for each number of probes, the number that the rule chooses, and the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/ApproximateIndexViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. On the left stands the plane of the vectors: a dot for each of the sixteen chunks, a cross for each of the four centers, and dotted lines along the borders of the cells. For the first query, thin lines go to every chunk that a search measures and thick ones to the chunks it returns, and a circle stands around each of its three true neighbors. Exact search measures all sixteen. Then the search as shipped measures the five chunks of the query\'s cell, in red: one circled chunk across a border gets no line, and a chunk further away gets one. A table on the right fills with the five queries: what exact search finds, what one probe finds, and how many are the same; a bar shows the recall of one probe against a line at the target. With the probes of the rule the second cell is measured too, in green, the table gets a column for it, and bars for every number of probes show the recall and the chunks measured. The practice variation draws the query whose cell is too small, with lines to the three chunks it gets once the search goes on to the next cell. Lines at the bottom give both results and the practice variation. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/approximateIndexModel.js, a JavaScript port of cells_of, exact, approximate, recall, and probes_for, and of the approximate of the practice answer, that really runs the searches on python/fixtures/vectors.json. tests/measure-what-an-approximate-index-loses-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions. It also asserts, on 60 seeded indexes, that the cells and both searches equal ones made another way in the test, that every cell searched is the exact search, and that more probes never find less; four other sets of queries and targets, on which the words fall another way, are traced, captioned, and drawn. The test also asserts that every chunk stands at the place of its vector, that every mark of a border lies where two centers are nearly equally near, that the thin lines go to exactly the chunks that are measured and the thick ones to those that are returned, that the circles stay around the true neighbors, that the bars are as long as the recall, that the steps come in order, and that the captions carry the measured results in the numbers the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
