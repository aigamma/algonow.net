"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every decision is compared
with one made another way, in which NaN is found as the one number that is not
equal to itself (lesson_support.py). The seeded runs and the measurement of
what shipped live beside this file in test_measurements.py."""
import json
import math
import unittest

from lesson_support import FIXTURES, INF, NAN, PACKAGE, as_text, best_another_way, expected, first_bad_another_way, is_bad_another_way, one_nan_somewhere, run_alone, run_source_alone
from finite_loss import practice_answer, starter
from finite_loss.solution import LIMIT, LOSSES, first_bad, is_bad, last_good, over_limit

NUMBERS = [2.31, 1.87, 1.52, 1.31, 1.18, 1.09]
VALUES = [NAN, INF, -INF, 0.0, 1.09, 9.999, 10.0, 10.000001, 10.5, 1e308, -1e308, -3.5, 5e-324]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_twelve_losses_of_which_the_last_six_are_not_a_number(self):
        self.assertEqual([len(LOSSES), LOSSES[:6], [math.isnan(loss) for loss in LOSSES[6:]], LIMIT], [12, NUMBERS, [True] * 6, 10.0])
        self.assertEqual([sorted(NUMBERS, reverse=True), max(NUMBERS) < LIMIT], [NUMBERS, True], "while the loss is a number it falls from step to step, and it is far under the limit")

    def test_a_comparison_with_nan_is_false_and_isfinite_says_so(self):
        nan = float("nan")
        self.assertEqual([nan > 10.0, nan < 10.0, nan == 10.0, nan >= 10.0, nan <= 10.0, nan == nan, nan != nan], [False] * 6 + [True], "no comparison with NaN is true, and NaN is not equal to itself")
        self.assertEqual([math.isfinite(1.09), math.isfinite(nan), math.isfinite(INF), math.isfinite(-INF), math.isfinite(0.0), math.isnan(nan), math.isnan(INF)], [True, False, False, False, True, True, False])
        self.assertEqual([math.isnan(INF - INF), math.isnan(0.0 * INF), math.isnan(nan + 1.0), 1e200 * 1e200, math.isnan(sum([1.0, nan]))], [True, True, True, INF, True],
                         "where a NaN comes from: infinity minus infinity, zero times infinity, and any sum with a NaN in it")
        asked = []

        def ask(value):
            asked.append(value)
            return value

        self.assertEqual([ask(True) or ask(False), asked, not True or True, not True or False, not False or False], [True, [True], True, False, True], "or stops at the first True, and not binds before or")
        self.assertEqual([list(enumerate(["a", "b"], start=1)), "stop" if nan > 10.0 else "go on", f"{nan:<8.2f}|", f"{2.31:<8.2f}|", f"{'go on':<12}|", f"{7:<6}|", None is None],
                         [[(1, "a"), (2, "b")], "go on", "nan     |", "2.31    |", "go on       |", "7     |", True])

    def test_what_shipped_never_says_stop_for_a_loss_that_is_not_a_number(self):
        self.assertEqual([over_limit(NAN, LIMIT), over_limit(INF, LIMIT), over_limit(-INF, LIMIT), over_limit(10.0, 10.0), over_limit(10.5, 10.0), over_limit(1.09, 10.0)], [False, True, False, False, True, False])
        self.assertEqual([first_bad(LOSSES, LIMIT, over_limit), first_bad([NAN] * 50, 0.0, over_limit), first_bad([NAN, 11.0], LIMIT, over_limit)], [None, None, 2])
        for limit in (-INF, -1.0, 0.0, 10.0, INF):
            self.assertIs(over_limit(NAN, limit), False, "no limit is low enough for a NaN")

    def test_is_bad_asks_first_whether_the_loss_is_a_finite_number(self):
        self.assertEqual([is_bad(NAN, LIMIT), is_bad(INF, LIMIT), is_bad(-INF, LIMIT), is_bad(10.0, 10.0), is_bad(10.000001, 10.0), is_bad(1.09, 10.0), is_bad(0.0, 10.0), is_bad(-3.5, 10.0)], [True, True, True, False, True, False, False, False])
        for loss in VALUES:
            for limit in (10.0, 0.0, 2.0, -1.0):
                self.assertIs(is_bad(loss, limit), is_bad_another_way(loss, limit), (loss, limit))

    def test_first_bad_gives_the_first_step_counted_from_one(self):
        self.assertEqual([first_bad(LOSSES, LIMIT, is_bad), first_bad(NUMBERS, LIMIT, is_bad), first_bad([], LIMIT, is_bad), first_bad([NAN], LIMIT, is_bad), first_bad([1.0, 12.0, NAN], LIMIT, is_bad), first_bad([1.0, NAN, 12.0], LIMIT, is_bad), first_bad([1.0, 2.0, 3.0], 2.5, is_bad)],
                         [7, None, None, 1, 2, 2, 3])
        self.assertEqual([first_bad([5.0, 6.0], LIMIT, lambda loss, limit: loss > 5.5), first_bad([5.0, 6.0], LIMIT, lambda loss, limit: limit == 10.0), first_bad([5.0, 6.0], 9.0, lambda loss, limit: limit == 10.0)], [2, 1, None],
                         "the function that is handed in decides, and it gets the loss and the limit")
        for losses in (LOSSES, NUMBERS, [NAN], [], [1.0, INF], [-INF, 1.0], [3.0, 11.0, NAN], [9.0, 10.0, 10.5]):
            self.assertEqual(first_bad(losses, LIMIT, is_bad), first_bad_another_way(losses, LIMIT))

    def test_last_good_gives_the_step_before_the_first_bad_loss(self):
        self.assertEqual([last_good(LOSSES, LIMIT), last_good(NUMBERS, LIMIT), last_good([NAN, 1.0], LIMIT), last_good([], LIMIT), last_good([1.0, 12.0], LIMIT), last_good([1.0], LIMIT), last_good([1.0, 2.0, INF, 1.0], LIMIT), last_good([12.0], LIMIT)],
                         [6, 6, None, None, 1, 1, 2, None], "with no bad loss it is the last step, and with a bad first loss there is no checkpoint to keep")
        self.assertEqual(LOSSES[last_good(LOSSES, LIMIT) - 1], 1.09)

    def test_both_checks_agree_on_every_loss_that_is_a_number(self):
        for loss in VALUES:
            if math.isfinite(loss):
                for limit in (10.0, 0.0, 2.0):
                    self.assertIs(is_bad(loss, limit), over_limit(loss, limit), (loss, limit))
        grows = [1.2, 2.4, 4.8, 9.6, 19.2, 38.4]
        self.assertEqual([first_bad(grows, LIMIT, over_limit), first_bad(grows, LIMIT, is_bad)], [5, 5], "a loss that grows step by step passes the limit, and both checks stop at the same step")

    def test_infinity_is_over_the_limit_and_minus_infinity_is_caught_by_the_rule_only(self):
        self.assertEqual([first_bad([1.0, INF], LIMIT, over_limit), first_bad([1.0, INF], LIMIT, is_bad), first_bad([1.0, -INF, 1.0], LIMIT, over_limit), first_bad([1.0, -INF, 1.0], LIMIT, is_bad)], [2, 2, None, 2])

    def test_the_table_in_the_output_is_the_one_made_another_way(self):
        lines = expected("expected-output.txt").splitlines()
        self.assertEqual([lines[0], lines[2].split(), len(lines), lines[-1]], ["nan > 10.0: False    nan < 10.0: False    nan == nan: False", ["step", "loss", "as", "shipped", "by", "the", "rule"], 20, "OK"])
        for step, loss in enumerate(LOSSES, start=1):
            shipped = "stop" if loss == loss and loss > LIMIT else "go on"
            ruled = "stop" if is_bad_another_way(loss, LIMIT) else "go on"
            self.assertEqual(lines[2 + step].split(), [str(step), "nan" if loss != loss else f"{loss:.2f}"] + shipped.split() + ruled.split())
        self.assertEqual([row.split()[2:] for row in lines[3:15]], [["go", "on", "go", "on"]] * 6 + [["go", "on", "stop"]] * 6)
        self.assertEqual(lines[16:18], ["as shipped: the check never says stop, and 6 steps run on a loss that is not a number", "by the rule: stop at step 7, and keep the checkpoint of step 6, with a loss of 1.09"])

    def test_the_rule_has_its_limits(self):
        self.assertEqual([first_bad([1.2, NAN, 1.1, 1.0], LIMIT, is_bad), last_good([1.2, 1.1, 30.0, NAN], LIMIT)], [2, 2], "the rule stops at one bad batch, also when the losses after it are numbers again, and it does not say what made a loss bad")
        self.assertEqual([first_bad([1.0, 2.0, 4.0, 8.0], LIMIT, is_bad), first_bad([-1e30, 1.0], LIMIT, is_bad)], [None, None], "a loss that doubles under the limit passes, and so does a loss far under zero")

    def test_inputs_are_not_modified(self):
        before = as_text(LOSSES)
        losses = list(LOSSES)
        first_bad(losses, LIMIT, is_bad)
        first_bad(losses, LIMIT, over_limit)
        last_good(losses, LIMIT)
        self.assertEqual([as_text(losses), as_text(LOSSES), len(before)], [before, before, 12])


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its best replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def best(losses):")
        end = source.index('if __name__ == "__main__":')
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
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: the lowest loss is 1.5, at step 3; a loss that is not a number is passed over; got 1\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual([starter.best(starter.LOSSES), starter.best([2.0, NAN, 1.5, 1.8]), starter.best([2.0, 1.5, NAN])], [1, 3, 2], "as shipped min keeps a NaN that comes first, and passes over one that comes later")

    def test_starter_check_catches_a_version_that_leaves_the_first_loss_out(self):
        body = '''def best(losses):
    rest = losses[1:]
    return rest.index(min(rest)) + 1'''
        self.assertEqual(self.first_line_of(body), "NOT OK: the lowest loss is 1.5, at step 3; a loss that is not a number is passed over; got 2")

    def test_starter_check_catches_a_version_that_passes_over_nan_only(self):
        body = '''def best(losses):
    found = None
    for step, loss in enumerate(losses, start=1):
        if not math.isnan(loss) and (found is None or loss < losses[found - 1]):
            found = step
    return found'''
        self.assertEqual(self.first_line_of(body), "NOT OK: minus infinity is no loss to keep, so the best step is 3; got 2")

    def test_starter_check_catches_a_version_that_gives_zero_where_no_loss_is_finite(self):
        body = '''def best(losses):
    found = 0
    lowest = INF
    for step, loss in enumerate(losses, start=1):
        if math.isfinite(loss) and loss < lowest:
            found = step
            lowest = loss
    return found'''
        self.assertEqual(self.first_line_of(body), "NOT OK: with no finite loss there is no best step: None; got 0")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def best(losses):
    pairs = []
    for step, loss in enumerate(losses, start=1):
        if math.isfinite(loss):
            pairs.append((loss, step))
    if not pairs:
        return None
    return min(pairs)[1]'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_gives_the_step_of_the_lowest_loss_among_the_finite_ones(self):
        best = practice_answer.best
        losses = list(practice_answer.LOSSES)
        self.assertEqual([as_text(losses), best(losses), losses[best(losses) - 1], as_text(practice_answer.LOSSES), as_text(starter.LOSSES)], [["nan", 1.21, 1.14, 1.19, 1.08, 1.11], 5, 1.08, as_text(losses), as_text(losses)])
        self.assertEqual([best([]), best([NAN]), best([NAN, INF, -INF]), best([2.0]), best([2.0, 2.0, 1.0, 1.0]), best([NAN, NAN, 4.0]), best([-2.0, -3.0, NAN]), best([1.0, INF]), best([INF, 5.0]), best([3.0, -INF, 2.0])],
                         [None, None, None, 1, 3, 3, 2, 1, 2, 3], "of equal losses the earlier step, and neither infinity is a loss to keep")
        for losses in one_nan_somewhere(9302, count=200) + [[], [NAN], [INF, -INF], [1.0, 1.0], [NAN, 0.5, NAN, 0.25]]:
            self.assertEqual(best(losses), best_another_way(losses))
        self.assertEqual([practice_answer.INF, starter.INF, math.isnan(practice_answer.NAN), math.isnan(starter.NAN)], [INF, INF, True, True])

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        first = "import math"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(source, first, "def best(losses):"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(source, 'if __name__ == "__main__":'))
        line = 'NAN = float("nan")      # the float that stands for "not a number"\n'
        self.assertEqual([text.count(line), source.count(line)], [1, 1], "the practice has the NaN of the worked example")
        self.assertIn('    return losses.index(min(losses)) + 1\n', source)


def derive_trace():
    """Everything the animation shows, from the real functions: each step
    with its loss and what both checks say, what three comparisons with
    NaN give, where each check stops, the checkpoint that is kept, and the
    practice variation. A NaN is written as the text "nan"."""
    rows = []
    for step, loss in enumerate(LOSSES, start=1):
        rows.append({"step": step, "loss": "nan" if math.isnan(loss) else loss, "shipped": "stop" if over_limit(loss, LIMIT) else "go on", "ruled": "stop" if is_bad(loss, LIMIT) else "go on"})
    stop = first_bad(LOSSES, LIMIT, is_bad)
    kept = last_good(LOSSES, LIMIT)
    best = practice_answer.best(practice_answer.LOSSES)
    return {"limit": LIMIT, "rows": rows, "comparisons": {"over": NAN > LIMIT, "under": NAN < LIMIT, "equal": NAN == NAN},
            "stopShipped": first_bad(LOSSES, LIMIT, over_limit), "stopRule": stop, "kept": kept, "keptLoss": LOSSES[kept - 1], "wasted": len(LOSSES) - stop + 1,
            "practice": {"losses": as_text(practice_answer.LOSSES), "best": best, "lowest": practice_answer.LOSSES[best - 1], "shipped": starter.best(starter.LOSSES)}}


class AnimationFixtures(unittest.TestCase):
    def test_losses_fixture_is_the_lesson_input(self):
        text = (FIXTURES / "losses.json").read_text(encoding="utf-8")
        self.assertEqual(json.loads(text), {"losses": as_text(LOSSES), "limit": LIMIT, "practice": as_text(practice_answer.LOSSES)})
        self.assertNotIn("NaN", text, "a NaN is written as the text nan, because JSON has no NaN")

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        text = (FIXTURES / "expected-trace.json").read_text(encoding="utf-8")
        self.assertEqual(json.loads(text), trace)
        self.assertNotIn("NaN", text)
        self.assertEqual([[row["shipped"] for row in trace["rows"]], [row["ruled"] for row in trace["rows"]], trace["comparisons"], trace["stopShipped"], trace["stopRule"], trace["kept"], trace["keptLoss"], trace["wasted"], trace["practice"]],
                         [["go on"] * 12, ["go on"] * 6 + ["stop"] * 6, {"over": False, "under": False, "equal": False}, None, 7, 6, 1.09, 6, {"losses": ["nan", 1.21, 1.14, 1.19, 1.08, 1.11], "best": 5, "lowest": 1.08, "shipped": 1}])


if __name__ == "__main__":
    unittest.main()
