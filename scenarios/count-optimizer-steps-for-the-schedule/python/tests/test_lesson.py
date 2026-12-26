"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every count is compared with
a training loop that is walked one micro-batch at a time
(lesson_support.py). The seeded property checks and the measurement of what
shipped live beside this file in test_measurements.py."""
import json
import math
import unittest

from lesson_support import FIXTURES, PACKAGE, cosine_share, expected, run_alone, run_source_alone, walk
from step_count import practice_answer
from step_count.solution import ACCUMULATE, BATCH_SIZE, EPOCHS, EXAMPLES, WARMUP_SHARE, groups, learning_rate, optimizer_steps, shipped_steps

RUN = (EXAMPLES, BATCH_SIZE, ACCUMULATE, EPOCHS)
SAMPLES = [0, 93, 94, 373, 374, 655, 935]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_one_run(self):
        self.assertEqual(RUN, (9973, 8, 4, 3))
        self.assertEqual(WARMUP_SHARE, 0.1)
        self.assertEqual((EXAMPLES % BATCH_SIZE, groups(EXAMPLES, BATCH_SIZE) % ACCUMULATE), (5, 3), "both divisions leave something over")

    def test_groups_counts_a_short_last_group(self):
        self.assertEqual([groups(items, 8) for items in (0, 1, 7, 8, 9, 16, 17)], [0, 1, 1, 1, 2, 2, 3])
        self.assertEqual((groups(9973, 8), groups(1247, 4), groups(5, 1), groups(10 ** 30 + 1, 10 ** 15)), (1247, 312, 5, 10 ** 15 + 1))
        self.assertEqual(math.ceil((10 ** 30 + 1) / 10 ** 15), 10 ** 15, "rounding up a division of floats loses the one item that is left over here")
        for items in range(0, 200):
            for size in range(1, 20):
                self.assertEqual(groups(items, size), math.ceil(items / size), (items, size))

    def test_the_count_of_the_lesson_run(self):
        self.assertEqual(optimizer_steps(*RUN), 936)
        self.assertEqual((groups(EXAMPLES, BATCH_SIZE), groups(groups(EXAMPLES, BATCH_SIZE), ACCUMULATE)), (1247, 312))
        self.assertEqual(walk(*RUN), (936, 3741, 5, 3), "the walked loop takes 936 steps, uses 3,741 micro-batches, ends on one of 5 examples, and on a group of 3")

    def test_the_count_for_other_runs_is_what_a_walked_loop_takes(self):
        for run in ((1, 8, 4, 1), (8, 8, 4, 1), (9, 8, 4, 1), (32, 8, 4, 1), (33, 8, 4, 1), (64, 8, 4, 5), (100, 7, 3, 2), (100, 1, 1, 3), (5, 100, 100, 4)):
            self.assertEqual(optimizer_steps(*run), walk(*run)[0], run)
        self.assertEqual([optimizer_steps(EXAMPLES, BATCH_SIZE, accumulate, EPOCHS) for accumulate in (1, 2, 4, 8, 16)], [3741, 1872, 936, 468, 234])
        self.assertEqual(optimizer_steps(100, 1, 1, 3), 300, "with micro-batches of 1 and no accumulation, every example is a step")

    def test_every_epoch_ends_with_a_step_for_what_is_left_over(self):
        self.assertEqual(optimizer_steps(9, 8, 4, 3), 3, "two micro-batches in an epoch never fill a group of 4, and still make one step in each epoch")
        self.assertEqual(optimizer_steps(*RUN), 3 * optimizer_steps(EXAMPLES, BATCH_SIZE, ACCUMULATE, 1))
        self.assertNotEqual(optimizer_steps(*RUN), groups(groups(EXAMPLES * EPOCHS, BATCH_SIZE), ACCUMULATE), "the epochs are not one long stream")

    def test_counts_that_cannot_be_are_refused(self):
        for items, size in ((-1, 8), (10, 0), (10, -2)):
            with self.assertRaises(ValueError) as caught:
                groups(items, size)
            self.assertEqual(str(caught.exception), f"cannot put {items} items into groups of {size}")
        for run in ((0, 8, 4, 3), (-5, 8, 4, 3), (100, 8, 4, 0)):
            with self.assertRaises(ValueError) as caught:
                optimizer_steps(*run)
            self.assertEqual(str(caught.exception), "a run needs at least 1 example and 1 epoch")
        with self.assertRaises(ValueError):
            optimizer_steps(100, 0, 4, 3)
        with self.assertRaises(ValueError):
            optimizer_steps(100, 8, 0, 3)

    def test_what_shipped_counted_micro_batches_and_rounded_down(self):
        self.assertEqual(shipped_steps(EXAMPLES, BATCH_SIZE, EPOCHS), 3739)
        self.assertEqual(groups(EXAMPLES, BATCH_SIZE) * EPOCHS, 3741, "there are 3,741 micro-batches in the run: the count that shipped is not even that")
        self.assertEqual(shipped_steps(64, 8, 5), optimizer_steps(64, 8, 1, 5), "it is right only when everything divides evenly and nothing is accumulated")

    def test_the_schedule_climbs_in_a_straight_line_and_falls_in_half_a_cosine(self):
        total, warmup = 936, 94
        self.assertEqual([learning_rate(step, total, warmup) for step in (0, 46, 93)], [1 / 94, 47 / 94, 1.0])
        self.assertEqual(learning_rate(94, total, warmup), 1.0, "the fall starts at the peak")
        rates = [learning_rate(step, total, warmup) for step in range(total)]
        self.assertEqual(rates[:94], sorted(rates[:94]))
        self.assertEqual(rates[94:], sorted(rates[94:], reverse=True))
        self.assertTrue(0 < rates[-1] < 0.0001)
        for step in range(warmup, total):
            self.assertAlmostEqual(rates[step], cosine_share(step, total, warmup), places=12)
        middle = warmup + (total - warmup) // 2
        self.assertAlmostEqual(rates[middle], 0.5, places=12, msg="half way down in steps is half way down in rate")
        self.assertEqual(learning_rate(0, 10, 0), 1.0, "a schedule with no warmup starts at the peak")

    def test_a_step_outside_the_schedule_is_refused(self):
        for step, total in ((936, 936), (-1, 936), (3739, 3739), (0, 0)):
            with self.assertRaises(ValueError) as caught:
                learning_rate(step, total, 10)
            self.assertEqual(str(caught.exception), f"the schedule has {total} steps, and step {step} is not one of them")

    def test_the_end_of_the_run_with_each_count(self):
        steps, planned = optimizer_steps(*RUN), shipped_steps(EXAMPLES, BATCH_SIZE, EPOCHS)
        self.assertEqual((round(WARMUP_SHARE * planned), round(WARMUP_SHARE * steps)), (374, 94))
        self.assertEqual(f"{learning_rate(steps - 1, planned, 374):.4f}", "0.9330")
        self.assertEqual(f"{learning_rate(steps - 1, steps, 94):.4f}", "0.0000")
        self.assertEqual((f"{374 / steps:.0%}", f"{94 / steps:.0%}"), ("40%", "10%"))


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its optimizer_steps_dropping replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def optimizer_steps_dropping(examples, batch_size, accumulate, epochs):")
        end = starter.index('if __name__ == "__main__":')
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        return result.stdout.splitlines()[0]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertTrue(result.stdout.startswith("NOT OK: a loop that drops what is left over steps 311 times in an epoch, 933 times in the run; got 936\n"), result.stdout)
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_a_version_that_rounds_down_once_for_the_whole_run(self):
        once = '''def optimizer_steps_dropping(examples, batch_size, accumulate, epochs):
    return examples * epochs // (batch_size * accumulate)'''
        self.assertEqual(self.first_line_of(once), "NOT OK: a loop that drops what is left over steps 311 times in an epoch, 933 times in the run; got 934")

    def test_starter_check_catches_a_version_that_keeps_the_short_micro_batch(self):
        short = '''def optimizer_steps_dropping(examples, batch_size, accumulate, epochs):
    return groups(examples, batch_size) // accumulate * epochs'''
        self.assertEqual(self.first_line_of(short), "NOT OK: 30 examples make 3 full micro-batches, which never fill a group of 4, so there is no step at all; got 2")

    def test_starter_check_catches_a_version_that_is_right_only_for_the_lesson_run(self):
        fixed = '''def optimizer_steps_dropping(examples, batch_size, accumulate, epochs):
    return optimizer_steps(examples, batch_size, accumulate, epochs) - epochs'''
        self.assertEqual(self.first_line_of(fixed), "NOT OK: 9,984 examples leave nothing over, so both loops step 936 times; got 933")

    def test_a_version_with_divmod_also_prints_the_expected_output(self):
        other = '''def optimizer_steps_dropping(examples, batch_size, accumulate, epochs):
    full_batches, short = divmod(examples, batch_size)
    full_groups, left_over = divmod(full_batches, accumulate)
    return full_groups * epochs'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_counts_for_a_loop_that_drops_what_is_left_over(self):
        dropping = practice_answer.optimizer_steps_dropping
        self.assertEqual((dropping(*RUN), walk(*RUN, drop=True)), (933, (933, 3738, 8, 4)))
        self.assertEqual((dropping(9984, 8, 4, 3), optimizer_steps(9984, 8, 4, 3)), (936, 936), "with nothing left over the two loops agree")
        self.assertEqual((dropping(30, 8, 4, 2), dropping(31, 8, 4, 2), dropping(32, 8, 4, 2)), (0, 0, 2), "a step needs 32 examples here")
        for run in ((1, 8, 4, 1), (8, 8, 4, 1), (33, 8, 4, 1), (100, 7, 3, 2), (100, 1, 1, 3), (5, 100, 100, 4)):
            self.assertEqual(dropping(*run), walk(*run, drop=True)[0], run)
            self.assertLessEqual(dropping(*run), optimizer_steps(*run))
        for run in ((0, 8, 4, 3), (100, 8, 4, 0)):
            with self.assertRaises(ValueError):
                dropping(*run)

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        first = "import sys"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(starter, first, "def optimizer_steps_dropping"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(starter, 'if __name__ == "__main__":'))
        self.assertEqual(segment(starter, "def groups", "def optimizer_steps_dropping"), segment(text, "def groups", "def shipped_steps("), "the practice has the groups and optimizer_steps of the worked example")
        self.assertEqual(segment(starter, "EXAMPLES = 9973", "def groups"), segment(text, "EXAMPLES = 9973", "WARMUP_SHARE") + "\n\n")


def derive_trace():
    """Everything the animation needs, from the real functions: the run, the
    count with what is left over at each division, the schedule that shipped
    and the schedule with the right count, each with its warmup, a few
    sampled rates, the rate at the last step of the run, and the mean rate
    over the run, and the practice answer. The animation's JavaScript port
    must reproduce this exactly."""
    batches = groups(EXAMPLES, BATCH_SIZE)
    steps = optimizer_steps(*RUN)

    def schedule(total):
        warmup = round(WARMUP_SHARE * total)
        rates = [learning_rate(step, total, warmup) for step in range(steps)]
        return {"steps": total, "warmup": warmup, "warmupShare": f"{warmup / steps:.4f}", "last": f"{rates[-1]:.4f}", "mean": f"{sum(rates) / steps:.4f}",
                "samples": {str(step): f"{rates[step]:.4f}" for step in SAMPLES}}

    return {
        "run": {"examples": EXAMPLES, "batchSize": BATCH_SIZE, "accumulate": ACCUMULATE, "epochs": EPOCHS},
        "count": {"batches": batches, "lastBatch": EXAMPLES % BATCH_SIZE, "inEpoch": groups(batches, ACCUMULATE), "lastGroup": batches % ACCUMULATE, "steps": steps},
        "shipped": schedule(shipped_steps(EXAMPLES, BATCH_SIZE, EPOCHS)),
        "counted": schedule(steps),
        "practice": {"dropping": practice_answer.optimizer_steps_dropping(*RUN), "tiny": practice_answer.optimizer_steps_dropping(30, BATCH_SIZE, ACCUMULATE, 2)},
    }


class AnimationFixtures(unittest.TestCase):
    """The page's animation runs on run.json and replays expected-trace.json;
    both are pinned to the lesson files here, so the picture cannot drift."""

    def test_run_fixture_is_the_lesson_input(self):
        fixture = json.loads((FIXTURES / "run.json").read_text(encoding="utf-8"))
        self.assertEqual(fixture, {"examples": EXAMPLES, "batchSize": BATCH_SIZE, "accumulate": ACCUMULATE, "epochs": EPOCHS, "warmupShare": WARMUP_SHARE, "samples": SAMPLES})

    def test_expected_trace_is_what_the_solution_does(self):
        fixture = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        trace = derive_trace()
        self.assertEqual(fixture, trace)
        self.assertEqual(trace["count"], {"batches": 1247, "lastBatch": 5, "inEpoch": 312, "lastGroup": 3, "steps": 936})
        self.assertEqual({key: trace["shipped"][key] for key in ("steps", "warmup", "warmupShare", "last", "mean")}, {"steps": 3739, "warmup": 374, "warmupShare": "0.3996", "last": "0.9330", "mean": "0.7872"})
        self.assertEqual({key: trace["counted"][key] for key in ("steps", "warmup", "warmupShare", "last", "mean")}, {"steps": 936, "warmup": 94, "warmupShare": "0.1004", "last": "0.0000", "mean": "0.5011"})
        self.assertEqual(trace["counted"]["samples"], {"0": "0.0106", "93": "1.0000", "94": "1.0000", "373": "0.7527", "374": "0.7511", "655": "0.2505", "935": "0.0000"})
        self.assertEqual(trace["practice"], {"dropping": 933, "tiny": 0})


if __name__ == "__main__":
    unittest.main()
