"""Checks of the worked example and the practice variation.

The lesson files are run alone, the way a learner would run them, and what
they print is compared with the fixtures byte for byte. The functions are
checked on the ticket of the lesson, by hand, and on small inputs made for
one purpose each. The same targets in the training of a small classifier on
seeded points are measured in test_measurements.py."""
import math
import random
import unittest

from lesson_support import PACKAGE, expected, run_alone, run_source_alone
from soft_target import practice_answer, starter
from soft_target.solution import CLASSES, RATE, SOFT, STEPS, SURE, loss, saying, softmax, target, trained

STUB = (PACKAGE / "starter.py").read_text(encoding="utf-8")
SHIPPED = STUB[STUB.index("def target(label, counts, soft=0.0):"):STUB.index("def mean_target(counts, soft):")]
CHECKS = '    if not 0 <= label < len(counts):\n        raise ValueError(f"label {label} is none of {len(counts)} classes")\n    if not 0 <= soft <= 1:\n        raise ValueError(f"a soft share of {soft} is no share")\n'
FIRST = "NOT OK: with 700, 200, 70 and 30 tickets and a soft share of 0.1, the first class gets {} of the target of a ticket of the last class; by its share of the tickets that is 0.070\n"
SECOND = "NOT OK: the target of a ticket of the last class adds up to {}; the label keeps its own share of the soft part, and a target adds up to 1\n"
THIRD = "NOT OK: four classes with 2 tickets each: the label gets {} and another class {}; with equal shares that is the even target, 0.925 and 0.025\n"
FOURTH = "NOT OK: without a soft share the label gets {} and the first class {}; a target without a soft share is all on the label\n"
HARD = [1.0, 0.0, 0.0, 0.0]
EVEN = [0.925, 0.025, 0.025, 0.025]


def edited(body):
    """The starter with another body of target, after its two checks of the label and of the soft share."""
    assert STUB.count(SHIPPED) == 1
    return STUB.replace(SHIPPED, f"def target(label, counts, soft=0.0):\n{CHECKS}{body}\n\n\n")


def near(found, wanted, places=12):
    """Two lists of numbers are the same to so many places."""
    return len(found) == len(wanted) and all(abs(one - other) < 10 ** -places for one, other in zip(found, wanted))


def gap_after(wanted_label, wanted_other, classes, steps, rate):
    """The second calculation of the training of one example: when the scores of the other classes are equal, only
    the gap between the score of the label and theirs moves, and it moves by the step of the label less that of
    another class."""
    gap = 0.0
    for _ in range(steps):
        sure = math.exp(gap) / (math.exp(gap) + classes - 1)
        gap += rate * ((wanted_label - sure) - (wanted_other - (1 - sure) / (classes - 1)))
    return gap


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_one_ticket_of_four_classes_and_a_soft_share_of_a_tenth(self):
        self.assertEqual([CLASSES, SOFT, SURE, STEPS, RATE, target(0, len(CLASSES)), near(target(0, len(CLASSES), SOFT), EVEN), 1 - SOFT + SOFT / len(CLASSES), SOFT / len(CLASSES), 0.925 in SURE],
                         [["billing", "shipping", "account", "other"], 0.1, (0.70, 0.85, 0.925, 0.98, 0.999), (3, 30, 300, 3000), 0.5, HARD, True, 0.925, 0.025, True],
                         "four classes and a soft share of 0.1: the label gets nine tenths and a quarter of the tenth, which is 0.925, and each other class a quarter of the tenth, 0.025; the table has five shares, with 0.925 in the middle")

    def test_the_python_constructs_do_what_the_page_says(self):
        wanted = [0.1 / 4] * 4
        wanted[2] += 0.9
        other = [0.5] * 3
        pairs = []
        for place, want in enumerate([0.7, 0.3]):
            pairs.append((place, want))
        cut = list(zip([1, 2, 3], [4, 5]))
        with self.assertRaises(ValueError):
            list(zip([1, 2, 3], [4, 5], strict=True))
        with self.assertRaises(OverflowError):
            math.exp(1000.0)
        with self.assertRaises(ValueError):
            math.log(0.0)
        count = 0
        for _ in range(3):
            count += 1
        self.assertEqual([near(wanted, [0.025, 0.025, 0.925, 0.025]), other, len(other), pairs, cut, list(zip([1, 2], [3, 4], strict=True)), math.exp(0.0), math.log(1.0), count, 0 <= 3 < 4, 0 <= 4 < 4, 0 <= -1 < 4, [5, 6, 7][-1], f"{0.925:.1%}", f"{0.9995:.2%}",
                          f"{0.3567:>15.4f}|", f"{0.7:<19.1%}|", f"{30:<19}|", f"{'softened' + ':':<11}|", ", ".join(["a 1", "b 2"]), max([0.5, 2.0, -1.0]), sum([0.25] * 4), -0.0 == 0.0],
                         [True, [0.5, 0.5, 0.5], 3, [(0, 0.7), (1, 0.3)], [(1, 4), (2, 5)], [(1, 3), (2, 4)], 1.0, 0.0, 3, True, False, False, 7, "92.5%", "99.95%", "         0.3567|", "70.0%              |", "30                 |", "softened:  |", "a 1, b 2", 2.0, 1.0, True],
                         "a list times a number repeats its items, and one item can then be raised; zip stops at the shorter list and with strict it refuses lists of unequal length; a comparison can be chained; a place of -1 is the last item of a list, "
                         "which is why a label below zero has to be refused; math.exp refuses a large number and math.log refuses zero")

    def test_softmax_turns_scores_into_shares_that_add_up_to_one(self):
        rng = random.Random(1651)
        for _ in range(60):
            scores = [rng.uniform(-8, 8) for _ in range(rng.randint(1, 6))]
            said = softmax(scores)
            self.assertAlmostEqual(sum(said), 1.0, places=12)
            self.assertEqual(sorted(range(len(scores)), key=scores.__getitem__), sorted(range(len(said)), key=said.__getitem__), scores)
            self.assertTrue(near(softmax([score + 123.5 for score in scores]), said, 9), "the same number added to every score changes nothing")
            for place, share in enumerate(said):
                self.assertAlmostEqual(share, math.exp(scores[place]) / sum(math.exp(score) for score in scores), places=12)
        self.assertEqual([softmax([0.0, 0.0, 0.0, 0.0]), softmax([3.5]), softmax([5.0, 5.0]), softmax([-1000.0, 0.0]), near(softmax([0.0, math.log(3.0)]), [0.25, 0.75]), near(softmax([1000.0, 1001.0]), [1 / (1 + math.e), math.e / (1 + math.e)]),
                          softmax([710.0, 0.0, -710.0])[0], near(softmax([2.0, 0.0, 0.0, 0.0]), [math.exp(2) / (math.exp(2) + 3)] + [1 / (math.exp(2) + 3)] * 3)],
                         [[0.25, 0.25, 0.25, 0.25], [1.0], [0.5, 0.5], [0.0, 1.0], True, True, 1.0, True],
                         "equal scores give equal shares, and a score that stands the logarithm of 3 above another gets three times its share; scores of a thousand are no trouble, since the largest score is taken off before anything is raised")
        with self.assertRaises(ValueError):
            softmax([])

    def test_target_puts_the_soft_share_on_all_classes_and_the_rest_on_the_label(self):
        cases = [((0, 4), HARD), ((1, 4, 0.0), [0.0, 1.0, 0.0, 0.0]), ((0, 4, 0.1), EVEN), ((3, 4, 0.1), [0.025, 0.025, 0.025, 0.925]), ((1, 3, 0.3), [0.1, 0.8, 0.1]), ((0, 2, 1.0), [0.5, 0.5]), ((0, 1, 0.5), [1.0]), ((2, 5, 0.25), [0.05, 0.05, 0.8, 0.05, 0.05]),
                 ((0, 4, 1.0), [0.25] * 4), ((2, 3, 1.0), [1 / 3] * 3), ((1, 2, 0.5), [0.25, 0.75])]
        for given, wanted in cases:
            self.assertTrue(near(target(*given), wanted), (given, target(*given)))
            self.assertAlmostEqual(sum(target(*given)), 1.0, places=12)
        first, second = target(0, 3, 0.3), target(0, 3, 0.3)
        first[1] = 9.0
        self.assertEqual([target(0, 4), target(2, 3), type(target(0, 4)[1]), second[1], target(0, 4, soft=0.0) == target(0, 4)], [HARD, [0.0, 0.0, 1.0], float, 0.3 / 3, True], "without a soft share the target is all on the label, and every call gives a list of its own")

    def test_target_refuses_a_label_that_is_none_and_a_share_that_is_none(self):
        for given, message in (((4, 4, 0.1), "label 4 is none of 4 classes"), ((-1, 4, 0.1), "label -1 is none of 4 classes"), ((0, 0, 0.1), "label 0 is none of 0 classes"), ((7, 3), "label 7 is none of 3 classes"), ((0, 4, -0.1), "a soft share of -0.1 is no share"),
                               ((0, 4, 1.5), "a soft share of 1.5 is no share"), ((5, 4, 1.5), "label 5 is none of 4 classes"), ((-4, 4), "label -4 is none of 4 classes")):
            with self.assertRaises(ValueError) as caught:
                target(*given)
            self.assertEqual(str(caught.exception), message, given)

    def test_loss_is_the_cross_entropy_of_what_is_said_against_what_is_wanted(self):
        said = [0.7, 0.1, 0.1, 0.1]
        self.assertTrue(near([loss(said, HARD), loss(said, EVEN), loss([0.25] * 4, EVEN), loss([0.25] * 4, HARD), loss([0.2, 0.8], [0.0, 1.0]), loss([0.2, 0.8], [0.5, 0.5]), loss(EVEN, EVEN)],
                             [-math.log(0.7), -0.925 * math.log(0.7) - 3 * 0.025 * math.log(0.1), math.log(4), math.log(4), -math.log(0.8), -0.5 * math.log(0.2) - 0.5 * math.log(0.8), -0.925 * math.log(0.925) - 0.075 * math.log(0.025)]),
                        "against a target that is all on the label only the share of the label counts; a model that says the same for every class has a loss of the logarithm of the number of classes, whatever the target")
        self.assertEqual([loss([1.0, 0.0], [1.0, 0.0]), loss([], []), loss([0.9, 0.1], [0.0, 0.0]), type(loss([1.0, 0.0], [1.0, 0.0])), loss([0.5, 0.0, 0.5], [0.0, 0.0, 1.0]) == -math.log(0.5)], [0.0, 0.0, 0.0, float, True],
                         "a class that is not wanted adds nothing, also when the model says nothing for it")
        for given in (([0.5, 0.5], [1.0, 0.0, 0.0]), ([0.5, 0.25, 0.25], [1.0, 0.0]), ([1.0, 0.0], [0.9, 0.1]), ([0.0, 1.0], [1.0, 0.0])):
            with self.assertRaises(ValueError):
                loss(*given)
        rng = random.Random(1652)
        for _ in range(80):
            classes = rng.randint(2, 6)
            said = softmax([rng.uniform(-3, 3) for _ in range(classes)])
            wanted = target(rng.randrange(classes), classes, rng.choice((0.05, 0.1, 0.3)))
            self.assertGreater(loss(said, wanted), loss(wanted, wanted) - 1e-12, "no answer has a lower loss than the target itself")

    def test_the_loss_as_shipped_falls_without_end_and_the_softened_loss_is_lowest_at_the_target(self):
        soft = target(0, 4, SOFT)
        table = [[loss(saying(sure, 0, 4), HARD), loss(saying(sure, 0, 4), soft)] for sure in SURE]
        by_hand = [[-math.log(sure), -0.925 * math.log(sure) - 0.075 * math.log((1 - sure) / 3)] for sure in SURE]
        for found, wanted in zip(table, by_hand):
            self.assertTrue(near(found, wanted), (found, wanted))
        self.assertEqual([[f"{old:.4f}" for old, new in table], [f"{new:.4f}" for old, new in table], min(range(5), key=lambda place: table[place][1]), sorted(table, reverse=True) == table],
                         [["0.3567", "0.1625", "0.0780", "0.0202", "0.0010"], ["0.5026", "0.3750", "0.3488", "0.3945", "0.6014"], 2, True],
                         "as shipped the loss is 0.3567 at 70.0% and 0.0010 at 99.9%, lower at every step; softened it is lowest at 92.5%, 0.3488, and 0.6014 at 99.9%")
        finer = [loss(saying(sure / 1000, 0, 4), soft) for sure in range(500, 1000)]
        self.assertEqual([min(range(500), key=finer.__getitem__) + 500, all(loss(saying(sure / 1000, 0, 4), HARD) > loss(saying((sure + 1) / 1000, 0, 4), HARD) for sure in range(500, 999))], [925, True],
                         "share by share from 50.0% to 99.9%, the softened loss is lowest at 92.5%, and the loss as shipped falls at every one")

    def test_saying_puts_a_share_on_the_label_and_the_rest_evenly_on_the_others(self):
        self.assertTrue(near(saying(0.7, 0, 4), [0.7, 0.1, 0.1, 0.1]) and near(saying(0.925, 2, 4), [0.025, 0.025, 0.925, 0.025]) and near(saying(0.5, 1, 2), [0.5, 0.5]) and near(saying(1.0, 0, 3), [1.0, 0.0, 0.0]) and near(saying(0.4, 2, 3), [0.3, 0.3, 0.4]))
        self.assertEqual([saying(1.0, 0, 3), saying(0.25, 3, 4)], [[1.0, 0.0, 0.0], [0.25, 0.25, 0.25, 0.25]])

    def test_trained_moves_each_score_by_what_the_model_says_less_what_is_wanted(self):
        soft = target(0, 4, SOFT)
        self.assertEqual([trained(HARD, 0), trained(HARD, 1), trained(HARD, 1, 1.0), trained([0.0, 1.0], 1, 2.0), near(trained(soft, 1), [0.5 * 0.675, -0.5 * 0.225, -0.5 * 0.225, -0.5 * 0.225]), len(trained([0.5, 0.5], 5))],
                         [[0.0] * 4, [0.375, -0.125, -0.125, -0.125], [0.75, -0.25, -0.25, -0.25], [-1.0, 1.0], True, 2],
                         "from scores of zero the model says a quarter for each class; one step of 0.5 against a target that is all on the label raises its score by 0.5 times three quarters and lowers each other by 0.5 times a quarter")
        for wanted, label, other in ((HARD, 1.0, 0.0), (soft, 0.925, 0.025), (target(0, 4, 0.3), 0.775, 0.075)):
            for steps in (1, 2, 3, 10, 30, 100, 300):
                for rate in (0.5, 1.0, 0.1):
                    scores = trained(wanted, steps, rate)
                    self.assertAlmostEqual(scores[0] - scores[1], gap_after(label, other, 4, steps, rate), places=9, msg=(wanted, steps, rate))
                    self.assertAlmostEqual(sum(scores), 0.0, places=9)
                    self.assertTrue(scores[1] == scores[2] == scores[3])
        mixed = trained([0.2, 0.5, 0.3], 2000)
        self.assertTrue(near(softmax(mixed), [0.2, 0.5, 0.3], 9), "a target that is no label at all is reached as well")

    def test_training_never_comes_to_rest_as_shipped_and_comes_to_rest_at_the_softened_target(self):
        soft = target(0, 4, SOFT)
        old = [softmax(trained(HARD, steps))[0] for steps in STEPS]
        new = [softmax(trained(soft, steps))[0] for steps in STEPS]
        gaps = [trained(HARD, steps)[0] - trained(HARD, steps)[1] for steps in (300, 3000, 30000)]
        rest = trained(soft, 3000)
        self.assertEqual([[f"{value:.2%}" for value in old], [f"{value:.2%}" for value in new], old == sorted(old), [round(gap, 1) for gap in gaps], [round(later - sooner, 1) for sooner, later in zip(gaps, gaps[1:])], round(math.log(10), 1), round(rest[0] - rest[1], 6),
                          round(math.log(0.925 / 0.025), 6), abs(new[3] - 0.925) < 1e-12, new[2] < 0.925],
                         [["54.81%", "94.53%", "99.49%", "99.95%"], ["51.64%", "89.78%", "92.50%", "92.50%"], True, [6.4, 8.7, 11.0], [2.3, 2.3], 2.3, 3.610918, 3.610918, True, True],
                         "as shipped the model is 99.95% sure after 3,000 steps, and every ten times as many steps add about 2.3 to the gap between the scores, the logarithm of ten; softened, the gap comes to rest at the logarithm of 37, where the model says "
                         "0.925")
        for steps, value in zip(STEPS, old + new):
            self.assertAlmostEqual(value, softmax([gap_after(1.0, 0.0, 4, steps, RATE), 0.0, 0.0, 0.0])[0], places=9)

    def test_no_printed_number_is_near_a_rounding_edge(self):
        soft = target(0, 4, SOFT)
        values = []
        for sure in SURE:
            values += [loss(saying(sure, 0, 4), HARD) * 10000, loss(saying(sure, 0, 4), soft) * 10000, sure * 1000]
        for steps in STEPS:
            values += [softmax(trained(HARD, steps))[0] * 10000, softmax(trained(soft, steps))[0] * 10000]
        values += [value * 1000 for value in practice_answer.mean_target(practice_answer.TICKETS, practice_answer.SOFT)]
        for value in values:
            self.assertGreater(abs(value % 1 - 0.5), 0.1, value)

    def test_inputs_are_not_modified(self):
        said, wanted, scores = [0.7, 0.1, 0.1, 0.1], [0.925, 0.025, 0.025, 0.025], [2.0, -1.0, 0.5]
        loss(said, wanted)
        softmax(scores)
        trained(wanted, 5)
        self.assertEqual([said, wanted, scores, CLASSES, SURE, STEPS], [[0.7, 0.1, 0.1, 0.1], [0.925, 0.025, 0.025, 0.025], [2.0, -1.0, 0.5], ["billing", "shipping", "account", "other"], (0.70, 0.85, 0.925, 0.98, 0.999), (3, 30, 300, 3000)])


class PracticeVariation(unittest.TestCase):
    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), FIRST.format("0.025"))

    def test_starter_as_shipped_spreads_the_soft_share_evenly(self):
        self.assertTrue(near(starter.target(3, starter.TICKETS, starter.SOFT), [0.025, 0.025, 0.025, 0.925]) and near(starter.mean_target(starter.TICKETS, starter.SOFT), [0.655, 0.205, 0.088, 0.052]))
        self.assertEqual([starter.TICKETS, starter.SOFT, starter.CLASSES, [starter.target(label, [9, 1, 5], 0.3) == target(label, 3, 0.3) for label in range(3)], sum(starter.TICKETS), near([0.9 * 0.03 + 0.025, 0.9 * 0.7 + 0.025], [0.052, 0.655])],
                         [[700, 200, 70, 30], 0.1, CLASSES, [True] * 3, 1000, True],
                         "as shipped the practice file gives the target of the worked example, whatever the tickets: of 1,000 tickets 30 are of the class other, and the targets give it nine tenths of 3.0% and a quarter of a tenth, 5.2%")

    def test_starter_as_shipped_refuses_what_the_worked_example_refuses(self):
        refused = 0
        for label in (-4, -1, 0, 2, 3, 7):
            for soft in (-0.1, 0.0, 0.3, 1.0, 1.5):
                outcomes = []
                for call in (lambda: starter.target(label, [9, 1, 5], soft), lambda: target(label, 3, soft)):
                    try:
                        outcomes.append(call())
                    except ValueError as error:
                        outcomes.append(str(error))
                self.assertEqual(outcomes[0], outcomes[1], (label, soft))
                refused += isinstance(outcomes[0], str)
        self.assertEqual(refused, 24, "of 30 calls 24 are refused: every one with a label that is none of the three classes, and four with a share that is none")
        with self.assertRaises(ValueError) as caught:
            starter.target(-1, [9, 1, 5], 0.1)
        self.assertEqual(str(caught.exception), "label -1 is none of 3 classes")
        with self.assertRaises(ValueError) as caught:
            starter.target(0, [9, 1, 5], 1.5)
        self.assertEqual(str(caught.exception), "a soft share of 1.5 is no share")

    def test_starter_check_catches_a_version_that_does_not_spread_by_the_share_of_the_tickets(self):
        for body, value in (("    wanted = []\n    for count in counts:\n        wanted.append(soft * count)\n    wanted[label] += 1 - soft\n    return wanted", "70.000"),
                            ("    rest = sum(counts) - counts[label]\n    wanted = []\n    for count in counts:\n        wanted.append(soft * count / rest)\n    wanted[label] = 1 - soft\n    return wanted", "0.072")):
            result = run_source_alone(edited(body))
            self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", FIRST.format(value)])

    def test_starter_check_catches_a_version_that_takes_the_share_of_the_label_away(self):
        result = run_source_alone(edited("    wanted = []\n    for count in counts:\n        wanted.append(soft * count / sum(counts))\n    wanted[label] = 1 - soft\n    return wanted"))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", SECOND.format("0.997")])

    def test_starter_check_catches_a_version_that_knows_the_number_of_tickets_by_heart(self):
        result = run_source_alone(edited("    wanted = []\n    for count in counts:\n        wanted.append(soft * count / 1000)\n    wanted[label] += 1 - soft\n    return wanted"))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", THIRD.format("0.900", "0.000")])

    def test_starter_check_catches_a_version_that_takes_the_soft_share_of_the_file_for_the_one_asked_for(self):
        result = run_source_alone(edited("    wanted = []\n    for count in counts:\n        wanted.append(SOFT * count / sum(counts))\n    wanted[label] += 1 - SOFT\n    return wanted"))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", FOURTH.format("0.920", "0.070")])

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        shares = "    shares = []\n    for count in counts:\n        shares.append(count / sum(counts))\n    wanted = [0.0] * len(counts)\n    wanted[label] = 1 - soft\n    for place, share in enumerate(shares):\n        wanted[place] = wanted[place] + soft * share\n    return wanted"
        counted = "    total = 0\n    place = 0\n    while place < len(counts):\n        total += counts[place]\n        place += 1\n    wanted = [soft * counts[0] / total]\n    for count in counts[1:]:\n        wanted = wanted + [count * soft / total]\n    wanted[label] += 1 - soft\n    return wanted"
        for source in (edited(shares), edited(counted)):
            result = run_source_alone(source)
            self.assertEqual([result.returncode, result.stderr], [0, ""], result.stdout)
            self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))
        self.assertEqual(expected("expected-practice-output.txt").splitlines()[-2:], ["other is 3.0% of the tickets, and the targets give it 3.0% on average", "OK"])
        self.assertIn("Expected:   other is 3.0% of the tickets, and the targets give it 3.0% on average\n", STUB)

    def test_answer_spreads_the_soft_share_by_the_share_of_each_class_among_the_tickets(self):
        answer = practice_answer.target
        cases = [((3, [700, 200, 70, 30], 0.1), [0.07, 0.02, 0.007, 0.903]), ((0, [700, 200, 70, 30], 0.1), [0.97, 0.02, 0.007, 0.003]), ((0, [2, 2, 2, 2], 0.1), EVEN), ((0, [3, 0, 1], 0.2), [0.95, 0.0, 0.05]), ((0, [5], 0.3), [1.0]), ((1, [700, 200, 70, 30]), [0.0, 1.0, 0.0, 0.0]),
                 ((1, [1, 3], 1.0), [0.25, 0.75]), ((2, [10, 30, 60], 0.5), [0.05, 0.15, 0.8]), ((1, [3, 0, 1], 0.2), [0.15, 0.8, 0.05]), ((0, [0.5, 1.5], 0.4), [0.7, 0.3])]
        for given, wanted in cases:
            self.assertTrue(near(answer(*given), wanted), (given, answer(*given)))
            self.assertAlmostEqual(sum(answer(*given)), 1.0, places=12)
        for given, message in (((2, [1, 3], 0.1), "label 2 is none of 2 classes"), ((0, [1, 3], 1.2), "a soft share of 1.2 is no share"), ((0, [], 0.1), "label 0 is none of 0 classes"), ((1, [0, 0, 0], 0.1), "no class has a ticket"), ((-1, [1, 3], 0.1), "label -1 is none of 2 classes"),
                               ((0, [0, 0], 0.0), "no class has a ticket")):
            with self.assertRaises(ValueError) as caught:
                answer(*given)
            self.assertEqual(str(caught.exception), message, given)
        rng = random.Random(1653)
        for _ in range(60):
            counts = [rng.randint(0, 50) for _ in range(rng.randint(1, 6))]
            if sum(counts) == 0:
                continue
            soft = rng.choice((0.0, 0.1, 0.25, 1.0))
            self.assertTrue(near(practice_answer.mean_target(counts, soft), [count / sum(counts) for count in counts]), "the mean of the targets of all tickets is the share of each class, whatever the soft share")
            self.assertTrue(near(starter.mean_target(counts, soft), [(1 - soft) * count / sum(counts) + soft / len(counts) for count in counts]), "spread evenly, it is the share of the class less its soft part, plus an even part")
        self.assertEqual([practice_answer.mean_target([], 0.1), near(practice_answer.mean_target([700, 200, 70, 30], 0.1), [0.7, 0.2, 0.07, 0.03])], [[], True])

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        head, rest = answer.split("# --- answer begins ---\n")
        region, tail = rest.split("# --- answer ends ---\n")
        stub_head, stub_rest = STUB.split("def target(label, counts, soft=0.0):")
        stub_tail = stub_rest[stub_rest.index("def mean_target(counts, soft):"):]
        self.assertEqual(head.split('"""', 2)[2], stub_head.split('"""', 2)[2])
        self.assertEqual(tail.lstrip("\n"), stub_tail)
        self.assertEqual([region.count("def "), starter.TICKETS, starter.SOFT, starter.CLASSES], [1, practice_answer.TICKETS, practice_answer.SOFT, practice_answer.CLASSES])


if __name__ == "__main__":
    unittest.main()
