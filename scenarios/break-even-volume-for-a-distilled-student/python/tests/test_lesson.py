"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every break-even is compared
with one found another way, by adding up the bills of each way month after
month, in exact fractions, until they cross (lesson_support.py). The property
checks and the measurement of what shipped live beside this file in
test_measurements.py."""
import copy
import json
import math
import unittest
from fractions import Fraction

from lesson_support import FIXTURES, PACKAGE, bills, exact, expected, first_month_repaid, run_alone, run_source_alone
from break_even import practice_answer, solution, starter
from break_even.solution import EXAMPLES, FEATURES, PROJECT, STUDENT, TEACHER, TOKENS_IN, TOKENS_OUT, blended_cost, break_even, dollars, months, one_time_cost, pays_shipped, request_cost


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_two_prices_one_request_a_project_and_three_features(self):
        self.assertEqual([TEACHER, STUDENT, TOKENS_IN, TOKENS_OUT, EXAMPLES], [{"in": 3.0, "out": 15.0}, {"in": 0.1, "out": 0.4}, 700, 12, 60_000])
        self.assertEqual([PROJECT, FEATURES], [{"training": 250.0, "evaluation set, labeled by people": 900.0, "engineering, 40 hours": 3600.0},
                                               [("ticket routing", 40_000, 0.15), ("spam filter", 2_000_000, 0.05), ("legal review", 40_000, 0.97)]])

    def test_prices_are_read_from_a_dictionary_and_money_is_written_with_a_format(self):
        price = {"in": 3.00, "out": 15.00}
        self.assertEqual([price["in"], (700 * price["in"] + 12 * price["out"]) / 1000000, 2280 / 1000000 * 1000], [3.0, 0.00228, 2.28])
        self.assertEqual([f"${4886.8:,.2f}", f"{2000000:,}", f"{0.15:.0%}", f"-${0.256:,.2f}", f"{'never':<7}|", math.ceil(2622799.4), math.ceil(3.0)],
                         ["$4,886.80", "2,000,000", "15%", "-$0.26", "never  |", 2622800, 3], "a comma in a format puts commas between the thousands")
        total = 0.0
        for item in {"a": 1.5, "b": 2.0}:
            total += {"a": 1.5, "b": 2.0}[item]
        nothing = None
        self.assertEqual([total, nothing is None, nothing is not None, 0.0 <= 0, -0.1 <= 0], [3.5, True, False, True, True], "a loop over a dictionary gives its keys")

    def test_request_cost_turns_a_price_for_a_million_tokens_into_dollars_for_one_request(self):
        self.assertEqual([round(request_cost(TEACHER), 8), round(request_cost(STUDENT), 10)], [0.00228, 0.0000748])
        self.assertEqual(Fraction(str(round(request_cost(TEACHER), 8))), (700 * exact(3.0) + 12 * exact(15.0)) / 1_000_000)
        self.assertEqual([round(request_cost({"in": 1.0, "out": 0.0}) * 1_000_000), round(request_cost({"in": 0.0, "out": 1.0}) * 1_000_000), round(request_cost(TEACHER) / request_cost(STUDENT), 2)], [700, 12, 30.48],
                         "tokens in and tokens out each have their price, and the student costs a thirtieth")

    def test_blended_cost_adds_the_teacher_for_the_share_that_is_escalated(self):
        self.assertAlmostEqual(blended_cost(0.0), request_cost(STUDENT), places=15)
        self.assertAlmostEqual(blended_cost(1.0), request_cost(STUDENT) + request_cost(TEACHER), places=15)
        self.assertEqual([round(1_000_000 * blended_cost(share), 2) for share in (0.05, 0.15, 0.5, 0.97)], [188.8, 416.8, 1214.8, 2286.4])
        self.assertTrue(blended_cost(1.0) > request_cost(TEACHER), "a student that escalates everything costs more than the teacher alone")

    def test_the_project_costs_what_its_parts_cost(self):
        self.assertEqual([round(one_time_cost(), 2), round(EXAMPLES * request_cost(TEACHER), 2), round(sum(PROJECT.values()), 2)], [4886.8, 136.8, 4750.0])

    def test_what_shipped_compares_two_prices(self):
        self.assertIs(pays_shipped(), True)
        self.assertEqual([months(volume, share) is None for name, volume, share in FEATURES], [False, False, True], "it says yes for a feature that is never repaid as well")

    def test_break_even_is_the_cost_of_the_project_over_the_saving_of_a_request(self):
        self.assertEqual([round(break_even(share)) for share in (0.0, 0.15, 0.5, 0.9)], [2_216_035, 2_622_799, 4_587_683, 31_898_172])
        self.assertAlmostEqual(break_even(0.15) * (request_cost(TEACHER) - blended_cost(0.15)), one_time_cost(), places=6)
        self.assertEqual([break_even(0.97), break_even(1.0), break_even(0.968), break_even(0.967) is None], [None, None, None, False], "from a share of 96.8 in a hundred a request saves nothing")
        shares = [step / 20 for step in range(20)]
        self.assertEqual([break_even(share) for share in shares], sorted(break_even(share) for share in shares), "the more is escalated, the later the project is repaid")

    def test_months_divide_the_break_even_by_the_volume_of_a_month(self):
        self.assertEqual([round(months(40_000, 0.15), 1), round(months(2_000_000, 0.05), 1), months(40_000, 0.97)], [65.6, 1.2, None])
        self.assertAlmostEqual(months(80_000, 0.15), months(40_000, 0.15) / 2, places=9)
        for name, volume, share in FEATURES:
            got = months(volume, share)
            self.assertEqual(None if got is None else math.ceil(got), first_month_repaid(solution, volume, share), name)
        self.assertEqual([first_month_repaid(solution, 40_000, 0.15), first_month_repaid(solution, 2_000_000, 0.05)], [66, 2], "the first whole month at the end of which the bills with the student are the lower ones")

    def test_dollars_writes_an_amount_for_the_table(self):
        self.assertEqual([dollars(4886.8), dollars(74.528), dollars(-0.256), dollars(0), dollars(2280), dollars(-1234.5)], ["$4,886.80", "$74.53", "-$0.26", "$0.00", "$2,280.00", "-$1,234.50"])

    def test_the_break_even_has_its_limits(self):
        lower = {"in": TEACHER["in"] / 2, "out": TEACHER["out"] / 2}
        teacher, student, once = bills(solution, 40_000, 0.15)
        half_teacher = Fraction(40_000) * (700 * exact(lower["in"]) + 12 * exact(lower["out"])) / 1_000_000
        half_student = Fraction(40_000) * ((700 * exact(0.1) + 12 * exact(0.4)) / 1_000_000) + exact(0.15) * half_teacher
        self.assertEqual([round(float(once / (teacher - student)), 1), round(float(once / (half_teacher - half_student)), 1)], [65.6, 136.6],
                         "when the teacher gets half as expensive after the project, the months more than double: the price of next year is not in the sum")
        self.assertEqual(round(months(40_000, 0.15) / 12, 1), 5.5, "the sum takes the volume to be the same for five and a half years")
        self.assertEqual(months(40_000, 0.0) < months(40_000, 0.15), True, "and the quality of the student is in it only as the share that it hands on")

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy([TEACHER, STUDENT, PROJECT, FEATURES])
        for name, volume, share in FEATURES:
            months(volume, share)
        one_time_cost()
        self.assertEqual([TEACHER, STUDENT, PROJECT, FEATURES], before)


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its months replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def months(volume, escalated, hosting):")
        end = source.index("def dollars(amount):")
        return source[:start] + body + "\n\n\n" + source[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: sixty dollars come off the saving of every month, which leaves 336.4 months; got 65.6\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual(starter.months(40_000, 0.15, 60.0), months(40_000, 0.15), "as shipped the hosting is not looked at")

    def test_starter_check_catches_a_version_that_takes_the_constant_and_not_what_it_is_handed(self):
        body = '''def months(volume, escalated, hosting):
    saved = volume * (request_cost(TEACHER) - blended_cost(escalated)) - HOSTING
    if saved <= 0:
        return None
    return one_time_cost() / saved'''
        self.assertEqual(self.first_line_of(body), "NOT OK: without hosting the months are those of the worked example, 65.6; got 336.4")

    def test_starter_check_catches_a_version_that_gives_months_below_zero(self):
        body = '''def months(volume, escalated, hosting):
    requests = break_even(escalated)
    if requests is None:
        return None
    return one_time_cost() / (volume * (request_cost(TEACHER) - blended_cost(escalated)) - hosting)'''
        self.assertEqual(self.first_line_of(body), "NOT OK: a server that costs more than a month saves is never repaid, which is None; got -893.1")

    def test_starter_check_catches_a_version_that_asks_about_nothing_left_only_when_there_is_a_server(self):
        body = '''def months(volume, escalated, hosting):
    saved = volume * (request_cost(TEACHER) - blended_cost(escalated)) - hosting
    if saved <= 0 and hosting > 0:
        return None
    return one_time_cost() / saved'''
        self.assertEqual(self.first_line_of(body), "NOT OK: a feature that saves nothing stays None, and a large one hardly notices the server; got [-19089.1, 1.2]")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def months(volume, escalated, hosting):
    saving = request_cost(TEACHER) - blended_cost(escalated) - hosting / volume
    if saving <= 0:
        return None
    return one_time_cost() / saving / volume'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_takes_the_server_off_the_saving_of_every_month(self):
        answer = practice_answer.months
        self.assertEqual([practice_answer.TEACHER, practice_answer.STUDENT, practice_answer.PROJECT, practice_answer.FEATURES, practice_answer.HOSTING], [TEACHER, STUDENT, PROJECT, FEATURES, 60.0],
                         "the practice has the prices, the project, and the features of the worked example")
        self.assertEqual([practice_answer.rounded(answer(40_000, 0.15, hosting)) for hosting in (0.0, 60.0, 74.0, 75.0, 80.0)], [65.6, 336.4, 9255.3, None, None])
        self.assertEqual([practice_answer.rounded(answer(2_000_000, 0.05, 60.0)), answer(40_000, 0.97, 0.0), answer(40_000, 0.97, 60.0), practice_answer.rounded(None)], [1.2, None, None, None])
        for name, volume, share in FEATURES:
            if months(volume, share) is None:
                self.assertIsNone(answer(volume, share, 0.0))
            else:
                self.assertAlmostEqual(answer(volume, share, 0.0), months(volume, share), places=9, msg="without a server it is the worked example")
            got = answer(volume, share, 60.0)
            self.assertEqual(None if got is None else math.ceil(got), first_month_repaid(solution, volume, share, 60), name)
        self.assertEqual([first_month_repaid(solution, 40_000, 0.15, 60), first_month_repaid(solution, 40_000, 0.15, 80)], [337, None])
        saved = 40_000 * (request_cost(TEACHER) - blended_cost(0.15))
        self.assertEqual([answer(40_000, 0.15, saved), round(saved, 2)], [None, 74.53], "a server that costs exactly what a month saves is never repaid, and nothing is divided by zero")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        first = "import math"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(source, first, "def months(volume, escalated, hosting):"))
        self.assertEqual(segment(answer, "def dollars(amount):"), segment(source, "def dollars(amount):"))
        self.assertEqual(segment(source, "# Dollars for a million tokens", "def months("), segment(text, "# Dollars for a million tokens", "def months("), "the practice has the prices, the project, and the first five functions of the worked example")
        self.assertEqual(segment(source, "def dollars(amount):", "def rounded(value):"), segment(text, "def dollars(amount):", 'if __name__ == "__main__":'), "and its dollars")
        self.assertIn('    """Your change goes here. As shipped the hosting is not looked at."""\n', source)


def derive_trace():
    """Everything the animation shows, from the real functions: what a
    million requests cost each way; the parts of the project; for each
    feature its volume, the share that is escalated, what a month costs
    with the teacher and with the student, the requests and the months to
    break even; what shipped; and the practice variation."""
    teacher = request_cost(TEACHER)
    features = []
    for name, volume, share in FEATURES:
        requests = break_even(share)
        time = months(volume, share)
        with_server = practice_answer.months(volume, share, practice_answer.HOSTING)
        features.append({"name": name, "volume": volume, "escalated": share,
                         "teacherMonth": round(volume * teacher, 4), "studentMonth": round(volume * blended_cost(share), 4),
                         "requests": None if requests is None else math.ceil(requests), "months": None if time is None else round(time, 4),
                         "withServer": None if with_server is None else round(with_server, 4)})
    return {
        "perMillion": {"teacher": round(1_000_000 * teacher, 4), "student": round(1_000_000 * request_cost(STUDENT), 4)},
        "project": {"labels": round(EXAMPLES * teacher, 4), "rest": round(sum(PROJECT.values()), 4), "total": round(one_time_cost(), 4)},
        "shipped": pays_shipped(),
        "features": features,
        "hosting": practice_answer.HOSTING,
    }


class AnimationFixtures(unittest.TestCase):
    def test_costs_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "costs.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"teacher": TEACHER, "student": STUDENT, "tokensIn": TOKENS_IN, "tokensOut": TOKENS_OUT, "examples": EXAMPLES, "project": PROJECT,
                                "features": [list(feature) for feature in FEATURES], "hosting": practice_answer.HOSTING})

    def test_expected_trace_is_what_the_solution_does(self):
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), derive_trace())


if __name__ == "__main__":
    unittest.main()
