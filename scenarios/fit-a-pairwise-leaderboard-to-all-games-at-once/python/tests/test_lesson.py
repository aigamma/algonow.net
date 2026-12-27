"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: the Elo chance is compared
with one written another way, and the fit is checked against what defines it:
strengths that fit expect exactly the wins that happened (lesson_support.py).
Elo and the fit are measured on seeded leagues beside this file, in
test_measurements.py."""
import json
import math
import random
import unittest

from lesson_support import FIXTURES, PACKAGE, chance_another_way, expected, expected_wins, run_alone, run_source_alone, shuffled
from pairwise_fit import practice_answer, solution, starter
from pairwise_fit.solution import FILE, K, ROUNDS, SMALL, START, centered, chance, counts, elo, fit, games_of, line, ranked

GAMES = games_of(FILE)
BACK = GAMES[::-1]
NAMES = ["plain", "steps", "brief", "strict"]


def rounded(scores, digits):
    return {name: round(scores[name], digits) for name in NAMES}


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_forty_games_between_four_prompts(self):
        wins, losses, met = counts(GAMES)
        self.assertEqual([len(GAMES), GAMES[0], GAMES[-1], [wins[name] for name in NAMES], [losses[name] for name in NAMES], [START, K, ROUNDS, SMALL]], [40, ("steps", "plain"), ("plain", "strict"), [14, 14, 5, 7], [15, 9, 13, 3], [1000.0, 32.0, 1000, 1e-9]])
        self.assertEqual([min(place for place, game in enumerate(GAMES) if "strict" in game) + 1, all(winner != loser and winner in NAMES and loser in NAMES for winner, loser in GAMES), met],
                         [24, True, {("plain", "steps"): 16, ("brief", "plain"): 9, ("brief", "steps"): 5, ("brief", "strict"): 4, ("plain", "strict"): 4, ("steps", "strict"): 2}], "the fourth prompt joins with game 24 of 40")

    def test_the_python_constructs_do_what_the_page_says(self):
        self.assertEqual(["steps>plain".split(">"), "a>b,\n c>d ".replace(",", " ").split(), tuple(sorted(("steps", "plain"))), tuple(sorted(("plain", "steps"))), [1, 2, 3][::-1], 10 ** (400 / 400), 10 ** 0, {"a": 2}.get("b", 0)],
                         [["steps", "plain"], ["a>b", "c>d"], ("plain", "steps"), ("plain", "steps"), [3, 2, 1], 10.0, 1, 0])
        pairs = [(-1.5, "b"), (-2.0, "c"), (-1.5, "a")]
        pairs.sort()
        self.assertEqual([pairs, f"{1.2345:.{2}f}", f"{1055.509:.{1}f}", max(0.0, abs(-0.5)), round(math.exp(math.log(2.0)), 12)], [[(-2.0, "c"), (-1.5, "a"), (-1.5, "b")], "1.23", "1055.5", 0.5, 2.0],
                         "a list of pairs sorts by its first place and then its second, and a number of decimals can be a name inside a format")

    def test_chance_is_one_half_for_equal_ratings_and_ten_to_one_for_400_points(self):
        self.assertEqual([chance(1000, 1000), round(chance(1400, 1000), 6), round(chance(1000, 1400), 6), round(chance(1100, 1000), 4)], [0.5, 0.909091, 0.090909, 0.6401])
        rng = random.Random(11510)
        for _ in range(300):
            mine, theirs = 600 + 800 * rng.random(), 600 + 800 * rng.random()
            self.assertAlmostEqual(chance(mine, theirs), chance_another_way(mine, theirs), places=12)
            self.assertAlmostEqual(chance(mine, theirs) + chance(theirs, mine), 1.0, places=12)

    def test_elo_moves_two_ratings_after_every_game_and_gives_what_it_takes(self):
        self.assertEqual([elo([]), elo([("plain", "steps")]), rounded(elo(GAMES), 1), rounded(elo(BACK), 1), ranked(elo(GAMES)), ranked(elo(BACK))],
                         [{}, {"plain": 1016.0, "steps": 984.0}, {"plain": 996.2, "steps": 1055.5, "brief": 913.1, "strict": 1035.2}, {"plain": 1012.3, "steps": 1015.6, "brief": 913.3, "strict": 1058.8},
                          ["steps", "strict", "plain", "brief"], ["strict", "steps", "plain", "brief"]], "a first game between two new prompts moves each by half of the step")
        for count in range(41):
            self.assertAlmostEqual(sum(elo(GAMES[:count]).values()), START * len(elo(GAMES[:count])), places=6)
        for scores in (elo(GAMES), elo(BACK)):
            for value in scores.values():
                self.assertGreater(abs(value * 10 % 1 - 0.5), 0.1, "no printed rating sits on a rounding edge")

    def test_elo_depends_on_the_order_of_the_games(self):
        rng = random.Random(11511)
        firsts = {}
        for _ in range(200):
            order = shuffled(rng, GAMES)
            self.assertEqual(counts(order), counts(GAMES), "a shuffled file has the same wins, losses, and pairs")
            first = ranked(elo(order))[0]
            firsts[first] = firsts.get(first, 0) + 1
        self.assertEqual([firsts, round(elo(GAMES)["steps"] - elo(GAMES)["strict"], 1), round(elo(BACK)["steps"] - elo(BACK)["strict"], 1)], [{"strict": 124, "steps": 73, "plain": 3}, 20.3, -43.2],
                         "over 200 shuffled orders of the same 40 games Elo puts strict first 124 times, steps 73 times, and plain 3 times")

    def test_counts_gives_wins_losses_and_one_key_for_each_pair(self):
        wins, losses, met = counts([("steps", "plain"), ("plain", "steps"), ("steps", "plain"), ("brief", "plain")])
        self.assertEqual([wins, losses, met], [{"steps": 2, "plain": 1, "brief": 1}, {"plain": 3, "steps": 1, "brief": 0}, {("plain", "steps"): 3, ("brief", "plain"): 1}])
        wins, losses, met = counts(GAMES)
        self.assertEqual([sum(wins.values()), sum(losses.values()), sum(met.values()), counts(BACK) == counts(GAMES), counts([])], [40, 40, 40, True, ({}, {}, {})])

    def test_centered_keeps_every_ratio_and_brings_the_mean_of_the_logs_to_zero(self):
        got = centered({"a": 2.0, "b": 8.0})
        self.assertEqual([round(got["a"], 12), round(got["b"], 12), round(got["b"] / got["a"], 12), round(centered({"a": 5.0})["a"], 12), centered({}), round(sum(math.log(value) for value in centered({"a": 0.3, "b": 7.0, "c": 2.0}).values()), 12) == 0], [0.5, 2.0, 4.0, 1.0, {}, True])

    def test_fit_gives_every_prompt_the_wins_that_it_has_in_either_order(self):
        strengths = fit(GAMES)
        wins, losses, met = counts(GAMES)
        self.assertEqual([rounded(strengths, 2), ranked(strengths), ranked(fit(BACK)), round(strengths["strict"] / (strengths["strict"] + strengths["steps"]), 2)], [{"plain": 0.93, "steps": 1.33, "brief": 0.45, "strict": 1.81}, ["strict", "steps", "plain", "brief"], ["strict", "steps", "plain", "brief"], 0.58])
        rng = random.Random(11512)
        for order in [BACK] + [shuffled(rng, GAMES) for _ in range(20)]:
            again = fit(order)
            for name in NAMES:
                self.assertAlmostEqual(again[name], strengths[name], places=9, msg="the same strengths for any order of the games")
        for name in NAMES:
            self.assertAlmostEqual(expected_wins(strengths, GAMES)[name], wins[name], places=6, msg="strengths that fit expect the wins that happened")
            self.assertGreater(abs(strengths[name] * 100 % 1 - 0.5), 0.1, "no printed strength sits on a rounding edge")
        self.assertAlmostEqual(sum(math.log(value) for value in strengths.values()), 0.0, places=9)
        after = {}
        for count in (1, 3):
            solution.ROUNDS = count
            try:
                after[count] = rounded(fit(GAMES), 3)
            finally:
                solution.ROUNDS = 1000
        self.assertEqual([{name: round(wins[name] / ((wins[name] + losses[name]) / 2), 3) for name in NAMES}, after], [{"plain": 0.966, "steps": 1.217, "brief": 0.556, "strict": 1.4},
                         {1: {"plain": 0.987, "steps": 1.245, "brief": 0.568, "strict": 1.432}, 3: {"plain": 0.953, "steps": 1.348, "brief": 0.46, "strict": 1.692}}], "the first round, and the third, as the page traces them")
        two = fit([("a", "b"), ("a", "b"), ("b", "a")])
        self.assertEqual([round(two["a"] / two["b"], 6), round(two["a"] * two["b"], 9)], [2.0, 1.0], "two wins in three games are a strength twice as large")

    def test_fit_refuses_a_prompt_that_never_won_or_never_lost(self):
        with self.assertRaises(ValueError) as caught:
            fit([("a", "b"), ("a", "b")])
        self.assertEqual(str(caught.exception), "a never won or never lost: no strength fits")
        with self.assertRaises(ValueError) as caught:
            fit(GAMES + [("new", "plain")])
        self.assertEqual(str(caught.exception), "new never won or never lost: no strength fits")
        with self.assertRaises(ValueError):
            fit([game for game in GAMES if game[0] != "brief"])
        self.assertEqual([len(elo(GAMES + [("new", "plain")])), fit([])], [5, {}], "Elo takes such a prompt without a word")

    def test_ranked_and_line_put_the_highest_first_and_inputs_are_not_modified(self):
        scores = {"b": 1.5, "c": 2.0, "a": 1.5}
        games = list(GAMES)
        elo(GAMES)
        fit(GAMES)
        counts(GAMES)
        self.assertEqual([ranked(scores), line(scores, 1), line(scores, 2), ranked({}), line({}, 1), scores, GAMES == games, games_of(""), games_of("a>b"), games_of("a>b, b>c,\nc>a")], [["c", "a", "b"], "c 2.0, a 1.5, b 1.5", "c 2.00, a 1.50, b 1.50", [], "", {"b": 1.5, "c": 2.0, "a": 1.5}, True, [], [("a", "b")], [("a", "b"), ("b", "c"), ("c", "a")]])


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its on_the_elo_scale replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def on_the_elo_scale(strengths):")
        end = source.index('if __name__ == "__main__":')
        return source[:start] + body + "\n\n\n" + source[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: two prompts of one strength are both at 1000; got {'plain': 5.0, 'steps': 5.0}\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual([rounded(starter.fit(starter.games_of(starter.FILE)), 2), starter.FILE == FILE, starter.ranked({"b": 1, "a": 2}), starter.on_the_elo_scale({"a": 2.0})], [{"plain": 0.93, "steps": 1.33, "brief": 0.45, "strict": 1.81}, True, ["a", "b"], {"a": 2.0}],
                         "the practice file has the games and the fit of the worked example")

    def test_starter_check_catches_a_version_without_a_mean_of_1000(self):
        body = '''def on_the_elo_scale(strengths):
    ratings = {}
    for name in strengths:
        ratings[name] = 1000 + 400 * math.log10(strengths[name])
    return ratings'''
        self.assertTrue(self.first_line_of(body).startswith("NOT OK: two prompts of one strength are both at 1000; got {'plain': 1279.58"))

    def test_starter_check_catches_a_version_with_the_wrong_log(self):
        body = '''def on_the_elo_scale(strengths):
    total = 0.0
    for name in strengths:
        total += math.log(strengths[name])
    ratings = {}
    for name in strengths:
        ratings[name] = 1000 + 400 * (math.log(strengths[name]) - total / len(strengths))
    return ratings'''
        self.assertTrue(self.first_line_of(body).startswith("NOT OK: ten times the strength is 400 points more; got {'plain': 539.48"))

    def test_starter_check_catches_a_version_that_centers_on_the_mean_of_the_strengths(self):
        body = '''def on_the_elo_scale(strengths):
    total = 0.0
    for name in strengths:
        total += strengths[name]
    ratings = {}
    for name in strengths:
        ratings[name] = 1000 + 400 * math.log10(strengths[name] * len(strengths) / total)
    return ratings'''
        self.assertTrue(self.first_line_of(body).startswith("NOT OK: the mean of the ratings is 1000; got {'plain': 703.85"))

    def test_starter_check_catches_a_version_that_changes_the_strengths_it_was_given(self):
        body = '''def on_the_elo_scale(strengths):
    total = 0.0
    for name in strengths:
        total += math.log10(strengths[name])
    middle = total / len(strengths)
    for name in strengths:
        strengths[name] = 1000 + 400 * (math.log10(strengths[name]) - middle)
    return strengths'''
        self.assertEqual(self.first_line_of(body), "NOT OK: the strengths that were handed over stay as they were; now {'plain': 800.0, 'steps': 1200.0}")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def on_the_elo_scale(strengths):
    product = 1.0
    for name in strengths:
        product *= strengths[name]
    middle = product ** (1 / len(strengths))
    ratings = {}
    for name in strengths:
        ratings[name] = 1000 + 400 * math.log(strengths[name] / middle, 10)
    return ratings'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_gives_400_points_for_ten_times_the_strength_and_a_mean_of_1000(self):
        scale = practice_answer.on_the_elo_scale
        ratings = scale(fit(GAMES))
        self.assertEqual([rounded(ratings, 1), ranked(ratings), round(sum(ratings.values()) / 4, 9), {name: round(value, 6) for name, value in scale({"a": 1.0, "b": 10.0, "c": 100.0}).items()}, scale({"a": 3.0})], [{"plain": 986.9, "steps": 1049.2, "brief": 861.1, "strict": 1102.8}, ["strict", "steps", "plain", "brief"], 1000.0, {"a": 600.0, "b": 1000.0, "c": 1400.0}, {"a": 1000.0}])
        for first in NAMES:
            for second in NAMES:
                strengths = fit(GAMES)
                self.assertAlmostEqual(chance(ratings[first], ratings[second]), strengths[first] / (strengths[first] + strengths[second]), places=9, msg="on this scale the Elo chance of two ratings is the chance that the strengths give")
            self.assertGreater(abs(ratings[first] * 10 % 1 - 0.5), 0.1, "no printed rating sits on a rounding edge")
        given = {"a": 2.0, "b": 0.5}
        self.assertEqual([scale(given) is given, given, rounded(practice_answer.fit(practice_answer.games_of(practice_answer.FILE)), 2)], [False, {"a": 2.0, "b": 0.5}, {"plain": 0.93, "steps": 1.33, "brief": 0.45, "strict": 1.81}])

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        solution = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual([answer.count("# --- answer begins ---"), answer.count("# --- answer ends ---")], [1, 1])

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        self.assertEqual(segment(answer, "import math", "# --- answer begins ---"), segment(source, "import math", "def on_the_elo_scale(strengths):"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(source, 'if __name__ == "__main__":'))
        self.assertEqual(segment(source, "def counts(games):", "def on_the_elo_scale(strengths):"), segment(solution, "def counts(games):", 'if __name__ == "__main__":'), "the practice file has the fit of the worked example")
        self.assertEqual(segment(source, "# Every game of the file", "ROUNDS = 1000"), segment(solution, "# Every game of the file", "START = 1000.0"), "and its games")
        self.assertIn("    return strengths\n\n\nif __name__", source)


def derive_trace():
    """Everything the animation shows, from the real functions: the games,
    the Elo rating of every prompt after each game in the order of the file
    and with the file turned around, the strengths of the fit for both
    orders, and the ratings of the practice variation. Ratings are rounded to
    three places and strengths to six."""
    def path(games):
        return [{name: round(elo(games[:count]).get(name, START), 3) for name in NAMES} for count in range(len(games) + 1)]
    strengths, back = fit(GAMES), fit(BACK)
    wins, losses, met = counts(GAMES)
    ratings = practice_answer.on_the_elo_scale(strengths)
    return {"names": NAMES, "games": [list(game) for game in GAMES], "start": START, "wins": [wins[name] for name in NAMES], "losses": [losses[name] for name in NAMES],
            "file": path(GAMES), "back": path(BACK), "fileOrder": ranked(elo(GAMES)), "backOrder": ranked(elo(BACK)),
            "fit": {name: round(strengths[name], 6) for name in NAMES}, "fitBack": {name: round(back[name], 6) for name in NAMES}, "fitOrder": ranked(strengths),
            "chance": round(strengths[ranked(strengths)[0]] / (strengths[ranked(strengths)[0]] + strengths[ranked(strengths)[1]]), 6),
            "practice": {name: round(ratings[name], 3) for name in NAMES}}


class AnimationFixtures(unittest.TestCase):
    def test_games_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "games.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"names": NAMES, "games": [list(game) for game in GAMES], "start": START, "k": K, "rounds": ROUNDS, "small": SMALL})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), trace)
        self.assertEqual([len(trace["file"]), trace["file"][0], trace["fileOrder"], trace["backOrder"], trace["fitOrder"], trace["fit"] == trace["fitBack"], trace["chance"]], [41, dict.fromkeys(NAMES, 1000.0), ["steps", "strict", "plain", "brief"], ["strict", "steps", "plain", "brief"], ["strict", "steps", "plain", "brief"], True, 0.576604])
        numbers = [value for path in (trace["file"], trace["back"]) for row in path for value in row.values()] + list(trace["practice"].values())
        self.assertTrue(all(abs(value * 1000 % 1 - 0.5) > 1e-3 or value == 1000.0 for value in numbers) and all(abs(value * 1e6 % 1 - 0.5) > 1e-3 for value in trace["fit"].values()), "no number sits on the edge of its last place")


if __name__ == "__main__":
    unittest.main()
