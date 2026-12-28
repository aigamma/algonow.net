"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/split-a-chunk-the-embedder-cannot-read-whole')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_seven_chunks_three_of_them_longer_than_the_embedder_reads',
  'The input is a limit of 20 words, seven chunks of 42, 10, 37, 14, 36, 13, and 13 words, five questions, and 32 stop words; three chunks have three sentences each and more than 20 words, no sentence is longer than 20 words, and in the chunk refunds the embedder stops one word before the word closed.'),
 ('python-constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'A slice that asks for more than there is gives what there is; the ampersand between two sets gives the words in both; replace twice and split gives the words; split with a separator gives the sentences; max with zero; a list that is started again leaves the one that was put away as it was; a pair compares by its first item; raise ValueError carries its message.'),
 ('embedder', 'failure', L, 'test_the_embedder_reads_the_limit_and_drops_the_rest_without_an_error',
  'The vector of the refunds chunk is the vector of its first 20 words: the word closed, at place 21, is not in it, and no error is raised; stop words are left out, and with a limit of 5 the vector holds refund and sent.'),
 ('match', 'correctness', L, 'test_match_is_the_cosine_of_two_sets',
  'match gives 1 for the same set, 0 for nothing in common or an empty set, a half for one word of four against a vector of one word, and the same number whichever of the two is named first.'),
 ('as-shipped', 'failure', L, 'test_as_shipped_one_vector_for_each_chunk_whatever_its_length',
  'as_shipped makes seven vectors; the vector of refunds holds refund and card and not closed, bank, money, or wire; never_read counts 55 words, 22 of refunds, 17 of exports, and 16 of keys. An embedder that reads 42 words reads every chunk whole and still sends the question about the closed card to cards.'),
 ('pieces', 'correctness', L, 'test_pieces_packs_whole_sentences_and_refuses_one_that_does_not_fit',
  'pieces gives 16, 14, and 12 words for refunds, one piece for a text that fits, one piece for two sentences that fit together, and no piece for an empty text; a sentence of exactly the limit fits and one word more is refused with ValueError.'),
 ('by-the-rule', 'correctness', L, 'test_by_the_rule_every_word_is_in_a_vector',
  'by_the_rule makes 13 vectors under the names of their chunks; the vectors of a chunk together hold every word of it that says something, where the one vector as shipped holds less for three chunks; every chunk is measured against the limit of the embedder.'),
 ('search', 'correctness', L, 'test_search_names_the_chunk_of_the_best_vector',
  'search returns the first of two equal matches, the smaller of two vectors with the same shared word, and no name when nothing matches; the question is read by the same embedder, so its word at place 21 is not in its vector.'),
 ('shipped-wrong', 'failure', L, 'test_as_shipped_three_questions_find_another_chunk',
  'As shipped the five questions find refunds, cards, links, seats, and password: 2 of 5 are right. The question about a closed card shares one word with the vector of refunds, for a match of 0.166667, and two with the vector of cards, for 0.447214.'),
 ('rule-right', 'evaluation', L, 'test_with_the_rule_every_question_finds_its_chunk',
  'With the rule every question finds its chunk; the second piece of refunds holds card, closed, and money and matches the question about a closed card with 0.566947.'),
 ('inputs', 'correctness', L, 'test_inputs_are_not_modified',
  'Both indexes, the search, and never_read leave the chunks and the questions as they are.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that shows the ValueError it got, and writes nothing to stderr; a version that keeps the long sentence whole and a version that leaves it out are caught by the second check.'),
 ('starter-catches-cut-every-twenty', 'failure', L, 'test_starter_check_catches_a_cut_every_twenty_words',
  'A version that cuts a long sentence every 20 words is caught by the third check: 45 words give 20, 20, and 5.'),
 ('starter-catches-unequal-parts', 'failure', L, 'test_starter_check_catches_parts_that_are_not_nearly_equal',
  'A version with one size for every part is caught by the fourth check: 43 words and a limit of 7 give six parts of 7 and one of 1. A version that rounds each size down, so that the longer part comes last, passes.'),
 ('starter-catches-no-packing', 'failure', L, 'test_starter_check_catches_a_version_that_gives_every_sentence_a_piece_of_its_own',
  'A version that gives every sentence a piece of its own is caught by the last check: the two short sentences come out as 10 and 7 words, and not as one piece of 17.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, with a whole division and a remainder, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-nearly-equal-parts', 'evaluation', L, 'test_answer_cuts_a_long_sentence_into_parts_of_nearly_equal_length',
  'The answer cuts 45 words into 15, 15, and 15 and 61 words into 16, 15, 15, and 15, keeps a sentence before and after the long one in pieces of their own, and cuts the chunks of the lesson as before.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, and the practice file has the words_of and, as shipped, the pieces of the worked example.'),
 ('chunks-fixture', 'correctness', L, 'test_chunks_fixture_is_the_lesson_input',
  'chunks.json, which the animation embeds and searches, holds exactly the limit, the stop words, the chunks, and the questions that the files define, with the text of the practice variation.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: for every chunk its words, the words that are read, and the sizes of its pieces; for every question the chunk that each index names, with the best score; for the question about the closed card the sentences of its chunk, the chunk that is found as shipped, and the two scores; the totals; and the parts of the practice variation.'),
 ('seeded-chunks', 'evaluation', M, 'test_the_chunks_are_300_seeded_ones_and_219_are_longer_than_the_embedder_reads',
  'The 300 seeded chunks are the same for the same seed; 219 are longer than 20 words, and 5,339 of 10,781 words, 49.52 percent, are past the limit.'),
 ('seeded-shipped', 'failure', M, 'test_as_shipped_three_of_four_questions_about_an_unread_sentence_find_another_chunk',
  'With one vector for each chunk 936 of 1,500 questions find their chunk; of the 410 that ask about a sentence the embedder never read, 113 do.'),
 ('seeded-rule', 'evaluation', M, 'test_with_the_rule_261_questions_gain_their_chunk_and_121_lose_it',
  'With the rule there are 820 vectors and 1,076 questions find their chunk, 287 of the 410 about an unread sentence; 261 questions gain their chunk and 121 lose it to a piece of another one, and of the 807 about a sentence that was read 71 lose it and 25 gain it.'),
 ('seeded-cut-every-twenty', 'failure', M, 'test_a_cut_every_twenty_words_is_worse_than_no_cut_at_all',
  'A new piece every 20 words leaves 69 last pieces of fewer than 5 words and finds 623, where no cut at all finds 936; one sentence a piece finds 1,052 with 992 vectors.'),
 ('seeded-whole-chunk', 'evaluation', M, 'test_an_embedder_that_reads_the_whole_chunk_finds_more_than_the_pieces_do',
  'One vector for each chunk from an embedder that reads 40 words finds 1,147, and from one that reads everything 1,231, where the pieces of the rule find 1,076.'),
 ('seeded-subject', 'evaluation', M, 'test_the_gain_depends_on_how_often_a_question_names_the_subject_of_its_chunk',
  'When no question names the subject of its chunk the rule finds 886 where what shipped finds 703; when every question names it, 1,277 and 1,182.'),
 ('seeded-other-seeds', 'evaluation', M, 'test_other_seeds_give_the_same_picture',
  'Two other sets of chunks and questions give 950 and 907 found as shipped and 1,088 and 1,084 with the rule.'),
 ('seeded-embedder', 'correctness', M, 'test_the_embedder_holds_what_one_made_another_way_holds',
  'On 200 seeded lists of words the vector of the embedder is that of an embedder made another way.'),
 ('seeded-match', 'correctness', M, 'test_the_match_is_the_cosine_made_another_way',
  'On 300 seeded pairs of sets the match is that of a match made another way, to 12 decimals, and the same whichever vector is named first.'),
 ('seeded-pieces', 'correctness', M, 'test_the_pieces_are_those_of_a_version_made_another_way',
  'On 150 seeded texts and limits the pieces are those of a version made another way, keep every word once and in order, and are never over the limit.'),
 ('seeded-search', 'correctness', M, 'test_the_search_names_the_chunk_that_a_search_made_another_way_names',
  'On 200 seeded questions and both indexes the search names the chunk that a search made another way names, wherever one score is the best.'),
 ('seeded-answer', 'evaluation', M, 'test_the_practice_answer_keeps_every_word_and_cuts_into_nearly_equal_parts',
  'On 200 seeded texts with long sentences the practice answer keeps every word once and in order with no piece over the limit, and a sentence of up to 200 words gets as few parts as fit, of nearly equal length.'),
 ('seeded-long-sentences', 'failure', M, 'test_long_sentences_are_refused_by_the_worked_example_and_cut_by_the_practice_answer',
  'When 53 sentences are longer than the limit the worked example refuses 48 of 300 chunks; the practice answer cuts them and finds 1,070, and a cut of every long sentence every 20 words, with 15 pieces of fewer than 5 words, finds 923.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'split-a-chunk-the-embedder-cannot-read-whole',
 'track': 'rag',
 'language': 'python',
 'system': {
  'context': 'Orbit embeds every chunk of its help pages for search. An embedding model reads a fixed number of tokens and no more, and a chunk that was longer was not refused: the embedder made a vector of the first part and reported nothing about the rest. Three of the seven chunks here are longer than the 20 words that the stand-in embedder of the lesson reads, so 55 of 165 words were in no vector, and three of five questions found another chunk.',
  'request': 'A worked Python example of one action: by_the_rule, which measures every chunk against the limit of the embedder before it is embedded and splits a chunk that is longer into pieces of whole sentences that fit, each with a vector under the name of its chunk; with words_of, a stand-in embedder, match, as_shipped, pieces, search, and never_read, the exact output for seven chunks and five questions, and one practice variation that cuts a sentence that is itself too long.',
  'inputs': [
   'LIMIT, STOP, CHUNKS, and QUESTIONS, written inline in solution.py: the words the stand-in embedder reads, the words it leaves out of a vector, seven chunks with a name and a text, and five questions with the name of the chunk that answers each',
   'No model and no network: the embedder is a function in the file that makes a set of the words it reads, and a match is the cosine of two sets. The practice variation has a text with one sentence of 45 words',
  ],
  'outputs': [
   'as_shipped and by_the_rule return an index, a list of pairs of a chunk name and a vector; pieces returns lists of words; search returns the name of the chunk whose vector matches a question best; never_read returns a count of words',
   'python solution.py prints for each chunk its words, the words that are read, and its pieces, then the vectors and the words in no vector each way, then for each question the chunk that each index finds, the questions each way gets right, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the sizes of the pieces of the long sentence and of the whole text, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'The embedder is a stand-in that knows words and no meanings, so that what is in a vector can be read; its limit is counted in words, where a real one counts tokens',
   'What shipped is in the file as as_shipped, and both indexes are searched by the same search; a sentence that fits no piece is refused with ValueError and never cut in silence',
   'Ordinary Python only: a slice that stops at the limit, a set built in a loop, the words two sets share, replace twice and then split, split with a separator, a list that is put away and started again, raise ValueError, a pair as the best so far, max with zero, and assert with a message; no classes, regular expressions, or comprehensions',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the seven chunks, the vectors and the words in no vector each way, the five questions, and OK',
   'The embedder, the match, the pieces, and the search give what versions made another way give, on seeded input; with the rule every word of a chunk that says something is in one of its vectors, and no piece is longer than the limit',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for five wrong versions; two versions written another way pass; practice_answer.py run alone exits 0 and matches expected-practice-output.txt',
   'On 300 seeded chunks 936 of 1,500 questions find their chunk as shipped and 1,076 with the rule; the costs and limits are measured too: 820 vectors for 300 chunks, 121 questions that lose their chunk while 261 gain it, a cut every 20 words that finds fewer than no cut at all, and an embedder that reads everything, which finds more than the pieces do',
  ],
 },
 'python': {'package': 'embed_limit', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/chunks.json', 'description': 'The limit, the stop words, the seven chunks, and the five questions exactly as the files define them, with the text of the practice variation; the animation embeds and searches this copy and a Python test pins it to the files.', 'sha256': sha('chunks.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'For every chunk its words, the words that are read, and the sizes of its pieces; for every question the chunk that each index names, with the best score; for the question that the picture follows the sentences of its chunk and the chunk that is found as shipped; the totals; and the parts of the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/EmbedLimitViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. The chunk refunds stands as three lines, one for each sentence, 42 words in all. The embedder reads 20 words, which turn bright one after another; the 22 words after them turn red, and a note says that no error was raised. Then a question about a closed card appears with the short chunk cards; bars under the words show that only one word of the question is in the vector of refunds and two are in the vector of cards, and the scores, 0.17 and 0.45, say that cards is found. Then the rule splits the chunk into three pieces of 16, 14, and 12 words, a green bar and a note for each, and every word is bright; the second piece holds three words of the question and matches with 0.57, so refunds is found. A table then gives the chunk that each index finds for all five questions, 2 of 5 right as shipped and 5 of 5 with the rule. Last come two rows of bars for the practice variation: a sentence of 45 words cut every 20 words, with a short red last part, and cut into three equal parts. Lines at the bottom give both results and the practice variation.',
  'correctness': 'The animation is driven by visuals/embedLimitModel.js, a JavaScript port of words_of, embed, match, as_shipped, pieces, by_the_rule, search, and never_read, and of the pieces of the practice answer, that really embeds, splits, and searches python/fixtures/chunks.json. tests/split-a-chunk-the-embedder-cannot-read-whole-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the Python suite derives from the real functions, checks the port against versions made another way on seeded input, runs it on eight other inputs, and checks the words, the bars under them, the notes, the table, the practice bars, the order of the steps, and the final frame.',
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
