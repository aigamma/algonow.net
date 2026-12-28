"""The targets of the lesson in the training of a small classifier.

The worked example trains the scores of one ticket. Here a classifier with a
score for each of four classes is trained on 40 seeded tickets and asked
about 600 that it has not seen, 24 times over with other classes and other
tickets. Each way of training is told by how often the model is right and
how sure it is: with targets that are all on the label, as shipped; with a
soft share of 0.1 and of 0.2; with a pull of the weights towards zero, in
three sizes; with the points written in other units; with ten tickets held
out to stop early, or to fit a heat afterwards; and with a run four times as
long. The points are made up, and lesson_support.py says how. After them come
checks of the fixtures that the animation runs on and is held against."""
import json
import math
import random
import unittest

from lesson_support import FIXTURES, RUN, UNEVEN, drawn, fit, heat_for, measured, practice_measured, says, told
from trace_support import GAPS, LOSSES, SAYINGS, SCORES, TARGETS, TICKETS, derive_trace, derive_training
from soft_target import practice_answer, solution, starter


def over(found):
    """How many points a model is surer than it is right."""
    return round((found[1] - found[0]) * 100, 1)


class TheSeededClassifier(unittest.TestCase):
    def test_the_classifier_is_trained_on_40_tickets_and_asked_about_600(self):
        rng = random.Random(RUN["seed"])
        points, labels = drawn(rng)(RUN["train"])
        self.assertEqual([RUN, UNEVEN, len(points), len(points[0]), {point[-1] for point in points}, sorted(set(labels)), len(labels)],
                         [{"seed": 16501, "runs": 24, "classes": 4, "numbers": 5, "train": 40, "test": 600, "steps": 300, "rate": 0.5, "noise": 1.15, "held": 10}, (0.70, 0.20, 0.07, 0.03), 40, 6, {1.0}, [0, 1, 2, 3], 40],
                         "a ticket is five numbers and a one, and has one of four classes")

    def test_the_training_is_what_a_slow_calculation_with_the_functions_of_the_lesson_gives(self):
        rng = random.Random(RUN["seed"] + 3)
        points, labels = drawn(rng)(8)
        for soft, decay in ((0.0, 0.0), (0.1, 0.0), (0.0, 0.05), (0.2, 0.03)):
            targets = [solution.target(label, 4, soft) for label in range(4)]
            weights = [[0.0] * 6 for _ in range(4)]
            for _ in range(6):
                pulls = [[0.0] * 6 for _ in range(4)]
                for point, label in zip(points, labels):
                    scores = []
                    for row in weights:
                        total = 0.0
                        for weight, number in zip(row, point):
                            total += weight * number
                        scores.append(total)
                    said = solution.softmax(scores)
                    for kind in range(4):
                        for place in range(6):
                            pulls[kind][place] += (said[kind] - targets[label][kind]) * point[place]
                for kind in range(4):
                    for place in range(6):
                        weights[kind][place] -= 0.5 * (pulls[kind][place] / 8 + (decay * weights[kind][place] if place < 5 else 0.0))
            found = fit(points, labels, targets, steps=6, rate=0.5, decay=decay)
            for row, wanted in zip(found, weights):
                for one, other in zip(row, wanted):
                    self.assertAlmostEqual(one, other, places=9)
            for point in points:
                for one, other in zip(says(found, point), solution.softmax([sum(weight * number for weight, number in zip(row, point)) for row in found])):
                    self.assertAlmostEqual(one, other, places=12)
        right, sure, gap, loss = told([[0.0] * 6] * 4, points, labels)
        self.assertEqual([round(sure, 12), round(loss, 9), round(gap, 9), right], [0.25, round(math.log(4), 9), round(abs(0.25 - labels.count(0) / 8), 9), labels.count(0) / 8],
                         "a model with weights of zero says a quarter for every class, has a loss of the logarithm of 4, and is right for the tickets of the first class")

    def test_the_measurement_is_the_same_on_every_run_and_another_seed_gives_another(self):
        self.assertEqual(measured.__wrapped__(RUN["seed"], 1), measured.__wrapped__(RUN["seed"], 1))
        self.assertNotEqual(measured.__wrapped__(RUN["seed"], 1), measured.__wrapped__(RUN["seed"] + 1, 1))

    def test_as_shipped_the_model_is_15_points_surer_than_it_is_right_and_a_longer_run_makes_it_19(self):
        found = measured()
        self.assertEqual([found["hard"], over(found["hard"]), found[("hard", "long")], over(found[("hard", "long")])], [[0.657, 0.811, 0.156, 1.047], 15.4, [0.65, 0.839, 0.191, 1.304], 18.9],
                         "with targets that are all on the label the model is right for 65.7% of the tickets it has not seen and 81.1% sure on average; with four times as many steps it is 83.9% sure and no more often right, and its loss on those tickets goes "
                         "from 1.047 to 1.304")

    def test_with_a_soft_share_of_a_tenth_it_is_4_points_surer_than_it_is_right_however_long_the_run(self):
        found = measured()
        self.assertEqual([found[("soft", 0.1)], over(found[("soft", 0.1)]), found[("soft", 0.1, "long")], over(found[("soft", 0.1, "long")]), found[("soft", 0.2)], over(found[("soft", 0.2)])],
                         [[0.66, 0.702, 0.069, 0.839], 4.2, [0.659, 0.703, 0.071, 0.841], 4.4, [0.657, 0.625, 0.07, 0.839], -3.2],
                         "with a soft share of 0.1 the model is 70.2% sure and right for 66.0%, and four times as many steps change next to nothing; with a soft share of 0.2 it is 3.2 points less sure than it is right")

    def test_a_pull_of_the_weights_towards_zero_does_as_well_when_its_size_is_right(self):
        found = measured()
        self.assertEqual([[found[("decay", size)] for size in (0.01, 0.03, 0.1)], [over(found[("decay", size)]) for size in (0.01, 0.03, 0.1)]],
                         [[[0.665, 0.765, 0.104, 0.877], [0.67, 0.714, 0.064, 0.806], [0.668, 0.632, 0.063, 0.799]], [10.0, 4.4, -3.6]],
                         "a pull of 0.03 leaves the model 4.4 points surer than it is right, right for 67.0%, with a loss of 0.806 where the soft share has 0.839; a pull of 0.01 leaves 10.0 points, and one of 0.1 makes the model 3.6 points less sure than it is "
                         "right")

    def test_the_right_size_of_the_pull_moves_with_the_units_of_the_points_and_that_of_the_soft_share_does_not(self):
        found = measured()
        self.assertEqual([[over(found[("decay", 0.03, units)]) for units in (2.0, 0.5)], [over(found[("soft", 0.1, units)]) for units in (2.0, 0.5)], found[("decay", 0.03, 2.0)], found[("soft", 0.1, 2.0)], found[("decay", 0.03, 0.5)], found[("soft", 0.1, 0.5)]],
                         [[10.3, -5.1], [3.5, 4.4], [0.662, 0.765, 0.108, 0.891], [0.661, 0.696, 0.066, 0.836], [0.668, 0.617, 0.07, 0.806], [0.659, 0.703, 0.07, 0.84]],
                         "with every number of every point doubled, the same pull of 0.03 leaves the model 10.3 points surer than it is right, and with every number halved 5.1 points less sure; the soft share of 0.1 leaves 3.5 and 4.4 points")

    def test_ten_tickets_held_out_stop_the_run_early_or_fit_a_heat_at_the_cost_of_ten_tickets_to_train_on(self):
        found = measured()
        self.assertEqual([found["early stop"], over(found["early stop"]), found["heat"], over(found["heat"])], [[0.648, 0.682, 0.061, 0.849], 3.4, [0.635, 0.625, 0.08, 0.899], -1.0],
                         "stopped at the lowest loss on ten tickets that are held out, the model is 3.4 points surer than it is right, and right for 64.8%; with its scores divided by a heat that is fitted on those ten tickets it is 1.0 point less sure than it "
                         "is right on average, with a gap of 0.080 bin by bin, and right for 63.5%")
        rng = random.Random(RUN["seed"] + 4)
        points, labels = drawn(rng)(30)
        weights = fit(points, labels, [solution.target(label, 4) for label in range(4)], steps=120)
        heat = heat_for(weights, points[:10], labels[:10])
        self.assertLessEqual(told(weights, points[:10], labels[:10], heat)[3], told(weights, points[:10], labels[:10])[3])

    def test_practice_spread_evenly_the_model_says_5_percent_for_a_class_of_3_percent(self):
        found = practice_measured()
        self.assertEqual(found, {"hard": [0.799, 0.907, 0.034], "shipped": [0.809, 0.798, 0.054], "answer": [0.808, 0.846, 0.035], "rare": 0.029},
                         "of the tickets it has not seen 2.9% are of the rarest class. With the soft share spread evenly, as the starter ships it, the model says 5.4% for that class on average; spread by the share of each class, 3.5%. With that spread "
                         "the model is surer, 84.6% where it is right for 80.8%, since a ticket of the common class has a target of 0.970")


class ThePage(unittest.TestCase):
    def test_the_numbers_of_the_page_are_those_of_the_worked_example(self):
        soft = solution.target(0, 4, solution.SOFT)
        hard = solution.target(0, 4)
        row = [solution.loss(solution.saying(0.925, 0, 4), hard), solution.loss(solution.saying(0.999, 0, 4), hard), solution.loss(solution.saying(0.925, 0, 4), soft), solution.loss(solution.saying(0.999, 0, 4), soft)]
        after = solution.trained(hard, 30)
        self.assertEqual([[f"{value:.4f}" for value in row], f"{solution.softmax(after)[0]:.2%}", round(math.log(37), 2), round(math.log(soft[0] / soft[1]), 6) == round(math.log(37), 6),
                          [round(value, 3) for value in practice_answer.target(0, practice_answer.TICKETS, 0.1)], [round(value, 3) for value in starter.mean_target(starter.TICKETS, 0.1)], round(solution.softmax([math.log(37), 0.0, 0.0, 0.0])[0], 9)],
                         [["0.0780", "0.0010", "0.3488", "0.6014"], "94.53%", 3.61, True, [0.97, 0.02, 0.007, 0.003], [0.655, 0.205, 0.088, 0.052], 0.925],
                         "a model whose score for the label stands the logarithm of 37 above the others, which is 3.61, says 0.925; the target of a billing ticket in the practice variation is 0.970 for billing; spread evenly, the targets give the class "
                         "other 5.2% on average")


class TheFixtures(unittest.TestCase):
    def test_targets_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "targets.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"classes": solution.CLASSES, "soft": solution.SOFT, "sure": list(solution.SURE), "steps": list(solution.STEPS), "rate": solution.RATE, "gaps": GAPS, "practice": {"tickets": starter.TICKETS, "soft": starter.SOFT}})
        self.assertEqual([starter.TICKETS, starter.SOFT, len(GAPS), GAPS[0], GAPS[1], GAPS[-1]], [practice_answer.TICKETS, practice_answer.SOFT, 101, 0.0, 0.1, 10.0])

    def test_expected_trace_is_what_the_solution_does(self):
        trace = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        self.assertEqual(trace, json.loads(json.dumps(derive_trace())))
        self.assertEqual([trace["classes"], trace["soft"], trace["targets"], trace["table"], trace["lowest"], trace["gap"], trace["steps"], trace["practice"], len(trace["curve"]), trace["curve"][0], trace["curve"][36], trace["curve"][100]],
                         [["billing", "shipping", "account", "other"], 0.1, {"shipped": [1.0, 0.0, 0.0, 0.0], "rule": [0.925, 0.025, 0.025, 0.025]},
                          [{"sure": 0.7, "shipped": 0.356674944, "rule": 0.502618205}, {"sure": 0.85, "shipped": 0.162518929, "rule": 0.37500993}, {"sure": 0.925, "shipped": 0.0779615415, "rule": 0.348780385},
                           {"sure": 0.98, "shipped": 0.0202027073, "rule": 0.394485151}, {"sure": 0.999, "shipped": 0.00100050033, "rule": 0.60140303}], 0.925, 3.61091791,
                          [{"steps": 3, "shipped": 0.548087202, "rule": 0.516430013, "gaps": {"shipped": 1.29155745, "rule": 1.16435601}}, {"steps": 30, "shipped": 0.945294819, "rule": 0.897792943, "gaps": {"shipped": 3.94815072, "rule": 3.27155102}},
                           {"steps": 300, "shipped": 0.994914783, "rule": 0.924999943, "gaps": {"shipped": 6.37493176, "rule": 3.61091709}}, {"steps": 3000, "shipped": 0.999498772, "rule": 0.925, "gaps": {"shipped": 8.69656014, "rule": 3.61091791}}],
                          {"tickets": [700, 200, 70, 30], "shares": [0.7, 0.2, 0.07, 0.03], "shipped": [0.655, 0.205, 0.088, 0.052], "answer": [0.7, 0.2, 0.07, 0.03], "first": 0.97, "last": 0.903}, 101,
                          {"gap": 0.0, "shipped": 1.38629436, "rule": 1.38629436}, {"gap": 3.6, "shipped": 0.0787845325, "rule": 0.348784533}, {"gap": 10.0, "shipped": 0.000136190515, "rule": 0.750136191}])
        lowest = min(trace["curve"], key=lambda row: row["rule"])
        self.assertEqual([lowest["gap"], all(one["shipped"] > other["shipped"] for one, other in zip(trace["curve"], trace["curve"][1:]))], [3.6, True], "along the line of gaps the softened loss is lowest at 3.6, and the loss as shipped falls all the way")

    def test_training_fixture_is_what_the_lesson_files_give_for_other_inputs(self):
        data = json.loads((FIXTURES / "training.json").read_text(encoding="utf-8"))
        self.assertEqual(data, json.loads(json.dumps(derive_training())))
        refused = [sum(1 for row in data[key] if isinstance(row[1], dict)) for key in ("targets", "losses", "scores", "sayings")]
        self.assertEqual([len(data["targets"]), len(TARGETS), len(data["losses"]), len(LOSSES), len(data["scores"]), len(SCORES), len(data["sayings"]), len(SAYINGS), len(data["seeded"]), len(data["tickets"]), len(TICKETS), refused, sum(1 for row in data["tickets"] if isinstance(row[1], dict)),
                          sum(1 for row in data["tickets"] if isinstance(row[2], dict)), sum(1 for row in data["tickets"] if isinstance(row[3], dict)), sum(1 for row in data["tickets"] if isinstance(row[4], dict)), (FIXTURES / "training.json").read_bytes().isascii()],
                         [15, 15, 12, 12, 9, 9, 11, 11, 40, 12, 12, [5, 4, 1, 4], 3, 4, 2, 2, True],
                         "the fixture holds 15 calls of target, of which 5 are refused, 12 of loss, of which 4 are refused, 9 of softmax, of which 1 is refused, and 11 of saying, of which 4 are refused; 40 seeded examples with their scores after some steps of training; and 12 lists of tickets "
                         "for both versions of the practice variation")


if __name__ == "__main__":
    unittest.main()
