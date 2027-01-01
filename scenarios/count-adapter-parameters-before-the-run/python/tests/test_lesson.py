"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: the size of every adapter is
compared with one found another way, by building its two matrices and counting
their cells (lesson_support.py). The last pin the page's animation, its further
inputs and the limits of what it can draw. The seeded property checks and the
measurement of what shipped live beside this file in test_measurements.py."""
import copy
import functools
import json
import math
import re
import unittest
from fractions import Fraction

from lesson_support import FIXTURES, PACKAGE, cells_of_adapter, expected, run_alone, run_source_alone
from adapter_count import practice_answer
from adapter_count.solution import HIDDEN, LAYERS, RANK, TARGETS, adapter_size, count, estimate_shipped, targeted

SIZES = {"block0.q": 16_384, "block0.v": 16_384, "block0.up": 40_960, "block0.down": 40_960,
         "block1.q": 16_384, "block1.v": 16_384, "block1.up": 40_960, "block1.down": 40_960, "head": 488_192}
BASE = 35_962_880


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_ten_layers_of_which_four_are_square(self):
        self.assertEqual([name for name, rows, columns in LAYERS],
                         ["embedding", "block0.q", "block0.v", "block0.up", "block0.down", "block1.q", "block1.v", "block1.up", "block1.down", "head"])
        self.assertEqual([name for name, rows, columns in LAYERS if rows == columns == HIDDEN], ["block0.q", "block0.v", "block1.q", "block1.v"])
        self.assertEqual({name: (rows, columns) for name, rows, columns in LAYERS if "block1" in name or "." not in name},
                         {"embedding": (30000, 512), "block1.q": (512, 512), "block1.v": (512, 512), "block1.up": (2048, 512), "block1.down": (512, 2048), "head": (30000, 512)})
        self.assertEqual([RANK, HIDDEN, TARGETS], [16, 512, ["q", "v", "up", "down", "head"]])
        self.assertEqual(sum(rows * columns for name, rows, columns in LAYERS), BASE)

    def test_split_gives_the_parts_of_a_name_and_max_can_ask_a_dictionary(self):
        self.assertEqual(["block0.q".split("."), "head".split("."), "a.b.c".split(".")[-1]], [["block0", "q"], ["head"], "c"])
        name, rows, columns = LAYERS[3]
        self.assertEqual([name, rows, columns], ["block0.up", 2048, 512], "a tuple of three is taken apart into three names")
        sizes = {"small": 3, "large": 9, "middle": 5}
        self.assertEqual(max(sizes, key=sizes.get), "large", "max walks the keys, and the key function asks the dictionary for the value of each")
        self.assertIs("large" in sizes, True)
        self.assertEqual(f"{717568:,}|{147456:>9,}|{1.9953:.2f}|{68.03:.0f}|", "717,568|  147,456|2.00|68|")
        self.assertEqual(f"{2048} x {512}", "2048 x 512")

    def test_targeted_looks_at_the_last_part_of_a_name(self):
        self.assertEqual([targeted(name, TARGETS) for name, rows, columns in LAYERS], [False] + [True] * 9)
        self.assertIs(targeted("block0.q", ["q"]), True)
        self.assertIs(targeted("block0.query", ["q"]), False, "the whole kind has to match, not its first letter")
        self.assertIs(targeted("q.norm", ["q"]), False, "and it is the last part that counts")
        self.assertIs(targeted("head", ["head"]), True)
        self.assertIs(targeted("head", []), False)

    def test_what_shipped_multiplies_one_size_by_the_number_of_layers(self):
        self.assertEqual(estimate_shipped(LAYERS, TARGETS, RANK, HIDDEN), 147_456)
        self.assertEqual(estimate_shipped(LAYERS, TARGETS, RANK, HIDDEN), 2 * 16 * 512 * 9)
        wider = [(name, rows * 3, columns) for name, rows, columns in LAYERS]
        self.assertEqual(estimate_shipped(wider, TARGETS, RANK, HIDDEN), 147_456, "the shapes of the layers are never looked at")
        self.assertEqual(estimate_shipped(LAYERS, ["q", "v"], RANK, HIDDEN), 65_536)
        self.assertEqual(estimate_shipped(LAYERS, [], RANK, HIDDEN), 0)
        self.assertEqual(estimate_shipped([], TARGETS, RANK, HIDDEN), 0)

    def test_adapter_size_is_the_rank_times_rows_and_columns_together(self):
        self.assertEqual([adapter_size(512, 512, 16), adapter_size(2048, 512, 16), adapter_size(512, 2048, 16), adapter_size(30000, 512, 16)], [16_384, 40_960, 40_960, 488_192])
        self.assertEqual([adapter_size(512, 512, 1), adapter_size(512, 512, 0), adapter_size(1, 1, 4)], [1_024, 0, 8])
        for rows, columns, rank in ((512, 512, 16), (2048, 512, 16), (30000, 512, 16), (7, 3, 2), (1, 9, 4), (5, 5, 0)):
            self.assertEqual(adapter_size(rows, columns, rank), cells_of_adapter(rows, columns, rank), (rows, columns, rank))

    def test_count_gives_the_model_the_adapters_and_the_size_of_each(self):
        base, adapters, sizes = count(LAYERS, TARGETS, RANK)
        self.assertEqual([base, adapters, sizes], [BASE, 717_568, SIZES])
        self.assertEqual(list(sizes), [name for name, rows, columns in LAYERS[1:]], "in the order of the layers")
        self.assertEqual(sum(sizes.values()), adapters)
        self.assertEqual(count(LAYERS, [], RANK), (BASE, 0, {}))
        self.assertEqual(count([], TARGETS, RANK), (0, 0, {}))
        self.assertEqual(count(LAYERS, ["head"], 4), (BASE, 122_048, {"head": 122_048}))
        self.assertEqual(count(LAYERS, ["q", "v", "up", "down"], RANK)[1], 229_376, "without the head")

    def test_the_estimate_is_right_for_square_layers_and_for_nothing_else(self):
        self.assertEqual(count(LAYERS, ["q", "v"], RANK)[1], estimate_shipped(LAYERS, ["q", "v"], RANK, HIDDEN), "four square layers: the two agree")
        base, adapters, sizes = count(LAYERS, TARGETS, RANK)
        guess = estimate_shipped(LAYERS, TARGETS, RANK, HIDDEN)
        self.assertEqual(round(adapters / guess, 2), 4.87, "nine layers of three shapes: the count is nearly five times the estimate")
        self.assertEqual([round(100 * guess / base, 2), round(100 * adapters / base, 2)], [0.41, 2.0])
        self.assertEqual([max(sizes, key=sizes.get), round(100 * sizes["head"] / adapters)], ["head", 68])
        self.assertEqual(sizes["block0.up"] / sizes["block0.q"], 2.5, "a layer of four times the width has an adapter two and a half times the size")

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy([LAYERS, TARGETS])
        count(LAYERS, TARGETS, RANK)
        estimate_shipped(LAYERS, TARGETS, RANK, HIDDEN)
        self.assertEqual([LAYERS, TARGETS], before)
        self.assertIsNot(count(LAYERS, TARGETS, RANK)[2], count(LAYERS, TARGETS, RANK)[2])


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its rank_of replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def rank_of(name, ranks, default):")
        end = starter.index("def count(layers, targets, ranks, default):")
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    def version(self, expression):
        return f"def rank_of(name, ranks, default):\n    return {expression}"

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: the head has a rank of its own, 4; got 16\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_a_version_that_looks_up_the_whole_name(self):
        self.assertEqual(self.first_line_of(self.version("ranks.get(name, default)")),
                         "NOT OK: the kind of a layer is the last part of its name, so block0.q is a q, and a q has the rank 8 here; got 16", "the head has no point in its name, so it came out right")

    def test_starter_check_catches_a_version_that_has_no_default(self):
        self.assertEqual(self.first_line_of(self.version('ranks[name.split(".")[-1]]')),
                         "NOT OK: a kind of layer that has no rank of its own gets the default, and not an error: use get")

    def test_starter_check_catches_a_version_whose_default_is_nothing(self):
        self.assertEqual(self.first_line_of(self.version('ranks.get(name.split(".")[-1], 0)')),
                         "NOT OK: a kind of layer that has no rank of its own gets the default, 16; got 0")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def rank_of(name, ranks, default):
    kind = name[name.rfind(".") + 1:]
    if kind in ranks:
        return ranks[kind]
    return default'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_gives_each_kind_of_layer_its_own_rank_or_the_default(self):
        rank_of = practice_answer.rank_of
        self.assertEqual([practice_answer.LAYERS, practice_answer.TARGETS, practice_answer.RANK, practice_answer.RANKS], [LAYERS, TARGETS, RANK, {"head": 4}], "the practice has the layers of the worked example")
        self.assertEqual([rank_of("head", {"head": 4}, 16), rank_of("block0.q", {"q": 8}, 16), rank_of("block1.up", {"head": 4}, 16), rank_of("block0.q", {}, 16)], [4, 8, 16, 16])
        self.assertEqual(rank_of("q.head", {"q": 8, "head": 2}, 16), 2, "the last part of the name decides")
        base, adapters, sizes = practice_answer.count(LAYERS, TARGETS, {"head": 4}, RANK)
        self.assertEqual([base, adapters, sizes["head"]], [BASE, 351_424, 122_048])
        self.assertEqual({name: size for name, size in sizes.items() if name != "head"}, {name: size for name, size in SIZES.items() if name != "head"})
        self.assertEqual(practice_answer.count(LAYERS, TARGETS, {}, RANK), count(LAYERS, TARGETS, RANK), "with no rank set for any kind, the count is that of the worked example")
        self.assertEqual(practice_answer.count(LAYERS, TARGETS, {"q": 4, "v": 4, "up": 4, "down": 4, "head": 4}, RANK)[1], 717_568 // 4)

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        first = "import sys"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(starter, first, "def rank_of(name, ranks, default):"))
        self.assertEqual(segment(answer, "def count(layers, targets, ranks, default):"), segment(starter, "def count(layers, targets, ranks, default):"))
        self.assertEqual(segment(starter, "TARGETS = [", "def adapter_size("), segment(text, "TARGETS = [", "def estimate_shipped("), "the practice has the layers and targeted of the worked example")
        self.assertEqual(segment(starter, "def adapter_size(", "def rank_of("), segment(text, "def adapter_size(", "def count("), "and its adapter_size")
        self.assertIn('    """Your change goes here. As shipped every layer gets the default rank."""\n    return default\n', starter)


def derive_trace(data=None):
    """Everything the animation shows, from the real functions: every layer
    with its shape and the size of its adapter, the estimate that shipped
    with what it assumes for a layer, the count, and the practice
    variation. Of the lesson's own layers, or of any input of the same keys,
    whose rank, hidden width, targets, layers and rank for the head the real
    functions are given in place of the lesson's."""
    if data is None:
        rank, hidden, targets, layers, ranks = RANK, HIDDEN, TARGETS, LAYERS, practice_answer.RANKS
    else:
        rank, hidden, targets, layers, ranks = data["rank"], data["hidden"], data["targets"], data["layers"], data["practice"]["ranks"]
    base, adapters, sizes = count(layers, targets, rank)
    guess = estimate_shipped(layers, targets, rank, hidden)
    practice_base, practice_adapters, practice_sizes = practice_answer.count(layers, targets, ranks, rank)
    return {
        "rank": rank,
        "hidden": hidden,
        "layers": [{"name": name, "rows": rows, "columns": columns, "adapter": sizes.get(name)} for name, rows, columns in layers],
        "base": base,
        "assumed": 2 * rank * hidden,
        "shipped": {"parameters": guess, "percent": round(100 * guess / base, 2)},
        "rule": {"parameters": adapters, "percent": round(100 * adapters / base, 2)},
        "largest": {"name": max(sizes, key=sizes.get), "parameters": max(sizes.values()), "percent": round(100 * max(sizes.values()) / adapters)},
        "practice": {"rank": ranks["head"], "head": practice_sizes["head"], "parameters": practice_adapters, "percent": round(100 * practice_adapters / practice_base, 2)},
    }


# The limits of the figure (adapterCountModel.js), mirrored in its order: the model refuses, with the first limit an
# input breaks, any layers whose story its captions cannot tell truthfully or whose picture it cannot hold.
PREFIX = "these layers cannot be drawn truthfully: "
INPUT = ["rank", "hidden", "targets", "layers", "practice"]
COUNT = 10          # the title counts ten layers
NAME = 17           # the longest name, which ends before the ring on the column of shapes
SHAPE = 17          # the longest shape, whose ring ends before the bars
RINGS = 6           # the rings that close, a quarter of a second apart, on the rows of a counting step, before they fade
VALUE = 14          # the longest value of the head's adapter, which ends with its ring inside the canvas
HALF = 1e-6         # how near a half of its last written place a rounded value may not come
VALUE_AT = 798      # where the head's value is written, in px, before which the ring of the practice ends
BAR_X = 270         # where the bars start, in px
BAR_FULL = 520      # the length of the head's bar, in px
CLOSE_IN = 6        # how far outside its box a ring starts, in px
MAX_SAFE = 2 ** 53 - 1
# The names every JavaScript object already answers to, which the model keeps its adapters and ranks in.
TAKEN = ["constructor", "__defineGetter__", "__defineSetter__", "hasOwnProperty", "__lookupGetter__", "__lookupSetter__", "isPrototypeOf",
         "propertyIsEnumerable", "toString", "valueOf", "__proto__", "toLocaleString"]
LIMITS = ["input", "practice", "count", "layer", "name", "taken", "unique", "shape", "rank", "smaller", "targets", "head", "kinds", "square", "wide",
          "value", "largest", "half", "percent", "keeps"]
DURATION = {"intro": 4.2, "shipped": 4.4, "square": 4.2, "wide": 4.4, "head": 4.6, "totals": 4.4, "practice": 4.4}
FURTHER_CAPTIONS = [
    [
        "10 layers of a small model, each with its shape. An adapter of rank 8 adds 8 times its rows and columns together.",
        "As shipped, the plan took 2 times the rank times the hidden width, 8,192, for each of the 9 layers: 73,728 in all.",
        "For the 4 square layers, 512 by 512, that is exactly right: 8,192 each.",
        "The 4 layers of 2048 by 512, or the other way round, have adapters of 20,480: two and a half times the estimate.",
        "The head is 100,000 by 512. Its adapter has 804,096 parameters, about 98 times the estimate for a layer.",
        "Counted layer by layer: 918,784 parameters to train, 0.85 percent of the model, where the plan said 73,728 and 0.07 percent.",
        "Practice variation: a rank of 2 for the head. Its adapter shrinks to 201,024 parameters, and all adapters together to 315,712.",
    ],
    [
        "10 layers of a small model, each with its shape. An adapter of rank 4 adds 4 times its rows and columns together.",
        "As shipped, the plan took 2 times the rank times the hidden width, 8,192, for each of the 7 layers: 57,344 in all.",
        "For the 4 square layers, 1024 by 1024, that is exactly right: 8,192 each.",
        "The 2 layers of 1024 by 4096 have adapters of 20,480: two and a half times the estimate.",
        "The head is 16,000 by 1024. Its adapter has 68,096 parameters, about 8 times the estimate for a layer.",
        "Counted layer by layer: 141,824 parameters to train, 0.26 percent of the model, where the plan said 57,344 and 0.11 percent.",
        "Practice variation: a rank of 2 for the head. Its adapter shrinks to 34,048 parameters, and all adapters together to 107,776.",
    ],
]


def keyed(value, keys):
    """A mapping of exactly these keys, as JSON reads an object."""
    return isinstance(value, dict) and len(value) == len(keys) and all(key in value for key in keys)


def is_whole(value):
    """A whole number that a double holds exactly, as the model reads a number of JSON: not a bool, and at most
    9007199254740991 either side of zero."""
    if isinstance(value, bool):
        return False
    if isinstance(value, int):
        return abs(value) <= MAX_SAFE
    if isinstance(value, float):
        return math.isfinite(value) and value.is_integer() and abs(value) <= MAX_SAFE
    return False


def kind_of(name):
    """The kind of a layer: the last part of its name."""
    return name.split(".")[-1]


def near_half(value):
    """A value within a millionth of a half, computed as the model computes it."""
    return abs(value - math.floor(value) - 0.5) < HALF


def as_read(data):
    """An input of the right shape as the model reads it: each whole number, written with a point or not, as a whole
    number, for a double holds no difference between the two."""
    return {"rank": int(data["rank"]), "hidden": int(data["hidden"]), "targets": data["targets"],
            "layers": [[name, int(rows), int(columns)] for name, rows, columns in data["layers"]],
            "practice": {"ranks": {"head": int(data["practice"]["ranks"]["head"])}}}


def first_broken(data):
    """The key of the first limit an input breaks, in the model's order, or None when the figure draws it."""
    if not keyed(data, INPUT):
        return "input"
    rank, hidden, targets, layers, practice = (data[key] for key in INPUT)
    if not (keyed(practice, ["ranks"]) and keyed(practice["ranks"], ["head"])):
        return "practice"
    if not (isinstance(layers, list) and len(layers) == COUNT):
        return "count"
    if not all(isinstance(layer, list) and len(layer) == 3 and isinstance(layer[0], str) and is_whole(layer[1]) and is_whole(layer[2])
               and layer[1] >= 1 and layer[2] >= 1 for layer in layers):
        return "layer"
    # The model's numbers are doubles, and these are whole, so they are counted as whole numbers.
    layers = [[name, int(rows), int(columns)] for name, rows, columns in layers]
    names = [name for name, _, _ in layers]
    if not all(re.fullmatch(f"[A-Za-z0-9._-]{{1,{NAME}}}", name) for name in names):
        return "name"
    if any(kind_of(name) in TAKEN for name in names):
        return "taken"
    if len(set(names)) < COUNT:
        return "unique"
    if any(len(f"{rows} x {columns}") > SHAPE for _, rows, columns in layers):
        return "shape"
    if not (is_whole(rank) and is_whole(hidden) and rank >= 1 and rank < hidden):
        return "rank"
    rank, hidden = int(rank), int(hidden)
    smaller = practice["ranks"]["head"]
    if not (is_whole(smaller) and smaller >= 1 and smaller < rank):
        return "smaller"
    smaller = int(smaller)
    if not (isinstance(targets, list) and all(isinstance(kind, str) for kind in targets)):
        return "targets"
    heads = [name for name in names if kind_of(name) == "head"]
    if not (heads == ["head"] and targeted("head", targets)):
        return "head"
    others = [(rows, columns) for name, rows, columns in layers if name != "head" and targeted(name, targets)]
    square = [(rows, columns) for rows, columns in others if rows == columns == hidden]
    wide = [(rows, columns) for rows, columns in others if (rows, columns) in ((4 * hidden, hidden), (hidden, 4 * hidden))]
    if len(square) + len(wide) < len(others):
        return "kinds"
    if not 2 <= len(square) <= RINGS:
        return "square"
    if not 2 <= len(wide) <= RINGS:
        return "wide"
    _, head_rows, head_columns = layers[names.index("head")]
    head = adapter_size(head_rows, head_columns, rank)
    if len(f"{head:,}") > VALUE:
        return "value"
    if not head > adapter_size(4 * hidden, hidden, rank):
        return "largest"
    trace = derive_trace(as_read(data))
    base, shipped, rule, largest, assumed, practice = (trace[key] for key in ("base", "shipped", "rule", "largest", "assumed", "practice"))
    rounding = [100 * shipped["parameters"] / base * 10 ** 2, 100 * rule["parameters"] / base * 10 ** 2, 100 * practice["parameters"] / base * 10 ** 2,
                100 * largest["parameters"] / rule["parameters"], largest["parameters"] / assumed]
    if any(near_half(value) for value in rounding):
        return "half"
    if shipped["percent"] < 0.01:
        return "percent"
    if BAR_X - 3 + BAR_FULL * practice["head"] / largest["parameters"] + 6 + CLOSE_IN + 0.75 > VALUE_AT:
        return "keeps"
    return None


def limits_broken(data):
    """The key of the first limit an input breaks, which the model refuses it at, in a list; empty when it is drawn."""
    key = first_broken(data)
    return [key] if key else []


def step_of(layer, trace):
    """Which step shows the counted adapter of a layer, as the model's stepOf decides."""
    if layer["adapter"] is None:
        return None
    if layer["name"] == trace["largest"]["name"]:
        return "head"
    return "square" if layer["adapter"] == trace["assumed"] else "wide"


def captions_of(trace):
    """The figure's seven captions of a trace, with the seconds each is on show, as buildTimeline writes them."""
    layers = trace["layers"]
    with_adapter = [layer for layer in layers if layer["adapter"] is not None]
    square = [layer for layer in with_adapter if step_of(layer, trace) == "square"]
    wide = [layer for layer in with_adapter if step_of(layer, trace) == "wide"]
    head = next(layer for layer in layers if layer["name"] == trace["largest"]["name"])
    both_ways = any(layer["rows"] != wide[0]["rows"] for layer in wide)
    rank, assumed, shipped, rule, practice = (trace[key] for key in ("rank", "assumed", "shipped", "rule", "practice"))
    return [
        ("intro", DURATION["intro"], f"{len(layers)} layers of a small model, each with its shape. An adapter of rank {rank} adds {rank} times its rows and columns together."),
        ("shipped", DURATION["shipped"], f"As shipped, the plan took 2 times the rank times the hidden width, {assumed:,}, for each of the {len(with_adapter)} layers: {shipped['parameters']:,} in all."),
        ("square", DURATION["square"], f"For the {len(square)} square layers, {square[0]['rows']} by {square[0]['columns']}, that is exactly right: {square[0]['adapter']:,} each."),
        ("wide", DURATION["wide"], f"The {len(wide)} layers of {wide[0]['rows']} by {wide[0]['columns']}{', or the other way round,' if both_ways else ''} have adapters of {wide[0]['adapter']:,}: two and a half times the estimate."),
        ("head", DURATION["head"], f"The {head['name']} is {head['rows']:,} by {head['columns']}. Its adapter has {head['adapter']:,} parameters, about {round(head['adapter'] / assumed)} times the estimate for a layer."),
        ("totals", DURATION["totals"], f"Counted layer by layer: {rule['parameters']:,} parameters to train, {rule['percent']:.2f} percent of the model, where the plan said {shipped['parameters']:,} and {shipped['percent']:.2f} percent."),
        ("practice", DURATION["practice"], f"Practice variation: a rank of {practice['rank']} for the {head['name']}. Its adapter shrinks to {practice['head']:,} parameters, and all adapters together to {practice['parameters']:,}."),
    ]


def lines_of(trace):
    """The four lines at the bottom of the finished picture, as drawScene writes them."""
    count_of = sum(1 for layer in trace["layers"] if layer["adapter"] is not None)
    assumed, shipped, rule, largest, practice = (trace[key] for key in ("assumed", "shipped", "rule", "largest", "practice"))
    return [
        f"as shipped, the same {assumed:,} for each of {count_of} layers: {shipped['parameters']:,} parameters, {shipped['percent']:.2f} percent of the model",
        f"counted layer by layer: {rule['parameters']:,} parameters, {rule['percent']:.2f} percent of the model",
        f"the adapter of the {largest['name']} alone is {largest['parameters']:,}: {largest['percent']} percent of them",
        f"practice: with a rank of {practice['rank']} for the {largest['name']}, {practice['parameters']:,} parameters, {practice['percent']:.2f} percent of the model",
    ]


GONE = "@gone@"
# Inputs at the edges of the limits: the same list, under the same names, as the node suite's. Each is the lesson's
# layers, the multilingual model's or the wider model's with changes, a path and a value each (GONE takes the name
# away), or a whole input.
# Each is drawn (key None), or refused at the first limit it breaks.
LIMIT_CASES = json.loads(r"""[
  {"name": "no practice", "base": "lesson", "changes": [[["practice"], "@gone@"]], "key": "input"},
  {"name": "a key the figure does not know", "base": "lesson", "changes": [[["vocabulary"], 30000]], "key": "input"},
  {"name": "a sixth key named __proto__", "base": null, "input": {"rank": 16, "hidden": 512, "targets": ["q", "v", "up", "down", "head"], "layers": [["embedding", 30000, 512], ["block0.q", 512, 512], ["block0.v", 512, 512], ["block0.up", 2048, 512], ["block0.down", 512, 2048], ["block1.q", 512, 512], ["block1.v", 512, 512], ["block1.up", 2048, 512], ["block1.down", 512, 2048], ["head", 30000, 512]], "practice": {"ranks": {"head": 4}}, "__proto__": 1}, "key": "input"},
  {"name": "a list in place of the input", "base": null, "input": [16, 512, ["q", "v", "up", "down", "head"], [["embedding", 30000, 512], ["block0.q", 512, 512], ["block0.v", 512, 512], ["block0.up", 2048, 512], ["block0.down", 512, 2048], ["block1.q", 512, 512], ["block1.v", 512, 512], ["block1.up", 2048, 512], ["block1.down", 512, 2048], ["head", 30000, 512]], {"ranks": {"head": 4}}], "key": "input"},
  {"name": "nothing in place of the input", "base": null, "input": null, "key": "input"},
  {"name": "a practice with no ranks", "base": "lesson", "changes": [[["practice"], {}]], "key": "practice"},
  {"name": "a rank for q as well as for the head", "base": "lesson", "changes": [[["practice"], {"ranks": {"head": 4, "q": 8}}]], "key": "practice"},
  {"name": "a rank for the embedding in place of the head", "base": "lesson", "changes": [[["practice"], {"ranks": {"embedding": 4}}]], "key": "practice"},
  {"name": "the practice written as text", "base": "lesson", "changes": [[["practice"], "head 4"]], "key": "practice"},
  {"name": "the ranks as a list", "base": "lesson", "changes": [[["practice"], {"ranks": [4]}]], "key": "practice"},
  {"name": "a rank named __proto__ beside the head's", "base": null, "input": {"rank": 16, "hidden": 512, "targets": ["q", "v", "up", "down", "head"], "layers": [["embedding", 30000, 512], ["block0.q", 512, 512], ["block0.v", 512, 512], ["block0.up", 2048, 512], ["block0.down", 512, 2048], ["block1.q", 512, 512], ["block1.v", 512, 512], ["block1.up", 2048, 512], ["block1.down", 512, 2048], ["head", 30000, 512]], "practice": {"ranks": {"head": 4, "__proto__": 2}}}, "key": "practice"},
  {"name": "nine layers", "base": "lesson", "changes": [[["layers"], [["embedding", 30000, 512], ["block0.q", 512, 512], ["block0.v", 512, 512], ["block0.up", 2048, 512], ["block0.down", 512, 2048], ["block1.q", 512, 512], ["block1.v", 512, 512], ["block1.up", 2048, 512], ["block1.down", 512, 2048]]]], "key": "count"},
  {"name": "eleven layers", "base": "lesson", "changes": [[["layers"], [["embedding", 30000, 512], ["block0.q", 512, 512], ["block0.v", 512, 512], ["block0.up", 2048, 512], ["block0.down", 512, 2048], ["block1.q", 512, 512], ["block1.v", 512, 512], ["block1.up", 2048, 512], ["block1.down", 512, 2048], ["final.norm", 512, 1], ["head", 30000, 512]]]], "key": "count"},
  {"name": "the layers written as text", "base": "lesson", "changes": [[["layers"], "embedding, block0.q, head"]], "key": "count"},
  {"name": "no list of layers", "base": "lesson", "changes": [[["layers"], null]], "key": "count"},
  {"name": "an embedding of no rows", "base": "lesson", "changes": [[["layers", 0, 1], 0]], "key": "layer"},
  {"name": "an embedding of minus 512 columns", "base": "lesson", "changes": [[["layers", 0, 2], -512]], "key": "layer"},
  {"name": "an embedding of no columns", "base": "lesson", "changes": [[["layers", 0, 2], 0]], "key": "layer"},
  {"name": "a square layer of 512.5 columns", "base": "lesson", "changes": [[["layers", 1, 2], 512.5]], "key": "layer"},
  {"name": "the rows of the head written as text", "base": "lesson", "changes": [[["layers", 9, 1], "30000"]], "key": "layer"},
  {"name": "rows that are true", "base": "lesson", "changes": [[["layers", 0, 1], true]], "key": "layer"},
  {"name": "an embedding without its columns", "base": "lesson", "changes": [[["layers", 0], ["embedding", 30000]]], "key": "layer"},
  {"name": "a layer with a fourth value", "base": "lesson", "changes": [[["layers", 0], ["embedding", 30000, 512, 1]]], "key": "layer"},
  {"name": "a layer named by a number", "base": "lesson", "changes": [[["layers", 0, 0], 7]], "key": "layer"},
  {"name": "a layer written as an object", "base": "lesson", "changes": [[["layers", 0], {"name": "embedding", "rows": 30000, "columns": 512}]], "key": "layer"},
  {"name": "an embedding of 2 to the 53 rows, past the whole numbers a double holds", "base": "lesson", "changes": [[["layers", 0, 1], 9007199254740992]], "key": "layer"},
  {"name": "an embedding of 2 to the 53 less 1 rows, the largest a double holds", "base": "lesson", "changes": [[["layers", 0, 1], 9007199254740991]], "key": "shape"},
  {"name": "whole numbers written with a point", "base": "lesson", "changes": [[["layers", 0, 1], 30000.0], [["layers", 9, 2], 512.0], [["rank"], 16.0], [["practice", "ranks", "head"], 4.0]], "key": null},
  {"name": "a name of 18 characters", "base": "lesson", "changes": [[["layers", 0, 0], "embedding.tokens.x"]], "key": "name"},
  {"name": "a name of 17 characters", "base": "lesson", "changes": [[["layers", 0, 0], "embedding.tokens_"]], "key": null},
  {"name": "an empty name", "base": "lesson", "changes": [[["layers", 0, 0], ""]], "key": "name"},
  {"name": "a name with a space", "base": "lesson", "changes": [[["layers", 1, 0], "block0 q"]], "key": "name"},
  {"name": "a name with a letter the monospace face may not hold", "base": "lesson", "changes": [[["layers", 0, 0], "embédding"]], "key": "name"},
  {"name": "a name with a slash", "base": "lesson", "changes": [[["layers", 1, 0], "block0/q"]], "key": "name"},
  {"name": "the head named with a newline after it", "base": "lesson", "changes": [[["layers", 9, 0], "head\n"]], "key": "name"},
  {"name": "names with hyphens and underscores", "base": "lesson", "changes": [[["layers", 0, 0], "tok_embed-0"], [["layers", 1, 0], "layer-0.q"]], "key": null},
  {"name": "a layer of the kind constructor", "base": "lesson", "changes": [[["layers", 0, 0], "e.constructor"]], "key": "taken"},
  {"name": "a layer named __proto__", "base": "lesson", "changes": [[["layers", 0, 0], "__proto__"]], "key": "taken"},
  {"name": "a layer named toString", "base": "lesson", "changes": [[["layers", 0, 0], "toString"]], "key": "taken"},
  {"name": "a layer of the kind valueOf", "base": "lesson", "changes": [[["layers", 0, 0], "tied.valueOf"]], "key": "taken"},
  {"name": "a layer named hasOwnProperty", "base": "lesson", "changes": [[["layers", 0, 0], "hasOwnProperty"]], "key": "taken"},
  {"name": "a layer named prototype, which no object answers to", "base": "lesson", "changes": [[["layers", 0, 0], "prototype"]], "key": null},
  {"name": "a layer named toJSON, which no object answers to", "base": "lesson", "changes": [[["layers", 0, 0], "toJSON"]], "key": null},
  {"name": "two layers named block0.q", "base": "lesson", "changes": [[["layers", 5, 0], "block0.q"]], "key": "unique"},
  {"name": "the embedding named head as well", "base": "lesson", "changes": [[["layers", 0, 0], "head"]], "key": "unique"},
  {"name": "a model a million wide, whose shapes are 17 characters", "base": null, "input": {"rank": 1000, "hidden": 1000000, "targets": ["q", "v", "up", "down", "head"], "layers": [["embedding", 7000000, 1000000], ["block0.q", 1000000, 1000000], ["block0.v", 1000000, 1000000], ["block0.up", 4000000, 1000000], ["block0.down", 1000000, 4000000], ["block1.q", 1000000, 1000000], ["block1.v", 1000000, 1000000], ["block1.up", 4000000, 1000000], ["block1.down", 1000000, 4000000], ["head", 7000000, 1000000]], "practice": {"ranks": {"head": 500}}}, "key": null},
  {"name": "a model a million wide with an embedding of 70000000 x 1000000, 18 characters", "base": null, "input": {"rank": 1000, "hidden": 1000000, "targets": ["q", "v", "up", "down", "head"], "layers": [["embedding", 70000000, 1000000], ["block0.q", 1000000, 1000000], ["block0.v", 1000000, 1000000], ["block0.up", 4000000, 1000000], ["block0.down", 1000000, 4000000], ["block1.q", 1000000, 1000000], ["block1.v", 1000000, 1000000], ["block1.up", 4000000, 1000000], ["block1.down", 1000000, 4000000], ["head", 7000000, 1000000]], "practice": {"ranks": {"head": 500}}}, "key": "shape"},
  {"name": "an embedding of 100000000000 x 512, 18 characters", "base": "lesson", "changes": [[["layers", 0, 1], 100000000000]], "key": "shape"},
  {"name": "a rank of 0", "base": "lesson", "changes": [[["rank"], 0]], "key": "rank"},
  {"name": "a rank of 16.5", "base": "lesson", "changes": [[["rank"], 16.5]], "key": "rank"},
  {"name": "a rank of 512, as wide as the layers", "base": "lesson", "changes": [[["rank"], 512]], "key": "rank"},
  {"name": "a rank of 511, one less than the hidden width", "base": "lesson", "changes": [[["rank"], 511]], "key": null},
  {"name": "a rank written as text", "base": "lesson", "changes": [[["rank"], "16"]], "key": "rank"},
  {"name": "a rank that is true", "base": "lesson", "changes": [[["rank"], true]], "key": "rank"},
  {"name": "no hidden width", "base": "lesson", "changes": [[["hidden"], null]], "key": "rank"},
  {"name": "a rank of 16 for the head, the rank itself", "base": "lesson", "changes": [[["practice", "ranks", "head"], 16]], "key": "smaller"},
  {"name": "a rank of 15 for the head", "base": "lesson", "changes": [[["practice", "ranks", "head"], 15]], "key": null},
  {"name": "a rank of 1 for the head", "base": "lesson", "changes": [[["practice", "ranks", "head"], 1]], "key": null},
  {"name": "a rank of 0 for the head", "base": "lesson", "changes": [[["practice", "ranks", "head"], 0]], "key": "smaller"},
  {"name": "a rank of 2.5 for the head", "base": "lesson", "changes": [[["practice", "ranks", "head"], 2.5]], "key": "smaller"},
  {"name": "a rank for the head written as text", "base": "lesson", "changes": [[["practice", "ranks", "head"], "4"]], "key": "smaller"},
  {"name": "the targets written as text", "base": "lesson", "changes": [[["targets"], "q v up down head"]], "key": "targets"},
  {"name": "a target that is a number", "base": "lesson", "changes": [[["targets"], ["q", "v", "up", "down", "head", 7]]], "key": "targets"},
  {"name": "no targets", "base": "lesson", "changes": [[["targets"], null]], "key": "targets"},
  {"name": "no head", "base": "lesson", "changes": [[["layers", 9, 0], "output"]], "key": "head"},
  {"name": "the head named output.head", "base": "lesson", "changes": [[["layers", 9, 0], "output.head"]], "key": "head"},
  {"name": "a second layer of the kind head", "base": "lesson", "changes": [[["layers", 0, 0], "tied.head"]], "key": "head"},
  {"name": "no adapter on the head", "base": "lesson", "changes": [[["targets"], ["q", "v", "up", "down"]]], "key": "head"},
  {"name": "the head listed first", "base": "lesson", "changes": [[["layers", 0], ["head", 30000, 512]], [["layers", 9], ["embedding", 30000, 512]]], "key": null},
  {"name": "adapters on the embedding too", "base": "lesson", "changes": [[["targets"], ["q", "v", "up", "down", "head", "embedding"]]], "key": "kinds"},
  {"name": "a square layer of 256 by 256", "base": "lesson", "changes": [[["layers", 1], ["block0.q", 256, 256]]], "key": "kinds"},
  {"name": "an up-projection three times as wide", "base": "lesson", "changes": [[["layers", 3], ["block0.up", 1536, 512]]], "key": "kinds"},
  {"name": "the up-projections of 512 by 2048, lying as the down-projections do", "base": "lesson", "changes": [[["layers", 3], ["block0.up", 512, 2048]], [["layers", 7], ["block1.up", 512, 2048]]], "key": null},
  {"name": "adapters on q alone of the square layers", "base": "lesson", "changes": [[["targets"], ["q", "up", "down", "head"]]], "key": null},
  {"name": "one square layer", "base": "lesson", "changes": [[["targets"], ["q", "up", "down", "head"]], [["layers", 5, 0], "block1.k"]], "key": "square"},
  {"name": "no square layer", "base": "lesson", "changes": [[["targets"], ["up", "down", "head"]]], "key": "square"},
  {"name": "six square layers", "base": null, "input": {"rank": 16, "hidden": 512, "targets": ["q", "up", "head"], "layers": [["embedding", 30000, 512], ["sq0.q", 512, 512], ["sq1.q", 512, 512], ["sq2.q", 512, 512], ["sq3.q", 512, 512], ["sq4.q", 512, 512], ["sq5.q", 512, 512], ["wd0.up", 2048, 512], ["wd1.up", 2048, 512], ["head", 30000, 512]], "practice": {"ranks": {"head": 4}}}, "key": null},
  {"name": "seven square layers", "base": null, "input": {"rank": 16, "hidden": 512, "targets": ["q", "up", "head"], "layers": [["sq0.q", 512, 512], ["sq1.q", 512, 512], ["sq2.q", 512, 512], ["sq3.q", 512, 512], ["sq4.q", 512, 512], ["sq5.q", 512, 512], ["sq6.q", 512, 512], ["wd0.up", 2048, 512], ["wd1.up", 2048, 512], ["head", 30000, 512]], "practice": {"ranks": {"head": 4}}}, "key": "square"},
  {"name": "one layer four times as wide", "base": "lesson", "changes": [[["targets"], ["q", "v", "up", "head"]], [["layers", 7, 0], "block1.gate"]], "key": "wide"},
  {"name": "no layer four times as wide", "base": "lesson", "changes": [[["targets"], ["q", "v", "head"]]], "key": "wide"},
  {"name": "six layers four times as wide", "base": null, "input": {"rank": 16, "hidden": 512, "targets": ["q", "up", "head"], "layers": [["embedding", 30000, 512], ["sq0.q", 512, 512], ["sq1.q", 512, 512], ["wd0.up", 2048, 512], ["wd1.up", 2048, 512], ["wd2.up", 2048, 512], ["wd3.up", 2048, 512], ["wd4.up", 2048, 512], ["wd5.up", 2048, 512], ["head", 30000, 512]], "practice": {"ranks": {"head": 4}}}, "key": null},
  {"name": "seven layers four times as wide", "base": null, "input": {"rank": 16, "hidden": 512, "targets": ["q", "up", "head"], "layers": [["sq0.q", 512, 512], ["sq1.q", 512, 512], ["wd0.up", 2048, 512], ["wd1.up", 2048, 512], ["wd2.up", 2048, 512], ["wd3.up", 2048, 512], ["wd4.up", 2048, 512], ["wd5.up", 2048, 512], ["wd6.up", 2048, 512], ["head", 30000, 512]], "practice": {"ranks": {"head": 4}}}, "key": "wide"},
  {"name": "a head whose adapter is 14 characters", "base": null, "input": {"rank": 1000, "hidden": 1000000, "targets": ["q", "v", "up", "down", "head"], "layers": [["embedding", 9000000, 1000000], ["block0.q", 1000000, 1000000], ["block0.v", 1000000, 1000000], ["block0.up", 4000000, 1000000], ["block0.down", 1000000, 4000000], ["block1.q", 1000000, 1000000], ["block1.v", 1000000, 1000000], ["block1.up", 4000000, 1000000], ["block1.down", 1000000, 4000000], ["head", 9000000, 1000000]], "practice": {"ranks": {"head": 500}}}, "key": null},
  {"name": "a head whose adapter is 15 characters", "base": null, "input": {"rank": 10000, "hidden": 1000000, "targets": ["q", "v", "up", "down", "head"], "layers": [["embedding", 9000000, 1000000], ["block0.q", 1000000, 1000000], ["block0.v", 1000000, 1000000], ["block0.up", 4000000, 1000000], ["block0.down", 1000000, 4000000], ["block1.q", 1000000, 1000000], ["block1.v", 1000000, 1000000], ["block1.up", 4000000, 1000000], ["block1.down", 1000000, 4000000], ["head", 9000000, 1000000]], "practice": {"ranks": {"head": 500}}}, "key": "value"},
  {"name": "a head of 2048 rows, whose adapter is a wide layer's", "base": "lesson", "changes": [[["layers", 9, 1], 2048]], "key": "largest"},
  {"name": "a head of 2049 rows, 16 parameters larger than a wide layer's", "base": "lesson", "changes": [[["layers", 9, 1], 2049]], "key": null},
  {"name": "a head of 512 rows", "base": "lesson", "changes": [[["layers", 9, 1], 512]], "key": "largest"},
  {"name": "a head of 5840 rows, whose plan is 0.625 percent of the model", "base": "lesson", "changes": [[["layers", 9, 1], 5840]], "key": "half"},
  {"name": "a head of 2885 rows, whose count is 1.285 percent of the model", "base": "lesson", "changes": [[["layers", 9, 1], 2885]], "key": "half"},
  {"name": "a head of 106560 rows, whose practice is 0.875 percent of the model", "base": "lesson", "changes": [[["layers", 9, 1], 106560]], "key": "half"},
  {"name": "a head of 67072 rows, whose adapter is 82.5 percent of them", "base": "lesson", "changes": [[["layers", 9, 1], 67072]], "key": "half"},
  {"name": "a head of 3072 rows, whose adapter is 3.5 estimates", "base": "lesson", "changes": [[["layers", 9, 1], 3072]], "key": "half"},
  {"name": "a head of 3073 rows, 3.5 estimates and a sixty-fourth", "base": "lesson", "changes": [[["layers", 9, 1], 3073]], "key": null},
  {"name": "a head of 782617 rows, whose plan is 3.50000061 hundredths of a percent, within a millionth of a half", "base": "lesson", "changes": [[["layers", 9, 1], 782617]], "key": "half"},
  {"name": "a head of 80749 rows, whose practice is 89.50000103 hundredths of a percent, just past a millionth from a half", "base": "lesson", "changes": [[["layers", 9, 1], 80749]], "key": null},
  {"name": "an embedding of 100000000 x 512", "base": "lesson", "changes": [[["layers", 0, 1], 100000000]], "key": "percent"},
  {"name": "an embedding of 5760000 x 512, the plan at 0.0049 percent", "base": "lesson", "changes": [[["layers", 0, 1], 5760000]], "key": "percent"},
  {"name": "an embedding of 5719000 x 512, the plan at 0.0050 percent, written 0.01", "base": "lesson", "changes": [[["layers", 0, 1], 5719000]], "key": null},
  {"name": "a rank of 2080 with 2073 for the head, whose ring ends at the head's value", "base": null, "input": {"rank": 2080, "hidden": 4096, "targets": ["q", "v", "up", "down", "head"], "layers": [["embedding", 50000, 4096], ["block0.q", 4096, 4096], ["block0.v", 4096, 4096], ["block0.up", 16384, 4096], ["block0.down", 4096, 16384], ["block1.q", 4096, 4096], ["block1.v", 4096, 4096], ["block1.up", 16384, 4096], ["block1.down", 4096, 16384], ["head", 50000, 4096]], "practice": {"ranks": {"head": 2073}}}, "key": null},
  {"name": "a rank of 2080 with 2074 for the head, whose ring ends past the head's value", "base": null, "input": {"rank": 2080, "hidden": 4096, "targets": ["q", "v", "up", "down", "head"], "layers": [["embedding", 50000, 4096], ["block0.q", 4096, 4096], ["block0.v", 4096, 4096], ["block0.up", 16384, 4096], ["block0.down", 4096, 16384], ["block1.q", 4096, 4096], ["block1.v", 4096, 4096], ["block1.up", 16384, 4096], ["block1.down", 4096, 16384], ["head", 50000, 4096]], "practice": {"ranks": {"head": 2074}}}, "key": "keeps"},
  {"name": "the multilingual model with adapters of rank 16", "base": "multilingual", "changes": [[["rank"], 16]], "key": null},
  {"name": "the wider model with adapters on the up-projections too", "base": "wider", "changes": [[["targets"], ["q", "v", "up", "down", "head"]]], "key": null},
  {"name": "the wider model with a rank of 3 for the head", "base": "wider", "changes": [[["rank"], 8], [["practice", "ranks", "head"], 3]], "key": null}
]""")


def input_of(case):
    """The input of an edge case: its base with its changes made, or its whole input."""
    if case["base"] is None:
        return copy.deepcopy(case["input"])
    lesson = json.loads((FIXTURES / "layers.json").read_text(encoding="utf-8"))
    multilingual, wider = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
    data = copy.deepcopy({"lesson": lesson, "multilingual": multilingual, "wider": wider}[case["base"]])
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
    def test_layers_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "layers.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"rank": RANK, "hidden": HIDDEN, "targets": TARGETS, "layers": [list(layer) for layer in LAYERS], "practice": {"ranks": practice_answer.RANKS}})

    def test_expected_trace_is_what_the_solution_does(self):
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), derive_trace())


PUBLISHED_CAPTIONS = [
    "10 layers of a small model, each with its shape. An adapter of rank 16 adds 16 times its rows and columns together.",
    "As shipped, the plan took 2 times the rank times the hidden width, 16,384, for each of the 9 layers: 147,456 in all.",
    "For the 4 square layers, 512 by 512, that is exactly right: 16,384 each.",
    "The 4 layers of 2048 by 512, or the other way round, have adapters of 40,960: two and a half times the estimate.",
    "The head is 30,000 by 512. Its adapter has 488,192 parameters, about 30 times the estimate for a layer.",
    "Counted layer by layer: 717,568 parameters to train, 2.00 percent of the model, where the plan said 147,456 and 0.41 percent.",
    "Practice variation: a rank of 4 for the head. Its adapter shrinks to 122,048 parameters, and all adapters together to 351,424.",
]

# The sweep of the count tests, the same in both suites: the lesson's layers with adapters of rank 1 to 48; with a rank
# of 0 to 20 for the head; with a head of 1,000 to 60,000 rows; the lesson's model 32 to 2048 wide; the lesson's layers
# with adapters on each of the 32 choices of its targets; the multilingual model with adapters of rank 1 to 24; and the
# wider model with a vocabulary of 1,000 to 64,000.
SWEEP_KINDS = ("rank", "head rank", "head rows", "width", "targets", "multilingual rank", "wider vocabulary")
EVERY = ["q", "v", "up", "down", "head"]


def model_of(hidden, vocabulary):
    """Ten layers in the lesson's shape and names: an embedding, two blocks, and the head."""
    layers = [["embedding", vocabulary, hidden]]
    for number in range(2):
        layers += [[f"block{number}.q", hidden, hidden], [f"block{number}.v", hidden, hidden], [f"block{number}.up", 4 * hidden, hidden], [f"block{number}.down", hidden, 4 * hidden]]
    return layers + [["head", vocabulary, hidden]]


def sweep_inputs():
    """Every input of the sweep, with its kind and what it is."""
    lesson = own_layers()
    multilingual, wider = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))

    def changed(base, change):
        data = copy.deepcopy(base)
        change(data)
        return data

    for rank in range(1, 49):
        yield "rank", f"the lesson's layers with adapters of rank {rank}", changed(lesson, lambda data: data.update(rank=rank))
    for smaller in range(0, 21):
        yield "head rank", f"the lesson's layers with a rank of {smaller} for the head", changed(lesson, lambda data: data["practice"]["ranks"].update(head=smaller))
    for rows in range(1000, 60001, 1000):
        yield "head rows", f"the lesson's head of {rows} rows", changed(lesson, lambda data: data["layers"][9].__setitem__(1, rows))
    for hidden in range(32, 2049, 32):
        yield "width", f"the lesson's model {hidden} wide", changed(lesson, lambda data: data.update(hidden=hidden, layers=model_of(hidden, 30000)))
    for mask in range(32):
        targets = [kind for place, kind in enumerate(EVERY) if mask >> place & 1]
        yield "targets", f"the lesson's layers with adapters on {', '.join(targets) if targets else 'no kind'}", changed(lesson, lambda data: data.update(targets=targets))
    for rank in range(1, 25):
        yield "multilingual rank", f"the multilingual model with adapters of rank {rank}", changed(multilingual, lambda data: data.update(rank=rank))
    for vocabulary in range(1000, 64001, 1000):
        yield "wider vocabulary", f"the wider model with a vocabulary of {vocabulary}", changed(wider, lambda data: (data["layers"][0].__setitem__(1, vocabulary), data["layers"][9].__setitem__(1, vocabulary)))


# The picture that sets the limits, written here again: a name from 28 px and a shape from 150 px, in characters of 6.3
# px, 0.6 em of the 10.5 px text; the ring on the column of shapes from 6 px before the shapes to 6 px after the widest;
# the bars from 270 px, the head's 520 px long, and a value 8 px after its bar; a ring from 4 px around a text, or 3 px
# around the part of the head's bar that the practice keeps, starting 6 px further out and drawn 1.5 px wide; the rows'
# rings a quarter of a second apart, each closing in 0.3 seconds, after the bars have grown, and fading 0.6 seconds
# before their step ends.
CANVAS = 900
CHARACTER = 6.3
MONOSPACE = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789._-"
# The names of Object.prototype in Node, which every JavaScript object answers to: the node suite reads them from
# Object.prototype itself.
JS_OBJECT_NAMES = {"constructor", "__defineGetter__", "__defineSetter__", "hasOwnProperty", "__lookupGetter__", "__lookupSetter__", "isPrototypeOf",
                   "propertyIsEnumerable", "toString", "valueOf", "__proto__", "toLocaleString"}


def whole_number(value):
    """A whole number that a double holds exactly, as JSON gives it: not a bool, and below 2 to the 53 either side."""
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return False
    if isinstance(value, float) and not math.isfinite(value):
        return False
    return Fraction(value).denominator == 1 and abs(value) < 2 ** 53


def kind_after_point(name):
    """The kind of a layer, read another way than split: the text after its last point."""
    return name[name.rfind(".") + 1:]


def cells(rows, columns, rank):
    """The size of an adapter, worked out from its two matrices: one of rank rows by `columns`, and one of `rows` rows by
    rank, each as many cells as its rows times its columns."""
    return rank * columns + rows * rank


def rounded(numerator, denominator):
    """A fraction rounded to a whole number, exactly, a half up: the limits keep every value the figure rounds away from a
    half, where JavaScript and Python part."""
    return math.floor(Fraction(numerator, denominator) + Fraction(1, 2))


def trace_worked_out(data):
    """The trace, worked out another way than the lesson's loops: each adapter from its two matrices, the kind of a layer
    from the text after its last point, the largest adapter found by sorting, and each share rounded exactly."""
    data = as_read(data)
    rank, hidden, targets, layers = data["rank"], data["hidden"], data["targets"], data["layers"]
    smaller = data["practice"]["ranks"]["head"]
    gets = [(name, rows, columns) for name, rows, columns in layers if kind_after_point(name) in targets]
    sizes = {name: cells(rows, columns, rank) for name, rows, columns in gets}
    practice = {name: cells(rows, columns, smaller if kind_after_point(name) == "head" else rank) for name, rows, columns in gets}
    base = sum(rows * columns for _, rows, columns in layers)
    adapters = sum(sizes.values())
    assumed = 2 * rank * hidden
    largest = sorted(gets, key=lambda layer: -sizes[layer[0]])[0][0]
    return {
        "rank": rank,
        "hidden": hidden,
        "layers": [{"name": name, "rows": rows, "columns": columns, "adapter": sizes.get(name)} for name, rows, columns in layers],
        "base": base,
        "assumed": assumed,
        "shipped": {"parameters": assumed * len(gets), "percent": rounded(10_000 * assumed * len(gets), base) / 100},
        "rule": {"parameters": adapters, "percent": rounded(10_000 * adapters, base) / 100},
        "largest": {"name": largest, "parameters": sizes[largest], "percent": rounded(100 * sizes[largest], adapters)},
        "practice": {"rank": smaller, "head": practice["head"], "parameters": sum(practice.values()), "percent": rounded(10_000 * sum(practice.values()), base) / 100},
    }


def conditions(data):
    """What must hold for the figure to draw an input, worked out another way. Each is asked only once those before it
    hold."""
    def read():
        return as_read(data)

    def names():
        return [name for name, _, _ in data["layers"]]

    def others():
        got = read()
        return [(rows, columns) for name, rows, columns in got["layers"] if name != "head" and kind_after_point(name) in got["targets"]]

    def square():
        hidden = read()["hidden"]
        return [shape for shape in others() if shape == (hidden, hidden)]

    def wide():
        hidden = read()["hidden"]
        return [shape for shape in others() if shape in ((4 * hidden, hidden), (hidden, 4 * hidden))]

    def head():
        got = read()
        _, rows, columns = next(layer for layer in got["layers"] if layer[0] == "head")
        return cells(rows, columns, got["rank"])

    def worked():
        return trace_worked_out(data)

    def halves():
        trace = worked()
        base, adapters, assumed = trace["base"], trace["rule"]["parameters"], trace["assumed"]
        return [Fraction(10_000 * trace["shipped"]["parameters"], base), Fraction(10_000 * adapters, base), Fraction(10_000 * trace["practice"]["parameters"], base),
                Fraction(100 * trace["largest"]["parameters"], adapters), Fraction(trace["largest"]["parameters"], assumed)]

    return [
        ("the input is rank, hidden, targets, layers and practice", lambda: isinstance(data, dict) and sorted(data) == sorted(INPUT)),
        ("the practice gives the head a rank, and nothing else", lambda: isinstance(data["practice"], dict) and list(data["practice"]) == ["ranks"]
         and isinstance(data["practice"]["ranks"], dict) and list(data["practice"]["ranks"]) == ["head"]),
        ("ten layers, as the title counts ten", lambda: isinstance(data["layers"], list) and len(data["layers"]) == 10),
        ("each layer a name and two whole numbers from 1 that a double holds", lambda: all(isinstance(layer, list) and len(layer) == 3 and isinstance(layer[0], str)
                                                                                         and all(whole_number(value) and value >= 1 for value in layer[1:]) for layer in data["layers"])),
        ("each name of the monospace letters, digits, points, underscores and hyphens, ending before the ring on the column of shapes",
         lambda: all(name and all(char in MONOSPACE for char in name) and 28 + CHARACTER * len(name) < 150 - 6 - 6 - 0.75 for name in names())),
        ("no kind that every JavaScript object answers to", lambda: all(kind_after_point(name) not in JS_OBJECT_NAMES for name in names())),
        ("a name for each layer", lambda: len(set(names())) == 10),
        ("the ring on the column of shapes ends before the bars", lambda: 150 - 6 + max(CHARACTER * len(f"{int(rows)} x {int(columns)}") for _, rows, columns in data["layers"]) + 12 + 6 + 0.75 <= 270),
        ("a whole rank from 1, less than the hidden width", lambda: whole_number(data["rank"]) and whole_number(data["hidden"]) and 1 <= data["rank"] < data["hidden"]),
        ("a whole rank for the head from 1, less than the rank", lambda: whole_number(data["practice"]["ranks"]["head"]) and 1 <= data["practice"]["ranks"]["head"] < data["rank"]),
        ("the targets a list of kinds", lambda: isinstance(data["targets"], list) and all(isinstance(kind, str) for kind in data["targets"])),
        ("one layer of the kind head, named head, with an adapter", lambda: [name for name in names() if kind_after_point(name) == "head"] == ["head"] and "head" in data["targets"]),
        ("every other layer with an adapter square or four times as wide", lambda: len(square()) + len(wide()) == len(others())),
        ("two to six square layers, whose rings close before they fade", lambda: len(square()) >= 2 and 0.5 + 1.2 + 0.2 + 0.25 * (len(square()) - 1) + 0.3 <= 4.2 - 0.6),
        ("two to six layers four times as wide, whose rings close before they fade", lambda: len(wide()) >= 2 and 0.5 + 1.4 + 0.2 + 0.25 * (len(wide()) - 1) + 0.3 <= 4.4 - 0.6),
        ("the head's value, with its ring, ends inside the canvas", lambda: 270 + 520 + 8 + CHARACTER * len(f"{head():,}") + 4 + 6 + 0.75 <= CANVAS),
        ("the head's adapter larger than any other", lambda: head() > max(cells(rows, columns, read()["rank"]) for rows, columns in others())),
        ("no value the figure rounds within a millionth of a half", lambda: all(abs(value - math.floor(value) - Fraction(1, 2)) >= Fraction(1, 10 ** 6) for value in halves())),
        ("the plan at 0.01 percent of the model once rounded", lambda: 20_000 * worked()["shipped"]["parameters"] >= worked()["base"]),
        ("the ring on what the practice keeps of the head's bar ends at its value at most",
         lambda: 270 - 3 + Fraction(520 * worked()["practice"]["head"], worked()["largest"]["parameters"]) + 6 + 6 + Fraction(3, 4) <= 798),
    ]


def drawable(data):
    """Whether every condition holds of an input, asked in their order."""
    return all(holds() for _, holds in conditions(data))


def captions_worked_out(data):
    """The seven captions, written from the trace worked out another way: the square layers and those four times as wide
    told apart by their shapes."""
    trace = trace_worked_out(data)
    hidden, assumed = trace["hidden"], trace["assumed"]
    gets = [layer for layer in trace["layers"] if layer["adapter"] is not None]
    square = [layer for layer in gets if layer["rows"] == layer["columns"] == hidden]
    wide = [layer for layer in gets if layer not in square and layer["name"] != "head"]
    head = next(layer for layer in gets if layer["name"] == "head")
    turned = len({layer["rows"] for layer in wide}) == 2
    return [
        f"10 layers of a small model, each with its shape. An adapter of rank {trace['rank']} adds {trace['rank']} times its rows and columns together.",
        f"As shipped, the plan took 2 times the rank times the hidden width, {assumed:,}, for each of the {len(gets)} layers: {trace['shipped']['parameters']:,} in all.",
        f"For the {len(square)} square layers, {hidden} by {hidden}, that is exactly right: {assumed:,} each.",
        f"The {len(wide)} layers of {wide[0]['rows']} by {wide[0]['columns']}{', or the other way round,' if turned else ''} have adapters of {5 * assumed // 2:,}: two and a half times the estimate.",
        f"The head is {head['rows']:,} by {head['columns']}. Its adapter has {head['adapter']:,} parameters, about {rounded(head['adapter'], assumed)} times the estimate for a layer.",
        f"Counted layer by layer: {trace['rule']['parameters']:,} parameters to train, {trace['rule']['percent']:.2f} percent of the model, where the plan said {trace['shipped']['parameters']:,} and {trace['shipped']['percent']:.2f} percent.",
        f"Practice variation: a rank of {trace['practice']['rank']} for the head. Its adapter shrinks to {trace['practice']['head']:,} parameters, and all adapters together to {trace['practice']['parameters']:,}.",
    ]


def lines_worked_out(data):
    """The four lines at the bottom of the finished picture, written from the trace worked out another way."""
    trace = trace_worked_out(data)
    gets = sum(1 for layer in trace["layers"] if layer["adapter"] is not None)
    return [
        f"as shipped, the same {trace['assumed']:,} for each of {gets} layers: {trace['shipped']['parameters']:,} parameters, {trace['shipped']['percent']:.2f} percent of the model",
        f"counted layer by layer: {trace['rule']['parameters']:,} parameters, {trace['rule']['percent']:.2f} percent of the model",
        f"the adapter of the head alone is {trace['largest']['parameters']:,}: {trace['largest']['percent']} percent of them",
        f"practice: with a rank of {trace['practice']['rank']} for the head, {trace['practice']['parameters']:,} parameters, {trace['practice']['percent']:.2f} percent of the model",
    ]


class FurtherInputs(unittest.TestCase):
    """After each rest the figure replays two further models of ten layers, and turns away any input it could not draw
    truthfully. These pin both further models to the lesson's functions, and the limits to their edges."""

    def claims_hold(self, data, trace, what):
        """What the captions say of an input, checked another way: the trace is what the two matrices of each adapter
        give, every condition holds of it, and the real functions, called as the lesson calls them, do what the captions
        say: the plan takes the same estimate for every layer with an adapter; for a square layer the adapter is exactly
        that, and for a layer four times as wide two and a half times it; the head's adapter is the largest; and a smaller
        rank for the head shrinks its adapter and leaves every other as it was."""
        self.assertEqual(trace, trace_worked_out(data), what)
        for claim, holds in conditions(data):
            self.assertTrue(holds(), f"{what}: {claim}")
        data = as_read(data)
        rank, hidden, targets, layers = data["rank"], data["hidden"], data["targets"], data["layers"]
        smaller = data["practice"]["ranks"]["head"]
        base, adapters, sizes = count(layers, targets, rank)
        guess = estimate_shipped(layers, targets, rank, hidden)
        self.assertEqual((base, adapters, guess), (trace["base"], trace["rule"]["parameters"], trace["shipped"]["parameters"]), what)
        self.assertEqual(guess, 2 * rank * hidden * len(sizes), f"{what}: the plan takes the same estimate for every layer with an adapter")
        for name, rows, columns in layers:
            if name not in sizes:
                self.assertFalse(targeted(name, targets), f"{what}: {name} gets no adapter")
            elif name == "head":
                self.assertTrue(all(sizes["head"] > size for other, size in sizes.items() if other != "head"), f"{what}: the head's adapter is the largest")
                self.assertGreater(2 * sizes["head"], 5 * 2 * rank * hidden, f"{what}: and more than two and a half times the estimate")
            elif rows == columns:
                self.assertEqual(sizes[name], 2 * rank * hidden, f"{what}: for the square {name} the estimate is exactly right")
            else:
                self.assertEqual(2 * sizes[name], 5 * 2 * rank * hidden, f"{what}: for {name}, four times as wide, the adapter is two and a half times the estimate")
        self.assertLess(guess, adapters, f"{what}: the plan said less than the count")
        self.assertEqual(max(sizes, key=sizes.get), "head", what)
        _, smaller_total, smaller_sizes = practice_answer.count(layers, targets, {"head": smaller}, rank)
        self.assertEqual({name: size for name, size in smaller_sizes.items() if name != "head"}, {name: size for name, size in sizes.items() if name != "head"},
                         f"{what}: a rank for the head leaves every other adapter as it was")
        self.assertLess(smaller_sizes["head"], sizes["head"], f"{what}: and the head's adapter shrinks")
        self.assertEqual((smaller_total, smaller_sizes["head"]), (trace["practice"]["parameters"], trace["practice"]["head"]), what)
        self.assertEqual([caption for _, _, caption in captions_of(trace)], captions_worked_out(data), what)
        self.assertEqual(lines_of(trace), lines_worked_out(data), what)

    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        """After each rest the figure replays two further models (alternate-inputs.json): a multilingual model, the
        lesson's width with a vocabulary of 100,000 and adapters of rank 8, whose head takes 88 percent of all the
        adapters; then a wider model, 1024 wide with a vocabulary of 16,000 and adapters of rank 4 on q, v, the down
        projections and the head, whose head takes 48 percent. Each trace (alternate-traces.json) is what the real
        functions give, and the captions say what was found."""
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        traces = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))
        self.assertEqual(len(inputs), 2)
        self.assertEqual([derive_trace(data) for data in inputs], traces)
        own = own_layers()
        self.assertEqual(derive_trace(own), derive_trace(), "the lesson's own layers are traced as before")
        every = [derive_trace(), *traces]
        for data, trace, what in zip([own, *inputs], every, ["the lesson", "the multilingual model", "the wider model"]):
            self.assertEqual(list(data), INPUT, what)
            self.assertEqual(limits_broken(data), [], what)
            self.claims_hold(data, trace, what)
            # Each adapter found a third way, as lesson_support finds it: its two matrices built and their cells counted.
            for layer in trace["layers"]:
                if layer["adapter"] is not None:
                    self.assertEqual(layer["adapter"], cells_of_adapter(layer["rows"], layer["columns"], data["rank"]), f"{what}: {layer['name']}")
            self.assertEqual(trace["practice"]["head"], cells_of_adapter(data["layers"][9][1], data["layers"][9][2], data["practice"]["ranks"]["head"]), what)
        self.assertEqual(inputs, [
            {"rank": 8, "hidden": 512, "targets": EVERY, "layers": model_of(512, 100_000), "practice": {"ranks": {"head": 2}}},
            {"rank": 4, "hidden": 1024, "targets": ["q", "v", "down", "head"], "layers": model_of(1024, 16_000), "practice": {"ranks": {"head": 2}}}])
        # For each, the adapter of every layer, the plan and the count with their shares of the model, the head's share
        # of the adapters, and the practice: the lesson's, the multilingual model's and the wider model's.

        def facts(trace):
            return ([layer["adapter"] for layer in trace["layers"]], trace["base"], trace["shipped"], trace["rule"], trace["largest"], trace["practice"])

        self.assertEqual([facts(trace) for trace in every], [
            ([None, 16_384, 16_384, 40_960, 40_960, 16_384, 16_384, 40_960, 40_960, 488_192], 35_962_880, {"parameters": 147_456, "percent": 0.41},
             {"parameters": 717_568, "percent": 2.0}, {"name": "head", "parameters": 488_192, "percent": 68}, {"rank": 4, "head": 122_048, "parameters": 351_424, "percent": 0.98}),
            ([None, 8_192, 8_192, 20_480, 20_480, 8_192, 8_192, 20_480, 20_480, 804_096], 107_642_880, {"parameters": 73_728, "percent": 0.07},
             {"parameters": 918_784, "percent": 0.85}, {"name": "head", "parameters": 804_096, "percent": 88}, {"rank": 2, "head": 201_024, "parameters": 315_712, "percent": 0.29}),
            ([None, 8_192, 8_192, None, 20_480, 8_192, 8_192, None, 20_480, 68_096], 53_739_520, {"parameters": 57_344, "percent": 0.11},
             {"parameters": 141_824, "percent": 0.26}, {"name": "head", "parameters": 68_096, "percent": 48}, {"rank": 2, "head": 34_048, "parameters": 107_776, "percent": 0.2})])
        # The count against the plan: nearly five times it for the lesson, more than twelve times for the multilingual
        # model, and about two and a half times for the wider one, whose two largest layers get no adapter.
        self.assertEqual([round(trace["rule"]["parameters"] / trace["shipped"]["parameters"], 2) for trace in every], [4.87, 12.46, 2.47])
        # The rank, the width, the vocabulary, how many layers get an adapter, and the head's share of them: no two inputs
        # share one.
        features = [(trace["rank"], trace["hidden"], trace["layers"][9]["rows"], sum(1 for layer in trace["layers"] if layer["adapter"] is not None), trace["largest"]["percent"])
                    for trace in every]
        self.assertEqual(features, [(16, 512, 30_000, 9, 68), (8, 512, 100_000, 9, 88), (4, 1024, 16_000, 7, 48)])
        for one in range(3):
            for other in range(one + 1, 3):
                for which in (0, 2, 4):
                    self.assertNotEqual(features[one][which], features[other][which], f"each further input is another model than the lesson's: {one}, {other}, {which}")
        self.assertEqual([lines_of(trace) for trace in traces], [lines_worked_out(data) for data in inputs])
        self.assertEqual([caption for _, _, caption in captions_of(derive_trace())], PUBLISHED_CAPTIONS, "the lesson's own captions are as before")
        self.assertEqual([[caption for _, _, caption in captions_of(trace)] for trace in traces], FURTHER_CAPTIONS)
        for trace in every:
            for _, seconds, caption in captions_of(trace):
                self.assertLessEqual(len(caption) / seconds, 60)
                self.assertNotRegex(caption, "[\u2014\u2013]")

    def test_the_limits_of_the_figure_turn_away_what_it_cannot_draw_each_at_its_edge(self):
        """Each input at an edge is drawn, or refused at the limit it breaks: the same inputs as the node suite, whose
        model refuses each at the first of these keys, with its reason. Every limit refuses an input first, and a
        condition worked out here fails exactly where a limit does."""
        cases = limit_cases()
        self.assertEqual((len(cases), len({name for name, _, _ in cases})), (103, 103))
        for name, data, keys in cases:
            with self.subTest(name):
                self.assertEqual(limits_broken(data), keys)
                self.assertEqual(drawable(data), not keys)
        drawn = {name: data for name, data, keys in cases if not keys}
        self.assertEqual(len(drawn), 23)
        self.assertEqual({keys[0] for _, _, keys in cases if keys}, set(LIMITS), "every limit refuses an input first")
        # Where the two languages part, the limits read the input as the model does: JSON's true is a bool, which Python
        # counts as the number 1 and the model as no number; a whole number written with a point is a whole number to the
        # model, as a double holds no difference; 2 to the 53 is past the whole numbers a double holds; a name that every
        # JavaScript object already answers to would find what the object holds, and one no object answers to is a name
        # like any other; and JavaScript rounds a half up where Python rounds it to the even side.
        by_name = {name: data for name, data, _ in cases}
        self.assertEqual((isinstance(True, int), round(3.5), round(2.5), float(2 ** 53) == float(2 ** 53 + 1)), (True, 4, 2, True))
        for name, key in (("rows that are true", "layer"), ("whole numbers written with a point", None), ("an embedding of 2 to the 53 rows, past the whole numbers a double holds", "layer"),
                          ("an embedding of 2 to the 53 less 1 rows, the largest a double holds", "shape"), ("a layer named __proto__", "taken"),
                          ("a layer named prototype, which no object answers to", None), ("a head of 3072 rows, whose adapter is 3.5 estimates", "half"),
                          ("a head of 3073 rows, 3.5 estimates and a sixty-fourth", None)):
            self.assertEqual(limits_broken(by_name[name]), [key] if key else [], name)
        # A name of 17 characters of 6.3 px from 28 px ends at 135.1, before the ring on the column of shapes at 137.25,
        # and one of 18 at 141.4. A shape of 17 characters puts the ring's end at 269.85, before the bars at 270, and one
        # of 18 at 276.15. The sixth ring on a square row has closed at 3.45 seconds into its step, before the rings fade
        # at 3.6, and a seventh would close at 3.7; on a row four times as wide at 3.65, before 3.8, and 3.9. The head's
        # value of 14 characters ends with its ring at 896.95, inside the canvas, and one of 15 at 903.25. A rank of 2073
        # for the head of 2080 keeps a part of its bar whose ring ends at 798, where the head's value is written, and one
        # of 2074 at 798.25.
        self.assertEqual((COUNT, NAME, SHAPE, RINGS, VALUE, HALF, VALUE_AT), (10, 17, 17, 6, 14, 1e-6, 798))
        self.assertEqual([round(28 + CHARACTER * length, 6) for length in (17, 18)] + [150 - 6 - 6 - 0.75], [135.1, 141.4, 137.25])
        self.assertEqual([round(150 - 6 + CHARACTER * length + 12 + 6 + 0.75, 6) for length in (17, 18)], [269.85, 276.15])
        self.assertEqual([round(0.5 + grow + 0.2 + 0.25 * (rings - 1) + 0.3, 6) for grow in (1.2, 1.4) for rings in (6, 7)], [3.45, 3.7, 3.65, 3.9])
        self.assertEqual([round(270 + 520 + 8 + CHARACTER * length + 4 + 6 + 0.75, 6) for length in (14, 15)], [896.95, 903.25])
        self.assertEqual([270 - 3 + Fraction(520 * smaller, 2080) + 6 + 6 + Fraction(3, 4) for smaller in (2073, 2074)], [798, Fraction(3193, 4)])
        # The plan of a head of 782,617 rows is 3.50000061 hundredths of a percent of the model, 0.61 millionths from a
        # half, and is refused; the practice of a head of 80,749 rows is 89.50000103, 1.03 millionths from a half, and is
        # drawn.
        self.assertEqual([round(abs(Fraction(top, bottom) - math.floor(Fraction(top, bottom)) - Fraction(1, 2)) * 10 ** 9)
                          for top, bottom in ((1_474_560_000, 421_302_784), (5_544_200_000, 61_946_368))], [608, 1033])
        for name, data in drawn.items():
            with self.subTest(name):
                trace = derive_trace(as_read(data))
                self.claims_hold(data, trace, name)
                self.assertTrue(all(len(caption) / seconds <= 60 for _, seconds, caption in captions_of(trace)), name)

    def test_every_input_the_limits_allow_is_drawn_and_every_other_is_refused(self):
        """The lesson's layers with adapters of rank 1 to 48; with a rank of 0 to 20 for the head; with a head of 1,000
        to 60,000 rows; the lesson's model 32 to 2048 wide; the lesson's layers with adapters on each of the 32 choices
        of its targets; the multilingual model with adapters of rank 1 to 24; and the wider model with a vocabulary of
        1,000 to 64,000: the limits draw exactly those every condition holds of, worked out here, 44, 15, 58, 64, 9, 22 and 60 of each,
        and refuse every other. The captions of each are read at 60 characters a second at most. The node suite holds the
        model to the same counts."""
        allowed = dict.fromkeys(SWEEP_KINDS, 0)
        swept = dict.fromkeys(SWEEP_KINDS, 0)
        fastest = 0
        longest = 0
        for kind, what, data in sweep_inputs():
            swept[kind] += 1
            allow = drawable(data)
            self.assertEqual(limits_broken(data) == [], allow, what)
            if allow:
                allowed[kind] += 1
                trace = derive_trace(data)
                self.claims_hold(data, trace, what)
                fastest = max([fastest] + [len(caption) / seconds for _, seconds, caption in captions_of(trace)])
                longest = max([longest] + [len(line) for line in lines_worked_out(data)])
        self.assertEqual(swept, {"rank": 48, "head rank": 21, "head rows": 60, "width": 64, "targets": 32, "multilingual rank": 24, "wider vocabulary": 64})
        self.assertEqual((allowed, longest), ({"rank": 44, "head rank": 15, "head rows": 58, "width": 64, "targets": 9, "multilingual rank": 22, "wider vocabulary": 60}, 95), "the counts allowed, and the longest line at the bottom in the sweep")
        self.assertLessEqual(fastest, 60)


def own_layers():
    """The lesson's own input, as the fixture holds it."""
    return json.loads((FIXTURES / "layers.json").read_text(encoding="utf-8"))


if __name__ == "__main__":
    unittest.main()
