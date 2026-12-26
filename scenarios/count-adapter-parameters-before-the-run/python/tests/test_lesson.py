"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: the size of every adapter is
compared with one found another way, by building its two matrices and counting
their cells (lesson_support.py). The seeded property checks and the measurement
of what shipped live beside this file in test_measurements.py."""
import copy
import json
import unittest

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


def derive_trace():
    """Everything the animation shows, from the real functions: every layer
    with its shape and the size of its adapter, the estimate that shipped
    with what it assumes for a layer, the count, and the practice
    variation."""
    base, adapters, sizes = count(LAYERS, TARGETS, RANK)
    guess = estimate_shipped(LAYERS, TARGETS, RANK, HIDDEN)
    practice_base, practice_adapters, practice_sizes = practice_answer.count(LAYERS, TARGETS, practice_answer.RANKS, RANK)
    return {
        "rank": RANK,
        "hidden": HIDDEN,
        "layers": [{"name": name, "rows": rows, "columns": columns, "adapter": sizes.get(name)} for name, rows, columns in LAYERS],
        "base": base,
        "assumed": 2 * RANK * HIDDEN,
        "shipped": {"parameters": guess, "percent": round(100 * guess / base, 2)},
        "rule": {"parameters": adapters, "percent": round(100 * adapters / base, 2)},
        "largest": {"name": max(sizes, key=sizes.get), "parameters": max(sizes.values()), "percent": round(100 * max(sizes.values()) / adapters)},
        "practice": {"rank": practice_answer.RANKS["head"], "head": practice_sizes["head"], "parameters": practice_adapters, "percent": round(100 * practice_adapters / practice_base, 2)},
    }


class AnimationFixtures(unittest.TestCase):
    def test_layers_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "layers.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"rank": RANK, "hidden": HIDDEN, "targets": TARGETS, "layers": [list(layer) for layer in LAYERS], "practice": {"ranks": practice_answer.RANKS}})

    def test_expected_trace_is_what_the_solution_does(self):
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), derive_trace())


if __name__ == "__main__":
    unittest.main()
