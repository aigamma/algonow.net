"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: the buffer is compared with
one written another way and fed with the same random draws
(lesson_support.py). The seeded property checks and the measurement of what
shipped live beside this file in test_measurements.py."""
import copy
import json
import random
import unittest

from lesson_support import FIXTURES, PACKAGE, Recording, counting, expected, in_turn, replayed, run_alone, run_source_alone
from shuffle_buffer import practice_answer
from shuffle_buffer.solution import BATCH, BUFFER, FILES, SEED, batches, in_order, labels_of, shuffled, single_label_batches

PLAIN = ["b1", "b2", "b3", "b4", "o1", "o2", "o3", "o4", "r1", "r2", "r3", "r4"]
MIXED = ["b4", "o1", "b1", "b3", "o2", "r1", "o4", "r2", "b2", "o3", "r4", "r3"]


def moved(before, after):
    """How many places early each item came out, at most, and how many late."""
    early = max(before.index(item) - place for place, item in enumerate(after))
    late = max(place - before.index(item) for place, item in enumerate(after))
    return early, late


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_three_files_of_four_tickets_with_one_label_each(self):
        self.assertEqual((len(FILES), BUFFER, BATCH, SEED), (3, 4, 4, 0))
        for file, label in zip(FILES, "bor"):
            self.assertEqual(file, [f"{label}{number}" for number in range(1, 5)])
        self.assertEqual(len({ticket for file in FILES for ticket in file}), 12, "no ticket is there twice")

    def test_as_shipped_the_files_are_read_one_after_another_and_every_batch_holds_one_label(self):
        plain = list(in_order(FILES))
        self.assertEqual(plain, PLAIN)
        self.assertEqual(list(batches(plain, BATCH)), FILES, "the batches are the files")
        self.assertEqual([sorted(labels_of(batch)) for batch in batches(plain, BATCH)], [["b"], ["o"], ["r"]])
        self.assertEqual(single_label_batches(plain, BATCH), 3)
        self.assertEqual((list(in_order([])), list(in_order([[], ["x"], []]))), ([], ["x"]))

    def test_the_buffer_hands_out_every_ticket_exactly_once_in_a_mixed_order(self):
        mixed = list(shuffled(in_order(FILES), BUFFER, random.Random(SEED)))
        self.assertEqual(mixed, MIXED)
        self.assertEqual(sorted(mixed), sorted(PLAIN))
        self.assertEqual([sorted(labels_of(batch)) for batch in batches(mixed, BATCH)], [["b", "o"], ["o", "r"], ["b", "o", "r"]])
        self.assertEqual(single_label_batches(mixed, BATCH), 0)
        self.assertEqual(list(shuffled(PLAIN, BUFFER, random.Random(SEED))), MIXED, "a list is a stream as well")

    def test_the_draws_of_the_seed_replayed_another_way_give_the_same_order(self):
        rng = Recording(SEED)
        mixed = list(shuffled(in_order(FILES), BUFFER, rng))
        self.assertEqual(mixed, MIXED, "writing the draws down does not change them")
        self.assertEqual((rng.spots, rng.order), ([3, 3, 0, 2, 3, 3, 2, 3], [1, 0, 3, 2]))
        self.assertEqual(replayed(PLAIN, BUFFER, rng.spots, rng.order), MIXED)
        self.assertEqual(len(rng.spots), len(PLAIN) - BUFFER, "one draw for every ticket that goes out while the stream still runs")

    def test_a_ticket_comes_out_at_most_size_minus_one_places_early(self):
        self.assertEqual(moved(PLAIN, MIXED), (3, 7))
        self.assertNotIn("r", labels_of(MIXED[:BATCH]), "the refund tickets are 8 places down the stream, out of reach for the first batch")
        for size in (1, 2, 3, 4, 6, 11, 12, 20):
            for seed in range(40):
                mixed = list(shuffled(in_order(FILES), size, random.Random(seed)))
                self.assertLessEqual(moved(PLAIN, mixed)[0], size - 1, (size, seed))
                self.assertEqual(sorted(mixed), sorted(PLAIN))

    def test_a_buffer_of_one_changes_nothing_and_one_as_large_as_the_stream_shuffles_it_all(self):
        for seed in range(20):
            self.assertEqual(list(shuffled(in_order(FILES), 1, random.Random(seed))), PLAIN)
            whole = list(PLAIN)
            random.Random(seed).shuffle(whole)
            self.assertEqual(list(shuffled(in_order(FILES), 12, random.Random(seed))), whole)
            self.assertEqual(list(shuffled(in_order(FILES), 50, random.Random(seed))), whole, "a larger buffer does no more")
        self.assertEqual(list(shuffled([], BUFFER, random.Random(SEED))), [])
        self.assertEqual(list(shuffled(["only"], BUFFER, random.Random(SEED))), ["only"])

    def test_nothing_is_read_before_the_first_ticket_is_asked_for_and_never_more_than_the_buffer_holds(self):
        pulled = [0]
        stream = shuffled(counting(PLAIN, pulled), BUFFER, random.Random(SEED))
        self.assertEqual(pulled[0], 0, "making the generator reads nothing")
        self.assertEqual(next(stream), "b4")
        self.assertEqual(pulled[0], BUFFER + 1, "the first ticket goes out when the buffer is full and one more has come")
        received = 1
        for _ in stream:
            received += 1
            self.assertLessEqual(pulled[0] - received, BUFFER)
        self.assertEqual((received, pulled[0]), (12, 12))

    def test_a_buffer_below_one_is_refused_when_the_first_ticket_is_asked_for(self):
        for size in (0, -1):
            stream = shuffled(PLAIN, size, random.Random(SEED))
            with self.assertRaisesRegex(ValueError, r"^the buffer has to hold at least 1 item$"):
                next(stream)
            with self.assertRaises(ValueError):
                list(shuffled(PLAIN, size, random.Random(SEED)))

    def test_batches_cut_a_stream_and_keep_a_shorter_last_one(self):
        self.assertEqual(list(batches(range(1, 11), 4)), [[1, 2, 3, 4], [5, 6, 7, 8], [9, 10]])
        self.assertEqual(list(batches(range(8), 4)), [[0, 1, 2, 3], [4, 5, 6, 7]], "no empty batch at the end")
        self.assertEqual((list(batches([], 3)), list(batches("abc", 1)), list(batches("ab", 5))), ([], [["a"], ["b"], ["c"]], [["a", "b"]]))
        first, second = list(batches(PLAIN, 6))
        self.assertIsNot(first, second, "every batch is a list of its own")
        self.assertEqual((first, second), (PLAIN[:6], PLAIN[6:]))

    def test_the_labels_of_a_batch_and_the_count_of_batches_with_one_label(self):
        self.assertEqual((labels_of(["b1", "o2", "b3"]), labels_of(["r9"]), labels_of([])), ({"b", "o"}, {"r"}, set()))
        self.assertEqual((single_label_batches(PLAIN, 4), single_label_batches(MIXED, 4), single_label_batches(PLAIN, 12), single_label_batches([], 4)), (3, 0, 0, 0))
        self.assertEqual(single_label_batches(PLAIN, 5), 1, "the short last batch of two refund tickets counts")
        self.assertEqual(single_label_batches(PLAIN, 2), 6)

    def test_a_generator_can_be_read_once(self):
        stream = in_order(FILES)
        self.assertEqual((len(list(stream)), list(stream)), (12, []), "a second pass finds it used up")
        mixed = shuffled(in_order(FILES), BUFFER, random.Random(SEED))
        self.assertEqual((list(mixed), list(mixed)), (MIXED, []))

    def test_the_same_seed_gives_the_same_order_and_another_seed_another(self):
        self.assertEqual(list(shuffled(in_order(FILES), BUFFER, random.Random(SEED))), list(shuffled(in_order(FILES), BUFFER, random.Random(SEED))))
        orders = {tuple(shuffled(in_order(FILES), BUFFER, random.Random(seed))) for seed in range(50)}
        self.assertGreater(len(orders), 45)

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy(FILES)
        plain = list(in_order(FILES))
        kept = list(plain)
        list(shuffled(plain, BUFFER, random.Random(SEED)))
        list(batches(plain, BATCH))
        single_label_batches(plain, BATCH)
        labels_of(plain)
        list(practice_answer.interleaved(FILES))
        self.assertEqual((FILES, plain), (before, kept))


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its interleaved replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def interleaved(files):")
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
        self.assertTrue(result.stdout.startswith("NOT OK: the first three tickets come from the three files, b1 o1 r1; got b1 b2 b3\n"), result.stdout)
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_a_version_that_stops_with_the_shortest_file(self):
        short = '''def interleaved(files):
    for row in zip(*files):
        for ticket in row:
            yield ticket'''
        self.assertEqual(self.first_line_of(short), "NOT OK: a file that is used up is passed over and the others go on, a1 b1 c1 a2 c2 a3; got a1 b1 c1")

    def test_starter_check_catches_a_version_that_empties_the_files(self):
        emptied = '''def interleaved(files):
    took = True
    while took:
        took = False
        for file in files:
            if file:
                yield file.pop(0)
                took = True'''
        self.assertEqual(self.first_line_of(emptied), "NOT OK: the files have to be left as they were; this version changed them")

    def test_a_version_that_first_finds_the_longest_file_also_prints_the_expected_output(self):
        other = '''def interleaved(files):
    longest = 0
    for file in files:
        longest = max(longest, len(file))
    for place in range(longest):
        for file in files:
            if place < len(file):
                yield file[place]'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_reads_the_files_in_turn(self):
        interleaved = practice_answer.interleaved
        turn = list(interleaved(FILES))
        self.assertEqual(turn, ["b1", "o1", "r1", "b2", "o2", "r2", "b3", "o3", "r3", "b4", "o4", "r4"])
        self.assertEqual(turn, in_turn(FILES))
        uneven = [["a1", "a2", "a3"], ["b1"], ["c1", "c2"]]
        self.assertEqual(list(interleaved(uneven)), ["a1", "b1", "c1", "a2", "c2", "a3"])
        self.assertEqual(uneven, [["a1", "a2", "a3"], ["b1"], ["c1", "c2"]], "the files are left as they were")
        self.assertEqual((list(interleaved([])), list(interleaved([[], []])), list(interleaved([["x", "y"]])), list(interleaved([[], ["x"], []]))), ([], [], ["x", "y"], ["x"]))
        mixed = list(shuffled(interleaved(FILES), BUFFER, random.Random(SEED)))
        self.assertEqual(mixed, ["b2", "o2", "b1", "r1", "r2", "r3", "o3", "b4", "o1", "b3", "r4", "o4"])
        self.assertEqual([sorted(labels_of(batch)) for batch in batches(mixed, BATCH)], [["b", "o", "r"]] * 3)
        self.assertEqual(single_label_batches(mixed, BATCH), 0)

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        first = "import random"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(starter, first, "def interleaved(files):"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(starter, 'if __name__ == "__main__":'))
        self.assertEqual(segment(starter, "# Three files, as the export wrote them.", "def shuffled("), segment(text, "# Three files, as the export wrote them.", "def in_order("), "the practice has the files and the settings of the worked example")
        self.assertEqual(segment(starter, "def shuffled(", "def interleaved(files):"), segment(text, "def shuffled(", 'if __name__ == "__main__":'), "and its shuffled, batches, labels_of, and single_label_batches, unchanged")
        body = "    for file in files:\n        for ticket in file:\n            yield ticket\n"
        self.assertEqual((starter.count(body), text.count(body)), (1, 1), "as shipped, the practice function reads the files as the worked example's in_order does")


def run_of(stream):
    """One pass of the lesson's buffer over a stream, with everything the
    animation shows: every ticket that went out while the stream still ran,
    with the spot it left and the ticket that took the spot, the buffer as it
    stood at the end, the order in which that came out, and the batches."""
    plain = list(stream)
    rng = Recording(SEED)
    mixed = list(shuffled(plain, BUFFER, rng))
    held = list(plain[:BUFFER])
    steps = []
    for position, ticket in enumerate(plain[BUFFER:]):
        spot = rng.spots[position]
        steps.append({"spot": spot, "out": held[spot], "in": ticket})
        held[spot] = ticket
    return {"plain": plain, "steps": steps, "held": held, "last": [held[index] for index in rng.order], "mixed": mixed,
            "batches": [{"tickets": batch, "labels": sorted(labels_of(batch))} for batch in batches(mixed, BATCH)],
            "single": single_label_batches(mixed, BATCH), "spots": rng.spots, "order": rng.order}


def derive_trace():
    """Everything the animation needs, from the real functions: the stream
    as shipped with its batches, the pass of the buffer over it ticket by
    ticket, how far a ticket moved, the message that refuses a buffer of 0,
    and the same pass over the files read in turn by the practice answer.
    The animation's JavaScript port must reproduce this exactly, from the
    draws that are written into the fixture it runs on."""
    plain = list(in_order(FILES))
    shipped = run_of(in_order(FILES))
    early, late = moved(plain, shipped["mixed"])
    try:
        list(shuffled(plain, 0, random.Random(SEED)))
        refused = None
    except ValueError as error:
        refused = str(error)
    return {
        "size": BUFFER, "batch": BATCH,
        "plain": {"tickets": plain, "batches": [{"tickets": batch, "labels": sorted(labels_of(batch))} for batch in batches(plain, BATCH)], "single": single_label_batches(plain, BATCH)},
        "buffered": shipped, "early": early, "late": late, "refused": refused,
        "practice": run_of(practice_answer.interleaved(FILES)),
    }


class AnimationFixtures(unittest.TestCase):
    """The page's animation runs on tickets.json and replays
    expected-trace.json; both are pinned to the lesson files here, so the
    picture cannot drift."""

    def test_tickets_fixture_is_the_lesson_input_with_the_draws_of_its_seed(self):
        fixture = json.loads((FIXTURES / "tickets.json").read_text(encoding="utf-8"))
        first, second = Recording(SEED), Recording(SEED)
        list(shuffled(in_order(FILES), BUFFER, first))
        list(shuffled(practice_answer.interleaved(FILES), BUFFER, second))
        self.assertEqual(fixture, {"files": FILES, "size": BUFFER, "batch": BATCH, "seed": SEED,
                                   "draws": {"spots": first.spots, "order": first.order}, "practiceDraws": {"spots": second.spots, "order": second.order}})
        self.assertEqual(fixture["draws"], fixture["practiceDraws"], "the same seed draws the same spots, whatever the tickets are")

    def test_expected_trace_is_what_the_solution_does(self):
        fixture = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        trace = derive_trace()
        self.assertEqual(fixture, trace)
        self.assertEqual((trace["buffered"]["mixed"], trace["buffered"]["single"], trace["plain"]["single"], trace["early"], trace["late"]), (MIXED, 0, 3, 3, 7))
        self.assertEqual(trace["buffered"]["steps"][:2], [{"spot": 3, "out": "b4", "in": "o1"}, {"spot": 3, "out": "o1", "in": "o2"}])
        self.assertEqual([(step["in"], step["spot"], step["out"]) for step in trace["buffered"]["steps"]],
                         [("o1", 3, "b4"), ("o2", 3, "o1"), ("o3", 0, "b1"), ("o4", 2, "b3"), ("r1", 3, "o2"), ("r2", 3, "r1"), ("r3", 2, "o4"), ("r4", 3, "r2")],
                         "the eight steps that the lesson page traces")
        self.assertEqual((trace["buffered"]["held"], trace["buffered"]["last"]), (["o3", "b2", "r3", "r4"], ["b2", "o3", "r4", "r3"]))
        self.assertEqual(trace["refused"], "the buffer has to hold at least 1 item")
        for run in (trace["buffered"], trace["practice"]):
            self.assertEqual([step["out"] for step in run["steps"]] + run["last"], run["mixed"], "the steps and the end are the whole order")
        self.assertEqual((trace["practice"]["single"], [batch["labels"] for batch in trace["practice"]["batches"]]), (0, [["b", "o", "r"]] * 3))


if __name__ == "__main__":
    unittest.main()
