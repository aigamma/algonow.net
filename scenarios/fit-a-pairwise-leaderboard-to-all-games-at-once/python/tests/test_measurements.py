"""The measurement of the rule, on seeded leagues.

Seeded leagues (lesson_support.py): 40 of them, each with 6 models of a
known true strength and 300 games, in which the sixth model joins late.
Each league is ranked by Elo in the order of its file, by Elo with the file
turned around, by Elo in 50 shuffled orders, by the share of games won, and
by the fit of the lesson, and every ranking is compared with the true
strengths. The strengths and the schedule are made up, so the numbers show
how the ways of ranking differ here, and not how any real leaderboard
behaves. Every number below was produced by running the lesson's own
functions."""
import unittest

from lesson_support import RUN, expected_wins, league, shuffled, wrong_pairs
from pairwise_fit import solution
from pairwise_fit.solution import counts, elo, fit, ranked

LEAGUES = [league(RUN["first_seed"] + number) for number in range(RUN["leagues"])]


def share_won(games):
    """The share of its games that each model won."""
    wins, losses, met = counts(games)
    return {name: wins[name] / (wins[name] + losses[name]) for name in wins}


def fits(games):
    """Whether every model of the league has a win and a loss, so that the fit takes the games."""
    wins, losses, met = counts(games)
    return len(wins) == RUN["models"] and min(wins.values()) > 0 and min(losses.values()) > 0


class Measurements(unittest.TestCase):
    def test_the_leagues_are_40_seeded_sets_of_300_games_between_6_models(self):
        self.assertEqual([len(LEAGUES), {len(games) for true, games, rng in LEAGUES}, {len(true) for true, games, rng in LEAGUES}, all(ranked(true) == ["m0", "m1", "m2", "m3", "m4", "m5"] for true, games, rng in LEAGUES)], [40, {300}, {6}, True])
        self.assertTrue(all("m5" not in game for true, games, rng in LEAGUES for game in games[:210]) and all(any("m5" in game for game in games[210:]) for true, games, rng in LEAGUES), "the sixth model plays only in the last 90 games")
        self.assertTrue(league(40000)[1] == LEAGUES[0][1] and league(40001)[1] != LEAGUES[0][1] and all(fits(games) for true, games, rng in LEAGUES), "the same seed gives the same games, and every model has a win and a loss")

    def test_elo_puts_the_models_in_another_order_when_the_file_is_turned_around(self):
        differ = sum(1 for true, games, rng in LEAGUES if ranked(elo(games)) != ranked(elo(games[::-1])))
        first = sum(1 for true, games, rng in LEAGUES if ranked(elo(games))[0] != ranked(elo(games[::-1]))[0])
        self.assertEqual([differ, first], [38, 14], "in 38 of 40 leagues Elo puts the six models in another order for the file turned around, and in 14 it names another first place")

    def test_the_rating_of_one_model_moves_by_two_hundred_points_with_the_order(self):
        spreads, orders = [], []
        for true, games, rng in [league(RUN["first_seed"] + number) for number in range(RUN["leagues"])]:
            low, high, seen = dict.fromkeys(true, 1e9), dict.fromkeys(true, -1e9), set()
            for _ in range(RUN["orders"]):
                got = elo(shuffled(rng, games))
                seen.add(tuple(ranked(got)))
                for name in true:
                    low[name], high[name] = min(low[name], got[name]), max(high[name], got[name])
            spreads.append(max(high[name] - low[name] for name in true))
            orders.append(len(seen))
        self.assertEqual([round(sum(spreads) / len(spreads), 1), round(min(spreads), 1), round(max(spreads), 1), sum(orders), min(orders)], [209.7, 168.2, 262.9, 605, 7],
                         "over 50 shuffled orders of one file, the rating of the model that moves most differs by 209.7 points in the mean, and the six models come out in 15 different orders in the mean, 7 at least")

    def test_the_fit_has_half_as_many_pairs_in_the_wrong_order(self):
        wrong = [sum(wrong_pairs(ranked(scores(games)), true) for true, games, rng in LEAGUES) for scores in (elo, lambda games: elo(games[::-1]), fit)]
        self.assertEqual(wrong, [65, 78, 33], "of 600 pairs of models, Elo has 65 in the wrong order for the file and 78 for the file turned around; the fit has 33")

    def test_the_mean_of_many_orders_and_a_smaller_step_do_not_reach_the_fit(self):
        mean_wrong = 0
        for true, games, rng in [league(RUN["first_seed"] + number) for number in range(RUN["leagues"])]:
            total = dict.fromkeys(true, 0.0)
            for _ in range(RUN["orders"]):
                got = elo(shuffled(rng, games))
                for name in true:
                    total[name] += got[name]
            mean_wrong += wrong_pairs(ranked(total), true)
        solution.K = 8.0
        try:
            small_step = sum(wrong_pairs(ranked(elo(games)), true) for true, games, rng in LEAGUES)
        finally:
            solution.K = 32.0
        self.assertEqual([mean_wrong, small_step, solution.K], [45, 72, 32.0], "the mean Elo of 50 shuffled orders has 45 pairs in the wrong order, and Elo with a step of 8 in place of 32 has 72")

    def test_the_share_of_games_won_ranks_a_model_with_weak_opponents_too_high(self):
        even = sum(wrong_pairs(ranked(share_won(games)), true) for true, games, rng in LEAGUES)
        rows = {"share": 0, "fit": 0, "share high": 0, "fit high": 0}
        for number in range(RUN["leagues"]):
            true, games, rng = league(RUN["first_seed"] + number, favored=True)
            by_share, by_fit = ranked(share_won(games)), ranked(fit(games))
            rows["share"] += wrong_pairs(by_share, true)
            rows["fit"] += wrong_pairs(by_fit, true)
            rows["share high"] += by_share.index("m5") < 5
            rows["fit high"] += by_fit.index("m5") < 5
        self.assertEqual([even, rows], [39, {"share": 50, "fit": 38, "share high": 18, "fit high": 13}],
                         "with opponents drawn evenly the share of games won has 39 pairs in the wrong order; when the late model plays four of five games against the two weakest, it has 50 where the fit has 38, and puts that model too high in 18 leagues")

    def test_more_games_help_the_fit_and_hardly_help_elo(self):
        rows = []
        for count in (50, 100, 300, 1000):
            used = [(true, games) for true, games, rng in (league(RUN["first_seed"] + number, games=count) for number in range(RUN["leagues"])) if fits(games)]
            rows.append([count, len(used), sum(wrong_pairs(ranked(elo(games)), true) for true, games in used), sum(wrong_pairs(ranked(fit(games)), true) for true, games in used)])
        self.assertEqual(rows, [[50, 32, 115, 88], [100, 38, 102, 73], [300, 40, 65, 33], [1000, 40, 56, 8]],
                         "with 1,000 games the fit has 8 pairs in the wrong order and Elo 56; with 50 games 8 of 40 leagues have a model without a win or without a loss, which the fit refuses")

    def test_the_fit_expects_the_wins_that_happened_and_does_not_depend_on_the_order(self):
        for true, games, rng in [league(RUN["first_seed"] + number) for number in range(RUN["leagues"])]:
            strengths = fit(games)
            wins, losses, met = counts(games)
            again = fit(shuffled(rng, games))
            for name in true:
                self.assertAlmostEqual(expected_wins(strengths, games)[name], wins[name], places=6)
                self.assertAlmostEqual(strengths[name], again[name], places=9)


if __name__ == "__main__":
    unittest.main()
