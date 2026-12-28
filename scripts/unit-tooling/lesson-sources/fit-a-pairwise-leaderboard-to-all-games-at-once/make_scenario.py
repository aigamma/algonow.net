"""Run with the repository (or the scratch mirror) as the working directory."""
import hashlib, json, pathlib, re
root = pathlib.Path('scenarios/fit-a-pairwise-leaderboard-to-all-games-at-once')
def sha(name):
    return hashlib.sha256((root / 'python' / 'fixtures' / name).read_bytes()).hexdigest()
L = 'python/tests/test_lesson.py'
M = 'python/tests/test_measurements.py'
checks = [
 ('solution-exact-output', 'correctness', L, 'test_solution_prints_exactly_the_expected_output_when_run_alone',
  'solution.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-output.txt byte for byte.'),
 ('lesson-input', 'correctness', L, 'test_the_lesson_input_is_forty_games_between_four_prompts',
  'The input is 40 games between four prompts: plain won 14 and lost 15, steps 14 and 9, brief 5 and 13, strict 7 and 3; strict joins with game 24; ratings begin at 1000, a game moves a rating by 32 at most, and the fit takes at most 1,000 rounds.'),
 ('python-constructs', 'correctness', L, 'test_the_python_constructs_do_what_the_page_says',
  'replace turns commas into spaces, and split cuts at spaces and line ends, or at a mark that is handed over; a sorted pair is one key for two orders; a slice with a step of -1 turns a list around; a list of pairs sorts by its first place and then its second; a number of decimals can be a name inside a format.'),
 ('chance', 'correctness', L, 'test_chance_is_one_half_for_equal_ratings_and_ten_to_one_for_400_points',
  'chance is 0.5 for equal ratings and 0.909091 for 400 points more; for 300 seeded pairs of ratings it equals the chance written another way, and the two chances of a pair add up to one.'),
 ('elo', 'correctness', L, 'test_elo_moves_two_ratings_after_every_game_and_gives_what_it_takes',
  'A first game between two new prompts moves each by 16; after every one of the 40 games the ratings still add up to 1000 for each prompt; the ratings of the page come out for the file and for the file turned around, and no printed rating sits on a rounding edge.'),
 ('elo-order', 'failure', L, 'test_elo_depends_on_the_order_of_the_games',
  'Over 200 shuffled orders of the same 40 games, with the same wins, losses, and pairs, Elo puts strict first 124 times, steps 73 times, and plain 3 times; steps leads strict by 20.3 points in the order of the file and trails by 43.2 with the file turned around.'),
 ('counts', 'correctness', L, 'test_counts_gives_wins_losses_and_one_key_for_each_pair',
  'counts gives the wins and losses of every prompt, also 0, and the games of each pair under one key; the wins, the losses, and the pairs each add up to the 40 games, and are the same for the file turned around.'),
 ('centered', 'correctness', L, 'test_centered_keeps_every_ratio_and_brings_the_mean_of_the_logs_to_zero',
  'centered keeps the ratio of two strengths, brings the mean of the logs to 0, makes a single strength 1, and gives nothing for nothing.'),
 ('fit', 'correctness', L, 'test_fit_gives_every_prompt_the_wins_that_it_has_in_either_order',
  'fit gives strict 1.81, steps 1.33, plain 0.93, and brief 0.45, the same to nine places for the file turned around and for 20 shuffled orders; at these strengths every prompt expects exactly the wins that it has; the first and the third round are the ones that the page traces; two wins in three games are a strength twice as large.'),
 ('fit-refuses', 'failure', L, 'test_fit_refuses_a_prompt_that_never_won_or_never_lost',
  'fit raises ValueError that names the prompt when a prompt never lost or never won, where Elo takes such a prompt without a word; no games give no strengths.'),
 ('ranked-line', 'correctness', L, 'test_ranked_and_line_put_the_highest_first_and_inputs_are_not_modified',
  'ranked puts the highest score first and equal scores by name; line prints names and scores with the decimals asked for; the games and the scores stay as they were.'),
 ('starter-not-ok', 'failure', L, 'test_starter_reports_not_ok_as_shipped',
  'starter.py run alone exits 1, prints one line beginning NOT OK that shows what it got, and writes nothing to stderr; as shipped the strengths come back as they are; the practice file has the games and the fit of the worked example.'),
 ('starter-catches-no-mean', 'failure', L, 'test_starter_check_catches_a_version_without_a_mean_of_1000',
  'A version that does not center is caught by the first check: two prompts of one strength are at 1279.6 and not at 1000.'),
 ('starter-catches-log', 'failure', L, 'test_starter_check_catches_a_version_with_the_wrong_log',
  'A version with the natural log is caught by the second check: ten times the strength is 921 points and not 400.'),
 ('starter-catches-mean', 'failure', L, 'test_starter_check_catches_a_version_that_centers_on_the_mean_of_the_strengths',
  'A version that centers on the mean of the strengths, and not of their logs, is caught by the third check: the mean of the ratings is not 1000.'),
 ('starter-catches-in-place', 'failure', L, 'test_starter_check_catches_a_version_that_changes_the_strengths_it_was_given',
  'A version that writes the ratings into the dictionary it was given is caught by the last check.'),
 ('other-version-reaches-output', 'correctness', L, 'test_a_version_written_another_way_also_prints_the_expected_output',
  'A version written another way, with the product of the strengths and a log to the base 10, makes starter.py exit 0 and print expected-practice-output.txt byte for byte.'),
 ('answer-exact-output', 'correctness', L, 'test_answer_prints_exactly_the_expected_output_when_run_alone',
  'practice_answer.py copied alone into an empty directory and run with python -I -S exits 0 with empty stderr and prints expected-practice-output.txt byte for byte.'),
 ('answer-scale', 'correctness', L, 'test_answer_gives_400_points_for_ten_times_the_strength_and_a_mean_of_1000',
  'The answer gives strict 1102.8, steps 1049.2, plain 986.9, and brief 861.1, with a mean of 1000; for every pair of prompts the Elo chance of the two ratings is the chance that the two strengths give; the dictionary handed over stays as it was.'),
 ('answer-region', 'correctness', L, 'test_answer_and_starter_differ_only_inside_the_marked_region',
  'The practice answer and the starter are identical outside the one marked region, and the practice file has the games and the fit of the worked example.'),
 ('games-fixture', 'correctness', L, 'test_games_fixture_is_the_lesson_input',
  'games.json, which the animation rates and fits, holds exactly the names, the 40 games, and the settings that solution.py defines.'),
 ('trace-fixture', 'correctness', L, 'test_expected_trace_is_what_the_solution_does',
  'expected-trace.json equals the trace derived from the real functions: the rating of every prompt after each game for both orders, the three orders, the strengths of the fit for both orders, the chance, and the ratings of the practice variation; no number sits on the edge of its last place.'),
 ('seeded-leagues', 'evaluation', M, 'test_the_leagues_are_40_seeded_sets_of_300_games_between_6_models',
  'The measurement has 40 seeded leagues of 6 models and 300 games; the true strengths fall from the first model to the sixth, which plays only in the last 90 games; every model has a win and a loss.'),
 ('seeded-turned-around', 'failure', M, 'test_elo_puts_the_models_in_another_order_when_the_file_is_turned_around',
  'In 38 of 40 leagues Elo puts the six models in another order for the file turned around, and in 14 it names another first place.'),
 ('seeded-spread', 'failure', M, 'test_the_rating_of_one_model_moves_by_two_hundred_points_with_the_order',
  'Over 50 shuffled orders of one file, the rating of the model that moves most differs by 209.7 points in the mean, 168.2 at least and 262.9 at most, and the six models come out in 15 different orders in the mean.'),
 ('seeded-wrong-pairs', 'evaluation', M, 'test_the_fit_has_half_as_many_pairs_in_the_wrong_order',
  'Of 600 pairs of models, Elo has 65 in the wrong order for the file and 78 for the file turned around; the fit has 33.'),
 ('seeded-mean-and-step', 'evaluation', M, 'test_the_mean_of_many_orders_and_a_smaller_step_do_not_reach_the_fit',
  'The mean Elo of 50 shuffled orders has 45 pairs in the wrong order, and Elo with a step of 8 in place of 32 has 72.'),
 ('seeded-share-won', 'failure', M, 'test_the_share_of_games_won_ranks_a_model_with_weak_opponents_too_high',
  'With opponents drawn evenly the share of games won has 39 pairs in the wrong order; when the late model plays four of five games against the two weakest it has 50 where the fit has 38, and puts that model too high in 18 leagues where the fit does in 13.'),
 ('seeded-more-games', 'evaluation', M, 'test_more_games_help_the_fit_and_hardly_help_elo',
  'With 50, 100, 300, and 1,000 games Elo has 115, 102, 65, and 56 pairs in the wrong order and the fit 88, 73, 33, and 8; with 50 games the fit refuses 8 of 40 leagues, and with 100 games 2.'),
 ('seeded-fit-defined', 'correctness', M, 'test_the_fit_expects_the_wins_that_happened_and_does_not_depend_on_the_order',
  'In each of the 40 leagues the strengths of the fit expect the wins that happened to six places, and the fit of a shuffled file equals them to nine places.'),
]
doc = {
 'schemaVersion': 1,
 'slug': 'fit-a-pairwise-leaderboard-to-all-games-at-once',
 'track': 'evaluation',
 'language': 'python',
 'system': {
  'context': 'Orbit compares four versions of a prompt in pairs: a person reads the answers of two of them and says which one is better. That is a game, and the file has forty. The leaderboard that shipped kept an Elo rating for each prompt and moved it after every game, in the order of the file. Read from its last game to its first, the same file put another prompt in first place.',
  'request': 'A worked Python example of one action: fit(games), which gives every prompt a strength fit to all games at once, by repeating one step until no strength moves, so that the order of the games cannot matter, and refuses a prompt that never won or never lost; beside elo, what shipped; with the exact output for forty games in both orders, and one practice variation that puts the strengths on the scale of Elo.',
  'inputs': [
   'FILE, START, K, ROUNDS, and SMALL, written inline in solution.py: forty games as text, the winner first, in the order of the file; the rating a prompt begins with; how far a game can move a rating; the most rounds of the fit; and the step under which the fit ends',
   'A game has a winner and a loser, and no draw; the practice variation has the same games',
  ],
  'outputs': [
   'games_of returns (winner, loser) pairs; chance returns a number from 0 to 1; elo returns a rating for each prompt; counts returns wins, losses, and the games of each pair; fit returns a strength for each prompt; ranked returns the names, the highest first',
   'python solution.py prints the Elo ratings for the file and for the file turned around, the strengths of the fit, the first place each way, the chance that the first of the fit beats the second, and OK',
   'python starter.py prints NOT OK and exits 1 as shipped; after the practice change it prints the strengths as ratings, and OK',
  ],
  'constraints': [
   'Standard library only; each lesson file runs alone in an empty directory with python -I -S; no fixtures, credentials, or network',
   'The fit ends after a fixed number of rounds at the latest; its strengths are centered, so that the mean of their logs is 0; a prompt that never won or never lost raises ValueError, since no strength fits it',
   'What shipped is kept in the file, so that both rankings can be made from the same games',
   'Ordinary Python only: a text in three quotes with replace and split used twice, a power of ten, a dictionary that grows, get with a default and three dictionaries from one function, a sorted pair as a key, math.log and math.exp, raise ValueError, a loop with a limit and break, a list of pairs that sorts by itself, a slice with a step of -1, a format with a name for its decimals, and assert with a message; no classes, regular expressions, or comprehensions in the lesson files',
  ],
  'successCriteria': [
   'solution.py run alone exits 0 and its output equals expected-output.txt byte for byte: three lines of scores, the first places, the chance, and OK',
   'The strengths of the fit expect exactly the wins that happened, and are the same for the file turned around and for shuffled orders; Elo gives what it takes after every game',
   'starter.py run alone exits 1 with NOT OK and no traceback, and still reports NOT OK for four wrong versions; a version written another way prints expected-practice-output.txt byte for byte; practice_answer.py run alone exits 0 and matches that file',
   'On 40 seeded leagues Elo names another first place in 14 when the file is turned around and has 65 of 600 pairs in the wrong order, where the fit has 33; the limits are measured too: with 50 games the fit refuses 8 leagues',
  ],
 },
 'python': {'package': 'pairwise_fit', 'dependencies': 'stdlib', 'starterExitCode': 1},
 'fixtures': [
  {'path': 'python/fixtures/expected-output.txt', 'description': 'The exact standard output of solution.py run alone; the lesson page displays this file and the test compares the real run against it byte for byte.', 'sha256': sha('expected-output.txt')},
  {'path': 'python/fixtures/expected-practice-output.txt', 'description': 'The exact standard output of practice_answer.py run alone: the practice variation\'s expected result.', 'sha256': sha('expected-practice-output.txt')},
  {'path': 'python/fixtures/games.json', 'description': 'The names, the forty games in the order of the file, and the settings of Elo and of the fit exactly as solution.py defines them; the animation rates and fits this copy and a Python test pins it to the files.', 'sha256': sha('games.json')},
  {'path': 'python/fixtures/expected-trace.json', 'description': 'The Elo rating of every prompt after each game for the file and for the file turned around, the orders, the strengths of the fit for both orders, the chance, and the ratings of the practice variation, all derived from the Python files; the animation must replay it exactly.', 'sha256': sha('expected-trace.json')},
 ],
 'checks': [{'id': i, 'kind': k, 'description': d, 'file': f, 'function': fn} for i, k, f, fn, d in checks],
 'visuals': [{
  'kind': 'canvas',
  'path': 'visuals/PairwiseFitViz.jsx',
  'description': 'A short animation of the worked example, about thirty seconds in all. Two pictures stand side by side, with the games across and the rating upward, and lines for 900, 1000, and 1100. In the left one the ratings of the four prompts are drawn game by game in the order of the file, and at the end the names stand beside their lines with their ratings: steps is first. In the right one the same games are played with the file turned around: strict is first. A box marks the first place of each picture. Then the strengths of the fit are written in a column at the right, the strongest first, with the words both orders. Lines at the bottom give both results and the result of the practice variation, the strengths as ratings, which are also written under the fit and marked in both pictures at the same height. Step buttons, pause, restart; the site\'s motion preference sets the pace and the two-minute rest between repeats; the still setting paints the finished state once.',
  'correctness': 'The animation is driven by visuals/pairwiseFitModel.js, a JavaScript port of chance, elo, counts, centered, fit, and ranked, and of the on_the_elo_scale of the practice answer, that really rates and fits python/fixtures/games.json. tests/fit-a-pairwise-leaderboard-to-all-games-at-once-viz.test.mjs asserts that its trace equals python/fixtures/expected-trace.json, which the cited Python check derives from the real functions: 41 ratings of each prompt for each order to three places, and the strengths to six. It also asserts, for the lesson and for seeded leagues, that the strengths of the fit expect the wins that happened and do not depend on the order, and that Elo gives what it takes; another file of games, whose first place does not depend on the order, is traced and captioned. The test also asserts that every line has a point for each game at the height of its rating, that the names stand beside their lines and are moved apart where two would touch, that the boxes stand on the first place of each picture, that the fit is listed the strongest first, that the practice marks stand at the same height in both pictures, that the steps come in order, and that the captions carry the measured results in the names the Python output prints. drawScene is exercised against a bare context at sampled moments.',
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
