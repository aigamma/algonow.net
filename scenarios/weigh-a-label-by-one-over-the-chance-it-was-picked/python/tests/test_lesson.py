"""Checks of the worked example and the practice variation.

The lesson files are run alone, the way a learner would run them, and what
they print is compared with the fixtures byte for byte. The functions are
checked on the twenty prompts of the lesson, by hand, and on inputs made for
one purpose each: margins on both sides of each step of the chances, draws
that are equal to their chance, and chances that are no chances. The twenty
prompts are then picked a thousand times with other draws, to tell what a
count does on average from what it does in the one draw of the lesson. The
same functions on seeded traffic of 20,000 prompts are measured in
test_measurements.py."""
import math
import random
import unittest

from lesson_support import PACKAGE, effective, expected, run_alone, run_source_alone, table
from trace_support import LISTS, MARGINS, PICKS, SHARES, Given, counts, draws, groups, tried
from pick_weights import practice_answer, starter
from pick_weights.solution import PROMPTS, SEED, chance_of, picked, plain, share, weighted

STUB = (PACKAGE / "starter.py").read_text(encoding="utf-8")
SHIPPED = STUB[STUB.index("def effective(labeled):"):STUB.index('if __name__ == "__main__":')]
FIRST = "NOT OK: three labels with a weight of 1 and one with a weight of 4 count as {}; the square of 7, over 1 + 1 + 1 + 16, is 2.5789\n"
SECOND = "NOT OK: without a label the count is {}; no label is worth 0.0\n"
LOOP = "    total, squares = 0.0, 0.0\n    for number, margin, chance, agrees in labeled:\n        weight = 1 / chance\n        total += weight\n        squares += weight * weight\n{}"
LABELED = picked(PROMPTS, random.Random(SEED))


def edited(body):
    """The starter with another body of effective."""
    assert STUB.count(SHIPPED) == 1
    return STUB.replace(SHIPPED, f"def effective(labeled):\n{body}\n\n\n")


def refusal(labeled):
    """What the rule says when it refuses a chance."""
    try:
        weighted(labeled)
    except ValueError as error:
        return str(error)
    return "not refused"


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_twenty_prompts_in_the_order_of_their_margins(self):
        by_chance = {}
        for number, margin, agrees in PROMPTS:
            by_chance.setdefault(chance_of(margin), []).append(agrees)
        self.assertEqual([[number for number, margin, agrees in PROMPTS], [margin for number, margin, agrees in PROMPTS] == sorted({margin for number, margin, agrees in PROMPTS}), {type(agrees) for number, margin, agrees in PROMPTS},
                          [[chance, len(found), sum(found)] for chance, found in by_chance.items()], sum(agrees for number, margin, agrees in PROMPTS), SEED, all(round(margin, 2) == margin and 0 < margin < 1 for number, margin, agrees in PROMPTS)],
                         [list(range(1, 21)), True, {bool}, [[1.0, 4, 1], [0.5, 6, 4], [0.25, 10, 9]], 14, 1, True],
                         "twenty prompts with margins of two places, each margin once, in rising order; the student agrees with the teacher on 1 of the 4 prompts with a chance of 1, on 4 of the 6 with a chance of one half and on 9 of the 10 with a chance of one "
                         "in four: on 14 of 20 in all")

    def test_the_python_constructs_do_what_the_page_says(self):
        one, other = random.Random(1), random.Random(1)
        first = [one.random() for _ in range(3)]
        nan = float("nan")
        self.assertEqual([(1, 0.03, False)[-1], (1, 0.03, 1.0, True)[-1], 1 / 0.25, 1 / 0.5, f"{0.5:>6.2f}|", f"{4.0:>6.1f}|", f"{100 * 6 / 11:.1f}", f"{6.25:.1f}", f"{18.75:.1f}", f"{'id':>3}|", first, [other.random() for _ in range(3)] == first,
                          one.random() == first[0], 0 < 0.25 <= 1, 0 < 1 <= 1, 0 < 0 <= 1, 0 < 1.5 <= 1, 0 < nan <= 1, "yes" if True else "no", "yes" if False else "no", abs(-0.2), (6, 11) == (6, 11.0), 0.0 == 0],
                         [False, True, 4.0, 2.0, "  0.50|", "   4.0|", "54.5", "6.2", "18.8", " id|", [0.13436424411240122, 0.8474337369372327, 0.763774618976614], True, False, True, True, False, False, False, "yes", "no", 0.2, True, True],
                         "[-1] is the last part of a row, however long the row is; one over a chance is a number with a point; a number that ends exactly on a 5 after the last place that is kept goes to the even digit; two generators with the same seed hand "
                         "out the same numbers, and one generator never the same number twice in a row; a comparison with two signs asks both things, and what is no number passes neither")
        for seed in range(50):
            rng = random.Random(seed)
            self.assertTrue(all(0.0 <= rng.random() < 1.0 for _ in range(200)), "random() is at least 0 and below 1")

    def test_chance_of_steps_down_as_the_margin_grows(self):
        self.assertEqual([[chance_of(margin) for margin in MARGINS], {type(chance_of(margin)) for margin in MARGINS}, [chance_of(margin) for number, margin, agrees in PROMPTS]],
                         [[1.0, 1.0, 1.0, 0.5, 0.5, 0.5, 0.25, 0.25, 0.25, 0.25, 1.0, 0.5], {float}, [1.0] * 4 + [0.5] * 6 + [0.25] * 10],
                         "below a margin of 0.2 every prompt is sent, from 0.2 on one in two, and from 0.5 on one in four; a margin of exactly 0.2 or 0.5 belongs to the step above it")
        rng = random.Random(173)
        for _ in range(1000):
            margin = rng.random()
            self.assertIn(chance_of(margin), (1.0, 0.5, 0.25), "no chance is zero")
            self.assertGreaterEqual(chance_of(margin), chance_of(margin + 0.3), "a larger margin never has a larger chance")

    def test_picked_sends_a_prompt_when_its_draw_is_below_its_chance(self):
        for prompts, numbers in PICKS:
            rng = Given(numbers)
            found = picked(prompts, rng)
            self.assertEqual([found, rng.at], [[(number, margin, chance_of(margin), agrees) for (number, margin, agrees), draw in zip(prompts, numbers, strict=True) if draw < chance_of(margin)], len(prompts)],
                             "a picked prompt comes with its chance, in the order of the prompts, and every prompt uses up one draw, also one with a chance of 1")
        three = [(1, 0.1, True), (2, 0.3, False), (3, 0.7, True)]
        again = random.Random(SEED)
        self.assertEqual([[row[0] for row in LABELED], picked(three, Given([0.999, 0.5, 0.25])), [row[0] for row in picked(three, Given([0.0, 0.0, 0.0]))], [row[0] for row in picked(three, Given([0.5, 0.499, 0.249]))], picked([], random.Random(1)),
                          picked(PROMPTS, again) == LABELED, [row[0] for row in picked(PROMPTS, again)], [[row[0] for row in picked(PROMPTS, random.Random(seed))] for seed in (2, 3)], picked(tuple(PROMPTS), random.Random(SEED)) == LABELED,
                          LABELED[4], LABELED[-1]],
                         [[1, 2, 3, 4, 5, 6, 9, 10, 14, 17, 20], [(1, 0.1, 1.0, True)], [1, 2, 3], [1, 2, 3], [], True, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 16, 20], [[1, 2, 3, 4, 8, 12], [1, 2, 3, 4, 6, 7, 9, 10, 16]], True, (5, 0.22, 0.5, True),
                          (20, 0.96, 0.25, True)],
                         "with the seed of the lesson eleven prompts are sent; a draw equal to its chance does not pick, and a draw of zero always does; the same generator, used a second time, hands out other numbers and picks other prompts, and so does "
                         "another seed")
        for seed in range(40):
            self.assertEqual([row[0] for row in picked(PROMPTS, random.Random(seed))][:4], [1, 2, 3, 4], "a prompt with a chance of 1 is sent whatever is drawn")

    def test_plain_counts_every_row_for_one(self):
        self.assertEqual([plain(LABELED), plain(PROMPTS), plain([]), plain([(True,), (False,), (True,)]), plain([(7, 0.9, 0.25, False)]), plain(tuple(LABELED)), [type(part).__name__ for part in plain(LABELED)], plain(LABELED[:4]), plain(LABELED[8:])],
                         [(6, 11), (14, 20), (0, 0), (2, 3), (0, 1), (6, 11), ["int", "int"], (1, 4), (3, 3)],
                         "the student agrees on 6 of the 11 labeled prompts and on 14 of all 20; the count reads the last part of a row, so it takes the labeled prompts, with four parts, and the prompts of the table, with three")

    def test_weighted_counts_a_label_for_one_over_its_chance(self):
        self.assertEqual([weighted(LABELED), weighted([]), [type(part).__name__ for part in weighted(LABELED)], [tried(weighted, labeled) for labeled in LISTS[2:7]], weighted(LISTS[10]), weighted(LISTS[11]), weighted(LABELED[:4]) == plain(LABELED[:4]),
                          weighted(LABELED[4:8]), weighted(LABELED[8:]), weighted([(1, 0.9, 1e-09, True)])[1] > 999999999, weighted(tuple(LABELED))],
                         [(17.0, 24.0), (0.0, 0.0), ["float", "float"], [[4.0, 4.0], [0.0, 4.0], [8.0, 12.0], [6.0, 7.0], [10.0, 11.0]], (4.666666666666667, 6.0), (1.0, 5.0), True, (4.0, 8.0), (12.0, 12.0), True, (17.0, 24.0)],
                         "a label picked with a chance of 1 counts for 1, with one half for 2 and with one in four for 4: 4 and 8 and 12 make 24, and the agreeing ones 1 and 4 and 12 make 17; labels of one chance give the plain share; the result is the agreeing "
                         "weight first and then the whole weight, both with a point")
        rng = random.Random(1731)
        for _ in range(200):
            labeled = [(place, 0.5, rng.choice([1.0, 0.5, 0.25, 0.1]), rng.random() < 0.6) for place in range(rng.randint(1, 30))]
            heavy, total = weighted(labeled)
            self.assertEqual([math.isclose(heavy, math.fsum(1 / row[2] for row in labeled if row[3])), math.isclose(total, math.fsum(1 / row[2] for row in labeled)), 0 <= heavy <= total], [True, True, True], labeled)

    def test_weighted_refuses_a_chance_that_is_no_chance(self):
        self.assertEqual([refusal(LISTS[7]), refusal(LISTS[8]), refusal(LISTS[9]), refusal([(5, 0.5, float("nan"), True)]), refusal([(1, 0.1, 1.0, True), (2, 0.2, 0.5, True), (9, 0.3, 0.0, False), (4, 0.4, 2.0, True)]), refusal([(3, 0.1, 1.0000001, True)]),
                          refusal([(3, 0.1, 1.0, True), (4, 0.1, 1, False), (5, 0.9, 1e-300, True)])],
                         ["prompt 2 has a chance of 0.0", "prompt 2 has a chance of -0.5", "prompt 2 has a chance of 1.5", "prompt 5 has a chance of nan", "prompt 9 has a chance of 0.0", "prompt 3 has a chance of 1.0000001", "not refused"],
                         "a chance of zero, below zero or above 1, or one that is no number, stops the count with the id of the prompt and the chance; the first such prompt is named; a chance of exactly 1 and a very small one are chances")
        with self.assertRaises(TypeError):
            weighted([(1, 0.1, "0.5", True)])
        with self.assertRaises(ValueError):
            weighted([(1, 0.5, True)])

    def test_share_gives_a_part_of_a_whole_in_percent_with_one_place(self):
        self.assertEqual([tried(share, part, whole) for part, whole in SHARES],
                         ["54.5%", "70.8%", "70.0%", "6.2%", "18.8%", "31.2%", "43.8%", "56.2%", "12.5%", "37.5%", "3.1%", "33.3%", "66.7%", "0.0%", "100.0%", "14.3%", "0.1%", "0.1%", "0.1%", "77.3%"] + [{"error": "ZeroDivisionError"}] * 3,
                         "6 of 11 is 54.5%, 17 of 24 is 70.8% and 14 of 20 is 70.0%; 1 of 16, which is 6.25 in a hundred, is told as 6.2% and 3 of 16 as 18.8%: a 5 after the last place goes to the even digit; a share of nothing stops with a ZeroDivisionError")

    def test_as_shipped_the_share_of_the_labels_is_15_points_below_the_share_of_all_prompts(self):
        agreed, size = plain(LABELED)
        truth, traffic = plain(PROMPTS)
        hard = [row for row in LABELED if row[2] == 1.0]
        self.assertEqual([(agreed, size), (truth, traffic), round(100 * (truth / traffic - agreed / size), 1), plain(hard), len(hard) / size > 1 / 3, sum(chance_of(margin) == 1.0 for number, margin, agrees in PROMPTS) / traffic],
                         [(6, 11), (14, 20), 15.5, (1, 4), True, 0.2],
                         "as shipped 6 of 11 is told, 54.5%, where it is 14 of 20, 70.0%: 15.5 points less. The four prompts with a chance of 1, on which the student agrees once, are more than a third of the labels and a fifth of the prompts")
        often = table()
        self.assertEqual([often["plain"], often["labels"], often["percent"][0]], [[0.5435, 0.1667, 0.7692], [5, 15], "54.3"],
                         "over a thousand draws of the twenty prompts the plain share is 54.3% on average, and between 16.7% and 76.9%: it is not this draw that is unlucky")

    def test_with_the_rule_the_labels_of_each_chance_stand_for_about_the_prompts_of_that_chance(self):
        heavy, total = weighted(LABELED)
        self.assertEqual([(heavy, total), groups(PROMPTS, LABELED), round(100 * heavy / total, 1), abs(heavy / total - 0.7) < 0.01, counts(LABELED)],
                         [(17.0, 24.0), [[1.0, 4, 4, 4.0], [0.5, 6, 4, 8.0], [0.25, 10, 3, 12.0]], 70.8, True, [[1.0, 4], [2.0, 4], [4.0, 3]]],
                         "the 4 labels with a chance of 1 weigh 4 for the 4 prompts of that chance, the 4 with one half weigh 8 for 6 prompts, and the 3 with one in four weigh 12 for 10: 24 for the 20 prompts, of which 17 agree, 70.8%")

    def test_over_a_thousand_draws_the_weighted_share_is_near_the_truth_on_average_and_wide_in_one_draw(self):
        often = table()
        self.assertEqual([often["weighted"], often["closer"], often["weight"], often["often"][:4], all(430 < found < 570 for found in often["often"][4:10]), all(200 < found < 300 for found in often["often"][10:]), often["percent"]],
                         [[0.6861, 0.125, 0.9118], 773, [13.994, 19.956], [1000] * 4, True, True, ["54.3", "68.6", "12.5", "91.2"]],
                         "over a thousand draws the weighted share is 68.6% on average, where the plain one is 54.3% and the table has 70.0%, and it is the closer of the two in 773 draws; the agreeing weight is 13.994 on average and the whole weight 19.956, "
                         "for the 14 and the 20 of the table; but in one draw the weighted share lies anywhere between 12.5% and 91.2%: eleven labels are few, and the draw of the lesson is a good one")

    def test_inputs_are_not_modified(self):
        before = repr(PROMPTS)
        labeled = picked(PROMPTS, random.Random(SEED))
        kept = repr(labeled)
        plain(labeled)
        weighted(labeled)
        plain(PROMPTS)
        self.assertEqual([repr(PROMPTS), repr(labeled)], [before, kept], "the prompts and the labeled prompts are as they were")


class PracticeVariation(unittest.TestCase):
    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), FIRST.format("4.0"))

    def test_starter_as_shipped_counts_every_label_in_full(self):
        self.assertEqual([starter.effective(starter.LABELED), type(starter.effective(starter.LABELED)).__name__, starter.effective([]), starter.LABELED == LABELED, practice_answer.LABELED == LABELED, [tried(starter.effective, labeled) for labeled in LISTS]],
                         [11.0, "float", 0.0, True, True, [11.0, 0.0, 1.0, 1.0, 3.0, 4.0, 2.0, 2.0, 2.0, 2.0, 3.0, 2.0]],
                         "the practice files hold the eleven labeled prompts of the worked example; as shipped they count as 11.0, as if every label had the same weight")

    def test_starter_check_catches_a_version_that_adds_up_the_weights_or_forgets_the_square(self):
        for line, told in (("    return total", "7.0"), ("    return total / squares if squares else 0.0", "0.3684210526315789"), ("    return len(labeled) * total / squares if squares else 0.0", "1.4736842105263157"),
                           ("    return float(round(total * total / squares)) if squares else 0.0", "3.0"), ("    return squares / total if total else 0.0", "2.7142857142857144"), ("    total * total / squares if squares else 0.0", "None")):
            result = run_source_alone(edited(LOOP.format(line)))
            self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", FIRST.format(told)], line)
        body = "    total, squares = 0.0, 0.0\n    for number, margin, chance, agrees in labeled:\n        total += chance\n        squares += chance * chance\n    return total * total / squares if squares else 0.0"
        result = run_source_alone(edited(body))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", FIRST.format("3.4489795918367347")], "the chances in the place of the weights")

    def test_starter_check_catches_a_version_that_divides_by_zero_without_a_label(self):
        result = run_source_alone(edited(LOOP.format("    return total * total / squares")))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", SECOND.format("a ZeroDivisionError")])
        result = run_source_alone(edited(LOOP.format("    return total * total / squares if squares else None")))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", SECOND.format("None")])
        result = run_source_alone(edited(LOOP.format("    return total * total / squares if squares else 1.0")))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", SECOND.format("1.0")])

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        for body in (LOOP.format("    return total ** 2 / squares if labeled else 0.0"), LOOP.format("    if not labeled:\n        return 0.0\n    return total / squares * total"),
                     "    weights = [1 / row[2] for row in labeled]\n    if not weights:\n        return 0.0\n    return sum(weights) ** 2 / sum(weight ** 2 for weight in weights)",
                     "    if len(labeled) == 0:\n        return 0.0\n    total = 0.0\n    for row in labeled:\n        total += 1 / row[2]\n    squares = 0.0\n    for row in labeled:\n        squares += (1 / row[2]) ** 2\n    return total * total / squares"):
            result = run_source_alone(edited(body))
            self.assertEqual([result.returncode, result.stderr], [0, ""], result.stdout)
            self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))
        self.assertEqual(expected("expected-practice-output.txt").splitlines(), [" 4 labels with a weight of 1.0", " 4 labels with a weight of 2.0", " 3 labels with a weight of 4.0", "11 labels count as 8.5 labels of equal weight", "OK"])
        self.assertIn("Expected:   11 labels count as 8.5 labels of equal weight\n", STUB)

    def test_answer_gives_the_number_of_labels_of_equal_weight(self):
        worth = practice_answer.effective
        self.assertEqual([worth(practice_answer.LABELED), 24 * 24 / 68, worth([]), [tried(worth, labeled) for labeled in LISTS[2:7]], worth(LISTS[10]), worth(LISTS[11]), tried(worth, LISTS[7]), worth([(1, 0.5, 0.01, True)] * 7), type(worth(LISTS[4])).__name__,
                          worth(practice_answer.LABELED[:4]), worth(practice_answer.LABELED[4:]), worth(tuple(practice_answer.LABELED)), worth([(1, 0.1, 1.0, True)] * 99 + [(2, 0.9, 0.01, False)])],
                         [8.470588235294118, 8.470588235294118, 0.0, [1.0, 1.0, 3.0, 2.5789473684210527, 1.198019801980198], 2.454545454545454, 1.4705882352941178, {"error": "ZeroDivisionError"}, 7.0, "float", 4.0, 6.25, 8.470588235294118, 3.9212793345875827],
                         "the eleven labels weigh 24 and their squares make 68: 576 over 68 is 8.47; labels of one weight count in full, whatever the weight; one label with a weight of 100 beside 99 with a weight of 1 leaves under 4 of the 100; and a label "
                         "with a chance of zero stops the count")
        rng = random.Random(173)
        for _ in range(300):
            labeled = [(place, 0.5, rng.choice([1.0, 0.5, 0.25, 0.1, 0.05]), True) for place in range(rng.randint(1, 30))]
            found = worth(labeled)
            self.assertEqual([math.isclose(found, effective(labeled)), 1 - 1e-09 <= found <= len(labeled) + 1e-09, math.isclose(found, worth([(number, margin, chance / 5, agrees) for number, margin, chance, agrees in labeled]))], [True, True, True],
                             "never more than the labels and never less than one; the same when every chance is a fifth of what it was")
        before = repr(practice_answer.LABELED)
        worth(practice_answer.LABELED)
        self.assertEqual(repr(practice_answer.LABELED), before)

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        head, rest = answer.split("# --- answer begins ---\n")
        region, tail = rest.split("# --- answer ends ---\n")
        stub_head, stub_rest = STUB.split("def effective(labeled):")
        stub_tail = stub_rest[stub_rest.index('if __name__ == "__main__":'):]
        self.assertEqual(head.split('"""', 2)[2], stub_head.split('"""', 2)[2])
        self.assertEqual(tail.lstrip("\n"), stub_tail)
        self.assertIn("def effective(labeled):", region)
        self.assertIn("squares", region)
        self.assertNotIn("squares", SHIPPED)


if __name__ == "__main__":
    unittest.main()
