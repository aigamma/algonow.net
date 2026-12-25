"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every result is compared with
the same rule written as a list of record epochs (lesson_support.py). The
seeded property checks and the measurement of what shipped live beside this
file in test_measurements.py."""
import json
import math
import unittest

from lesson_support import FIXTURES, PACKAGE, by_records, counted, expected, run_alone, run_source_alone
from early_stopping import practice_answer
from early_stopping.solution import LOSSES, PATIENCE, early_stopping, last_checkpoint

PLATEAU = practice_answer.PLATEAU
MIN_DELTA = 0.01


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_ten_losses_with_the_lowest_at_epoch_five(self):
        self.assertEqual((len(LOSSES), PATIENCE), (10, 2))
        self.assertEqual((min(LOSSES), LOSSES.index(min(LOSSES)) + 1), (0.55, 5))
        self.assertEqual(LOSSES[-1], 0.66)
        self.assertGreater(LOSSES[2], LOSSES[1], "a bump at epoch 3, before the real minimum")
        self.assertEqual(len(set(LOSSES)), 10, "no two losses are equal")

    def test_the_patience_of_the_lesson_stops_after_seven_epochs_and_keeps_the_fifth(self):
        self.assertEqual(early_stopping(LOSSES, PATIENCE), {"keep": 5, "loss": 0.55, "epochs_run": 7})
        self.assertEqual(early_stopping(LOSSES, PATIENCE), by_records(LOSSES, PATIENCE))

    def test_each_patience_runs_and_keeps_what_the_table_says(self):
        wanted = {1: (3, 2, 0.71), 2: (7, 5, 0.55), 3: (8, 5, 0.55), 4: (9, 5, 0.55), 5: (10, 5, 0.55), 6: (10, 5, 0.55), 50: (10, 5, 0.55)}
        for patience, (epochs_run, keep, loss) in wanted.items():
            self.assertEqual(early_stopping(LOSSES, patience), {"keep": keep, "loss": loss, "epochs_run": epochs_run})
            self.assertEqual(early_stopping(LOSSES, patience), by_records(LOSSES, patience))

    def test_a_new_best_starts_the_count_again_and_an_equal_loss_does_not(self):
        self.assertEqual(early_stopping([5.0, 4.0, 4.5, 3.0, 3.5, 3.2, 2.0], 2), {"keep": 4, "loss": 3.0, "epochs_run": 6},
                         "one bad epoch, a new best, then two bad epochs in a row")
        self.assertEqual(early_stopping([1.0, 1.0, 1.0, 0.5], 2), {"keep": 1, "loss": 1.0, "epochs_run": 3}, "a tie is not a new best")
        self.assertEqual(early_stopping([0.9], 3), {"keep": 1, "loss": 0.9, "epochs_run": 1})
        self.assertEqual(early_stopping([0.9, 0.8, 0.7], 1), {"keep": 3, "loss": 0.7, "epochs_run": 3}, "a run that only improves is never stopped")

    def test_what_shipped_runs_everything_and_keeps_the_last_epoch(self):
        self.assertEqual(last_checkpoint(LOSSES), {"keep": 10, "loss": 0.66, "epochs_run": 10})

    def test_no_epoch_is_read_after_the_run_stops(self):
        feed, read = counted(LOSSES)
        self.assertEqual(early_stopping(feed, PATIENCE)["epochs_run"], 7)
        self.assertEqual(read, LOSSES[:7], "epochs 8, 9, and 10 are never asked for")
        feed, read = counted(LOSSES)
        early_stopping(feed, 1)
        self.assertEqual(len(read), 3)

    def test_a_loss_that_is_not_a_number_never_becomes_the_best(self):
        self.assertEqual(early_stopping([0.9, math.nan, 0.8], 2), {"keep": 3, "loss": 0.8, "epochs_run": 3})
        self.assertEqual(early_stopping([0.9, math.nan, math.nan, 0.8], 2), {"keep": 1, "loss": 0.9, "epochs_run": 3}, "two in a row use up the patience")
        with self.assertRaises(ValueError) as caught:
            early_stopping([math.nan, math.nan], 5)
        self.assertEqual(str(caught.exception), "no epoch set a best loss")

    def test_invalid_inputs_are_rejected(self):
        for patience in (0, -1):
            with self.assertRaises(ValueError) as caught:
                early_stopping(LOSSES, patience)
            self.assertEqual(str(caught.exception), "patience must be at least 1")
        with self.assertRaises(ValueError) as caught:
            early_stopping([], PATIENCE)
        self.assertEqual(str(caught.exception), "no epoch set a best loss")

    def test_inputs_are_not_modified(self):
        before = list(LOSSES)
        early_stopping(LOSSES, PATIENCE)
        last_checkpoint(LOSSES)
        practice_answer.early_stopping_min_delta(LOSSES, PATIENCE, MIN_DELTA)
        self.assertEqual(LOSSES, before)


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its early_stopping_min_delta replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def early_stopping_min_delta(losses, patience, min_delta):")
        end = starter.index('if __name__ == "__main__":')
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def version(self, comparison):
        return f'''def early_stopping_min_delta(losses, patience, min_delta):
    best_loss = float("inf")
    best_epoch = 0
    waited = 0
    epochs_run = 0
    for epoch, loss in enumerate(losses, start=1):
        epochs_run = epoch
        if {comparison}:
            best_loss = loss
            best_epoch = epoch
            waited = 0
        else:
            waited += 1
            if waited >= patience:
                break
    return {{"keep": best_epoch, "loss": best_loss, "epochs_run": epochs_run}}'''

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertTrue(result.stdout.startswith("NOT OK: on the plateau expected 5 epochs run and epoch 3 kept; got 8 run and epoch 8 kept\n"), result.stdout)
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_a_version_that_lets_an_equal_loss_count(self):
        result = run_source_alone(self.edited_starter(self.version("loss <= best_loss - min_delta")))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.splitlines()[0], "NOT OK: with a min_delta of 0 the result has to equal the worked function, equal losses included")
        self.assertEqual(result.stderr, "")

    def test_a_version_that_compares_the_improvement_also_prints_the_expected_output(self):
        result = run_source_alone(self.edited_starter(self.version("best_loss - loss > min_delta")))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_asks_an_improvement_to_be_large_enough(self):
        with_delta = practice_answer.early_stopping_min_delta
        self.assertEqual(with_delta(PLATEAU, PATIENCE, MIN_DELTA), {"keep": 3, "loss": 0.6, "epochs_run": 5})
        self.assertEqual(early_stopping(PLATEAU, PATIENCE), {"keep": 8, "loss": 0.588, "epochs_run": 8}, "patience alone runs the whole plateau")
        self.assertEqual(with_delta(LOSSES, PATIENCE, MIN_DELTA), early_stopping(LOSSES, PATIENCE), "the lesson's run is unchanged")
        for losses in (LOSSES, PLATEAU, [0.5, 0.5, 0.5], [0.9]):
            for patience in (1, 2, 3):
                self.assertEqual(with_delta(losses, patience, 0.0), early_stopping(losses, patience), "a min_delta of 0 is the worked function")
                self.assertEqual(with_delta(losses, patience, MIN_DELTA), by_records(losses, patience, MIN_DELTA))
        self.assertEqual(with_delta([1.0, 0.96, 0.92, 0.88], 2, 0.05), {"keep": 3, "loss": 0.92, "epochs_run": 4},
                         "small steps add up: the third epoch beats the first by more than 0.05")
        for patience, min_delta, message in ((0, 0.01, "patience must be at least 1"), (2, -0.1, "min_delta must not be negative")):
            with self.assertRaises(ValueError) as caught:
                with_delta(LOSSES, patience, min_delta)
            self.assertEqual(str(caught.exception), message)
        with self.assertRaises(ValueError):
            with_delta([], PATIENCE, MIN_DELTA)

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        solution = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        first = "# The validation loss after each epoch"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(starter, first, "def early_stopping_min_delta"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(starter, 'if __name__ == "__main__":'))
        self.assertEqual(segment(starter, first, "# A plateau"), segment(solution, first, "def last_checkpoint"),
                         "the practice runs on the same losses with the same early_stopping")


TABLE = (1, 2, 3)


def derive_trace():
    """Everything the animation needs, from the real functions: for the
    lesson's patience, the best epoch and the count of epochs without a new
    best after each epoch that was run (each from a call on the losses so
    far); the result; what shipped; the table of three patiences; and the
    practice answer's result on the plateau. The animation's JavaScript port
    must reproduce this exactly."""
    chosen = early_stopping(LOSSES, PATIENCE)
    epochs = []
    for count in range(1, chosen["epochs_run"] + 1):
        so_far = early_stopping(LOSSES[:count], PATIENCE)
        epochs.append({"epoch": count, "loss": LOSSES[count - 1], "best": so_far["keep"], "newBest": so_far["keep"] == count, "waited": count - so_far["keep"]})
    return {
        "losses": LOSSES,
        "patience": PATIENCE,
        "epochs": epochs,
        "chosen": chosen,
        "shipped": last_checkpoint(LOSSES),
        "table": [{"patience": patience, **early_stopping(LOSSES, patience)} for patience in TABLE],
        "practice": {"losses": PLATEAU, "minDelta": MIN_DELTA, "plain": early_stopping(PLATEAU, PATIENCE),
                     "withDelta": practice_answer.early_stopping_min_delta(PLATEAU, PATIENCE, MIN_DELTA)},
    }


class AnimationFixtures(unittest.TestCase):
    """The page's animation runs on losses.json and replays expected-trace.json;
    both are pinned to the lesson files here, so the picture cannot drift."""

    def test_losses_fixture_is_the_lesson_input(self):
        fixture = json.loads((FIXTURES / "losses.json").read_text(encoding="utf-8"))
        self.assertEqual(fixture, {"losses": LOSSES, "patience": PATIENCE, "table": list(TABLE), "practice": {"losses": PLATEAU, "minDelta": MIN_DELTA}})
        self.assertIn("early_stopping_min_delta(PLATEAU, PATIENCE, 0.01)", (PACKAGE / "starter.py").read_text(encoding="utf-8"),
                      "the minimum improvement is the one the practice file uses")

    def test_expected_trace_is_what_the_solution_does(self):
        fixture = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        trace = derive_trace()
        self.assertEqual(fixture, trace)
        self.assertEqual([(step["best"], step["newBest"], step["waited"]) for step in trace["epochs"]],
                         [(1, True, 0), (2, True, 0), (2, False, 1), (4, True, 0), (5, True, 0), (5, False, 1), (5, False, 2)])
        self.assertEqual(trace["chosen"], {"keep": 5, "loss": 0.55, "epochs_run": 7})
        self.assertEqual([(row["patience"], row["epochs_run"], row["keep"]) for row in trace["table"]], [(1, 3, 2), (2, 7, 5), (3, 8, 5)])
        self.assertEqual((trace["practice"]["plain"]["epochs_run"], trace["practice"]["withDelta"]), (8, {"keep": 3, "loss": 0.6, "epochs_run": 5}))


if __name__ == "__main__":
    unittest.main()
