"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/route-by-the-highest-hash-so-few-prompts-move')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_twelve_prompts_four_replicas_and_one_that_is_added',
  'The input is twelve prompts with different names, four replicas, and a fifth one that is not among the four.'),
 ('python-constructs', 'correctness', L, 'test_a_hash_is_read_as_a_number_and_max_takes_a_key',
  'The SHA-256 hash of a text is 64 signs of base sixteen, and int with 16 reads them as one number; the remainder runs below the divisor; max takes a key; and a list plus a list is a new list.'),
 ('number-of', 'correctness', L, 'test_number_of_is_the_sha256_hash_of_a_text_as_a_number',
  'number_of gives the SHA-256 hash of a text as a number, equal to one read from the bytes of the digest: the same number for the same text every time, and another for another letter.'),
 ('shipped-remainder', 'failure', L, 'test_what_shipped_takes_the_remainder_of_the_hash',
  'by_remainder gives the replica at the remainder of the hash for all twelve prompts, equal to a remainder made another way for lists of three, four, and five replicas.'),
 ('by-highest', 'correctness', L, 'test_by_highest_takes_the_replica_with_the_highest_hash_for_the_prompt',
  'by_highest gives the replica with the highest hash for each prompt, with four replicas and with five, equal to a choice made by sorting the replicas, and the same for all 24 orders of the list.'),
 ('remainder-moves-nine', 'failure', L, 'test_by_remainder_nine_of_the_twelve_prompts_move_when_a_replica_is_added',
  'By remainder nine of the twelve prompts move when the fifth replica is added: three to the new replica, and six to a replica that was there all along.'),
 ('highest-moves-two', 'correctness', L, 'test_by_highest_two_prompts_move_and_both_of_them_to_the_new_replica',
  'By highest hash two prompts move, meeting-notes and code-review, both to the new replica, and every other prompt stays where it was.'),
 ('taking-away', 'correctness', L, 'test_taking_a_replica_away_moves_only_its_own_prompts',
  'Taking the fifth replica away again moves the same two prompts back. Without node3, its three prompts go to their next choice, each to another replica, where ten prompts move by remainder.'),
 ('moved', 'correctness', L, 'test_moved_compares_two_lists_of_replicas_with_one_way_to_route',
  'moved gives nothing for no prompts and for the same replicas; another order of the same four replicas moves nothing by highest hash, and every prompt by remainder.'),
 ('limits', 'failure', L, 'test_the_rule_has_its_limits',
  'A replica that comes back under another name is a new replica: the three prompts of node3 move, and two of node4 as well, where nothing moves under its old name. These twelve prompts fall three to each replica.'),
 ('inputs-not-modified', 'correctness', L, 'test_inputs_are_not_modified',
  'The functions change neither the prompts nor the list of replicas, and moved builds a new list.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that shows the replica that route gave, and writes nothing to stderr; as shipped the first replica gets all three prompts of the one that is down, six of twelve.'),
 ('starter-catches-lowest', 'failure', L, 'test_starter_check_catches_a_version_that_takes_the_lowest_hash',
  'A version that takes the lowest hash among the replicas that are up is caught by the first check.'),
 ('starter-catches-next-in-list', 'failure', L, 'test_starter_check_catches_a_version_that_takes_the_next_replica_in_the_list',
  'A version that takes the next replica in the list after the one that is down gives node4 where the next choice is node2, and the second check catches it.'),
 ('starter-catches-second-choice-only', 'failure', L, 'test_starter_check_catches_a_version_that_looks_at_the_second_choice_only',
  'A version that looks at the second choice only gives a replica that is down as well, and the last check catches it.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, which sorts the replicas by their hash and takes the first that is up, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-route', 'correctness', L, 'test_answer_takes_the_highest_hash_among_the_replicas_that_are_up',
  'The answer gives the highest hash among the replicas that are up, equal to a choice made another way for four sets of replicas that are down; a prompt whose replica is up does not move; with node3 down each of the other three replicas has four prompts; and with two or three replicas down a prompt goes to its third or fourth choice.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, both carry the prompts, the replicas, the hash, and the by_highest of the worked example, and the starter takes the first replica that is up.'),
 ('prompts-fixture', 'correctness', L, 'test_prompts_fixture_is_the_lesson_input',
  'prompts.json, which the animation runs on, holds exactly the prompts, the replicas, and the one that is added that solution.py defines, and the replica that is down in the practice file.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: each prompt with its replica before and after the fifth one is added, both ways; the prompts that move each way; and the practice variation as answered and as shipped.'),
 ('simulated-names', 'evaluation', M, 'test_the_prompts_are_10000_names_and_the_requests_30000',
  'The measurement is 10,000 seeded prompt names, all different, and a seeded stream of 30,000 requests for 1,968 of 2,000 prompts.'),
 ('simulated-oracle', 'correctness', M, 'test_both_ways_to_route_are_the_ones_made_another_way',
  'For every 25th of the 10,000 names both ways to route equal the ones made another way, for four, five, and nine replicas.'),
 ('simulated-remainder', 'evaluation', M, 'test_by_remainder_four_prompts_in_five_move_when_a_fifth_replica_is_added',
  'By remainder 7,979 of 10,000 prompts move from four replicas to five, 8,894 from eight to nine, 9,451 from sixteen to seventeen, and 7,471 from four to three.'),
 ('simulated-highest', 'evaluation', M, 'test_by_highest_one_prompt_in_five_moves_and_only_to_the_new_replica',
  'By highest hash 1,967 of 10,000 prompts move from four replicas to five, 1,058 from eight to nine, and 592 from sixteen to seventeen, every one of them to the new replica; without the fourth of four replicas only its own 2,515 prompts move.'),
 ('simulated-even', 'evaluation', M, 'test_the_prompts_fall_evenly_and_a_new_name_for_a_replica_moves_four_in_ten',
  'Each of four replicas gets 2,435 to 2,549 of the 10,000 prompts. A replica that comes back under another name moves 3,919 prompts: its own 2,435, and 1,484 that the new name takes from the others.'),
 ('simulated-seen', 'evaluation', M, 'test_after_the_change_the_replicas_have_seen_fewer_prompts_by_remainder',
  'Of the first 2,000 requests after the fifth replica is added, 1,370 reach a replica that has seen their prompt by remainder and 1,840 by highest hash, where it is 1,984 with no change.'),
 ('simulated-ring', 'evaluation', M, 'test_a_ring_of_hashes_needs_many_points_to_be_even',
  'A ring of hashes with one point for each replica gives one replica 553 of 10,000 prompts and another 4,397; with 100 points each it is 2,282 to 2,734, and 1,826 prompts move from four replicas to five.'),
 ('simulated-built-in-hash', 'evaluation', M, 'test_the_built_in_hash_of_a_text_is_another_number_in_another_process',
  'Eight Python processes with eight seeds for the built-in hash do not agree on the place of one prompt, where SHA-256 gives the same place in every one; and for the lesson, 9 prompts move by remainder and 2 by highest hash.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'route-by-the-highest-hash-so-few-prompts-move',
 'track': 'serving',
 'language': 'python',
 'system': {
  'context': 'Each replica of Orbit\'s model keeps the long system prompts that it has worked on, so a request is fast on a replica that has seen its prompt before. The balancer that shipped sends a prompt to the replica at the place of its hash, divided by the number of replicas, with the remainder taken. Then a fifth replica was added. The remainders changed, most prompts went to a replica that had never seen them, and for a while every request was slow.',
  'request': 'A worked Python example of one action: by_highest(prompt, replicas), which sends a prompt to the replica whose hash together with the prompt is the highest, with number_of, which turns a text into a number that is the same in every process, and moved, which gives the prompts that go elsewhere when the replicas change; beside by_remainder, which is what shipped; with the exact output for twelve prompts and one practice variation, in which a replica is down.',
  'inputs': [
   'PROMPTS, REPLICAS, and ADDED, written inline in solution.py: twelve prompts by name, four replicas, and a fifth one that is added',
   'The practice variation adds DOWN, a set with the replicas that do not answer',
  ],
  'outputs': [
   'number_of returns a whole number; by_remainder and by_highest return the name of a replica; moved returns a list of prompts',
   'python solution.py prints for each prompt its replica before and after the fifth one is added, both ways, then the number of prompts that move each way, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints for each prompt its replica and its replica with one replica down, the number of prompts on each replica, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network; no model is called',
   'The hash is the same on every machine and in every run, so the built-in hash of a text is not used; the order of the list of replicas does not matter; a prompt moves only when the replica with its highest hash changes; the functions never modify their inputs',
   'What shipped is kept in the file, so that the two ways can be compared on the same prompts',
   'Ordinary Python only: hashlib.sha256 with encode and hexdigest, int with base 16, the remainder as a place in a list, texts put together with a plus sign, max with a key, a function handed over as a value, a list plus a list, assert inside a loop, and assert with a message; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: the replica of each prompt before and after, both ways, the two counts, and OK',
   'The hash equals one read from the bytes of the digest, and both ways to route equal ones made another way, for the lesson and for 10,000 seeded names',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for three wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'What shipped is measured on the seeded names: from four replicas to five, 7,979 of 10,000 prompts move by remainder and 1,967 by highest hash, every one of those to the new replica',
  ],
 },
 'python': {'package': 'highest_hash', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/prompts.json', 'description': 'The prompts, the replicas, and the one that is added exactly as solution.py defines them, and the replica that is down in the practice file; the animation runs on this copy and a Python test pins it to the files.', 'sha256': sha('prompts.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'Each prompt with its replica before and after the fifth one is added, both ways, the prompts that move each way, and the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/HighestHashViz.jsx',
  'description': 'A short animation of the worked example, about thirty-one seconds in all. Two pictures show the same twelve prompts, with a row for a prompt and a column for a replica, and a square in the column of the replica that the prompt goes to: by remainder on the left, and by highest hash on the right. The prompts come in one by one on four columns. Then a fifth column comes in for the new replica. In the first picture nine squares slide to another column and turn red, three of them to the new column, and a small square stays where each one was. Then, in the second picture, two squares slide, both to the new column, and the other ten stand where they stood. Lines at the bottom give both results and the result of the practice variation. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/highestHashModel.js, a JavaScript port of number_of, by_remainder, by_highest, and moved, and of the route of the practice answer and of the practice file as shipped, with its own SHA-256, that runs on python/fixtures/prompts.json. tests/route-by-the-highest-hash-so-few-prompts-move-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions, that its SHA-256 equals the one of the platform, and that both ways to route equal ones made another way for 162 names and four lists of replicas. The test also asserts that every prompt has a square in the column of its replica before the change, that the squares of the prompts that move stand in their new columns and are red, with a small square where each one was, that a square that moves stands halfway between its two columns at half of the slide, that the second picture does not move while the first one does, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
