"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/compare-vectors-of-one-embedding-model-only')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_eight_pages_and_two_were_edited_after_the_move',
  'The input is vectors of 256 places, two stand-in models, eight pages of which p4 and p7 were edited after the move, and five questions: three about pages that still have an old vector and two about edited pages.'),
 ('python-constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'A list times a number is a list of zeros; a number is built up letter by letter with ord and the remainder turns it into a place; zip with strict=True raises ValueError for two lengths; pairs sort by their first part and then by their second.'),
 ('embed', 'correctness', L, 'test_embed_gives_a_word_one_place_and_the_two_models_different_places',
  'embed gives password place 155 under the old model and place 251 under the new one, counts a word that comes twice as 2, gives both models vectors of 256 places, and does not depend on the order of the words.'),
 ('cosine', 'correctness', L, 'test_cosine_is_one_for_the_same_direction_and_zero_for_nothing_in_common',
  'cosine is 1 for the same direction, 0 for nothing in common and for a vector of zeros, and raises ValueError for two lengths; one text under the two models gives 0.06 where it gives 1 under one model.'),
 ('as-built', 'correctness', L, 'test_as_built_leaves_two_models_in_one_index',
  'as_built gives every page a record with its name, text, model, and vector: the new model for the two edited pages and the old model for the other six.'),
 ('ranked', 'correctness', L, 'test_ranked_puts_the_best_match_first',
  'ranked puts the page about the password first for the first question, and the seven pages with nothing in common after it in the order of their names.'),
 ('shipped-noise', 'failure', L, 'test_as_shipped_a_page_with_an_old_vector_scores_like_noise',
  'As shipped the questions about the two edited pages find them; for the other three the right page stands at place 5, 2, and 5, behind pages that only happen to share a place of the vector.'),
 ('rule-refuses', 'failure', L, 'test_by_the_rule_refuses_an_index_of_two_models',
  'by_the_rule refuses an index in which 6, 2, 8, or 1 of 8 chunks have no vector of the model of the question, and says how many; an index of one model is searched.'),
 ('one-model', 'evaluation', L, 'test_with_one_model_every_question_finds_its_page',
  'With every page under the new model 5 of 5 questions find their page first, and so do 5 of 5 with pages and questions under the old model: it is the mix that fails, and neither model.'),
 ('embedded-again', 'correctness', L, 'test_embedded_again_gives_every_chunk_a_vector_of_one_model',
  'embedded_again embeds six pages again from their text, keeps the two that had the right model as they are, loses no page, and counts what it did.'),
 ('inputs', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions leave the pages, the list of edited pages, and the index as they are.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that names the model it got, and writes nothing to stderr; as shipped the search moves to the new model as soon as one page has a new vector, and 3 of 5 questions find their page.'),
 ('starter-catches-oldest', 'failure', L, 'test_starter_check_catches_a_version_that_takes_the_oldest_model_that_is_whole',
  'A version that stops at the first model that every page has is caught by the second check: the search never leaves the old model.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, which counts the pages that have a vector of a model, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-whole-model', 'evaluation', L, 'test_answer_moves_to_a_new_model_only_when_every_page_has_its_vector',
  'The answer stays with the old model with 0, 1, and 7 of 8 pages done and moves to the new one with 8; a page that has a new vector alone leaves no model that covers every page, and the search then refuses.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, the practice file has the stand-in models, the cosine, the pages, and the questions of the worked example, and as shipped it chooses a model that any page has.'),
 ('pages-fixture', 'correctness', L, 'test_pages_fixture_is_the_lesson_input',
  'pages.json, which the animation runs on, holds exactly the two models, the pages, the edited pages, and the questions that the files define, with the pages that are done in the practice variation.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: the model of every page, for every question the match of every page as shipped and with one model, what the rule says, and what both versions of the practice variation use and find.'),
 ('seeded-run', 'evaluation', M, 'test_the_run_is_240_seeded_chunks_and_44_were_edited_after_the_move',
  'The seeded run has 240 chunks of 14 made-up words and 120 questions, and is the same for the same seed; 44 chunks were edited after the move, and 17 questions are about one of them.'),
 ('seeded-before', 'evaluation', M, 'test_before_the_move_114_of_120_questions_find_their_chunk',
  'With every chunk and every question under the old model 114 of 120 questions find their chunk first.'),
 ('seeded-shipped', 'failure', M, 'test_as_shipped_no_question_finds_a_chunk_that_has_an_old_vector',
  'As shipped after the move 16 of 120 questions find their chunk, and of the 103 whose chunk still has an old vector not one.'),
 ('seeded-after', 'evaluation', M, 'test_after_196_chunks_are_embedded_again_113_questions_find_their_chunk',
  'After the other 196 chunks are embedded again 113 of 120 questions find their chunk first, as many as before the move but one.'),
 ('seeded-own-model', 'failure', M, 'test_the_rule_refuses_the_seeded_index_and_a_search_of_the_new_vectors_alone_finds_no_more',
  'The rule refuses the seeded index with the count 196 of 240; a search that compares only the vectors of the question\'s own model finds the same 16 questions and cannot see 196 chunks.'),
 ('seeded-two-models', 'evaluation', M, 'test_one_text_under_two_models_has_almost_nothing_in_common',
  'The two vectors of one chunk under the two models have a cosine of 0.058 in the mean and of 0.375 at most, and both have 256 places.'),
 ('seeded-practice', 'evaluation', M, 'test_part_of_the_way_the_practice_answer_stays_with_the_old_model',
  'Part of the way through a change the practice file as shipped uses the new model and finds 10, 47, and 99 of 120 with a tenth, a half, and nine tenths of the chunks done; the answer stays with the old model and finds 114 until every chunk is done.'),
 ('seeded-other-seeds', 'evaluation', M, 'test_other_seeded_runs_tell_the_same_story',
  'Two other seeded runs give 115 before the move, 17 and 25 as shipped with none for a chunk that has an old vector, and 114 and 113 after the chunks are embedded again.'),
 ('seeded-embed-another-way', 'correctness', M, 'test_embed_and_cosine_are_those_made_another_way',
  'On 300 pairs of seeded texts embed gives the vector made from powers of the number of the model, and cosine the value made from sums and two lengths.'),
 ('seeded-ranked-another-way', 'correctness', M, 'test_ranked_is_the_ranking_made_another_way',
  'On 60 seeded indexes ranked gives the order of a ranking made with sorted and a key, under both models.'),
 ('seeded-one-model-same', 'correctness', M, 'test_what_shipped_is_right_on_an_index_of_one_model',
  'On an index of one model what shipped and the rule give the same ranking for 40 seeded questions.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'compare-vectors-of-one-embedding-model-only',
 'track': 'rag',
 'language': 'python',
 'system': {
  'context': 'Orbit moved its help search to a new embedding model, and the job that embeds pages only embeds a page when its text has changed. So after the move questions were embedded with the new model and compared with vectors of the old one. Both have the same length, so nothing failed: of five questions here, only the two about pages that were edited since find their page.',
  'request': 'A worked Python example of one action: by_the_rule, a search that refuses an index in which a chunk has no vector of the model of the question, and embedded_again, which gives every chunk a vector of one model; with two stand-in models, cosine, the index as the job built it, as_shipped, the exact output for eight pages, and one practice variation that keeps the search on the old model while a change is in progress.',
  'inputs': [
   'DIMS, MODELS, NOW, PAGES, EDITED, and QUESTIONS, written inline in solution.py: the places of a vector, the two stand-in models, the model that questions are embedded with, eight pages of a name and a text, the two pages that were edited after the move, and five questions with the page that answers each',
   'No embedding model and no vector store: a stand-in gives every word one of 256 places, differently for the two models, and the index is a list of records in the file',
  ],
  'outputs': [
   'embed returns a vector; cosine returns a match between 0 and 1; as_built returns the index as records with a name, a text, a model, and a vector; ranked, as_shipped, and by_the_rule return every page with its match, the best first; by_the_rule raises ValueError for an index of two models; embedded_again returns the index under one model and how many chunks it embedded',
   'python solution.py prints the models in the index, then for each question its page, the page that comes first as shipped, and the page that comes first with one model, then how many questions find their page each way and what the rule says about the index, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the model that the search uses part of the way through a change and at its end, with the questions that find their page, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'Every record of the index holds the name of the model that made its vector, and a question is compared only with vectors of its own model',
   'What shipped is in the file as as_shipped, and both ways rank with the same function',
   'Ordinary Python only: a list of zeros, a number built up letter by letter with ord, the remainder as a place, zip with strict=True, three running sums and a guard before a division, a list of dictionaries, a minus sign to sort the best first, raise ValueError with a count, try and except, and assert with a message; no classes, regular expressions, or comprehensions',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the five questions both ways, the refusal of the rule, and OK',
   'The stand-in model, the cosine, and the ranking are those made another way on seeded texts; on an index of one model what shipped and the rule give the same ranking',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for a wrong version; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'On 240 seeded chunks and 120 questions the questions that find their chunk go from 114 before the move to 16 as shipped and back to 113 after the other 196 chunks are embedded again; the limits are measured too: a search of the new vectors alone finds no more than what shipped, and a search that moves to the new model part of the way through a change loses most questions',
  ],
 },
 'python': {'package': 'one_model', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/pages.json', 'description': 'The two stand-in models, the eight pages, the edited pages, and the five questions exactly as the files define them, with the pages that are done in the practice variation; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('pages.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'The model of every page, for every question the match of every page as shipped and with one model, what the rule says about the index, and what both versions of the practice variation use and find, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/OneModelViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. Eight pages stand in rows, each with the model that made its vector. A question about a password is asked, and a bar grows beside every page for its match: the page about the password has an old vector, a short bar, and stands at place 5, while another page comes first in red. A question about an edited page finds it. A table lists all five questions as shipped. Then a line gives the refusal of the rule, the six pages with old vectors turn to the new model in green one by one, the first question is asked again, and its page is the only bar. The table gets a second column, and a last line shows the practice variation. Three lines at the bottom give the results.',
  'correctness': 'The animation is driven by visuals/oneModelModel.js, a JavaScript port of embed, cosine, as_built, ranked, as_shipped, by_the_rule, and embedded_again, and of both versions of the practice variation, that really embeds and ranks python/fixtures/pages.json. tests/compare-vectors-of-one-embedding-model-only-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the Python suite derives from the lesson files, checks the port on seeded texts against whole-number arithmetic and a ranking sorted another way, and checks what is drawn at every sampled moment.',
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
