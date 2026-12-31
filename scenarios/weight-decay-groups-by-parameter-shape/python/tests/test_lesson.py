"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every split is compared with
one written another way (lesson_support.py). The last pin the page's
animation, its further inputs and the limits of what it can draw. The seeded
property checks and the measurement of what shipped live beside this file in
test_measurements.py."""
import copy
import json
import math
import re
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


def lesson_input():
    """The lesson's parameters and settings, as the page's animation reads them (parameters.json)."""
    return {"pieces": list(NO_DECAY_NAMES), "rate": RATE, "decay": DECAY, "steps": STEPS,
            "parameters": [{"name": name, "shape": list(shape)} for name, shape in PARAMETERS.items()]}


def derive_trace(data=None):
    """Everything the animation needs, from the real functions: the pieces of
    the old list with the number of names each is in, for every parameter its
    shape as Python prints it, its number of dimensions and of values, and
    the group it gets as shipped, by shape, and with the practice answer,
    then the sizes of the groups, the parameters decayed by mistake, what
    decay alone leaves of a weight, and the message that refuses a grouping
    without the head. The animation's JavaScript port must reproduce this
    exactly. With an input of the page's animation, the same from its
    parameters and settings; without one, from the lesson's."""
    data = lesson_input() if data is None else data
    parameters = {entry["name"]: tuple(entry["shape"]) for entry in data["parameters"]}
    pieces = data["pieces"]
    shipped = split_by_name(parameters, pieces)
    shaped = split_by_shape(parameters)
    sparing = practice_answer.split_sparing_embeddings(parameters)
    try:
        check_groups(parameters, [shaped[0][:-1], shaped[1]])
        refused = None
    except ValueError as error:
        refused = str(error)
    return {
        "pieces": [{"piece": piece, "matched": matched(parameters, piece)} for piece in pieces],
        "parameters": [{"name": name, "shape": list(shape), "shapeText": str(shape), "dims": len(shape), "values": math.prod(shape),
                        "shipped": word(name, shipped[0]), "byShape": word(name, shaped[0]), "sparing": word(name, sparing[0])} for name, shape in parameters.items()],
        "counts": {"shipped": [len(shipped[0]), len(shipped[1])], "byShape": [len(shaped[0]), len(shaped[1])], "sparing": [len(sparing[0]), len(sparing[1])]},
        "mistaken": [name for name in shipped[0] if name not in shaped[0]],
        "steps": data["steps"],
        "kept": f"{kept(data['steps'], data['rate'], data['decay']):.4f}",
        "refused": refused,
    }


# The limits of the figure, as decayGroupsModel.js turns away an input it could not draw truthfully, in the model's
# order. The node suite checks the model's reasons; these keys say which limit an input breaks first.
PREFIX = "these parameters cannot be drawn truthfully: "
FIELDS = ["pieces", "rate", "decay", "steps", "parameters"]
PARAMETER_FIELDS = ["name", "shape"]
ROWS_MAX = 12
NAME_MAX = 17
SHAPE_MAX = 12
FIRST_MAX = 4
SECOND_MAX = 18
PULL_MAX = 0.001
PULL_MIN = 1e-10
RINGS_MAX = 5
MARKS_MAX = 11
HALF = 0.006
TIE = 1e-6
PACE = 60
SAFE = 2 ** 53 - 1
NAME = re.compile(r"[A-Za-z0-9_]+(?:\.[A-Za-z0-9_]+)*")
PIECE = re.compile(r"[A-Za-z0-9_.]+")
NORM = re.compile(r"(^|_)ln|norm", re.IGNORECASE)
DURATION = {"intro": 4.2, "list": 4.6, "shipped": 4.4, "shape": 4.6, "differ": 4.2, "pull": 4.4, "check": 4.2, "practice": 4.4}
LIMITS = ["fields", "pieces", "first width", "second width", "settings", "pull", "faint pull", "steps", "parameters", "names",
          "name width", "distinct names", "shapes", "shape width", "first piece", "second piece", "spared matrix", "mistakes",
          "not a norm", "norm kept", "matrices", "embeddings", "head", "half percent", "weight left", "four places", "rings",
          "marks", "captions pace"]
FURTHER_CAPTIONS = [
    [
        "The 11 parameters of a small model. Each has a name and a shape: two numbers for a matrix, one for a vector, such as a bias or the weight of a normalization layer.",
        "What shipped goes by name, with a list from an older project. Its piece bias is in 4 names. Its piece layer_norm.weight is in 0: this model calls its normalization layers norm1 and norm2.",
        "So 4 parameters get no decay and 7 get it. 2 of those 7 are normalization weights, and nothing in the run says so.",
        "The worked example counts the dimensions of a shape. Two or more: a matrix, which gets decay. Fewer: no decay. That gives 5 parameters with decay and 6 without.",
        "The two rules differ for 2 parameters: h.0.norm1.weight, h.0.norm2.weight. As shipped they were decayed by mistake.",
        "Each step multiplies a decayed weight by a little less than 1. With nothing to push back, 86% of it is left after 3,000 steps.",
        "Whatever the rule, every parameter has to be in the groups exactly once. A grouping that forgets the head is refused: head.weight is in the groups 0 times, and has to be there exactly once.",
        "Practice variation: some recipes keep decay off the embeddings as well. Their table is a matrix, so that takes a name: 4 parameters with decay, and 7 without.",
    ],
    [
        "The 12 parameters of a small model. Each has a name and a shape: two numbers for a matrix, one for a vector, such as a bias or the weight of a normalization layer.",
        "What shipped goes by name, with a list from an older project. Its piece bias is in 4 names. Its piece norm is in 0: this model calls its normalization layers embed_ln, ln_1, ln_2, and ln_f.",
        "So 4 parameters get no decay and 8 get it. 4 of those 8 are normalization weights, and nothing in the run says so.",
        "The worked example counts the dimensions of a shape. Two or more: a matrix, which gets decay. Fewer: no decay. That gives 4 parameters with decay and 8 without.",
        "The two rules differ for 4 parameters: embed_ln.weight, h.0.ln_1.weight, h.0.ln_2.weight, ln_f.weight. As shipped they were decayed by mistake.",
        "Each step multiplies a decayed weight by a little less than 1. With nothing to push back, 5% of it is left after 50,000 steps.",
        "Whatever the rule, every parameter has to be in the groups exactly once. A grouping that forgets the head is refused: head.weight is in the groups 0 times, and has to be there exactly once.",
        "Practice variation: some recipes keep decay off the embeddings as well. Their table is a matrix, so that takes a name: 3 parameters with decay, and 9 without.",
    ],
]


def is_int(value):
    """A whole number as JavaScript reads JSON: 5.0 is the number 5, and true is not a number."""
    return (isinstance(value, int) and not isinstance(value, bool)) or (isinstance(value, float) and value.is_integer())


def normalized(value):
    """The input as JavaScript reads it: a number written 5.0 is the number 5."""
    if isinstance(value, float) and value.is_integer():
        return int(value)
    if isinstance(value, list):
        return [normalized(item) for item in value]
    if isinstance(value, dict):
        return {key: normalized(item) for key, item in value.items()}
    return value


def whole(value, least):
    """A whole number from least that JavaScript holds exactly, as Number.isSafeInteger says."""
    return is_int(value) and least <= value <= SAFE


def positive(value):
    """A number above 0, as JavaScript reads one: true is no number."""
    return isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value) and value > 0


def keyed(value, keys):
    return isinstance(value, dict) and len(value) == len(keys) and all(key in value for key in keys)


def js_round(value):
    """JavaScript's Math.round: a half goes up, where Python's round goes to the even number."""
    return math.floor(value + 0.5)


def is_norm_weight(name):
    """The weight of a normalization layer: a name that ends in weight, after a layer named for normalization, with ln
    at the start of its name or after _, or norm."""
    parts = name.split(".")
    return len(parts) >= 2 and parts[-1] == "weight" and NORM.search(parts[-2]) is not None


def layers_of(mistaken):
    """The layers that the parameters decayed by mistake belong to, each named once, in the order of the model."""
    return list(dict.fromkeys(name.split(".")[-2] for name in mistaken))


def listed(items):
    return " and ".join(items) if len(items) < 3 else ", ".join(items[:-1]) + ", and " + items[-1]


def captions_of(trace):
    """The eight captions the model writes from a trace, each with its step and the seconds it lasts."""
    first, second = trace["pieces"]
    counts, mistaken = trace["counts"], trace["mistaken"]
    texts = [
        ("intro", f"The {len(trace['parameters'])} parameters of a small model. Each has a name and a shape: two numbers for a matrix, one for a vector, "
                  "such as a bias or the weight of a normalization layer."),
        ("list", f"What shipped goes by name, with a list from an older project. Its piece {first['piece']} is in {first['matched']} names. "
                 f"Its piece {second['piece']} is in {second['matched']}: this model calls its normalization layers {listed(layers_of(mistaken))}."),
        ("shipped", f"So {counts['shipped'][1]} parameters get no decay and {counts['shipped'][0]} get it. {len(mistaken)} of those {counts['shipped'][0]} "
                    "are normalization weights, and nothing in the run says so."),
        ("shape", "The worked example counts the dimensions of a shape. Two or more: a matrix, which gets decay. Fewer: no decay. "
                  f"That gives {counts['byShape'][0]} parameters with decay and {counts['byShape'][1]} without."),
        ("differ", f"The two rules differ for {len(mistaken)} parameters: {', '.join(mistaken)}. As shipped they were decayed by mistake."),
        ("pull", "Each step multiplies a decayed weight by a little less than 1. With nothing to push back, "
                 f"{js_round(float(trace['kept']) * 100)}% of it is left after {trace['steps']:,} steps."),
        ("check", f"Whatever the rule, every parameter has to be in the groups exactly once. A grouping that forgets the head is refused: {trace['refused']}."),
        ("practice", "Practice variation: some recipes keep decay off the embeddings as well. Their table is a matrix, so that takes a name: "
                     f"{counts['sparing'][0]} parameters with decay, and {counts['sparing'][1]} without."),
    ]
    return [(kind, DURATION[kind], caption) for kind, caption in texts]


def first_broken(data):
    """The key of the first limit an input breaks, in the model's order, or None when the figure draws it."""
    if not keyed(data, FIELDS):
        return "fields"
    data = normalized(data)
    pieces, rate, decay, steps, parameters = (data[key] for key in FIELDS)
    if not (isinstance(pieces, list) and len(pieces) == 2 and all(isinstance(piece, str) and PIECE.fullmatch(piece) for piece in pieces)):
        return "pieces"
    if len(pieces[0]) > FIRST_MAX:
        return "first width"
    if len(pieces[1]) > SECOND_MAX:
        return "second width"
    if not (positive(rate) and positive(decay)):
        return "settings"
    if rate * decay > PULL_MAX:
        return "pull"
    if rate * decay < PULL_MIN:
        return "faint pull"
    if not whole(steps, 2):
        return "steps"
    if not (isinstance(parameters, list) and 2 <= len(parameters) <= ROWS_MAX and all(keyed(parameter, PARAMETER_FIELDS) for parameter in parameters)):
        return "parameters"
    names = [parameter["name"] for parameter in parameters]
    if not all(isinstance(name, str) and NAME.fullmatch(name) for name in names):
        return "names"
    if any(len(name) > NAME_MAX for name in names):
        return "name width"
    if len(set(names)) != len(names):
        return "distinct names"
    shapes = [parameter["shape"] for parameter in parameters]
    if not all(isinstance(shape, list) and 1 <= len(shape) <= 2 and all(whole(size, 1) for size in shape) for shape in shapes):
        return "shapes"
    if any(len(str(tuple(shape))) > SHAPE_MAX for shape in shapes):
        return "shape width"
    trace = derive_trace(data)
    first, second = trace["pieces"]
    rows, mistaken = trace["parameters"], trace["mistaken"]
    if first["matched"] < 2:
        return "first piece"
    if second["matched"] > 0:
        return "second piece"
    if any(row["dims"] == 2 and row["shipped"] == "no decay" for row in rows):
        return "spared matrix"
    if len(mistaken) < 2:
        return "mistakes"
    if not all(is_norm_weight(name) for name in mistaken):
        return "not a norm"
    if any(is_norm_weight(row["name"]) and row["name"] not in mistaken for row in rows):
        return "norm kept"
    matrices = [row["name"] for row in rows if row["dims"] == 2]
    if len(matrices) < 3:
        return "matrices"
    if sum(1 for name in matrices if name.startswith("embed.")) != 1:
        return "embeddings"
    if matrices[-1] != "head.weight":
        return "head"
    left = kept(steps, rate, decay)
    percent = left * 100
    if abs(percent - math.floor(percent) - 0.5) < HALF:
        return "half percent"
    if not 1 <= js_round(percent) <= 99:
        return "weight left"
    places = left * 1e4
    if abs(places - math.floor(places) - 0.5) < TIE:
        return "four places"
    if len(mistaken) > RINGS_MAX:
        return "rings"
    holding = [index for index, row in enumerate(rows) if first["piece"] in row["name"]]
    if holding[-1] >= MARKS_MAX:
        return "marks"
    if any(len(caption) / seconds > PACE for _, seconds, caption in captions_of(trace)):
        return "captions pace"
    return None


def limits_broken(data):
    """The key of the first limit an input breaks, which the model refuses it at, in a list; empty when it is drawn."""
    key = first_broken(data)
    return [key] if key else []


GONE = object()


def changed(data, changes):
    """The input with changes made: a change sets the value at a path of names and places, or with GONE takes the name away."""
    for path, value in changes:
        holder = data
        for part in path[:-1]:
            holder = holder[part]
        if value is GONE:
            del holder[path[-1]]
        else:
            holder[path[-1]] = value
    return data


def edited(*changes):
    return changed(lesson_input(), changes)


def put(**changes):
    """The lesson's input with some of its fields set."""
    return {**lesson_input(), **changes}


def own_rows():
    return [(name, list(shape)) for name, shape in PARAMETERS.items()]


def rows(*pairs):
    """The lesson's input with these parameters: a name and a shape each."""
    return put(parameters=[{"name": name, "shape": shape} for name, shape in pairs])


def replaced(*changes):
    """The lesson's rows, some of them renamed or reshaped: (place, name) or (place, name, shape) each."""
    pairs = own_rows()
    for place, name, *shape in changes:
        pairs[place] = (name, shape[0] if shape else pairs[place][1])
    return rows(*pairs)


def without(*names):
    return rows(*[(name, shape) for name, shape in own_rows() if name not in names])


def with_decimal_points(value):
    """The value with every whole number written with a decimal point, as JSON may write it: 5.0 for 5."""
    if isinstance(value, bool):
        return value
    if isinstance(value, int):
        return float(value)
    if isinstance(value, list):
        return [with_decimal_points(item) for item in value]
    if isinstance(value, dict):
        return {key: with_decimal_points(item) for key, item in value.items()}
    return value


# Two blocks with a weight decayed by mistake in each of their two normalization layers, and a last one.
TWO_BLOCKS = [("embed.weight", [1000, 32]), ("h.0.ln_1.weight", [32]), ("h.0.attn.weight", [96, 32]), ("h.0.attn.bias", [96]), ("h.0.ln_2.weight", [32]),
              ("h.1.ln_1.weight", [32]), ("h.1.attn.weight", [96, 32]), ("h.1.attn.bias", [96]), ("h.1.ln_2.weight", [32]), ("ln_f.weight", [32]), ("head.weight", [1000, 32])]

# Every name of 17 characters, every shape written in 12, five weights decayed by mistake, and the last name that holds
# bias in row 10.
WIDEST = [("embed.weight", [99999, 999]), ("layernorm1.weight", [999999999]), ("h.0.attn_out.bias", [999999999]), ("h.0.attn_q.weight", [99999, 999]),
          ("layernorm2.weight", [999999999]), ("h.0.mlp_up.weight", [99999, 999]), ("h.0.mlp_up_x.bias", [999999999]), ("layernorm3.weight", [999999999]),
          ("layernorm4.weight", [999999999]), ("h.0.mlp_outp.bias", [999999999]), ("layernorm5.weight", [999999999]), ("head.weight", [99999, 999])]


def limit_cases():
    """The inputs at the edges of the figure's limits, each with the keys of the limits it breaks: the first, or none.
    The node suite builds the same inputs and checks the model refuses each at the first key, with its reason."""
    own = own_rows()
    return [
        # The input, and its fields.
        ("the lesson's parameters", lesson_input(), []),
        ("the lesson's parameters with every number written with a decimal point", with_decimal_points(lesson_input()), []),
        ("no input at all", None, ["fields"]),
        ("a list in place of the input", [], ["fields"]),
        ("an input without its steps", edited((("steps",), GONE)), ["fields"]),
        ("an input with a note besides", put(note="from the old project"), ["fields"]),
        ("an input with a note in place of its steps", edited((("steps",), GONE), (("note",), 20000)), ["fields"]),
        # The old list: two pieces of names, each of letters, digits, _ and dots, which end in quotes before what they are in.
        ("an old list of one piece", put(pieces=["bias"]), ["pieces"]),
        ("an old list of three pieces", put(pieces=["bias", "LayerNorm.weight", "ln_"]), ["pieces"]),
        ("an old list written as text", put(pieces="bias"), ["pieces"]),
        ("an empty piece", put(pieces=["", "LayerNorm.weight"]), ["pieces"]),
        ("a piece with a space", put(pieces=["bias", "Layer Norm"]), ["pieces"]),
        ("a piece with a dash", put(pieces=["bias", "layer-norm"]), ["pieces"]),
        ("a piece written as a number", put(pieces=[7, "LayerNorm.weight"]), ["pieces"]),
        ("a first piece of 5 characters", put(pieces=[".bias", "LayerNorm.weight"]), ["first width"]),
        ("a second piece of 18 characters", put(pieces=["bias", "LayerNorm.weight.x"]), []),
        ("a second piece of 19 characters", put(pieces=["bias", "LayerNorm.weight.xy"]), ["second width"]),
        # The run: a rate and a decay above 0, whose step keeps 0.999 of a weight or more and takes 1e-10 off it or
        # more, over a whole number of steps.
        ("a rate of 0", put(rate=0), ["settings"]),
        ("a negative decay", put(decay=-0.1), ["settings"]),
        ("a rate written as text", put(rate="0.0003"), ["settings"]),
        ("a decay of true", put(decay=True), ["settings"]),
        ("a decay of null", put(decay=None), ["settings"]),
        ("a step that keeps 0.999 of a weight", put(rate=0.01, decay=0.1, steps=700), []),
        ("a step that keeps a little less than 0.999 of a weight", put(rate=0.0100001, decay=0.1, steps=700), ["pull"]),
        ("a step that takes 1e-10 off a weight", put(rate=1e-10, decay=1, steps=10000000000), []),
        ("a step that takes a little less than 1e-10 off a weight", put(rate=9.9e-11, decay=1, steps=10000000000), ["faint pull"]),
        ("a run of 1 step", put(steps=1), ["steps"]),
        ("a run of 2 steps", put(steps=2), ["weight left"]),
        ("a run of 5 steps at the strongest pull", put(rate=0.01, decay=0.1, steps=5), ["half percent"]),
        ("a run of 6 steps at the strongest pull", put(rate=0.01, decay=0.1, steps=6), []),
        ("a run of 2.5 steps", put(steps=2.5), ["steps"]),
        ("steps written as text", put(steps="20000"), ["steps"]),
        ("a run of 9,007,199,254,740,991 steps", put(steps=9007199254740991), ["weight left"]),
        ("a run of 9,007,199,254,740,992 steps", put(steps=9007199254740992), ["steps"]),
        # The parameters: 2 to 12 records of a name and a shape.
        ("one parameter", rows(("embed.weight", [1000, 32])), ["parameters"]),
        ("two parameters", rows(("embed.weight", [1000, 32]), ("head.weight", [1000, 32])), ["first piece"]),
        ("thirteen parameters", rows(*own, ("head.bias", [1000])), ["parameters"]),
        ("the parameters written as a record", put(parameters={"embed.weight": [1000, 32]}), ["parameters"]),
        ("a parameter without its shape", edited((("parameters", 3, "shape"), GONE)), ["parameters"]),
        ("a parameter with a note besides", edited((("parameters", 3, "note"), "fused")), ["parameters"]),
        ("a parameter with a size in place of its shape", edited((("parameters", 3), {"name": "h.0.attn.weight", "size": 3072})), ["parameters"]),
        ("a parameter that is null", edited((("parameters", 3), None)), ["parameters"]),
        # Names: parts of letters, digits and _ joined by dots, of 17 characters at most, each once.
        ("a name with a space", replaced((2, "h.0.ln 1.bias")), ["names"]),
        ("a name that ends with a dot", replaced((2, "h.0.ln_1.")), ["names"]),
        ("a name with two dots in a row", replaced((2, "h.0..ln_1.bias")), ["names"]),
        ("an empty name", replaced((2, "")), ["names"]),
        ("a name written as a number", replaced((2, 7)), ["names"]),
        ("a name with a dash", replaced((2, "h.0.ln-1.bias")), ["names"]),
        ("a name of one part", replaced((8, "scale", [128])), ["not a norm"]),
        ("a name of 17 characters", replaced((8, "h.0.mlp_proj.bias")), []),
        ("a name of 18 characters", replaced((8, "h.0.mlp_projs.bias")), ["name width"]),
        ("two parameters with the same name", replaced((6, "h.0.ln_1.bias")), ["distinct names"]),
        # Shapes: one or two whole numbers from 1, written in 12 characters at most.
        ("a shape of no dimensions", replaced((1, "h.0.ln_1.weight", [])), ["shapes"]),
        ("a shape of three dimensions", replaced((3, "h.0.attn.weight", [3, 32, 32])), ["shapes"]),
        ("a size of 0", replaced((3, "h.0.attn.weight", [96, 0])), ["shapes"]),
        ("a size written as text", replaced((1, "h.0.ln_1.weight", ["32"])), ["shapes"]),
        ("a size of 2.5", replaced((1, "h.0.ln_1.weight", [2.5])), ["shapes"]),
        ("a shape written as a number", replaced((1, "h.0.ln_1.weight", 32)), ["shapes"]),
        ("a size of true", replaced((1, "h.0.ln_1.weight", [True])), ["shapes"]),
        ("a size of 9,007,199,254,740,992", replaced((1, "h.0.ln_1.weight", [9007199254740992])), ["shapes"]),
        ("a shape written in 12 characters", replaced((0, "embed.weight", [99999, 999])), []),
        ("a shape written in 13 characters", replaced((0, "embed.weight", [99999, 9999])), ["shape width"]),
        ("a vector of 999,999,999 values", replaced((4, "h.0.attn.bias", [999999999])), []),
        ("a vector of 1,000,000,000 values", replaced((4, "h.0.attn.bias", [1000000000])), ["shape width"]),
        # The model as the captions tell it.
        ("a first piece in no name", put(pieces=["Bias", "LayerNorm.weight"]), ["first piece"]),
        ("a first piece in one name", put(pieces=["head", "LayerNorm.weight"]), ["first piece"]),
        ("a first piece in two names", without("h.0.ln_1.bias", "h.0.ln_2.bias", "ln_f.bias"), []),
        ("a second piece in one name", put(pieces=["bias", "ln_f.weight"]), ["second piece"]),
        ("a second piece in every name", put(pieces=["bias", "."]), ["second piece"]),
        ("a matrix whose name holds bias", replaced((3, "rel_bias.weight")), ["spared matrix"]),
        ("one weight decayed by mistake", without("h.0.ln_2.weight", "ln_f.weight"), ["mistakes"]),
        ("no weight decayed by mistake", without("h.0.ln_1.weight", "h.0.ln_2.weight", "ln_f.weight"), ["mistakes"]),
        ("a vector decayed by mistake that is no weight", replaced((8, "h.0.attn.scale")), ["not a norm"]),
        ("a normalization layer whose shift is called beta", replaced((2, "h.0.ln_1.beta")), ["not a norm"]),
        ("a weight decayed by mistake in a layer named kiln", replaced((5, "h.0.kiln.weight")), ["not a norm"]),
        ("a weight decayed by mistake in a layer named mlp_ln", replaced((1, "h.0.mlp_ln.weight")), []),
        ("a weight decayed by mistake in a layer named Norm", replaced((9, "Norm.weight")), []),
        ("the weight of a normalization layer that is a matrix", replaced((9, "ln_f.weight", [32, 32])), ["norm kept"]),
        ("the weight of a normalization layer that the old list spares", replaced((9, "ln_bias.weight")), ["norm kept"]),
        ("two matrices", without("h.0.attn.weight", "h.0.attn.bias", "h.0.mlp.weight", "h.0.mlp.bias"), ["matrices"]),
        ("three matrices", without("h.0.mlp.weight", "h.0.mlp.bias"), []),
        ("no table of embeddings", replaced((0, "wte.weight")), ["embeddings"]),
        ("two tables of embeddings", replaced((3, "embed.pos.weight")), ["embeddings"]),
        ("an embedding that is a vector", replaced((4, "embed.bias")), []),
        ("a last matrix that is not the head", replaced((11, "lm_head.weight")), ["head"]),
        ("the head before another matrix", rows(*own[:7], own[11], *own[8:11], own[7]), ["head"]),
        # What decay alone leaves of a weight: a share that rounds to 1% to 99%, the same in the caption, the figure and
        # Python, and written the same at four places in both languages.
        ("a weight left 0.006018 of a point from a half", put(steps=49730), []),
        ("a weight left 0.005998 of a point from a half", put(steps=56235), ["half percent"]),
        ("a weight left that rounds to 100%", put(steps=100), ["weight left"]),
        ("a weight left that rounds to 99%", put(steps=300), []),
        ("a weight left that rounds to 1%", put(steps=150000), []),
        ("a weight left that rounds to 0%", put(steps=200000), ["weight left"]),
        ("a weight left on a tie at four places", put(rate=0.0005997501767690538, decay=1, steps=1000), ["four places"]),
        ("a weight left half a millionth of a place from a tie", put(rate=0.0005997501766780156, decay=1, steps=1000), ["four places"]),
        ("a weight left two millionths of a place from a tie", put(rate=0.0005997501764049007, decay=1, steps=1000), []),
        # The figure as it moves: five rings at most, and a last mark in the first eleven rows.
        ("five weights decayed by mistake", rows(*TWO_BLOCKS), []),
        ("six weights decayed by mistake", rows(TWO_BLOCKS[0], ("embed_ln.weight", [32]), *TWO_BLOCKS[1:]), ["rings"]),
        ("two weights decayed by mistake in layers of one name", rows(("embed.weight", [1000, 32]), ("h.0.ln.weight", [32]), ("h.0.attn.weight", [96, 32]), ("h.0.attn.bias", [96]),
                                                                      ("h.1.ln.weight", [32]), ("h.1.attn.weight", [96, 32]), ("h.1.attn.bias", [96]), ("head.weight", [1000, 32])), []),
        ("a last bias in row 12", rows(*own[:10], own[11], own[10]), ["marks"]),
        # Every name, shape and piece at its widest, with a run of eleven digits.
        ("every name, shape and piece at its widest", {"pieces": ["bias", "abcdefghijklmnopqr"], "rate": 1e-10, "decay": 1, "steps": 10000000000,
                                                        "parameters": [{"name": name, "shape": shape} for name, shape in WIDEST]}, []),
    ]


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


class FurtherInputs(unittest.TestCase):
    """After each rest the figure replays two further inputs, and turns away any input it could not draw truthfully.
    These pin both further inputs to the lesson's functions, and the limits to their edges."""

    def claims_hold(self, data, trace, what):
        """What the captions say of an input, checked against its parameters split another way (lesson_support): the
        first piece of the old list is in two or more names and the second in none; the list spares no matrix, so the
        two rules differ only where it decays a vector, two or more of them, and those are the weights of the
        normalization layers, every one of them, whose layers the list caption names; the head is the last matrix, so
        the grouping that forgets it is refused for the head; one matrix is a table of embeddings, which the practice
        spares; and what decay alone leaves of a weight rounds to a percent from 1 to 99, the same from the four places
        the trace keeps as from e to the steps times the log of what one step keeps."""
        data = normalized(data)
        parameters = {entry["name"]: tuple(entry["shape"]) for entry in data["parameters"]}
        first, second = data["pieces"]
        by_name = named_another_way(parameters, data["pieces"])
        by_shape = shaped_another_way(parameters)
        self.assertGreaterEqual(sum(1 for name in parameters if re.search(re.escape(first), name)), 2, what)
        self.assertFalse(any(re.search(re.escape(second), name) for name in parameters), f"{what}: the second piece is in no name")
        self.assertTrue(set(by_shape[0]) <= set(by_name[0]), f"{what}: the old list spares no matrix")
        mistaken = [name for name in by_name[0] if name not in by_shape[0]]
        self.assertGreaterEqual(len(mistaken), 2, what)
        norms = [name for name in parameters if len(name.split(".")) > 1 and name.split(".")[-1] == "weight" and re.search(r"(^|_)ln|norm", name.split(".")[-2], re.I)]
        self.assertEqual(mistaken, norms, f"{what}: the rules differ for every normalization weight, and only for those")
        self.assertEqual(trace["mistaken"], mistaken, what)
        self.assertEqual([by_name[0], by_name[1]], [[row["name"] for row in trace["parameters"] if row["shipped"] == word] for word in ("decay", "no decay")], what)
        self.assertEqual([by_shape[0], by_shape[1]], [[row["name"] for row in trace["parameters"] if row["byShape"] == word] for word in ("decay", "no decay")], what)
        self.assertEqual(by_shape[0][-1], "head.weight", f"{what}: the head is the last matrix")
        self.assertEqual(first_miscounted(parameters, [by_shape[0][:-1], by_shape[1]]), ("head.weight", 0), f"{what}: the grouping that forgets it is refused for the head")
        tables = [name for name in by_shape[0] if name.startswith("embed.")]
        self.assertEqual(len(tables), 1, f"{what}: one matrix is a table of embeddings")
        self.assertEqual([row["name"] for row in trace["parameters"] if row["sparing"] == "decay"], [name for name in by_shape[0] if name not in tables], f"{what}: which the practice spares")
        self.assertGreaterEqual(len(by_shape[0]), 3, what)
        x = data["rate"] * data["decay"]
        self.assertTrue(PULL_MIN <= x <= PULL_MAX, f"{what}: a step multiplies a weight by a little less than 1")
        left = math.exp(data["steps"] * math.log1p(-x))
        self.assertTrue(1 <= js_round(left * 100) <= 99, f"{what}: decay alone leaves {left:.2%} of a weight")
        self.assertEqual(js_round(float(trace["kept"]) * 100), js_round(left * 100), f"{what}: the four places the trace keeps give the same percent")
        self.assertLessEqual(abs(float(trace["kept"]) - left), 0.000051, what)
        self.assertEqual(layers_of(mistaken), list(dict.fromkeys(name.split(".")[-2] for name in norms)), what)

    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        """After each rest the figure replays two further inputs (alternate-inputs.json): a small image classifier,
        whose normalization layers norm1 and norm2 an old list of bias and layer_norm.weight never names, and a small
        language model with a normalization layer after its embeddings, whose four normalization layers an old list
        of bias and norm never names. Each trace (alternate-traces.json) is what the real functions give with the
        input's parameters and settings, the groups are the ones found another way, and the captions say what was
        found."""
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        traces = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))
        self.assertEqual(len(inputs), 2)
        self.assertEqual([derive_trace(data) for data in inputs], traces)
        own = json.loads((FIXTURES / "parameters.json").read_text(encoding="utf-8"))
        self.assertEqual(derive_trace(own), derive_trace(), "the lesson's own parameters are traced as before")
        for data, trace in zip([own, *inputs], [derive_trace(), *traces]):
            self.assertEqual(limits_broken(data), [])
            self.claims_hold(data, trace, data["parameters"][1]["name"])
        self.assertEqual([(len(trace["parameters"]), trace["pieces"], trace["counts"], trace["mistaken"], trace["kept"], trace["refused"]) for trace in traces],
                         [(11, [{"piece": "bias", "matched": 4}, {"piece": "layer_norm.weight", "matched": 0}], {"shipped": [7, 4], "byShape": [5, 6], "sparing": [4, 7]},
                           ["h.0.norm1.weight", "h.0.norm2.weight"], "0.8607", "head.weight is in the groups 0 times, and has to be there exactly once"),
                          (12, [{"piece": "bias", "matched": 4}, {"piece": "norm", "matched": 0}], {"shipped": [8, 4], "byShape": [4, 8], "sparing": [3, 9]},
                           ["embed_ln.weight", "h.0.ln_1.weight", "h.0.ln_2.weight", "ln_f.weight"], "0.0498", "head.weight is in the groups 0 times, and has to be there exactly once")])
        self.assertEqual([layers_of(trace["mistaken"]) for trace in traces], [["norm1", "norm2"], ["embed_ln", "ln_1", "ln_2", "ln_f"]])
        self.assertEqual([[caption for _, _, caption in captions_of(trace)] for trace in traces], FURTHER_CAPTIONS)
        self.assertEqual(captions_of(derive_trace())[1][2], "What shipped goes by name, with a list from an older project. Its piece bias is in 5 names. "
                                                            "Its piece LayerNorm.weight is in 0: this model calls its normalization layers ln_1, ln_2, and ln_f.",
                         "the lesson's own caption is as before")
        for trace in traces:
            for _, seconds, caption in captions_of(trace):
                self.assertLessEqual(len(caption) / seconds, 60)
                self.assertNotRegex(caption, "[\u2014\u2013]")

    def test_the_limits_of_the_figure_turn_away_what_it_cannot_draw_each_at_its_edge(self):
        """Each input at an edge is drawn, or refused at the limit it breaks: the same inputs as the node suite, whose
        model refuses each at the first of these keys, with its reason. One limit stands behind the others and refuses
        nothing they let through, as the next test shows."""
        cases = limit_cases()
        self.assertEqual((len(cases), len({name for name, _, _ in cases})), (100, 100))
        for name, data, keys in cases:
            with self.subTest(name):
                self.assertEqual(limits_broken(data), keys)
        drawn = {name: data for name, data, keys in cases if not keys}
        self.assertEqual(len(drawn), 21)
        self.assertEqual({keys[0] for _, _, keys in cases if keys}, set(LIMITS) - {"captions pace"}, "every limit but one refuses an input first")
        # Numbers written 20000.0 are the lesson's, as JavaScript reads them.
        self.assertEqual(derive_trace(normalized(drawn["the lesson's parameters with every number written with a decimal point"])), derive_trace())
        # Where the two languages part, the limits refuse the input in both: Python's True is the number 1, but true is
        # no number in JavaScript. JavaScript's Math.round rounds a half up, where Python's round goes to the even
        # number, and on a tie at four places Python writes the even digit where JavaScript writes the larger one. And
        # the two languages' ** can part in the last place of what decay alone leaves, so the limits keep the four
        # places and the percent away from a tie.
        self.assertEqual((True == 1, isinstance(True, int), round(0.5), js_round(0.5), f"{0.03125:.4f}"), (True, True, 0, 1, "0.0312"))
        for name, data in drawn.items():
            with self.subTest(name):
                self.claims_hold(data, derive_trace(normalized(data)), name)

    def test_the_limit_that_stands_behind_the_others_refuses_nothing_they_let_through(self):
        """The model checks that no caption is read faster than 60 characters a second, and that cannot refuse an input
        the other limits let through. What a caption writes besides the lesson's words is a count of at most twelve
        parameters, two digits; the pieces of the old list, of at most 4 and 18 characters; the layers and the names of
        at most five parameters decayed by mistake, each name of at most 17 characters, so each layer of at most 10, as
        its name ends in .weight; a percent of at most two digits; a run of at most 9,007,199,254,740,991 steps; and the
        refusal of the grouping that forgets the head, the same for every input. With each at its widest the captions
        would be read at no more than 51.52 characters a second, the list's the fastest, then the check's at 45.00."""
        widest = {"pieces": [{"piece": "x" * 4, "matched": 10}, {"piece": "x" * 18, "matched": 10}],
                  "parameters": [None] * 12, "counts": {key: [10, 10] for key in ("shipped", "byShape", "sparing")},
                  "mistaken": [f"{letter * 10}.weight" for letter in "abcde"], "steps": 9007199254740991, "kept": "0.9900",
                  "refused": "head.weight is in the groups 0 times, and has to be there exactly once"}
        paces = {kind: len(caption) / seconds for kind, seconds, caption in captions_of(widest)}
        self.assertEqual(max(paces, key=paces.get), "list")
        self.assertEqual((round(paces["list"], 2), round(paces["check"], 2)), (51.52, 45.0))
        self.assertLess(max(paces.values()), PACE)
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        for name, data in [*[(data["parameters"][1]["name"], data) for data in inputs], *[(name, data) for name, data, keys in limit_cases() if not keys]]:
            trace = derive_trace(normalized(data))
            self.assertLessEqual(len(trace["parameters"]), 12, name)
            self.assertTrue(len(trace["mistaken"]) <= 5 and all(len(entry) <= 17 for entry in trace["mistaken"]), name)
            self.assertTrue(all(len(layer) <= 10 for layer in layers_of(trace["mistaken"])), name)
            for kind, seconds, caption in captions_of(trace):
                self.assertLessEqual(len(caption) / seconds, paces[kind] + 1e-9, f"{name}, {kind}")


if __name__ == "__main__":
    unittest.main()
