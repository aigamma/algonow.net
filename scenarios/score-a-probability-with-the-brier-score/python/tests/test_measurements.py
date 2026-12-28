"""What the lesson's functions do on seeded tickets and four made-up models.

The tickets and the models are made up (lesson_support.py says how), and the
numbers below were read off a run and are pinned here, so that a change to
the lesson's functions that changes a score is seen. The tests call
accuracy, calibration_error, brier, scored and best of solution.py, and
skill of the two practice files."""
import math
import statistics
import unittest

from lesson_support import NAMES, RUN, STEP, measured, paged, world
from brier_score import practice_answer, solution, starter

COUNT = RUN["evaluations"]


def mean(found, key, digits=4):
    return {name: round(found["sum"][name][key] / COUNT, digits) for name in NAMES}


def parts(said, urgent):
    """The Brier score in three parts, by a separate calculation: see test_lesson.py."""
    share = sum(urgent) / len(urgent)
    off = apart = 0.0
    for value in set(said):
        outcomes = [u for p, u in zip(said, urgent) if p == value]
        came = sum(outcomes) / len(outcomes)
        off += len(outcomes) * (value - came) ** 2
        apart += len(outcomes) * (came - share) ** 2
    return off / len(said), apart / len(said), share * (1 - share)


class Measurements(unittest.TestCase):
    def test_the_seeded_world_has_300_evaluations_of_400_tickets_and_three_of_four_models_make_the_same_calls(self):
        found, evaluations = measured(), world()
        shares = [sum(urgent) / len(urgent) for urgent, models in evaluations]
        calls = lambda said: [p >= 0.5 for p in said]
        self.assertEqual([RUN, len(evaluations), {len(urgent) for urgent, models in evaluations}, found["tickets"], found["urgent"], round(found["urgent"] / found["tickets"], 3), min(shares), max(shares), {tuple(models) for urgent, models in evaluations},
                          all(calls(models["bold"]) == calls(models["careful"]) == calls(models["shy"]) for urgent, models in evaluations), all(set(models["flat"]) == {0.3} and set(models["bold"]) <= {0.01, 0.99} for urgent, models in evaluations),
                          sorted({value for urgent, models in evaluations for value in models["careful"]}) == [round(STEP * step, 2) for step in range(1, 20)], sorted({len(set(models["careful"])) for urgent, models in evaluations}),
                          all(sorted(range(400), key=lambda place: (-models["careful"][place], place)) == sorted(range(400), key=lambda place: (-models["shy"][place], place)) for urgent, models in evaluations),
                          {round(min(models["shy"]), 2) for urgent, models in evaluations}, {round(max(models["shy"]), 2) for urgent, models in evaluations} <= {0.66, 0.68}],
                         [{"seed": 15701, "evaluations": 300, "tickets": 400}, 300, {400}, 120000, 36091, 0.301, 0.24, 0.3725, {NAMES}, True, True, True, [18, 19], True, {0.32}, True],
                         "30.1 percent of 120,000 tickets were urgent, between 24 and 37 percent in one evaluation; the careful model says 19 values, so a value has about 21 tickets; and the shy one puts the tickets in the same order")

    def test_by_accuracy_three_models_tie_in_every_evaluation(self):
        found = measured()
        self.assertEqual([found["best"]["accuracy"], mean(found, "accuracy")], [{"bold": 300, "careful": 300, "shy": 300, "flat": 1}, {"flat": 0.6992, "bold": 0.7875, "careful": 0.7875, "shy": 0.7875}],
                         "the three models that make the same calls have the same accuracy, 78.7 percent, in all 300 evaluations; the flat one, which calls no ticket urgent, has 69.9 percent and ties them once")

    def test_as_shipped_the_flat_model_is_picked_in_298_of_300_evaluations(self):
        found = measured()
        self.assertEqual([found["best"]["calibration"], mean(found, "calibration")], [{"flat": 298, "careful": 2}, {"flat": 0.0174, "bold": 0.2025, "careful": 0.0665, "shy": 0.1934}],
                         "the flat model has the smallest calibration error 298 times; the careful one, whose numbers are right by construction, shows 0.066, since each of its 19 values has few tickets")
        others = [(round(sum(urgent) / len(urgent), 4), solution.best(solution.scored(models, urgent, solution.calibration_error))) for urgent, models in world()
                  if solution.best(solution.scored(models, urgent, solution.calibration_error)) != ["flat"]]
        self.assertEqual(others, [(0.2425, ["careful"]), (0.355, ["careful"])], "in the two other evaluations the share of urgent tickets was far from 0.30, which is what the flat model says")

    def test_with_the_rule_the_careful_model_is_picked_in_all_300_evaluations(self):
        found = measured()
        self.assertEqual([found["best"]["brier"], mean(found, "brier"), found["bold under flat"]], [{"careful": 300}, {"flat": 0.2103, "bold": 0.2084, "careful": 0.1472, "shy": 0.1845}, 161],
                         "the bold model, which is right for 78.7 percent of the tickets and always sure, has a Brier score like that of the flat one, and is under it in 161 of 300 evaluations")

    def test_the_scores_are_those_of_a_separate_calculation(self):
        totals = {name: [0.0, 0.0, 0.0] for name in NAMES}
        for urgent, models in world():
            for name in NAMES:
                said = models[name]
                totals[name][0] += statistics.fmean(1 if (p >= 0.5) == bool(u) else 0 for p, u in zip(said, urgent))
                error = 0.0
                for value in sorted(set(said)):
                    outcomes = [u for p, u in zip(said, urgent) if p == value]
                    error += len(outcomes) / len(said) * abs(value - statistics.fmean(outcomes))
                totals[name][1] += error
                totals[name][2] += statistics.fmean((p - u) * (p - u) for p, u in zip(said, urgent))
        found = measured()
        for name in NAMES:
            for place, key in enumerate(("accuracy", "calibration", "brier")):
                self.assertTrue(math.isclose(totals[name][place], found["sum"][name][key], rel_tol=1e-9, abs_tol=1e-9), f"{name} {key}: {totals[name][place]} and {found['sum'][name][key]}")

    def test_the_brier_score_is_three_parts_in_every_evaluation(self):
        sums = {name: [0.0, 0.0, 0.0] for name in NAMES}
        for urgent, models in world():
            for name in NAMES:
                off, apart, base = parts(models[name], urgent)
                self.assertTrue(math.isclose(off - apart + base, solution.brier(models[name], urgent), abs_tol=1e-12), name)
                for place, value in enumerate((off, apart, base)):
                    sums[name][place] += value
        self.assertEqual({name: [round(value / COUNT, 4) for value in row] for name, row in sums.items()},
                         {"flat": [0.0005, 0.0, 0.2098], "bold": [0.0468, 0.0482, 0.2098], "careful": [0.0088, 0.0715, 0.2098], "shy": [0.0461, 0.0715, 0.2098]},
                         "the part for being off, the part for telling tickets apart, and what the tickets bring: the shy model tells the tickets apart as well as the careful one and is off like the bold one")

    def test_only_the_careful_model_serves_both_the_pager_and_the_staffing_plan(self):
        found = measured()
        self.assertEqual([{name: found["sum"][name]["paged"] for name in NAMES}, mean(found, "paged", 1), mean(found, "staffing", 2)],
                         [{"flat": 7236, "bold": 16137, "careful": 17180, "shy": 17180}, {"flat": 24.1, "bold": 53.8, "careful": 57.3, "shy": 57.3}, {"flat": 6.95, "bold": 15.15, "careful": 7.27, "shy": 49.76}],
                         "of 80 tickets that the pager takes, 24 are urgent with the flat model, which is chance, and 57 with the careful one; the sum of the probabilities misses the number of urgent tickets by 7 with those two, by 15 with the bold one and by 50 with the shy one")
        urgent, models = world()[0]
        self.assertEqual([paged([0.9, 0.1, 0.8, 0.1, 0.1], [1, 0, 0, 1, 1]), paged([0.5] * 10, [0, 1, 1, 0, 0, 0, 0, 0, 0, 0]), paged([0.1] * 8 + [0.9, 0.8], [1] * 8 + [0, 0]), paged([0.1] * 9 + [0.9], [0] * 9 + [1]), paged(models["flat"], urgent) == sum(urgent[:80])], [1, 1, 0, 1, True],
                         "the fifth of the tickets with the highest probabilities; tickets with the same probability are taken in the order in which they came, so the flat model pages the first 80")

    def test_skill_is_near_zero_for_the_flat_and_the_bold_model(self):
        totals, under = {name: 0.0 for name in NAMES}, {name: 0 for name in NAMES}
        for urgent, models in world():
            share = sum(urgent) / len(urgent)
            for name in NAMES:
                skill = practice_answer.skill(models[name], urgent)
                self.assertTrue(math.isclose(skill, 1 - solution.brier(models[name], urgent) / (share * (1 - share)), abs_tol=1e-12))
                self.assertEqual(starter.skill(models[name], urgent), solution.brier(models[name], urgent))
                totals[name] += skill
                under[name] += skill < 0
        self.assertEqual([{name: round(value / COUNT, 3) for name, value in totals.items()}, under], [{"flat": -0.002, "bold": 0.007, "careful": 0.298, "shy": 0.12}, {"flat": 283, "bold": 140, "careful": 0, "shy": 1}],
                         "the careful model takes 29.8 percent of the score of the share away; the bold one takes 0.7 percent, and in 140 of 300 evaluations it is worse than saying the share")

    def test_another_seed_tells_the_same_story(self):
        found = measured(15702)
        self.assertEqual([found["urgent"], found["best"], mean(found, "brier", 3), found["bold under flat"], mean(found, "paged", 1)],
                         [36415, {"accuracy": {"bold": 300, "careful": 300, "shy": 300}, "calibration": {"flat": 298, "careful": 2}, "brier": {"careful": 300}}, {"flat": 0.211, "bold": 0.209, "careful": 0.147, "shy": 0.184}, 166,
                          {"flat": 24.2, "bold": 54.0, "careful": 57.7, "shy": 57.7}])


if __name__ == "__main__":
    unittest.main()
