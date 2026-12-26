"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every loss is compared with
one found another way, class by class, and the best single chance with one
found by a search over 999 values (lesson_support.py). The seeded property
checks and the measurement of what shipped live beside this file in
test_measurements.py."""
import copy
import json
import math
import unittest

from lesson_support import FIXTURES, PACKAGE, best_constant_by_search, expected, loss_another_way, run_alone, run_source_alone
from class_weights import practice_answer, starter
from class_weights.solution import THRESHOLD, TICKETS, best_constant, class_weights, cross_entropy, flags, loss_shipped, loss_weighted

LABELS = [label for ticket, label, early, late in TICKETS]
EARLY = [early for ticket, label, early, late in TICKETS]
LATE = [late for ticket, label, early, late in TICKETS]
WEIGHTS = class_weights(LABELS)
PLAIN = {0: 1.0, 1: 1.0}


def rounded(values, places=4):
    return [round(value, places) for value in values]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_twenty_tickets_of_which_two_need_a_person(self):
        self.assertEqual([[ticket for ticket, label, early, late in TICKETS], sum(LABELS), [ticket for ticket, label, early, late in TICKETS if label == 1], THRESHOLD],
                         [[f"t{number:02d}" for number in range(1, 21)], 2, ["t07", "t15"], 0.5])
        self.assertTrue(all(0 < chance < 1 for chance in EARLY + LATE), "every chance is strictly between 0 and 1, so every logarithm exists")
        self.assertEqual([max(EARLY), sorted(set(LATE))], [0.2, [0.1, 0.2, 0.55, 0.6]], "at step 300 no ticket is near the threshold")

    def test_logarithms_counts_and_the_lowest_entry_of_a_dictionary(self):
        self.assertEqual(rounded([-math.log(0.5), -math.log(0.1), -math.log(0.9), -math.log(1.0)]), [0.6931, 2.3026, 0.1054, 0.0])
        counts = {}
        for label in [0, 1, 0, 0]:
            counts[label] = counts.get(label, 0) + 1
        self.assertEqual([counts, counts.get(7, 0), list(zip([0, 1], [0.1, 0.6])), sum([0, 1, 1, 0])], [{0: 3, 1: 1}, 0, [(0, 0.1), (1, 0.6)], 2], "get gives 0 for a label that was not counted yet")
        losses = {"step 300": 0.93, "step 500": 0.43}
        self.assertEqual([min(losses, key=losses.get), f"{0.2706:<8.3f}|", f"{17 / 20:.1%}", 5.0 ** 0.5 > 2.236, 4 ** 0], ["step 500", "0.271   |", "85.0%", True, 1],
                         "min with a key gives the name whose value is lowest")

    def test_cross_entropy_is_minus_the_logarithm_of_the_chance_of_the_true_label(self):
        self.assertEqual(rounded([cross_entropy(1, 0.6), cross_entropy(0, 0.6), cross_entropy(1, 0.1), cross_entropy(0, 0.1), cross_entropy(1, 0.5), cross_entropy(0, 0.5)]),
                         [0.5108, 0.9163, 2.3026, 0.1054, 0.6931, 0.6931])
        self.assertEqual(cross_entropy(1, 0.25), cross_entropy(0, 0.75), "a chance of a quarter for a 1 is a chance of three quarters for a 0")
        self.assertTrue(cross_entropy(1, 0.99) < cross_entropy(1, 0.9) < cross_entropy(1, 0.5) < cross_entropy(1, 0.01), "the lower the chance of the true label, the higher the loss")

    def test_class_weights_make_the_classes_weigh_the_same_in_total(self):
        self.assertEqual(rounded([WEIGHTS[0], WEIGHTS[1]]), [0.5556, 5.0])
        self.assertAlmostEqual(WEIGHTS[0] * 18, WEIGHTS[1] * 2)
        self.assertEqual(class_weights([1, 1, 1, 1, 0, 0]), {1: 0.75, 0: 1.5}, "six tickets and two classes: 6 / (2 * 4) and 6 / (2 * 2)")
        three = class_weights([0, 0, 0, 0, 1, 1, 2])
        self.assertEqual(rounded([three[0] * 4, three[1] * 2, three[2] * 1]), [2.3333, 2.3333, 2.3333], "with three classes each weighs a third of the tickets")
        self.assertEqual([class_weights([0, 0, 0]), class_weights([1, 0]), class_weights([])], [{0: 1.0}, {1: 1.0, 0: 1.0}, {}], "one class, or two of the same size, weigh 1")

    def test_what_shipped_is_the_plain_mean_of_the_losses(self):
        self.assertEqual(rounded([loss_shipped(LABELS, EARLY), loss_shipped(LABELS, LATE)]), [0.2706, 0.3249])
        self.assertAlmostEqual(loss_shipped(LABELS, EARLY), loss_another_way(LABELS, EARLY, PLAIN), places=12)
        self.assertAlmostEqual(loss_shipped(LABELS, LATE), loss_another_way(LABELS, LATE, PLAIN), places=12)
        self.assertEqual(rounded([loss_shipped([1], [0.5]), loss_shipped([1, 0], [0.9, 0.1])]), [0.6931, 0.1054])

    def test_the_weighted_loss_counts_each_ticket_by_the_weight_of_its_class(self):
        self.assertEqual(rounded([loss_weighted(LABELS, EARLY, WEIGHTS), loss_weighted(LABELS, LATE, WEIGHTS)]), [0.9296, 0.4269])
        for chances in (EARLY, LATE):
            self.assertAlmostEqual(loss_weighted(LABELS, chances, WEIGHTS), loss_another_way(LABELS, chances, WEIGHTS), places=12)
            self.assertAlmostEqual(loss_weighted(LABELS, chances, PLAIN), loss_shipped(LABELS, chances), places=12, msg="with a weight of 1 for both classes it is the plain mean")
            self.assertAlmostEqual(loss_weighted(LABELS, chances, {0: 3 * WEIGHTS[0], 1: 3 * WEIGHTS[1]}), loss_weighted(LABELS, chances, WEIGHTS), places=12, msg="only the ratio of the weights matters")
        self.assertAlmostEqual(loss_weighted([1, 0], [0.5, 0.9], {0: 1.0, 1: 3.0}), (3 * math.log(2) + math.log(10)) / 4, places=12)

    def test_one_chance_for_every_ticket_does_best_at_the_share_of_the_weight(self):
        self.assertEqual(rounded([best_constant(LABELS, PLAIN), best_constant(LABELS, WEIGHTS)]), [0.1, 0.5])
        for weights in (PLAIN, WEIGHTS, {0: 1.0, 1: 3.0}):
            self.assertAlmostEqual(best_constant(LABELS, weights), best_constant_by_search(LABELS, weights), delta=0.0006)
        self.assertEqual(rounded([best_constant([1, 0, 0, 0], PLAIN), best_constant([1, 1], PLAIN), best_constant([0, 0], PLAIN)]), [0.25, 1.0, 0.0])

    def test_flags_counts_what_a_checkpoint_does_at_the_threshold(self):
        self.assertEqual([flags(LABELS, EARLY), flags(LABELS, LATE)], [(0, 0, 0), (5, 2, 3)])
        self.assertEqual([flags([1, 0], [0.5, 0.5]), flags([1, 0], [0.4999, 0.4999]), flags([], [])], [(2, 1, 1), (0, 0, 0), (0, 0, 0)], "a chance of exactly one half is flagged")

    def test_the_two_losses_keep_two_checkpoints(self):
        plain = {"step 300": loss_shipped(LABELS, EARLY), "step 500": loss_shipped(LABELS, LATE)}
        weighted = {"step 300": loss_weighted(LABELS, EARLY, WEIGHTS), "step 500": loss_weighted(LABELS, LATE, WEIGHTS)}
        self.assertEqual([min(plain, key=plain.get), min(weighted, key=weighted.get)], ["step 300", "step 500"])
        self.assertEqual([18 / 20, 17 / 20], [0.9, 0.85], "by accuracy as well, the checkpoint that finds nothing is ahead")

    def test_the_weights_have_their_limits(self):
        self.assertEqual(rounded([best_constant(LABELS, WEIGHTS), sum(LABELS) / len(LABELS)]), [0.5, 0.1], "the weighted loss is lowest at one half where one ticket in ten needs a person: the chance is no longer a rate")
        with self.assertRaises(KeyError):
            loss_weighted([0, 1], [0.1, 0.9], class_weights([0, 0, 0]))
        with self.assertRaises(ValueError):
            cross_entropy(1, 0.0)
        self.assertEqual(rounded([class_weights([0] * 999 + [1])[1], class_weights([0] * 999 + [1])[0]]), [500.0, 0.5005], "one ticket of a class gets a weight of 500, and with it all of its noise")

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy([TICKETS, LABELS, EARLY, LATE])
        weights = class_weights(LABELS)
        weights[1] = 99.0
        loss_weighted(LABELS, EARLY, WEIGHTS)
        flags(LABELS, LATE)
        self.assertEqual([[TICKETS, LABELS, EARLY, LATE], rounded([class_weights(LABELS)[1]])], [before, [5.0]], "every call builds a new dictionary")


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its class_weights replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def class_weights(labels, power):")
        end = source.index("def loss_shipped(labels, chances):")
        return source[:start] + body + "\n\n\n" + source[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    def version(self, line):
        return f'''def class_weights(labels, power):
    counts = {{}}
    for label in labels:
        counts[label] = counts.get(label, 0) + 1
    weights = {{}}
    for label in counts:
        weights[label] = {line}
    return weights'''

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: a power of 0 gives every class the weight 1; got [0.5556, 5.0]\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual(starter.class_weights(LABELS, 0.5), WEIGHTS, "as shipped, every power gives the full weights of the worked example")

    def test_starter_check_catches_a_version_that_always_takes_the_square_root(self):
        self.assertEqual(self.first_line_of(self.version("math.sqrt(len(labels) / (len(counts) * counts[label]))")),
                         "NOT OK: a power of 1 gives the weights of the worked example, 0.5556 and 5.0; got [0.7454, 2.2361]")

    def test_starter_check_catches_a_version_that_goes_part_of_the_way_in_a_straight_line(self):
        self.assertEqual(self.first_line_of(self.version("1 + power * (len(labels) / (len(counts) * counts[label]) - 1)")),
                         "NOT OK: a power of one half gives the square roots, 0.7454 and 2.2361; got [0.7778, 3.0]")

    def test_starter_check_catches_a_version_that_takes_the_classes_to_be_two(self):
        self.assertEqual(self.first_line_of(self.version("(len(labels) / (2 * counts[label])) ** power")),
                         "NOT OK: the classes are counted, and not taken to be two; for three classes got [0.875, 1.75, 3.5]")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        result = run_source_alone(self.edited_starter(self.version("math.pow(len(labels) / len(counts) / counts[label], power)")))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_raises_the_weight_of_a_class_to_a_power(self):
        answer = practice_answer.class_weights
        self.assertEqual([practice_answer.TICKETS, practice_answer.THRESHOLD], [TICKETS, THRESHOLD], "the practice has the tickets of the worked example")
        self.assertEqual([rounded([answer(LABELS, power)[0], answer(LABELS, power)[1]]) for power in (0, 0.5, 1)], [[1.0, 1.0], [0.7454, 2.2361], [0.5556, 5.0]])
        self.assertEqual(answer(LABELS, 1), WEIGHTS)
        three = answer([0, 0, 0, 0, 1, 1, 2], 1)
        self.assertEqual(rounded([three[0], three[1], three[2]]), [0.5833, 1.1667, 2.3333])
        rows = []
        for power in (0, 0.5, 1):
            weights = answer(LABELS, power)
            losses = {"step 300": practice_answer.loss_weighted(LABELS, EARLY, weights), "step 500": practice_answer.loss_weighted(LABELS, LATE, weights)}
            rows.append([round(practice_answer.best_constant(LABELS, weights), 4), round(losses["step 300"], 4), round(losses["step 500"], 4), min(losses, key=losses.get)])
            self.assertAlmostEqual(practice_answer.best_constant(LABELS, weights), best_constant_by_search(LABELS, weights), delta=0.0006)
        self.assertEqual(rows, [[0.1, 0.2706, 0.3249, "step 300"], [0.25, 0.5177, 0.3631, "step 500"], [0.5, 0.9296, 0.4269, "step 500"]])
        self.assertEqual(practice_answer.rounded({1: 5.00004, 0: 0.55556}), [0.5556, 5.0])

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        first = "import math"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(source, first, "def class_weights(labels, power):"))
        self.assertEqual(segment(answer, "def loss_shipped(labels, chances):"), segment(source, "def loss_shipped(labels, chances):"))
        self.assertEqual(segment(source, "THRESHOLD = 0.5", "def class_weights("), segment(text, "THRESHOLD = 0.5", "def class_weights("), "the practice has the tickets and the loss of one ticket of the worked example")
        self.assertEqual(segment(source, "def loss_shipped(", "def rounded(weights):"), segment(text, "def loss_shipped(", 'if __name__ == "__main__":'), "and its other four functions")
        self.assertIn("        weights[label] = len(labels) / (len(counts) * counts[label])\n", source)


def derive_trace():
    """Everything the animation shows, from the real functions: every
    ticket with its label and the chance of each checkpoint; the weights;
    for each checkpoint the loss of each class, both mean losses, and what
    it flags; the checkpoint that each loss keeps; the best single chance
    of each loss; and the practice variation for three powers."""
    def by_class(chances, label):
        return round(sum(cross_entropy(own, chance) for own, chance in zip(LABELS, chances) if own == label), 6)

    checkpoints = []
    for name, chances in (("step 300", EARLY), ("step 500", LATE)):
        flagged, found, false_alarms = flags(LABELS, chances)
        checkpoints.append({"name": name, "nobody": by_class(chances, 0), "person": by_class(chances, 1),
                            "plain": round(loss_shipped(LABELS, chances), 6), "weighted": round(loss_weighted(LABELS, chances, WEIGHTS), 6),
                            "flagged": flagged, "found": found, "falseAlarms": false_alarms})
    plain = {row["name"]: row["plain"] for row in checkpoints}
    weighted = {row["name"]: row["weighted"] for row in checkpoints}
    powers = []
    for power in (0, 0.5, 1):
        weights = practice_answer.class_weights(LABELS, power)
        losses = {"step 300": practice_answer.loss_weighted(LABELS, EARLY, weights), "step 500": practice_answer.loss_weighted(LABELS, LATE, weights)}
        powers.append({"power": power, "nobody": round(weights[0], 6), "person": round(weights[1], 6), "best": round(practice_answer.best_constant(LABELS, weights), 6),
                       "early": round(losses["step 300"], 6), "late": round(losses["step 500"], 6), "kept": min(losses, key=losses.get)})
    return {
        "threshold": THRESHOLD,
        "tickets": [{"ticket": ticket, "label": label, "early": early, "late": late} for ticket, label, early, late in TICKETS],
        "weights": {"nobody": round(WEIGHTS[0], 6), "person": round(WEIGHTS[1], 6)},
        "checkpoints": checkpoints,
        "keptShipped": min(plain, key=plain.get),
        "keptWeighted": min(weighted, key=weighted.get),
        "best": {"plain": round(best_constant(LABELS, PLAIN), 6), "weighted": round(best_constant(LABELS, WEIGHTS), 6)},
        "practice": powers,
    }


class AnimationFixtures(unittest.TestCase):
    def test_tickets_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "tickets.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"threshold": THRESHOLD, "tickets": [list(ticket) for ticket in TICKETS], "powers": [0, 0.5, 1]})

    def test_expected_trace_is_what_the_solution_does(self):
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), derive_trace())


if __name__ == "__main__":
    unittest.main()
