"""Checks of the worked example and the practice variation.

The lesson files are run alone, the way a learner would run them, and what
they print is compared with the fixtures byte for byte. The functions are
checked on the twelve tickets of the lesson and on small inputs made for
one purpose each. The same functions on seeded tickets are measured in
test_measurements.py."""
import json
import math
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, run_alone, run_source_alone
from trace_support import derive_trace
from brier_score import practice_answer, starter
from brier_score.solution import MODELS, URGENT, accuracy, best, brier, calibration_error, expected as expects, scored

STUB = (PACKAGE / "starter.py").read_text(encoding="utf-8")
SHIPPED_BODY = "    return brier(said, urgent)\n\n\nif __name__"
SHARE = "    share = sum(urgent) / len(urgent)\n    flat = brier([share] * len(urgent), urgent)\n"
GUARD = "    if flat == 0:\n        raise ValueError(\"nothing to compare with\")\n"


def edited(body):
    """The starter with another body of skill."""
    assert STUB.count(SHIPPED_BODY) == 1
    return STUB.replace(SHIPPED_BODY, body + "\n\nif __name__")


def parts(said, urgent):
    """The Brier score in three parts, by a separate calculation: how far each probability is from the share of
    its tickets that were urgent, how far those shares are from the share of all tickets, and what the tickets
    bring. The first less the second plus the third is the Brier score."""
    share = sum(urgent) / len(urgent)
    off = apart = 0.0
    for value in set(said):
        outcomes = [u for p, u in zip(said, urgent) if p == value]
        came = sum(outcomes) / len(outcomes)
        off += len(outcomes) * (value - came) ** 2
        apart += len(outcomes) * (came - share) ** 2
    return off / len(said), apart / len(said), share * (1 - share)


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_twelve_tickets_and_three_models_of_which_two_make_the_same_calls(self):
        calls = {name: [p >= 0.5 for p in said] for name, said in MODELS.items()}
        self.assertEqual([len(URGENT), sum(URGENT), set(URGENT), list(MODELS), [len(said) for said in MODELS.values()], [sorted(set(said)) for said in MODELS.values()], calls["bold"] == calls["careful"], any(calls["flat"]),
                          [place + 1 for place, u in enumerate(URGENT) if calls["bold"][place] != (u == 1)], all(0 <= p <= 1 for said in MODELS.values() for p in said)],
                         [12, 4, {0, 1}, ["flat", "bold", "careful"], [12, 12, 12], [[0.3], [0.01, 0.99], [0.05, 0.4, 0.8]], True, False, [4, 12], True],
                         "a third of the tickets were urgent; the flat model calls none of them, and the two others call the same four, of which ticket 4 was not urgent, and both miss ticket 12")

    def test_the_python_constructs_do_what_the_page_says(self):
        groups = {}
        groups.setdefault(0.8, []).append(1)
        groups.setdefault(0.8, []).append(0)
        groups.setdefault(0.4, []).append(1)
        self.assertEqual([[0.3] * 3, [0.99] * 2 + [0.01], groups, (0.8 >= 0.5) == (1 == 1), (0.3 >= 0.5) == (1 == 1), 0 + True + True + False, abs(-0.25), 0.5 ** 2, (0.25 - 1) ** 2, min({"x": 3, "y": 1}.values()), max({"x": 3, "y": 1}.values()),
                          f"{0.8333:>9.1%}|", f"{0.0583:>19.3f}|", f"{'flat':<9}|", " and ".join(["bold", "careful"]), " and ".join(["flat"]), [3, 4, 5][-1], list({"b": 1, "a": 2}.items()),
                          0.1 + 0.2 == 0.3, math.isclose(0.1 + 0.2, 0.3), math.isclose(0.0, 1e-13), math.isclose(0.0, 1e-13, abs_tol=1e-12), math.isclose(1.0, 1.0 + 1e-8), math.isclose(1.0, 1.0 + 1e-10)],
                         [[0.3, 0.3, 0.3], [0.99, 0.99, 0.01], {0.8: [1, 0], 0.4: [1]}, True, False, 2, 0.25, 0.25, 0.5625, 1, 3, "    83.3%|", "              0.058|", "flat     |", "bold and careful", "flat", 5, [("b", 1), ("a", 2)],
                          False, True, False, True, False, True],
                         "a list times a number repeats it; setdefault makes the list the first time a probability is seen; a comparison of two truth values counts as 1 when it is added; and isclose takes two numbers as equal when they are the same to about nine digits, "
                         "which never holds beside 0 unless abs_tol is given")
        with self.assertRaises(ValueError):
            list(zip([0.3, 0.3], [1], strict=True))

    def test_accuracy_counts_the_calls_that_were_right(self):
        self.assertEqual([accuracy(MODELS["flat"], URGENT), accuracy(MODELS["bold"], URGENT), accuracy(MODELS["careful"], URGENT), accuracy([0.5], [1]), accuracy([0.5], [0]), accuracy([0.45], [1]), accuracy([0.45], [0]), accuracy([0.9], [1]),
                          accuracy([0.9], [0]), accuracy([0.6, 0.6, 0.2], [1, 1, 0], 0.7), accuracy([0.6, 0.6, 0.2], [1, 1, 0], 0.6), accuracy(MODELS["careful"], URGENT, 0.4), accuracy(MODELS["careful"], URGENT, 0.41), accuracy(MODELS["flat"], URGENT, 0.3),
                          accuracy([1, 0], [1, 0]), accuracy([0.9, 0.9, 0.9, 0.1], [1, 1, 0, 0])],
                         [8 / 12, 10 / 12, 10 / 12, 1.0, 0.0, 0.0, 1.0, 1.0, 0.0, 1 / 3, 1.0, 10 / 12, 10 / 12, 4 / 12, 1.0, 0.75],
                         "a probability that is exactly the bar is a call of urgent, and 0.45 is a call of not urgent when no bar is given; with a bar of 0.40 the careful model calls ticket 5 and ticket 12 too, one wrongly and one rightly")
        for wrong in (([0.3], []), ([], [1]), ([0.3, 0.3], [1])):
            with self.assertRaises((ValueError, ZeroDivisionError)):
                accuracy(*wrong)

    def test_calibration_error_is_the_distance_between_a_probability_and_the_share_of_its_tickets_that_were_urgent(self):
        self.assertEqual([round(calibration_error(MODELS["flat"], URGENT), 6), round(calibration_error(MODELS["bold"], URGENT), 6), round(calibration_error(MODELS["careful"], URGENT), 6), calibration_error([0.5, 0.5], [1, 0]),
                          calibration_error([1.0, 0.0], [1, 0]), calibration_error([0.0, 1.0], [1, 0]), calibration_error([0.75] * 4, [1, 1, 1, 0]), round(calibration_error([0.9, 0.9, 0.1], [1, 0, 0]), 6),
                          round(calibration_error([0.9, 0.1, 0.9], [1, 0, 0]), 6), calibration_error([0.2, 0.4], [0, 1]), calibration_error([0.3, 0.3], [0, 1])],
                         [0.033333, 0.156667, 0.058333, 0.0, 0.0, 1.0, 0.0, 0.3, 0.3, 0.4, 0.2],
                         "tickets that got the same probability are one group, wherever they stand; a group weighs as many tickets as it has; and a model that says the share of all tickets for every ticket has no error at all")
        self.assertEqual([round((4 * abs(0.8 - 3 / 4) + 2 * abs(0.4 - 1 / 2) + 6 * abs(0.05 - 0)) / 12, 6), round((4 * abs(0.99 - 3 / 4) + 8 * abs(0.01 - 1 / 8)) / 12, 6), round(abs(0.3 - 4 / 12), 6)], [0.058333, 0.156667, 0.033333],
                         "the three numbers of the lesson, group by group")
        with self.assertRaises(ValueError):
            calibration_error([0.3, 0.3], [1])

    def test_brier_is_the_mean_squared_distance_from_what_happened(self):
        self.assertEqual([round(brier(MODELS["flat"], URGENT), 6), round(brier(MODELS["bold"], URGENT), 6), round(brier(MODELS["careful"], URGENT), 6), brier([1.0, 0.0], [1, 0]), brier([0.0, 1.0], [1, 0]), brier([0.5] * 12, URGENT),
                          round(brier([0.1, 0.9, 0.8, 0.3], [0, 1, 1, 0]), 6), brier([0.5], [1]), brier([0.25], [0]), round(brier([4 / 12] * 12, URGENT), 6), brier([0.5, 1.0], [1, 1]), brier([0, 1], [1, 1])],
                         [0.223333, 0.163433, 0.107917, 0.0, 1.0, 0.25, 0.0375, 0.25, 0.0625, 0.222222, 0.125, 0.5],
                         "0.0375 is the example of the documentation of scikit-learn; saying the share of urgent tickets, one third, for every ticket costs one third times two thirds")
        self.assertEqual([round((4 * 0.7 ** 2 + 8 * 0.3 ** 2) / 12, 6), round((2 * 0.99 ** 2 + 10 * 0.01 ** 2) / 12, 6), round((3 * 0.2 ** 2 + 0.8 ** 2 + 0.4 ** 2 + 6 * 0.05 ** 2 + 0.6 ** 2) / 12, 6)], [0.223333, 0.163433, 0.107917],
                         "the three numbers of the lesson, ticket by ticket")
        for wrong in (([0.3, 0.3], [1]), ([0.3], [1, 0])):
            with self.assertRaises(ValueError):
                brier(*wrong)
        with self.assertRaises(ZeroDivisionError):
            brier([], [])

    def test_the_brier_score_is_the_calibration_part_less_the_part_for_telling_tickets_apart_plus_what_the_tickets_bring(self):
        rows = {name: [round(value, 6) for value in parts(said, URGENT)] for name, said in MODELS.items()}
        self.assertEqual(rows, {"flat": [0.001111, 0.0, 0.222222], "bold": [0.028017, 0.086806, 0.222222], "careful": [0.003750, 0.118056, 0.222222]})
        for name, said in MODELS.items():
            off, apart, base = parts(said, URGENT)
            self.assertTrue(math.isclose(off - apart + base, brier(said, URGENT), abs_tol=1e-12), name)

    def test_expected_is_smallest_when_a_model_says_what_it_believes(self):
        self.assertEqual([round(expects(0.7, 0.7), 6), round(expects(0.8, 0.7), 6), round(expects(1.0, 0.7), 6), round(expects(0.6, 0.7), 6), expects(1.0, 1.0), expects(0.0, 1.0), expects(1.0, 0.0), expects(0.5, 0.2), round(expects(0.2, 0.9), 6),
                          round(expects(0.9, 0.2), 6)], [0.21, 0.22, 0.3, 0.22, 0.0, 1.0, 1.0, 0.25, 0.58, 0.65],
                         "saying 0.50 costs a quarter whatever is believed; what is said comes first and what is believed second: 0.9 times 0.64 plus 0.1 times 0.04, and 0.2 times 0.01 plus 0.8 times 0.81")
        self.assertEqual([round(0.9 * 0.8 ** 2 + 0.1 * 0.2 ** 2, 6), round(0.2 * 0.1 ** 2 + 0.8 * 0.9 ** 2, 6), round(0.7 * 0.3 ** 2 + 0.3 * 0.7 ** 2, 6), round(0.7 * 0.2 ** 2 + 0.3 * 0.8 ** 2, 6)], [0.58, 0.65, 0.21, 0.22], "by hand")
        for believes in (0.0, 0.05, 0.3, 0.5, 0.7, 0.95, 1.0):
            costs = [(expects(step / 100, believes), step / 100) for step in range(101)]
            self.assertEqual(min(costs)[1], believes, f"believing {believes}, the least is expected for saying it")
            self.assertTrue(math.isclose(min(costs)[0], believes * (1 - believes), abs_tol=1e-12))
            absolute = [(believes * (1 - step / 100) + (1 - believes) * (step / 100), step / 100) for step in range(101)]
            if believes not in (0.0, 0.5, 1.0):
                self.assertIn(min(absolute)[1], (0.0, 1.0), "by the distance without the square it would pay to say 0 or 1")

    def test_scored_gives_every_model_its_score_and_best_names_all_that_tie(self):
        right, error, score = scored(MODELS, URGENT, accuracy), scored(MODELS, URGENT, calibration_error), scored(MODELS, URGENT, brier)
        self.assertEqual([list(right), list(error), list(score), right == {name: accuracy(said, URGENT) for name, said in MODELS.items()}, score == {name: brier(said, URGENT) for name, said in MODELS.items()}, scored({}, URGENT, brier),
                          best(right, max), best(right), best(error), best(error, max), best(score), best(score, max), best({"x": 2, "y": 1, "z": 1}), best({"x": 2, "y": 1, "z": 2}, max), best({"x": 0.5}), best({"y": 1, "x": 1})],
                         [["flat", "bold", "careful"]] * 3 + [True, True, {}, ["bold", "careful"], ["flat"], ["flat"], ["bold"], ["careful"], ["flat"], ["y", "z"], ["x", "z"], ["x"], ["y", "x"]],
                         "the names come in the order of the dictionary; without a second argument the lowest score is the best one")
        left, right = calibration_error([0.9, 0.9, 0.9, 0.1], [1, 0, 1, 0]), calibration_error([0.9, 0.1, 0.1, 0.1], [1, 0, 1, 0])
        self.assertEqual([left, right, left == right, best({"left": left, "right": right}), best({"left": left, "right": right}, max), best({"x": 0.0, "y": 1e-13}), best({"x": 0.0, "y": 1e-9}), best({"x": 1.0, "y": 1.0 + 1e-8}, max),
                          best({"x": 1.0 + 1e-8, "y": 1.0}), best({"x": 1000.0, "y": 1000.0000001}), best({"x": 0.5, "y": 0.5 + 1e-12, "z": 0.6})],
                         [0.20000000000000004, 0.19999999999999998, False, ["left", "right"], ["left", "right"], ["x", "y"], ["x"], ["y"], ["y"], ["x", "y"], ["x", "y"]],
                         "two calibration errors that are both 0.2 on paper differ in their last digit, and both models are named; beside a score of 0 a difference of a millionth of a millionth is a tie and a billionth is not; "
                         "elsewhere two scores tie when they are the same to about nine digits")
        with self.assertRaises(ValueError):
            best({})

    def test_as_shipped_the_flat_model_is_picked_and_accuracy_cannot_tell_the_two_others_apart(self):
        error, right = scored(MODELS, URGENT, calibration_error), scored(MODELS, URGENT, accuracy)
        self.assertEqual([best(error), best(right, max), [round(value, 3) for value in error.values()], [round(value, 3) for value in right.values()], sorted(error, key=error.get)], [["flat"], ["bold", "careful"], [0.033, 0.157, 0.058],
                         [0.667, 0.833, 0.833], ["flat", "careful", "bold"]], "the model that says 0.30 for every ticket has the smallest calibration error of the three")

    def test_with_the_rule_the_careful_model_is_picked_and_a_sure_and_wrong_answer_costs_most(self):
        score = scored(MODELS, URGENT, brier)
        last = [round((said[-1] - URGENT[-1]) ** 2, 4) for said in MODELS.values()]
        fourth = [round((said[3] - URGENT[3]) ** 2, 4) for said in MODELS.values()]
        self.assertEqual([best(score), sorted(score, key=score.get), [round(value, 3) for value in score.values()], URGENT[-1], last, URGENT[3], fourth], [["careful"], ["careful", "bold", "flat"], [0.223, 0.163, 0.108], 1, [0.49, 0.9801, 0.36], 0, [0.09, 0.9801, 0.64]],
                         "the bold model pays 0.98 for each of the two tickets that it calls wrongly, which is more than its ten right calls save it")

    def test_inputs_are_not_modified(self):
        models, urgent = {name: list(said) for name, said in MODELS.items()}, list(URGENT)
        for score in (accuracy, calibration_error, brier):
            best(scored(models, urgent, score))
        self.assertEqual([models, urgent, list(models)], [MODELS, URGENT, list(MODELS)])


class PracticeStarter(unittest.TestCase):
    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: a model that says 1 for every urgent ticket and 0 for the others has the skill 0.000; it is 1, since nothing of the score is left\n")

    def test_starter_check_catches_a_version_that_does_not_divide_by_the_score_of_the_share(self):
        result = run_source_alone(edited("    return 1 - brier(said, urgent)\n"))
        self.assertEqual([result.returncode, result.stderr, result.stdout.replace("\r\n", "\n")],
                         [1, "", "NOT OK: saying the share of urgent tickets, 0.33, for every ticket has the skill 0.778; it is 0, since that is what skill is measured against\n"])

    def test_starter_check_catches_a_version_that_measures_against_saying_one_half(self):
        result = run_source_alone(edited("    return 1 - brier(said, urgent) / 0.25\n"))
        self.assertEqual([result.returncode, result.stdout.replace("\r\n", "\n")], [1, "NOT OK: saying the share of urgent tickets, 0.33, for every ticket has the skill 0.111; it is 0, since that is what skill is measured against\n"])

    def test_starter_check_catches_a_version_that_measures_against_a_score_that_is_too_low(self):
        result = run_source_alone(edited("    return 1 - brier(said, urgent) / 0.2\n"))
        self.assertEqual([result.returncode, result.stdout.replace("\r\n", "\n")], [1, "NOT OK: saying the share of urgent tickets, 0.33, for every ticket has the skill -0.111; it is 0, since that is what skill is measured against\n"])

    def test_starter_check_catches_a_version_that_takes_the_score_of_the_share_from_the_tickets_of_the_file(self):
        result = run_source_alone(edited("    share = sum(URGENT) / len(URGENT)\n    flat = brier([share] * len(URGENT), URGENT)\n    return 1 - brier(said, urgent) / flat\n"))
        self.assertEqual([result.returncode, result.stdout.replace("\r\n", "\n")],
                         [1, "NOT OK: for four tickets of which two were urgent, saying 0.50 has the skill -0.125; it is 0, since the share is that of the tickets that skill is given\n"])

    def test_starter_check_catches_a_version_that_never_goes_under_zero(self):
        result = run_source_alone(edited(SHARE + GUARD + "    return max(0.0, 1 - brier(said, urgent) / flat)\n"))
        self.assertEqual([result.returncode, result.stdout.replace("\r\n", "\n")],
                         [1, "NOT OK: a model that is sure and wrong about every ticket has the skill 0.000; it is less than 0, since saying the share is better than that\n"])

    def test_starter_check_catches_a_version_that_gives_the_size_of_the_skill_without_its_sign(self):
        result = run_source_alone(edited(SHARE + GUARD + "    return abs(1 - brier(said, urgent) / flat)\n"))
        self.assertEqual([result.returncode, result.stdout.replace("\r\n", "\n")],
                         [1, "NOT OK: a model that is sure and wrong about every ticket has the skill 3.500; it is less than 0, since saying the share is better than that\n"])
        self.assertEqual(round(abs(1 - 1.0 / (2 / 9)), 6), 3.5, "being sure and wrong about every ticket costs 1 a ticket, four and a half times what the share costs")

    def test_starter_check_catches_a_version_that_takes_the_share_of_the_tickets_of_the_file(self):
        result = run_source_alone(edited("    share = sum(URGENT) / len(URGENT)\n    flat = brier([share] * len(urgent), urgent)\n" + GUARD + "    return 1 - brier(said, urgent) / flat\n"))
        self.assertEqual([result.returncode, result.stdout.replace("\r\n", "\n")],
                         [1, "NOT OK: for four tickets of which two were urgent, saying 0.50 has the skill 0.100; it is 0, since the share is that of the tickets that skill is given\n"])

    def test_starter_check_catches_a_version_that_divides_by_zero_and_one_that_gives_a_number(self):
        result = run_source_alone(edited(SHARE + "    return 1 - brier(said, urgent) / flat\n"))
        self.assertEqual([result.returncode, result.stderr, result.stdout.replace("\r\n", "\n")],
                         [1, "", "NOT OK: when every ticket came out the same, skill divided by zero; raise ValueError, since there is nothing to compare with\n"])
        result = run_source_alone(edited(SHARE + "    if flat == 0:\n        return 0.0\n    return 1 - brier(said, urgent) / flat\n"))
        self.assertEqual([result.returncode, result.stderr, result.stdout.replace("\r\n", "\n")],
                         [1, "", "NOT OK: when every ticket came out the same, skill gave 0.0; raise ValueError, since there is nothing to compare with\n"])

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        closed = "    share = sum(urgent) / len(urgent)\n    if share == 0 or share == 1:\n        raise ValueError(\"one outcome only\")\n    return 1 - brier(said, urgent) / (share * (1 - share))\n"
        counted = ("    count = 0\n    for u in urgent:\n        count += u\n    if count == 0 or count == len(urgent):\n        raise ValueError(\"one outcome only\")\n    same = []\n    for u in urgent:\n        same.append(count / len(urgent))\n"
                   "    return (brier(same, urgent) - brier(said, urgent)) / brier(same, urgent)\n")
        for body in (closed, counted):
            result = run_source_alone(edited(body))
            self.assertEqual([result.returncode, result.stderr, result.stdout.replace("\r\n", "\n")], [0, "", expected("expected-practice-output.txt")], body)


class PracticeAnswer(unittest.TestCase):
    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_gives_the_share_of_the_score_of_the_share_that_a_model_takes_away(self):
        skill = practice_answer.skill
        self.assertEqual([round(skill(said, URGENT), 6) for said in MODELS.values()] + [skill([1.0, 0.0], [1, 0]), skill([0.0, 1.0], [1, 0]), skill([0.5, 0.5], [1, 0]), round(skill([0.9, 0.1, 0.1, 0.1], [1, 0, 0, 0]), 6),
                          round(skill([0.25] * 4, [1, 0, 0, 0]), 6), round(skill([0.3] * 4, [1, 0, 0, 0]), 6), skill([1, 0, 0], [1, 0, 0]), [round(starter.skill(said, URGENT), 6) for said in MODELS.values()]],
                         [-0.005, 0.26455, 0.514375, 1.0, -3.0, 0.0, 0.946667, 0.0, -0.013333, 1.0, [0.223333, 0.163433, 0.107917]],
                         "one minus the Brier score over that of the share: for the careful model one minus 0.1079 over 0.2222; saying 0.30 where a quarter were urgent is a little worse than saying the quarter")
        self.assertEqual([round(1 - (1.295 / 12) / (2 / 9), 6), round(1 - (1.9612 / 12) / (2 / 9), 6), round(1 - (2.68 / 12) / (2 / 9), 6)], [0.514375, 0.26455, -0.005], "the three numbers of the practice output, by hand")
        for same in ([1, 1], [0, 0, 0], [1]):
            with self.assertRaises(ValueError):
                skill([0.9] * len(same), same)
        for wrong in (([0.3, 0.3], [1]), ([0.3], [1, 0])):
            with self.assertRaises(ValueError):
                skill(*wrong)
        self.assertEqual([[round(module.brier([0.1, 0.9, 0.8, 0.3], [0, 1, 1, 0]), 6), module.brier([0.5], [1]), module.brier([0.0, 1.0], [1, 0]), module.URGENT == URGENT, module.MODELS == MODELS, list(module.MODELS) == list(MODELS)] for module in (starter, practice_answer)],
                         [[0.0375, 0.25, 1.0, True, True, True]] * 2, "brier, the tickets and the models of the practice files are those of the worked example")
        for module in (starter, practice_answer):
            with self.assertRaises(ValueError):
                module.brier([0.3, 0.3], [1])

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer_text = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        begin, end = answer_text.index("# --- answer begins ---\n"), answer_text.index("# --- answer ends ---\n") + len("# --- answer ends ---\n")
        stub_begin, stub_end = STUB.index("def skill("), STUB.index("if __name__")
        self.assertEqual(answer_text[answer_text.index("import sys"):begin], STUB[STUB.index("import sys"):stub_begin])
        self.assertEqual(answer_text[end:].lstrip("\n"), STUB[stub_end:])
        self.assertIn("Your change goes here", STUB[stub_begin:stub_end])
        lesson = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        for part in ("    total = 0.0\n    for p, u in zip(said, urgent, strict=True):\n        total += (p - u) ** 2\n    return total / len(said)\n", 'URGENT = [1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1]\nMODELS = {\n    "flat": [0.3] * 12,\n    "bold": [0.99] * 4 + [0.01] * 8,\n'
                     '    "careful": [0.8] * 4 + [0.4] + [0.05] * 6 + [0.4],\n}\n'):
            self.assertIn(part, lesson)
            self.assertIn(part, STUB, "brier, the tickets and the models of the practice file are those of the worked example")


class Fixtures(unittest.TestCase):
    def test_tickets_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "tickets.json").read_text(encoding="utf-8"))
        self.assertEqual([data["urgent"], data["models"], list(data["models"]), data["bar"], data["practice"]], [URGENT, MODELS, list(MODELS), 0.5, {"urgent": starter.URGENT, "models": starter.MODELS}])

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), trace)
        models = trace["models"]
        self.assertEqual([trace["tickets"], trace["urgent"], trace["count"], trace["share"], trace["bar"], [model["name"] for model in models], [model["said"] for model in models], [model["right"] for model in models],
                          [model["accuracy"] for model in models], [model["calibration"] for model in models], [model["brier"] for model in models], [model["pays"][-1] for model in models], [model["pays"][3] for model in models],
                          [round(sum(model["pays"]) / 12, 6) for model in models], trace["best"], trace["practice"]],
                         [12, URGENT, 4, 0.333333333, 0.5, ["flat", "bold", "careful"], list(MODELS.values()), [8, 10, 10], [0.666666667, 0.833333333, 0.833333333], [0.0333333333, 0.156666667, 0.0583333333],
                          [0.223333333, 0.163433333, 0.107916667], [0.49, 0.9801, 0.36], [0.09, 0.9801, 0.64], [0.223333, 0.163433, 0.107917], {"accuracy": ["bold", "careful"], "calibration": ["flat"], "brier": ["careful"]},
                          {"flat": 0.222222222, "shipped": {"flat": 0.223333333, "bold": 0.163433333, "careful": 0.107916667}, "answer": {"flat": -0.005, "bold": 0.26455, "careful": 0.514375}}])


if __name__ == "__main__":
    unittest.main()
