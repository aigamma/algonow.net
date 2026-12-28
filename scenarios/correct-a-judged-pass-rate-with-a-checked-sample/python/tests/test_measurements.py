"""The functions of the lesson on a seeded evaluation.

The worked example has two models and fifty checked answers of each. Here
the same evaluation is run a thousand times with other answers, and each way
of reporting a pass rate is held against what people would say for all 1,000
answers of that run: the judged rate, as shipped; the rule, with 25, 50 and
100 checked answers of each pile, and with a sample drawn from all answers;
the share of good answers among the checked ones; the judged rate less the
gap that the checked answers show; and a correction with the two rates of
error of the judge. The models and the judge are made up, and
lesson_support.py says how. After them come checks of the fixtures that the
animation runs on and is held against."""
import collections
import json
import random
import unittest

from lesson_support import CLOSE, FIXTURES, LENIENT, RUN, UNSURE, answers, from_piles, gap, measured, plain, practice_measured, ratio, verdicts, written
from trace_support import BY_HAND, VERDICTS, derive_correcting, derive_trace
from checked_sample import practice_answer, solution, starter


class TheSeededEvaluation(unittest.TestCase):
    def test_the_judge_passes_more_answers_of_the_worse_model(self):
        rng = random.Random(RUN["seed"])
        found = {}
        for name, model in LENIENT.items():
            good = passed = passed_bad = bad = 0
            for _ in range(20):
                people, judge = answers(rng, model)
                good += sum(people)
                passed += sum(judge)
                bad += len(people) - sum(people)
                passed_bad += sum(1 for one, verdict in zip(people, judge) if verdict and not one)
            found[name] = [good, passed, bad, passed_bad]
        self.assertEqual([found, RUN, LENIENT, CLOSE, UNSURE],
                         [{"A": [16484, 16441, 3516, 737], "B": [14776, 16953, 5224, 2623]}, {"seed": 16301, "answers": 1000, "runs": 1000}, {"A": (0.82, 0.95, 0.20), "B": (0.74, 0.97, 0.50)}, {"A": (0.80, 0.98, 0.08), "B": (0.77, 0.98, 0.25)},
                          {"A": (0.82, (0.88, 0.07), (0.15, 0.25)), "B": (0.74, (0.92, 0.05), (0.42, 0.28))}],
                         "in 20,000 answers of each model people call 16,484 of A good and 14,776 of B, and the judge passes 16,441 of A and 16,953 of B: it passes 737 of the 3,516 bad answers of A, and 2,623 of the 5,224 bad answers of B")

    def test_the_evaluation_is_the_same_on_every_run_and_another_seed_gives_another(self):
        self.assertEqual(measured.__wrapped__("lenient", RUN["seed"], 30), measured.__wrapped__("lenient", RUN["seed"], 30))
        self.assertNotEqual(measured.__wrapped__("lenient", RUN["seed"], 30), measured.__wrapped__("lenient", RUN["seed"] + 1, 30))

    def test_as_judged_the_order_of_the_two_models_is_right_in_21_of_1000_runs(self):
        found = measured()
        self.assertEqual(found["judged"], {"bias": 0.0515, "rmse": 0.077, "right": 21}, "the judged rate is 5.2 points too high on average, and it puts the better model ahead in 21 of 1,000 runs")

    def test_with_the_rule_the_order_is_right_in_868_runs_and_more_checked_answers_make_it_990(self):
        found = measured()
        self.assertEqual([found[("rule", each)] for each in (25, 50, 100)], [{"bias": -0.0003, "rmse": 0.051, "right": 868}, {"bias": 0.0003, "rmse": 0.0345, "right": 947}, {"bias": 0.0001, "rmse": 0.0239, "right": 990}],
                         "with 25 checked answers of each pile the corrected rate is right on average and 5.1 points off in a typical run; with 100 of each pile it is 2.4 points off, and the order is right in 990 runs")

    def test_the_share_of_good_answers_among_the_checked_ones_is_far_off_when_the_piles_are_equal(self):
        found = measured()
        self.assertEqual([found["plain of piles"]["bias"], found["gap of piles"]["bias"], found["gap of piles"]["right"]], [-0.2378, 0.0931, 801],
                         "of 25 passed and 25 failed answers the share that people call good is 24 points under the rate of all answers; and the judged rate less the gap on those answers is 9 points over it")

    def test_with_a_sample_from_all_answers_the_rule_is_no_worse_than_the_gap_and_better_than_the_sample_alone(self):
        found = measured()
        self.assertEqual([[found[(way, size)]["rmse"] for way in ("plain", "gap", "ratio", "rule at random")] for size in (50, 100)], [[0.057, 0.0458, 0.1058, 0.044], [0.0396, 0.0324, 0.062, 0.0309]])
        self.assertEqual([[found[(way, size)]["right"] for way in ("plain", "gap", "ratio", "rule at random")] for size in (50, 100)], [[805, 892, 809, 901], [910, 947, 873, 958]],
                         "of 50 answers drawn from all, the share that people call good puts the models in the right order in 805 runs, the judged rate less the gap in 892, the correction with the two rates of error in 809, and the rule in 901")
        self.assertEqual([found["undefined"], found["unchecked"], [abs(found[(way, size)]["bias"]) < 0.002 for way in ("plain", "gap", "rule at random") for size in (50, 100)], found[("ratio", 50)]["bias"]], [2, 2, [True] * 6, -0.0161],
                         "twice in 2,000 samples of 50 one pile had no checked answer, and twice the two rates of error could not be told apart")

    def test_with_a_better_judge_and_closer_models_the_judged_order_is_right_in_269_runs(self):
        found = measured("close")
        self.assertEqual([found["judged"], found[("rule", 25)], found[("rule", 100)], found[("plain", 100)], found[("rule at random", 100)]],
                         [{"bias": 0.021, "rmse": 0.0306, "right": 269}, {"bias": 0.0006, "rmse": 0.034, "right": 712}, {"bias": -0.0003, "rmse": 0.0163, "right": 843}, {"bias": -0.0007, "rmse": 0.0387, "right": 681}, {"bias": -0.0002, "rmse": 0.0213, "right": 813}],
                         "a judge that passes 98 in 100 good answers still puts two close models in the wrong order in 731 of 1,000 runs, since it passes 25 in 100 bad answers of one and 8 of the other; with 100 checked answers the rule is 2.1 points off where the "
                         "sample alone is 3.9")

    def test_another_seed_gives_the_same_picture(self):
        found = measured("lenient", RUN["seed"] + 1)
        self.assertEqual([found["judged"], found[("rule", 25)], found[("rule", 100)]], [{"bias": 0.051, "rmse": 0.0768, "right": 22}, {"bias": -0.0001, "rmse": 0.0508, "right": 880}, {"bias": -0.0007, "rmse": 0.0236, "right": 990}])

    def test_the_rule_is_the_share_of_good_answers_when_every_answer_is_checked(self):
        rng = random.Random(RUN["seed"] + 5)
        for model in list(LENIENT.values()) + list(CLOSE.values()):
            people, judge = answers(rng, model)
            everything = written(people, judge, range(len(people)))
            self.assertAlmostEqual(solution.corrected(sum(judge), len(judge), everything), sum(people) / len(people), places=12)
            self.assertAlmostEqual(gap(sum(judge), len(judge), everything), sum(people) / len(people), places=12)
            self.assertEqual(plain(everything), sum(people) / len(people))
            self.assertAlmostEqual(ratio(sum(judge), len(judge), everything), sum(people) / len(people), places=12)

    def test_practice_an_unsure_answer_that_counts_as_failed_makes_the_rate_too_low(self):
        found = practice_measured()
        self.assertEqual(found, {"judged": {"bias": -0.0105, "rmse": 0.0632, "right": 12}, "shipped": {"bias": -0.0215, "rmse": 0.0569, "right": 807}, "answer": {"bias": -0.0008, "rmse": 0.0501, "right": 875}, "piles": {"p": 769, "f": 125, "u": 106}},
                         "with a judge that is unsure of 106 answers in 1,000, the practice file as shipped is 2.2 points too low on average and right about the order in 807 of 1,000 runs; with every verdict a pile of its own it is right on average and in 875")
        rng = random.Random(RUN["seed"] + 9)
        people, judge = verdicts(rng, UNSURE["A"])
        counts = collections.Counter(judge)
        everything = dict(collections.Counter(verdict + ("g" if good else "b") for good, verdict in zip(people, judge)))
        self.assertAlmostEqual(practice_answer.corrected(dict(counts), everything), sum(people) / len(people), places=12)
        self.assertLess(starter.corrected(dict(counts), everything), sum(people) / len(people))


class ThePage(unittest.TestCase):
    def test_the_numbers_of_the_page_are_those_of_the_worked_example(self):
        passed, total = solution.JUDGED["B"]
        seen, good = solution.piles(solution.CHECKED["B"])
        adds = [passed / total * good["p"] / seen["p"] * 100, (total - passed) / total * good["f"] / seen["f"] * 100]
        lenient = {}
        for name, (passed_, total_) in solution.JUDGED.items():
            seen_, good_ = solution.piles(solution.CHECKED[name])
            bad_passed = passed_ * (seen_["p"] - good_["p"]) / seen_["p"]
            bad_failed = (total_ - passed_) * (seen_["f"] - good_["f"]) / seen_["f"]
            lenient[name] = round(bad_passed / (bad_passed + bad_failed) * 100, 1)
        self.assertEqual([f"{adds[0]:.2f}", f"{adds[1]:.2f}", f"{sum(adds):.2f}", f"{passed / total:.1%}", f"{(total - passed) / total:.1%}", lenient, [starter.piles(starter.CHECKED[name])[1]["u"] for name in "AB"],
                          [starter.piles(starter.CHECKED[name])[0]["u"] for name in "AB"]],
                         ["71.23", "2.43", "73.66", "84.8%", "15.2%", {"A": 18.8, "B": 51.5}, [8, 6], [15, 15]],
                         "the passed pile of B adds 71.23 points and the failed pile 2.43; by the checked answers the judge passes about a fifth of the bad answers of A and about half of those of B; and people call 8 and 6 of 15 unsure answers good")


class TheFixtures(unittest.TestCase):
    def test_checked_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "checked.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"judged": {name: list(counts) for name, counts in solution.JUDGED.items()}, "checked": solution.CHECKED, "practice": {"judged": starter.JUDGED, "checked": starter.CHECKED}})
        self.assertEqual([starter.JUDGED, starter.CHECKED, [sum(counts.values()) for counts in starter.JUDGED.values()], [sum(checked.values()) for checked in starter.CHECKED.values()]], [practice_answer.JUDGED, practice_answer.CHECKED, [1000, 1000], [50, 50]])
        self.assertEqual([sum(checked.values()) for checked in solution.CHECKED.values()], [50, 50])

    def test_expected_trace_is_what_the_solution_does(self):
        trace = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        self.assertEqual(trace, json.loads(json.dumps(derive_trace())))
        self.assertEqual([[[row["model"], row["passed"], row["total"], row["seen"], row["good"], row["judged"], row["corrected"], row["plain"]] for row in trace["models"]],
                          [[row["model"], row["counts"], row["seen"], row["good"], row["shipped"], row["answer"]] for row in trace["practice"]]],
                         [[["A", 815, 1000, {"p": 25, "f": 25}, {"p": 24, "f": 6}, 0.815, 0.8268, 0.6], ["B", 848, 1000, {"p": 25, "f": 25}, {"p": 21, "f": 4}, 0.848, 0.73664, 0.5]],
                          [["A", {"p": 760, "f": 150, "u": 90}, {"p": 20, "f": 15, "u": 15}, {"p": 19, "f": 4, "u": 8}, 0.786, 0.81], ["B", {"p": 790, "f": 110, "u": 100}, {"p": 20, "f": 15, "u": 15}, {"p": 17, "f": 2, "u": 6}, 0.6995, 0.726166667]]])

    def test_correcting_fixture_is_what_the_lesson_files_give_for_other_counts_and_checked_answers(self):
        data = json.loads((FIXTURES / "correcting.json").read_text(encoding="utf-8"))
        self.assertEqual(data, json.loads(json.dumps(derive_correcting())))
        self.assertEqual([len(data["by_hand"]), len(BY_HAND), len(data["seeded"]), len(data["verdicts"]), len(VERDICTS), sum(1 for row in data["by_hand"] if isinstance(row[4], dict)), sum(1 for row in data["by_hand"] if isinstance(row[3], dict)),
                          sum(1 for row in data["seeded"] if isinstance(row[4], dict)), sum(1 for row in data["verdicts"] if isinstance(row[3], dict)), sum(1 for row in data["verdicts"] if isinstance(row[4], dict)), (FIXTURES / "correcting.json").read_bytes().isascii()],
                         [29, 29, 60, 16, 16, 20, 11, 1, 12, 8, True],
                         "the fixture holds 29 counts with checked answers made by hand, of which 20 are refused, 11 of them for checked answers that are none; 60 seeded samples, one of which leaves a pile without a checked answer; and 16 counts by verdict, of "
                         "which the practice file refuses 12 as it ships and 8 with the answer")


if __name__ == "__main__":
    unittest.main()
