"""Checks of the worked example and the practice variation.

The lesson files are run alone, the way a learner would run them, and what
they print is compared with the fixtures byte for byte. The functions are
checked on the batch of the lesson, by hand, and on rows made for one purpose
each: a row without pads, a row with one real token, a row with none, a pad
in the middle, and a mask of another length than its row. The mean of the
real tokens is held against the mean of the same text embedded alone,
whatever stands at the pads. The same functions on a seeded index of 300
pages are measured in test_measurements.py."""
import math
import random
import statistics
import unittest

from lesson_support import PACKAGE, expected, run_alone, run_source_alone
from trace_support import INDEXES, PAIRS, ROWS, UNITS, tried
from masked_mean import practice_answer, starter
from masked_mean.solution import BATCH, PAD, QUERY, closest, cosine, mean_of_real, mean_of_row, shown

STUB = (PACKAGE / "starter.py").read_text(encoding="utf-8")
SHIPPED = STUB[STUB.index("def unit(vector):"):STUB.index('if __name__ == "__main__":')]
FIRST = "NOT OK: the vector [3.0, 4.0], whose length is 5, gave {}; with a length of one it is [0.6, 0.8]\n"
SECOND = "NOT OK: the vector that was handed in is now {}; unit gives a new vector and leaves the old one as it was\n"
THIRD = "NOT OK: a vector of zeros gave {}; it has no direction, and unit says so with a ValueError\n"
SQUARES = "    squares = 0.0\n    for value in vector:\n        squares += value * value\n{}"
REFUSED = '    if squares == 0:\n        raise ValueError("a vector of zeros has no direction")\n'


def edited(body):
    """The starter with another body of unit."""
    assert STUB.count(SHIPPED) == 1
    return STUB.replace(SHIPPED, f"def unit(vector):\n{body}\n\n\n")


def refusal(function, *given):
    """What a function says when it refuses its input."""
    try:
        function(*given)
    except ValueError as error:
        return str(error)
    return "not refused"


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_a_batch_of_three_texts_filled_up_to_six_places(self):
        self.assertEqual([[name for name, vectors, mask in BATCH], [len(vectors) for name, vectors, mask in BATCH], [mask for name, vectors, mask in BATCH], [sum(mask) for name, vectors, mask in BATCH],
                          all(vector == PAD for name, vectors, mask in BATCH for vector, keep in zip(vectors, mask, strict=True) if not keep), all(vector != PAD for name, vectors, mask in BATCH for vector, keep in zip(vectors, mask, strict=True) if keep),
                          PAD, sorted(QUERY) == sorted(BATCH[0][1][:2]), QUERY == BATCH[0][1][:2], {len(vector) for name, vectors, mask in BATCH for vector in vectors}, max(sum(mask) for name, vectors, mask in BATCH)],
                         [["reset a password", "billing and plans", "export your data"], [6, 6, 6], [[1, 1, 0, 0, 0, 0], [1, 1, 1, 1, 1, 1], [1, 1, 1, 0, 0, 0]], [2, 6, 3], True, True, [-2.0, 2.0], True, False, {2}, 6],
                         "three texts with 2, 6 and 3 real tokens, each row filled up to the 6 of the longest with the vector of a pad; the mask of a row has its ones first; the query has the two tokens of the first text in the other order")

    def test_the_python_constructs_do_what_the_page_says(self):
        zeros = [0.0] * 3
        halves = [3.0, 5.0]
        halves[0] /= 2
        filled = [PAD] * 2
        self.assertEqual([zeros, halves, filled[0] is filled[1], list(zip([1, 2], [3, 4], strict=True)), refusal(list, zip([1, 2], [3], strict=True)).startswith("zip() argument 2 is shorter"), ", ".join(["a", "b"]), f"{5 / 3:5.2f}|", f"{-0.5:5.2f}|", f"{4:5.2f}|",
                          f"{0.125:5.2f}|", f"{0.375:5.2f}|", math.sqrt(17 * 17), sum([1, 1, 0, 0, 0, 0]), "[" + "x" + "]", f"{'text':<19}|", f"{6:>5}|", f'"{"a"}"'],
                         [[0.0, 0.0, 0.0], [1.5, 5.0], True, [(1, 3), (2, 4)], True, "a, b", " 1.67|", "-0.50|", " 4.00|", " 0.12|", " 0.38|", 17.0, 2, "[x]", "text               |", "    6|", '"a"'],
                         "a list times a number is that many of its parts; a place of a list can be divided where it stands; zip with strict stops when one of its lists is shorter; and a number with two places is rounded, a 5 after the last place going to the "
                         "even digit")

    def test_mean_of_row_takes_every_vector_of_a_row(self):
        self.assertEqual([[mean_of_row(vectors) for name, vectors, mask in BATCH], mean_of_row(QUERY), mean_of_row([[4.0, 0.0]]), [tried(mean_of_row, vectors) for vectors, mask in ROWS[:5]], mean_of_row(ROWS[8][0]), mean_of_row(BATCH[0][1][:2]),
                          type(mean_of_row([[1, 2], [3, 4]])[0]).__name__, mean_of_row(tuple(QUERY))],
                         [[[0.0, 1.6666666666666667], [3.0, 3.0], [-0.5, 3.0]], [4.0, 1.0], [4.0, 0.0], [[4.0, 1.0], [1.0, 1.5], [8.5, 5.833333333333333], [2.0, 3.0], [3.6666666666666665, 4.0]], [2.0, 2.0, 2.0], [4.0, 1.0], "float", [4.0, 1.0]],
                         "the first text has 5 and 3 and four times minus 2 in its first place, which is 0 over 6, and 1 and 1 and four times 2 in its second, 10 over 6; alone, without pads, it is 4 and 1")
        rng = random.Random(174)
        for _ in range(200):
            vectors = [[rng.uniform(-5, 5) for place in range(3)] for token in range(rng.randint(1, 9))]
            found = mean_of_row(vectors)
            self.assertTrue(all(math.isclose(found[place], statistics.fmean(vector[place] for vector in vectors), abs_tol=1e-12) for place in range(3)), vectors)
        with self.assertRaises(IndexError):
            mean_of_row([])

    def test_mean_of_real_takes_the_vectors_where_the_mask_is_one(self):
        self.assertEqual([[mean_of_real(vectors, mask) for name, vectors, mask in BATCH], [tried(mean_of_real, vectors, mask) for vectors, mask in (ROWS[0], ROWS[1], ROWS[2], ROWS[4], ROWS[8], ROWS[11])], mean_of_real(QUERY, [1, 1]), mean_of_real(QUERY, [0, 1]),
                          mean_of_real(QUERY, [True, False]), type(mean_of_real([[1, 2], [3, 4]], [1, 1])[0]).__name__, mean_of_real(tuple(QUERY), (1, 1))],
                         [[[4.0, 1.0], [3.0, 3.0], [1.0, 4.0]], [[4.0, 1.0], [4.0, 1.0], [7.5, -0.5], [1.5, 2.0], [2.0, 2.0, 2.0], [4.0, 0.0]], [4.0, 1.0], [5.0, 1.0], [3.0, 1.0], "float", [4.0, 1.0]],
                         "the first text has 5 and 3 where its mask is 1, which is 8 over 2, and 1 and 1, 2 over 2; a pad in the middle of a row is left out like one at its end; a row without pads has the mean of the whole row")
        rng = random.Random(1741)
        for _ in range(200):
            real = [[rng.uniform(-5, 5) for place in range(3)] for token in range(rng.randint(1, 6))]
            pads = [[rng.uniform(-9, 9) for place in range(3)] for token in range(rng.randint(0, 6))]
            found = mean_of_real(real + pads, [1] * len(real) + [0] * len(pads))
            self.assertEqual(found, mean_of_row(real), "the same vector alone and in a batch, whatever stands at the pads")

    def test_mean_of_real_refuses_a_row_without_a_real_token_and_a_mask_of_another_length(self):
        self.assertEqual([refusal(mean_of_real, ROWS[3][0], ROWS[3][1]), refusal(mean_of_real, [[1.0, 2.0]], [0]), refusal(mean_of_real, QUERY, [False, False]), refusal(mean_of_real, QUERY, [1]).startswith("zip() argument 2 is shorter"),
                          refusal(mean_of_real, QUERY, [1, 1, 1]).startswith("zip() argument 2 is longer"), refusal(mean_of_real, QUERY, [0, 0, 1]).startswith("zip() argument 2 is longer"), refusal(mean_of_real, QUERY, [1, 0])],
                         ["a row without a real token has no mean"] * 3 + [True, True, True, "not refused"],
                         "a row whose mask has no 1 stops with a ValueError and is not given a vector of zeros; a mask that is shorter or longer than its row stops too")
        with self.assertRaises(IndexError):
            mean_of_real([], [])

    def test_cosine_tells_how_nearly_two_vectors_point_the_same_way(self):
        self.assertEqual([tried(cosine, one, other) for one, other in PAIRS[:8]] + [tried(cosine, one, other) for one, other in PAIRS[11:]] + [tried(cosine, *PAIRS[8]), tried(cosine, *PAIRS[9]), refusal(cosine, *PAIRS[10]).startswith("zip() argument 2 is longer")],
                         [1.0, 1.0, -1.0, 0.0, 0.8574929257125442, 0.24253562503633297, 0.07974522228289, 0.47058823529411764, 0.9899494936611665, 0.8888888888888888, {"error": "ZeroDivisionError"}, {"error": "ZeroDivisionError"}, True],
                         "the same direction gives 1.0, also for a vector twice as long; the opposite direction minus 1.0 and a right angle 0.0; 4 and 1 against 3 and 3 is 15 over the root of 17 times 18, 0.857; a vector of zeros has no direction, and "
                         "dividing by its length stops with a ZeroDivisionError")
        rng = random.Random(1742)
        for _ in range(200):
            one, other = [rng.uniform(-5, 5) for place in range(4)], [rng.uniform(-5, 5) for place in range(4)]
            found = cosine(one, other)
            second = math.fsum(this * that for this, that in zip(one, other)) / (math.hypot(*one) * math.hypot(*other))
            self.assertTrue(math.isclose(found, second, abs_tol=1e-12) and math.isclose(found, cosine(other, one), abs_tol=1e-12) and math.isclose(found, cosine([3 * value for value in one], other), abs_tol=1e-12) and -1.0000001 <= found <= 1.0000001, (one, other))

    def test_closest_gives_the_first_text_with_the_largest_cosine(self):
        self.assertEqual([tried(closest, query, dict(kept)) for query, kept in INDEXES], [["first", 1.0], ["only", -1.0], [None, -2.0], ["up", 1.0], ["nearest", 1.0], {"error": "ZeroDivisionError"}],
                         "of two texts that are equally near the first one is given; one text is the closest however far it is; an index without a text gives no name; and a text whose vector is a vector of zeros stops the search")
        self.assertEqual([type(closest([4.0, 1.0], {"a": [1.0, 4.0]})).__name__, closest([4.0, 1.0], {"far": [1.0, 4.0], "near": [5.0, 1.0]})[0], round(closest([4.0, 1.0], {"far": [1.0, 4.0], "near": [5.0, 1.0]})[1], 4)], ["tuple", "near", 0.9989])

    def test_shown_writes_a_vector_with_two_places(self):
        self.assertEqual([shown([0.0, 5 / 3]), shown([4.0, 1.0]), shown([-0.5, 3.0]), shown([0.125, 0.625]), shown([0.375, 0.875]), shown([-0.125, -0.625]), shown([2.0, 2.0, 2.0]), shown([12.5, -12.5]), shown([]), shown([1])],
                         ["[ 0.00,  1.67]", "[ 4.00,  1.00]", "[-0.50,  3.00]", "[ 0.12,  0.62]", "[ 0.38,  0.88]", "[-0.12, -0.62]", "[ 2.00,  2.00,  2.00]", "[12.50, -12.50]", "[]", "[ 1.00]"],
                         "each number with two places at the right of a width of 5, with a comma and a space between the numbers")

    def test_as_shipped_a_short_text_in_a_batch_is_mostly_the_vector_of_a_pad(self):
        query = mean_of_row(QUERY)
        shipped = {name: mean_of_row(vectors) for name, vectors, mask in BATCH}
        first = BATCH[0]
        self.assertEqual([shipped["reset a password"], [(2 * 4.0 + 4 * PAD[0]) / 6, (2 * 1.0 + 4 * PAD[1]) / 6], closest(query, shipped)[0], round(closest(query, shipped)[1], 4), round(cosine(query, shipped["reset a password"]), 4),
                          round(cosine(PAD, shipped["reset a password"]), 4), mean_of_row(first[1][:2]), mean_of_row(first[1][:2] + [PAD]), mean_of_row(first[1][:4]), [round(cosine(query, shipped[name]), 2) for name in shipped]],
                         [[0.0, 1.6666666666666667], [0.0, 1.6666666666666667], "billing and plans", 0.8575, 0.2425, 0.7071, [4.0, 1.0], [2.0, 1.3333333333333333], [1.0, 1.5], [0.24, 0.86, 0.08]],
                         "as shipped the vector of the first text is two parts its own mean and four parts the vector of a pad; the query, which has the same two tokens, finds billing and plans with a cosine of 0.86, and the right page has 0.24; and the "
                         "vector of the text changes with the number of pads beside it: alone, with one pad, with two")

    def test_with_the_rule_a_text_has_the_same_vector_alone_and_in_any_batch(self):
        query = mean_of_row(QUERY)
        ruled = {name: mean_of_real(vectors, mask) for name, vectors, mask in BATCH}
        other = [[9.0, -9.0]] * 4
        self.assertEqual([ruled, closest(query, ruled), [round(cosine(query, ruled[name]), 2) for name in ruled], [mean_of_real(vectors[:sum(mask)], mask[:sum(mask)]) for name, vectors, mask in BATCH] == list(ruled.values()),
                          mean_of_real(BATCH[0][1][:2] + other, BATCH[0][2]), mean_of_real(BATCH[0][1] + [PAD] * 10, BATCH[0][2] + [0] * 10), ruled["reset a password"] == query],
                         [{"reset a password": [4.0, 1.0], "billing and plans": [3.0, 3.0], "export your data": [1.0, 4.0]}, ("reset a password", 1.0), [1.0, 0.86, 0.47], True, [4.0, 1.0], [4.0, 1.0], True],
                         "with the rule the first text is 4 and 1 in the batch, alone, with another vector at its pads, and in a batch ten places wider; that is the vector of the query, which finds it with a cosine of 1.00")

    def test_inputs_are_not_modified(self):
        before = [repr(BATCH), repr(QUERY), repr(PAD)]
        kept = {}
        for name, vectors, mask in BATCH:
            kept[name] = mean_of_real(vectors, mask)
            mean_of_row(vectors)
        query = mean_of_row(QUERY)
        closest(query, kept)
        shown(query)
        self.assertEqual([repr(BATCH), repr(QUERY), repr(PAD), BATCH[0][1][2] is PAD], before + [True], "the batch, the query and the vector of a pad are as they were, though every pad of the batch is the same list")


class PracticeVariation(unittest.TestCase):
    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), FIRST.format("[3.0, 4.0]"))

    def test_starter_as_shipped_gives_the_vector_back_and_a_long_vector_wins(self):
        given = [3.0, 4.0]
        found = starter.unit(given)
        dots = [starter.dot(starter.QUERY, vector) for vector in starter.VECTORS.values()]
        self.assertEqual([found, found is given, starter.VECTORS, starter.QUERY, practice_answer.VECTORS == starter.VECTORS, practice_answer.QUERY == starter.QUERY, dots, max(starter.VECTORS, key=lambda name: starter.dot(starter.QUERY, starter.VECTORS[name])),
                          [round(cosine(starter.QUERY, vector), 2) for vector in starter.VECTORS.values()], starter.dot([1.0, 2.0], [3.0, 4.0]), refusal(starter.dot, [1.0], [1.0, 2.0]).startswith("zip() argument 2 is longer"),
                          [starter.near([0.6, 0.8], [0.6, 0.8]), starter.near([0.6, 0.8000001], [0.6, 0.8]), starter.near((0.6, 0.8), [0.6, 0.8]), starter.near([0.6], [0.6, 0.8]), starter.near(None, [0.6, 0.8]), starter.near([0.6000000000001, 0.8], [0.6, 0.8]),
                           starter.near([0.6, 0.7999999], [0.6, 0.8]), starter.near([0.6, 0.8, 1.0], [0.6, 0.8]), starter.near([], [])], refusal(practice_answer.dot, [1.0], [1.0, 2.0]).startswith("zip() argument 2 is longer"), practice_answer.dot([1.0, 2.0], [3.0, 4.0])],
                         [[3.0, 4.0], False, {"reset a password": [4.0, 1.0], "billing and plans": [6.0, 6.0], "export your data": [1.0, 4.0]}, [4.0, 1.0], True, True, [17.0, 30.0, 8.0], "billing and plans", [1.0, 0.86, 0.47], 11.0, True,
                          [True, False, False, False, False, True, False, False, True], True, 11.0],
                         "as shipped unit gives a copy of the vector; the vector of billing and plans is twice as long as it is in the worked example, so its dot product with the query is 30 where that of the right page is 17, though its cosine is 0.86")

    def test_starter_check_catches_a_version_that_divides_by_the_wrong_length(self):
        for body, told in (("    total = 0.0\n    for value in vector:\n        total += value\n    return [value / total for value in vector]", "[0.42857142857142855, 0.5714285714285714]"),
                           (SQUARES.format("    return [value / squares for value in vector]"), "[0.12, 0.16]"), ("    return [value / max(vector) for value in vector]", "[0.75, 1.0]"),
                           (SQUARES.format("    return [round(value / math.sqrt(squares), 1) for value in vector][:1]"), "[0.6]"), (SQUARES.format("    return tuple(value / math.sqrt(squares) for value in vector)"), "(0.6, 0.8)"),
                           (SQUARES.format("    scaled = [value / math.sqrt(squares) for value in vector]"), "None")):
            result = run_source_alone(edited(body))
            self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", FIRST.format(told)], body)

    def test_starter_check_catches_a_version_that_changes_the_vector_it_was_given(self):
        body = SQUARES.format(REFUSED + "    for place in range(len(vector)):\n        vector[place] /= math.sqrt(squares)\n    return vector")
        result = run_source_alone(edited(body))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", SECOND.format("[0.6, 0.8]")], "the first check passes, since the numbers are right, and the second finds that they stand in the list that was handed in")
        body = SQUARES.format(REFUSED + "    scaled = [value / math.sqrt(squares) for value in vector]\n    vector.clear()\n    return scaled")
        result = run_source_alone(edited(body))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", SECOND.format("[]")])

    def test_starter_check_catches_a_version_that_does_not_refuse_a_vector_of_zeros(self):
        result = run_source_alone(edited(SQUARES.format("    return [value / math.sqrt(squares) for value in vector]")))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", THIRD.format("a ZeroDivisionError")])
        result = run_source_alone(edited(SQUARES.format("    if squares == 0:\n        return list(vector)\n    return [value / math.sqrt(squares) for value in vector]")))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", THIRD.format("[0.0, 0.0]")])
        result = run_source_alone(edited(SQUARES.format("    if squares == 0:\n        return None\n    return [value / math.sqrt(squares) for value in vector]")))
        self.assertEqual([result.returncode, result.stderr, result.stdout], [1, "", THIRD.format("None")])

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        for body in (SQUARES.format(REFUSED + "    return [value / math.sqrt(squares) for value in vector]"), SQUARES.format(REFUSED + "    length = squares ** 0.5\n    scaled = list(vector)\n    for place in range(len(scaled)):\n        scaled[place] /= length\n    return scaled"),
                     '    length = math.hypot(*vector)\n    if not length:\n        raise ValueError("no direction")\n    return [value / length for value in vector]',
                     '    if not any(vector):\n        raise ValueError("a vector of zeros")\n    length = math.sqrt(dot(vector, vector))\n    scaled = []\n    for value in vector:\n        scaled.append(value / length)\n    return scaled'):
            result = run_source_alone(edited(body))
            self.assertEqual([result.returncode, result.stderr], [0, ""], result.stdout)
            self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))
        self.assertEqual(expected("expected-practice-output.txt").splitlines(), ["reset a password    17.00 as kept, 1.00 with a length of one", "billing and plans   30.00 as kept, 0.86 with a length of one", "export your data     8.00 as kept, 0.47 with a length of one",
                                                                                 "the closest text by dot product: reset a password", "OK"])
        self.assertIn("Expected:   the closest text by dot product: reset a password\n", STUB)

    def test_answer_gives_a_vector_of_length_one_with_the_same_direction(self):
        unit = practice_answer.unit
        self.assertEqual([[tried(unit, vector) for vector in UNITS], refusal(unit, [0.0, 0.0]), refusal(unit, []), type(unit([3, 4])[0]).__name__, unit((3.0, 4.0))],
                         [[[0.6, 0.8], [0.9701425001453319, 0.24253562503633297], [0.7071067811865476, 0.7071067811865476], [0.24253562503633297, 0.9701425001453319], {"error": "ValueError", "says": "a vector of zeros has no direction"}, [-0.6, 0.8], [0.0, 1.0],
                           [0.3333333333333333, 0.6666666666666666, 0.6666666666666666], [1.0], {"error": "ValueError", "says": "a vector of zeros has no direction"}], "a vector of zeros has no direction", "a vector of zeros has no direction", "float", [0.6, 0.8]],
                         "3 and 4 have a length of 5 and become 0.6 and 0.8; a vector keeps its direction, also below zero; and a vector of zeros, or one without a number, is refused")
        rng = random.Random(1743)
        for _ in range(200):
            one, other = [rng.uniform(-5, 5) for place in range(4)], [rng.uniform(-5, 5) for place in range(4)]
            found = unit(one)
            self.assertTrue(math.isclose(math.hypot(*found), 1.0, abs_tol=1e-12) and math.isclose(cosine(found, one), 1.0, abs_tol=1e-12) and math.isclose(practice_answer.dot(found, unit(other)), cosine(one, other), abs_tol=1e-12)
                            and all(math.isclose(this, that / math.hypot(*one), abs_tol=1e-12) for this, that in zip(found, one)), one)
        given = [3.0, 4.0]
        self.assertEqual([unit(given) is given, given], [False, [3.0, 4.0]], "a new list, and the old one as it was")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        head, rest = answer.split("# --- answer begins ---\n")
        region, tail = rest.split("# --- answer ends ---\n")
        stub_head, stub_rest = STUB.split("def unit(vector):")
        stub_tail = stub_rest[stub_rest.index('if __name__ == "__main__":'):]
        self.assertEqual(head.split('"""', 2)[2], stub_head.split('"""', 2)[2])
        self.assertEqual(tail.lstrip("\n"), stub_tail)
        self.assertIn("def unit(vector):", region)
        self.assertIn("math.sqrt", region)
        self.assertNotIn("math.sqrt", SHIPPED)


if __name__ == "__main__":
    unittest.main()
