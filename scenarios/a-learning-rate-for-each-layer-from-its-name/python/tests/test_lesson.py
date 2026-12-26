"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every depth is compared with
one found by a regular expression, and every rate with a product made in a
loop (lesson_support.py). Models of other sizes and the measurement of what
shipped live beside this file in test_measurements.py."""
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, depth_another_way, expected, layer_another_way, rate_another_way, run_alone, run_source_alone, shipped_another_way
from layer_rates import practice_answer, starter
from layer_rates.solution import BASE, DECAY, LAYERS, NAMES, depth_by_character, depth_of, rate

LAYER_10, LAYER_11 = NAMES[11], NAMES[12]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_fourteen_names_from_the_input_to_the_output(self):
        self.assertEqual([len(NAMES), NAMES[0], NAMES[1], LAYER_10, LAYER_11, NAMES[13], LAYERS, BASE, DECAY, len(set(NAMES)), max(len(name) for name in NAMES)],
                         [14, "embeddings.word.weight", "encoder.layer.0.output.weight", "encoder.layer.10.output.weight", "encoder.layer.11.output.weight", "classifier.weight", 12, 100.0, 0.8, 14, 30])
        self.assertEqual([name.split(".")[2] for name in NAMES[1:13]], [str(number) for number in range(12)], "the twelve layers are numbered from 0 to 11")

    def test_a_part_of_a_name_is_a_whole_number_and_a_character_is_one_digit(self):
        name = "encoder.layer.10.output.weight"
        self.assertEqual([name.split("."), name[14], name.split(".")[2], int(name[14]), int(name.split(".")[2]), "encoder.layer.7.x"[14], int("007"), name.startswith("encoder.layer."), "x".split(".")],
                         [["encoder", "layer", "10", "output", "weight"], "1", "10", 1, 10, "7", 7, True, ["x"]], "the character at place 14 is the first digit of the number, and the third part is the whole number")
        with self.assertRaises(ValueError):
            int("x")
        with self.assertRaises(ValueError):
            raise ValueError("no rate is known")
        self.assertEqual(["10".isdigit(), "fc1".isdigit(), "".isdigit(), "-3".isdigit(), "\u00b2".isdigit(), "\u00b2".isdecimal(), "10".isdecimal()], [True, False, False, False, True, False, True],
                         "isdigit is true for a superscript two, which int cannot read; isdecimal is the strict test")
        with self.assertRaises(ValueError):
            int("\u00b2")
        built = []
        for number in range(3):
            built.append(f"layer.{number}")
        self.assertEqual([built, 0.8 ** 2, 2 ** 10, 100.0 * 0.8 ** 0, list(reversed([1, 2, 3])), " and ".join(["10", "11"]), list(zip([1, 2, 3], [1, 2, 3][1:])), f"{8.589934592:<12.2f}|", f"{80.0:.2f}"],
                         [["layer.0", "layer.1", "layer.2"], 0.6400000000000001, 1024, 100.0, [3, 2, 1], "10 and 11", [(1, 2), (2, 3)], "8.59        |", "80.00"])

    def test_what_shipped_reads_layers_10_and_11_as_layer_1(self):
        self.assertEqual([depth_by_character(name) for name in NAMES], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 2, 2, 13])
        self.assertEqual([depth_by_character("encoder.layer.9.output.weight"), depth_by_character(LAYER_10), depth_by_character("encoder.layer.23.x"), depth_by_character("encoder.layer.100.x"), depth_by_character("embeddings.position.weight"), depth_by_character("classifier.bias"), depth_by_character("pooler.dense.weight")],
                         [10, 2, 3, 2, 0, 13, 13], "layer 23 is read as layer 2, and a name that is not known is given the rate of the classifier without a word")
        for name in NAMES:
            self.assertEqual(depth_by_character(name), shipped_another_way(name, LAYERS))

    def test_depth_of_reads_the_third_part_of_the_name_as_a_whole_number(self):
        self.assertEqual([depth_of(name) for name in NAMES], list(range(14)))
        self.assertEqual([depth_of("encoder.layer.7.attention.query.bias"), depth_of("encoder.layer.23.x"), depth_of("encoder.layer.100.x"), depth_of("encoder.layer.007.x"), depth_of("embeddings.position.weight"), depth_of("classifier.bias"), depth_of("embeddings"), depth_of("classifier")],
                         [8, 24, 101, 8, 0, 13, 0, 13])
        for name in NAMES + ["encoder.layer.31.a.b", "embeddings.x", "classifier.x"]:
            self.assertEqual(depth_of(name), depth_another_way(name, LAYERS), name)

    def test_depth_of_refuses_a_name_that_it_does_not_know(self):
        for name in ("pooler.dense.weight", "model.encoder.layer.2.output.weight", "encoder.block.3.x", "", "encoder", "encoder.layer", "Encoder.layer.3.x", "layer.3.x"):
            with self.assertRaises(ValueError) as caught:
                depth_of(name)
            self.assertEqual(str(caught.exception), f"no rate is known for a parameter named {name}")
        for name in ("encoder.layer.x.weight", "encoder.layer..weight", "encoder.layer.3a.weight"):
            with self.assertRaises(ValueError):
                depth_of(name)

    def test_rate_is_the_base_rate_at_the_top_and_decay_times_less_for_every_step_down(self):
        self.assertEqual([rate(13), rate(12), round(rate(11), 6), round(rate(2), 6), round(rate(1), 6), round(rate(0), 6)], [100.0, 80.0, 64.0, 8.589935, 6.871948, 5.497558])
        for depth in range(14):
            self.assertAlmostEqual(rate(depth), rate_another_way(depth, LAYERS, BASE, DECAY), places=9)
            if depth:
                self.assertTrue(rate(depth - 1) < rate(depth), "a parameter nearer the input has a lower rate")

    def test_as_shipped_two_layers_train_at_about_a_tenth_of_their_rate(self):
        rows = [[name, round(rate(depth_by_character(name)), 2), round(rate(depth_of(name)), 2)] for name in NAMES if depth_by_character(name) != depth_of(name)]
        self.assertEqual(rows, [[LAYER_10, 8.59, 64.0], [LAYER_11, 8.59, 80.0]])
        self.assertEqual([round(rate(depth_by_character(name)) / rate(depth_of(name)), 4) for name in (LAYER_10, LAYER_11)], [0.1342, 0.1074], "layer 10 at 13 in 100 of its rate, and layer 11 at 11 in 100")

    def test_by_the_rule_every_rate_is_decay_times_the_rate_above_and_as_shipped_it_is_not(self):
        ruled = [rate(depth_of(name)) for name in NAMES]
        shipped = [rate(depth_by_character(name)) for name in NAMES]
        self.assertTrue(all(abs(lower - higher * DECAY) < 1e-9 for lower, higher in zip(ruled, ruled[1:])))
        self.assertEqual([ruled == sorted(ruled), shipped == sorted(shipped), [round(value, 2) for value in shipped[10:]], round(sum(ruled), 2), round(sum(shipped), 2)], [True, False, [51.2, 8.59, 8.59, 100.0], 478.01, 351.19],
                         "as shipped the rates fall from 51.20 to 8.59 between layer 9 and layer 10, on the way up")

    def test_the_table_in_the_output_is_the_one_made_another_way(self):
        lines = expected("expected-output.txt").splitlines()
        self.assertEqual([lines[0], lines[2].split(), len(lines), lines[-1]], ["14 parameters, a base rate of 100 millionths, and 0.8 from each layer to the one below", ["name", "as", "shipped", "by", "the", "rule"], 22, "OK"])
        for row, name in zip(lines[3:17], reversed(NAMES)):
            self.assertEqual(row.split(), [name, f"{rate_another_way(shipped_another_way(name, LAYERS), LAYERS, BASE, DECAY):.2f}", f"{rate_another_way(depth_another_way(name, LAYERS), LAYERS, BASE, DECAY):.2f}"])
        self.assertEqual(lines[18:20], ["as shipped: layers 10 and 11 train at the rate of layer 1", "by the rule: every layer has a higher rate than the layer below it"])

    def test_the_rule_has_its_limits(self):
        self.assertEqual([round(rate(depth_of("encoder.layer.23.x")), 2), round(rate(depth_of("encoder.layer.12.x")), 2), depth_of("encoder.layer.23.x")], [1164.15, 100.0, 24],
                         "the file has to be told how many layers there are: for a model of 24 layers with LAYERS at 12, layer 12 gets the base rate and layer 23 more than eleven times the base rate")
        self.assertEqual([depth_of("embeddings.word.weight"), depth_of("embeddings.position.weight")], [0, 0], "all embeddings share one rate, and so do all parameters of one layer")
        with self.assertRaises(ValueError):
            depth_of("h.7.attn.weight")

    def test_inputs_are_not_modified(self):
        before = list(NAMES)
        for name in NAMES:
            depth_of(name)
            depth_by_character(name)
        rate(3)
        self.assertEqual([NAMES, len(before)], [before, 14])


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its layer_of replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def layer_of(name):")
        end = source.index('if __name__ == "__main__":')
        return source[:start] + body + "\n\n\n" + source[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: in h.7.attn.weight the number is the second part: 7; got None\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual([starter.layer_of(name) for name in starter.NAMES], [10, None, None, 3, 12, None], "as shipped the two names that have their number in the second part have no layer")

    def test_starter_check_catches_a_version_that_takes_layer_0_for_no_layer(self):
        body = '''def layer_of(name):
    for part in name.split("."):
        if part.isdigit() and int(part):
            return int(part)
    return None'''
        self.assertEqual(self.first_line_of(body), "NOT OK: layer 0 is a layer like any other: 0; got None")

    def test_starter_check_catches_a_version_that_reads_one_digit(self):
        body = '''def layer_of(name):
    for part in name.split("."):
        if part[:1].isdigit():
            return int(part[0])
    return None'''
        self.assertEqual(self.first_line_of(body), "NOT OK: a number of two digits is read whole: 10; got 1")

    def test_starter_check_catches_a_version_that_takes_every_digit_of_the_name(self):
        body = '''def layer_of(name):
    digits = ""
    for sign in name:
        if sign.isdigit():
            digits += sign
    return int(digits) if digits else None'''
        self.assertEqual(self.first_line_of(body), "NOT OK: the 1 in fc1 is no part of the number of the layer: 3; got 31")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def layer_of(name):
    parts = name.split(".")
    place = 0
    while place < len(parts):
        if parts[place].isdigit():
            return int(parts[place])
        place += 1
    return None'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_gives_the_first_part_of_a_name_that_is_a_whole_number(self):
        find = practice_answer.layer_of
        self.assertEqual([[find(name) for name in practice_answer.NAMES], practice_answer.NAMES == starter.NAMES, len(practice_answer.NAMES)], [[10, 0, 11, 3, 12, None], True, 6], "one of the names is in layer 0, which is a layer like any other")
        self.assertEqual([find("h.7.attn.weight"), find("h.10.attn.weight"), find("decoder.layers.3.fc1.weight"), find("model.blocks.47.norm2.bias"), find("classifier.weight"), find(""), find("fc1.bias"), find("layers.3.4.weight"), find("0.weight"), find("h.007.x"), find("conv2d.weight")],
                         [7, 10, 3, 47, None, None, None, 3, 0, 7, None], "a digit inside a word is no layer, and of two numbers the first one counts")
        for name in practice_answer.NAMES + NAMES + ["a.b.c", "12", "x.12", "h.3a.x"]:
            self.assertEqual(find(name), layer_another_way(name), name)
        for name in NAMES[1:13]:
            self.assertEqual(find(name) + 1, depth_of(name), "for the names of the worked example it is the number that depth_of reads")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        first = "import sys"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(source, first, "def layer_of(name):"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(source, 'if __name__ == "__main__":'))
        self.assertIn("    if len(parts) > 2 and parts[2].isdigit():\n        return int(parts[2])\n    return None\n", source)
        self.assertIn("encoder.layer.10.output.weight", source, "the practice has a name of the worked example among its names")


def derive_trace():
    """Everything the animation shows, from the real functions: each
    parameter from the output down to the input, with the character and
    the part of its name that each way reads, its depth and its rate both
    ways, the layers that shipped wrong, and the practice variation."""
    rows = []
    for name in reversed(NAMES):
        parts = name.split(".")
        is_layer = name.startswith("encoder.layer.")
        rows.append({"name": name, "character": name[14] if is_layer else None, "part": parts[2] if is_layer else None,
                     "depthShipped": depth_by_character(name), "depth": depth_of(name), "rateShipped": round(rate(depth_by_character(name)), 6), "rate": round(rate(depth_of(name)), 6)})
    return {"layers": LAYERS, "base": BASE, "decay": DECAY, "rows": rows, "wrong": [row["part"] for row in rows if row["depthShipped"] != row["depth"]],
            "practice": {"names": practice_answer.NAMES, "layers": [practice_answer.layer_of(name) for name in practice_answer.NAMES], "shipped": [starter.layer_of(name) for name in starter.NAMES]}}


class AnimationFixtures(unittest.TestCase):
    def test_names_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "names.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"names": NAMES, "layers": LAYERS, "base": BASE, "decay": DECAY, "practice": practice_answer.NAMES})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), trace)
        rows = trace["rows"]
        self.assertEqual([rows[0]["name"], rows[13]["name"], [row["character"] for row in rows[:4]], [row["part"] for row in rows[:4]], [row["depthShipped"] for row in rows[:4]], [row["depth"] for row in rows[:4]], [row["rateShipped"] for row in rows[:4]], [row["rate"] for row in rows[:4]], trace["wrong"]],
                         ["classifier.weight", "embeddings.word.weight", [None, "1", "1", "9"], [None, "11", "10", "9"], [13, 2, 2, 10], [13, 12, 11, 10], [100.0, 8.589935, 8.589935, 51.2], [100.0, 80.0, 64.0, 51.2], ["11", "10"]])
        self.assertEqual(trace["practice"], {"names": practice_answer.NAMES, "layers": [10, 0, 11, 3, 12, None], "shipped": [10, None, None, 3, 12, None]})


if __name__ == "__main__":
    unittest.main()
