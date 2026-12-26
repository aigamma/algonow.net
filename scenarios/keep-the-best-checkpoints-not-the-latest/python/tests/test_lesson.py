"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every set of kept steps is
compared with one found another way, by taking the lowest loss again and
again (lesson_support.py). The seeded property checks and the measurement of
what shipped live beside this file in test_measurements.py."""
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


def derive_trace():
    """Everything the animation shows, from the real functions: the
    checkpoints, what is on disk after every save as shipped and with the
    rule, the best checkpoint of the run and the best one left either way,
    the save at which the two rules part, and the practice variation."""
    old, new = run(CHECKPOINTS, KEEP, kept_shipped), run(CHECKPOINTS, KEEP, kept)
    failed = practice_answer.RUN
    return {
        "keep": KEEP,
        "checkpoints": [{"step": checkpoint["step"], "loss": checkpoint["loss"]} for checkpoint in CHECKPOINTS],
        "shipped": old,
        "rule": new,
        "best": lowest(CHECKPOINTS, EVERY),
        "leftShipped": lowest(CHECKPOINTS, old[-1]),
        "leftRule": lowest(CHECKPOINTS, new[-1]),
        "partedAt": next(EVERY[place] for place in range(len(EVERY)) if old[place] != new[place]),
        "practice": {
            "keep": practice_answer.KEEP,
            "failed": [checkpoint["step"] for checkpoint in failed if math.isnan(checkpoint["loss"])],
            "kept": practice_answer.kept_usable(failed, practice_answer.KEEP),
            "roomy": practice_answer.kept_usable(failed, len(failed)),
        },
    }


class AnimationFixtures(unittest.TestCase):
    def test_checkpoints_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "checkpoints.json").read_text(encoding="utf-8"))
        run_of_practice = [{"step": checkpoint["step"], "loss": None if math.isnan(checkpoint["loss"]) else checkpoint["loss"]} for checkpoint in practice_answer.RUN]
        self.assertEqual(data, {"keep": KEEP, "checkpoints": CHECKPOINTS, "practice": {"keep": practice_answer.KEEP, "run": run_of_practice}})
        self.assertEqual([checkpoint["loss"] for checkpoint in data["practice"]["run"]].count(None), 1, "a loss that is not a number cannot stand in a JSON file: the fixture has null for it")

    def test_expected_trace_is_what_the_solution_does(self):
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), derive_trace())


if __name__ == "__main__":
    unittest.main()
