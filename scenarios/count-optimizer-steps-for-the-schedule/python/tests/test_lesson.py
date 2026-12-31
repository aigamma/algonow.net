"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every count is compared with
a training loop that is walked one micro-batch at a time
(lesson_support.py). The seeded property checks and the measurement of what
shipped live beside this file in test_measurements.py."""
import copy
import json
import math
import unittest
from decimal import Decimal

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


def derive_trace(data=None):
    """Everything the animation needs, from the real functions: the run, the
    count with what is left over at each division, the schedule that shipped
    and the schedule with the right count, each with its warmup, a few
    sampled rates, the rate at the last step of the run, and the mean rate
    over the run, and the practice answer. The animation's JavaScript port
    must reproduce this exactly. With `data`, the same for another run and
    other sampled steps, as a further input gives them."""
    if data is None:
        (examples, batch_size, accumulate, epochs), share, samples = RUN, WARMUP_SHARE, SAMPLES
    else:
        examples, batch_size, accumulate, epochs = data["examples"], data["batchSize"], data["accumulate"], data["epochs"]
        share, samples = data["warmupShare"], data["samples"]
    batches = groups(examples, batch_size)
    steps = optimizer_steps(examples, batch_size, accumulate, epochs)

    def schedule(total):
        warmup = round(share * total)
        rates = [learning_rate(step, total, warmup) for step in range(steps)]
        return {"steps": total, "warmup": warmup, "warmupShare": f"{warmup / steps:.4f}", "last": f"{rates[-1]:.4f}", "mean": f"{sum(rates) / steps:.4f}",
                "samples": {str(step): f"{rates[step]:.4f}" for step in samples}}

    return {
        "run": {"examples": examples, "batchSize": batch_size, "accumulate": accumulate, "epochs": epochs},
        "count": {"batches": batches, "lastBatch": examples % batch_size, "inEpoch": groups(batches, accumulate), "lastGroup": batches % accumulate, "steps": steps},
        "shipped": schedule(shipped_steps(examples, batch_size, epochs)),
        "counted": schedule(steps),
        "practice": {"dropping": practice_answer.optimizer_steps_dropping(examples, batch_size, accumulate, epochs),
                     "tiny": practice_answer.optimizer_steps_dropping(30, batch_size, accumulate, 2)},
    }


# ---------------------------------------------------------- further inputs
#
# After each rest the figure replays two further runs (alternate-inputs.json), traced by derive_trace above. The
# figure turns away a run its captions could not state truthfully, with the reason: limits_broken() mirrors those
# limits in the model's order, and limit_cases() holds the inputs at their edges, which the node suite builds as well.

DURATIONS = {"intro": 4.0, "batches": 4.2, "steps": 4.4, "shipped": 4.6, "cut": 4.6, "counted": 4.4, "mean": 4.2, "practice": 4.0}
FRACTION = {3: "a third", 4: "a quarter", 5: "a fifth", 6: "a sixth", 7: "a seventh", 8: "an eighth"}
EXAMPLES_MAX, BATCH_MAX, ACCUMULATE_MAX, EPOCHS_MIN, EPOCHS_MAX = 99999, 999, 8, 2, 9
NEAR_COSINE, NEAR_MEAN = 10, 6     # how near halfway, in digits after its last decimal, a rate or a mean may print apart
FIELDS = ["examples", "batchSize", "accumulate", "epochs", "warmupShare", "samples"]
LIMITS = ["fields", "examples", "batch size", "accumulate", "epochs", "warmup share", "samples",
          "short micro-batch", "full micro-batches", "short group", "full groups", "fraction", "zero", "thirty examples", "rounding", "captions pace"]
FURTHER_CAPTIONS = [
    [
        "A run: 4,013 examples, micro-batches of 16, gradients accumulated over 3 micro-batches, 5 epochs. The schedule has to be told how many steps the optimizer will take.",
        "First the micro-batches. 4,013 examples fill 250 micro-batches of 16, and 13 examples are left for one more: 251 in an epoch.",
        "The optimizer steps once for every 3 micro-batches. 251 make 83 full groups, and 2 are left for one more step: 84 in an epoch, and 420 in 5 epochs.",
        "What shipped divided examples times epochs by the batch size: 1,254. That counts micro-batches, not steps. Its schedule warms up for 125 steps and then falls slowly to zero at step 1,254.",
        "But the run has 420 steps, and training ends here, with the schedule a third done. Warmup took 30% of the run, and the last step runs at 84.2% of the peak.",
        "With the right count the schedule fits the run: warmup for 42 steps, and the learning rate comes down to zero at the last step.",
        "Over the whole run the model trained at 81.4% of the peak rate on average. The schedule was designed for 50.2%.",
        "Practice variation: count for a loop that drops what is left over. It takes 415 steps here, and on 30 examples it takes none.",
    ],
    [
        "A run: 15,495 examples, micro-batches of 6, gradients accumulated over 8 micro-batches, 4 epochs. The schedule has to be told how many steps the optimizer will take.",
        "First the micro-batches. 15,495 examples fill 2,582 micro-batches of 6, and 3 examples are left for one more: 2,583 in an epoch.",
        "The optimizer steps once for every 8 micro-batches. 2,583 make 322 full groups, and 7 are left for one more step: 323 in an epoch, and 1,292 in 4 epochs.",
        "What shipped divided examples times epochs by the batch size: 10,330. That counts micro-batches, not steps. Its schedule warms up for 1,033 steps and then falls slowly to zero at step 10,330.",
        "But the run has 1,292 steps, and training ends here, with the schedule an eighth done. Warmup took 80% of the run, and the last step runs at 99.8% of the peak.",
        "With the right count the schedule fits the run: warmup for 129 steps, and the learning rate comes down to zero at the last step.",
        "Over the whole run the model trained at 60.1% of the peak rate on average. The schedule was designed for 50.1%.",
        "Practice variation: count for a loop that drops what is left over. It takes 1,288 steps here, and on 30 examples it takes none.",
    ],
]


def js_round(value):
    """Math.round: halves go up."""
    return math.floor(value + 0.5)


def thousands(count):
    return f"{count:,}"


def percent(text, digits=1):
    return f"{100 * float(text):.{digits}f}%"


def fraction_of(trace):
    """The part of the schedule that shipped that the run reaches, as the caption names it: 1 in this many."""
    return js_round(trace["shipped"]["steps"] / trace["count"]["steps"])


def captions_of(trace):
    """The eight captions, from a trace, as buildTimeline writes them."""
    run, count, shipped, counted, practice = trace["run"], trace["count"], trace["shipped"], trace["counted"], trace["practice"]
    return [
        ("intro", f"A run: {thousands(run['examples'])} examples, micro-batches of {run['batchSize']}, gradients accumulated over {run['accumulate']} micro-batches, {run['epochs']} epochs. The schedule has to be told how many steps the optimizer will take."),
        ("batches", f"First the micro-batches. {thousands(run['examples'])} examples fill {thousands(count['batches'] - 1)} micro-batches of {run['batchSize']}, and {count['lastBatch']} examples are left for one more: {thousands(count['batches'])} in an epoch."),
        ("steps", f"The optimizer steps once for every {run['accumulate']} micro-batches. {thousands(count['batches'])} make {thousands(count['inEpoch'] - 1)} full groups, and {count['lastGroup']} are left for one more step: {thousands(count['inEpoch'])} in an epoch, and {thousands(count['steps'])} in {run['epochs']} epochs."),
        ("shipped", f"What shipped divided examples times epochs by the batch size: {thousands(shipped['steps'])}. That counts micro-batches, not steps. Its schedule warms up for {thousands(shipped['warmup'])} steps and then falls slowly to zero at step {thousands(shipped['steps'])}."),
        ("cut", f"But the run has {thousands(count['steps'])} steps, and training ends here, with the schedule {FRACTION[fraction_of(trace)]} done. Warmup took {percent(shipped['warmupShare'], 0)} of the run, and the last step runs at {percent(shipped['last'])} of the peak."),
        ("counted", f"With the right count the schedule fits the run: warmup for {thousands(counted['warmup'])} steps, and the learning rate comes down to zero at the last step."),
        ("mean", f"Over the whole run the model trained at {percent(shipped['mean'])} of the peak rate on average. The schedule was designed for {percent(counted['mean'])}."),
        ("practice", f"Practice variation: count for a loop that drops what is left over. It takes {thousands(practice['dropping'])} steps here, and on 30 examples it takes {'none' if practice['tiny'] == 0 else practice['tiny']}."),
    ]


def captions(data):
    return captions_of(derive_trace(data))


def is_int(value):
    """A whole number as JavaScript's Number.isInteger sees it: JSON's 3.0 is the number 3 there."""
    return not isinstance(value, bool) and isinstance(value, (int, float)) and math.isfinite(value) and float(value).is_integer()


def prints_apart(value, digits, near=0):
    """The model's printsApart: exactly halfway at `digits` decimals, after an even digit, where JavaScript rounds
    up and Python to the even digit; or, for a number computed with a cosine or as a mean, within `near` digits after
    its last decimal of halfway, where a cosine one bit apart or a sum taken in another order could print it the
    other way."""
    whole, _, fraction = format(Decimal(value), "f").partition(".")
    fraction = fraction.ljust(digits + near + 1, "0")
    before = fraction[digits - 1] if digits else whole[-1]
    rest = fraction[digits:]
    if rest.rstrip("0") == "5":
        return int(before) % 2 == 0
    return near > 0 and (rest.startswith("5" + "0" * (near - 1)) or rest.startswith("4" + "9" * (near - 1)))


def normalized(data):
    """The input as JavaScript reads it: whole numbers written as 3.0 are 3."""
    return {**data, **{key: int(data[key]) for key in ("examples", "batchSize", "accumulate", "epochs")}, "samples": [int(step) for step in data["samples"]]}


def limits_broken(data):
    """Every limit the input breaks, in the model's order. A fault that leaves nothing to measure ends the list."""
    if not (isinstance(data, dict) and sorted(data) == sorted(FIELDS)):
        return ["fields"]
    broken = []
    examples, batch_size, accumulate, epochs = data["examples"], data["batchSize"], data["accumulate"], data["epochs"]
    if not (is_int(examples) and 1 <= examples <= EXAMPLES_MAX):
        broken.append("examples")
    if not (is_int(batch_size) and 1 <= batch_size <= BATCH_MAX):
        broken.append("batch size")
    if not (is_int(accumulate) and 1 <= accumulate <= ACCUMULATE_MAX):
        broken.append("accumulate")
    if not (is_int(epochs) and EPOCHS_MIN <= epochs <= EPOCHS_MAX):
        broken.append("epochs")
    share = data["warmupShare"]
    if not (isinstance(share, (int, float)) and not isinstance(share, bool) and share == 0.1):
        broken.append("warmup share")
    if broken:
        return broken
    steps = optimizer_steps(int(examples), int(batch_size), int(accumulate), int(epochs))
    samples = data["samples"]
    if not (isinstance(samples, list) and samples and all(is_int(step) and step >= 0 for step in samples)
            and all(samples[index] > samples[index - 1] for index in range(1, len(samples))) and samples[-1] < steps):
        return ["samples"]
    return run_broken(normalized(data))


def count_broken(data):
    """The limits of the count, which the model checks before it builds a schedule: once they pass, the schedule
    that shipped is more than twice as long as the run and holds its steps."""
    examples, batch_size, accumulate = data["examples"], data["batchSize"], data["accumulate"]
    batches = groups(examples, batch_size)
    broken = []
    if examples % batch_size < 2:
        broken.append("short micro-batch")
    if batches - 1 < 2:
        broken.append("full micro-batches")
    if batches % accumulate < 2:
        broken.append("short group")
    if groups(batches, accumulate) - 1 < 2:
        broken.append("full groups")
    return broken


def ties_of(data, trace):
    """Every number the trace or a caption prints, with its decimals and how near halfway it may print apart, as the
    model lists them."""
    count = trace["count"]
    out = []
    for total in (trace["shipped"]["steps"], count["steps"]):
        warmup = round(WARMUP_SHARE * total)
        rates = [learning_rate(step, total, warmup) for step in range(count["steps"])]
        out += [(WARMUP_SHARE * total, 0, 0), (warmup / count["steps"], 4, 0), (rates[-1], 4, NEAR_COSINE), (sum(rates) / count["steps"], 4, NEAR_MEAN)]
        out += [(rates[step], 4, 0 if step < warmup else NEAR_COSINE) for step in data["samples"]]
    for name in ("shipped", "counted"):
        schedule = trace[name]
        out += [(100 * float(schedule["warmupShare"]), 0, 0), (100 * float(schedule["last"]), 1, 0), (100 * float(schedule["mean"]), 1, 0)]
    return out


def run_broken(data):
    broken = count_broken(data)
    if broken:
        return broken
    trace = derive_trace(data)
    count, shipped, counted, practice = trace["count"], trace["shipped"], trace["counted"], trace["practice"]
    part = fraction_of(trace)
    # Within half a point of a part 1/n, in whole numbers, so that a part exactly half a point away is let through.
    if not (part in FRACTION and 200 * abs(part * count["steps"] - shipped["steps"]) <= part * shipped["steps"]):
        broken.append("fraction")
    if percent(counted["last"]) != "0.0%":
        broken.append("zero")
    if practice["tiny"] != 0:
        broken.append("thirty examples")
    if any(prints_apart(value, digits, near) for value, digits, near in ties_of(data, trace)):
        broken.append("rounding")
    if broken:
        return broken
    if max(len(caption) / DURATIONS[kind] for kind, caption in captions(data)) > 60:
        broken.append("captions pace")
    return broken


def limit_cases():
    """Inputs at the edges of the limits, each with every limit it breaks in the model's order (an empty list: drawn).
    The node suite builds the same inputs and expects the model to refuse each at the first, with its reason."""
    own = json.loads((FIXTURES / "run.json").read_text(encoding="utf-8"))
    second, third = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))

    def but(**changes):
        return {**copy.deepcopy(own), **copy.deepcopy(changes)}

    def run(examples, batch_size, accumulate, epochs, samples=(0,)):
        return {"examples": examples, "batchSize": batch_size, "accumulate": accumulate, "epochs": epochs, "warmupShare": 0.1, "samples": list(samples)}

    without = {key: value for key, value in copy.deepcopy(own).items() if key != "samples"}
    return [
        # Drawn: the lesson's run, the two further runs, and runs at an edge.
        ("the lesson's run", own, []),
        ("4,013 examples, a step for every 3 micro-batches, 5 epochs", second, []),
        ("15,495 examples, a step for every 8 micro-batches, 4 epochs", third, []),
        ("99,999 examples in micro-batches of 999, the most of each", run(99999, 999, 6, 6), []),
        ("a step for every 8 micro-batches over 9 epochs, the most of each", run(3000, 16, 8, 9), []),
        ("2 epochs, the fewest", run(5010, 8, 5, 2), []),
        ("2 examples and 2 micro-batches left over, the fewest", run(3050, 8, 4, 3), []),
        ("the lesson's run with its numbers written 9973.0, 8.0, 4.0 and 3.0", but(examples=9973.0, batchSize=8.0, accumulate=4.0, epochs=3.0), []),
        ("102 steps of the 400 that shipped, exactly half a point from a quarter", run(1069, 8, 4, 3), []),
        ("84 steps, the fewest whose last step prints at 0.0% of the peak", run(1322, 8, 4, 2), []),
        ("micro-batches of 11 and 3 for a step, so that 30 examples fill no group", run(1009, 11, 3, 3), []),
        ("a tenth of 135 steps, 13.5, halfway after an odd digit", run(1418, 8, 4, 3), []),
        ("the last step of the run as the one sample", but(samples=[935]), []),
        ("a schedule that warms up for 32 steps, sampled at step 1", run(3338, 8, 4, 3, (1,)), []),
        ("a rate of 0.69085 and two trillionths at step 359 of 820, too far from halfway for a cosine one bit apart", run(6546, 8, 4, 4, (359,)), []),
        ("a warmup of 160 steps sampled at step 0, a rate of 1/160 that lies just above 0.00625 and both print alike", run(8791, 11, 3, 2, (0,)), []),
        # Refused, each at the first limit it breaks.
        ("no input", None, ["fields"]),
        ("null in place of the run", None, ["fields"]),
        ("a list in place of the run", [own], ["fields"]),
        ("the run without its samples", without, ["fields"]),
        ("the run with another key in place of its samples", {**copy.deepcopy(without), "name": "orbit"}, ["fields"]),
        ("the run with a key more", {**copy.deepcopy(own), "name": "orbit"}, ["fields"]),
        ("100,000 examples", but(examples=100000), ["examples"]),
        ("no examples", but(examples=0), ["examples"]),
        ("9,973.5 examples", but(examples=9973.5), ["examples"]),
        ("the examples written as text", but(examples="9973"), ["examples"]),
        ("micro-batches of 1,000", but(batchSize=1000), ["batch size"]),
        ("micro-batches of 0", but(batchSize=0), ["batch size"]),
        ("micro-batches of 8.5", but(batchSize=8.5), ["batch size"]),
        ("a step for every 9 micro-batches", but(accumulate=9), ["accumulate"]),
        ("a step for every 0 micro-batches", but(accumulate=0), ["accumulate"]),
        ("1 epoch", but(epochs=1), ["epochs"]),
        ("10 epochs", but(epochs=10), ["epochs"]),
        ("2.5 epochs", but(epochs=2.5), ["epochs"]),
        ("a warmup share of 0.2", but(warmupShare=0.2), ["warmup share"]),
        ("the warmup share written as text", but(warmupShare="0.1"), ["warmup share"]),
        ("no samples", but(samples=[]), ["samples"]),
        ("samples out of order", but(samples=[94, 93]), ["samples"]),
        ("a sample twice", but(samples=[93, 93]), ["samples"]),
        ("a sample before step 0", but(samples=[-1, 93]), ["samples"]),
        ("a sample one past the last step", but(samples=[0, 936]), ["samples"]),
        ("a sample at half a step", but(samples=[0, 93.5]), ["samples"]),
        ("the samples written as text", but(samples="0, 93"), ["samples"]),
        ("1 example left over", run(9001, 8, 4, 3), ["short micro-batch"]),
        ("no example left over", run(9000, 8, 4, 3), ["short micro-batch", "short group"]),
        ("1 full micro-batch", run(10, 8, 3, 3), ["full micro-batches", "full groups"]),
        ("2 full micro-batches and one of 2, refused for its groups", run(18, 8, 4, 3), ["full groups"]),
        ("no full micro-batch", run(5, 8, 3, 3), ["full micro-batches", "short group", "full groups"]),
        ("1 micro-batch left over", run(9026, 8, 4, 3), ["short group"]),
        ("no micro-batch left over", run(9018, 8, 4, 3), ["short group"]),
        ("1 full group", run(34, 8, 3, 3), ["full groups"]),
        ("2 full groups, the fewest the count lets through", run(58, 8, 3, 9), ["fraction", "zero", "thirty examples", "rounding"]),
        ("80 steps of the 466 that shipped, just past half a point from a sixth", run(932, 8, 6, 4), ["fraction", "zero"]),
        ("82 steps, whose last step prints at 0.1% of the peak", run(1290, 8, 4, 2), ["zero", "rounding"]),
        ("micro-batches of 10 and 3 for a step, so that 30 examples fill a group", run(917, 10, 3, 3), ["thirty examples"]),
        ("a tenth of 105 steps, 10.5, halfway after an even digit", run(1099, 8, 4, 3), ["rounding"]),
        ("a tenth of the 365 steps that shipped, 36.5", run(974, 8, 4, 3), ["rounding"]),
        ("a schedule that warms up for 32 steps, sampled at step 0", run(3338, 8, 4, 3), ["rounding"]),
        ("a warmup that takes an exact share of the run, halfway at four decimals", run(3018, 8, 8, 2), ["rounding"]),
        ("a warmup share that prints halfway as a whole percent", run(3146, 8, 8, 4), ["rounding"]),
        ("a last rate that prints halfway in percent", run(2098, 8, 4, 2), ["rounding"]),
        ("a mean rate that prints halfway in percent", run(1554, 8, 4, 2), ["rounding"]),
        ("160 steps, whose mean rate as designed is 1/2 + 1/160, 0.50625, halfway as a sum", run(2546, 8, 4, 2), ["rounding"]),
        ("800 steps, whose mean rate as designed is 1/2 + 1/800, 0.50125, halfway as a sum", run(12786, 8, 4, 2), ["rounding"]),
    ]


class AnimationFixtures(unittest.TestCase):
    """The page's animation runs on run.json and replays expected-trace.json,
    and after each rest on the two runs of alternate-inputs.json, which replay
    alternate-traces.json; all are pinned to the lesson files here, so the
    picture cannot drift."""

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

    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        """After each rest the figure replays two further runs (alternate-inputs.json): 4,013 examples in
        micro-batches of 16 with a step for every 3, over 5 epochs, then 15,495 examples in micro-batches of 6 with a
        step for every 8, over 4 epochs. Each trace (alternate-traces.json) is what the real functions give, its count
        is what a training loop walked one micro-batch at a time takes, and the captions say what was measured."""
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        traces = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))
        self.assertEqual(len(inputs), 2)
        self.assertEqual([derive_trace(data) for data in inputs], traces)
        own = json.loads((FIXTURES / "run.json").read_text(encoding="utf-8"))
        self.assertEqual(derive_trace(own), derive_trace(), "the lesson's own run is traced as before")
        for data in [own, *inputs]:
            self.assertEqual(limits_broken(data), [])
        for data, trace in zip(inputs, traces):
            run, count = (data["examples"], data["batchSize"], data["accumulate"], data["epochs"]), trace["count"]
            self.assertEqual(walk(*run), (count["steps"], count["batches"] * data["epochs"], count["lastBatch"], count["lastGroup"]), "the walked loop takes the steps counted, and ends on the micro-batch and the group left over")
            self.assertEqual(walk(*run, drop=True)[0], trace["practice"]["dropping"])
            self.assertEqual(walk(30, data["batchSize"], data["accumulate"], 2, drop=True)[0], 0, "on 30 examples the loop that drops takes no step")
        summary = ("steps", "warmup", "warmupShare", "last", "mean")
        features = [(trace["count"], fraction_of(trace), {key: trace["shipped"][key] for key in summary}, {key: trace["counted"][key] for key in summary}, trace["practice"]) for trace in traces]
        self.assertEqual(features, [
            ({"batches": 251, "lastBatch": 13, "inEpoch": 84, "lastGroup": 2, "steps": 420}, 3, {"steps": 1254, "warmup": 125, "warmupShare": "0.2976", "last": "0.8418", "mean": "0.8144"},
             {"steps": 420, "warmup": 42, "warmupShare": "0.1000", "last": "0.0000", "mean": "0.5024"}, {"dropping": 415, "tiny": 0}),
            ({"batches": 2583, "lastBatch": 3, "inEpoch": 323, "lastGroup": 7, "steps": 1292}, 8, {"steps": 10330, "warmup": 1033, "warmupShare": "0.7995", "last": "0.9981", "mean": "0.6005"},
             {"steps": 1292, "warmup": 129, "warmupShare": "0.0998", "last": "0.0000", "mean": "0.5008"}, {"dropping": 1288, "tiny": 0})])
        # Each run reaches the part of its schedule that its caption names, to within half a point.
        for trace in traces:
            self.assertLessEqual(abs(trace["count"]["steps"] / trace["shipped"]["steps"] - 1 / fraction_of(trace)), 0.005)
        self.assertEqual([[caption for _, caption in captions(data)] for data in inputs], FURTHER_CAPTIONS)
        self.assertEqual(captions(own)[4][1], "But the run has 936 steps, and training ends here, with the schedule a quarter done. Warmup took 40% of the run, "
                                              "and the last step runs at 93.3% of the peak.", "the lesson's own caption is as before")
        for data in inputs:
            for kind, caption in captions(data):
                self.assertLessEqual(len(caption) / DURATIONS[kind], 60)
                self.assertNotRegex(caption, "[\u2014\u2013]")

    def test_the_limits_of_the_figure_turn_away_what_it_cannot_draw_each_at_its_edge(self):
        """Each input at an edge is drawn, or refused at the limit it breaks: the same inputs as the node suite, whose
        model refuses each at the first of these keys, with its reason. One limit stands behind the others and refuses
        nothing they let through, as the next test shows."""
        cases = limit_cases()
        self.assertEqual((len(cases), len({name for name, _, _ in cases})), (64, 64))
        for name, data, keys in cases:
            with self.subTest(name):
                self.assertEqual(limits_broken(data), keys)
        drawn = {name: normalized(data) for name, data, keys in cases if not keys}
        self.assertEqual(len(drawn), 16)
        self.assertEqual({keys[0] for _, _, keys in cases if keys}, set(LIMITS) - {"captions pace"}, "every limit but one refuses an input first")
        named = {name: data for name, data, _ in cases}
        # An input written with 9973.0, 8.0, 4.0 and 3.0 is the lesson's, as JavaScript reads it.
        self.assertEqual(derive_trace(drawn["the lesson's run with its numbers written 9973.0, 8.0, 4.0 and 3.0"]), derive_trace())
        # The part is named to within half a point, in whole numbers: 102 steps of the 400 that shipped are a quarter,
        # exactly half a point away, and drawn; 80 of 466 are a little more than half a point from a sixth.
        quarter = derive_trace(drawn["102 steps of the 400 that shipped, exactly half a point from a quarter"])
        sixth = derive_trace(named["80 steps of the 466 that shipped, just past half a point from a sixth"])
        self.assertEqual([(trace["count"]["steps"], trace["shipped"]["steps"], fraction_of(trace)) for trace in (quarter, sixth)], [(102, 400, 4), (80, 466, 6)])
        self.assertEqual((200 * abs(4 * 102 - 400), 4 * 400, 200 * abs(6 * 80 - 466), 6 * 466), (1600, 1600, 2800, 2796))
        # The zero: with 84 steps the last step runs at 0.0% of the peak, with 82 at 0.1%. No run has 83, a prime
        # number of steps: the count is the steps of an epoch times 2 to 9 epochs.
        zero = [derive_trace(named[name])["counted"] for name in ("84 steps, the fewest whose last step prints at 0.0% of the peak", "82 steps, whose last step prints at 0.1% of the peak")]
        self.assertEqual([(schedule["steps"], percent(schedule["last"])) for schedule in zero], [(84, "0.0%"), (82, "0.1%")])
        # Thirty examples fill no group of 3 micro-batches of 11, and one group of 3 micro-batches of 10.
        self.assertEqual([practice_answer.optimizer_steps_dropping(30, size, 3, 2) for size in (11, 10)], [0, 2])
        # Python rounds a tenth of 135 steps, 13.5, to 14, as JavaScript does, but a tenth of 105, 10.5, to 10, where
        # JavaScript rounds it to 11; and it prints a rate of 1/32 at step 0 as 0.0312, where JavaScript prints 0.0313,
        # but 2/32 at step 1 alike.
        self.assertEqual((round(13.5), round(10.5), f"{1 / 32:.4f}", f"{2 / 32:.4f}"), (14, 10, "0.0312", "0.0625"))
        self.assertEqual([derive_trace(named[name])["counted"]["warmup"] for name in ("a schedule that warms up for 32 steps, sampled at step 1", "a schedule that warms up for 32 steps, sampled at step 0")], [32, 32])
        # The mean rate of the schedule built from the count is 1/2 + 1/steps, as designed: with 160 steps 0.50625.
        # Python's sum carries what each addition drops and prints it 0.5062; the rates added one by one, as JavaScript
        # adds them, come to a little more and print 0.5063. A mean that near halfway is refused. A rate of the warmup
        # is one division, the same in both, and 1/160 lies a little above 0.00625, so both print it 0.0063.
        rates = [learning_rate(step, 160, 16) for step in range(160)]
        in_order = 0.0
        for rate in rates:
            in_order += rate
        self.assertEqual((f"{sum(rates) / 160:.4f}", f"{in_order / 160:.4f}", f"{1 / 160:.4f}", str(Decimal(1 / 160))[:26]), ("0.5062", "0.5063", "0.0063", "0.006250000000000000346944"))
        self.assertEqual([derive_trace(named[name])["count"]["steps"] for name in ("160 steps, whose mean rate as designed is 1/2 + 1/160, 0.50625, halfway as a sum", "800 steps, whose mean rate as designed is 1/2 + 1/800, 0.50125, halfway as a sum")], [160, 800])
        self.assertEqual(derive_trace(drawn["a warmup of 160 steps sampled at step 0, a rate of 1/160 that lies just above 0.00625 and both print alike"])["shipped"]["warmup"], 160)
        for name, data in drawn.items():
            with self.subTest(name):
                self.assertLessEqual(max(len(caption) / DURATIONS[kind] for kind, caption in captions(data)), 60)

    def test_the_limit_that_stands_behind_the_others_refuses_nothing_they_let_through(self):
        """The model checks that no caption is read faster than 60 characters a second, and that cannot refuse a run
        the other limits let through. Every number the captions state is written here at the widest the limits allow,
        each taken alone, so no caption of a run drawn is longer than these; and these are read at less than 50
        characters a second. A micro-batch of fewer than 3 examples, or a group of fewer than 3 micro-batches, always
        leaves fewer than 2 over, so a run drawn has at most 33,333 micro-batches and 11,111 steps an epoch, 99,999
        steps in all, and the schedule that shipped at most 299,997 steps, with a warmup of 30,000."""
        self.assertEqual({examples % size for examples in range(1, 2000) for size in (1, 2)} | {batches % accumulate for batches in range(1, 2000) for accumulate in (1, 2)}, {0, 1})
        self.assertEqual((groups(EXAMPLES_MAX, 3), groups(groups(EXAMPLES_MAX, 3), 3) * EPOCHS_MAX, shipped_steps(EXAMPLES_MAX, 3, EPOCHS_MAX), round(WARMUP_SHARE * 299997)), (33333, 99999, 299997, 30000))
        widest = {"run": {"examples": EXAMPLES_MAX, "batchSize": BATCH_MAX, "accumulate": ACCUMULATE_MAX, "epochs": EPOCHS_MAX},
                  "count": {"batches": 99999, "lastBatch": 998, "inEpoch": 99999, "lastGroup": 7, "steps": 37499},
                  "shipped": {"steps": 299997, "warmup": 99999, "warmupShare": "0.9900", "last": "1.0000", "mean": "1.0000"},
                  "counted": {"steps": 99999, "warmup": 99999, "warmupShare": "0.9900", "last": "1.0000", "mean": "1.0000"},
                  "practice": {"dropping": 99999, "tiny": 0}}
        self.assertEqual(FRACTION[fraction_of(widest)], "an eighth", "the longest of the words for the part")
        pace = max(len(caption) / DURATIONS[kind] for kind, caption in captions_of(widest))
        self.assertLess(pace, 50)
        self.assertEqual(round(pace, 2), 42.17)


if __name__ == "__main__":
    unittest.main()
