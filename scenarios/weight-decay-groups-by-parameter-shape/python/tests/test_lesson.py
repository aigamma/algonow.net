"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every split is compared with
one written another way (lesson_support.py). The seeded property checks and
the measurement of what shipped live beside this file in
test_measurements.py."""
import copy
import json
import math
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, first_miscounted, named_another_way, run_alone, run_source_alone, shaped_another_way
from decay_groups import practice_answer
from decay_groups.solution import DECAY, NO_DECAY_NAMES, PARAMETERS, RATE, STEPS, check_groups, kept, matched, split_by_name, split_by_shape

MATRICES = ["embed.weight", "h.0.attn.weight", "h.0.mlp.weight", "head.weight"]
NORMS = ["h.0.ln_1.weight", "h.0.ln_2.weight", "ln_f.weight"]
BIASES = ["h.0.ln_1.bias", "h.0.attn.bias", "h.0.ln_2.bias", "h.0.mlp.bias", "ln_f.bias"]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_twelve_named_shapes(self):
        self.assertEqual(len(PARAMETERS), 12)
        for name, shape in PARAMETERS.items():
            self.assertTrue(type(shape) is tuple and all(type(size) is int and size > 0 for size in shape), name)
        self.assertEqual([name for name, shape in PARAMETERS.items() if len(shape) == 2], MATRICES)
        self.assertEqual(sum(1 for shape in PARAMETERS.values() if len(shape) == 1), 8, "the other eight have one dimension")
        self.assertEqual(sorted(MATRICES + NORMS + BIASES), sorted(PARAMETERS))
        self.assertEqual(sum(math.prod(shape) for shape in PARAMETERS.values()), 71584)
        self.assertEqual((NO_DECAY_NAMES, RATE, DECAY, STEPS), (["bias", "LayerNorm.weight"], 0.0003, 0.1, 20000))

    def test_by_shape_the_matrices_get_decay_and_nothing_else_does(self):
        decay, free = split_by_shape(PARAMETERS)
        self.assertEqual(decay, MATRICES)
        self.assertEqual(free, [name for name in PARAMETERS if name not in MATRICES])
        self.assertEqual((len(decay), len(free)), (4, 8))
        self.assertEqual((decay, free), shaped_another_way(PARAMETERS))

    def test_what_shipped_decays_the_three_normalization_weights(self):
        decay, free = split_by_name(PARAMETERS, NO_DECAY_NAMES)
        self.assertEqual(free, BIASES)
        self.assertEqual(decay, [name for name in PARAMETERS if name not in BIASES])
        self.assertEqual((len(decay), len(free)), (7, 5))
        self.assertEqual([name for name in decay if name not in split_by_shape(PARAMETERS)[0]], NORMS)
        self.assertEqual((decay, free), named_another_way(PARAMETERS, NO_DECAY_NAMES))

    def test_a_piece_that_is_in_no_name_is_counted_as_zero(self):
        self.assertEqual([matched(PARAMETERS, piece) for piece in NO_DECAY_NAMES], [5, 0])
        self.assertEqual((matched(PARAMETERS, "weight"), matched(PARAMETERS, "h.0"), matched(PARAMETERS, "ln_"), matched(PARAMETERS, "Bias")), (7, 8, 6, 0), "the search minds capital letters")
        self.assertEqual(matched(PARAMETERS, ""), 12, "an empty piece is in every name")
        self.assertEqual(split_by_name(PARAMETERS, [""]), ([], list(PARAMETERS)))
        self.assertEqual(split_by_name(PARAMETERS, []), (list(PARAMETERS), []), "with no pieces everything is decayed")
        self.assertEqual(matched({}, "bias"), 0)

    def test_the_number_of_dimensions_decides_and_not_the_name_or_the_size(self):
        model = {"scale": (), "one": (1,), "bias": (3, 5), "weight": (7,), "tiny.weight": (1, 1), "conv.weight": (8, 4, 3, 3), "cube": (2, 3, 4), "big.bias": (100000,)}
        decay, free = split_by_shape(model)
        self.assertEqual(decay, ["bias", "tiny.weight", "conv.weight", "cube"], "a matrix called bias is a matrix")
        self.assertEqual(free, ["scale", "one", "weight", "big.bias"], "a single number and a vector get no decay, whatever they are called")
        self.assertEqual(split_by_shape({}), ([], []))

    def test_the_groups_keep_the_order_of_the_model(self):
        order = list(PARAMETERS)
        for decay, free in (split_by_shape(PARAMETERS), split_by_name(PARAMETERS, NO_DECAY_NAMES)):
            self.assertEqual(sorted(decay, key=order.index), decay)
            self.assertEqual(sorted(free, key=order.index), free)
            self.assertEqual(sorted(decay + free, key=order.index), order)

    def test_both_splits_put_every_parameter_in_exactly_one_group(self):
        for decay, free in (split_by_shape(PARAMETERS), split_by_name(PARAMETERS, NO_DECAY_NAMES)):
            self.assertIsNone(check_groups(PARAMETERS, [decay, free]))
            self.assertIsNone(first_miscounted(PARAMETERS, [decay, free]))
        self.assertIsNone(check_groups(PARAMETERS, [MATRICES, NORMS, BIASES]), "three groups are as good as two")
        self.assertIsNone(check_groups({}, []))

    def test_a_grouping_that_misses_or_doubles_a_parameter_is_refused(self):
        decay, free = split_by_shape(PARAMETERS)
        with self.assertRaisesRegex(ValueError, r"^head\.weight is in the groups 0 times, and has to be there exactly once$"):
            check_groups(PARAMETERS, [decay[:-1], free])
        with self.assertRaisesRegex(ValueError, r"^embed\.weight is in the groups 2 times, and has to be there exactly once$"):
            check_groups(PARAMETERS, [decay, free + ["embed.weight"]])
        with self.assertRaisesRegex(ValueError, r"^ln_f\.bias is in the groups 2 times"):
            check_groups(PARAMETERS, [decay, free + ["ln_f.bias"]])
        with self.assertRaisesRegex(ValueError, r"^embed\.weight is in the groups 0 times"):
            check_groups(PARAMETERS, [])
        with self.assertRaisesRegex(ValueError, r"^embed\.weight is in the groups 3 times"):
            check_groups(PARAMETERS, [decay, decay, decay + free])
        with self.assertRaisesRegex(ValueError, r"^h\.0\.ln_1\.weight is in the groups 0 times"):
            check_groups(PARAMETERS, [decay, free[1:]])
        with self.assertRaisesRegex(ValueError, r"^h\.0\.attn\.weight is in the groups 0 times"):
            check_groups(PARAMETERS, [[decay[0]] + decay[2:], free])
        with self.assertRaisesRegex(ValueError, r"^h\.0\.ln_1\.weight is in the groups 0 times"):
            check_groups(PARAMETERS, [[decay[0]] + decay[2:], free[1:]])
        self.assertEqual(first_miscounted(PARAMETERS, [[decay[0]] + decay[2:], free[1:]]), ("h.0.ln_1.weight", 0), "of two that are missing, the first in the order of the model is named")

    def test_what_decay_alone_leaves_of_a_weight(self):
        self.assertEqual(f"{kept(STEPS, RATE, DECAY):.4f}", "0.5488")
        self.assertEqual(f"{kept(STEPS, RATE, DECAY):.0%}", "55%")
        weight = 1.0
        for _ in range(STEPS):
            weight *= 1 - RATE * DECAY
        self.assertTrue(math.isclose(kept(STEPS, RATE, DECAY), weight, rel_tol=1e-9), "the power is the multiplication done step after step")
        self.assertTrue(math.isclose(kept(STEPS, RATE, DECAY), math.exp(STEPS * math.log1p(-RATE * DECAY)), rel_tol=1e-9))
        self.assertEqual((kept(0, RATE, DECAY), kept(STEPS, RATE, 0.0), kept(STEPS, 0.0, DECAY)), (1.0, 1.0, 1.0))
        self.assertEqual(kept(1, RATE, DECAY), 1 - RATE * DECAY)
        self.assertGreater(kept(1000, RATE, DECAY), kept(2000, RATE, DECAY))

    def test_a_shape_is_a_tuple_and_python_prints_a_tuple_of_one_with_a_comma(self):
        self.assertEqual((str((32,)), str((1000, 32)), str(())), ("(32,)", "(1000, 32)", "()"))
        self.assertEqual(((32), type((32)), type((32,)), len((32,))), (32, int, tuple, 1), "without the comma the parentheses hold a plain number")
        self.assertEqual((math.prod((1000, 32)), math.prod((32,)), math.prod(())), (32000, 32, 1), "a parameter that is a single number has one value")
        with self.assertRaises(TypeError):
            format((32,), "<12")
        self.assertEqual(f"{str((32,)):<12}|", "(32,)       |", "so the solution turns a shape into text before it pads it")

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy(PARAMETERS)
        pieces = list(NO_DECAY_NAMES)
        decay, free = split_by_shape(PARAMETERS)
        groups = [list(decay), list(free)]
        split_by_name(PARAMETERS, NO_DECAY_NAMES)
        matched(PARAMETERS, "bias")
        check_groups(PARAMETERS, groups)
        practice_answer.split_sparing_embeddings(PARAMETERS)
        self.assertEqual((PARAMETERS, NO_DECAY_NAMES, groups), (before, pieces, [decay, free]))
        self.assertEqual(list(PARAMETERS), list(before), "nor is their order")


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its split_sparing_embeddings replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def split_sparing_embeddings(parameters):")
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
        self.assertTrue(result.stdout.startswith("NOT OK: embed.weight has to be in the group without decay\n"), result.stdout)
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_a_version_that_takes_the_embeddings_out_of_both_groups(self):
        dropped = '''def split_sparing_embeddings(parameters):
    decay, no_decay = split_by_shape(parameters)
    decay.remove("embed.weight")
    return decay, no_decay'''
        self.assertEqual(self.first_line_of(dropped), "NOT OK: embed.weight has to be in the group without decay")

    def test_starter_check_catches_a_version_that_leaves_the_embeddings_in_both_groups(self):
        doubled = '''def split_sparing_embeddings(parameters):
    decay, no_decay = split_by_shape(parameters)
    no_decay.append("embed.weight")
    return decay, no_decay'''
        self.assertEqual(self.first_line_of(doubled), "NOT OK: embed.weight is in the groups 2 times, and has to be there exactly once")

    def test_starter_check_catches_a_version_that_goes_by_the_size_of_the_table(self):
        by_size = '''def split_sparing_embeddings(parameters):
    decay = []
    no_decay = []
    for name, shape in parameters.items():
        if len(shape) >= 2 and shape[0] != 1000:
            decay.append(name)
        else:
            no_decay.append(name)
    return decay, no_decay'''
        self.assertEqual(self.first_line_of(by_size), "NOT OK: the other three matrices keep their decay, head.weight among them; got decay for h.0.attn.weight, h.0.mlp.weight")

    def test_a_version_that_moves_the_name_after_the_split_also_prints_the_expected_output(self):
        other = '''def split_sparing_embeddings(parameters):
    decay, no_decay = split_by_shape(parameters)
    for name in list(decay):
        if name.startswith("embed."):
            decay.remove(name)
            no_decay.append(name)
    return decay, no_decay'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_spares_the_embeddings_and_nothing_else(self):
        sparing = practice_answer.split_sparing_embeddings
        decay, free = sparing(PARAMETERS)
        self.assertEqual(decay, ["h.0.attn.weight", "h.0.mlp.weight", "head.weight"])
        self.assertEqual(free, [name for name in PARAMETERS if name not in decay])
        self.assertEqual((len(decay), len(free)), (3, 9))
        self.assertIsNone(check_groups(PARAMETERS, [decay, free]))
        model = {"embedding.weight": (2, 3), "embed.pos.weight": (4, 4), "h.0.embed.weight": (2, 2), "embed.scale": (4,)}
        self.assertEqual(sparing(model), (["embedding.weight", "h.0.embed.weight"], ["embed.pos.weight", "embed.scale"]),
                         "only a name that starts with the piece and its dot is spared")
        self.assertEqual(sparing({}), ([], []))

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        first = "import sys"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(starter, first, "def split_sparing_embeddings"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(starter, 'if __name__ == "__main__":'))
        self.assertEqual(segment(starter, "# The parameters of a small model", "def split_by_shape("), segment(text, "# The parameters of a small model", "NO_DECAY_NAMES = ") + "\n\n", "the practice has the parameters of the worked example")
        self.assertEqual(segment(starter, "def split_by_shape(", "def split_sparing_embeddings"), segment(text, "def split_by_shape(", "def kept("), "and its split_by_shape and check_groups, unchanged")


def word(name, group):
    return "decay" if name in group else "no decay"


def derive_trace():
    """Everything the animation needs, from the real functions: the pieces of
    the old list with the number of names each is in, for every parameter its
    shape as Python prints it, its number of dimensions and of values, and
    the group it gets as shipped, by shape, and with the practice answer,
    then the sizes of the groups, the parameters decayed by mistake, what
    decay alone leaves of a weight, and the message that refuses a grouping
    without the head. The animation's JavaScript port must reproduce this
    exactly."""
    shipped = split_by_name(PARAMETERS, NO_DECAY_NAMES)
    shaped = split_by_shape(PARAMETERS)
    sparing = practice_answer.split_sparing_embeddings(PARAMETERS)
    try:
        check_groups(PARAMETERS, [shaped[0][:-1], shaped[1]])
        refused = None
    except ValueError as error:
        refused = str(error)
    return {
        "pieces": [{"piece": piece, "matched": matched(PARAMETERS, piece)} for piece in NO_DECAY_NAMES],
        "parameters": [{"name": name, "shape": list(shape), "shapeText": str(shape), "dims": len(shape), "values": math.prod(shape),
                        "shipped": word(name, shipped[0]), "byShape": word(name, shaped[0]), "sparing": word(name, sparing[0])} for name, shape in PARAMETERS.items()],
        "counts": {"shipped": [len(shipped[0]), len(shipped[1])], "byShape": [len(shaped[0]), len(shaped[1])], "sparing": [len(sparing[0]), len(sparing[1])]},
        "mistaken": [name for name in shipped[0] if name not in shaped[0]],
        "steps": STEPS,
        "kept": f"{kept(STEPS, RATE, DECAY):.4f}",
        "refused": refused,
    }


class AnimationFixtures(unittest.TestCase):
    """The page's animation runs on parameters.json and replays
    expected-trace.json; both are pinned to the lesson files here, so the
    picture cannot drift."""

    def test_parameters_fixture_is_the_lesson_input(self):
        fixture = json.loads((FIXTURES / "parameters.json").read_text(encoding="utf-8"))
        self.assertEqual(fixture, {"pieces": NO_DECAY_NAMES, "rate": RATE, "decay": DECAY, "steps": STEPS,
                                   "parameters": [{"name": name, "shape": list(shape)} for name, shape in PARAMETERS.items()]})

    def test_expected_trace_is_what_the_solution_does(self):
        fixture = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        trace = derive_trace()
        self.assertEqual(fixture, trace)
        self.assertEqual(trace["pieces"], [{"piece": "bias", "matched": 5}, {"piece": "LayerNorm.weight", "matched": 0}])
        self.assertEqual(trace["counts"], {"shipped": [7, 5], "byShape": [4, 8], "sparing": [3, 9]})
        self.assertEqual((trace["mistaken"], trace["kept"], trace["refused"]), (NORMS, "0.5488", "head.weight is in the groups 0 times, and has to be there exactly once"))
        self.assertEqual([entry["shapeText"] for entry in trace["parameters"][:2]], ["(1000, 32)", "(32,)"], "a tuple of one is printed with a comma")
        self.assertEqual([entry["name"] for entry in trace["parameters"] if entry["byShape"] != entry["sparing"]], ["embed.weight"])


if __name__ == "__main__":
    unittest.main()
