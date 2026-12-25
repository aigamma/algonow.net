"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: the training loop is compared
with an independent one that keeps no dictionary of state and reads its
learning rates from a table built another way (lesson_support.py). The seeded
property checks and the measurement of what shipped live beside this file in
test_measurements.py."""
import copy
import json
import random
import unittest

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


def derive_trace():
    """Everything the animation needs, from the real functions, as text with
    a fixed number of decimals: the learning rate of every step, the weight
    after every step of the uninterrupted run, of what shipped, and of the
    resumed run, the state in the checkpoint, the three ends, and the
    practice answer's ends. The animation's JavaScript port must reproduce
    this exactly."""
    four = lambda values: [f"{value:.4f}" for value in values]
    whole = fresh()
    whole_weights = train(whole, STEPS)
    first = fresh()
    train(first, CHECKPOINT_AT)
    text = save(first)
    shipped = load_weights_only(text)
    shipped_weights = train(shipped, STEPS - CHECKPOINT_AT)
    resumed = load(text)
    resumed_weights = train(resumed, STEPS)

    seed = practice_answer.SEED
    noisy = fresh()
    practice_answer.train_noisy(noisy, random.Random(seed), STEPS)
    half, rng = fresh(), random.Random(seed)
    practice_answer.train_noisy(half, rng, CHECKPOINT_AT)
    restarted = dict(half)
    practice_answer.train_noisy(restarted, random.Random(seed), STEPS)
    return {
        "steps": STEPS, "checkpointAt": CHECKPOINT_AT, "target": TARGET,
        "rates": [f"{learning_rate(step):.3f}" for step in range(STEPS)],
        "whole": four(whole_weights),
        "checkpoint": {"w": f"{first['w']:.4f}", "velocity": f"{first['velocity']:.4f}", "step": first["step"]},
        "shipped": {"weights": four(shipped_weights), "rates": [f"{learning_rate(step):.3f}" for step in range(STEPS - CHECKPOINT_AT)],
                    "end": f"{shipped['w']:.4f}", "away": f"{abs(shipped['w'] - whole['w']):.4f}"},
        "resumed": {"weights": four(resumed_weights), "end": f"{resumed['w']:.4f}", "same": resumed == whole},
        "end": f"{whole['w']:.4f}",
        "practice": {"seed": seed, "whole": f"{noisy['w']:.4f}", "restarted": f"{restarted['w']:.4f}"},
    }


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


if __name__ == "__main__":
    unittest.main()
