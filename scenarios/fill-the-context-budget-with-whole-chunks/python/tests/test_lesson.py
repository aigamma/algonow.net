"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every packing is compared
with one made another way, with running totals for the worked example and by
a recursion for the practice variation (lesson_support.py). The seeded
property checks and the measurement of what shipped live beside this file in
test_measurements.py."""
import copy
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, left_of_another_way, pack_another_way, pack_skipping_another_way, run_alone, run_source_alone
from context_budget import practice_answer, starter
from context_budget.solution import CHUNKS, INSTRUCTIONS, LIMIT, QUESTION, build, left_of, pack, prompt_shipped, size

SIZES = [8, 17, 22, 9, 14, 5, 7]
ROOM = 45


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_instructions_five_chunks_and_a_question(self):
        self.assertEqual([size(INSTRUCTIONS)] + [size(chunk) for chunk in CHUNKS] + [size(QUESTION)], SIZES)
        self.assertEqual([LIMIT, len(CHUNKS), sum(SIZES), LIMIT - SIZES[0] - SIZES[-1]], [60, 5, 82, ROOM], "all the parts have 82 tokens, and the chunks have room for 45")
        self.assertEqual([INSTRUCTIONS, QUESTION], ["Answer the question from the notes below only.", "How do I get my money back?"])
        self.assertEqual(len(set(CHUNKS)), 5, "no two chunks are the same text")

    def test_break_leaves_a_loop_and_plus_equals_adds_to_the_list_itself(self):
        words = ["a", "b"]
        same = words
        words += "c d".split()
        new = ["x"] + words + ["y"]
        seen = []
        for number in [3, 9, 4, 1]:
            if number > 5:
                break
            seen.append(number)
        self.assertEqual([same, new, words, seen, " ".join(words[:3]), "\n".join(["one", "two"]).split("\n"), max(0, min(14, 60 - 56)), max(0, min(5, 60 - 70)), "c" in words, "a b?".endswith("b?")],
                         [["a", "b", "c", "d"], ["x", "a", "b", "c", "d", "y"], ["a", "b", "c", "d"], [3], "a b c", ["one", "two"], 4, 0, True, True],
                         "+= adds to the list itself, and + makes a new one; break leaves the loop at the first number that is too large")
        rows = []
        for name, tokens, stays in zip(["a", "b"], [5, 7], [5, 0]):
            rows.append(f"{name:<3}{tokens:<4}{stays}")
        self.assertEqual(rows, ["a  5   5", "b  7   0"])

    def test_size_counts_the_words_of_a_text(self):
        self.assertEqual([size("How do I get my money back?"), size(""), size("  two   words "), size("one\ntwo three")], [7, 0, 2, 3])

    def test_what_shipped_cuts_the_prompt_wherever_the_limit_falls(self):
        shipped = prompt_shipped(INSTRUCTIONS, CHUNKS, QUESTION, LIMIT)
        everything = " ".join([INSTRUCTIONS] + CHUNKS + [QUESTION]).split()
        self.assertEqual([shipped.split(), size(shipped)], [everything[:LIMIT], LIMIT])
        self.assertTrue(shipped.endswith("gift cards and vouchers. A yearly plan can") and QUESTION not in shipped and CHUNKS[2] in shipped and CHUNKS[3] not in shipped,
                        "the fourth chunk is cut after four words, and the question is gone")
        self.assertEqual([left_of(SIZES, LIMIT), prompt_shipped(INSTRUCTIONS, CHUNKS, QUESTION, 200) == " ".join(everything), prompt_shipped(INSTRUCTIONS, CHUNKS, QUESTION, 0)], [[8, 17, 22, 9, 4, 0, 0], True, ""])
        self.assertEqual(prompt_shipped("a b", ["c d", "e"], "f g", 4), "a b c d")

    def test_left_of_says_what_a_cut_leaves_of_each_part(self):
        for limit in range(0, 91):
            stay = left_of(SIZES, limit)
            self.assertEqual(stay, left_of_another_way(SIZES, limit), limit)
            self.assertEqual(sum(stay), min(limit, sum(SIZES)))
            self.assertTrue(sum(1 for one, whole in zip(stay, SIZES) if 0 < one < whole) <= 1, "at most one part is cut in the middle")
        self.assertEqual([left_of(SIZES, 82), left_of(SIZES, 75), left_of([], 10), left_of([3, 0, 4], 5), left_of([3, 4], -2)], [SIZES, [8, 17, 22, 9, 14, 5, 0], [], [3, 0, 2], [0, 0]])

    def test_pack_keeps_whole_chunks_in_the_order_of_their_rank_and_stops_at_the_first_that_does_not_fit(self):
        self.assertEqual([pack(CHUNKS, ROOM), pack(CHUNKS, 39), pack(CHUNKS, 38), pack(CHUNKS, 17), pack(CHUNKS, 16), pack(CHUNKS, 0), pack(CHUNKS, 500), pack([], 45)],
                         [CHUNKS[:2], CHUNKS[:2], CHUNKS[:1], CHUNKS[:1], [], [], CHUNKS, []], "a chunk that fills the room exactly fits, and one token less of room does not hold it")
        for room in range(0, 91):
            kept = pack(CHUNKS, room)
            self.assertEqual(kept, pack_another_way(CHUNKS, room), room)
            self.assertEqual(kept, CHUNKS[:len(kept)], "what is kept is the best chunks, with none left out between them")
            self.assertTrue(sum(size(chunk) for chunk in kept) <= room)
        self.assertEqual([pack(["a b c d e f g", "h", "i j"], 5), pack(["h", "a b c d e f g", "i j"], 5)], [[], ["h"]], "a chunk that does not fit stops the packing, also when the ones after it would fit")

    def test_build_sets_the_room_of_the_instructions_and_of_the_question_aside_first(self):
        prompt, kept = build(INSTRUCTIONS, CHUNKS, QUESTION, LIMIT)
        self.assertEqual([prompt, kept, size(prompt)], ["\n".join([INSTRUCTIONS, CHUNKS[0], CHUNKS[1], QUESTION]), CHUNKS[:2], 54])
        self.assertTrue(prompt.startswith(INSTRUCTIONS) and prompt.endswith(QUESTION))
        self.assertEqual([build(INSTRUCTIONS, CHUNKS, QUESTION, 200)[1], build(INSTRUCTIONS, CHUNKS, QUESTION, 15), build(INSTRUCTIONS, CHUNKS, QUESTION, 32)[1], build(INSTRUCTIONS, CHUNKS, QUESTION, 31)[1]],
                         [CHUNKS, (INSTRUCTIONS + "\n" + QUESTION, []), CHUNKS[:1], []], "with room for nothing but the instructions and the question, the prompt is those two")
        for limit in range(15, 100):
            prompt, kept = build(INSTRUCTIONS, CHUNKS, QUESTION, limit)
            self.assertEqual([prompt.split("\n"), size(prompt) <= limit], [[INSTRUCTIONS] + kept + [QUESTION], True], "every line of the prompt is a whole part")

    def test_a_limit_that_cannot_hold_the_instructions_and_the_question_is_refused(self):
        for limit in (14, 7, 0, -3):
            with self.assertRaises(ValueError) as caught:
                build(INSTRUCTIONS, CHUNKS, QUESTION, limit)
            self.assertEqual(str(caught.exception), f"the instructions and the question need 15 tokens, and the limit is {limit}")

    def test_the_rule_has_its_limits(self):
        kept = pack(CHUNKS, ROOM)
        self.assertEqual([ROOM - sum(size(chunk) for chunk in kept), size(CHUNKS[4])], [6, 5], "six tokens of room are left, and the fifth chunk, which has five, is never tried")
        self.assertEqual(pack(["one chunk that is longer than the whole room of the prompt"], 5), [], "a chunk that is larger than the room cannot be in the prompt at all")
        self.assertEqual(size(build(INSTRUCTIONS, CHUNKS, QUESTION, 54)[0]), 54, "the prompt may fill the whole limit: room for the answer has to be taken off the limit beforehand")
        self.assertEqual(size("a,b.c"), 1, "a token is a word here: the tokenizer of the model counts otherwise")

    def test_the_prompt_by_the_rule_holds_whole_parts_only(self):
        prompt, kept = build(INSTRUCTIONS, CHUNKS, QUESTION, LIMIT)
        for chunk in CHUNKS:
            self.assertEqual(chunk in prompt, chunk in kept)
            self.assertTrue(chunk in kept or chunk.split()[0] + " " + chunk.split()[1] not in prompt, "a chunk that is left out is left out whole")
        shipped = prompt_shipped(INSTRUCTIONS, CHUNKS, QUESTION, LIMIT)
        self.assertTrue("A yearly plan can" in shipped and CHUNKS[3] not in shipped, "as shipped a part of a chunk is in the prompt")

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy([INSTRUCTIONS, CHUNKS, QUESTION])
        chunks = list(CHUNKS)
        prompt, kept = build(INSTRUCTIONS, chunks, QUESTION, LIMIT)
        kept.append("changed")
        pack(chunks, ROOM).append("changed")
        prompt_shipped(INSTRUCTIONS, chunks, QUESTION, LIMIT)
        sizes = list(SIZES)
        left_of(sizes, LIMIT).append(0)
        self.assertEqual([[INSTRUCTIONS, CHUNKS, QUESTION], chunks, sizes, pack(chunks, ROOM)], [before, before[1], SIZES, before[1][:2]], "every call builds a new list")


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its pack replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def pack(chunks, room):")
        end = source.index("def numbers(kept):")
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
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: the third and the fourth chunk do not fit, and the fifth does; got the chunks [1, 2]\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual([starter.pack(CHUNKS, room) for room in (0, 17, 45, 90)], [pack(CHUNKS, room) for room in (0, 17, 45, 90)], "as shipped it is the pack of the worked example")

    def test_starter_check_catches_a_version_that_packs_the_smallest_chunks_first(self):
        body = '''def pack(chunks, room):
    kept = []
    left = room
    for chunk in sorted(chunks, key=size):
        if size(chunk) > left:
            continue
        kept.append(chunk)
        left -= size(chunk)
    return kept'''
        self.assertEqual(self.first_line_of(body), "NOT OK: the best chunk is kept when it fits, even when three smaller ones would fill the room; got ['g h', 'i j', 'k l']")

    def test_starter_check_catches_a_version_that_charges_the_room_for_a_chunk_it_skips(self):
        body = '''def pack(chunks, room):
    kept = []
    left = room
    for chunk in chunks:
        left -= size(chunk)
        if left < 0:
            continue
        kept.append(chunk)
    return kept'''
        self.assertEqual(self.first_line_of(body), "NOT OK: the third and the fourth chunk do not fit, and the fifth does; got the chunks [1, 2]")

    def test_starter_check_catches_a_version_that_skips_a_chunk_that_fits_exactly(self):
        body = '''def pack(chunks, room):
    kept = []
    left = room
    for chunk in chunks:
        if size(chunk) >= left:
            continue
        kept.append(chunk)
        left -= size(chunk)
    return kept'''
        self.assertEqual(self.first_line_of(body), "NOT OK: a chunk that fills the room that is left fits; got ['a b c']")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def pack(chunks, room):
    if len(chunks) == 0:
        return []
    first = chunks[0]
    if size(first) <= room:
        return [first] + pack(chunks[1:], room - size(first))
    return pack(chunks[1:], room)'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_skips_a_chunk_that_does_not_fit_and_tries_the_next(self):
        answer = practice_answer.pack
        self.assertEqual([practice_answer.CHUNKS, practice_answer.INSTRUCTIONS, practice_answer.QUESTION, practice_answer.LIMIT], [CHUNKS, INSTRUCTIONS, QUESTION, LIMIT], "the practice has the chunks of the worked example")
        self.assertEqual([answer(CHUNKS, ROOM), practice_answer.numbers(answer(CHUNKS, ROOM)), practice_answer.numbers(["no chunk"])], [[CHUNKS[0], CHUNKS[1], CHUNKS[4]], [1, 2, 5], [0]])
        self.assertEqual([practice_answer.pack_in_order(CHUNKS, room) for room in range(0, 91)], [pack(CHUNKS, room) for room in range(0, 91)], "pack_in_order is the pack of the worked example")
        lists = [CHUNKS, list(reversed(CHUNKS)), ["a b c d e f g", "h", "i j"], ["a b c", "d e f g", "h i j"], [], ["one"]]
        for chunks in lists:
            for room in range(0, 91):
                kept = answer(chunks, room)
                self.assertEqual(kept, pack_skipping_another_way(chunks, room), (chunks, room))
                left = room - sum(size(chunk) for chunk in kept)
                self.assertTrue(left >= 0 and [chunk for chunk in chunks if chunk in kept] == kept, "what is kept fits, and is in the order of the rank")
                self.assertTrue(all(size(chunk) > left for chunk in chunks if chunk not in kept), "no chunk that is left out fits into the room that is left")
                in_order = pack(chunks, room)
                self.assertEqual(kept[:len(in_order)], in_order, "everything that the worked example keeps is kept")
        self.assertEqual([answer(["a b c d e f g", "h", "i j"], 5), answer(CHUNKS, 5), answer(CHUNKS, 14)], [["h", "i j"], [CHUNKS[4]], [CHUNKS[2], CHUNKS[4]]], "a chunk that is too large for the whole room does not stop the others")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        first = "import sys"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(source, first, "def pack(chunks, room):"))
        self.assertEqual(segment(answer, "def numbers(kept):"), segment(source, "def numbers(kept):"))
        self.assertEqual(segment(source, "LIMIT = 60", "def pack_in_order("), segment(text, "LIMIT = 60", "def prompt_shipped("), "the practice has the instructions, the question, the chunks, and size of the worked example")
        self.assertEqual(segment(source, "    kept = []\n    left = room", "def pack(chunks, room):"), segment(text, "    kept = []\n    left = room", "def build("), "and its pack, under the name pack_in_order")
        self.assertIn('    return pack_in_order(chunks, room)\n', source)


def derive_trace():
    """Everything the animation shows, from the real functions: the name
    and the tokens of each part, what the cut as shipped leaves of each,
    the room of the chunks, the numbers of the chunks that the rule keeps
    and the tokens of its prompt, and the same for the practice variation."""
    names = ["instructions"] + [f"chunk {number}" for number in range(1, len(CHUNKS) + 1)] + ["question"]
    texts = [INSTRUCTIONS] + CHUNKS + [QUESTION]
    sizes = [size(text) for text in texts]
    prompt, kept = build(INSTRUCTIONS, CHUNKS, QUESTION, LIMIT)
    room = LIMIT - size(INSTRUCTIONS) - size(QUESTION)
    skipping = practice_answer.pack(CHUNKS, room)
    return {"limit": LIMIT, "room": room, "parts": [{"name": name, "tokens": tokens} for name, tokens in zip(names, sizes)], "shipped": left_of(sizes, LIMIT),
            "kept": [CHUNKS.index(chunk) + 1 for chunk in kept], "used": size(prompt),
            "practice": {"kept": practice_answer.numbers(skipping), "used": size(INSTRUCTIONS) + size(QUESTION) + sum(size(chunk) for chunk in skipping)}}


class AnimationFixtures(unittest.TestCase):
    def test_parts_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "parts.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"limit": LIMIT, "instructions": INSTRUCTIONS, "chunks": CHUNKS, "question": QUESTION})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), trace)
        self.assertEqual([[part["tokens"] for part in trace["parts"]], trace["shipped"], trace["kept"], trace["used"], trace["room"], trace["practice"]], [SIZES, [8, 17, 22, 9, 4, 0, 0], [1, 2], 54, 45, {"kept": [1, 2, 5], "used": 59}])


if __name__ == "__main__":
    unittest.main()
