"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: the training loop is compared
with an independent one that keeps no dictionary of state and reads its
learning rates from a table built another way (lesson_support.py). The seeded
property checks and the measurement of what shipped live beside this file in
test_measurements.py."""
import contextlib
import copy
import json
import math
import random
import re
import unittest
from unittest import mock

from lesson_support import FIXTURES, NAMES, PACKAGE, expected, replay, run_alone, run_source_alone, schedule
from resume_checkpoint import practice_answer, solution
from resume_checkpoint.solution import (BATCH_NOISE, CHECKPOINT_AT, MOMENTUM, PEAK, STEPS, TARGET, WARMUP, learning_rate, load,
                                        load_weights_only, save, train)

LESSON = {name: getattr(solution, name) for name in NAMES}


def fresh():
    return {"w": 0.0, "velocity": 0.0, "step": 0}


def run_to(until):
    state = fresh()
    train(state, until)
    return state


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_a_run_of_twenty_steps_with_a_checkpoint_after_ten(self):
        self.assertEqual((TARGET, STEPS, WARMUP, PEAK, MOMENTUM, CHECKPOINT_AT), (3.0, 20, 4, 0.24, 0.7, 10))
        self.assertEqual(len(BATCH_NOISE), STEPS, "one batch for each step")
        self.assertTrue(all(-2.0 <= noise <= 2.0 for noise in BATCH_NOISE))

    def test_the_learning_rate_climbs_to_the_peak_and_then_falls_in_a_straight_line(self):
        rates = [learning_rate(step) for step in range(STEPS)]
        self.assertEqual([f"{rate:.3f}" for rate in rates],
                         ["0.060", "0.120", "0.180", "0.240", "0.240", "0.225", "0.210", "0.195", "0.180", "0.165",
                          "0.150", "0.135", "0.120", "0.105", "0.090", "0.075", "0.060", "0.045", "0.030", "0.015"])
        for rate, other in zip(rates, schedule(LESSON)):
            self.assertAlmostEqual(rate, other, places=12)
        self.assertEqual(max(rates), PEAK)
        self.assertTrue(all(rate > 0 for rate in rates))

    def test_train_runs_from_the_stored_step_and_two_halves_make_a_whole(self):
        state = fresh()
        weights = train(state, 5)
        self.assertEqual((len(weights), state["step"], weights[-1]), (5, 5, state["w"]))
        more = train(state, 12)
        self.assertEqual((len(more), state["step"]), (7, 12))
        self.assertEqual(state, run_to(12), "stopping and going on changes nothing, as long as the state is kept")
        self.assertEqual((train(state, 12), train(state, 3), state["step"]), ([], [], 12), "nothing is run when the step is already there")

    def test_an_uninterrupted_run_ends_near_the_target(self):
        whole = run_to(STEPS)
        self.assertEqual((f"{whole['w']:.4f}", whole["step"]), ("3.0199", 20))
        weight, velocity = replay(LESSON, 0.0, 0.0, range(STEPS))
        self.assertAlmostEqual(whole["w"], weight, places=9)
        self.assertAlmostEqual(whole["velocity"], velocity, places=9)

    def test_a_checkpoint_holds_the_state_exactly(self):
        first = run_to(CHECKPOINT_AT)
        text = save(first)
        self.assertIsInstance(text, str)
        back = load(text)
        self.assertEqual(back, first, "every float comes back with all of its digits")
        self.assertIsNot(back, first)
        self.assertEqual((type(back["step"]), type(back["w"])), (int, float))
        self.assertEqual((f"{first['w']:.4f}", f"{first['velocity']:.4f}", first["step"]), ("1.7288", "0.7139", 10))
        self.assertLess(len(text), 100, "three numbers: under a hundred characters of text")

    def test_a_checkpoint_without_the_step_or_the_velocity_is_refused(self):
        for missing in ("w", "velocity", "step"):
            state = run_to(CHECKPOINT_AT)
            del state[missing]
            with self.assertRaises(ValueError) as caught:
                load(json.dumps(state))
            self.assertEqual(str(caught.exception), f"the checkpoint has no {missing}")
        with self.assertRaises(ValueError):
            load(json.dumps({"w": 1.7288}))

    def test_what_shipped_starts_the_count_again_and_ends_somewhere_else(self):
        first = run_to(CHECKPOINT_AT)
        shipped = load_weights_only(save(first))
        self.assertEqual(shipped, {"w": first["w"], "velocity": 0.0, "step": 0})
        train(shipped, STEPS - CHECKPOINT_AT)
        self.assertEqual((f"{shipped['w']:.4f}", shipped["step"]), ("2.1461", 10))
        self.assertAlmostEqual(shipped["w"], replay(LESSON, first["w"], 0.0, range(STEPS - CHECKPOINT_AT))[0], places=9)
        self.assertEqual(f"{abs(shipped['w'] - run_to(STEPS)['w']):.4f}", "0.8738")

    def test_a_run_resumed_from_a_complete_checkpoint_is_the_uninterrupted_run(self):
        whole = run_to(STEPS)
        for position in range(0, STEPS + 1):
            resumed = load(save(run_to(position)))
            train(resumed, STEPS)
            self.assertEqual(resumed, whole, f"checkpoint after step {position}")

    def test_which_missing_piece_costs_what(self):
        first, whole = run_to(CHECKPOINT_AT), run_to(STEPS)
        no_velocity = {"w": first["w"], "velocity": 0.0, "step": first["step"]}
        train(no_velocity, STEPS)
        no_step = {"w": first["w"], "velocity": first["velocity"], "step": 0}
        train(no_step, STEPS - CHECKPOINT_AT)
        self.assertEqual((f"{abs(no_velocity['w'] - whole['w']):.4f}", f"{abs(no_step['w'] - whole['w']):.4f}"), ("0.0078", "0.8730"))

    def test_inputs_are_not_modified(self):
        noise = list(BATCH_NOISE)
        first = run_to(CHECKPOINT_AT)
        before = copy.deepcopy(first)
        text = save(first)
        load(text)
        load_weights_only(text)
        self.assertEqual((first, BATCH_NOISE), (before, noise))


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its load_with_rng replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def load_with_rng(text):")
        end = starter.index('if __name__ == "__main__":')
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertTrue(result.stdout.startswith("NOT OK: the resumed run ends at w = 2.6923 and the uninterrupted run at w = 3.4812\n"), result.stdout)
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_handing_the_lists_from_json_straight_to_setstate_is_a_type_error(self):
        straight = '''def load_with_rng(text):
    saved = json.loads(text)
    rng = random.Random()
    rng.setstate(saved["rng"])
    state = {"w": saved["w"], "velocity": saved["velocity"], "step": saved["step"]}
    return state, rng'''
        result = run_source_alone(self.edited_starter(straight))
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("TypeError: state vector must be a tuple", result.stderr)

    def test_starter_check_catches_a_version_that_loses_the_training_state(self):
        forgetful = '''def load_with_rng(text):
    saved = json.loads(text)
    version, numbers, last = saved["rng"]
    rng = random.Random()
    rng.setstate((version, tuple(numbers), last))
    return {"w": saved["w"], "velocity": 0.0, "step": 0}, rng'''
        result = run_source_alone(self.edited_starter(forgetful))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertTrue(result.stdout.startswith("NOT OK: the training state has to come back as it was saved; got "), result.stdout)
        self.assertEqual(result.stderr, "")

    def test_a_version_that_reads_the_state_by_index_also_prints_the_expected_output(self):
        by_index = '''def load_with_rng(text):
    saved = json.loads(text)
    rng = random.Random(0)
    rng.setstate((saved["rng"][0], tuple(saved["rng"][1]), saved["rng"][2]))
    state = {}
    for name in ("w", "velocity", "step"):
        state[name] = saved[name]
    return state, rng'''
        result = run_source_alone(self.edited_starter(by_index))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_rebuilds_the_generator_where_it_stopped(self):
        seed = practice_answer.SEED
        whole = fresh()
        practice_answer.train_noisy(whole, random.Random(seed), STEPS)
        self.assertEqual(f"{whole['w']:.4f}", "3.4812")
        for position in range(0, STEPS + 1):
            first, rng = fresh(), random.Random(seed)
            practice_answer.train_noisy(first, rng, position)
            text = practice_answer.save_with_rng(first, rng)
            resumed, restored = practice_answer.load_with_rng(text)
            self.assertEqual(resumed, first)
            self.assertEqual(restored.getstate(), rng.getstate(), "the same generator, and not the one that made it")
            self.assertIsNot(restored, rng)
            practice_answer.train_noisy(resumed, restored, STEPS)
            self.assertEqual(resumed, whole, f"checkpoint after step {position}")

    def test_json_turns_the_tuples_of_a_generator_state_into_lists(self):
        state = random.Random(5).getstate()
        self.assertEqual((type(state), type(state[1]), len(state[1])), (tuple, tuple, 625))
        back = json.loads(json.dumps(state))
        self.assertEqual((type(back), type(back[1])), (list, list))
        self.assertEqual((back[0], tuple(back[1]), back[2]), state, "the numbers survive; only the kind of container changes")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        first = "import json"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(starter, first, "def load_with_rng"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(starter, 'if __name__ == "__main__":'))
        self.assertEqual(segment(starter, "TARGET = 3.0", "SEED = 5"), segment(text, "TARGET = 3.0", "# Every step trains on another batch"), "the practice runs with the same settings")
        self.assertEqual(segment(starter, "def learning_rate", "def train_noisy"), segment(text, "def learning_rate", "def train("), "and the same schedule")


def lesson_input():
    return json.loads((FIXTURES / "run.json").read_text(encoding="utf-8"))


def settings_of(data):
    """A run's settings under the names of solution.py, the way the seeded tests patch them in."""
    return {"TARGET": data["target"], "STEPS": data["steps"], "WARMUP": data["warmup"], "PEAK": data["peak"], "MOMENTUM": data["momentum"],
            "BATCH_NOISE": data["batchNoise"]}


def practice_of(data, seed):
    """The practice answer's two ends on a run's settings: the uninterrupted noisy run, and the run resumed with a
    generator started again from the seed, as derive_trace() computes them for the lesson's run."""
    steps, at = data["steps"], data["checkpointAt"]
    with mock.patch.multiple(practice_answer, TARGET=data["target"], STEPS=steps, WARMUP=data["warmup"], PEAK=data["peak"],
                             MOMENTUM=data["momentum"], CHECKPOINT_AT=at, SEED=seed):
        noisy = fresh()
        practice_answer.train_noisy(noisy, random.Random(seed), steps)
        half, rng = fresh(), random.Random(seed)
        practice_answer.train_noisy(half, rng, at)
        restarted = dict(half)
        practice_answer.train_noisy(restarted, random.Random(seed), steps)
    return {"seed": seed, "whole": f"{noisy['w']:.4f}", "restarted": f"{restarted['w']:.4f}"}


def raw_run(data=None):
    """The three runs from the real functions, before anything is printed: on solution.py's own settings, or on a
    run's settings patched into it."""
    steps, at = (STEPS, CHECKPOINT_AT) if data is None else (data["steps"], data["checkpointAt"])
    with contextlib.nullcontext() if data is None else mock.patch.multiple(solution, **settings_of(data)):
        whole = fresh()
        whole_weights = train(whole, steps)
        first = fresh()
        train(first, at)
        text = save(first)
        shipped = load_weights_only(text)
        shipped_weights = train(shipped, steps - at)
        resumed = load(text)
        resumed_weights = train(resumed, steps)
        rates = [learning_rate(step) for step in range(steps)]
    return {"whole": whole, "whole_weights": whole_weights, "first": first, "shipped": shipped, "shipped_weights": shipped_weights,
            "resumed": resumed, "resumed_weights": resumed_weights, "rates": rates}


def derive_trace(data=None):
    """Everything the animation needs, from the real functions, as text with
    a fixed number of decimals: the learning rate of every step, the weight
    after every step of the uninterrupted run, of what shipped, and of the
    resumed run, the state in the checkpoint, the three ends, and the
    practice answer's ends. The animation's JavaScript port must reproduce
    this exactly. With no data it is the lesson's run on solution.py's own
    settings; a further run is traced on its settings and keeps the practice
    ends it carries, which the further test checks against practice_answer.py."""
    four = lambda values: [f"{value:.4f}" for value in values]
    raw = raw_run(data)
    steps, at, target = (STEPS, CHECKPOINT_AT, TARGET) if data is None else (data["steps"], data["checkpointAt"], data["target"])
    whole, first, shipped, resumed = raw["whole"], raw["first"], raw["shipped"], raw["resumed"]
    rates = [f"{rate:.3f}" for rate in raw["rates"]]
    if data is None:
        seed = practice_answer.SEED
        noisy = fresh()
        practice_answer.train_noisy(noisy, random.Random(seed), STEPS)
        half, rng = fresh(), random.Random(seed)
        practice_answer.train_noisy(half, rng, CHECKPOINT_AT)
        restarted = dict(half)
        practice_answer.train_noisy(restarted, random.Random(seed), STEPS)
        practice = {"seed": seed, "whole": f"{noisy['w']:.4f}", "restarted": f"{restarted['w']:.4f}"}
    else:
        practice = dict(data["practice"])
    return {
        "steps": steps, "checkpointAt": at, "target": target,
        "rates": rates,
        "whole": four(raw["whole_weights"]),
        "checkpoint": {"w": f"{first['w']:.4f}", "velocity": f"{first['velocity']:.4f}", "step": first["step"]},
        "shipped": {"weights": four(raw["shipped_weights"]), "rates": rates[:steps - at],
                    "end": f"{shipped['w']:.4f}", "away": f"{abs(shipped['w'] - whole['w']):.4f}"},
        "resumed": {"weights": four(raw["resumed_weights"]), "end": f"{resumed['w']:.4f}", "same": resumed == whole},
        "end": f"{whole['w']:.4f}",
        "practice": practice,
    }


DURATIONS = [4.2, 4.4, 4.0, 5.0, 4.8, 4.4]     # the six steps of the model's timeline, in seconds


def captions(trace):
    """The six captions, as the model's buildTimeline writes them."""
    steps, at, rates, checkpoint, shipped, resumed, practice = (trace["steps"], trace["checkpointAt"], trace["rates"], trace["checkpoint"],
                                                                 trace["shipped"], trace["resumed"], trace["practice"])
    peak = sorted(rates)[-1]
    warmup = rates.index(peak) + 1
    return [
        f"A fine-tune of {steps} steps on one weight. The learning rate climbs for {warmup} steps to {peak}, and then falls in a straight line. This is the run as it was planned.",
        f"Left alone, the run takes the weight from 0 to {trace['end']}, close to the {trace['target']:.1f} that fits the data.",
        f"A checkpoint is written after step {at}: the weight is {checkpoint['w']}, the velocity {checkpoint['velocity']}, and the step is {checkpoint['step']}. Then the machine is lost.",
        f"What shipped read the weight alone. The count started again at 0: the learning rate climbed a second time, the momentum was gone, and the first {steps - at} batches were trained on twice. It ends at {shipped['end']}, {shipped['away']} away.",
        f"Read the step and the velocity back as well, and the run goes on at step {checkpoint['step']} with a learning rate of {rates[at]}. It ends at {resumed['end']}: the same number as the uninterrupted run.",
        f"Practice variation: a real run also draws random numbers. Save the state of the generator too, or the resumed run ends at {practice['restarted']} where {practice['whole']} belongs.",
    ]


# The model's limits (resumeModel.js), mirrored: the edges of what the figure can draw truthfully.
SETTINGS = ("target", "steps", "warmup", "peak", "momentum", "checkpointAt", "batchNoise", "practice")
END = re.compile(r"-?[0-9]+\.[0-9]{4}")
MAX_STEPS = 248             # 500 px over 248 steps is 2.016 px a step; over 252 it would be 1.984, less than the 2 px line
PLOT_X, PLOT_W, FACTS_X = 84, 500, 624
WEIGHT_MAX, RATE_MAX, WEIGHT_H = 4.8, 0.26, 156
CHAR = 0.6 * 10.5           # a character of a 10.5 px label at 0.6 em
LABEL_END = 8 + len("checkpoint, then the machine is lost") * CHAR


def is_whole(value):
    return isinstance(value, int) and not isinstance(value, bool)


def is_number(value):
    return isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value)


def prints_apart(value, decimals):
    """A value that JavaScript's toFixed and Python's format print with different last digits: one exactly halfway
    between two printed numbers (for three decimals an odd multiple of 1/16, for four of 1/32, both exact in binary),
    where JavaScript takes the number above and Python the even one, which here is the one below."""
    if not math.isfinite(value):
        return False
    halves = abs(value) * (16 if decimals == 3 else 32)
    return halves == int(halves) and int(halves) % 2 == 1 and math.floor(abs(value) * 10 ** decimals) % 2 == 0


def input_broken(data):
    """Mirror of the model's refuseInput(): the limits a run's settings break, in the model's order."""
    if not (isinstance(data, dict) and sorted(data) == sorted(SETTINGS)):
        return ["settings"]
    steps = data["steps"]
    if not (is_whole(steps) and steps % 4 == 0 and 4 <= steps <= MAX_STEPS):
        return ["steps"]
    warmup, peak, momentum, target, at, noise, practice = (data["warmup"], data["peak"], data["momentum"], data["target"],
                                                           data["checkpointAt"], data["batchNoise"], data["practice"])
    keys = []
    if not (is_whole(warmup) and 2 <= warmup <= steps - 2):
        keys.append("warmup")
    if not (is_number(peak) and 0 < peak <= RATE_MAX):
        keys.append("peak")
    if not (is_number(momentum) and 0 < momentum < 1):
        keys.append("momentum")
    if not (is_number(target) and round(target, 1) == target and 0.4 <= target <= WEIGHT_MAX):
        keys.append("target")
    if not (is_whole(at) and steps <= 2 * at and PLOT_X + PLOT_W * at / steps + LABEL_END + CHAR <= FACTS_X):
        keys.append("checkpoint")
    if not (isinstance(noise, list) and len(noise) == steps and all(is_number(value) for value in noise)):
        keys.append("noise")
    if not (isinstance(practice, dict) and sorted(practice) == ["restarted", "seed", "whole"] and is_whole(practice["seed"])
            and all(isinstance(practice[end], str) and END.fullmatch(practice[end]) for end in ("whole", "restarted"))
            and practice["whole"] != practice["restarted"]):
        keys.append("practice")
    return keys


def limits_broken(data):
    """Mirror of the model's refuseInput(), refuseRun() and refusePace(): every limit a run breaks, in the model's
    order, which throws at the first. A run the functions cannot read stops at its settings."""
    keys = input_broken(data)
    if keys:
        return keys
    raw = raw_run(data)
    whole, first, shipped = raw["whole"], raw["first"], raw["shipped"]
    away = abs(shipped["w"] - whole["w"])
    if any(prints_apart(rate, 3) for rate in raw["rates"]) or any(
            prints_apart(value, 4) for value in [*raw["whole_weights"], *raw["shipped_weights"], first["w"], first["velocity"], shipped["w"], away]):
        return ["ties"]
    if not all(0 <= value <= WEIGHT_MAX for value in [*raw["whole_weights"], *raw["shipped_weights"]]):
        keys.append("plot")
    rates = [f"{rate:.3f}" for rate in raw["rates"]]
    if rates.index(sorted(rates)[-1]) + 1 != data["warmup"]:
        keys.append("warmup read")
    if not abs(whole["w"] - data["target"]) < 0.05:
        keys.append("close")
    if f"{first['velocity']:.4f}" in ("0.0000", "-0.0000"):
        keys.append("momentum gone")
    if away * WEIGHT_H / WEIGHT_MAX < 2:
        keys.append("away")
    if max(len(text) / seconds for text, seconds in zip(captions(derive_trace(data)), DURATIONS)) > 60:
        keys.append("pace")
    return keys


def limit_cases():
    """The runs at the edges of the figure's limits, with the limits each breaks in the model's order: the same runs as
    LIMIT_CASES in the node suite, which checks the model's message for each."""
    own = lesson_input()
    longer, short = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))

    def run(target, steps, warmup, peak, momentum, at, noise):
        return {"target": target, "steps": steps, "warmup": warmup, "peak": peak, "momentum": momentum, "checkpointAt": at,
                "batchNoise": noise, "practice": {"seed": 1, "whole": "1.0000", "restarted": "2.0000"}}

    def but(base, **changes):
        return {**copy.deepcopy(base), **changes}

    half = [-1.0, 0.2, -0.5, 0.4, 0.5, -1.7, -1.9, 1.3, -1.0, -1.1, 2.0, -0.1, 1.3, -0.1, 0.6, -1.4, 0.5, 1.5, 0.1, 1.0, 0.7, -1.7, 1.0, 0.4,
            -0.8, -1.9, 1.5, -0.1]
    long_run = run(2.2, 248, 30, 0.12, 0.6, 148, [1.0] * 140 + [0.0] * 108)
    return [
        ("the lesson's run", own, []),
        ("the longer run", longer, []),
        ("the short run", short, []),
        ("a run without its practice line", {key: value for key, value in own.items() if key != "practice"}, ["settings"]),
        ("a run with a key more", but(own, seed=1), ["settings"]),
        ("a run with a key renamed", {("momentun" if key == "momentum" else key): value for key, value in copy.deepcopy(own).items()}, ["settings"]),
        ("a list for settings", [own], ["settings"]),
        ("a run of 18 steps", but(own, steps=18), ["steps"]),
        ("a run of 252 steps", but(own, steps=252), ["steps"]),
        ("a run of 0 steps", but(own, steps=0), ["steps"]),
        ("steps as text", but(own, steps="20"), ["steps"]),
        ("a run of 4 steps", run(1.5, 4, 2, 0.24, 0.5, 2, [-1.6, 0.8, 0.6, 1.8]), []),
        ("a run of 248 steps, its checkpoint after step 148", long_run, []),
        ("a run of 248 steps, its checkpoint after step 149", but(long_run, checkpointAt=149), ["checkpoint"]),
        ("a warmup of 1", but(own, warmup=1), ["warmup"]),
        ("a warmup of 2.5", but(own, warmup=2.5), ["warmup"]),
        ("a warmup 2 steps short of the end", run(2.0, 16, 14, 0.24, 0.6, 9, [1.4, 1.0, -0.3, -1.0, 0.0, -0.4, 1.1, -0.8, -0.1, 0.3, 1.6, 0.0, -0.9, 1.0,
                                                                              0.5, -1.0]), []),
        ("a warmup 1 step short of the end", but(own, warmup=19), ["warmup"]),
        ("a peak of 0", but(own, peak=0), ["peak"]),
        ("a peak as text", but(own, peak="0.24"), ["peak"]),
        ("a peak of 0.26", run(2.6, 20, 4, 0.26, 0.6, 10, [-1.5, 1.4, 1.1, -1.0, 0.0, -0.2, 0.6, 1.2, -1.6, -1.9, 1.3, -0.3, 1.0, -2.0, -0.2, 0.9, -1.1,
                                                            1.8, 1.6, -1.9]), []),
        ("a peak of 0.261", but(own, peak=0.261), ["peak"]),
        ("a momentum of 0", but(own, momentum=0), ["momentum"]),
        ("a momentum as text", but(own, momentum="0.7"), ["momentum"]),
        ("a momentum of 1", but(own, momentum=1), ["momentum"]),
        ("a target of 0.3", but(own, target=0.3), ["target"]),
        ("a target as text", but(own, target="3.0"), ["target"]),
        ("a target of 0.4", run(0.4, 20, 4, 0.12, 0.5, 10, [-0.3, 0.0, -0.1, 0.1, 0.1, -0.4, -0.5, 0.3, -0.2, -0.3, 0.5, 0.0, 0.3, 0.0, 0.1, -0.3, 0.1,
                                                             0.4, 0.0, 0.2]), []),
        ("a target of 4.9", but(own, target=4.9), ["target"]),
        ("a target of 2.45", but(own, target=2.45), ["target"]),
        ("a checkpoint before half the run", but(longer, checkpointAt=13), ["checkpoint"]),
        ("a checkpoint at half the run", but(longer, checkpointAt=14, batchNoise=half), []),
        ("a checkpoint after step 16 of 28", but(longer, checkpointAt=16, batchNoise=half), []),
        ("a checkpoint after step 17 of 28", but(longer, checkpointAt=17), ["checkpoint"]),
        ("a checkpoint after step 12 of 20", but(own, checkpointAt=12), ["checkpoint"]),
        ("a checkpoint after half a step more", but(longer, checkpointAt=15.5), ["checkpoint"]),
        ("a batch too few", but(own, batchNoise=own["batchNoise"][:-1]), ["noise"]),
        ("a batch as text", but(own, batchNoise=["0.5"] + own["batchNoise"][1:]), ["noise"]),
        ("the batch noise as text", but(own, batchNoise="0" * 20), ["noise"]),
        ("practice ends that agree", but(own, practice={"seed": 5, "whole": "3.4812", "restarted": "3.4812"}), ["practice"]),
        ("a practice end of three decimals", but(own, practice={"seed": 5, "whole": "3.481", "restarted": "2.6923"}), ["practice"]),
        ("a practice seed of true", but(own, practice={"seed": True, "whole": "3.4812", "restarted": "2.6923"}), ["practice"]),
        ("practice ends as numbers", but(own, practice={"seed": 5, "whole": 3.4812, "restarted": 2.6923}), ["practice"]),
        ("several limits at once", but(own, warmup=1, peak=0.3, momentum=1.2, target=5.0), ["warmup", "peak", "momentum", "target"]),
        ("a learning rate halfway between two printed numbers", but(own, peak=0.125, warmup=2), ["ties"]),
        ("a weight halfway between two printed numbers", run(1.0, 4, 2, 0.25, 0.5, 2, [1.75, 0.0, 0.0, 0.0]), ["ties"]),
        ("a weight of what shipped halfway between two printed numbers", run(1.0, 4, 2, 0.25, 0.5, 2, [-2.125, 0.34375, 0.15625, 2.46875]), ["ties"]),
        ("a velocity halfway between two printed numbers", run(1.0, 4, 2, 0.25, 0.5, 2, [0.625, 2.1875, 0.34375, -1.84375]), ["ties"]),
        ("a distance halfway between two printed numbers", run(1.0, 4, 2, 0.25, 0.5, 2, [-2.625, 0.96875, 1.375, -0.1875]), ["ties"]),
        ("a learning rate halfway that both print alike", run(2.0, 16, 2, 0.1875, 0.6, 9, [1.8, 1.8, -1.8, -1.7, 1.3, 0.9, 0.7, -0.8, 0.4, 0.4, 0.3, -1.4, -0.3,
                                                                                        -0.4, 0.9, 2.0]), []),
        ("a run that leaves the chart", but(own, batchNoise=[value - 2 for value in own["batchNoise"]]), ["plot", "close"]),
        ("a run that dips below the chart", but(own, batchNoise=[7.0] + own["batchNoise"][1:]), ["plot"]),
        ("rates that print the peak a step early", but(own, warmup=18, peak=0.005), ["warmup read", "close"]),
        ("the short run with its last batch 4 higher", but(short, batchNoise=short["batchNoise"][:-1] + [short["batchNoise"][-1] + 4]), ["close"]),
        ("a run that ends just within reading of its target", but(longer, batchNoise=[0.7, -1.6, 0.5, 1.4, 1.3, 0.1, 0.5, -0.5, 0.1, -1.6, 0.7, 0.4, -0.9, -0.5,
                                                                                        0.9, -0.2, 1.8, 1.9, 1.4, -1.6, -1.7, -0.8, -0.6, 0.8, 1.3, 0.3, 0.6, 0.3]), []),
        ("a velocity of zero in the checkpoint", but(short, batchNoise=[1.8, 1.8, -1.8, -1.7, 1.3, 0.9, 0.7, -0.8, 0.3758019116759691, 0.4, 0.3, -1.4,
                                                                        -0.3, -0.4, 0.9, 2.0]), ["momentum gone"]),
        ("a velocity a hair below zero in the checkpoint", but(short, batchNoise=[1.8, 1.8, -1.8, -1.7, 1.3, 0.9, 0.7, -0.8, 0.37580091167596913, 0.4, 0.3,
                                                                                   -1.4, -0.3, -0.4, 0.9, 2.0]), ["momentum gone"]),
        ("what shipped ends next to the run", but(longer, batchNoise=[-1.8, 0.8, -1.4, -0.1, 0.7, 1.2, -0.2, 0.0, -1.9, -0.3, -0.5, 1.4, 0.2, 1.0, -0.3,
                                                                      -1.3, 1.4, 1.3, -0.5, -1.6, 0.0, 0.0, 1.1, 0.4, 0.0, 0.3, -0.5, -1.8]), ["away"]),
        ("what shipped ends within a line's width", but(longer, batchNoise=[-0.6, 1.3, -0.6, -1.8, -0.1, 0.9, 0.7, -1.7, 0.0, -1.2, -1.9, 1.9, 0.8, -0.6, 1.1,
                                                                            1.2, -2.0, -0.5, -0.8, -1.8, 1.0, 1.5, -0.1, 1.3, 0.2, -0.4, 0.3, 1.3]), ["away"]),
        ("what shipped ends just over a line's width away", but(longer, batchNoise=[1.6, -0.1, -0.1, 0.2, 1.4, 0.9, 1.6, -0.8, -1.0, 1.5, -0.7, -0.3, 1.8,
                                                                                    -0.1, -0.1, -1.8, -1.3, 1.2, 0.5, -1.6, 0.6, 1.7, -0.3, -0.5, 0.1, -0.8,
                                                                                    -0.8, -1.9]), []),
        ("practice ends of fifty-eight digits", but(own, practice={"seed": 5, "whole": "1" * 58 + ".0000", "restarted": "2" * 58 + ".0000"}), []),
        ("practice ends of fifty-nine digits", but(own, practice={"seed": 5, "whole": "1" * 59 + ".0000", "restarted": "2" * 59 + ".0000"}), ["pace"]),
    ]


class AnimationFixtures(unittest.TestCase):
    """The page's animation runs on run.json and replays expected-trace.json;
    both are pinned to the lesson files here, so the picture cannot drift."""

    def test_run_fixture_is_the_lesson_input(self):
        fixture = json.loads((FIXTURES / "run.json").read_text(encoding="utf-8"))
        trace = derive_trace()
        self.assertEqual(fixture, {"target": TARGET, "steps": STEPS, "warmup": WARMUP, "peak": PEAK, "momentum": MOMENTUM, "checkpointAt": CHECKPOINT_AT,
                                   "batchNoise": BATCH_NOISE, "practice": trace["practice"]})

    def test_expected_trace_is_what_the_solution_does(self):
        fixture = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        trace = derive_trace()
        self.assertEqual(fixture, trace)
        self.assertEqual((trace["end"], trace["shipped"]["end"], trace["shipped"]["away"], trace["resumed"]["end"], trace["resumed"]["same"]), ("3.0199", "2.1461", "0.8738", "3.0199", True))
        self.assertEqual(trace["checkpoint"], {"w": "1.7288", "velocity": "0.7139", "step": 10})
        self.assertEqual(trace["resumed"]["weights"], trace["whole"][CHECKPOINT_AT:], "the resumed run retraces the uninterrupted one")
        self.assertEqual(trace["shipped"]["rates"], trace["rates"][:10], "what shipped ran the first ten learning rates again")
        self.assertEqual(trace["practice"], {"seed": 5, "whole": "3.4812", "restarted": "2.6923"})

    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        traces = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))
        self.assertEqual(len(inputs), 2)
        self.assertEqual([derive_trace(data) for data in inputs], traces)
        self.assertEqual(derive_trace(lesson_input()), derive_trace(), "traced from run.json, the lesson's own run is the one solution.py's settings give")
        for data, trace in zip(inputs, traces):
            steps, at = data["steps"], data["checkpointAt"]
            self.assertEqual(limits_broken(data), [], "a run the figure can draw")
            self.assertEqual(data["practice"], practice_of(data, data["practice"]["seed"]), "the practice ends are what practice_answer.py does on these settings")
            # The loop of lesson_support, which keeps no state and reads its rates from a table built another way.
            settings = settings_of(data)
            end, _ = replay(settings, 0.0, 0.0, range(steps))
            weight, velocity = replay(settings, 0.0, 0.0, range(at))
            restarted, _ = replay(settings, weight, 0.0, range(steps - at))
            resumed, _ = replay(settings, weight, velocity, range(at, steps))
            for value, printed in [(end, trace["end"]), (weight, trace["checkpoint"]["w"]), (velocity, trace["checkpoint"]["velocity"]),
                                   (restarted, trace["shipped"]["end"]), (abs(restarted - end), trace["shipped"]["away"]), (resumed, trace["resumed"]["end"])]:
                self.assertAlmostEqual(value, float(printed), delta=0.00005)
            self.assertEqual(trace["rates"], [f"{rate:.3f}" for rate in schedule(settings)])
            self.assertEqual(trace["checkpoint"]["step"], at)
            self.assertEqual(trace["resumed"]["weights"], trace["whole"][at:], "the resumed run retraces the uninterrupted one")
            self.assertTrue(trace["resumed"]["same"])
            self.assertEqual(trace["shipped"]["rates"], trace["rates"][:steps - at], "what shipped ran the first rates again")
        self.assertEqual([captions(trace) for trace in traces], [
            ["A fine-tune of 28 steps on one weight. The learning rate climbs for 5 steps to 0.160, and then falls in a straight line. This is the run as it was planned.",
             "Left alone, the run takes the weight from 0 to 2.4145, close to the 2.4 that fits the data.",
             "A checkpoint is written after step 15: the weight is 2.8363, the velocity 0.3985, and the step is 15. Then the machine is lost.",
             "What shipped read the weight alone. The count started again at 0: the learning rate climbed a second time, the momentum was gone, and the first 13 batches were trained on twice. It ends at 3.3656, 0.9511 away.",
             "Read the step and the velocity back as well, and the run goes on at step 15 with a learning rate of 0.090. It ends at 2.4145: the same number as the uninterrupted run.",
             "Practice variation: a real run also draws random numbers. Save the state of the generator too, or the resumed run ends at 2.8746 where 2.3906 belongs."],
            ["A fine-tune of 16 steps on one weight. The learning rate climbs for 2 steps to 0.220, and then falls in a straight line. This is the run as it was planned.",
             "Left alone, the run takes the weight from 0 to 1.4987, close to the 1.5 that fits the data.",
             "A checkpoint is written after step 9: the weight is 1.5450, the velocity -3.4775, and the step is 9. Then the machine is lost.",
             "What shipped read the weight alone. The count started again at 0: the learning rate climbed a second time, the momentum was gone, and the first 7 batches were trained on twice. It ends at 0.7415, 0.7572 away.",
             "Read the step and the velocity back as well, and the run goes on at step 9 with a learning rate of 0.110. It ends at 1.4987: the same number as the uninterrupted run.",
             "Practice variation: a real run also draws random numbers. Save the state of the generator too, or the resumed run ends at 1.2930 where 1.9368 belongs."],
        ])
        self.assertEqual(captions(derive_trace()), [beat for beat in captions(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")))])

    def test_the_limits_of_the_figure_turn_away_what_it_cannot_draw_each_at_its_edge(self):
        cases = limit_cases()
        self.assertEqual((len(cases), len({name for name, _, _ in cases}), sum(1 for _, _, keys in cases if not keys)), (62, 62, 14))
        for name, data, keys in cases:
            with self.subTest(name):
                self.assertEqual(limits_broken(data), keys)
        self.assertEqual({keys[0] for _, _, keys in cases if keys}, {"settings", "steps", "warmup", "peak", "momentum", "target", "checkpoint", "noise", "practice",
                                                                       "ties", "plot", "warmup read", "close", "momentum gone", "away", "pace"}, "every limit refuses a run")
        own = lesson_input()
        # Every run length and every checkpoint, against the edge in whole numbers: from half of the run to the last step
        # whose label, 8 px after its line and 226.8 px long, ends 6.3 px before the facts at 624 px, which is
        # 500 at / steps <= 298.9, or 5000 at <= 2989 steps.
        lasts = []
        for steps in range(4, MAX_STEPS + 1, 4):
            drawn = [at for at in range(1, steps) if "checkpoint" not in input_broken({**own, "steps": steps, "warmup": 2, "checkpointAt": at, "batchNoise": [0.0] * steps})]
            self.assertEqual(drawn, [at for at in range(steps // 2, steps) if 5000 * at <= 2989 * steps], steps)
            lasts.append(drawn[-1])
        self.assertEqual((lasts[:8], lasts[-1], sum(last - steps // 2 + 1 for last, steps in zip(lasts, range(4, MAX_STEPS + 1, 4)))),
                         ([2, 4, 7, 9, 11, 14, 16, 19], 148, 794))
        # The other edges of the settings, scanned: the run lengths, the warmups of a run of 20, the peaks and the targets.
        broken = lambda key, **changes: key in input_broken({**own, **changes})
        self.assertEqual([steps for steps in range(0, 300) if not broken("steps", steps=steps, batchNoise=[0.0] * steps)], list(range(4, 249, 4)))
        self.assertEqual([warmup for warmup in range(0, 21) if not broken("warmup", warmup=warmup)], list(range(2, 19)))
        self.assertEqual([peak / 1000 for peak in range(0, 300) if not broken("peak", peak=peak / 1000)], [peak / 1000 for peak in range(1, 261)])
        self.assertEqual([target / 10 for target in range(0, 60) if not broken("target", target=target / 10)], [target / 10 for target in range(4, 49)])
        self.assertTrue(broken("target", target=2.45) and broken("momentum", momentum=1) and not broken("momentum", momentum=0.99))
        # A value prints apart in JavaScript and Python only when it lies exactly halfway and the digit below is even.
        self.assertEqual([prints_apart(value, 3) for value in (0.0625, 0.1875, 0.5625, 0.15, 0.0625000000000001)], [True, False, True, False, False])
        self.assertEqual([prints_apart(value, 4) for value in (0.03125, -0.03125, 0.09375, 0.25, float("inf"))], [True, True, False, False, False])
        # The caption's pace at the widest a drawn run can print: 248 steps, a checkpoint after step 148, a velocity of
        # 24000 (its line of facts ends by 845 px), and practice ends of the same width.
        widest = {"steps": 248, "checkpointAt": 148, "target": 4.8, "rates": ["0.260"] * 248, "end": "4.8000",
                  "checkpoint": {"w": "4.8000", "velocity": "-24000.0000", "step": 148}, "shipped": {"end": "4.8000", "away": "4.8000"},
                  "resumed": {"end": "4.8000"}, "practice": {"seed": 1, "whole": "-24000.0000", "restarted": "-24000.0000"}}
        self.assertEqual([round(len(text) / seconds, 1) for text, seconds in zip(captions(widest), DURATIONS)], [37.1, 20.7, 33.5, 42.0, 35.0, 36.4])
        self.assertLessEqual(FACTS_X + len("weight 4.8000, velocity -24000.0000") * CHAR, 845)


if __name__ == "__main__":
    unittest.main()
