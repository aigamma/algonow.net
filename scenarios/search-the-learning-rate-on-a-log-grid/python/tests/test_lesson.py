"""Checks of the worked example and the practice variation.

The lesson files are run alone, the way a learner would run them, and what
they print is compared with the fixtures byte for byte. The functions are
checked on the six trials of the lesson and on small inputs made for one
purpose each. The same grids on two hundred seeded problems with a small
real model are measured in test_measurements.py."""
import contextlib
import io
import json
import math
import random
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, run_alone, run_source_alone
from trace_support import CURVE, derive_trace
from log_grid import practice_answer, starter
from log_grid.solution import HIGH, LOW, SHALLOW, STEEP, STEPS, TRIALS, equal_factors, equal_steps, loss_after, report, row, shown, tried

STUB = (PACKAGE / "starter.py").read_text(encoding="utf-8")
SHIPPED_DRAW = "        rates.append(rng.uniform(low, high))\n"


def edited(line, before=""):
    """The starter with another line in the loop of drawn, and lines before the loop if any."""
    assert STUB.count(SHIPPED_DRAW) == 1 and STUB.count("    rates = []\n    for trial in range(count):\n") == 1
    return STUB.replace("    rates = []\n    for trial in range(count):\n", before + "    rates = []\n    for trial in range(count):\n").replace(SHIPPED_DRAW, line)


def powers_of(rates):
    """How many rates lie in each power of ten, as a dictionary."""
    counts = {}
    for rate in rates:
        power = math.floor(math.log10(rate))
        counts[power] = counts.get(power, 0) + 1
    return counts


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_six_trials_of_twenty_steps_between_a_hundred_thousandth_and_one(self):
        self.assertEqual([LOW, HIGH, TRIALS, STEPS, STEEP, SHALLOW, loss_after(0.0, STEPS), HIGH / LOW > 99999, 2 / STEEP, 1 / STEEP],
                         [0.00001, 1.0, 6, 20, 100.0, 1.0, 50.5, True, 0.02, 0.01],
                         "the range is five powers of ten; the loss starts at 50.50; in the steep direction a rate above 0.02 makes every step overshoot by more than it corrects, and 0.01 solves it in one step")

    def test_the_python_constructs_do_what_the_page_says(self):
        values = [3.5, 1.25, 2.0, 1.25]
        self.assertEqual([f"{0.00027:.0e}", f"{1.0:.0e}", f"{0.00001:.0e}", f"{7.39e39:.0e}", f"{48.538:.2f}", f"{'ab':>5}", f"{'1e-05':>8}", f"{'abcdefghij':>8}", min(values), values.index(min(values)), 10 ** 2.0, 10 ** 0.0, 2 ** 0.5 == math.sqrt(2),
                          list(range(3)), math.isclose(math.log10(0.001), -3), math.isclose(10 ** -3.0, 0.001), math.isclose(10 ** math.log10(0.0002), 0.0002), math.isclose(0.1 + 0.2, 0.3), 0.1 + 0.2 == 0.3],
                         ["3e-04", "1e+00", "1e-05", "7e+39", "48.54", "   ab", "   1e-05", "abcdefghij", 1.25, 1, 100.0, 1.0, True, [0, 1, 2], True, True, True, True, False],
                         ".0e writes a number as one digit and a power of ten; >8 puts a text at the right end of eight places and does not cut a longer one; index gives the first place of the least; log10 and ten to a power undo each other")
        with self.assertRaises(ValueError):
            math.log10(0)

    def test_loss_after_takes_steps_of_gradient_descent_in_a_steep_and_a_shallow_direction(self):
        self.assertEqual([loss_after(0.0, 20), loss_after(0.01, 0), loss_after(0.01, 1), loss_after(0.5, 1), loss_after(1.0, 2), round(loss_after(0.0001, 20), 6), round(loss_after(0.001, 20), 6), round(loss_after(0.01, 20), 6),
                          round(loss_after(0.019, 20), 6), round(loss_after(0.02, 20), 6), round(loss_after(0.021, 20), 4), loss_after(0.02, 20) < 50.5 < loss_after(0.0201, 20), loss_after(0.03, 20) > 1e7],
                         [50.5, 50.5, 0.49005, 120050.125, 4802980050.0, 33.946592, 1.219429, 0.334486, 0.971174, 50.22285, 2263.1767, True, True],
                         "no step leaves the loss at its start; one step at 0.01 solves the steep direction; at 0.02 the steep direction jumps from side to side and stays where it is, and above it every step makes things worse")
        rng = random.Random(1532)
        for round_ in range(300):
            rate, steps = 10 ** rng.uniform(-6, -1.5), rng.randrange(0, 40)
            direct = (STEEP * (1 - rate * STEEP) ** (2 * steps) + SHALLOW * (1 - rate * SHALLOW) ** (2 * steps)) / 2
            self.assertTrue(math.isclose(loss_after(rate, steps), direct, rel_tol=1e-9), round_)

    def test_equal_steps_puts_the_rates_the_same_distance_apart(self):
        rates = equal_steps(LOW, HIGH, TRIALS)
        gaps = [rates[place + 1] - rates[place] for place in range(len(rates) - 1)]
        self.assertEqual([[round(rate, 6) for rate in rates], rates[0], rates[-1], all(math.isclose(gap, 0.199998) for gap in gaps), equal_steps(2, 8, 4), equal_steps(0, 1, 3), equal_steps(5, 1, 3), equal_steps(1, 2, 2), equal_steps(1, 2, 0),
                          powers_of(rates), sum(1 for rate in rates if rate > 0.1)],
                         [[0.00001, 0.200008, 0.400006, 0.600004, 0.800002, 1.0], LOW, HIGH, True, [2, 4, 6, 8], [0, 0.5, 1], [5, 3, 1], [1, 2], [], {-5: 1, -1: 4, 0: 1}, 5],
                         "the first rate is the low end and the last the high end; five of the six rates are above 0.1, and three of the six powers of ten from the low end to the high get a trial")
        with self.assertRaises(ZeroDivisionError):
            equal_steps(1, 2, 1)

    def test_equal_factors_puts_the_rates_the_same_factor_apart(self):
        rates = equal_factors(LOW, HIGH, TRIALS)
        self.assertEqual([[f"{rate:.0e}" for rate in rates], all(math.isclose(rate, 10 ** (place - 5)) for place, rate in enumerate(rates)), rates[-1], all(math.isclose(rates[place + 1] / rates[place], 10) for place in range(5)),
                          equal_factors(1, 1000, 4), equal_factors(1, 100, 2), equal_factors(2, 8, 0), powers_of(rates), [f"{rate:.1e}" for rate in equal_factors(LOW, HIGH, 11)], [round(rate, 6) for rate in equal_factors(2, 32, 5)],
                          [round(rate, 6) for rate in equal_factors(100, 1, 3)]],
                         [["1e-05", "1e-04", "1e-03", "1e-02", "1e-01", "1e+00"], True, 1.0, True, [1, 10, 100, 1000], [1, 100], [], {-5: 1, -4: 1, -3: 1, -2: 1, -1: 1, 0: 1},
                          ["1.0e-05", "3.2e-05", "1.0e-04", "3.2e-04", "1.0e-03", "3.2e-03", "1.0e-02", "3.2e-02", "1.0e-01", "3.2e-01", "1.0e+00"], [2, 4, 8, 16, 32], [100, 10, 1]],
                         "each rate is ten times the one before it, and every power of ten from the low end to the high gets one trial; with eleven trials there are two for each power")
        rng = random.Random(1533)
        for round_ in range(200):
            low, count = 10 ** rng.uniform(-7, 0), rng.randrange(2, 12)
            high = low * 10 ** rng.uniform(0.1, 6)
            rates = equal_factors(low, high, count)
            factor = (high / low) ** (1 / (count - 1))
            self.assertTrue(len(rates) == count and math.isclose(rates[0], low) and math.isclose(rates[-1], high) and all(math.isclose(rates[place + 1], rates[place] * factor) for place in range(count - 1)), round_)
        for bad in (0, -1):
            with self.assertRaises(ValueError):
                equal_factors(bad, 1, 3)
        with self.assertRaises(ZeroDivisionError):
            equal_factors(1, 2, 1)

    def test_as_shipped_five_of_six_trials_blow_up_and_the_best_rate_is_the_lowest(self):
        losses, lowest, where, above = tried(equal_steps(LOW, HIGH, TRIALS), STEPS)
        self.assertEqual([[shown(loss) for loss in losses], round(lowest, 4), where, above, losses.index(lowest), all(loss > 1e50 for loss in losses[1:])], [["48.54", "7e+52", "2e+65", "3e+72", "4e+77", "3e+81"], 48.5383, LOW, 5, 0, True],
                         "the one trial that does not blow up is at the lowest rate, which takes the loss from 50.50 to 48.54 in twenty steps")

    def test_with_the_rule_one_trial_lands_where_the_loss_falls_to_a_third_of_one(self):
        losses, lowest, where, above = tried(equal_factors(LOW, HIGH, TRIALS), STEPS)
        self.assertEqual([[shown(loss) for loss in losses], round(lowest, 4), math.isclose(where, 0.01), above, losses.index(lowest), lowest < 48.5383 / 100], [["48.54", "33.95", "1.22", "0.33", "7e+39", "3e+81"], 0.3345, True, 2, 3, True],
                         "four trials learn and two blow up; the best is at 0.01, and its loss is less than a hundredth of the best loss of what shipped")

    def test_tried_gives_every_loss_the_lowest_with_its_rate_and_the_count_of_trials_above_the_start(self):
        self.assertEqual([tried([0.0], 5), tried([0.5, 0.0], 3)[1:], tried([0.01, 0.01], 1), tried([0.0, 0.0001], 1)[3], tried([0.02], 20)[3], tried([0.0201], 20)[3], tried([0.001, 0.01, 0.1], 0)],
                         [([50.5], 50.5, 0.0, 0), (50.5, 0.0, 1), ([0.49005, 0.49005], 0.49005, 0.01, 0), 0, 0, 1, ([50.5, 50.5, 50.5], 50.5, 0.001, 0)],
                         "a trial that ends at the loss of the start is not above it; of equal losses the first rate is named")
        with self.assertRaises(ValueError):
            tried([], 5)

    def test_shown_and_row_write_the_table(self):
        self.assertEqual([shown(48.538), shown(0.334), shown(999.99), shown(1000), shown(7.39e39), shown(0), shown(33.9466), row("rate", ["1e-05", "x"]), row("loss", []), row("loss", ["abcdefghij", "7e+39"]), len(row("rate", ["1e-05"] * 6))],
                         ["48.54", "0.33", "999.99", "1e+03", "7e+39", "0.00", "33.95", "  rate   1e-05       x", "  loss", "  lossabcdefghij   7e+39", 54])

    def test_report_prints_two_lines_and_a_sentence_and_gives_the_best_back(self):
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            result = report([0.001, 0.01, 0.5], 20)
        self.assertEqual([out.getvalue(), round(result[0], 4), result[1:]],
                         ["  rate   1e-03   1e-02   5e-01\n  loss    1.22    0.33   2e+69\n  1 of 3 trials end above the loss at the start, and the best is 0.33, at 1e-02\n", 0.3345, (0.01, 1)])

    def test_inputs_are_not_modified(self):
        rates = [0.001, 0.01, 0.5]
        kept = list(rates)
        tried(rates, 20)
        with contextlib.redirect_stdout(io.StringIO()):
            report(rates, 20)
        self.assertEqual([rates, equal_steps(LOW, HIGH, TRIALS) == equal_steps(LOW, HIGH, TRIALS), equal_factors(LOW, HIGH, TRIALS) is not equal_factors(LOW, HIGH, TRIALS)], [kept, True, True])


class PracticeStarter(unittest.TestCase):
    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: of 20 rates, 20 are in one power of ten and 4 powers of ten have none; every power between the two ends has the same chance\n")

    def test_starter_check_catches_a_version_that_draws_the_power_and_does_not_raise_ten_to_it(self):
        result = run_source_alone(edited("        rates.append(rng.uniform(math.log10(low), math.log10(high)))\n"))
        self.assertEqual([result.returncode, result.stdout.replace("\r\n", "\n")], [1, "NOT OK: a rate of -2.07 was drawn, and the rates lie between 1e-05 and 1e+00; the power is drawn, and the rate is ten to it\n"])

    def test_starter_check_catches_a_version_that_takes_the_rates_themselves_for_powers(self):
        result = run_source_alone(edited("        rates.append(10 ** rng.uniform(low, high))\n"))
        self.assertEqual([result.returncode, result.stdout.replace("\r\n", "\n")], [1, "NOT OK: a rate of 3.86 was drawn, and the rates lie between 1e-05 and 1e+00; the power is drawn, and the rate is ten to it\n"])
        natural = run_source_alone(edited("        rates.append(10 ** rng.uniform(math.log(low), math.log(high)))\n"))
        self.assertEqual([natural.returncode, natural.stdout.replace("\r\n", "\n")[:36]], [1, "NOT OK: a rate of 8.77e-09 was drawn"], "a natural logarithm where the power of ten is meant draws rates far under the low end")

    def test_starter_check_catches_a_version_that_draws_a_rate_too_few(self):
        source = STUB.replace("    rates = []\n    for trial in range(count):\n" + SHIPPED_DRAW, "    rates = []\n    for trial in range(1, count):\n        rates.append(10 ** rng.uniform(math.log10(low), math.log10(high)))\n")
        self.assertNotEqual(source, STUB)
        result = run_source_alone(source)
        self.assertEqual([result.returncode, result.stdout.replace("\r\n", "\n")], [1, "NOT OK: 19 rates were drawn, and the sweep has 20 trials\n"])

    def test_starter_check_catches_a_version_that_mixes_two_kinds_of_logarithm(self):
        result = run_source_alone(edited("        rates.append(math.exp(rng.uniform(math.log10(low), math.log10(high))))\n"))
        self.assertEqual([result.returncode, result.stdout.replace("\r\n", "\n")],
                         [1, "NOT OK: of 20 rates, 11 are in one power of ten and 3 powers of ten have none; every power between the two ends has the same chance\n"],
                         "e to a power of ten: every rate is between 0.0067 and 1, so the two lowest powers of ten can get no trial, and here the third gets none")
        part = run_source_alone(edited("        rates.append(10 ** rng.uniform(-5, -3))\n"))
        self.assertEqual([part.returncode, part.stdout.replace("\r\n", "\n")],
                         [1, "NOT OK: of 20 rates, 11 are in one power of ten and 3 powers of ten have none; every power between the two ends has the same chance\n"])

    def test_starter_check_catches_a_version_that_draws_from_a_part_of_the_range_or_mostly_from_one_end(self):
        middle = run_source_alone(edited("        rates.append(10 ** rng.uniform(-4, -1))\n"))
        self.assertEqual([middle.returncode, middle.stdout.replace("\r\n", "\n")],
                         [1, "NOT OK: of 20 rates, 8 are in one power of ten and 2 powers of ten have none; every power between the two ends has the same chance\n"],
                         "three powers of ten of five: no power has more than half of the rates, and two have none")
        skewed = run_source_alone(edited("        rates.append(10 ** (math.log10(low) + (math.log10(high) - math.log10(low)) * rng.random() ** 3))\n"))
        self.assertEqual([skewed.returncode, skewed.stdout.replace("\r\n", "\n")],
                         [1, "NOT OK: of 20 rates, 11 are in one power of ten and 0 powers of ten have none; every power between the two ends has the same chance\n"],
                         "a draw that leans to the low end: every power has a rate, and the lowest has more than half of them")

    def test_a_rate_at_the_high_end_is_counted_in_the_highest_power_of_ten(self):
        result = run_source_alone(edited("        rates.append(high if trial == 0 else 10 ** rng.uniform(math.log10(low), math.log10(high)))\n"))
        self.assertEqual([result.returncode, result.stderr, result.stdout.replace("\r\n", "\n")],
                         [0, "", "20 rates drawn at random between 1e-05 and 1e+00\nin the five powers of ten, from 1e-05 up: 2 3 6 3 6\nthe best loss is 0.35, at 8.6e-03\nOK\n"])

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        for line, before in (("        rates.append(math.exp(rng.uniform(math.log(low), math.log(high))))\n", ""),
                             ("        rates.append(low * (high / low) ** rng.random())\n", ""),
                             ("        rates.append(math.pow(10, first + span * rng.random()))\n", "    first = math.log10(low)\n    span = math.log10(high) - first\n")):
            result = run_source_alone(edited(line, before))
            self.assertEqual([result.returncode, result.stderr, result.stdout.replace("\r\n", "\n")], [0, "", expected("expected-practice-output.txt")], line)


class PracticeAnswer(unittest.TestCase):
    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_gives_every_power_of_ten_the_same_chance(self):
        rng = random.Random(1534)
        many = practice_answer.drawn(practice_answer.LOW, practice_answer.HIGH, 10000, rng)
        flat = starter.drawn(starter.LOW, starter.HIGH, 10000, random.Random(1534))
        self.assertEqual([len(many), all(practice_answer.LOW <= rate <= practice_answer.HIGH for rate in many), [powers_of(many)[power] for power in range(-5, 0)], powers_of(flat),
                          all(1850 < count < 2150 for count in powers_of(many).values()), [f"{rate:.1e}" for rate in practice_answer.drawn(0.001, 0.1, 3, random.Random(7))], practice_answer.drawn(1e-5, 1, 0, rng),
                          all(math.isclose(a, 10 ** (-5 + 5 * (b - 1e-5) / (1 - 1e-5))) for a, b in zip(many[:50], flat[:50]))],
                         [10000, True, [2018, 1941, 2041, 2047, 1953], {-1: 8981, -2: 933, -3: 78, -4: 8}, True, ["4.4e-03", "2.0e-03", "2.0e-02"], [], True],
                         "of ten thousand rates about two thousand lie in each power of ten, where the draw that shipped puts nine thousand in the top one; both draws use the same random numbers")
        rates = practice_answer.drawn(practice_answer.LOW, practice_answer.HIGH, practice_answer.DRAWS, random.Random(practice_answer.SEED))
        best = min(rates, key=lambda rate: practice_answer.loss_after(rate, practice_answer.STEPS))
        self.assertEqual([[powers_of(rates).get(power, 0) for power in range(-5, 0)], f"{best:.1e}", round(practice_answer.loss_after(best, practice_answer.STEPS), 4), practice_answer.loss_after(0.01, 20) == loss_after(0.01, 20)], [[3, 3, 6, 3, 5], "8.6e-03", 0.3543, True])
        shipped = starter.drawn(starter.LOW, starter.HIGH, starter.DRAWS, random.Random(starter.SEED))
        self.assertEqual([powers_of(shipped), f"{min(shipped):.2f}", all(starter.loss_after(rate, starter.STEPS) > 1e40 for rate in shipped)], [{-1: 20}, "0.12", True], "as the starter ships, every one of its twenty rates is above 0.1 and every trial blows up")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer_text = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        begin, end = answer_text.index("# --- answer begins ---\n"), answer_text.index("# --- answer ends ---\n") + len("# --- answer ends ---\n")
        stub_begin, stub_end = STUB.index("def drawn("), STUB.index('if __name__ == "__main__":')
        self.assertEqual(answer_text[answer_text.index("import math"):begin], STUB[STUB.index("import math"):stub_begin])
        self.assertEqual(answer_text[end:].lstrip("\n"), STUB[stub_end:])
        self.assertIn("Your change goes here", STUB[stub_begin:stub_end])
        shared = STUB[STUB.index("def loss_after("):STUB.index("\n\n\n", STUB.index("def loss_after("))]
        self.assertIn(shared, (PACKAGE / "solution.py").read_text(encoding="utf-8"), "loss_after is the function of the worked example, unchanged")


class Fixtures(unittest.TestCase):
    def test_sweep_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "sweep.json").read_text(encoding="utf-8"))
        rng = random.Random(starter.SEED)
        self.assertEqual([data["low"], data["high"], data["trials"], data["steps"], data["steep"], data["shallow"], data["curve"], data["numbers"], len(data["numbers"]), [starter.LOW, starter.HIGH, starter.STEPS, starter.STEEP, starter.SHALLOW],
                          [practice_answer.LOW, practice_answer.HIGH, practice_answer.STEPS, practice_answer.SEED, practice_answer.DRAWS]],
                         [LOW, HIGH, TRIALS, STEPS, STEEP, SHALLOW, CURVE, [rng.random() for _ in range(starter.DRAWS)], 20, [LOW, HIGH, STEPS, STEEP, SHALLOW], [LOW, HIGH, STEPS, starter.SEED, starter.DRAWS]])

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), trace)
        low_point = min(trace["curve"], key=lambda point: point[1])
        self.assertEqual([trace["start"], trace["shipped"]["rates"], trace["shipped"]["best"], trace["shipped"]["above"], trace["rule"]["rates"], trace["rule"]["best"], trace["rule"]["above"], len(trace["curve"]), trace["curve"][0], trace["curve"][-1],
                          low_point, trace["practice"]["shipped"]["counts"], trace["practice"]["answer"]["counts"], trace["practice"]["answer"]["best"], len(trace["practice"]["numbers"])],
                         [50.5, [1e-05, 0.200008, 0.400006, 0.600004, 0.800002, 1.0], {"rate": 1e-05, "loss": 48.5383106}, 5, [1e-05, 0.0001, 0.001, 0.01, 0.1, 1.0], {"rate": 0.01, "loss": 0.334485879}, 2, 41, [1e-05, 48.5383106],
                          [1.0, 3.34485879e+81], [0.0177827941, 0.246143531], [0, 0, 0, 0, 20], [3, 3, 6, 3, 5], {"rate": 0.00857598612, "loss": 0.354280594}, 20])


if __name__ == "__main__":
    unittest.main()
