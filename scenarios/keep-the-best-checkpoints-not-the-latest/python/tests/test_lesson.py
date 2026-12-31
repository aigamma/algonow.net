"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every set of kept steps is
compared with one found another way, by taking the lowest loss again and
again (lesson_support.py). The last pin the page's animation, its further
inputs and the limits of what it can draw. The seeded property checks and the
measurement of what shipped live beside this file in test_measurements.py."""
import copy
import itertools
import json
import math
import unittest

from lesson_support import FIXTURES, PACKAGE, best_and_latest, best_by_taking, expected, run_alone, run_source_alone, steps_of
from best_checkpoints import practice_answer
from best_checkpoints.solution import CHECKPOINTS, KEEP, kept, kept_shipped, lowest, run, shown

EVERY = steps_of(CHECKPOINTS)
NAN = float("nan")
TIED = [{"step": 100, "loss": 1.0}, {"step": 200, "loss": 0.9}, {"step": 300, "loss": 0.9}, {"step": 400, "loss": 1.0}, {"step": 500, "loss": 1.2}]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_ten_checkpoints_whose_loss_falls_and_then_rises(self):
        self.assertEqual(EVERY, [1000, 2000, 3000, 4000, 5000, 6000, 7000, 8000, 9000, 10000])
        losses = [checkpoint["loss"] for checkpoint in CHECKPOINTS]
        self.assertEqual(losses, [1.92, 1.41, 1.18, 1.07, 1.11, 1.16, 1.24, 1.31, 1.42, 1.55])
        self.assertEqual(len(set(losses)), 10, "no two losses are equal")
        turn = losses.index(min(losses))
        self.assertEqual(EVERY[turn], 4000)
        self.assertEqual(losses[:turn + 1], sorted(losses[:turn + 1], reverse=True), "the loss falls until step 4000")
        self.assertEqual(losses[turn:], sorted(losses[turn:]), "and rises from there")
        self.assertEqual(KEEP, 3)

    def test_a_slice_from_the_end_and_a_sort_by_loss_and_then_step(self):
        steps = [1000, 2000, 3000, 4000]
        self.assertEqual(steps[-3:], [2000, 3000, 4000], "the last three")
        self.assertEqual(steps[:2][-3:], [1000, 2000], "of two entries, the last three are both")
        self.assertEqual(steps[-1], 4000)
        self.assertEqual(steps[-0:], steps, "minus zero is zero, so this slice is the whole list")
        self.assertEqual(steps[:-1], [1000, 2000, 3000], "a slice to minus one leaves out the last entry: a keep below zero must not get this far")
        by_loss = sorted(TIED, key=lambda checkpoint: (checkpoint["loss"], checkpoint["step"]))
        self.assertEqual(steps_of(by_loss), [200, 300, 100, 400, 500], "the lowest loss first, and of two equal losses the earlier step")
        self.assertEqual(steps_of(by_loss[:9]), [200, 300, 100, 400, 500], "a slice past the end is the whole list")
        self.assertEqual(sorted({3000, 1000, 3000, 2000}), [1000, 2000, 3000], "a set holds a step once, and sorted makes a list of it again")

    def test_what_shipped_keeps_the_latest_whatever_their_loss(self):
        self.assertEqual(kept_shipped(CHECKPOINTS, 3), [8000, 9000, 10000])
        self.assertEqual(kept_shipped(CHECKPOINTS[:7], 3), [5000, 6000, 7000])
        self.assertEqual(kept_shipped(CHECKPOINTS[:2], 3), [1000, 2000])
        self.assertEqual(kept_shipped(CHECKPOINTS, 1), [10000])
        self.assertEqual(kept_shipped([], 3), [])
        upside_down = [{"step": checkpoint["step"], "loss": -checkpoint["loss"]} for checkpoint in CHECKPOINTS]
        self.assertEqual(kept_shipped(upside_down, 3), kept_shipped(CHECKPOINTS, 3), "the loss is never looked at")
        for count in range(11):
            for keep in (1, 2, 3, 5, 12):
                self.assertEqual(kept_shipped(CHECKPOINTS[:count], keep), EVERY[:count][max(0, count - keep):])

    def test_the_rule_keeps_the_lowest_losses_and_the_latest(self):
        self.assertEqual(kept(CHECKPOINTS, 3), [4000, 5000, 6000, 10000])
        self.assertEqual(best_by_taking(CHECKPOINTS, 3), [4000, 5000, 6000])
        self.assertEqual(kept(CHECKPOINTS, 1), [4000, 10000])
        self.assertEqual(kept(CHECKPOINTS, 2), [4000, 5000, 10000])
        self.assertEqual(kept(CHECKPOINTS, 10), EVERY)
        self.assertEqual(kept(CHECKPOINTS, 99), EVERY)
        self.assertEqual(kept(CHECKPOINTS[:4], 3), [2000, 3000, 4000], "the latest one is also one of the best three here, and it is counted once")
        self.assertEqual(kept(CHECKPOINTS[:1], 3), [1000])
        self.assertEqual(kept([], 3), [], "nothing saved, nothing kept")
        for count in range(11):
            for keep in (1, 2, 3, 5, 12):
                self.assertEqual(kept(CHECKPOINTS[:count], keep), best_and_latest(CHECKPOINTS[:count], keep), (count, keep))

    def test_the_steps_come_back_in_order_and_each_one_once(self):
        mixed = [{"step": 9000, "loss": 0.5}, {"step": 1000, "loss": 0.7}, {"step": 16000, "loss": 0.6}, {"step": 8000, "loss": 0.9}]
        self.assertEqual(kept(mixed, 3), [1000, 8000, 9000, 16000], "by step, whatever order the best were found in")
        self.assertEqual(kept(mixed, 4), [1000, 8000, 9000, 16000])
        self.assertEqual(kept(mixed[:3], 3), [1000, 9000, 16000])
        self.assertEqual(kept(mixed, 1), [8000, 9000], "the last entry of the list is the latest one")

    def test_of_two_equal_losses_the_earlier_checkpoint_is_kept(self):
        self.assertEqual(kept(TIED, 1), [200, 500])
        self.assertEqual(kept(TIED, 2), [200, 300, 500])
        self.assertEqual(kept(TIED, 3), [100, 200, 300, 500])
        self.assertEqual(kept(TIED[:4], 3), [100, 200, 300, 400])
        for keep in (1, 2, 3, 4, 5):
            self.assertEqual(kept(TIED, keep), best_and_latest(TIED, keep))
        flat = [{"step": step, "loss": 1.0} for step in (10, 20, 30, 40, 50)]
        self.assertEqual(kept(flat, 2), [10, 20, 50], "when every loss is the same, the earliest stay")

    def test_a_keep_below_one_is_refused_and_what_shipped_keeps_everything_for_zero(self):
        for keep in (0, -1, -3):
            with self.assertRaisesRegex(ValueError, rf"keep is {keep}: there must be room for one checkpoint at least"):
                kept(CHECKPOINTS, keep)
            with self.assertRaises(ValueError):
                kept([], keep)
        self.assertEqual(kept(CHECKPOINTS, 1), [4000, 10000], "one is enough")
        self.assertEqual(kept_shipped(CHECKPOINTS, 0), EVERY, "as shipped, a keep of zero deletes nothing: the slice from minus zero is the whole list")

    def test_run_saves_one_after_another_and_deletes_after_every_save(self):
        old, new = run(CHECKPOINTS, KEEP, kept_shipped), run(CHECKPOINTS, KEEP, kept)
        self.assertEqual(old, [[1000], [1000, 2000], [1000, 2000, 3000], [2000, 3000, 4000], [3000, 4000, 5000], [4000, 5000, 6000],
                               [5000, 6000, 7000], [6000, 7000, 8000], [7000, 8000, 9000], [8000, 9000, 10000]])
        self.assertEqual(new, [[1000], [1000, 2000], [1000, 2000, 3000], [2000, 3000, 4000], [3000, 4000, 5000], [4000, 5000, 6000],
                               [4000, 5000, 6000, 7000], [4000, 5000, 6000, 8000], [4000, 5000, 6000, 9000], [4000, 5000, 6000, 10000]])
        self.assertEqual(old[:6], new[:6], "while the loss falls, and for two saves after, the latest are the best")
        self.assertNotEqual(old[6], new[6], "the rules part at step 7000")
        self.assertEqual(run([], KEEP, kept), [])
        self.assertEqual(run(CHECKPOINTS[:1], KEEP, kept), [[1000]])

    def test_a_rule_is_given_only_what_is_still_on_disk(self):
        given = []

        def watching(on_disk, keep):
            given.append(steps_of(on_disk))
            return kept(on_disk, keep)

        history = run(CHECKPOINTS, KEEP, watching)
        self.assertEqual(given[0], [1000])
        self.assertEqual(given[6], [4000, 5000, 6000, 7000], "what was kept after the save before, and the new checkpoint")
        self.assertEqual(given[9], [4000, 5000, 6000, 9000, 10000])
        for place in range(1, 10):
            self.assertEqual(given[place], history[place - 1] + [EVERY[place]])
        self.assertEqual(max(len(steps) for steps in given), KEEP + 2, "at most five files for a moment, and four after the delete")
        self.assertEqual(max(len(steps) for steps in history), KEEP + 1)
        self.assertEqual(max(len(steps) for steps in run(CHECKPOINTS, KEEP, kept_shipped)), KEEP)

    def test_the_rule_never_misses_a_checkpoint_that_it_deleted(self):
        for keep in (1, 2, 3, 4, 7):
            history = run(CHECKPOINTS, keep, kept)
            for count in range(1, 11):
                self.assertEqual(history[count - 1], kept(CHECKPOINTS[:count], keep), "the same as with every checkpoint ever saved still at hand")
        backwards = [{"step": step, "loss": loss} for step, loss in zip(EVERY, [1.07, 1.11, 1.16, 1.24, 1.31, 1.42, 1.55, 1.7, 1.8, 1.9])]
        self.assertEqual(run(backwards, 3, kept)[-1], [1000, 2000, 3000, 10000], "a loss that only rises: the first three stay")
        self.assertEqual(run(backwards, 3, kept_shipped)[-1], [8000, 9000, 10000])

    def test_as_shipped_the_best_checkpoint_is_deleted_at_step_7000(self):
        old, new = run(CHECKPOINTS, KEEP, kept_shipped), run(CHECKPOINTS, KEEP, kept)
        self.assertEqual([4000 in steps for steps in old], [False, False, False, True, True, True, False, False, False, False])
        self.assertEqual([4000 in steps for steps in new], [False, False, False, True, True, True, True, True, True, True])
        self.assertEqual(lowest(CHECKPOINTS, EVERY), {"step": 4000, "loss": 1.07})
        self.assertEqual(lowest(CHECKPOINTS, old[-1]), {"step": 8000, "loss": 1.31})
        self.assertEqual(lowest(CHECKPOINTS, new[-1]), {"step": 4000, "loss": 1.07})
        self.assertEqual([lowest(CHECKPOINTS, steps)["loss"] for steps in old], [1.92, 1.41, 1.18, 1.07, 1.07, 1.07, 1.11, 1.16, 1.24, 1.31])
        self.assertTrue(all(EVERY[place] in new[place] and EVERY[place] in old[place] for place in range(10)), "the latest checkpoint is on disk after every save, either way")

    def test_lowest_finds_the_lowest_loss_among_the_steps_it_is_given(self):
        self.assertEqual(lowest(CHECKPOINTS, [1000, 2000]), {"step": 2000, "loss": 1.41})
        self.assertEqual(lowest(CHECKPOINTS, [10000]), {"step": 10000, "loss": 1.55})
        self.assertEqual(lowest(CHECKPOINTS, {9000, 6000, 8000}), {"step": 6000, "loss": 1.16}, "a set of steps will do as well")
        self.assertIsNone(lowest(CHECKPOINTS, []), "no steps, no checkpoint")
        self.assertIsNone(lowest([], [1000]))
        self.assertIsNone(lowest(CHECKPOINTS, [1234]), "a step that was never saved")
        self.assertEqual(lowest(TIED, [100, 200, 300, 400, 500]), {"step": 200, "loss": 0.9}, "of two equal losses, the earlier one")
        self.assertEqual(lowest(TIED, [100, 400, 500]), {"step": 100, "loss": 1.0})
        self.assertIs(lowest(CHECKPOINTS, EVERY), CHECKPOINTS[3], "the checkpoint itself comes back, not a copy")

    def test_run_takes_any_rule(self):
        self.assertEqual(run(CHECKPOINTS[:4], 1, lambda on_disk, keep: [on_disk[0]["step"]]), [[1000]] * 4, "a rule that keeps the first one only")
        self.assertEqual(run(CHECKPOINTS[:3], 0, lambda on_disk, keep: steps_of(on_disk)), [[1000], [1000, 2000], [1000, 2000, 3000]], "a rule that deletes nothing")
        self.assertEqual(run(CHECKPOINTS[:3], 5, lambda on_disk, keep: []), [[], [], []], "a rule that deletes everything")
        seen = []
        run(CHECKPOINTS[:2], 7, lambda on_disk, keep: seen.append(keep) or [])
        self.assertEqual(seen, [7, 7], "the keep is handed on to the rule")
        self.assertEqual(shown([]), "")
        self.assertEqual(shown([4000]), "4000")
        self.assertEqual(shown([4000, 5000, 10000]), "4000 5000 10000")

    def test_inputs_are_not_modified_and_every_call_returns_a_new_list(self):
        checkpoints = copy.deepcopy(CHECKPOINTS)
        first, second = kept(CHECKPOINTS, KEEP), kept(CHECKPOINTS, KEEP)
        self.assertEqual(first, second)
        self.assertIsNot(first, second)
        self.assertIsNot(kept_shipped(CHECKPOINTS, KEEP), kept_shipped(CHECKPOINTS, KEEP))
        history = run(CHECKPOINTS, KEEP, kept)
        self.assertEqual(len({id(steps) for steps in history}), 10)
        run(CHECKPOINTS, KEEP, kept_shipped)
        lowest(CHECKPOINTS, EVERY)
        practice_answer.kept_usable(CHECKPOINTS, KEEP)
        self.assertEqual(CHECKPOINTS, checkpoints)
        self.assertEqual(len(CHECKPOINTS), 10, "run deletes from its own list, never from the one it was given")


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its kept_usable replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def kept_usable(on_disk, keep):")
        end = starter.index('if __name__ == "__main__":')
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    def version(self, test, rest=None):
        """A kept_usable that collects the checkpoints for which `test` holds, and goes on with `rest`."""
        rest = rest or '''    best = sorted(usable, key=lambda checkpoint: (checkpoint["loss"], checkpoint["step"]))[:keep]
    steps = set()
    for checkpoint in best:
        steps.add(checkpoint["step"])
    if on_disk:
        steps.add(on_disk[-1]["step"])
    return sorted(steps)'''
        return f'''def kept_usable(on_disk, keep):
    usable = []
    for checkpoint in on_disk:
        if {test}:
            usable.append(checkpoint)
{rest}'''

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: step 4000 has no loss to be ranked by, so even with room for five it is deleted, and the four others stay; got the steps: 1000 2000 3000 4000 5000\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_a_version_that_compares_a_loss_with_nan(self):
        self.assertTrue(self.first_line_of(self.version('checkpoint["loss"] != NAN')).startswith("NOT OK: step 4000 has no loss to be ranked by"))
        self.assertNotEqual(NAN, NAN, "a value that is not a number is not equal to anything, itself included, so that test is true for every loss")

    def test_starter_check_catches_a_version_that_ranks_a_failed_evaluation_last(self):
        last = '''def kept_usable(on_disk, keep):
    best = sorted(on_disk, key=lambda checkpoint: (math.isnan(checkpoint["loss"]), checkpoint["step"] if math.isnan(checkpoint["loss"]) else checkpoint["loss"], checkpoint["step"]))[:keep]
    steps = set()
    for checkpoint in best:
        steps.add(checkpoint["step"])
    if on_disk:
        steps.add(on_disk[-1]["step"])
    return sorted(steps)'''
        self.assertEqual(self.first_line_of(last), "NOT OK: step 4000 has no loss to be ranked by, so even with room for five it is deleted, and the four others stay; got the steps: 1000 2000 3000 4000 5000")

    def test_starter_check_catches_a_version_that_keeps_the_highest_losses(self):
        highest = self.version('not math.isnan(checkpoint["loss"])').replace('checkpoint["step"]))[:keep]', 'checkpoint["step"]))[-keep:]')
        self.assertEqual(self.first_line_of(highest), "NOT OK: with room for two, the lowest losses are at steps 2000 and 3000, and step 5000 is the latest; got the steps: 1000 5000")

    def test_starter_check_catches_a_version_that_drops_the_latest_one_when_its_evaluation_failed(self):
        dropped = self.version('not math.isnan(checkpoint["loss"])', "    return kept(usable, keep)")
        self.assertEqual(self.first_line_of(dropped), "NOT OK: with room for one, the best checkpoint so far and the latest one stay after every save, also after the evaluation that failed: 1000, 2000, 2000 3000, 2000 4000, 2000 5000; got: 1000, 2000, 2000 3000, 2000 3000, 2000 5000")

    def test_starter_check_catches_a_version_that_also_keeps_the_latest_usable_one(self):
        both = self.version('not math.isnan(checkpoint["loss"])', '''    steps = set(kept(usable, keep))
    if on_disk:
        steps.add(on_disk[-1]["step"])
    return sorted(steps)''')
        self.assertTrue(self.first_line_of(both).endswith("got: 1000, 2000, 2000 3000, 2000 3000 4000, 2000 5000"))

    def test_starter_check_catches_a_version_that_reads_the_run_and_not_what_it_is_given(self):
        whole = self.version('not math.isnan(checkpoint["loss"])').replace("for checkpoint in on_disk:", "for checkpoint in RUN:")
        self.assertTrue(self.first_line_of(whole).endswith("got: 1000 2000, 2000, 2000 3000, 2000 4000, 2000 5000"))

    def test_a_version_that_tests_whether_a_loss_equals_itself_also_prints_the_expected_output(self):
        other = self.version('checkpoint["loss"] == checkpoint["loss"]')
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_a_loss_that_is_not_a_number_is_neither_below_nor_above_any_other(self):
        self.assertTrue(math.isnan(NAN))
        self.assertFalse(math.isnan(1.07) or math.isnan(float("inf")))
        self.assertEqual((NAN < 1.0, NAN > 1.0, NAN == 1.0, NAN == NAN, NAN != NAN), (False, False, False, False, True))
        self.assertEqual(min([1.2, NAN, 0.9]), 0.9)
        self.assertTrue(math.isnan(min([NAN, 1.2, 0.9])), "the same three values in another order: the lowest one is not found")
        # What a sort does with such a value depends on where it happens to stand, so no
        # single result is pinned here: only that some order of the practice run goes wrong.
        usable_best = practice_answer.kept_usable(practice_answer.RUN, 2)[:2]
        wrong = 0
        for order in itertools.permutations(practice_answer.RUN):
            best = sorted(order, key=lambda checkpoint: (checkpoint["loss"], checkpoint["step"]))[:2]
            wrong += 1 if sorted(steps_of(best)) != usable_best else 0
        self.assertGreater(wrong, 0, "in some order of these five checkpoints, a plain sort does not put the two lowest losses first")
        self.assertEqual(kept(TIED + [{"step": 600, "loss": float("inf")}, {"step": 700, "loss": 2.0}], 6), [100, 200, 300, 400, 500, 700],
                         "an infinite loss is a number: it is ranked, and it is ranked last")

    def test_answer_ranks_only_the_checkpoints_whose_loss_is_a_number(self):
        usable, failed = practice_answer.kept_usable, practice_answer.RUN
        self.assertEqual(steps_of(failed), [1000, 2000, 3000, 4000, 5000])
        self.assertEqual([checkpoint["loss"] for checkpoint in failed if not math.isnan(checkpoint["loss"])], [1.2, 1.0, 1.1, 1.15])
        self.assertTrue(math.isnan(failed[3]["loss"]) and math.isnan(practice_answer.NAN))
        self.assertEqual(practice_answer.KEEP, 2)
        self.assertEqual(usable(failed, 2), [2000, 3000, 5000])
        self.assertEqual(usable(failed, 1), [2000, 5000])
        self.assertEqual(usable(failed, 3), [2000, 3000, 5000], "the latest one is also the third best")
        self.assertEqual(usable(failed, 5), [1000, 2000, 3000, 5000])
        self.assertEqual(usable(failed[:4], 1), [2000, 4000], "the latest stays, also when its evaluation failed")
        self.assertEqual(usable(failed[:4], 2), [2000, 3000, 4000])
        self.assertEqual(usable(failed[3:4], 3), [4000])
        self.assertEqual(usable([], 3), [])
        nothing = [{"step": step, "loss": NAN} for step in (10, 20, 30)]
        self.assertEqual(usable(nothing, 2), [30], "when no evaluation worked, the latest checkpoint is all that stays")
        for count in range(6):
            for keep in (1, 2, 3, 6):
                self.assertEqual(usable(failed[:count], keep), best_and_latest(failed[:count], keep), (count, keep))
        for order in itertools.permutations(failed):
            self.assertEqual(usable(list(order), 2), sorted({2000, 3000, order[-1]["step"]}), "wherever the failed one stands")
        for keep in (1, 3, 10):
            self.assertEqual(usable(CHECKPOINTS, keep), kept(CHECKPOINTS, keep), "with a loss for every checkpoint, the worked function")
            self.assertEqual(usable(TIED, keep), kept(TIED, keep))
            self.assertEqual(practice_answer.kept(CHECKPOINTS, keep), kept(CHECKPOINTS, keep), "the practice file has the worked function unchanged")
        for keep in (0, -2):
            with self.assertRaisesRegex(ValueError, rf"keep is {keep}: there must be room for one checkpoint at least"):
                usable(failed, keep)
        self.assertEqual(practice_answer.shown([2000, 5000]), "2000 5000")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        first = "import math"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(starter, first, "def kept_usable(on_disk, keep):"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(starter, 'if __name__ == "__main__":'))
        self.assertEqual(segment(starter, "def kept(on_disk, keep):", "def shown(steps):"), segment(text, "def kept(on_disk, keep):", "def run("), "the practice has the worked function")
        self.assertEqual(segment(starter, "def shown(steps):", "def kept_usable("), segment(text, "def shown(steps):", 'if __name__ == "__main__":'), "and its helper, unchanged")


def whole(value):
    """A whole number as JavaScript reads it from JSON: 3.0 is the whole number 3."""
    return int(value)


def derive_trace(data=None):
    """Everything the animation shows, from the real functions: the
    checkpoints, what is on disk after every save as shipped and with the
    rule, the best checkpoint of the run and the best one left either way,
    the save at which the two rules part, and the practice variation. Of the
    lesson's own checkpoints, or of any input of the same fields, its whole
    numbers read as JavaScript reads them and null in the practice for a
    loss that is not a number."""
    if data is None:
        keep, checkpoints, practice_keep, failed = KEEP, CHECKPOINTS, practice_answer.KEEP, practice_answer.RUN
    else:
        keep, practice_keep = whole(data["keep"]), whole(data["practice"]["keep"])
        checkpoints = [{"step": whole(checkpoint["step"]), "loss": checkpoint["loss"]} for checkpoint in data["checkpoints"]]
        failed = [{"step": whole(checkpoint["step"]), "loss": NAN if checkpoint["loss"] is None else checkpoint["loss"]} for checkpoint in data["practice"]["run"]]
    every = steps_of(checkpoints)
    old, new = run(checkpoints, keep, kept_shipped), run(checkpoints, keep, kept)
    return {
        "keep": keep,
        "checkpoints": [{"step": checkpoint["step"], "loss": checkpoint["loss"]} for checkpoint in checkpoints],
        "shipped": old,
        "rule": new,
        "best": lowest(checkpoints, every),
        "leftShipped": lowest(checkpoints, old[-1]),
        "leftRule": lowest(checkpoints, new[-1]),
        "partedAt": next((every[place] for place in range(len(every)) if old[place] != new[place]), None),
        "practice": {
            "keep": practice_keep,
            "failed": [checkpoint["step"] for checkpoint in failed if math.isnan(checkpoint["loss"])],
            "kept": practice_answer.kept_usable(failed, practice_keep),
            "roomy": practice_answer.kept_usable(failed, len(failed)),
        },
    }


# The limits of the figure (bestCheckpointsModel.js), mirrored in its order: the model refuses, with the first limit an
# input breaks, any checkpoints whose steps it cannot tell truthfully or whose picture it cannot hold.
PREFIX = "these checkpoints cannot be drawn truthfully: "
FIELDS = ["keep", "checkpoints", "practice"]
FEWEST = 8
MOST = 10
MOST_STEP = 99999999
TURN = 3
PART = 6
LONGEST_LINE = 133
PACE = 60
DURATION = {"intro": 4.0, "falling": 5.0, "turning": 4.6, "parting": 5.0, "rising": 4.6, "totals": 4.6, "practice": 4.6}
LIMITS = ["fields", "keep", "checkpoints", "checkpoint", "step", "steps", "loss", "practice", "practice run", "practice steps", "practice losses", "practice keep",
          "turn", "fall", "rise", "parted", "deleted", "practice kept", "line"]
FURTHER_CAPTIONS = [
    [
        "A fine-tuning run saves a checkpoint after each of its 9 evaluations, and deletes old ones to save disk.",
        "The loss falls from 1.48 to 1.18. As shipped the 3 latest checkpoints stay. The rule keeps the 3 lowest losses and the latest. So far those are the same: 500, 750 and 1000.",
        "From step 1000 on the loss rises. After step 1500 both rules still keep the same checkpoints: 1000, 1250 and 1500.",
        "After step 1750 they part. As shipped, step 1000 is deleted: the lowest loss of the run. The rule keeps 1000, 1250 and 1500, and 1750 as the latest.",
        "The loss keeps rising. As shipped the disk follows it: 1750, 2000 and 2250. With the rule only the latest checkpoint changes.",
        "At the end the lowest loss on disk is 1.27 as shipped, and 1.18 with the rule. The rule has 4 checkpoints on disk, where 3 were.",
        "Practice variation: an evaluation fails, and its loss is not a number. With only the usable losses ranked and room for 2, steps 500, 750 and 1250 stay.",
    ],
    [
        "A fine-tuning run saves a checkpoint after each of its 8 evaluations, and deletes old ones to save disk.",
        "The loss falls from 1.97 to 1.19. As shipped the 3 latest checkpoints stay. The rule keeps the 3 lowest losses and the latest. So far those are the same: 4000, 6000 and 8000.",
        "From step 8000 on the loss rises. After step 12000 both rules still keep the same checkpoints: 8000, 10000 and 12000.",
        "After step 14000 they part. As shipped, step 8000 is deleted: the lowest loss of the run. The rule keeps 8000, 10000 and 12000, and 14000 as the latest.",
        "The loss keeps rising. As shipped the disk follows it: 12000, 14000 and 16000. With the rule only the latest checkpoint changes.",
        "At the end the lowest loss on disk is 1.30 as shipped, and 1.19 with the rule. The rule has 4 checkpoints on disk, where 3 were.",
        "Practice variation: an evaluation fails, and its loss is not a number. With only the usable losses ranked and room for 3, steps 4000, 8000, 10000 and 12000 stay.",
    ],
]


def keyed(value, keys):
    """A mapping of exactly these keys, as JSON reads an object."""
    return isinstance(value, dict) and len(value) == len(keys) and all(key in value for key in keys)


def is_number(value):
    """A number, as JavaScript reads it from JSON: a bool is no number."""
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def is_whole(value, least=1, most=None):
    """A whole number from `least` (to `most`), as JavaScript reads it from JSON: 3.0 is the whole number 3, and a
    number too large for a double is Infinity, which is no whole number."""
    if not is_number(value):
        return False
    try:
        number = float(value)
    except OverflowError:
        return False
    return number.is_integer() and number >= least and (most is None or number <= most)


def two(loss):
    """A loss as the figure writes it, with two decimals."""
    return f"{loss:.2f}"


def joined(values):
    """Values joined as the captions join them: with commas, and the last with and."""
    words = [str(value) for value in values]
    return "".join(words) if len(words) < 2 else f"{', '.join(words[:-1])} and {words[-1]}"


def practice_line(practice):
    """The line of the practice at the foot, as the figure writes it."""
    return (f"practice: step {' '.join(str(step) for step in practice['failed'])} has a loss that is not a number. "
            f"With room for {practice['keep']}, steps {' '.join(str(step) for step in practice['kept'])} stay")


def captions_of(trace):
    """The figure's seven captions of a trace, with the seconds each is on show, as buildTimeline writes them."""
    checkpoints, keep, shipped, rule, best, practice = trace["checkpoints"], trace["keep"], trace["shipped"], trace["rule"], trace["best"], trace["practice"]
    every = [checkpoint["step"] for checkpoint in checkpoints]
    turn, parted, last = every.index(best["step"]), every.index(trace["partedAt"]), len(checkpoints) - 1
    texts = [
        ("intro", f"A fine-tuning run saves a checkpoint after each of its {len(checkpoints)} evaluations, and deletes old ones to save disk."),
        ("falling", f"The loss falls from {two(checkpoints[0]['loss'])} to {two(best['loss'])}. As shipped the {keep} latest checkpoints stay. "
                    f"The rule keeps the {keep} lowest losses and the latest. So far those are the same: {joined(rule[turn])}."),
        ("turning", f"From step {best['step']} on the loss rises. After step {every[parted - 1]} both rules still keep the same checkpoints: {joined(rule[parted - 1])}."),
        ("parting", f"After step {trace['partedAt']} they part. As shipped, step {best['step']} is deleted: the lowest loss of the run. "
                    f"The rule keeps {joined(rule[parted][:-1])}, and {trace['partedAt']} as the latest."),
        ("rising", f"The loss keeps rising. As shipped the disk follows it: {joined(shipped[last])}. With the rule only the latest checkpoint changes."),
        ("totals", f"At the end the lowest loss on disk is {two(trace['leftShipped']['loss'])} as shipped, and {two(trace['leftRule']['loss'])} with the rule. "
                   f"The rule has {len(rule[last])} checkpoints on disk, where {len(shipped[last])} were."),
        ("practice", f"Practice variation: an evaluation fails, and its loss is not a number. With only the usable losses ranked and room for {practice['keep']}, "
                     f"steps {joined(practice['kept'])} stay."),
    ]
    return [(kind, DURATION[kind], text) for kind, text in texts]


def first_broken(data):
    """The key of the first limit an input breaks, in the model's order, or None when the figure draws it."""
    if not keyed(data, FIELDS):
        return "fields"
    keep, checkpoints, practice = data["keep"], data["checkpoints"], data["practice"]
    if not is_whole(keep):
        return "keep"
    if not (isinstance(checkpoints, list) and FEWEST <= len(checkpoints) <= MOST):
        return "checkpoints"
    if not all(keyed(checkpoint, ["step", "loss"]) for checkpoint in checkpoints):
        return "checkpoint"
    if not all(is_whole(checkpoint["step"], 1, MOST_STEP) for checkpoint in checkpoints):
        return "step"
    steps = [whole(checkpoint["step"]) for checkpoint in checkpoints]
    apart = steps[1] - steps[0]
    if not (apart > 0 and all(step == steps[0] + place * apart for place, step in enumerate(steps))):
        return "steps"
    if not all(is_number(checkpoint["loss"]) and 1 <= checkpoint["loss"] <= 2 and round(checkpoint["loss"] * 100) / 100 == checkpoint["loss"] for checkpoint in checkpoints):
        return "loss"
    if not keyed(practice, ["keep", "run"]):
        return "practice"
    practice_run = practice["run"]
    if not (isinstance(practice_run, list) and all(keyed(checkpoint, ["step", "loss"]) for checkpoint in practice_run)):
        return "practice run"
    practice_steps = [checkpoint["step"] for checkpoint in practice_run]
    if not all(is_whole(step, 1, MOST_STEP) and (place == 0 or step > practice_steps[place - 1]) for place, step in enumerate(practice_steps)):
        return "practice steps"
    losses = [checkpoint["loss"] for checkpoint in practice_run]
    if not (all(loss is None or is_number(loss) for loss in losses) and sum(1 for loss in losses if loss is None) == 1):
        return "practice losses"
    if not (is_whole(practice["keep"]) and practice["keep"] <= len(practice_run)):
        return "practice keep"
    trace = derive_trace(data)
    every = [checkpoint["step"] for checkpoint in trace["checkpoints"]]
    losses = [checkpoint["loss"] for checkpoint in trace["checkpoints"]]
    if every.index(trace["best"]["step"]) != TURN:
        return "turn"
    if any(losses[place] >= losses[place - 1] for place in range(1, TURN + 1)):
        return "fall"
    if any(losses[place] <= losses[place - 1] for place in range(TURN + 1, len(losses))):
        return "rise"
    if trace["partedAt"] is None or every.index(trace["partedAt"]) != PART:
        return "parted"
    if trace["best"]["step"] in trace["shipped"][PART]:
        return "deleted"
    if len(trace["practice"]["kept"]) < 2:
        return "practice kept"
    if len(practice_line(trace["practice"])) > LONGEST_LINE:
        return "line"
    return None


def limits_broken(data):
    """The key of the first limit an input breaks, which the model refuses it at, in a list; empty when it is drawn."""
    key = first_broken(data)
    return [key] if key else []


GONE = "@gone@"
# Inputs at the edges of the limits: the same list, under the same names, as the node suite's. Each is the lesson's
# run, the shallow run or the steep one with changes, a path and a value each (GONE takes the name away), or
# a whole input. Each is drawn (key None), or refused at the first limit it breaks.
LIMIT_CASES = json.loads(r"""[
  {"name": "an input with a further field", "base": "lesson", "changes": [[["note"], "nightly"]], "key": "fields"},
  {"name": "an input without its practice", "base": "lesson", "changes": [[["practice"], "@gone@"]], "key": "fields"},
  {"name": "an input whose checkpoints are named saves", "base": "lesson", "changes": [[["saves"], [{"step": 1000, "loss": 1.92}, {"step": 2000, "loss": 1.41}, {"step": 3000, "loss": 1.18}, {"step": 4000, "loss": 1.07}, {"step": 5000, "loss": 1.11}, {"step": 6000, "loss": 1.16}, {"step": 7000, "loss": 1.24}, {"step": 8000, "loss": 1.31}, {"step": 9000, "loss": 1.42}, {"step": 10000, "loss": 1.55}]], [["checkpoints"], "@gone@"]], "key": "fields"},
  {"name": "a list for an input", "base": null, "input": [3, [{"step": 1000, "loss": 1.92}, {"step": 2000, "loss": 1.41}, {"step": 3000, "loss": 1.18}, {"step": 4000, "loss": 1.07}, {"step": 5000, "loss": 1.11}, {"step": 6000, "loss": 1.16}, {"step": 7000, "loss": 1.24}, {"step": 8000, "loss": 1.31}, {"step": 9000, "loss": 1.42}, {"step": 10000, "loss": 1.55}], {"keep": 2, "run": [{"step": 1000, "loss": 1.2}, {"step": 2000, "loss": 1.0}, {"step": 3000, "loss": 1.1}, {"step": 4000, "loss": null}, {"step": 5000, "loss": 1.15}]}], "key": "fields"},
  {"name": "null for an input", "base": null, "input": null, "key": "fields"},
  {"name": "a text for an input", "base": null, "input": "checkpoints.json", "key": "fields"},
  {"name": "an empty object for an input", "base": null, "input": {}, "key": "fields"},
  {"name": "a keep of 0, which the functions refuse", "base": "lesson", "changes": [[["keep"], 0]], "key": "keep"},
  {"name": "a keep of -3", "base": "lesson", "changes": [[["keep"], -3]], "key": "keep"},
  {"name": "a keep of 2.5", "base": "lesson", "changes": [[["keep"], 2.5]], "key": "keep"},
  {"name": "a keep of true, which Python counts as 1", "base": "lesson", "changes": [[["keep"], true]], "key": "keep"},
  {"name": "a keep given as text", "base": "lesson", "changes": [[["keep"], "3"]], "key": "keep"},
  {"name": "a keep of null", "base": "lesson", "changes": [[["keep"], null]], "key": "keep"},
  {"name": "a keep of 3.0, which JSON reads as 3", "base": "lesson", "changes": [[["keep"], 3.0]], "key": null},
  {"name": "a keep of 1, where the rules part after the fifth save", "base": "lesson", "changes": [[["keep"], 1]], "key": "parted"},
  {"name": "a keep of 2, where the rules part after the sixth save", "base": "lesson", "changes": [[["keep"], 2]], "key": "parted"},
  {"name": "a keep of 4, where as shipped the best is still on disk where the rules part", "base": "lesson", "changes": [[["keep"], 4]], "key": "deleted"},
  {"name": "a keep of 5, where the rules part after the eighth save", "base": "lesson", "changes": [[["keep"], 5]], "key": "parted"},
  {"name": "a keep of 10, where the rules never part", "base": "lesson", "changes": [[["keep"], 10]], "key": "parted"},
  {"name": "a keep of 1e300, where the rules never part", "base": "lesson", "changes": [[["keep"], 1e+300]], "key": "parted"},
  {"name": "seven checkpoints, one too few", "base": "lesson", "changes": [[["checkpoints"], [{"step": 1000, "loss": 1.92}, {"step": 2000, "loss": 1.41}, {"step": 3000, "loss": 1.18}, {"step": 4000, "loss": 1.07}, {"step": 5000, "loss": 1.11}, {"step": 6000, "loss": 1.16}, {"step": 7000, "loss": 1.24}]]], "key": "checkpoints"},
  {"name": "eight checkpoints, the fewest there can be", "base": "lesson", "changes": [[["checkpoints"], [{"step": 1000, "loss": 1.92}, {"step": 2000, "loss": 1.41}, {"step": 3000, "loss": 1.18}, {"step": 4000, "loss": 1.07}, {"step": 5000, "loss": 1.11}, {"step": 6000, "loss": 1.16}, {"step": 7000, "loss": 1.24}, {"step": 8000, "loss": 1.31}]]], "key": null},
  {"name": "the lesson's ten checkpoints, the most there can be", "base": "lesson", "changes": [], "key": null},
  {"name": "eleven checkpoints, one too many", "base": "lesson", "changes": [[["checkpoints"], [{"step": 1000, "loss": 1.92}, {"step": 2000, "loss": 1.41}, {"step": 3000, "loss": 1.18}, {"step": 4000, "loss": 1.07}, {"step": 5000, "loss": 1.11}, {"step": 6000, "loss": 1.16}, {"step": 7000, "loss": 1.24}, {"step": 8000, "loss": 1.31}, {"step": 9000, "loss": 1.42}, {"step": 10000, "loss": 1.55}, {"step": 11000, "loss": 1.68}]]], "key": "checkpoints"},
  {"name": "no checkpoints", "base": "lesson", "changes": [[["checkpoints"], []]], "key": "checkpoints"},
  {"name": "checkpoints as an object", "base": "lesson", "changes": [[["checkpoints"], {"1000": 1.92}]], "key": "checkpoints"},
  {"name": "checkpoints as null", "base": "lesson", "changes": [[["checkpoints"], null]], "key": "checkpoints"},
  {"name": "one checkpoint", "base": "lesson", "changes": [[["checkpoints"], [{"step": 1000, "loss": 1.92}]]], "key": "checkpoints"},
  {"name": "checkpoints as a text of nine characters", "base": "lesson", "changes": [[["checkpoints"], "1.92 1.41"]], "key": "checkpoints"},
  {"name": "checkpoints as an object with a length of 8", "base": "lesson", "changes": [[["checkpoints"], {"length": 8}]], "key": "checkpoints"},
  {"name": "a checkpoint without its loss", "base": "lesson", "changes": [[["checkpoints", 4, "loss"], "@gone@"]], "key": "checkpoint"},
  {"name": "a checkpoint with a further field", "base": "lesson", "changes": [[["checkpoints", 4, "accuracy"], 0.71]], "key": "checkpoint"},
  {"name": "a checkpoint that is a list", "base": "lesson", "changes": [[["checkpoints", 4], [5000, 1.11]]], "key": "checkpoint"},
  {"name": "a checkpoint that is null", "base": "lesson", "changes": [[["checkpoints", 9], null]], "key": "checkpoint"},
  {"name": "a step of 0", "base": "lesson", "changes": [[["checkpoints", 0, "step"], 0]], "key": "step"},
  {"name": "a step of 1000.5", "base": "lesson", "changes": [[["checkpoints", 0, "step"], 1000.5]], "key": "step"},
  {"name": "a step given as text", "base": "lesson", "changes": [[["checkpoints", 2, "step"], "3000"]], "key": "step"},
  {"name": "a step of true", "base": "lesson", "changes": [[["checkpoints", 0, "step"], true]], "key": "step"},
  {"name": "a step of 100000000, nine digits", "base": "lesson", "changes": [[["checkpoints", 9, "step"], 100000000]], "key": "step"},
  {"name": "a step of 1000.0, which JSON reads as 1000", "base": "lesson", "changes": [[["checkpoints", 0, "step"], 1000.0]], "key": null},
  {"name": "steps of eight digits, the largest there can be", "base": "lesson", "changes": [[["checkpoints"], [{"step": 99999990, "loss": 1.92}, {"step": 99999991, "loss": 1.41}, {"step": 99999992, "loss": 1.18}, {"step": 99999993, "loss": 1.07}, {"step": 99999994, "loss": 1.11}, {"step": 99999995, "loss": 1.16}, {"step": 99999996, "loss": 1.24}, {"step": 99999997, "loss": 1.31}, {"step": 99999998, "loss": 1.42}, {"step": 99999999, "loss": 1.55}]]], "key": null},
  {"name": "steps from 1 that rise by 1, the smallest there can be", "base": "lesson", "changes": [[["checkpoints"], [{"step": 1, "loss": 1.92}, {"step": 2, "loss": 1.41}, {"step": 3, "loss": 1.18}, {"step": 4, "loss": 1.07}, {"step": 5, "loss": 1.11}, {"step": 6, "loss": 1.16}, {"step": 7, "loss": 1.24}, {"step": 8, "loss": 1.31}, {"step": 9, "loss": 1.42}, {"step": 10, "loss": 1.55}]]], "key": null},
  {"name": "steps that do not rise evenly", "base": "lesson", "changes": [[["checkpoints", 9, "step"], 12000]], "key": "steps"},
  {"name": "steps that fall", "base": "lesson", "changes": [[["checkpoints"], [{"step": 10000, "loss": 1.92}, {"step": 9000, "loss": 1.41}, {"step": 8000, "loss": 1.18}, {"step": 7000, "loss": 1.07}, {"step": 6000, "loss": 1.11}, {"step": 5000, "loss": 1.16}, {"step": 4000, "loss": 1.24}, {"step": 3000, "loss": 1.31}, {"step": 2000, "loss": 1.42}, {"step": 1000, "loss": 1.55}]]], "key": "steps"},
  {"name": "two checkpoints at the same step", "base": "lesson", "changes": [[["checkpoints", 1, "step"], 1000]], "key": "steps"},
  {"name": "steps that rise by the same amount but for the last", "base": "steep", "changes": [[["checkpoints", 7, "step"], 16001]], "key": "steps"},
  {"name": "a loss of 0.98, below the chart", "base": "lesson", "changes": [[["checkpoints", 3, "loss"], 0.98]], "key": "loss"},
  {"name": "a loss of 2.01, above the chart", "base": "lesson", "changes": [[["checkpoints", 0, "loss"], 2.01]], "key": "loss"},
  {"name": "a loss of 1.075, with three decimals", "base": "lesson", "changes": [[["checkpoints", 3, "loss"], 1.075]], "key": "loss"},
  {"name": "a loss of 1.125, which Python and JavaScript would round apart", "base": "lesson", "changes": [[["checkpoints", 3, "loss"], 1.125]], "key": "loss"},
  {"name": "a loss of 1.0000000000000002", "base": "lesson", "changes": [[["checkpoints", 3, "loss"], 1.0000000000000002]], "key": "loss"},
  {"name": "a loss given as text", "base": "lesson", "changes": [[["checkpoints", 5, "loss"], "1.16"]], "key": "loss"},
  {"name": "a loss of null", "base": "lesson", "changes": [[["checkpoints", 5, "loss"], null]], "key": "loss"},
  {"name": "a loss of true", "base": "lesson", "changes": [[["checkpoints", 5, "loss"], true]], "key": "loss"},
  {"name": "a loss of 2, the top of the chart", "base": "lesson", "changes": [[["checkpoints", 0, "loss"], 2]], "key": null},
  {"name": "a lowest loss of 1, the foot of the chart", "base": "lesson", "changes": [[["checkpoints", 3, "loss"], 1]], "key": null},
  {"name": "a loss of 1.1, written with one decimal", "base": "lesson", "changes": [[["checkpoints", 4, "loss"], 1.1]], "key": null},
  {"name": "a practice without its keep", "base": "lesson", "changes": [[["practice", "keep"], "@gone@"]], "key": "practice"},
  {"name": "a practice with a further field", "base": "lesson", "changes": [[["practice", "note"], "failed"]], "key": "practice"},
  {"name": "a practice that is null", "base": "lesson", "changes": [[["practice"], null]], "key": "practice"},
  {"name": "a practice that is a list", "base": "lesson", "changes": [[["practice"], [2, [{"step": 1000, "loss": 1.2}, {"step": 2000, "loss": 1.0}, {"step": 3000, "loss": 1.1}, {"step": 4000, "loss": null}, {"step": 5000, "loss": 1.15}]]]], "key": "practice"},
  {"name": "a practice run that is an object", "base": "lesson", "changes": [[["practice", "run"], {"1000": 1.2}]], "key": "practice run"},
  {"name": "a practice run that is null", "base": "lesson", "changes": [[["practice", "run"], null]], "key": "practice run"},
  {"name": "a practice checkpoint without its step", "base": "lesson", "changes": [[["practice", "run", 1, "step"], "@gone@"]], "key": "practice run"},
  {"name": "a practice checkpoint that is a number", "base": "lesson", "changes": [[["practice", "run", 1], 2000]], "key": "practice run"},
  {"name": "practice steps that fall", "base": "lesson", "changes": [[["practice", "run"], [{"step": 5000, "loss": 1.2}, {"step": 4000, "loss": 1.0}, {"step": 3000, "loss": 1.1}, {"step": 2000, "loss": null}, {"step": 1000, "loss": 1.15}]]], "key": "practice steps"},
  {"name": "two practice checkpoints at the same step", "base": "lesson", "changes": [[["practice", "run", 2, "step"], 2000]], "key": "practice steps"},
  {"name": "a practice step of 2.5", "base": "lesson", "changes": [[["practice", "run", 0, "step"], 2.5]], "key": "practice steps"},
  {"name": "a practice step of nine digits", "base": "lesson", "changes": [[["practice", "run", 4, "step"], 100000000]], "key": "practice steps"},
  {"name": "a practice step given as text", "base": "lesson", "changes": [[["practice", "run", 0, "step"], "1000"]], "key": "practice steps"},
  {"name": "practice steps that rise unevenly, as a run may save", "base": "lesson", "changes": [[["practice", "run", 2, "step"], 3500]], "key": null},
  {"name": "a practice with no failed evaluation", "base": "lesson", "changes": [[["practice", "run", 3, "loss"], 1.3]], "key": "practice losses"},
  {"name": "a practice with two failed evaluations", "base": "lesson", "changes": [[["practice", "run", 1, "loss"], null]], "key": "practice losses"},
  {"name": "a practice loss given as text", "base": "lesson", "changes": [[["practice", "run", 0, "loss"], "1.2"]], "key": "practice losses"},
  {"name": "a practice loss of true", "base": "lesson", "changes": [[["practice", "run", 0, "loss"], true]], "key": "practice losses"},
  {"name": "an empty practice run", "base": "lesson", "changes": [[["practice", "run"], []]], "key": "practice losses"},
  {"name": "a practice loss of 0.5, below any loss of the chart, which the practice does not draw", "base": "lesson", "changes": [[["practice", "run", 0, "loss"], 0.5]], "key": null},
  {"name": "a practice keep of 0", "base": "lesson", "changes": [[["practice", "keep"], 0]], "key": "practice keep"},
  {"name": "a practice keep of 6, more than the five checkpoints of its run", "base": "lesson", "changes": [[["practice", "keep"], 6]], "key": "practice keep"},
  {"name": "a practice keep of 2.5", "base": "lesson", "changes": [[["practice", "keep"], 2.5]], "key": "practice keep"},
  {"name": "a practice keep of true", "base": "lesson", "changes": [[["practice", "keep"], true]], "key": "practice keep"},
  {"name": "a practice keep given as text", "base": "lesson", "changes": [[["practice", "keep"], "2"]], "key": "practice keep"},
  {"name": "a practice keep of 5, every checkpoint of its run", "base": "lesson", "changes": [[["practice", "keep"], 5]], "key": null},
  {"name": "a practice keep of 2.0, which JSON reads as 2", "base": "lesson", "changes": [[["practice", "keep"], 2.0]], "key": null},
  {"name": "the lowest loss at the third checkpoint", "base": "lesson", "changes": [[["checkpoints", 3, "loss"], 1.2]], "key": "turn"},
  {"name": "the lowest loss at the fifth checkpoint", "base": "lesson", "changes": [[["checkpoints", 4, "loss"], 1.05]], "key": "turn"},
  {"name": "a lowest loss given twice, at the third and the fourth checkpoint", "base": "lesson", "changes": [[["checkpoints", 2, "loss"], 1.07]], "key": "turn"},
  {"name": "a lowest loss given twice, at the fourth and the fifth checkpoint", "base": "lesson", "changes": [[["checkpoints", 4, "loss"], 1.07]], "key": "rise"},
  {"name": "a loss that rises at the second save", "base": "lesson", "changes": [[["checkpoints", 1, "loss"], 1.95]], "key": "fall"},
  {"name": "a loss that holds at the third save", "base": "lesson", "changes": [[["checkpoints", 2, "loss"], 1.41]], "key": "fall"},
  {"name": "a loss that rises at the third save and falls to the lowest at the fourth", "base": "lesson", "changes": [[["checkpoints", 2, "loss"], 1.5]], "key": "fall"},
  {"name": "a loss that falls again at the ninth save", "base": "lesson", "changes": [[["checkpoints", 8, "loss"], 1.28]], "key": "rise"},
  {"name": "a loss that holds at the tenth save", "base": "lesson", "changes": [[["checkpoints", 9, "loss"], 1.42]], "key": "rise"},
  {"name": "a fifth loss above the second, where the rules part after the fifth save", "base": "lesson", "changes": [[["checkpoints", 0, "loss"], 1.92], [["checkpoints", 1, "loss"], 1.41], [["checkpoints", 2, "loss"], 1.18], [["checkpoints", 3, "loss"], 1.07], [["checkpoints", 4, "loss"], 1.45], [["checkpoints", 5, "loss"], 1.5], [["checkpoints", 6, "loss"], 1.55], [["checkpoints", 7, "loss"], 1.6], [["checkpoints", 8, "loss"], 1.65], [["checkpoints", 9, "loss"], 1.7]], "key": "parted"},
  {"name": "a sixth loss above the third, where the rules part after the sixth save", "base": "lesson", "changes": [[["checkpoints", 5, "loss"], 1.2]], "key": "parted"},
  {"name": "a sixth loss equal to the third, which the earlier step wins", "base": "lesson", "changes": [[["checkpoints", 5, "loss"], 1.18]], "key": "parted"},
  {"name": "a sixth loss just under the third", "base": "lesson", "changes": [[["checkpoints", 5, "loss"], 1.17]], "key": null},
  {"name": "a fifth loss just under the second", "base": "shallow", "changes": [[["checkpoints", 4, "loss"], 1.2], [["checkpoints", 5, "loss"], 1.21]], "key": null},
  {"name": "a keep of 5 with a seventh loss above the second", "base": "lesson", "changes": [[["checkpoints", 0, "loss"], 1.92], [["checkpoints", 1, "loss"], 1.41], [["checkpoints", 2, "loss"], 1.18], [["checkpoints", 3, "loss"], 1.07], [["checkpoints", 4, "loss"], 1.11], [["checkpoints", 5, "loss"], 1.16], [["checkpoints", 6, "loss"], 1.45], [["checkpoints", 7, "loss"], 1.5], [["checkpoints", 8, "loss"], 1.55], [["checkpoints", 9, "loss"], 1.6], [["keep"], 5]], "key": "deleted"},
  {"name": "a practice run of one failed checkpoint", "base": "lesson", "changes": [[["practice"], {"keep": 1, "run": [{"step": 1000, "loss": null}]}]], "key": "practice kept"},
  {"name": "room for 1 in a practice whose latest checkpoint is its best", "base": "lesson", "changes": [[["practice"], {"keep": 1, "run": [{"step": 1000, "loss": 1.2}, {"step": 2000, "loss": null}, {"step": 3000, "loss": 1.0}]}]], "key": "practice kept"},
  {"name": "room for 1 in the lesson's practice", "base": "lesson", "changes": [[["practice", "keep"], 1]], "key": null},
  {"name": "a practice run of two, the failed one and one that worked", "base": "lesson", "changes": [[["practice"], {"keep": 1, "run": [{"step": 1000, "loss": 1.3}, {"step": 2000, "loss": null}]}]], "key": null},
  {"name": "a line of the practice of 133 characters, the longest there can be", "base": null, "input": {"keep": 3, "checkpoints": [{"step": 1000, "loss": 1.92}, {"step": 2000, "loss": 1.41}, {"step": 3000, "loss": 1.18}, {"step": 4000, "loss": 1.07}, {"step": 5000, "loss": 1.11}, {"step": 6000, "loss": 1.16}, {"step": 7000, "loss": 1.24}, {"step": 8000, "loss": 1.31}, {"step": 9000, "loss": 1.42}, {"step": 10000, "loss": 1.55}], "practice": {"keep": 8, "run": [{"step": 9998, "loss": 1.0}, {"step": 9999, "loss": 1.01}, {"step": 10000, "loss": 1.02}, {"step": 10001, "loss": 1.03}, {"step": 10002, "loss": 1.04}, {"step": 10003, "loss": 1.05}, {"step": 10004, "loss": 1.06}, {"step": 10005, "loss": 1.07}, {"step": 10006, "loss": null}]}}, "key": null},
  {"name": "a line of the practice of 134 characters, past the margin", "base": null, "input": {"keep": 3, "checkpoints": [{"step": 1000, "loss": 1.92}, {"step": 2000, "loss": 1.41}, {"step": 3000, "loss": 1.18}, {"step": 4000, "loss": 1.07}, {"step": 5000, "loss": 1.11}, {"step": 6000, "loss": 1.16}, {"step": 7000, "loss": 1.24}, {"step": 8000, "loss": 1.31}, {"step": 9000, "loss": 1.42}, {"step": 10000, "loss": 1.55}], "practice": {"keep": 8, "run": [{"step": 9999, "loss": 1.0}, {"step": 10000, "loss": 1.01}, {"step": 10001, "loss": 1.02}, {"step": 10002, "loss": 1.03}, {"step": 10003, "loss": 1.04}, {"step": 10004, "loss": 1.05}, {"step": 10005, "loss": 1.06}, {"step": 10006, "loss": 1.07}, {"step": 10007, "loss": null}]}}, "key": "line"},
  {"name": "a further field and a keep of 0, refused at the fields first", "base": "lesson", "changes": [[["note"], "nightly"], [["keep"], 0]], "key": "fields"},
  {"name": "a keep of 0 and seven checkpoints, refused at the keep first", "base": "lesson", "changes": [[["keep"], 0], [["checkpoints"], [{"step": 1000, "loss": 1.92}, {"step": 2000, "loss": 1.41}, {"step": 3000, "loss": 1.18}, {"step": 4000, "loss": 1.07}, {"step": 5000, "loss": 1.11}, {"step": 6000, "loss": 1.16}, {"step": 7000, "loss": 1.24}]]], "key": "keep"},
  {"name": "eleven checkpoints, one without its loss, refused at their count first", "base": "lesson", "changes": [[["checkpoints"], [{"step": 1000, "loss": 1.92}, {"step": 2000, "loss": 1.41}, {"step": 3000, "loss": 1.18}, {"step": 4000, "loss": 1.07}, {"step": 5000, "loss": 1.11}, {"step": 6000, "loss": 1.16}, {"step": 7000, "loss": 1.24}, {"step": 8000, "loss": 1.31}, {"step": 9000, "loss": 1.42}, {"step": 10000, "loss": 1.55}, {"step": 11000}]]], "key": "checkpoints"},
  {"name": "a checkpoint without its loss and a step of 0, refused at the checkpoint first", "base": "lesson", "changes": [[["checkpoints", 4, "loss"], "@gone@"], [["checkpoints", 0, "step"], 0]], "key": "checkpoint"},
  {"name": "a step of 2.5 among steps that do not rise evenly, refused at the step first", "base": "lesson", "changes": [[["checkpoints", 9, "step"], 2.5]], "key": "step"},
  {"name": "steps that fall and a loss of 0.5, refused at the steps first", "base": "lesson", "changes": [[["checkpoints"], [{"step": 10000, "loss": 0.5}, {"step": 9000, "loss": 1.41}, {"step": 8000, "loss": 1.18}, {"step": 7000, "loss": 1.07}, {"step": 6000, "loss": 1.11}, {"step": 5000, "loss": 1.16}, {"step": 4000, "loss": 1.24}, {"step": 3000, "loss": 1.31}, {"step": 2000, "loss": 1.42}, {"step": 1000, "loss": 1.55}]]], "key": "steps"},
  {"name": "a loss of 2.5 and a practice without its keep, refused at the loss first", "base": "lesson", "changes": [[["checkpoints", 0, "loss"], 2.5], [["practice", "keep"], "@gone@"]], "key": "loss"},
  {"name": "a practice with a further field and its run null, refused at the practice first", "base": "lesson", "changes": [[["practice", "note"], "failed"], [["practice", "run"], null]], "key": "practice"},
  {"name": "a practice checkpoint without its loss in steps that fall, refused at the run first", "base": "lesson", "changes": [[["practice", "run"], [{"step": 5000, "loss": 1.2}, {"step": 4000, "loss": 1.0}, {"step": 3000, "loss": 1.1}, {"step": 2000, "loss": null}, {"step": 1}]]], "key": "practice run"},
  {"name": "practice steps that fall and no failed evaluation, refused at the steps first", "base": "lesson", "changes": [[["practice", "run"], [{"step": 5000, "loss": 1.2}, {"step": 4000, "loss": 1.0}, {"step": 3000, "loss": 1.1}, {"step": 2000, "loss": 1.3}, {"step": 1000, "loss": 1.15}]]], "key": "practice steps"},
  {"name": "two failed evaluations and a practice keep of 0, refused at the losses first", "base": "lesson", "changes": [[["practice", "run", 1, "loss"], null], [["practice", "keep"], 0]], "key": "practice losses"},
  {"name": "a practice keep of 0 and the lowest loss at the fifth checkpoint, refused at the keep first", "base": "lesson", "changes": [[["practice", "keep"], 0], [["checkpoints", 4, "loss"], 1.05]], "key": "practice keep"},
  {"name": "the lowest loss at the third checkpoint and a rise at the second save, refused at the turn first", "base": "lesson", "changes": [[["checkpoints", 1, "loss"], 1.95], [["checkpoints", 3, "loss"], 1.2]], "key": "turn"},
  {"name": "a rise at the second save and a fall at the ninth, refused at the fall first", "base": "lesson", "changes": [[["checkpoints", 1, "loss"], 1.95], [["checkpoints", 8, "loss"], 1.28]], "key": "fall"},
  {"name": "a fall at the ninth save with a keep of 2, refused at the rise first", "base": "lesson", "changes": [[["checkpoints", 8, "loss"], 1.28], [["keep"], 2]], "key": "rise"},
  {"name": "a keep of 5 that leaves the best on disk past the seventh save, refused at the parting first", "base": "lesson", "changes": [[["keep"], 5]], "key": "parted"},
  {"name": "a keep of 4 and a practice where one step stays, refused at the best first", "base": "lesson", "changes": [[["keep"], 4], [["practice", "keep"], 1], [["practice", "run"], [{"step": 1000, "loss": 1.2}, {"step": 2000, "loss": null}, {"step": 3000, "loss": 1.0}]]], "key": "deleted"},
  {"name": "the shallow run with a keep of 2", "base": "shallow", "changes": [[["keep"], 2]], "key": "parted"},
  {"name": "the steep run with its failed evaluation last", "base": "steep", "changes": [[["practice", "run", 2, "loss"], 1.4], [["practice", "run", 5, "loss"], null]], "key": null},
  {"name": "the steep run with ten checkpoints", "base": "steep", "changes": [[["checkpoints"], [{"step": 2000, "loss": 1.97}, {"step": 4000, "loss": 1.58}, {"step": 6000, "loss": 1.36}, {"step": 8000, "loss": 1.19}, {"step": 10000, "loss": 1.21}, {"step": 12000, "loss": 1.3}, {"step": 14000, "loss": 1.52}, {"step": 16000, "loss": 1.86}, {"step": 18000, "loss": 1.9}, {"step": 20000, "loss": 1.95}]]], "key": null},
  {"name": "the steep run falling again at its last save", "base": "steep", "changes": [[["checkpoints", 7, "loss"], 1.5]], "key": "rise"}
]""")


def input_of(case):
    """The input of an edge case: its base with its changes made, or its whole input."""
    if case["base"] is None:
        return copy.deepcopy(case["input"])
    lesson = json.loads((FIXTURES / "checkpoints.json").read_text(encoding="utf-8"))
    shallow, steep = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
    data = copy.deepcopy({"lesson": lesson, "shallow": shallow, "steep": steep}[case["base"]])
    for path, value in case["changes"]:
        holder = data
        for part in path[:-1]:
            holder = holder[part]
        if value == GONE:
            del holder[path[-1]]
        else:
            holder[path[-1]] = copy.deepcopy(value)
    return data


def limit_cases():
    """Each edge input with its name and the limits it is refused at: the first it breaks, or none."""
    return [(case["name"], input_of(case), [case["key"]] if case["key"] else []) for case in LIMIT_CASES]


class AnimationFixtures(unittest.TestCase):
    def test_checkpoints_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "checkpoints.json").read_text(encoding="utf-8"))
        run_of_practice = [{"step": checkpoint["step"], "loss": None if math.isnan(checkpoint["loss"]) else checkpoint["loss"]} for checkpoint in practice_answer.RUN]
        self.assertEqual(data, {"keep": KEEP, "checkpoints": CHECKPOINTS, "practice": {"keep": practice_answer.KEEP, "run": run_of_practice}})
        self.assertEqual([checkpoint["loss"] for checkpoint in data["practice"]["run"]].count(None), 1, "a loss that is not a number cannot stand in a JSON file: the fixture has null for it")

    def test_expected_trace_is_what_the_solution_does(self):
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), derive_trace())


PUBLISHED_CAPTIONS = [
    "A fine-tuning run saves a checkpoint after each of its 10 evaluations, and deletes old ones to save disk.",
    "The loss falls from 1.92 to 1.07. As shipped the 3 latest checkpoints stay. The rule keeps the 3 lowest losses and the latest. So far those are the same: 2000, 3000 and 4000.",
    "From step 4000 on the loss rises. After step 6000 both rules still keep the same checkpoints: 4000, 5000 and 6000.",
    "After step 7000 they part. As shipped, step 4000 is deleted: the lowest loss of the run. The rule keeps 4000, 5000 and 6000, and 7000 as the latest.",
    "The loss keeps rising. As shipped the disk follows it: 8000, 9000 and 10000. With the rule only the latest checkpoint changes.",
    "At the end the lowest loss on disk is 1.31 as shipped, and 1.07 with the rule. The rule has 4 checkpoints on disk, where 3 were.",
    "Practice variation: an evaluation fails, and its loss is not a number. With only the usable losses ranked and room for 2, steps 2000, 3000 and 5000 stay.",
]


def lowest_of(checkpoints, steps):
    """The checkpoint with the lowest loss among the steps, the earliest of two equal ones, found by looking at each."""
    return min((checkpoint for checkpoint in checkpoints if checkpoint["step"] in steps), key=lambda checkpoint: (checkpoint["loss"], checkpoint["step"]))


class FurtherInputs(unittest.TestCase):
    """After each rest the figure replays two further runs, and turns away any input it could not draw truthfully.
    These pin both further inputs to the lesson's functions, and the limits to their edges."""

    def claims_hold(self, data, trace, what):
        """What the captions say of an input, checked another way: the steps kept after every save found by taking the
        lowest loss again and again with every checkpoint at hand (lesson_support.py), the latest counted from the end
        as shipped, and the lowest losses found by looking at each checkpoint. The loss falls at each of the first four
        saves to the lowest of the run and rises at every save after it; the two rules keep the same checkpoints until
        the seventh save, where as shipped the best is deleted and the rule keeps what was on disk and the latest; after
        that, with the rule only the latest changes; at the end the rule has one checkpoint more on disk, the best among
        them; and in the practice one evaluation fails and two steps or more stay, the latest among them."""
        keep = whole(data["keep"])
        checkpoints = [{"step": whole(checkpoint["step"]), "loss": checkpoint["loss"]} for checkpoint in data["checkpoints"]]
        steps = steps_of(checkpoints)
        losses = [checkpoint["loss"] for checkpoint in checkpoints]
        shipped = [steps[:place + 1][-keep:] for place in range(len(steps))]
        rule = [best_and_latest(checkpoints[:place + 1], keep) for place in range(len(steps))]
        failed = [{"step": whole(checkpoint["step"]), "loss": NAN if checkpoint["loss"] is None else checkpoint["loss"]} for checkpoint in data["practice"]["run"]]
        practice_keep = whole(data["practice"]["keep"])
        best = lowest_of(checkpoints, steps)
        parted = next((place for place in range(len(steps)) if shipped[place] != rule[place]), None)
        self.assertEqual(trace, {
            "keep": keep, "checkpoints": checkpoints, "shipped": shipped, "rule": rule, "best": best,
            "leftShipped": lowest_of(checkpoints, shipped[-1]), "leftRule": lowest_of(checkpoints, rule[-1]), "partedAt": None if parted is None else steps[parted],
            "practice": {"keep": practice_keep, "failed": [checkpoint["step"] for checkpoint in failed if math.isnan(checkpoint["loss"])],
                         "kept": best_and_latest(failed, practice_keep), "roomy": best_and_latest(failed, len(failed))}}, what)
        self.assertEqual(steps.index(best["step"]), TURN, f"{what}: the lowest loss is the fourth")
        self.assertTrue(all(losses[place] < losses[place - 1] for place in range(1, TURN + 1)), f"{what}: the loss falls at every save to the lowest")
        self.assertTrue(all(losses[place] > losses[place - 1] for place in range(TURN + 1, len(losses))), f"{what}: and rises at every save after it")
        self.assertEqual((parted, shipped[:PART]), (PART, rule[:PART]), f"{what}: the rules keep the same checkpoints until the seventh save")
        self.assertTrue(best["step"] in shipped[PART - 1] and best["step"] not in shipped[PART], f"{what}: as shipped the best is deleted where they part")
        self.assertEqual(rule[PART], shipped[PART - 1] + [steps[PART]], f"{what}: the rule keeps what was on disk, and the latest")
        for place in range(PART + 1, len(steps)):
            self.assertEqual(rule[place], rule[PART][:-1] + [steps[place]], f"{what}: with the rule only the latest changes")
        self.assertEqual((len(rule[-1]), len(shipped[-1])), (keep + 1, keep), what)
        self.assertTrue(trace["leftShipped"]["loss"] > best["loss"] and trace["leftRule"] == best, f"{what}: as shipped the best is gone, and with the rule it is on disk")
        practice = trace["practice"]
        self.assertTrue(len(practice["failed"]) == 1 and len(practice["kept"]) >= 2 and failed[-1]["step"] in practice["kept"], f"{what}: one evaluation fails, and two steps or more stay")

    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        """After each rest the figure replays two further runs (alternate-inputs.json): a small adapter evaluated every
        250 steps, nine checkpoints whose loss hardly moves, falling from 1.48 to 1.18 at step 1000 and climbing back to
        1.49, so that as shipped step 1000 is deleted after the save at step 1750, and whose practice fails at its latest
        evaluation; then a longer run evaluated every 2000 steps, eight checkpoints whose loss falls steeply from 1.97
        to 1.19 at step 8000 and blows up to 1.86, so that step 8000 is deleted after the save at step 14000, and whose
        practice fails in the middle and keeps three. Each trace (alternate-traces.json) is what the real functions give
        with the checkpoints, and the captions say what was found."""
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        traces = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))
        self.assertEqual(len(inputs), 2)
        self.assertEqual([derive_trace(data) for data in inputs], traces)
        own = json.loads((FIXTURES / "checkpoints.json").read_text(encoding="utf-8"))
        self.assertEqual(derive_trace(own), derive_trace(), "the lesson's own run is traced as before")
        for data, trace, what in zip([own, *inputs], [derive_trace(), *traces], ["the lesson", "the shallow run", "the steep run"]):
            self.assertEqual(list(data), ["keep", "checkpoints", "practice"], what)
            self.assertEqual(limits_broken(data), [], what)
            self.claims_hold(data, trace, what)
            checkpoints, keep = data["checkpoints"], data["keep"]
            for count in range(len(checkpoints) + 1):
                for room in (1, 2, 3, 5, 12):
                    self.assertEqual(kept(checkpoints[:count], room), best_and_latest(checkpoints[:count], room), what)
                    self.assertEqual(kept_shipped(checkpoints[:count], room), steps_of(checkpoints[:count])[-room:], what)
            self.assertEqual(run(checkpoints, keep, kept), [kept(checkpoints[:place + 1], keep) for place in range(len(checkpoints))],
                             f"{what}: saved and deleted one by one, the same steps as with every checkpoint at hand")
            failed = [{"step": checkpoint["step"], "loss": NAN if checkpoint["loss"] is None else checkpoint["loss"]} for checkpoint in data["practice"]["run"]]
            for count in range(len(failed) + 1):
                for room in (1, 2, 3, 6):
                    self.assertEqual(practice_answer.kept_usable(failed[:count], room), best_and_latest(failed[:count], room), what)
        self.assertEqual([(len(trace["checkpoints"]), f"{trace['checkpoints'][0]['step']}..{trace['checkpoints'][-1]['step']}", f"{trace['best']['step']} {two(trace['best']['loss'])}",
                           trace["partedAt"], " ".join(map(str, trace["shipped"][-1])), f"{trace['leftShipped']['step']} {two(trace['leftShipped']['loss'])}", " ".join(map(str, trace["rule"][-1])),
                           f"{trace['practice']['keep']}: {' '.join(map(str, trace['practice']['failed']))} | {' '.join(map(str, trace['practice']['kept']))}") for trace in [derive_trace(), *traces]], [
            (10, "1000..10000", "4000 1.07", 7000, "8000 9000 10000", "8000 1.31", "4000 5000 6000 10000", "2: 4000 | 2000 3000 5000"),
            (9, "250..2250", "1000 1.18", 1750, "1750 2000 2250", "1750 1.27", "1000 1250 1500 2250", "2: 1250 | 500 750 1250"),
            (8, "2000..16000", "8000 1.19", 14000, "12000 14000 16000", "12000 1.30", "8000 10000 12000 16000", "3: 6000 | 4000 8000 10000 12000")])
        self.assertEqual([caption for _, _, caption in captions_of(derive_trace())], PUBLISHED_CAPTIONS, "the lesson's own captions are as before")
        self.assertEqual([[caption for _, _, caption in captions_of(trace)] for trace in traces], FURTHER_CAPTIONS)
        for trace in traces:
            for _, seconds, caption in captions_of(trace):
                self.assertLessEqual(len(caption) / seconds, PACE)
                self.assertNotRegex(caption, "[\\u2014\\u2013]")

    def test_the_limits_of_the_figure_turn_away_what_it_cannot_draw_each_at_its_edge(self):
        """Each input at an edge is drawn, or refused at the limit it breaks: the same inputs as the node suite, whose
        model refuses each at the first of these keys, with its reason. Every limit refuses an input first."""
        cases = limit_cases()
        self.assertEqual((len(cases), len({name for name, _, _ in cases})), (126, 126))
        for name, data, keys in cases:
            with self.subTest(name):
                self.assertEqual(limits_broken(data), keys)
        drawn = {name: data for name, data, keys in cases if not keys}
        self.assertEqual(len(drawn), 20)
        self.assertEqual({keys[0] for _, _, keys in cases if keys}, set(LIMITS), "every limit refuses an input first")
        # Where the two languages part, the limits refuse the input in both, or both draw it alike. True is the number 1
        # in Python and no number in JavaScript; JSON's 3.0 is a float in Python and the whole number 3 in JavaScript;
        # Python rounds a half to the even number and JavaScript a half up, so a loss with a third decimal of 5 is
        # refused in both; and 1e300 is a whole number in both, too large for any run to part.
        by_name = {name: data for name, data, _ in cases}
        self.assertEqual((True == 1, 3.0 == 3, round(112.5), round(113.5), (1e300).is_integer()), (True, True, 112, 114, True))
        for name, key in (("a keep of true, which Python counts as 1", "keep"), ("a keep of 3.0, which JSON reads as 3", None), ("a step of 1000.0, which JSON reads as 1000", None),
                          ("a step of true", "step"), ("a loss of true", "loss"), ("a practice keep of true", "practice keep"), ("a practice loss of true", "practice losses"),
                          ("a loss of 1.125, which Python and JavaScript would round apart", "loss"), ("a loss of 1.0000000000000002", "loss"),
                          ("a keep of 1e300, where the rules never part", "parted"), ("a practice keep of 2.0, which JSON reads as 2", None)):
            self.assertEqual(limits_broken(by_name[name]), [key] if key else [], name)
        # The chart has room for 10 columns: the tenth stands at 833 px, its tiles from 803 to 863, and an eleventh would
        # stand at 906, past the canvas at 900. A step of 8 digits written on its tile is 50.4 px wide at 0.6 em of
        # 10.5 px and keeps 4 px clear of each side of the 60 px tile, and one of 9, 56.7 px, would not. A line of 133
        # characters written from 28 px ends at 865.9, within 872, and one of 134 at 872.2; the longest line of the
        # practice drawn here has 133.
        em = 0.6 * 10.5
        self.assertEqual((176 + (MOST - 1) * 73, 176 + (MOST - 1) * 73 + 30, 176 + MOST * 73), (833, 863, 906))
        self.assertEqual([round(value, 6) for value in (8 * em, 9 * em, 28 + LONGEST_LINE * em, 28 + (LONGEST_LINE + 1) * em)], [50.4, 56.7, 865.9, 872.2])
        self.assertTrue(8 * em + 2 * 4 <= 60 < 9 * em + 2 * 4 and len(str(MOST_STEP)) == 8)
        self.assertEqual(max(len(practice_line(derive_trace(data)["practice"])) for data in drawn.values()), LONGEST_LINE)
        for name, data in drawn.items():
            with self.subTest(name):
                trace = derive_trace(data)
                self.claims_hold(data, trace, name)
                self.assertTrue(all(len(caption) / seconds <= PACE for _, seconds, caption in captions_of(trace)), name)

    def test_every_count_the_limits_allow_is_drawn_and_every_other_is_refused(self):
        """Every run of six to eleven checkpoints with a keep from 1 to 6 and steps of one digit to nine, and every
        practice run of up to eleven checkpoints with its failed evaluation at every place, or none, every keep from none
        to one more than it has checkpoints, and steps of one digit to nine: the limits draw exactly those worked out
        here, 24 runs and 3407 practices, and refuse every other. The loss of a run falls to the fourth
        checkpoint and rises after it, as the lesson's does, so that the rules part at the seventh save, with the best
        deleted as shipped, only with room for 3; the usable losses of a practice rise, so that the best are the earliest.
        The captions of each are read at 60 characters a second at most. The node suite holds the model to the same
        counts."""
        losses = [1.92, 1.41, 1.18, 1.07, 1.11, 1.16, 1.24, 1.31, 1.42, 1.55, 1.68]
        own = json.loads((FIXTURES / "checkpoints.json").read_text(encoding="utf-8"))
        allowed = {"runs": 0, "practices": 0}
        fastest = 0
        longest = 0

        def check(data, allow, kind, what):
            nonlocal fastest, longest
            with self.subTest(what):
                self.assertEqual(limits_broken(data) == [], allow)
                if allow:
                    allowed[kind] += 1
                    trace = derive_trace(data)
                    self.claims_hold(data, trace, what)
                    fastest = max([fastest] + [len(caption) / seconds for _, seconds, caption in captions_of(trace)])
                    longest = max(longest, len(practice_line(trace["practice"])))

        for count in range(6, 12):
            for keep in range(1, 7):
                for digits in range(1, 10):
                    first = 10 ** (digits - 1)
                    data = {"keep": keep, "checkpoints": [{"step": first + place, "loss": loss} for place, loss in enumerate(losses[:count])], "practice": copy.deepcopy(own["practice"])}
                    check(data, FEWEST <= count <= MOST and first + count - 1 <= MOST_STEP and keep == 3, "runs", f"{count} checkpoints from step {first}, room for {keep}")
        for count in range(12):
            for digits in range(1, 10):
                for failed_at in range(-1, count):
                    for room in range(count + 2):
                        first = 10 ** (digits - 1)
                        run_of_practice = [{"step": first + place, "loss": None if place == failed_at else 1 + place / 100} for place in range(count)]
                        data = {"keep": own["keep"], "checkpoints": copy.deepcopy(own["checkpoints"]), "practice": {"keep": room, "run": run_of_practice}}
                        allow = first + count - 1 <= MOST_STEP and failed_at >= 0 and 1 <= room <= count
                        if allow:
                            failed = [{"step": checkpoint["step"], "loss": NAN if checkpoint["loss"] is None else checkpoint["loss"]} for checkpoint in run_of_practice]
                            stay = best_and_latest(failed, room)
                            line = f"practice: step {first + failed_at} has a loss that is not a number. With room for {room}, steps {' '.join(map(str, stay))} stay"
                            allow = len(stay) >= 2 and len(line) <= LONGEST_LINE
                        check(data, allow, "practices", f"a practice of {count} from step {first}, failed at {failed_at}, room for {room}")
        self.assertEqual((allowed, longest), ({"runs": 24, "practices": 3407}, 131), "the counts allowed, and the longest line of the practice of the sweep")
        self.assertLessEqual(fastest, PACE)


if __name__ == "__main__":
    unittest.main()
