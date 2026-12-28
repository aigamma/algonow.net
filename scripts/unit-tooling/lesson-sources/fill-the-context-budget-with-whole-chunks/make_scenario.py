"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/fill-the-context-budget-with-whole-chunks')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_instructions_five_chunks_and_a_question',
  'The input is instructions of 8 tokens, five chunks of 17, 22, 9, 14, and 5, and a question of 7: 82 tokens in all, for a limit of 60, which leaves the chunks room for 45.'),
 ('python-constructs', 'correctness', L, 'test_break_leaves_a_loop_and_plus_equals_adds_to_the_list_itself',
  'Plus equals adds to the list itself and plus makes a new one; break leaves a loop at the first item that fails the test; join makes one text of a list; min and max clamp a number between two bounds; and zip walks three lists side by side.'),
 ('size', 'correctness', L, 'test_size_counts_the_words_of_a_text',
  'size counts the words of a text, whatever stands between them, and gives 0 for an empty text.'),
 ('shipped-cut', 'failure', L, 'test_what_shipped_cuts_the_prompt_wherever_the_limit_falls',
  'As shipped the prompt is the first 60 words of everything joined: it ends after four words of the fourth chunk, and the question is not in it; of the parts it leaves 8, 17, 22, 9, 4, 0, and 0 tokens.'),
 ('left-of', 'correctness', L, 'test_left_of_says_what_a_cut_leaves_of_each_part',
  'left_of equals, for every limit from 0 to 90, what is found another way, by giving every token the number of its part; the pieces add up to the limit, and at most one part is cut in the middle.'),
 ('pack', 'correctness', L, 'test_pack_keeps_whole_chunks_in_the_order_of_their_rank_and_stops_at_the_first_that_does_not_fit',
  'pack keeps two chunks in a room of 45 or of 39 and one in a room of 38; for every room from 0 to 90 it equals the packing made from the running totals of the sizes and is the best chunks with none left out between them; and a chunk that does not fit stops it, also when later chunks would fit.'),
 ('build', 'correctness', L, 'test_build_sets_the_room_of_the_instructions_and_of_the_question_aside_first',
  'build gives a prompt of 54 tokens that starts with the instructions, holds two whole chunks, and ends with the question; for every limit from 15 to 99 every line of the prompt is a whole part and the prompt is within the limit.'),
 ('limit-too-low', 'failure', L, 'test_a_limit_that_cannot_hold_the_instructions_and_the_question_is_refused',
  'A limit below the 15 tokens of the instructions and the question raises a ValueError that names both numbers.'),
 ('limits', 'failure', L, 'test_the_rule_has_its_limits',
  'Six tokens of room are left while the fifth chunk, of five, is never tried; a chunk that is larger than the room cannot be in the prompt at all; the prompt may fill the whole limit, so room for an answer has to be taken off beforehand; and a token is a word here.'),
 ('whole-parts', 'correctness', L, 'test_the_prompt_by_the_rule_holds_whole_parts_only',
  'A chunk is in the prompt by the rule exactly when it is kept, and a chunk that is left out is left out whole, where the prompt as shipped holds a piece of a chunk.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions do not change the instructions, the chunks, the question, or a list of sizes, and every call builds a new list.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that names the chunks it kept, and writes nothing to stderr; as shipped its pack is the one of the worked example.'),
 ('starter-catches-smallest-first', 'failure', L, 'test_starter_check_catches_a_version_that_packs_the_smallest_chunks_first',
  'A version that packs the smallest chunks first keeps three small chunks and leaves the best one out, and the first check catches it.'),
 ('starter-catches-charged-room', 'failure', L, 'test_starter_check_catches_a_version_that_charges_the_room_for_a_chunk_it_skips',
  'A version that takes the size of a chunk off the room before the test charges the room for a chunk that is skipped, and the second check catches it.'),
 ('starter-catches-exact-fit', 'failure', L, 'test_starter_check_catches_a_version_that_skips_a_chunk_that_fits_exactly',
  'A version that skips a chunk which fills the room exactly is caught by the last check.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, by a recursion, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-skips', 'correctness', L, 'test_answer_skips_a_chunk_that_does_not_fit_and_tries_the_next',
  'The answer keeps the chunks 1, 2, and 5; for six lists of chunks and every room from 0 to 90 it equals the packing made by a recursion, keeps what fits in the order of the rank, leaves out no chunk that would fit into the room that is left, and keeps everything that the worked example keeps.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, both carry the parts and size of the worked example and its pack under the name pack_in_order, and the starter hands back that pack.'),
 ('parts-fixture', 'correctness', L, 'test_parts_fixture_is_the_lesson_input',
  'parts.json, which the animation runs on, holds exactly the limit, the instructions, the chunks, and the question that solution.py defines.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: the name and the tokens of each part, what the cut as shipped leaves of each, the room of the chunks, the chunks that the rule keeps and the tokens of its prompt, and the same for the practice variation.'),
 ('simulated-queries', 'evaluation', M, 'test_the_queries_are_2000_with_eight_chunks_each',
  'The measurement is 2,000 seeded queries with eight chunks of 70.1 tokens on average, 620 tokens for all the parts of a query, and a room of 400; the chunk with the answer is the first in 882 queries and the second in 526.'),
 ('simulated-oracle', 'correctness', M, 'test_every_packing_is_the_one_made_another_way',
  'For all 2,000 queries the packing of the rule, the packing of the practice answer, and what the cut as shipped leaves equal the ones found another way.'),
 ('simulated-shipped', 'evaluation', M, 'test_as_shipped_the_question_is_whole_in_8_of_2000_prompts',
  'As shipped the question is whole in 8 of 2,000 prompts and a chunk is cut in the middle in 1,958; only 8 prompts hold the whole question and the whole chunk with the answer.'),
 ('simulated-rule', 'evaluation', M, 'test_by_the_rule_the_question_is_whole_every_time_and_no_chunk_is_cut',
  'By the rule every line of all 2,000 prompts is a whole part within the limit; 1,827 prompts hold the chunk with the answer, with 4.46 chunks and 40.3 tokens of unused room on average.'),
 ('simulated-skipping', 'evaluation', M, 'test_skipping_keeps_the_chunk_with_the_answer_in_1850_prompts_and_uses_more_of_the_room',
  'The practice variation holds the chunk with the answer in 1,850 prompts, with 4.91 chunks and 21.2 tokens of unused room, makes another choice than the rule in 801 queries, and keeps everything that the rule keeps.'),
 ('simulated-smallest-first', 'evaluation', M, 'test_smallest_first_leaves_the_best_chunk_out_in_643_queries',
  'Packing the smallest chunks first holds 5.42 chunks on average, the chunk with the answer in 1,332 prompts, and leaves the best chunk out in 643 queries.'),
 ('simulated-limit', 'correctness', M, 'test_a_prompt_by_the_rule_never_passes_the_limit',
  'For 300 queries and four limits the prompt by the rule is within the limit, ends with the question, and holds the best chunks in order; a limit below the fixed parts is refused.'),
 ('lesson-numbers', 'evaluation', M, 'test_the_five_chunks_of_the_lesson_in_numbers',
  'For the parts of the lesson: 8, 17, 22, 9, 4, 0, and 0 tokens as shipped, two chunks and 54 tokens by the rule, and the chunks 1, 2, and 5 in 59 tokens in the practice variation.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'fill-the-context-budget-with-whole-chunks',
 'track': 'rag',
 'language': 'python',
 'system': {
  'context': 'Orbit\'s assistant builds its prompt from the instructions, the retrieved chunks in the order of their rank, and the question at the end, for a room of 60 tokens. What shipped joined all of it and cut the prompt to the limit. The cut went through the middle of the fourth chunk, and it took the question with it: the model was handed three and a bit chunks and no question.',
  'request': 'A worked Python example of one action: build(instructions, chunks, question, limit), which sets the room of the instructions and of the question aside and returns a prompt of whole parts with the chunks that it holds; with pack, which keeps whole chunks in the order of their rank up to the first that does not fit, and left_of, which says what a cut leaves of each part; beside prompt_shipped, which joins everything and cuts at the limit; with the exact output for five chunks and one practice variation, which skips a chunk that does not fit and tries the next.',
  'inputs': [
   'INSTRUCTIONS, QUESTION, and CHUNKS, written inline in solution.py: two texts and a list of five texts in the order of their rank; and LIMIT, 60 tokens. A token is a word',
   'The practice variation uses the same parts',
  ],
  'outputs': [
   'size returns a number of tokens; prompt_shipped returns a text; left_of returns a list of numbers; pack returns a list of chunks; build returns the prompt and the chunks that it holds',
   'python solution.py prints a row for each part with its tokens and what is left of it as shipped and by the rule, the tokens of each prompt, the last words of each prompt, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints for each chunk whether it is kept when the packing stops at the first chunk that does not fit and when it skips that chunk, the room used each way, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network; no model is called: the chunks come in the order of their rank',
   'The room of the instructions and of the question comes off first; a chunk is in the prompt whole or not at all; the packing stops at the first chunk that does not fit; a limit that cannot hold the fixed parts raises an error; the functions never modify their inputs',
   'What shipped is kept in the file, so that the two ways can be compared on the same parts',
   'Ordinary Python only: split and len, plus equals on a list, join, a slice that cuts blindly, a running total, break, min and max to clamp, a list built from three lists, two results from one function, raise ValueError, and assert with a message; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the row for each part, the tokens of each prompt, the last words of each prompt, and OK',
   'Every packing equals one made another way, from the running totals of the sizes, for every room from 0 to 90 and for 2,000 seeded queries, and every line of a prompt by the rule is a whole part',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for three wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on the seeded queries: the question is whole in 8 of 2,000 prompts and a chunk is cut in the middle in 1,958, against a whole question in every prompt and the chunk with the answer in 1,827 by the rule',
  ],
 },
 'python': {'package': 'context_budget', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/parts.json', 'description': 'The limit, the instructions, the five chunks, and the question exactly as solution.py defines them; the animation runs on this copy and a Python test pins it to the file.', 'sha256': sha('parts.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'The name and the tokens of each part, what the cut as shipped leaves of each, the room of the chunks, the chunks that the rule keeps and the tokens of its prompt, and the same for the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/ContextBudgetViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. A bar is a part of the prompt, as wide as its tokens, and a line stands after the sixtieth token. The first row has all the parts in their order, each with its name and its tokens: the instructions, the five chunks, and the question, 82 tokens. The second row is the prompt as shipped: first all the parts joined, and then the cut, after which everything past the line is an outline: 10 of the 14 tokens of chunk 4, chunk 5, and the question, in red. The third row is the rule: the instructions and the question get their room first, the question at the end of the room; then chunk 1 and chunk 2 are added whole, and chunks 3, 4, and 5 stand past the line as outlines; the gap of 6 tokens before the question is the room that is not used. The last row is the practice variation, in which chunk 5 fills that gap. Lines at the bottom give the results. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/contextBudgetModel.js, a JavaScript port of size, left_of, and pack, and of the pack of the practice answer, that runs on python/fixtures/parts.json. tests/fill-the-context-budget-with-whole-chunks-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, and that for every room from 0 to 90 both packings and what a cut leaves equal ones found another way. The test also asserts that the first row holds every part as a bar as wide as its tokens with its name and its tokens, that as shipped the bars end at the sixtieth token exactly and the pieces past it are outlines, with the question in red, that by the rule the question ends at the limit, the kept chunks are whole, and the chunks that are left out are outlines past the line, that the chunks are added one after another after the room is set aside, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
