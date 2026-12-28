import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/shuffle-buffer-for-a-streamed-dataset')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_three_files_of_four_tickets_with_one_label_each',
  'The input is three files of four tickets, b1 to b4, o1 to o4, and r1 to r4, with no ticket twice; the buffer holds 4, a batch is 4, and the seed is 0.'),
 ('shipped-in-order', 'failure', L, 'test_as_shipped_the_files_are_read_one_after_another_and_every_batch_holds_one_label',
  'in_order hands out the files one after another, so the three batches are the three files and each holds one label.'),
 ('buffer-mixes', 'correctness', L, 'test_the_buffer_hands_out_every_ticket_exactly_once_in_a_mixed_order',
  'With the seed 0, shuffled hands out b4 o1 b1 b3 o2 r1 o4 r2 b2 o3 r4 r3: every ticket once, in batches of two, two, and three labels.'),
 ('draws-replayed', 'correctness', L, 'test_the_draws_of_the_seed_replayed_another_way_give_the_same_order',
  'The spots 3 3 0 2 3 3 2 3 and the last order that the seed draws, written down by a recording generator and replayed through a buffer written another way, give the same order, and writing them down does not change them.'),
 ('reach-of-the-buffer', 'correctness', L, 'test_a_ticket_comes_out_at_most_size_minus_one_places_early',
  'With the seed 0 a ticket comes out at most 3 places early and 7 late, and the first batch holds no refund ticket; for eight sizes and forty seeds no ticket is more than the size less one places early.'),
 ('size-one-and-whole', 'correctness', L, 'test_a_buffer_of_one_changes_nothing_and_one_as_large_as_the_stream_shuffles_it_all',
  'A buffer of 1 hands the stream out unchanged, a buffer as large as the stream gives the list shuffled by the same seed, and a larger one does no more.'),
 ('lazy-and-bounded', 'correctness', L, 'test_nothing_is_read_before_the_first_ticket_is_asked_for_and_never_more_than_the_buffer_holds',
  'Making the generator reads nothing from the stream; the first ticket comes when one more than the buffer holds has been read; and the stream is never more than the size of the buffer ahead of what came out.'),
 ('size-refused', 'failure', L, 'test_a_buffer_below_one_is_refused_when_the_first_ticket_is_asked_for',
  'A buffer of 0 or less raises ValueError with a message that says so, when the first ticket is asked for and not when the function is called.'),
 ('batches-cut', 'correctness', L, 'test_batches_cut_a_stream_and_keep_a_shorter_last_one',
  'batches cuts ten items into four, four, and two, adds no empty batch when the stream divides evenly, and hands out a list of its own each time.'),
 ('labels-and-count', 'correctness', L, 'test_the_labels_of_a_batch_and_the_count_of_batches_with_one_label',
  'labels_of gives the different first letters of a batch, and single_label_batches counts 3 for the stream as shipped and 0 for the mixed one, and counts a shorter last batch.'),
 ('read-once', 'correctness', L, 'test_a_generator_can_be_read_once',
  'A second pass over a generator finds it used up.'),
 ('seeded', 'correctness', L, 'test_the_same_seed_gives_the_same_order_and_another_seed_another',
  'The same seed gives the same order, and fifty seeds give more than forty-five different orders.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'No function changes the files or a list it is given.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints a line beginning NOT OK that asks for b1 o1 r1 and shows b1 b2 b3, and writes nothing to stderr.'),
 ('starter-catches-shortest', 'failure', L, 'test_starter_check_catches_a_version_that_stops_with_the_shortest_file',
  'A version built on zip stops when the shortest file is used up, and is caught by the second check.'),
 ('starter-catches-emptied', 'failure', L, 'test_starter_check_catches_a_version_that_empties_the_files',
  'A version that takes tickets out of the files with pop is caught by the third check: the files have to be left as they were.'),
 ('longest-version-reaches-output', 'correctness', L, 'test_a_version_that_first_finds_the_longest_file_also_prints_the_expected_output',
  'A version written another way, which first finds the longest file and then goes place by place, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-in-turn', 'correctness', L, 'test_answer_reads_the_files_in_turn',
  'The answer hands out b1 o1 r1 b2 o2 r2 and so on, equals the columns of the files with the gaps left out, passes over a file that is used up, leaves the files as they were, and through the buffer gives three batches of three labels.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, and both carry the worked solution\'s files, settings, shuffled, batches, labels_of, and single_label_batches unchanged.'),
 ('tickets-fixture', 'correctness', L, 'test_tickets_fixture_is_the_lesson_input_with_the_draws_of_its_seed',
  'tickets.json, which the animation runs on, holds exactly the files and settings that solution.py defines and the draws that its seed makes, recomputed here from the real generator.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: the stream as shipped with its batches, each of the eight steps of the buffer with its spot, the ticket that goes out, and the ticket that comes in, what is left and the order it leaves in, the mixed batches, how far a ticket moved, the refusal message, and the same pass over the files read in turn.'),
 ('random-streams', 'correctness', M, 'test_random_streams_come_out_complete_and_never_more_than_size_minus_one_places_early',
  'On six hundred seeded random streams and buffer sizes every item comes out once, none more than the size less one places early, and the buffer never holds more than its size.'),
 ('random-replays', 'correctness', M, 'test_random_streams_equal_their_draws_replayed_another_way',
  'On six hundred seeded random streams the order equals the draws of the seed replayed through a buffer written another way, with one draw for every item that goes out while the stream runs.'),
 ('equally-likely', 'correctness', M, 'test_every_ticket_within_reach_is_equally_likely_to_come_first',
  'Over six thousand seeds each of six tickets comes first between 900 and 1,100 times with a buffer of six, and with a buffer of three only the first three tickets ever come first, each about a third of the time.'),
 ('random-files-in-turn', 'correctness', M, 'test_the_practice_answer_reads_random_files_in_turn',
  'On six hundred seeded random sets of files the practice answer equals the columns of the files with the gaps left out, and leaves the files as they were.'),
 ('random-batches', 'correctness', M, 'test_batches_of_random_streams_are_the_stream_cut_up',
  'On three hundred seeded random streams the batches joined together are the stream, all but the last have the full size, and none is empty.'),
 ('large-as-shipped', 'evaluation', M, 'test_as_shipped_92_of_the_94_batches_hold_one_label',
  'Three files of a thousand tickets read in order give 94 batches of 32, of which 92 hold one label and none holds all three, and the first refund ticket comes in batch 63.'),
 ('large-buffer-10', 'evaluation', M, 'test_a_buffer_much_smaller_than_a_file_changes_almost_nothing',
  'With a buffer of 10, over twenty seeds, 89 to 92 batches hold one label, the first refund ticket comes in batch 63, and no batch holds all three labels.'),
 ('large-buffer-100', 'evaluation', M, 'test_a_buffer_of_a_tenth_of_a_file_still_leaves_two_thirds_of_the_batches_with_one_label',
  'With a buffer of 100, over twenty seeds, 64 to 71 batches hold one label, the first refund ticket comes in batch 60 or 61, and at most one batch holds all three labels.'),
 ('large-buffer-1000', 'evaluation', M, 'test_a_buffer_as_large_as_a_file_mixes_each_file_with_the_next_only',
  'With a buffer of 1,000, over twenty seeds, at most 2 batches hold one label, the first refund ticket comes in batch 32 to 34, and 59 to 63 batches hold all three labels.'),
 ('large-buffer-3000', 'evaluation', M, 'test_a_buffer_as_large_as_the_dataset_is_a_full_shuffle',
  'With a buffer of 3,000, over twenty seeds, no batch holds one label, the first batch has a refund ticket, and all 94 batches hold all three labels.'),
 ('large-in-turn', 'evaluation', M, 'test_files_read_in_turn_need_only_a_small_buffer',
  'With the files read in turn and a buffer of 100, over twenty seeds, all 94 batches hold all three labels; read in turn without a buffer the order is the same every time.'),
 ('lesson-thousand-seeds', 'evaluation', M, 'test_the_lesson_example_over_a_thousand_seeds',
  'For the twelve tickets of the lesson over a thousand seeds, no batch holds one label in 825, one does in 168, all three do in 7, and the first batch never holds a refund ticket.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'shuffle-buffer-for-a-streamed-dataset',
 'track': 'data-pipelines',
 'language': 'python',
 'system': {
  'context': 'Orbit trains a ticket classifier on a dataset that is too large to hold in memory, so the loader reads it as a stream. The export wrote one file for each label, billing, outage, and refund, and the loader read the files one after another, so the model saw one label for batch after batch and then the next.',
  'request': 'A worked Python example of one action: shuffled(stream, size, rng), a generator that holds at most size items, hands out one of them at random for every further item of the stream, puts the new item in its place, and shuffles what is left at the end; beside in_order, what shipped; with batches, labels_of, and single_label_batches to measure both, the exact output for three files of four tickets, and one practice variation, interleaved.',
  'inputs': [
   'FILES, written inline in solution.py: three lists of four tickets; a ticket is a short text whose first letter is its label',
   'BUFFER 4, the tickets the buffer holds; BATCH 4, the tickets in a batch; SEED 0, for random.Random',
   'The practice variation uses the same files, and reads them in turn',
  ],
  'outputs': [
   'shuffled is a generator of the items of the stream in a mixed order; batches is a generator of lists',
   'python solution.py prints the three batches as shipped, each with one label, the three batches with the buffer, b4 o1 b1 b3, o2 r1 o4 r2, and b2 o3 r4 r3, that 3 of 3 batches hold one label as shipped and 0 of 3 with the buffer, that a ticket came out at most 3 places early and 7 late, the refusal of a buffer of 0, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the files read in turn, the three batches that come out of the same buffer, each with all three labels, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'Every item comes out exactly once; the buffer never holds more than its size; no item comes out more than the size less one places early; nothing is read from the stream before the first item is asked for; a size below 1 raises ValueError; the same seed gives the same order; the functions never modify their inputs',
   'What shipped is kept in the file, so that the two orders can be compared on the same files',
   'Ordinary Python only: generator functions with yield, one generator handed to another, continue, random.Random with a seed and its randrange and shuffle, a list entry replaced by index, a set, enumerate with start, str.join, raise ValueError with try and except, and assert; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the six batches, the count, how far a ticket moved, the refusal, and OK',
   'The draws of a seed, written down and replayed through a buffer written another way, give the same order for the lesson and for six hundred seeded random streams, on which every item comes out once and none more than the size less one places early',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for a version that stops with the shortest file and one that empties the files; a version that first finds the longest file prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on three files of a thousand tickets over twenty seeds: 92 of 94 batches hold one label when read in order, 89 to 92 with a buffer of 10, 64 to 71 with a buffer of 100, at most 2 with a buffer of 1,000, and none with the files read in turn and a buffer of 100',
  ],
 },
 'python': {'package': 'shuffle_buffer', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/tickets.json', 'description': 'The three files and the settings exactly as solution.py defines them, with the random draws of the seed for the worked example and for the practice variation, which a browser cannot make; the animation runs on this copy and a Python test recomputes it from the real generator.', 'sha256': sha('tickets.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'The stream as shipped with its batches, every step of the buffer with its spot and the two tickets it moves, what is left and the order it leaves in, the mixed batches, how far a ticket moved, the refusal message, and the same pass over the files read in turn, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/ShuffleBufferViz.jsx',
  'description': 'A short animation of the worked example, about thirty-eight seconds in all. The top row is the stream in the order of the files, twelve tickets colored by label and cut into the three batches that shipped, each marked as holding one label. A buffer of four spots sits in the middle. It fills with the first four tickets. Then, for every further ticket, a frame marks the spot that was drawn at random, the ticket in it moves down into a third row of what came out, and the new ticket moves from the stream into the free spot; a ticket that has left the stream stays there as an outline. The first two tickets are shown slowly, o1 pushing out b4 and then o2 pushing out o1, and the next six quickly. When the stream ends, the four tickets left in the buffer leave in a shuffled order, b2 o3 r4 r3. The labels of the three new batches then appear, b o, o r, and b o r, with the count, 3 of 3 with one label as shipped and 0 of 3 with the buffer, and a line that no ticket came out more than 3 places early. The last step adds a row for the practice variation, the files read in turn through the same buffer, where every batch holds all three labels. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/shuffleBufferModel.js, a JavaScript port of in_order, shuffled, batches, labels_of, single_label_batches, and the practice answer\'s interleaved, written as generators like the Python, that runs on python/fixtures/tickets.json; the random draws of the seed are read from that fixture, which a Python check recomputes from the real generator. tests/shuffle-buffer-for-a-streamed-dataset-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, that the port equals a buffer written another way, that at every twentieth of a second each of the twelve tickets is in exactly one place, the stream, a spot, on its way, or out, and the buffer never holds more than four, that every step marks the spot that was drawn and leaves the spots as the Python run had them, that the tickets come out in the order of the Python run, that the captions carry the measured results in the tickets and numbers solution.py prints, and that no step takes anything back. drawScene is exercised against a bare context at sampled moments.',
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
