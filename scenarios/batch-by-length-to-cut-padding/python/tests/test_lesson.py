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


def derive_trace():
    """Everything the animation needs, from the real functions: the batches
    each way with their widths and padding, the totals, the sorted order, and
    the practice answer's batches for the seed of the practice file. The
    animation's JavaScript port must reproduce this exactly."""
    def side(batches):
        positions, real, padding = padding_report(batches, LENGTHS)
        return {"batches": batches, "widths": [width_of(batch, LENGTHS) for batch in batches],
                "padding": [padding_report([batch], LENGTHS)[2] for batch in batches],
                "positions": positions, "real": real, "paddingTotal": padding, "percent": f"{100 * padding / positions:.1f}"}

    shipped = side(batches_in_file_order(LENGTHS, BATCH_SIZE))
    by_length = side(batches_by_length(LENGTHS, BATCH_SIZE))
    practice = side(practice_answer.batches_in_buckets(LENGTHS, BATCH_SIZE, PER_BUCKET, SEED))
    return {
        "lengths": LENGTHS,
        "size": BATCH_SIZE,
        "shipped": shipped,
        "sorted": {**by_length, "order": flatten(by_length["batches"])},
        "saved": shipped["positions"] - by_length["positions"],
        "practice": {**practice, "perBucket": PER_BUCKET, "seed": SEED, "shuffled": shuffled(len(LENGTHS), SEED)},
    }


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


if __name__ == "__main__":
    unittest.main()
