"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: the buffer is compared with
one written another way and fed with the same random draws
(lesson_support.py). The last pin the page's animation, its further inputs
and the limits of what it can draw. The seeded property checks and the
measurement of what shipped live beside this file in test_measurements.py."""
import copy
import json
import random
import re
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


def run_of(stream, size=BUFFER, batch=BATCH, seed=SEED, rng=None):
    """One pass of a buffer of `size` over a stream, with the random generator
    of `seed` (or a given one that writes down its draws), and everything the
    animation shows: every ticket that went out while the stream still ran,
    with the spot it left and the ticket that took the spot, the buffer as it
    stood at the end, the order in which that came out, and the batches of
    `batch` tickets. Without settings, the lesson's buffer."""
    plain = list(stream)
    rng = Recording(seed) if rng is None else rng
    mixed = list(shuffled(plain, size, rng))
    held = list(plain[:size])
    steps = []
    for position, ticket in enumerate(plain[size:]):
        spot = rng.spots[position]
        steps.append({"spot": spot, "out": held[spot], "in": ticket})
        held[spot] = ticket
    return {"plain": plain, "steps": steps, "held": held, "last": [held[index] for index in rng.order], "mixed": mixed,
            "batches": [{"tickets": group, "labels": sorted(labels_of(group))} for group in batches(mixed, batch)],
            "single": single_label_batches(mixed, batch), "spots": rng.spots, "order": rng.order}


def draws_of(stream, size, seed):
    """What the random generator of `seed` draws for a buffer of `size` over a stream: the spot for every ticket that
    goes out while the stream runs, and the order of what is left, as the page's animation reads them."""
    rng = Recording(seed)
    list(shuffled(stream, size, rng))
    return {"spots": rng.spots, "order": rng.order}


def derive_trace(data=None):
    """Everything the animation needs, from the real functions: the stream
    as shipped with its batches, the pass of the buffer over it ticket by
    ticket, how far a ticket moved, the message that refuses a buffer of 0,
    and the same pass over the files read in turn by the practice answer.
    The animation's JavaScript port must reproduce this exactly, from the
    draws that are written into the fixture it runs on. With an input of the
    page's animation, the same from its files, buffer, batch and seed, and
    the names of its labels; without one, from the lesson's."""
    files, size, batch, seed = (FILES, BUFFER, BATCH, SEED) if data is None else (data["files"], data["size"], data["batch"], data["seed"])
    plain = list(in_order(files))
    shipped = run_of(in_order(files), size, batch, seed)
    early, late = moved(plain, shipped["mixed"])
    try:
        list(shuffled(plain, 0, random.Random(seed)))
        refused = None
    except ValueError as error:
        refused = str(error)
    trace = {
        "size": size, "batch": batch,
        "plain": {"tickets": plain, "batches": [{"tickets": group, "labels": sorted(labels_of(group))} for group in batches(plain, batch)], "single": single_label_batches(plain, batch)},
        "buffered": shipped, "early": early, "late": late, "refused": refused,
        "practice": run_of(practice_answer.interleaved(files), size, batch, seed),
    }
    if data is not None and "names" in data:
        trace["names"] = list(data["names"])
    return trace


class Replaying(Recording):
    """A random generator that hands out given draws, the spots in turn and then the order of the shuffle at the end,
    and writes them down as Recording does: the real shuffled run with the draws an input of the animation holds."""

    def __init__(self, draws):
        super().__init__(0)
        self.given = draws

    def randrange(self, *args):
        value = self.given["spots"][len(self.spots)]
        self.spots.append(value)
        return value

    def shuffle(self, items):
        before = list(items)
        items[:] = [before[index] for index in self.given["order"]]
        self.order = list(self.given["order"])


def replayed_trace(data):
    """The trace of an input from the draws it holds, as the page's animation makes it: derive_trace with the real
    functions, the buffer fed those draws in place of its seed's."""
    files, size, batch = data["files"], data["size"], data["batch"]
    trace = derive_trace(data)
    trace["buffered"] = run_of(in_order(files), size, batch, rng=Replaying(data["draws"]))
    trace["practice"] = run_of(practice_answer.interleaved(files), size, batch, rng=Replaying(data["practiceDraws"]))
    trace["early"], trace["late"] = moved(trace["plain"]["tickets"], trace["buffered"]["mixed"])
    return trace


# The limits of the figure, as shuffleBufferModel.js turns away an input it could not draw truthfully, in the model's
# order. The node suite checks the model's reasons; these keys say which limit an input breaks first.
PREFIX = "these tickets cannot be drawn truthfully: "
FIELDS = ["files", "size", "batch", "seed", "draws", "practiceDraws"]
DRAW_FIELDS = ["spots", "order"]
LABELS = 3
BATCH_MIN = 3
BATCH_MAX = 4
SIZE_MIN = 3
NAME_MAX = 10
LINES_MAX = 3
PACE = 60
SAFE = 2 ** 53 - 1
LESSON_NAMES = ["billing", "outage", "refund"]
TICKET = re.compile(r"[a-z][1-9]")
WORD = re.compile(rf"[a-z]{{2,{NAME_MAX}}}")
DURATION = {"intro": 4.6, "fill": 3.4, "first": 4.6, "second": 4.2, "rest": 4.8, "drain": 3.8, "result": 4.2, "limit": 4.2, "practice": 4.2}
LIMITS = ["fields", "batch", "files", "file length", "tickets", "labels", "size", "seed", "lesson names", "names", "draws", "spots",
          "order", "practice draws", "reach", "lines", "practice", "captions pace"]
FURTHER_CAPTIONS = [
    [
        "3 files of 4 tickets, read one after another: c is card, l is loan, f is fraud. As shipped, a batch is the next 4 tickets of the stream, so every batch holds one label.",
        "The buffer takes the first 5 tickets, and hands out nothing yet.",
        "The next ticket, l2, arrives. A spot is drawn at random: spot 1. The ticket in it, c2, goes out, and l2 takes its place.",
        "l3 arrives, and spot 4 is drawn: l1 goes out, and l3 takes its place.",
        "And so on: one ticket out for every ticket in, until the stream ends. c1 has been in the buffer since the start: its spot was never drawn.",
        "The stream has ended. What is left in the buffer is shuffled and handed out: f1, f4, f2, c1, f3.",
        "The batches now hold 2, 3, and 2 labels. 0 of 3 hold one label only, where it was 3 of 3.",
        "But no ticket came out more than 4 places early, because the buffer holds 5. The first batch has no fraud ticket: none was within reach yet. A buffer mixes neighbors, and no more.",
        "Practice variation: read the files in turn, c1 l1 f1 and so on. Through the same buffer, every batch then holds all 3 labels.",
    ],
    [
        "3 files of 3 tickets, read one after another: n is network, p is plan, d is device. As shipped, a batch is the next 3 tickets of the stream, so every batch holds one label.",
        "The buffer takes the first 4 tickets, and hands out nothing yet.",
        "The next ticket, p2, arrives. A spot is drawn at random: spot 0. The ticket in it, n1, goes out, and p2 takes its place.",
        "p3 arrives, and spot 0 is drawn again, so p2 goes out one place after it came in. A ticket can leave at once, or stay for a long time.",
        "And so on: one ticket out for every ticket in, until the stream ends. p1 has been in the buffer since the start: its spot was never drawn.",
        "The stream has ended. What is left in the buffer is shuffled and handed out: p1, d1, d3, d2.",
        "The batches now hold 2, 2, and 1 labels. 1 of 3 holds one label only, where it was 3 of 3.",
        "But no ticket came out more than 3 places early, because the buffer holds 4. The first batch has no device ticket: none was within reach yet. A buffer mixes neighbors, and no more.",
        "Practice variation: read the files in turn, n1 p1 d1 and so on. Through the same buffer, every batch then holds all 3 labels.",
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


def within(value, least, most):
    """A whole number from least to most that JavaScript holds exactly, as Number.isSafeInteger says."""
    return is_int(value) and -SAFE <= value <= SAFE and least <= value <= most


def keyed(value, keys):
    return isinstance(value, dict) and len(value) == len(keys) and all(key in value for key in keys)


def same(one, two):
    """The same list of whole numbers, compared as JavaScript's === compares them: true is not 1."""
    return isinstance(two, list) and len(one) == len(two) and all(is_int(other) and value == other for value, other in zip(one, two))


def key_of(trace):
    """The labels of the files, in their order, as the key shows them: a letter and its name, the lesson's or the input's."""
    names = trace.get("names", LESSON_NAMES)
    return [(entry["labels"][0], names[index]) for index, entry in enumerate(trace["plain"]["batches"])]


def captions_of(trace):
    """The nine captions the model writes from a trace, each with its step and the seconds it lasts."""
    size, batch, plain, buffered, practice = trace["size"], trace["batch"], trace["plain"], trace["buffered"], trace["practice"]
    one, two = buffered["steps"][:2]
    kept = [ticket for ticket in buffered["held"] if ticket in plain["tickets"][:size]]
    counts = [len(entry["labels"]) for entry in buffered["batches"]]
    key = key_of(trace)
    last_letter, last_name = key[-1]
    single = buffered["single"]
    every = all(len(entry["labels"]) == len(plain["batches"]) for entry in practice["batches"])
    texts = [
        ("intro", f"{len(plain['batches'])} files of {batch} tickets, read one after another: {', '.join(f'{letter} is {name}' for letter, name in key)}. "
                  f"As shipped, a batch is the next {batch} tickets of the stream, so every batch holds one label."),
        ("fill", f"The buffer takes the first {size} tickets, and hands out nothing yet."),
        ("first", f"The next ticket, {one['in']}, arrives. A spot is drawn at random: spot {one['spot']}. The ticket in it, {one['out']}, goes out, and {one['in']} takes its place."),
        ("second", f"{two['in']} arrives, and spot {two['spot']} is drawn again, so {two['out']} goes out one place after it came in. A ticket can leave at once, or stay for a long time."
                   if two["out"] == one["in"] else f"{two['in']} arrives, and spot {two['spot']} is drawn: {two['out']} goes out, and {two['in']} takes its place."),
        ("rest", "And so on: one ticket out for every ticket in, until the stream ends." + (f" {kept[0]} has been in the buffer since the start: its spot was never drawn." if kept else "")),
        ("drain", f"The stream has ended. What is left in the buffer is shuffled and handed out: {', '.join(buffered['last'])}."),
        ("result", f"The batches now hold {', '.join(str(count) for count in counts[:-1])}, and {counts[-1]} labels. "
                   f"{single} of {len(counts)} {'holds' if single == 1 else 'hold'} one label only, where it was {plain['single']} of {len(counts)}."),
        ("limit", f"But no ticket came out more than {trace['early']} places early, because the buffer holds {size}."
                  + ("" if last_letter in buffered["batches"][0]["labels"] else f" The first batch has no {last_name} ticket: none was within reach yet.")
                  + " A buffer mixes neighbors, and no more."),
        ("practice", f"Practice variation: read the files in turn, {' '.join(practice['plain'][:3])} and so on. Through the same buffer, "
                     + (f"every batch then holds all {len(plain['batches'])} labels." if every else f"{practice['single']} of {len(practice['batches'])} batches hold one label only.")),
    ]
    return [(kind, DURATION[kind], caption) for kind, caption in texts]


def first_broken(data):
    """The key of the first limit an input breaks, in the model's order, or None when the figure draws it."""
    if not (keyed(data, FIELDS) or keyed(data, FIELDS + ["names"])):
        return "fields"
    data = normalized(data)
    files, size, batch, seed, draws, practice_draws = (data[key] for key in FIELDS)
    if not within(batch, BATCH_MIN, BATCH_MAX):
        return "batch"
    if not (isinstance(files, list) and len(files) == LABELS and all(isinstance(file, list) for file in files)):
        return "files"
    if any(len(file) != batch for file in files):
        return "file length"
    if not all(all(isinstance(ticket, str) and TICKET.fullmatch(ticket) and ticket == f"{file[0][0]}{place + 1}" for place, ticket in enumerate(file)) for file in files):
        return "tickets"
    letters = [file[0][0] for file in files]
    if len(set(letters)) != LABELS:
        return "labels"
    if not within(size, SIZE_MIN, batch + 1):
        return "size"
    if not within(seed, 0, SAFE):
        return "seed"
    if "names" not in data:
        if letters != ["b", "o", "r"]:
            return "lesson names"
    elif not (isinstance(data["names"], list) and len(data["names"]) == LABELS
              and all(isinstance(name, str) and WORD.fullmatch(name) and name[0] == letter for name, letter in zip(data["names"], letters))):
        return "names"
    if not keyed(draws, DRAW_FIELDS):
        return "draws"
    spots, order = draws["spots"], draws["order"]
    if not (isinstance(spots, list) and len(spots) == LABELS * batch - size and all(within(spot, 0, size - 1) for spot in spots)):
        return "spots"
    if not (isinstance(order, list) and len(order) == size and all(within(index, 0, size - 1) for index in order) and len(set(order)) == size):
        return "order"
    if not (keyed(practice_draws, DRAW_FIELDS) and same(spots, practice_draws["spots"]) and same(order, practice_draws["order"])):
        return "practice draws"
    trace = replayed_trace(data)
    if trace["early"] != size - 1:
        return "reach"
    plain, mixed = trace["plain"]["tickets"], trace["buffered"]["mixed"]
    if sum(1 for place, ticket in enumerate(mixed) if plain.index(ticket) - place == trace["early"]) > LINES_MAX:
        return "lines"
    if any(len(entry["labels"]) < LABELS for entry in trace["practice"]["batches"]):
        return "practice"
    if any(len(caption) / seconds > PACE for _, seconds, caption in captions_of(trace)):
        return "captions pace"
    return None


def limits_broken(data):
    """The key of the first limit an input breaks, which the model refuses it at, in a list; empty when it is drawn."""
    key = first_broken(data)
    return [key] if key else []


GONE = "@gone@"
# Inputs at the edges of the limits: the same list, under the same names, as the node suite's. Each is the lesson's
# input, the bank's or the telecom's with changes, a path and a value each (GONE takes the name away), or a whole
# input; the draws of other seeds are those of the real generator. Each is drawn (key None), or refused at the
# first limit it breaks.
LIMIT_CASES = json.loads("""[
  {"name": "the lesson's tickets", "base": "lesson", "changes": [], "key": null},
  {"name": "the lesson's tickets with every number written with a decimal point", "base": null, "changes": [], "input": {"files": [["b1", "b2", "b3", "b4"], ["o1", "o2", "o3", "o4"], ["r1", "r2", "r3", "r4"]], "size": 4.0, "batch": 4.0, "seed": 0.0, "draws": {"spots": [3.0, 3.0, 0.0, 2.0, 3.0, 3.0, 2.0, 3.0], "order": [1.0, 0.0, 3.0, 2.0]}, "practiceDraws": {"spots": [3.0, 3.0, 0.0, 2.0, 3.0, 3.0, 2.0, 3.0], "order": [1.0, 0.0, 3.0, 2.0]}}, "key": null},
  {"name": "the lesson's tickets with the lesson's names written out", "base": "lesson", "changes": [[["names"], ["billing", "outage", "refund"]]], "key": null},
  {"name": "no input at all", "base": null, "changes": [], "input": null, "key": "fields"},
  {"name": "a list in place of the input", "base": null, "changes": [], "input": [], "key": "fields"},
  {"name": "an input without its seed", "base": "lesson", "changes": [[["seed"], "@gone@"]], "key": "fields"},
  {"name": "an input with a note besides", "base": "lesson", "changes": [[["note"], "exported by label"]], "key": "fields"},
  {"name": "an input with names and a note besides", "base": "lesson", "changes": [[["names"], ["billing", "outage", "refund"]], [["note"], "exported by label"]], "key": "fields"},
  {"name": "an input with a note in place of its practice draws", "base": "lesson", "changes": [[["practiceDraws"], "@gone@"], [["note"], {"spots": [3, 3, 0, 2, 3, 3, 2, 3], "order": [1, 0, 3, 2]}]], "key": "fields"},
  {"name": "a batch of 2", "base": "lesson", "changes": [[["batch"], 2]], "key": "batch"},
  {"name": "a batch of 5", "base": "lesson", "changes": [[["batch"], 5]], "key": "batch"},
  {"name": "a batch written as text", "base": "lesson", "changes": [[["batch"], "4"]], "key": "batch"},
  {"name": "a batch of true", "base": "lesson", "changes": [[["batch"], true]], "key": "batch"},
  {"name": "a batch of 3.5", "base": "lesson", "changes": [[["batch"], 3.5]], "key": "batch"},
  {"name": "no batch, a null in its place", "base": "lesson", "changes": [[["batch"], null]], "key": "batch"},
  {"name": "two files", "base": "lesson", "changes": [[["files"], [["b1", "b2", "b3", "b4"], ["o1", "o2", "o3", "o4"]]]], "key": "files"},
  {"name": "four files", "base": "lesson", "changes": [[["files"], [["b1", "b2", "b3", "b4"], ["o1", "o2", "o3", "o4"], ["r1", "r2", "r3", "r4"], ["x1", "x2", "x3", "x4"]]]], "key": "files"},
  {"name": "a file written as text", "base": "lesson", "changes": [[["files", 1], "o1 o2 o3 o4"]], "key": "files"},
  {"name": "files written as a record", "base": "lesson", "changes": [[["files"], {"b": ["b1", "b2", "b3", "b4"]}]], "key": "files"},
  {"name": "a file of 3 tickets with batches of 4", "base": "lesson", "changes": [[["files", 1], ["o1", "o2", "o3"]]], "key": "file length"},
  {"name": "a file of 5 tickets with batches of 4", "base": "lesson", "changes": [[["files", 1], ["o1", "o2", "o3", "o4", "o5"]]], "key": "file length"},
  {"name": "a ticket numbered from 0", "base": "lesson", "changes": [[["files", 0], ["b0", "b1", "b2", "b3"]]], "key": "tickets"},
  {"name": "tickets out of their order", "base": "lesson", "changes": [[["files", 0], ["b2", "b1", "b3", "b4"]]], "key": "tickets"},
  {"name": "a ticket of another label in a file", "base": "lesson", "changes": [[["files", 0], ["b1", "b2", "o3", "b4"]]], "key": "tickets"},
  {"name": "tickets of capital letters", "base": "lesson", "changes": [[["files", 0], ["B1", "B2", "B3", "B4"]]], "key": "tickets"},
  {"name": "a ticket that is a number", "base": "lesson", "changes": [[["files", 0], [1, "b2", "b3", "b4"]]], "key": "tickets"},
  {"name": "tickets of two letters", "base": "lesson", "changes": [[["files", 0], ["bb1", "bb2", "bb3", "bb4"]]], "key": "tickets"},
  {"name": "a ticket with a space after it", "base": "lesson", "changes": [[["files", 2], ["r1", "r2", "r3", "r4 "]]], "key": "tickets"},
  {"name": "tickets of an accented letter", "base": "lesson", "changes": [[["files", 0], ["é1", "é2", "é3", "é4"]]], "key": "tickets"},
  {"name": "two files of the same label", "base": "lesson", "changes": [[["files", 2], ["o1", "o2", "o3", "o4"]]], "key": "labels"},
  {"name": "the bank's files with the first label twice", "base": "bank", "changes": [[["files", 2], ["c1", "c2", "c3", "c4"]]], "key": "labels"},
  {"name": "a buffer of 2", "base": "lesson", "changes": [[["size"], 2]], "key": "size"},
  {"name": "a buffer of 0", "base": "lesson", "changes": [[["size"], 0]], "key": "size"},
  {"name": "a buffer of 6 for batches of 4", "base": "lesson", "changes": [[["size"], 6]], "key": "size"},
  {"name": "a buffer of 5 for batches of 3", "base": "telecom", "changes": [[["size"], 5]], "key": "size"},
  {"name": "a buffer written as text", "base": "lesson", "changes": [[["size"], "4"]], "key": "size"},
  {"name": "a buffer of 3 for batches of 4, with the draws of the seed 4", "base": "lesson", "changes": [[["files"], [["b1", "b2", "b3", "b4"], ["o1", "o2", "o3", "o4"], ["r1", "r2", "r3", "r4"]]], [["size"], 3], [["batch"], 4], [["seed"], 4], [["draws"], {"spots": [0, 1, 0, 2, 1, 1, 0, 0, 0], "order": [2, 1, 0]}], [["practiceDraws"], {"spots": [0, 1, 0, 2, 1, 1, 0, 0, 0], "order": [2, 1, 0]}]], "key": null},
  {"name": "a buffer of 3 for batches of 3, with the draws of the seed 3", "base": "lesson", "changes": [[["files"], [["b1", "b2", "b3"], ["o1", "o2", "o3"], ["r1", "r2", "r3"]]], [["size"], 3], [["batch"], 3], [["seed"], 3], [["draws"], {"spots": [0, 2, 2, 0, 1, 2], "order": [2, 0, 1]}], [["practiceDraws"], {"spots": [0, 2, 2, 0, 1, 2], "order": [2, 0, 1]}]], "key": null},
  {"name": "a buffer of 3 that leaves every batch one label, with the draws of the seed 20", "base": "lesson", "changes": [[["files"], [["b1", "b2", "b3", "b4"], ["o1", "o2", "o3", "o4"], ["r1", "r2", "r3", "r4"]]], [["size"], 3], [["batch"], 4], [["seed"], 20], [["draws"], {"spots": [2, 2, 0, 1, 2, 2, 0, 1, 2], "order": [1, 2, 0]}], [["practiceDraws"], {"spots": [2, 2, 0, 1, 2, 2, 0, 1, 2], "order": [1, 2, 0]}]], "key": null},
  {"name": "a seed of -1", "base": "lesson", "changes": [[["seed"], -1]], "key": "seed"},
  {"name": "a seed of 2 to the 53", "base": "lesson", "changes": [[["seed"], 9007199254740992]], "key": "seed"},
  {"name": "the largest seed JavaScript holds exactly", "base": "lesson", "changes": [[["seed"], 9007199254740991]], "key": null},
  {"name": "a seed written as text", "base": "lesson", "changes": [[["seed"], "0"]], "key": "seed"},
  {"name": "a seed of 0.5", "base": "lesson", "changes": [[["seed"], 0.5]], "key": "seed"},
  {"name": "the bank's files without names", "base": "bank", "changes": [[["names"], "@gone@"]], "key": "lesson names"},
  {"name": "the lesson's files in another order, without names", "base": "lesson", "changes": [[["files"], [["o1", "o2", "o3", "o4"], ["b1", "b2", "b3", "b4"], ["r1", "r2", "r3", "r4"]]]], "key": "lesson names"},
  {"name": "names written as text", "base": "bank", "changes": [[["names"], "card loan fraud"]], "key": "names"},
  {"name": "names written as a text of three letters", "base": "bank", "changes": [[["names"], "clf"]], "key": "names"},
  {"name": "two names", "base": "bank", "changes": [[["names"], ["card", "loan"]]], "key": "names"},
  {"name": "four names", "base": "bank", "changes": [[["names"], ["card", "loan", "fraud", "fee"]]], "key": "names"},
  {"name": "a name of 11 letters", "base": "bank", "changes": [[["names"], ["cardholders", "loan", "fraud"]]], "key": "names"},
  {"name": "a name of 10 letters", "base": "bank", "changes": [[["names"], ["cardholder", "loan", "fraud"]]], "key": null},
  {"name": "every name of 10 letters", "base": "bank", "changes": [[["names"], ["chargeback", "lienholder", "fraudulent"]]], "key": null},
  {"name": "a name of 1 letter", "base": "bank", "changes": [[["names"], ["c", "loan", "fraud"]]], "key": "names"},
  {"name": "a name of 2 letters", "base": "bank", "changes": [[["names"], ["cd", "loan", "fraud"]]], "key": null},
  {"name": "a name that starts with another letter", "base": "bank", "changes": [[["names"], ["debit", "loan", "fraud"]]], "key": "names"},
  {"name": "a capitalized name", "base": "bank", "changes": [[["names"], ["Card", "loan", "fraud"]]], "key": "names"},
  {"name": "a name with a capital inside", "base": "bank", "changes": [[["names"], ["cArd", "loan", "fraud"]]], "key": "names"},
  {"name": "a name of two words", "base": "bank", "changes": [[["names"], ["cash card", "loan", "fraud"]]], "key": "names"},
  {"name": "a name that is a number", "base": "bank", "changes": [[["names"], [7, "loan", "fraud"]]], "key": "names"},
  {"name": "a name that is null", "base": "bank", "changes": [[["names"], [null, "loan", "fraud"]]], "key": "names"},
  {"name": "the names in another order", "base": "bank", "changes": [[["names"], ["loan", "card", "fraud"]]], "key": "names"},
  {"name": "the lesson's names for the bank's files", "base": "bank", "changes": [[["names"], ["billing", "outage", "refund"]]], "key": "names"},
  {"name": "names at the end of the alphabet", "base": "lesson", "changes": [[["files"], [["x1", "x2", "x3", "x4"], ["y1", "y2", "y3", "y4"], ["z1", "z2", "z3", "z4"]]], [["names"], ["xray", "yield", "zone"]], [["size"], 4], [["batch"], 4], [["seed"], 0], [["draws"], {"spots": [3, 3, 0, 2, 3, 3, 2, 3], "order": [1, 0, 3, 2]}], [["practiceDraws"], {"spots": [3, 3, 0, 2, 3, 3, 2, 3], "order": [1, 0, 3, 2]}]], "key": null},
  {"name": "draws without an order", "base": "lesson", "changes": [[["draws", "order"], "@gone@"]], "key": "draws"},
  {"name": "draws written as a list", "base": "lesson", "changes": [[["draws"], [[3, 3, 0, 2, 3, 3, 2, 3], [1, 0, 3, 2]]]], "key": "draws"},
  {"name": "draws with a note besides", "base": "lesson", "changes": [[["draws", "note"], "seed 0"]], "key": "draws"},
  {"name": "one spot too few", "base": "lesson", "changes": [[["draws", "spots"], [3, 3, 0, 2, 3, 3, 2]], [["practiceDraws", "spots"], [3, 3, 0, 2, 3, 3, 2]]], "key": "spots"},
  {"name": "one spot too many", "base": "lesson", "changes": [[["draws", "spots"], [3, 3, 0, 2, 3, 3, 2, 3, 0]], [["practiceDraws", "spots"], [3, 3, 0, 2, 3, 3, 2, 3, 0]]], "key": "spots"},
  {"name": "a spot of 4 in a buffer of 4", "base": "lesson", "changes": [[["draws", "spots"], [4, 3, 0, 2, 3, 3, 2, 3]], [["practiceDraws", "spots"], [4, 3, 0, 2, 3, 3, 2, 3]]], "key": "spots"},
  {"name": "a spot of -1", "base": "lesson", "changes": [[["draws", "spots"], [-1, 3, 0, 2, 3, 3, 2, 3]], [["practiceDraws", "spots"], [-1, 3, 0, 2, 3, 3, 2, 3]]], "key": "spots"},
  {"name": "a spot written as text", "base": "lesson", "changes": [[["draws", "spots"], ["3", 3, 0, 2, 3, 3, 2, 3]]], "key": "spots"},
  {"name": "a spot of true", "base": "lesson", "changes": [[["draws", "spots"], [true, 3, 0, 2, 3, 3, 2, 3]]], "key": "spots"},
  {"name": "a spot of 1.5", "base": "lesson", "changes": [[["draws", "spots"], [1.5, 3, 0, 2, 3, 3, 2, 3]]], "key": "spots"},
  {"name": "an order with a spot twice", "base": "lesson", "changes": [[["draws", "order"], [1, 1, 3, 2]], [["practiceDraws", "order"], [1, 1, 3, 2]]], "key": "order"},
  {"name": "an order one short", "base": "lesson", "changes": [[["draws", "order"], [1, 0, 3]], [["practiceDraws", "order"], [1, 0, 3]]], "key": "order"},
  {"name": "an order with a spot of 4", "base": "lesson", "changes": [[["draws", "order"], [1, 0, 4, 2]], [["practiceDraws", "order"], [1, 0, 4, 2]]], "key": "order"},
  {"name": "an order of true and three spots", "base": "lesson", "changes": [[["draws", "order"], [true, 0, 3, 2]], [["practiceDraws", "order"], [true, 0, 3, 2]]], "key": "order"},
  {"name": "an order written as text", "base": "lesson", "changes": [[["draws", "order"], "1032"]], "key": "order"},
  {"name": "practice draws with other spots", "base": "lesson", "changes": [[["practiceDraws", "spots"], [0, 3, 0, 2, 3, 3, 2, 3]]], "key": "practice draws"},
  {"name": "practice draws with another order", "base": "lesson", "changes": [[["practiceDraws", "order"], [0, 1, 3, 2]]], "key": "practice draws"},
  {"name": "practice draws without an order", "base": "lesson", "changes": [[["practiceDraws", "order"], "@gone@"]], "key": "practice draws"},
  {"name": "practice draws with true where the draws have 1", "base": "lesson", "changes": [[["practiceDraws", "order"], [true, 0, 3, 2]]], "key": "practice draws"},
  {"name": "practice draws with a note besides", "base": "lesson", "changes": [[["practiceDraws", "note"], "seed 0"]], "key": "practice draws"},
  {"name": "practice draws written as a list", "base": "lesson", "changes": [[["practiceDraws"], [[3, 3, 0, 2, 3, 3, 2, 3], [1, 0, 3, 2]]]], "key": "practice draws"},
  {"name": "draws that hand the tickets out in the order they came", "base": "lesson", "changes": [[["draws"], {"spots": [0, 1, 2, 3, 0, 1, 2, 3], "order": [0, 1, 2, 3]}], [["practiceDraws"], {"spots": [0, 1, 2, 3, 0, 1, 2, 3], "order": [0, 1, 2, 3]}]], "key": "reach"},
  {"name": "the lesson's buffer with the seed 31, under which no ticket comes out 3 places early", "base": "lesson", "changes": [[["files"], [["b1", "b2", "b3", "b4"], ["o1", "o2", "o3", "o4"], ["r1", "r2", "r3", "r4"]]], [["size"], 4], [["batch"], 4], [["seed"], 31], [["draws"], {"spots": [0, 3, 0, 3, 1, 0, 1, 0], "order": [3, 0, 2, 1]}], [["practiceDraws"], {"spots": [0, 3, 0, 3, 1, 0, 1, 0], "order": [3, 0, 2, 1]}]], "key": "reach"},
  {"name": "the lesson's buffer with the seed 2, under which four tickets come out 3 places early", "base": "lesson", "changes": [[["files"], [["b1", "b2", "b3", "b4"], ["o1", "o2", "o3", "o4"], ["r1", "r2", "r3", "r4"]]], [["size"], 4], [["batch"], 4], [["seed"], 2], [["draws"], {"spots": [0, 0, 0, 2, 1, 2, 2, 1], "order": [1, 3, 2, 0]}], [["practiceDraws"], {"spots": [0, 0, 0, 2, 1, 2, 2, 1], "order": [1, 3, 2, 0]}]], "key": "lines"},
  {"name": "the lesson's buffer with the seed 4, under which a batch of the practice lacks a label", "base": "lesson", "changes": [[["files"], [["b1", "b2", "b3", "b4"], ["o1", "o2", "o3", "o4"], ["r1", "r2", "r3", "r4"]]], [["size"], 4], [["batch"], 4], [["seed"], 4], [["draws"], {"spots": [1, 2, 0, 3, 3, 1, 0, 0], "order": [3, 2, 1, 0]}], [["practiceDraws"], {"spots": [1, 2, 0, 3, 3, 1, 0, 0], "order": [3, 2, 1, 0]}]], "key": "practice"},
  {"name": "the bank's tickets", "base": "bank", "changes": [], "key": null},
  {"name": "the telecom's tickets", "base": "telecom", "changes": [], "key": null},
  {"name": "the telecom's tickets with the draws of the seed 0", "base": "telecom", "changes": [[["seed"], 0], [["draws"], {"spots": [3, 3, 0, 2, 3], "order": [0, 2, 1, 3]}], [["practiceDraws"], {"spots": [3, 3, 0, 2, 3], "order": [0, 2, 1, 3]}]], "key": "practice"}
]""")


def input_of(case):
    """The input of an edge case: its base with its changes made, or its whole input."""
    if case["base"] is None:
        return copy.deepcopy(case["input"])
    lesson = json.loads((FIXTURES / "tickets.json").read_text(encoding="utf-8"))
    bank, telecom = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
    data = copy.deepcopy({"lesson": lesson, "bank": bank, "telecom": telecom}[case["base"]])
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


class FurtherInputs(unittest.TestCase):
    """After each rest the figure replays two further inputs, and turns away any input it could not draw truthfully.
    These pin both further inputs to the lesson's functions and the real generator, and the limits to their edges."""

    def claims_hold(self, data, trace, what):
        """What the captions say of an input, checked against its tickets and draws worked another way
        (lesson_support): each file is a batch of tickets of one label, so as shipped every batch holds one label; the
        buffer replayed as lists cut and joined gives the order of the trace; the second spot is drawn again exactly
        when the ticket that came in first goes out next; a ticket kept from the start stood in a spot never drawn; a
        ticket comes out at most one place fewer early than the buffer holds, and some do, at most three; the first
        batch has no ticket of the last label, none of which was within reach; and the files read in turn, through the
        same buffer, give batches that each hold every label."""
        data = normalized(data)
        files, size, batch, draws = data["files"], data["size"], data["batch"], data["draws"]
        tickets = [ticket for file in files for ticket in file]
        letters = [file[0][0] for file in files]
        self.assertTrue(all(len(file) == batch and {ticket[0] for ticket in file} == {file[0][0]} for file in files) and len(set(letters)) == 3, what)
        self.assertEqual(trace["plain"]["single"], 3, f"{what}: as shipped every batch holds one label")
        mixed = replayed(tickets, size, draws["spots"], draws["order"])
        self.assertEqual(trace["buffered"]["mixed"], mixed, f"{what}: the buffer replayed another way")
        self.assertEqual(sorted(mixed), sorted(tickets), f"{what}: every ticket comes out exactly once")
        one, two = trace["buffered"]["steps"][:2]
        self.assertEqual(two["out"] == one["in"], draws["spots"][1] == draws["spots"][0], f"{what}: the spot is drawn again exactly when the ticket that came in goes out next")
        kept = [ticket for ticket in trace["buffered"]["held"] if tickets.index(ticket) < size]
        for ticket in kept:
            self.assertNotIn(tickets.index(ticket), draws["spots"], f"{what}: {ticket} stood in a spot never drawn")
        early = [tickets.index(ticket) - place for place, ticket in enumerate(mixed)]
        self.assertEqual((max(early), trace["early"]), (size - 1, size - 1), f"{what}: a ticket comes out {size - 1} places early, the most a buffer of {size} allows")
        self.assertTrue(1 <= early.count(size - 1) <= 3, f"{what}: {early.count(size - 1)} tickets come out that early")
        self.assertNotIn(letters[2], labels_of(mixed[:batch]), f"{what}: the first batch has no ticket of the last label")
        self.assertLess(size + batch - 2, 2 * batch, f"{what}: none was within reach: the first batch is drawn from the first {size + batch - 1} tickets")
        practice = replayed(in_turn(files), size, draws["spots"], draws["order"])
        self.assertEqual(trace["practice"]["mixed"], practice, f"{what}: the practice, replayed another way")
        self.assertTrue(all(labels_of(group) == set(letters) for group in batches(practice, batch)), f"{what}: read in turn, every batch holds every label")

    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        """After each rest the figure replays two further inputs (alternate-inputs.json): the tickets of a bank, three
        files of four card, loan and fraud tickets through a buffer of five, and the tickets of a telecom, three files
        of three network, plan and device tickets through a buffer of four, each with the draws of its seed. Each trace
        (alternate-traces.json) is what the real functions give with the input's files, buffer, batch and seed; the
        draws the animation replays are what the real generator draws for that seed; and the captions say what was
        found."""
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        traces = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))
        self.assertEqual(len(inputs), 2)
        self.assertEqual([derive_trace(data) for data in inputs], traces)
        for data in inputs:
            self.assertEqual(data["files"], [[f"{name[0]}{place}" for place in range(1, data["batch"] + 1)] for name in data["names"]])
            self.assertEqual(data["draws"], draws_of(list(in_order(data["files"])), data["size"], data["seed"]), "the draws of the seed, from the real generator")
            self.assertEqual(data["practiceDraws"], draws_of(list(practice_answer.interleaved(data["files"])), data["size"], data["seed"]))
            self.assertEqual(data["practiceDraws"], data["draws"], "the same seed draws the same spots, whatever the tickets are")
        own = json.loads((FIXTURES / "tickets.json").read_text(encoding="utf-8"))
        self.assertEqual(derive_trace(own), derive_trace(), "the lesson's own tickets are traced as before")
        for data, trace in zip([own, *inputs], [derive_trace(), *traces]):
            self.assertEqual(replayed_trace(data), trace, "replaying the draws the input holds is the real run")
            self.assertEqual(limits_broken(data), [])
            self.claims_hold(data, trace, " ".join(trace["plain"]["tickets"][:2]))
        self.assertEqual([(data["size"], data["batch"], data["seed"], trace["buffered"]["mixed"], [len(group["labels"]) for group in trace["buffered"]["batches"]],
                           trace["buffered"]["single"], trace["early"], trace["names"]) for data, trace in zip(inputs, traces)],
                         [(5, 4, 3, "c2 l1 l3 l2 c3 l4 c4 f1 f4 f2 c1 f3".split(), [2, 3, 2], 0, 4, ["card", "loan", "fraud"]),
                          (4, 3, 2, "n1 p2 p3 n3 n2 p1 d1 d3 d2".split(), [2, 2, 1], 1, 3, ["network", "plan", "device"])])
        self.assertEqual([[caption for _, _, caption in captions_of(trace)] for trace in traces], FURTHER_CAPTIONS)
        self.assertEqual(captions_of(derive_trace())[7][2], "But no ticket came out more than 3 places early, because the buffer holds 4. "
                                                            "The first batch has no refund ticket: none was within reach yet. A buffer mixes neighbors, and no more.",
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
        self.assertEqual((len(cases), len({name for name, _, _ in cases})), (92, 92))
        for name, data, keys in cases:
            with self.subTest(name):
                self.assertEqual(limits_broken(data), keys)
        drawn = {name: data for name, data, keys in cases if not keys}
        self.assertEqual(len(drawn), 13)
        self.assertEqual({keys[0] for _, _, keys in cases if keys}, set(LIMITS) - {"captions pace"}, "every limit but one refuses an input first")
        # Numbers written 4.0 are the lesson's, as JavaScript reads them.
        self.assertEqual(replayed_trace(normalized(drawn["the lesson's tickets with every number written with a decimal point"])), derive_trace())
        # Where the two languages part, the limits refuse the input in both: Python's True is the number 1 and equal to
        # it, so [True, 0, 3, 2] holds each spot once, but true is no number in JavaScript, and true === 1 is false.
        self.assertEqual((True == 1, isinstance(True, int), sorted([True, 0, 3, 2]) == [0, 1, 2, 3], [True, 0, 3, 2] == [1, 0, 3, 2]), (True, True, True, True))
        by_name = {name: data for name, data, _ in cases}
        for name in ("an order of true and three spots", "practice draws with true where the draws have 1", "a spot of true", "a batch of true"):
            self.assertEqual(len(limits_broken(by_name[name])), 1, name)
        for name, data in drawn.items():
            with self.subTest(name):
                self.claims_hold(data, replayed_trace(normalized(data)), name)

    def test_the_limit_that_stands_behind_the_others_refuses_nothing_they_let_through(self):
        """The model checks that no caption is read faster than 60 characters a second, and that cannot refuse an input
        the other limits let through. What a caption writes besides the lesson's words is a count of tickets, of a
        buffer, of a spot or of labels, one digit each; tickets of two characters, at most five of them in a row as a
        buffer of five hands out what is left; and the names of the labels, of at most ten letters each. With each at
        its widest, a buffer of five that keeps a ticket from the start, draws a spot again and leaves one batch one
        label, the captions would be read at no more than 43.81 characters a second, the limit's the fastest, then the
        intro's at 40.22."""
        files = [[f"{letter}{place}" for place in range(1, 5)] for letter in "aku"]
        tickets = [ticket for file in files for ticket in file]
        widest = {"size": 5, "batch": 4, "names": ["abcdefghij", "klmnopqrst", "uvwxyzabcd"],
                  "plain": {"tickets": tickets, "batches": [{"tickets": file, "labels": [file[0][0]]} for file in files], "single": 3},
                  "buffered": {"steps": [{"spot": 4, "out": "k1", "in": "k2"}, {"spot": 4, "out": "k2", "in": "k3"}], "held": ["a1", "a2", "a3", "a4", "k4"],
                               "last": ["a1", "a2", "a3", "a4", "k4"], "batches": [{"labels": ["a", "k"]}, {"labels": ["a", "k", "u"]}, {"labels": ["u"]}], "single": 1},
                  "early": 4, "practice": {"plain": ["a1", "k1", "u1"], "batches": [{"labels": ["a", "k", "u"]}] * 3, "single": 0}}
        paces = {kind: len(caption) / seconds for kind, seconds, caption in captions_of(widest)}
        self.assertEqual(max(paces, key=paces.get), "limit")
        self.assertEqual((round(paces["limit"], 2), round(paces["intro"], 2)), (43.81, 40.22))
        self.assertLess(max(paces.values()), PACE)
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        for name, data in [*[(" ".join(data["names"]), data) for data in inputs], *[(name, data) for name, data, keys in limit_cases() if not keys]]:
            trace = replayed_trace(normalized(data))
            self.assertTrue(trace["size"] <= 5 and all(len(ticket) == 2 for ticket in trace["plain"]["tickets"]) and all(len(name_) <= 10 for name_ in trace.get("names", [])), name)
            for kind, seconds, caption in captions_of(trace):
                self.assertLessEqual(len(caption) / seconds, paces[kind] + 1e-9, f"{name}, {kind}")


if __name__ == "__main__":
    unittest.main()
