"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every result is compared with
the same rule written as a list of record epochs (lesson_support.py). The
seeded property checks and the measurement of what shipped live beside this
file in test_measurements.py."""
import copy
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


def derive_trace(losses=LOSSES, patience=PATIENCE, table=TABLE, plateau=PLATEAU, min_delta=MIN_DELTA):
    """Everything the animation needs, from the real functions: for the
    patience, the best epoch and the count of epochs without a new best after
    each epoch that was run (each from a call on the losses so far); the
    result; what shipped; the table of three patiences; and the practice
    answer's result on the plateau. The lesson's own run by default; the
    further inputs the figure replays after each rest pass their own. The
    animation's JavaScript port must reproduce this exactly."""
    chosen = early_stopping(losses, patience)
    epochs = []
    for count in range(1, chosen["epochs_run"] + 1):
        so_far = early_stopping(losses[:count], patience)
        epochs.append({"epoch": count, "loss": losses[count - 1], "best": so_far["keep"], "newBest": so_far["keep"] == count, "waited": count - so_far["keep"]})
    return {
        "losses": list(losses),
        "patience": patience,
        "epochs": epochs,
        "chosen": chosen,
        "shipped": last_checkpoint(losses),
        "table": [{"patience": value, **early_stopping(losses, value)} for value in table],
        "practice": {"losses": list(plateau), "minDelta": min_delta, "plain": early_stopping(plateau, patience),
                     "withDelta": practice_answer.early_stopping_min_delta(plateau, patience, min_delta)},
    }


# The figure's geometry and pace, as the model (visuals/earlyStoppingModel.js) has them: the limits below mirror its
# refuse(), in its order, so each further input is checked here against the same rules the page applies.
W, LEFT, X0, X_STEP, Y_TOP, Y_BOTTOM, LOSS_TOP, LOSS_BOTTOM, PANEL_X = 900, 28, 92, 50, 84, 296, 1.0, 0.5, 596
EM, PACE = 0.62, 60
DURATION = {"intro": 3.4, "shipped": 4.2, "first": 4.0, "recover": 3.4, "wait": 4.0, "compare": 3.4, "practice": 3.6}
WALK_AT, RING_FOR, BEST_FOR = 0.5, 0.4, 0.25


def f2(value):
    return f"{value:.2f}"


def listed(values):
    return str(values[0]) if len(values) == 1 else ", ".join(str(value) for value in values[:-1]) + f" and {values[-1]}"


def x_of(epoch):
    return X0 + (epoch - 1) * X_STEP


def y_of(loss):
    return Y_BOTTOM - ((loss - LOSS_BOTTOM) / (LOSS_TOP - LOSS_BOTTOM)) * (Y_BOTTOM - Y_TOP)


def wide(text, size=10.5):
    return len(text) * EM * size


def box_of(text, x, y, align="left", size=10.5):
    """A text's box (left, right, top, bottom): 0.78 em above its baseline and 0.22 em below."""
    left = x - wide(text, size) / 2 if align == "center" else x
    return (left, left + wide(text, size), y - 0.78 * size, y + 0.22 * size)


def meets(one, other):
    return one[0] < other[1] and other[0] < one[1] and one[2] < other[3] and other[2] < one[3]


def whole(value, scale):
    return abs(value * scale - round(value * scale)) < 1e-9


def walk_parts(trace):
    """The walk in three parts: up to the first epoch that is not a new best, on to the kept one, and the wait."""
    first_miss = next(step["epoch"] for step in trace["epochs"] if not step["newBest"])
    numbers = lambda low, high: [step["epoch"] for step in trace["epochs"] if low < step["epoch"] <= high]
    chosen = trace["chosen"]
    return numbers(0, first_miss), numbers(first_miss, chosen["keep"]), numbers(chosen["keep"], chosen["epochs_run"])


def captions(trace):
    """The seven captions the model writes, from the trace."""
    losses, patience, chosen, shipped, epochs, practice = (trace[key] for key in ("losses", "patience", "chosen", "shipped", "epochs", "practice"))
    first, recover, wait = walk_parts(trace)
    miss = epochs[first[-1] - 1]
    hasty = next(row for row in trace["table"] if row["patience"] == 1)
    unrun = list(range(chosen["epochs_run"] + 1, len(losses) + 1))
    bests = "Epoch 1 sets a new best." if len(first) == 2 else f"Epochs {listed(first[:-1])} each set a new best."
    never = f"Epoch {unrun[0]} is never run." if len(unrun) == 1 else f"Epochs {listed(unrun)} are never run."
    return [
        f"Validation loss after each of {len(losses)} epochs. Lower is better. The run that shipped trained for all {len(losses)} and deployed the last checkpoint.",
        f"The last epoch has a loss of {f2(shipped['loss'])}. The lowest loss of the run, {f2(chosen['loss'])}, came at epoch {chosen['keep']}, and every later epoch is worse.",
        f"Now walk the epochs with a patience of {patience}. {bests} Epoch {miss['epoch']} does not beat {f2(losses[miss['best'] - 1])}, "
        f"so the count of epochs without a new best goes to {miss['waited']}.",
        f"Epoch {recover[0]} reaches {f2(losses[recover[0] - 1])}, a new best, and the count returns to 0. "
        + (f"Epoch {chosen['keep']} reaches {f2(chosen['loss'])}. " if len(recover) == 2
           else f"Epoch {recover[1]} reaches {f2(losses[recover[1] - 1])} and epoch {chosen['keep']} reaches {f2(chosen['loss'])}. ")
        + f"A patience of 1 would have stopped at epoch {hasty['epochs_run']} and seen {'neither' if len(recover) == 2 else 'none of them'}.",
        f"Epochs {listed(wait)} do not beat {f2(chosen['loss'])}. The count reaches {patience}, and training stops. {never}",
        f"Keep the checkpoint of epoch {chosen['keep']}, not the last one: a loss of {f2(chosen['loss'])} after {chosen['epochs_run']} epochs, "
        f"where what shipped kept {f2(shipped['loss'])} after {shipped['epochs_run']}.",
        "Practice variation: on a plateau the loss falls by a hair every epoch, so patience alone never stops. "
        f"Ask a new best to improve by at least {practice['minDelta']!r}, and it stops after {practice['withDelta']['epochs_run']} epochs, not {practice['plain']['epochs_run']}.",
    ]


def limits_broken(trace):
    """The names of the model's refuse() limits a trace breaks, in the model's order (empty when the figure can draw
    it truthfully): the chart's room, whole hundredths on the axis, the first loss clear of the axis's name, a patience
    of at least 2, a walk that stops before the last epoch, new bests only between the first epoch without one and the
    kept one, at least two of them and at most three, every later epoch worse, the stop's labels clear of the panel and
    of the curve, no ring on the axis, the table, and the practice."""
    losses, patience, chosen, epochs, practice = (trace[key] for key in ("losses", "patience", "chosen", "epochs", "practice"))
    count = len(losses)
    broken = []

    def check(name, failed):
        if failed:
            broken.append(name)

    check("epochs", count > 10)
    check("hundredth", not all(whole(loss, 100) for loss in losses))
    check("axis", not all(LOSS_BOTTOM <= loss <= LOSS_TOP for loss in losses))
    check("axis name", meets(box_of(f2(losses[0]), x_of(1), y_of(losses[0]) - 12, "center"), box_of("validation loss", LEFT, Y_TOP - 22)))
    check("patience", patience < 2)
    runs_all = chosen["epochs_run"] >= count
    check("runs every epoch", runs_all)
    between = []
    if not runs_all:
        first_miss = next(step["epoch"] for step in epochs if not step["newBest"])
        between = [step for step in epochs if first_miss < step["epoch"] <= chosen["keep"]]
        check("stray", any(not step["newBest"] for step in between))
        check("recover", len(between) < 2)
        if len(between) >= 2:
            check("recover pace", (DURATION["recover"] - WALK_AT - 1.2) / (len(between) - 1) < RING_FOR + BEST_FOR - 1e-9)
    check("later", any(loss <= chosen["loss"] for loss in losses[chosen["keep"]:]))
    stop_x = x_of(chosen["epochs_run"]) + X_STEP / 2
    labels = [box_of("stopped here", stop_x + 8, Y_TOP + 2), box_of("never run", stop_x + 8, Y_TOP + 18)]
    check("panel", labels[0][1] + 4 > PANEL_X)
    marks = []
    for index, loss in enumerate(losses):
        x, y = x_of(index + 1), y_of(loss)
        marks += [box_of(f2(loss), x, y - 12, "center"), (x - 5, x + 5, y - 5, y + 5)]
    check("stop labels", any(meets(label, mark) for label in labels for mark in marks))
    ringed = [step["epoch"] for step in epochs if step["newBest"]]
    check("ring", any(y_of(losses[epoch - 1]) + 10 > Y_BOTTOM + 18 - 0.78 * 10.5 for epoch in ringed))
    table = [row["patience"] for row in trace["table"]]
    check("table size", len(table) != 3)
    check("table order", any(table[index] <= table[index - 1] for index in range(1, len(table))))
    check("table one", 1 not in table)
    check("table patience", patience not in table)
    check("min delta", not (0 < practice["minDelta"] < 1 and whole(practice["minDelta"], 1000)))
    plateau = practice["losses"]
    check("plateau", any(not plateau[index] < plateau[index - 1] for index in range(1, len(plateau))))
    best, edge = math.inf, False
    for loss in plateau[:practice["withDelta"]["epochs_run"]]:
        edge = edge or abs(loss - (best - practice["minDelta"])) < 1e-9
        if loss < best - practice["minDelta"]:
            best = loss
    check("knife edge", edge)
    check("sooner", practice["withDelta"]["epochs_run"] >= practice["plain"]["epochs_run"])
    return broken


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

    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        """After each rest the figure replays two further runs. Their traces
        are what the real functions give, each result agrees with the rule
        written as record epochs, the captions are the model's word for word,
        and each limit refuse() holds an input to is tested at its edge."""
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        traces = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))

        def derive(data):
            return derive_trace(data["losses"], data["patience"], data["table"], data["practice"]["losses"], data["practice"]["minDelta"])

        derived = [derive(data) for data in inputs]
        self.assertEqual(traces, derived)
        own = json.loads((FIXTURES / "losses.json").read_text(encoding="utf-8"))
        runs = [(own, derive_trace())] + list(zip(inputs, derived))
        for data, trace in runs:
            self.assertEqual(limits_broken(trace), [])
            self.assertEqual(trace["chosen"], by_records(data["losses"], data["patience"]))
            self.assertEqual(trace["practice"]["withDelta"], by_records(data["practice"]["losses"], data["patience"], data["practice"]["minDelta"]))
            for row in trace["table"]:
                self.assertEqual({key: row[key] for key in ("keep", "loss", "epochs_run")}, by_records(data["losses"], row["patience"]))
            self.assertEqual(trace["shipped"], {"keep": len(data["losses"]), "loss": data["losses"][-1], "epochs_run": len(data["losses"])})

        # What tells the three apart: epochs, patience, the first epoch without a new best, the new bests after it, the
        # wait, the kept epoch, where training stops, the epochs never run, the table, and the practice: its length,
        # min_delta, where it stops and what it keeps.
        def shape(trace):
            first, recover, wait = walk_parts(trace)
            practice = trace["practice"]
            return (len(trace["losses"]), trace["patience"], first[-1], len(recover), len(wait), trace["chosen"]["keep"], trace["chosen"]["epochs_run"],
                    len(trace["losses"]) - trace["chosen"]["epochs_run"], [row["patience"] for row in trace["table"]], len(practice["losses"]),
                    practice["minDelta"], practice["withDelta"]["epochs_run"], practice["withDelta"]["keep"], practice["plain"]["epochs_run"])

        self.assertEqual([shape(trace) for _, trace in runs], [
            (10, 2, 3, 2, 2, 5, 7, 3, [1, 2, 3], 8, 0.01, 5, 3, 8),
            (10, 3, 2, 3, 3, 5, 8, 2, [1, 3, 4], 9, 0.02, 7, 4, 9),
            (9, 2, 4, 2, 2, 6, 8, 1, [1, 2, 4], 10, 0.005, 6, 4, 10),
        ])
        # The captions, word for word as the model writes them (the node suite pins the same).
        self.assertEqual(captions(derive_trace()), [
            "Validation loss after each of 10 epochs. Lower is better. The run that shipped trained for all 10 and deployed the last checkpoint.",
            "The last epoch has a loss of 0.66. The lowest loss of the run, 0.55, came at epoch 5, and every later epoch is worse.",
            "Now walk the epochs with a patience of 2. Epochs 1 and 2 each set a new best. Epoch 3 does not beat 0.71, so the count of epochs without a new best goes to 1.",
            "Epoch 4 reaches 0.62, a new best, and the count returns to 0. Epoch 5 reaches 0.55. A patience of 1 would have stopped at epoch 3 and seen neither.",
            "Epochs 6 and 7 do not beat 0.55. The count reaches 2, and training stops. Epochs 8, 9 and 10 are never run.",
            "Keep the checkpoint of epoch 5, not the last one: a loss of 0.55 after 7 epochs, where what shipped kept 0.66 after 10.",
            "Practice variation: on a plateau the loss falls by a hair every epoch, so patience alone never stops. Ask a new best to improve by at least 0.01, and it stops after 5 epochs, not 8.",
        ])
        self.assertEqual([captions(trace) for trace in derived], [[
            "Validation loss after each of 10 epochs. Lower is better. The run that shipped trained for all 10 and deployed the last checkpoint.",
            "The last epoch has a loss of 0.71. The lowest loss of the run, 0.60, came at epoch 5, and every later epoch is worse.",
            "Now walk the epochs with a patience of 3. Epoch 1 sets a new best. Epoch 2 does not beat 0.82, so the count of epochs without a new best goes to 1.",
            "Epoch 3 reaches 0.76, a new best, and the count returns to 0. Epoch 4 reaches 0.69 and epoch 5 reaches 0.60. A patience of 1 would have stopped at epoch 2 and seen none of them.",
            "Epochs 6, 7 and 8 do not beat 0.60. The count reaches 3, and training stops. Epochs 9 and 10 are never run.",
            "Keep the checkpoint of epoch 5, not the last one: a loss of 0.60 after 8 epochs, where what shipped kept 0.71 after 10.",
            "Practice variation: on a plateau the loss falls by a hair every epoch, so patience alone never stops. Ask a new best to improve by at least 0.02, and it stops after 7 epochs, not 9.",
        ], [
            "Validation loss after each of 9 epochs. Lower is better. The run that shipped trained for all 9 and deployed the last checkpoint.",
            "The last epoch has a loss of 0.62. The lowest loss of the run, 0.57, came at epoch 6, and every later epoch is worse.",
            "Now walk the epochs with a patience of 2. Epochs 1, 2 and 3 each set a new best. Epoch 4 does not beat 0.77, so the count of epochs without a new best goes to 1.",
            "Epoch 5 reaches 0.68, a new best, and the count returns to 0. Epoch 6 reaches 0.57. A patience of 1 would have stopped at epoch 4 and seen neither.",
            "Epochs 7 and 8 do not beat 0.57. The count reaches 2, and training stops. Epoch 9 is never run.",
            "Keep the checkpoint of epoch 6, not the last one: a loss of 0.57 after 8 epochs, where what shipped kept 0.62 after 9.",
            "Practice variation: on a plateau the loss falls by a hair every epoch, so patience alone never stops. Ask a new best to improve by at least 0.005, and it stops after 6 epochs, not 10.",
        ]])
        for trace in [derive_trace()] + derived:
            for kind, text in zip(DURATION, captions(trace)):
                self.assertLessEqual(len(text) / DURATION[kind], PACE, kind)

        def edited(base, losses=None, patience=None, table=None, plateau=None, min_delta=None, **at):
            data = copy.deepcopy(base)
            for key, value in (("losses", losses), ("patience", patience), ("table", table)):
                if value is not None:
                    data[key] = value
            for key, value in (("losses", plateau), ("minDelta", min_delta)):
                if value is not None:
                    data["practice"][key] = value
            for epoch, loss in at.items():
                data["losses"][int(epoch[1:]) - 1] = loss
            return data

        def broken_after(base, **change):
            return limits_broken(derive(edited(base, **change)))

        quick, late = inputs
        self.assertEqual(broken_after(own, losses=LOSSES + [0.7]), ["epochs"], "11 epochs")
        self.assertEqual(broken_after(own, e10=0.665), ["hundredth"])
        self.assertEqual(broken_after(own, e10=0.67), [])
        self.assertEqual(broken_after(own, e10=1.01), ["axis"])
        self.assertEqual(broken_after(own, e10=1.0), [])
        self.assertEqual(broken_after(own, e9=0.49), ["axis", "later"])
        self.assertEqual(broken_after(own, e1=1.0), ["axis name"])
        self.assertEqual(broken_after(own, e1=0.99), [])
        self.assertEqual(broken_after(own, patience=1), ["patience", "recover", "later"])
        self.assertEqual(broken_after(late, losses=late["losses"][:8]), ["runs every epoch"], "training would stop after the last epoch")
        self.assertEqual(broken_after(own, losses=[0.9, 0.92, 0.8, 0.85, 0.7, 0.75, 0.76, 0.8]), ["stray"])
        self.assertEqual(broken_after(own, losses=[0.9, 0.92, 0.8, 0.75, 0.7, 0.75, 0.76, 0.8]), [])
        self.assertEqual(broken_after(own, losses=[0.9, 0.92, 0.85, 0.88, 0.86, 0.87, 0.9]), ["recover"], "only the kept epoch")
        self.assertEqual(broken_after(own, losses=[0.9, 0.92, 0.85, 0.8, 0.86, 0.87, 0.9]), [])
        self.assertEqual(broken_after(own, losses=[0.8, 0.85, 0.86, 0.87]), ["recover"], "no new best after the first epoch without one")
        self.assertEqual(broken_after(own, losses=[0.9, 0.92, 0.85, 0.8, 0.75, 0.7, 0.86, 0.87, 0.9]), ["recover pace"], "four new bests")
        self.assertEqual(broken_after(own, losses=[0.9, 0.92, 0.85, 0.8, 0.75, 0.86, 0.87, 0.9]), [], "three new bests")
        self.assertEqual(broken_after(own, e10=0.55), ["later"])
        self.assertEqual(broken_after(own, e10=0.56), [])
        # With a patience of 4 the practice reaches its eighth epoch, 0.022 below 0.66, and runs all nine; 0.03 keeps it stopping sooner.
        self.assertEqual(broken_after(quick, patience=4, e10=0.66, min_delta=0.03), ["panel"], "training stops after epoch 9")
        self.assertEqual(broken_after(quick, e10=0.66, min_delta=0.03), [])
        self.assertEqual(broken_after(own, e8=0.91), ["stop labels"])
        self.assertEqual(broken_after(own, e8=0.9), [])
        self.assertEqual(broken_after(own, e8=1.0), ["stop labels"], "its point touches the labels while its loss sits above them")
        self.assertEqual(broken_after(own, e5=0.5), ["ring"])
        self.assertEqual(broken_after(own, e10=0.5), ["later"], "the last epoch is worse than the kept one, so its ring is never on the axis")
        self.assertEqual(broken_after(own, e5=0.51), [])
        self.assertEqual(broken_after(own, table=[1, 2]), ["table size"])
        self.assertEqual(broken_after(own, table=[1, 2, 3, 4]), ["table size"])
        self.assertEqual(broken_after(own, table=[1, 3, 2]), ["table order"])
        self.assertEqual(broken_after(own, table=[2, 3, 4]), ["table one"])
        self.assertEqual(broken_after(own, table=[1, 3, 4]), ["table patience"])
        self.assertEqual(broken_after(quick, min_delta=0.0205), ["min delta"])
        self.assertEqual(broken_after(quick, min_delta=0.021), [])
        self.assertEqual(broken_after(quick, min_delta=1), ["min delta"])
        self.assertEqual(broken_after(quick, min_delta=0.999), [])
        self.assertEqual(broken_after(quick, min_delta=0), ["min delta", "sooner"])
        self.assertEqual(broken_after(quick, min_delta=0.001), ["sooner"])
        plateau = quick["practice"]["losses"]
        self.assertEqual(broken_after(quick, plateau=plateau[:5] + [0.652] + plateau[6:]), ["plateau"], "a loss that does not fall")
        self.assertEqual(broken_after(quick, plateau=plateau[:5] + [0.651] + plateau[6:]), [])
        self.assertEqual(broken_after(own, plateau=[0.9, 0.7, 0.6, 0.59, 0.589, 0.588, 0.587, 0.586]), ["knife edge"], "0.59 is exactly 0.01 below 0.6")
        self.assertEqual(broken_after(own, plateau=[0.9, 0.7, 0.6, 0.591, 0.589, 0.588, 0.587, 0.586]), [])


if __name__ == "__main__":
    unittest.main()
