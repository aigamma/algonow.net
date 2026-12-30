"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: the padding counts are
compared with an independent count on rows that are really padded, and the
sorted batches with every other way to split the twelve examples
(lesson_support.py). The seeded property checks and the measurement of what
shipped live beside this file in test_measurements.py."""
import copy
import json
import random
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, flatten, least_padding, padded_rows, run_alone, run_source_alone
from length_batches import practice_answer
from length_batches.solution import BATCH_SIZE, LENGTHS, batches_by_length, batches_in_file_order, cut, padding_report, width_of

IN_ORDER = [[0, 1, 2, 3], [4, 5, 6, 7], [8, 9, 10, 11]]
BY_LENGTH = [[2, 7, 10, 0], [5, 6, 3, 9], [8, 1, 11, 4]]
IN_BUCKETS = [[7, 10, 0, 5], [6, 3, 8, 11], [2, 9, 1, 4]]
PER_BUCKET, SEED = 2, 1


def shuffled(count, seed):
    order = list(range(count))
    random.Random(seed).shuffle(order)
    return order


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_twelve_lengths_and_a_batch_size_of_four(self):
        self.assertEqual((len(LENGTHS), BATCH_SIZE), (12, 4))
        self.assertEqual((min(LENGTHS), max(LENGTHS), sum(LENGTHS)), (9, 51, 340))
        self.assertEqual(len(set(LENGTHS)), 12, "no two examples have the same length")
        self.assertTrue(all(type(length) is int for length in LENGTHS))

    def test_cut_makes_batches_of_the_size_and_a_shorter_last_one(self):
        self.assertEqual(cut([5, 6, 7, 8, 9], 2), [[5, 6], [7, 8], [9]])
        self.assertEqual(cut([5, 6, 7, 8], 2), [[5, 6], [7, 8]])
        self.assertEqual(cut([5, 6], 4), [[5, 6]], "fewer examples than one batch")
        self.assertEqual(cut([3, 1, 2], 1), [[3], [1], [2]])
        self.assertEqual(cut([], 4), [])

    def test_a_batch_size_under_one_is_refused(self):
        for size in (0, -1, -4):
            with self.assertRaises(ValueError) as caught:
                cut([1, 2, 3], size)
            self.assertEqual(str(caught.exception), f"batch size must be at least 1, got {size}")
        self.assertEqual(list(range(0, 3, -1)), [], "without the check a negative size would return no batches at all")

    def test_what_shipped_takes_the_examples_as_they_come(self):
        self.assertEqual(batches_in_file_order(LENGTHS, BATCH_SIZE), IN_ORDER)
        self.assertEqual(padding_report(IN_ORDER, LENGTHS), (596, 340, 256))
        self.assertEqual([width_of(batch, LENGTHS) for batch in IN_ORDER], [48, 51, 50])
        self.assertEqual([padding_report([batch], LENGTHS)[2] for batch in IN_ORDER], [93, 102, 61])

    def test_sorted_by_length_the_batches_hold_examples_of_similar_length(self):
        self.assertEqual(batches_by_length(LENGTHS, BATCH_SIZE), BY_LENGTH)
        self.assertEqual(padding_report(BY_LENGTH, LENGTHS), (384, 340, 44))
        self.assertEqual([width_of(batch, LENGTHS) for batch in BY_LENGTH], [12, 33, 51])
        self.assertEqual([padding_report([batch], LENGTHS)[2] for batch in BY_LENGTH], [6, 28, 10])
        self.assertEqual([LENGTHS[index] for index in flatten(BY_LENGTH)], sorted(LENGTHS), "the indexes are sorted, and the lengths follow")

    def test_every_example_lands_in_exactly_one_batch(self):
        for size in range(1, 14):
            for batches in (batches_in_file_order(LENGTHS, size), batches_by_length(LENGTHS, size)):
                self.assertEqual(sorted(flatten(batches)), list(range(12)), size)
                self.assertEqual([len(batch) for batch in batches[:-1]], [size] * (len(batches) - 1))
                self.assertTrue(1 <= len(batches[-1]) <= size)
        self.assertEqual(batches_by_length([], 4), [])

    def test_examples_of_equal_length_stay_in_file_order(self):
        self.assertEqual(batches_by_length([5, 3, 5, 3, 5], 2), [[1, 3], [0, 2], [4]])
        self.assertEqual(batches_by_length([7, 7, 7, 7], 2), [[0, 1], [2, 3]])

    def test_the_padding_count_agrees_with_rows_that_are_really_padded(self):
        for batches in (IN_ORDER, BY_LENGTH, IN_BUCKETS, [[0]], [[4, 2]], [[4, 2], [0, 1, 3]]):
            self.assertEqual(padding_report(batches, LENGTHS), padded_rows(batches, LENGTHS))
        self.assertEqual(padding_report([[0]], LENGTHS), (12, 12, 0), "an example alone is never padded")
        self.assertEqual(padding_report([[4, 2]], LENGTHS), (102, 60, 42))
        self.assertEqual(padding_report([], LENGTHS), (0, 0, 0))
        self.assertEqual(width_of([2, 4, 7], LENGTHS), 51)

    def test_no_other_split_of_the_twelve_examples_pads_less(self):
        self.assertEqual(least_padding(LENGTHS, BATCH_SIZE), (44, 5775), "of all 5,775 ways to make three batches of four")

    def test_with_a_leftover_batch_sorting_can_pad_more_than_file_order(self):
        lengths = [10, 10, 1]
        self.assertEqual(padding_report(batches_in_file_order(lengths, 2), lengths), (21, 21, 0))
        self.assertEqual(batches_by_length(lengths, 2), [[2, 0], [1]])
        self.assertEqual(padding_report(batches_by_length(lengths, 2), lengths), (30, 21, 9))

    def test_inputs_are_not_modified(self):
        lengths = list(LENGTHS)
        order = list(range(12))
        cut(order, 4)
        batches_in_file_order(lengths, 4)
        batches = batches_by_length(lengths, 4)
        before = copy.deepcopy(batches)
        padding_report(batches, lengths)
        width_of(batches[0], lengths)
        practice_answer.batches_in_buckets(lengths, 4, 2, 1)
        self.assertEqual((lengths, order, batches), (LENGTHS, list(range(12)), before))


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its batches_in_buckets replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def batches_in_buckets(lengths, size, per_bucket, seed):")
        end = starter.index('if __name__ == "__main__":')
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertTrue(result.stdout.startswith(f"NOT OK: with seed 1 and buckets of 2 batches, the batches are {IN_BUCKETS}; got {BY_LENGTH}\n"), result.stdout)
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_a_version_that_shuffles_and_never_sorts(self):
        unsorted = '''def batches_in_buckets(lengths, size, per_bucket, seed):
    order = list(range(len(lengths)))
    random.Random(seed).shuffle(order)
    return cut(order, size)'''
        result = run_source_alone(self.edited_starter(unsorted))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertTrue(result.stdout.splitlines()[0].endswith(f"got {cut(shuffled(12, 1), 4)}"), result.stdout)
        self.assertEqual(result.stderr, "")

    def test_starter_check_catches_a_version_with_the_seed_written_into_it(self):
        fixed = '''def batches_in_buckets(lengths, size, per_bucket, seed):
    order = list(range(len(lengths)))
    random.Random(1).shuffle(order)
    batches = []
    for bucket in cut(order, size * per_bucket):
        bucket.sort(key=lambda index: lengths[index])
        batches.extend(cut(bucket, size))
    return batches'''
        result = run_source_alone(self.edited_starter(fixed))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.splitlines()[0], "NOT OK: another seed gives other batches, and seed 2 gave the same batches as seed 1")
        self.assertEqual(result.stderr, "")

    def test_starter_check_catches_a_version_with_buckets_of_a_fixed_size(self):
        fixed = '''def batches_in_buckets(lengths, size, per_bucket, seed):
    order = list(range(len(lengths)))
    random.Random(seed).shuffle(order)
    batches = []
    for bucket in cut(order, 8):
        bucket.sort(key=lambda index: lengths[index])
        batches.extend(cut(bucket, size))
    return batches'''
        result = run_source_alone(self.edited_starter(fixed))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertTrue(result.stdout.startswith("NOT OK: one bucket that holds all twelve examples is the full sort, whatever the seed; got "), result.stdout)
        self.assertEqual(result.stderr, "")

    def test_a_version_that_cuts_once_at_the_end_also_prints_the_expected_output(self):
        late = '''def batches_in_buckets(lengths, size, per_bucket, seed):
    order = list(range(len(lengths)))
    random.Random(seed).shuffle(order)
    ordered = []
    for bucket in cut(order, size * per_bucket):
        ordered.extend(sorted(bucket, key=lambda index: lengths[index]))
    return cut(ordered, size)'''
        result = run_source_alone(self.edited_starter(late))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_shuffles_with_the_seed_and_sorts_inside_each_bucket(self):
        make = practice_answer.batches_in_buckets
        self.assertEqual(make(LENGTHS, BATCH_SIZE, PER_BUCKET, SEED), IN_BUCKETS)
        self.assertEqual(padding_report(IN_BUCKETS, LENGTHS), (460, 340, 120))
        self.assertEqual(make(LENGTHS, 4, 2, 2), [[2, 7, 6, 3], [9, 8, 11, 4], [10, 0, 5, 1]], "another seed, other batches")
        by_length = LENGTHS.__getitem__
        for seed in range(20):
            order = shuffled(12, seed)
            batches = make(LENGTHS, 4, 2, seed)
            self.assertEqual(batches, make(LENGTHS, 4, 2, seed), "the same seed gives the same batches")
            self.assertEqual(flatten(batches), sorted(order[:8], key=by_length) + sorted(order[8:], key=by_length), "each bucket of the shuffled order, sorted")
            self.assertEqual([len(batch) for batch in batches], [4, 4, 4])
            self.assertEqual(make(LENGTHS, 4, 3, seed), BY_LENGTH, "one bucket of everything is the full sort")
            self.assertEqual(make(LENGTHS, 4, 99, seed), BY_LENGTH)
            self.assertEqual([sorted(batch) for batch in make(LENGTHS, 4, 1, seed)], [sorted(batch) for batch in cut(order, 4)], "buckets of one batch keep the shuffled batches")
        self.assertEqual(make([], 4, 2, 1), [])
        with self.assertRaises(ValueError):
            make(LENGTHS, 0, 2, 1)

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        first = "import random"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(starter, first, "def batches_in_buckets"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(starter, 'if __name__ == "__main__":'))
        lengths = "# Tokens in each training example"
        self.assertEqual(segment(starter, lengths, "def batches_by_length"), segment(text, lengths, "def batches_in_file_order"), "the practice runs on the same lengths, with the same cut")
        self.assertEqual(segment(starter, "def batches_by_length", "def batches_in_buckets"), segment(text, "def batches_by_length", 'if __name__ == "__main__":'), "and the same sort, count, and printout")


def derive_trace(lengths=LENGTHS, size=BATCH_SIZE, per_bucket=PER_BUCKET, seed=SEED):
    """Everything the animation needs, from the real functions: the batches
    each way with their widths and padding, the totals, the sorted order, and
    the practice answer's batches for the seed of the practice file. The
    animation's JavaScript port must reproduce this exactly. The further
    inputs the figure replays after each rest (alternate-inputs.json) are
    traced the same way, from their own lengths, batch size, bucket and seed."""
    def side(batches):
        positions, real, padding = padding_report(batches, lengths)
        return {"batches": batches, "widths": [width_of(batch, lengths) for batch in batches],
                "padding": [padding_report([batch], lengths)[2] for batch in batches],
                "positions": positions, "real": real, "paddingTotal": padding, "percent": f"{100 * padding / positions:.1f}"}

    shipped = side(batches_in_file_order(lengths, size))
    by_length = side(batches_by_length(lengths, size))
    practice = side(practice_answer.batches_in_buckets(lengths, size, per_bucket, seed))
    return {
        "lengths": lengths,
        "size": size,
        "shipped": shipped,
        "sorted": {**by_length, "order": flatten(by_length["batches"])},
        "saved": shipped["positions"] - by_length["positions"],
        "practice": {**practice, "perBucket": per_bucket, "seed": seed, "shuffled": shuffled(len(lengths), seed)},
    }


def trace_of(data):
    """The trace of one input of the figure, as stored in examples.json or
    alternate-inputs.json."""
    return derive_trace(data["lengths"], data["size"], data["practice"]["perBucket"], data["practice"]["seed"])


def listed(values):
    values = [str(value) for value in values]
    return values[0] if len(values) == 1 else f"{', '.join(values[:-1])} and {values[-1]}"


def ties_of(lengths):
    """The examples of each length that more than one example has, in the
    order the lengths first appear."""
    groups = {}
    for index, length in enumerate(lengths):
        groups.setdefault(length, []).append(index)
    return [group for group in groups.values() if len(group) > 1]


def captions(trace):
    """The captions of the figure, written from the trace alone: what the
    model's timeline must say for these lengths. The lesson's own lengths
    divide into whole batches and have no two of the same length; a further
    input's captions also say how many are left over for a shorter last
    batch, and which pair of examples the sort keeps in file order."""
    lengths, size, shipped, ordered, practice = trace["lengths"], trace["size"], trace["shipped"], trace["sorted"], trace["practice"]

    def left_over(side):
        last = len(side["batches"][-1])
        return f", and the last batch holds the {last} left over" if last < size else ""

    ties = ties_of(lengths)
    tie = f" Examples {ties[0][0]} and {ties[0][1]} are both {lengths[ties[0][0]]} tokens long, so they keep their order from the file." if ties else ""
    return [
        f"{len(lengths)} training examples in file order, from {min(lengths)} to {max(lengths)} tokens. Each bar is one example: its index is on the left, and its length is its number of tokens.",
        f"What shipped cut the file into batches of {size} as it came{left_over(shipped)}. A batch is padded to its longest example, so a short example beside a long one costs padding: {listed(shipped['padding'])} positions.",
        f"That is {shipped['positions']} positions for {shipped['real']} real tokens. {shipped['paddingTotal']} of them are padding: {shipped['percent']}% of what the model processes.",
        f"Now sort the indexes by length, shortest first: {', '.join(str(index) for index in ordered['order'])}.{tie} The indexes are sorted, not the lengths, so every bar still says which example it is.",
        f"Cut that order into batches of {size}{left_over(ordered)}. Examples of similar length now share a batch, and the padding is {listed(ordered['padding'])} positions.",
        f"{ordered['positions']} positions for the same {ordered['real']} real tokens. {ordered['paddingTotal']} are padding: {ordered['percent']}%. The model processes {trace['saved']} fewer positions for the same examples.",
        f"Practice variation: shuffle first, then sort only inside buckets of {practice['perBucket']} batches, so the batches change with the seed. With seed {practice['seed']} that pads {practice['paddingTotal']} positions, between the {ordered['paddingTotal']} of the full sort and the {shipped['paddingTotal']} of file order.",
    ]


# The figure's layout, from lengthBatchModel.js: where the rows stand and how
# far a label of padding reaches, at 0.62 em a character of 10.5 px text.
ROW_Y, ROW_H, BAR_H, BATCH_GAP, PX, BAR_FROM, EM = 92, 20, 13, 12, 5.8, 26, 0.62
PANEL_X = {"shipped": 28, "sorted": 468}
ROWS_TO = 352
ROOM = {"shipped": 460, "sorted": 892}


def row_y(batch, row, size):
    return ROW_Y + (batch * size + row) * ROW_H + batch * BATCH_GAP


def limits_broken(trace, data):
    """The limits of the figure an input breaks, in the order the model's
    refuse() checks them (it names the first): whole lengths of at least 3
    tokens, a whole batch size, three batches each way, buckets of two whole
    batches or more, a seed both languages write alike, a shuffled order of
    every example once, padding in every batch, a sort that saves positions,
    a practice between the two, no more than one pair of the same length, no
    percent halfway between two tenths, and room for the rows and for each
    label of padding."""
    broken = []
    lengths, size, shipped, ordered, practice = trace["lengths"], trace["size"], trace["shipped"], trace["sorted"], trace["practice"]
    if any(not isinstance(length, int) or isinstance(length, bool) or length < 3 for length in lengths):
        broken.append("lengths")
    if not isinstance(size, int) or isinstance(size, bool):
        broken.append("size")
    count = len(shipped["batches"])
    if count != 3:
        broken.append("batches")
    per_bucket, seed, order = data["practice"]["perBucket"], data["practice"]["seed"], data["practice"]["shuffled"]
    if not isinstance(per_bucket, int) or isinstance(per_bucket, bool) or per_bucket < 2:
        broken.append("bucket")
    if not isinstance(seed, int) or isinstance(seed, bool) or abs(seed) > 2 ** 53 - 1:
        broken.append("seed")
    if sorted(order) != list(range(len(lengths))):
        broken.append("shuffled")
    if 0 in shipped["padding"] or 0 in ordered["padding"]:
        broken.append("unpadded")
    if trace["saved"] <= 0:
        broken.append("saved")
    if not ordered["paddingTotal"] < practice["paddingTotal"] < shipped["paddingTotal"]:
        broken.append("between")
    if sum(len(group) for group in ties_of(lengths)) > 2:
        broken.append("ties")
    if any((2000 * side["paddingTotal"]) % side["positions"] == 0 and (2000 * side["paddingTotal"] // side["positions"]) % 2 == 1 for side in (shipped, ordered, practice)):
        broken.append("rounding")
    if count and row_y(count - 1, len(shipped["batches"][-1]) - 1, size) + BAR_H + 3 > ROWS_TO:
        broken.append("rows")
    for key, side in (("shipped", shipped), ("sorted", ordered)):
        if any(PANEL_X[key] + BAR_FROM + width * PX + 10 + len(f"pad {padding}") * EM * 10.5 > ROOM[key] + 1e-9 for width, padding in zip(side["widths"], side["padding"])):
            broken.append(f"room {key}")
    return broken


class AnimationFixtures(unittest.TestCase):
    """The page's animation runs on examples.json and replays
    expected-trace.json; both are pinned to the lesson files here, so the
    picture cannot drift."""

    def test_examples_fixture_is_the_lesson_input(self):
        fixture = json.loads((FIXTURES / "examples.json").read_text(encoding="utf-8"))
        self.assertEqual(fixture, {"lengths": LENGTHS, "size": BATCH_SIZE, "practice": {"perBucket": PER_BUCKET, "seed": SEED, "shuffled": shuffled(len(LENGTHS), SEED)}})
        self.assertEqual(fixture["practice"]["shuffled"], [7, 11, 0, 8, 5, 6, 3, 10, 4, 1, 9, 2], "the order random.Random(1).shuffle gives twelve indexes")
        self.assertIn("batches_in_buckets(LENGTHS, BATCH_SIZE, 2, 1)", (PACKAGE / "starter.py").read_text(encoding="utf-8"), "the seed and the bucket of the practice file")

    def test_expected_trace_is_what_the_solution_does(self):
        fixture = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        trace = derive_trace()
        self.assertEqual(fixture, trace)
        self.assertEqual((trace["shipped"]["batches"], trace["sorted"]["batches"], trace["practice"]["batches"]), (IN_ORDER, BY_LENGTH, IN_BUCKETS))
        self.assertEqual([(side["positions"], side["paddingTotal"], side["percent"]) for side in (trace["shipped"], trace["sorted"], trace["practice"])],
                         [(596, 256, "43.0"), (384, 44, "11.5"), (460, 120, "26.1")])
        self.assertEqual(trace["sorted"]["order"], [2, 7, 10, 0, 5, 6, 3, 9, 8, 1, 11, 4])
        self.assertEqual(trace["saved"], 212)

    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        """After each rest the figure replays two further files of lengths
        (alternate-inputs.json), each traced in alternate-traces.json: twelve
        examples in batches of five, the last batch the two left over, and
        nine in batches of three, two of them 31 tokens long. Each stored
        trace is what the real functions do; each practice order is the one
        random.Random(seed).shuffle gives; the padding agrees with rows that
        are really padded; and the captions say each file's own counts."""
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        traces = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))
        self.assertEqual((len(inputs), len(traces)), (2, 2))
        for data, stored in zip(inputs, traces):
            practice = data["practice"]
            self.assertEqual(practice["shuffled"], shuffled(len(data["lengths"]), practice["seed"]), "the order random.Random(seed).shuffle gives")
            self.assertEqual(stored, trace_of(data))
            self.assertEqual(limits_broken(stored, data), [])
            for key in ("shipped", "sorted", "practice"):
                side = stored[key]
                self.assertEqual((side["positions"], side["real"], side["paddingTotal"]), padded_rows(side["batches"], data["lengths"]), key)
                self.assertEqual(sorted(flatten(side["batches"])), list(range(len(data["lengths"]))), f"{key}: every example lands in exactly one batch")
            self.assertEqual([data["lengths"][index] for index in stored["sorted"]["order"]], sorted(data["lengths"]), "the indexes are sorted, and the lengths follow")
        second, third = inputs
        self.assertEqual([(len(data["lengths"]), data["size"], data["practice"]["seed"]) for data in inputs], [(12, 5, 3), (9, 3, 8)])
        self.assertEqual([[len(batch) for batch in trace[key]["batches"]] for trace in traces for key in ("shipped", "sorted")], [[5, 5, 2], [5, 5, 2], [3, 3, 3], [3, 3, 3]])
        self.assertEqual([ties_of(data["lengths"]) for data in inputs], [[], [[3, 6]]])
        self.assertEqual(traces[1]["sorted"]["batches"], [[2, 5, 0], [7, 3, 6], [8, 1, 4]], "examples 3 and 6, both 31 tokens long, keep their order from the file")
        self.assertEqual(least_padding(third["lengths"], 3), (41, 280), "no other split of the nine examples into batches of three pads less")
        self.assertEqual([[(side["positions"], side["paddingTotal"], side["percent"]) for side in (trace["shipped"], trace["sorted"], trace["practice"])] for trace in traces],
                         [[(536, 201, "37.5"), (421, 86, "20.4"), (462, 127, "27.5")], [(402, 143, "35.6"), (300, 41, "13.7"), (342, 83, "24.3")]])
        self.assertEqual([[trace[key]["padding"] for key in ("shipped", "sorted")] for trace in traces], [[[84, 109, 8], [38, 41, 7]], [[62, 56, 25], [18, 7, 16]]])
        self.assertEqual([trace["saved"] for trace in traces], [115, 102])
        self.assertEqual([captions(trace) for trace in traces], [[
            "12 training examples in file order, from 8 to 53 tokens. Each bar is one example: its index is on the left, and its length is its number of tokens.",
            "What shipped cut the file into batches of 5 as it came, and the last batch holds the 2 left over. A batch is padded to its longest example, so a short example beside a long one costs padding: 84, 109 and 8 positions.",
            "That is 536 positions for 335 real tokens. 201 of them are padding: 37.5% of what the model processes.",
            "Now sort the indexes by length, shortest first: 2, 6, 0, 9, 4, 11, 7, 10, 3, 1, 8, 5. The indexes are sorted, not the lengths, so every bar still says which example it is.",
            "Cut that order into batches of 5, and the last batch holds the 2 left over. Examples of similar length now share a batch, and the padding is 38, 41 and 7 positions.",
            "421 positions for the same 335 real tokens. 86 are padding: 20.4%. The model processes 115 fewer positions for the same examples.",
            "Practice variation: shuffle first, then sort only inside buckets of 2 batches, so the batches change with the seed. With seed 3 that pads 127 positions, between the 86 of the full sort and the 201 of file order.",
        ], [
            "9 training examples in file order, from 7 to 50 tokens. Each bar is one example: its index is on the left, and its length is its number of tokens.",
            "What shipped cut the file into batches of 3 as it came. A batch is padded to its longest example, so a short example beside a long one costs padding: 62, 56 and 25 positions.",
            "That is 402 positions for 259 real tokens. 143 of them are padding: 35.6% of what the model processes.",
            "Now sort the indexes by length, shortest first: 2, 5, 0, 7, 3, 6, 8, 1, 4. Examples 3 and 6 are both 31 tokens long, so they keep their order from the file. The indexes are sorted, not the lengths, so every bar still says which example it is.",
            "Cut that order into batches of 3. Examples of similar length now share a batch, and the padding is 18, 7 and 16 positions.",
            "300 positions for the same 259 real tokens. 41 are padding: 13.7%. The model processes 102 fewer positions for the same examples.",
            "Practice variation: shuffle first, then sort only inside buckets of 2 batches, so the batches change with the seed. With seed 8 that pads 83 positions, between the 41 of the full sort and the 143 of file order.",
        ]])
        # The lesson's own captions keep their published words: its twelve examples fill three batches, and no two
        # have the same length.
        own = captions(derive_trace())
        self.assertEqual(own[1], "What shipped cut the file into batches of 4 as it came. A batch is padded to its longest example, so a short example beside a long one costs padding: 93, 102 and 61 positions.")
        self.assertEqual(own[3], "Now sort the indexes by length, shortest first: 2, 7, 10, 0, 5, 6, 3, 9, 8, 1, 11, 4. The indexes are sorted, not the lengths, so every bar still says which example it is.")
        self.assertEqual(own[4], "Cut that order into batches of 4. Examples of similar length now share a batch, and the padding is 6, 28 and 10 positions.")

    def test_the_limits_of_the_figure_turn_away_what_it_cannot_draw_each_at_its_edge(self):
        """The cases of the model's own refusal test, checked here against the
        real functions: limits_broken names every limit an input breaks, in
        the order refuse() checks them, and the model names the first."""
        own = json.loads((FIXTURES / "examples.json").read_text(encoding="utf-8"))
        second, third = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        order = third["practice"]["shuffled"]

        def edited(data, *, at=None, lengths=None, size=None, per_bucket=None, seed=None, order=None, reshuffle=False):
            out = copy.deepcopy(data)
            if lengths is not None:
                out["lengths"] = list(lengths)
            for index, value in (at or {}).items():
                out["lengths"][index] = value
            for key, value in (("size", size),):
                if value is not None:
                    out[key] = value
            for key, value in (("perBucket", per_bucket), ("seed", seed), ("shuffled", order)):
                if value is not None:
                    out["practice"][key] = value
            if reshuffle:
                out["practice"]["shuffled"] = shuffled(len(out["lengths"]), out["practice"]["seed"])
            return out

        cases = [
            ([], "a length of 3", edited(third, at={2: 3})),
            ([], "the widest that fits in file order, 457.6 px", edited(second, at={5: 60})),
            ([], "the widest that fits sorted, 891.1 px", edited(third, at={4: 60})),
            ([], "the largest seed both languages write alike", edited(third, seed=2 ** 53 - 1, reshuffle=True)),
            ([], "a practice one under file order", edited(second, lengths=[25, 11, 14, 17, 22, 53, 46, 33, 36, 41, 8, 29], seed=95, reshuffle=True)),
            ([], "a practice one over the full sort", edited(second, lengths=[28, 6, 41, 44, 13, 46, 22, 18, 9, 25, 54, 22], seed=92, reshuffle=True)),
            ([], "a sort that saves 4 positions", edited(second, lengths=[45, 47, 49, 40, 22, 25, 14, 15, 43, 42], size=4, seed=58, reshuffle=True)),
            ([], "the longest captions", edited(own, at={10: 50, 11: 50}, seed=-(2 ** 53 - 1), reshuffle=True)),
            (["lengths"], "a length of 2", edited(third, at={2: 2})),
            (["lengths"], "a length of 14.5", edited(second, at={0: 14.5})),
            (["batches", "rows"], "four batches", edited(second, size=3)),
            (["batches", "between"], "two batches", edited(second, size=6)),
            (["batches", "saved", "between"], "one batch", edited(third, size=9)),
            (["bucket", "between"], "buckets of one batch", edited(third, per_bucket=1)),
            (["between"], "buckets of three batches, the full sort", edited(third, per_bucket=3)),
            (["seed", "between"], "a seed of 1.5", edited(third, seed=1.5)),
            (["seed"], "a seed of 2 ** 53", edited(third, seed=2 ** 53)),
            (["shuffled"], "an example twice in the shuffled order", edited(third, order=[order[0], *order[:1], *order[2:]])),
            (["shuffled"], "the last example missing from the shuffled order", edited(third, order=[index for index in order if index != 8])),
            (["unpadded"], "a last batch of one example", edited(third, size=4)),
            (["unpadded", "ties"], "a sorted batch of one length", edited(third, at={7: 31})),
            (["saved", "between"], "lengths already in order", edited(third, lengths=sorted(third["lengths"]))),
            (["saved", "between"], "a sort that pads more", edited(second, lengths=[9, 13, 15, 29, 44, 53, 54, 56, 44, 33], size=4, seed=0, reshuffle=True)),
            (["between"], "a sort that saves 1 position, and a practice that pads less than it", edited(second, lengths=[6, 26, 34, 37, 45, 45, 47, 55, 22, 9, 8], size=4, seed=55, reshuffle=True)),
            (["between"], "a practice as good as the full sort", edited(second, seed=34, reshuffle=True)),
            (["between"], "a practice as bad as file order", edited(second, lengths=[8, 11, 14, 17, 22, 41, 29, 36, 46, 25, 53, 33], seed=38, reshuffle=True)),
            (["between"], "a practice worse than file order", edited(third, lengths=[13, 24, 19, 7, 31, 31, 40, 44, 50], seed=5, reshuffle=True)),
            (["ties"], "two pairs of the same length", edited(third, at={0: 13})),
            (["ties"], "three of the same length", edited(second, at={6: 22, 9: 22})),
            (["rounding"], "120 of 384 in file order, 31.25%", edited(third, lengths=[9, 34, 23, 16, 53, 34, 24, 30, 41], seed=96, reshuffle=True)),
            (["rounding"], "54 of 288 sorted, 18.75%", edited(third, at={8: 15})),
            (["rounding"], "72 of 384 in the practice, 18.75%", edited(third, lengths=[32, 39, 7, 44, 30, 49, 45, 19, 47], seed=29, reshuffle=True)),
            (["rows"], "thirteen rows, to 372 px", edited(second, lengths=second["lengths"] + [30], reshuffle=True)),
            (["room shipped", "room sorted"], "too wide in file order, 463.4 px", edited(second, at={5: 61})),
            (["room sorted"], "too wide sorted, 896.9 px", edited(third, at={4: 61})),
        ]
        for want, label, data in cases:
            self.assertEqual(limits_broken(trace_of(data), data), want, label)
        # The orders of the practice that the model's test writes out, as random.Random(seed).shuffle gives them.
        self.assertEqual([case[2]["practice"]["shuffled"] for case in cases if case[1] in ("the largest seed both languages write alike", "the longest captions", "thirteen rows, to 372 px")],
                         [[4, 2, 7, 0, 5, 8, 6, 3, 1], [7, 4, 11, 10, 5, 6, 0, 2, 9, 3, 8, 1], [12, 11, 1, 6, 0, 4, 10, 7, 5, 2, 8, 9, 3]])
        self.assertEqual([len(caption) for caption in captions(trace_of(cases[7][2]))], [147, 175, 102, 255, 122, 129, 226], "the longest captions the limits allow")
        # What is not a whole number of examples, Python's own functions refuse before any limit is asked.
        for data in (edited(third, size=2.5), edited(third, per_bucket=2.5)):
            with self.assertRaisesRegex(TypeError, "'float' object cannot be interpreted as an integer"):
                trace_of(data)
        with self.assertRaisesRegex(ValueError, "^batch size must be at least 1, got 0$"):
            trace_of(edited(third, per_bucket=0))


if __name__ == "__main__":
    unittest.main()
