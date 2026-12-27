"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: the match is compared with
one made from two lists of counts, and the turns with turns made another way
(lesson_support.py). One search against one for each part is measured on a
seeded handbook beside this file, in test_measurements.py."""
import json
import math
import random
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, match_another_way, run_alone, run_source_alone, turns_another_way, turns_with_givers
from question_parts import practice_answer, starter
from question_parts.solution import ANSWERS, CHUNKS, PARTS, QUESTION, ROOM, answered, as_shipped, best_first, by_parts, match, names_of, search, take_turns, words


def rounded(found):
    return [(name, round(score, 3)) for name, score in found]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_one_question_in_two_parts_and_eight_chunks(self):
        self.assertEqual([len(PARTS), ANSWERS, ROOM, list(CHUNKS)], [2, ["refunds-1", "exceptions-1"], 3, ["refunds-1", "refunds-2", "refunds-3", "plans-1", "plans-2", "exceptions-1", "exceptions-2", "team-1"]])
        self.assertEqual(words(QUESTION), words(PARTS[0]) | words(PARTS[1]) | {"and"}, "the question is its two parts, with and between them")
        self.assertEqual([len(words(PARTS[0])), len(words(PARTS[1])), len(words(QUESTION))], [9, 4, 14], "the first part has more than twice the words of the second")

    def test_the_python_constructs_do_what_the_page_says(self):
        self.assertEqual(["Plans, and WHO?".lower().split(), "plans,".strip(".,?!:;"), "?".strip(".,?!:;"), {"a", "b"} & {"b", "c"}, len({"a", "a", "b"}), round(math.sqrt(9 * 13), 3)], [["plans,", "and", "who?"], "plans", "", {"b"}, 2, 10.817])
        pairs = [("b", 0.5), ("a", 0.5), ("c", 0.9)]
        pairs.sort(key=best_first)
        self.assertEqual([pairs, pairs[:2], [0] * 2, list(enumerate(["x", "y"], start=1)), ", ".join(["a", "b"]), " and ".join(["a", "b"])], [[("c", 0.9), ("a", 0.5), ("b", 0.5)], [("c", 0.9), ("a", 0.5)], [0, 0], [(1, "x"), (2, "y")], "a, b", "a and b"],
                         "a key that is a pair sorts by its first place, and equal ones by its second")

    def test_words_and_match_agree_with_a_match_made_another_way(self):
        self.assertEqual([words("The refund, the REFUND?"), words(""), words(" . "), sorted(words(PARTS[1]))], [{"the", "refund"}, set(), set(), ["an", "approves", "exception", "who"]])
        self.assertEqual([round(match(QUESTION, CHUNKS["refunds-1"]), 4), round(match(PARTS[0], CHUNKS["refunds-1"]), 4), match(PARTS[1], CHUNKS["exceptions-1"]), match(PARTS[1], CHUNKS["plans-1"]), match("a b", "B a."), match("", "a"), match("a", "")],
                         [0.5189, 0.6472, 0.5, 0.0, 1.0, 0.0, 0.0], "seven shared words of 14 and 13 for the whole question, and of 9 and 13 for its first part")
        texts = list(CHUNKS.values()) + PARTS + [QUESTION, "", "plans"]
        for first in texts:
            for second in texts:
                self.assertAlmostEqual(match(first, second), match_another_way(first, second), places=12)
                self.assertEqual(match(first, second), match(second, first))

    def test_search_gives_the_best_matches_first_and_leaves_out_a_chunk_without_a_word_in_common(self):
        self.assertEqual([rounded(search(QUESTION, CHUNKS, ROOM)), rounded(search(PARTS[0], CHUNKS, ROOM)), rounded(search(PARTS[1], CHUNKS, ROOM))],
                         [[("refunds-1", 0.519), ("refunds-2", 0.445), ("exceptions-2", 0.404)], [("refunds-1", 0.647), ("refunds-2", 0.555), ("plans-1", 0.316)], [("exceptions-1", 0.5), ("exceptions-2", 0.378)]])
        self.assertEqual([names_of(search(PARTS[0], CHUNKS, 8))[3:5], len(search(PARTS[1], CHUNKS, 8)), search(PARTS[0], CHUNKS, 0), search("zebra", CHUNKS, 3), search(PARTS[0], {}, 3)], [["exceptions-2", "team-1"], 2, [], [], []],
                         "two chunks that match alike come in the order of their names; only two chunks share a word with the second part")
        for score in [score for found in (search(QUESTION, CHUNKS, ROOM), search(PARTS[0], CHUNKS, ROOM), search(PARTS[1], CHUNKS, ROOM)) for name, score in found]:
            self.assertGreater(abs(score * 1000 % 1 - 0.5), 0.1, "no printed match sits on a rounding edge")

    def test_as_shipped_the_longer_part_takes_the_room(self):
        self.assertEqual([as_shipped(QUESTION, CHUNKS, ROOM), answered(as_shipped(QUESTION, CHUNKS, ROOM), ANSWERS), rounded(search(QUESTION, CHUNKS, 4))[3]], [["refunds-1", "refunds-2", "exceptions-2"], 1, ("exceptions-1", 0.356)],
                         "the chunk that says who approves is fourth, behind a chunk that shares an, exception, is, and the with the question")

    def test_take_turns_gives_each_list_its_turn_and_passes_over_a_taken_name(self):
        self.assertEqual([take_turns([["a", "b"], ["c", "d"]], 3), take_turns([["a", "b"], ["a", "c"]], 3), take_turns([["a"], []], 3), take_turns([["a", "b", "c"], ["d"]], 4), take_turns([["a"], ["b"], ["c"]], 2), take_turns([["a", "b"], ["b", "a"]], 4)],
                         [["a", "c", "b"], ["a", "c", "b"], ["a"], ["a", "d", "b", "c"], ["a", "b"], ["a", "b"]])
        self.assertEqual([take_turns([["a", "b"]], 0), take_turns([], 3), take_turns([[], []], 3), take_turns([["a", "a", "b"]], 3)], [[], [], [], ["a", "b"]], "no room, no lists, empty lists, and a name twice in one list")

    def test_take_turns_agrees_with_turns_made_another_way(self):
        rng = random.Random(11410)
        for _ in range(400):
            lists = [[f"n{int(rng.random() * 7)}" for _ in range(int(rng.random() * 5))] for _ in range(1 + int(rng.random() * 3))]
            k = int(rng.random() * 7)
            got = take_turns(lists, k)
            self.assertEqual(got, turns_another_way(lists, k), str(lists))
            self.assertEqual([len(got) <= k, len(set(got)) == len(got), got == turns_with_givers(lists, k)[0]], [True, True, True])

    def test_by_parts_finds_the_answer_of_both_parts(self):
        self.assertEqual([by_parts(PARTS, CHUNKS, ROOM), answered(by_parts(PARTS, CHUNKS, ROOM), ANSWERS), by_parts(PARTS, CHUNKS, 2), by_parts(PARTS, CHUNKS, 1), by_parts(PARTS[::-1], CHUNKS, ROOM), by_parts(PARTS, CHUNKS, 5)],
                         [["refunds-1", "exceptions-1", "refunds-2"], 2, ["refunds-1", "exceptions-1"], ["refunds-1"], ["exceptions-1", "refunds-1", "exceptions-2"], ["refunds-1", "exceptions-1", "refunds-2", "exceptions-2", "plans-1"]])
        self.assertEqual([answered([], ANSWERS), answered(["refunds-1"], ANSWERS), answered(ANSWERS, [])], [0, 1, 0])

    def test_one_part_is_the_same_as_the_whole_question(self):
        self.assertEqual([by_parts([QUESTION], CHUNKS, ROOM), by_parts([], CHUNKS, ROOM), by_parts(["zebra", PARTS[1]], CHUNKS, ROOM)], [as_shipped(QUESTION, CHUNKS, ROOM), [], ["exceptions-1", "exceptions-2"]],
                         "a question in one part is searched as before, and a part that matches nothing gives its turns away")

    def test_inputs_are_not_modified(self):
        chunks, parts, lists = dict(CHUNKS), list(PARTS), [["a", "b"], ["a", "c"]]
        by_parts(PARTS, CHUNKS, ROOM)
        as_shipped(QUESTION, CHUNKS, ROOM)
        take_turns(lists, 3)
        self.assertEqual([CHUNKS, PARTS, lists], [chunks, parts, [["a", "b"], ["a", "c"]]])


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its above replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def above(found, least):")
        end = source.index("def by_parts(parts, chunks, k, least):")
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
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: a match under the floor is left out: [('a', 0.5)]; got [('a', 0.5), ('b', 0.2)]\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual([starter.by_parts(starter.PARTS, starter.CHUNKS, starter.ROOM, starter.LEAST), starter.CHUNKS == CHUNKS, starter.PARTS[0] == PARTS[0], starter.LEAST], [["refunds-1", "exceptions-2", "refunds-2"], True, True, 0.35],
                         "as shipped a chunk about exceptions goes to the model for a question about the office dog")
        self.assertEqual([starter.take_turns([["a", "b"], ["a", "c"]], 3), rounded(starter.search(PARTS[1], CHUNKS, 3))], [["a", "c", "b"], [("exceptions-1", 0.5), ("exceptions-2", 0.378)]], "the practice file has the search and the turns of the worked example")

    def test_starter_check_catches_a_version_that_drops_a_match_that_is_exactly_the_floor(self):
        body = '''def above(found, least):
    kept = []
    for name, score in found:
        if score > least:
            kept.append((name, score))
    return kept'''
        self.assertEqual(self.first_line_of(body), "NOT OK: a match that is exactly the floor stays: [('a', 0.35)]; got []")

    def test_starter_check_catches_a_version_that_stops_at_the_first_weak_match(self):
        body = '''def above(found, least):
    kept = []
    for name, score in found:
        if score < least:
            break
        kept.append((name, score))
    return kept'''
        self.assertEqual(self.first_line_of(body), "NOT OK: every pair is looked at, also after a weak one; got [('a', 0.9)]")

    def test_starter_check_catches_a_version_that_removes_from_the_list_it_was_given(self):
        body = '''def above(found, least):
    for pair in found:
        if pair[1] < least:
            found.remove(pair)
    return found'''
        self.assertEqual(self.first_line_of(body), "NOT OK: the list that was handed over stays as it was; it is now [('b', 0.1), ('c', 0.5)]")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def above(found, least):
    kept = list(found)
    place = 0
    while place < len(kept):
        if kept[place][1] < least:
            del kept[place]
        else:
            place += 1
    return kept'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_keeps_the_pairs_that_reach_the_floor_in_their_order(self):
        above = practice_answer.above
        given = [("a", 0.9), ("b", 0.1), ("c", 0.6), ("d", 0.35)]
        self.assertEqual([above(given, 0.35), above(given, 0.0), above(given, 1.0), above([], 0.35), given, above(given, 0.0) is given], [[("a", 0.9), ("c", 0.6), ("d", 0.35)], given, [], [], [("a", 0.9), ("b", 0.1), ("c", 0.6), ("d", 0.35)], False])
        self.assertEqual([practice_answer.take_turns([["a", "b"], ["a", "c"]], 3), rounded(practice_answer.search(PARTS[1], CHUNKS, 3))], [["a", "c", "b"], [("exceptions-1", 0.5), ("exceptions-2", 0.378)]], "the answer file has the search and the turns of the worked example")
        rng = random.Random(11411)
        for _ in range(200):
            found = [(f"n{place}", round(rng.random(), 2)) for place in range(int(rng.random() * 6))]
            least = round(rng.random(), 2)
            self.assertEqual(above(found, least), [pair for pair in found if pair[1] >= least])

    def test_the_floor_keeps_a_part_without_an_answer_out_of_the_room(self):
        parts, least = practice_answer.PARTS, practice_answer.LEAST
        self.assertEqual([practice_answer.by_parts(parts, CHUNKS, ROOM, least), practice_answer.by_parts(parts, CHUNKS, ROOM, 0.0), rounded(search(parts[1], CHUNKS, ROOM)), practice_answer.by_parts(PARTS, CHUNKS, ROOM, least), practice_answer.by_parts(PARTS, CHUNKS, ROOM, 0.0) == by_parts(PARTS, CHUNKS, ROOM)],
                         [["refunds-1", "refunds-2"], ["refunds-1", "exceptions-2", "refunds-2"], [("exceptions-2", 0.309), ("team-1", 0.309), ("refunds-1", 0.226)], ["refunds-1", "exceptions-1", "refunds-2"], True],
                         "the part about the office dog shares is and the with three chunks, at 0.309 at most; the question of the worked example is answered as before")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        solution = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual([answer.count("# --- answer begins ---"), answer.count("# --- answer ends ---")], [1, 1])

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        self.assertEqual(segment(answer, "import math", "# --- answer begins ---"), segment(source, "import math", "def above(found, least):"))
        self.assertEqual(segment(answer, "def by_parts(parts, chunks, k, least):"), segment(source, "def by_parts(parts, chunks, k, least):"))
        self.assertEqual(segment(source, "def words(text):", "def take_turns(lists, k):"), segment(solution, "def words(text):", "def as_shipped(question, chunks, k):"), "the practice file has the search of the worked example")
        self.assertEqual(segment(source, "def take_turns(lists, k):", "def above(found, least):"), segment(solution, "def take_turns(lists, k):", "def by_parts(parts, chunks, k):"), "and its turns")
        self.assertIn("    return found\n\n\ndef by_parts", source)


def derive_trace():
    """Everything the animation shows, from the real functions: every chunk
    with its match for the whole question and for each part, what one search
    takes, the list of each part, the turns with the part that gave each
    chunk, how many parts can be answered, and the practice variation.
    Matches are rounded to six places."""
    lists = [search(part, CHUNKS, ROOM) for part in PARTS]
    taken, givers = turns_with_givers([names_of(found) for found in lists], ROOM)
    shipped = as_shipped(QUESTION, CHUNKS, ROOM)
    parts, least = practice_answer.PARTS, practice_answer.LEAST
    return {"room": ROOM, "question": QUESTION, "parts": PARTS, "answers": ANSWERS,
            "chunks": [{"name": name, "text": text, "whole": round(match(QUESTION, text), 6), "parts": [round(match(part, text), 6) for part in PARTS]} for name, text in CHUNKS.items()],
            "shipped": shipped, "lists": [[[name, round(score, 6)] for name, score in found] for found in lists], "taken": taken, "givers": givers,
            "shippedAnswered": answered(shipped, ANSWERS), "ruleAnswered": answered(by_parts(PARTS, CHUNKS, ROOM), ANSWERS),
            "practice": {"parts": parts, "least": least, "lists": [[[name, round(score, 6)] for name, score in practice_answer.above(search(part, CHUNKS, ROOM), least)] for part in parts],
                         "taken": practice_answer.by_parts(parts, CHUNKS, ROOM, least), "without": practice_answer.by_parts(parts, CHUNKS, ROOM, 0.0)}}


class AnimationFixtures(unittest.TestCase):
    def test_question_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "question.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"question": QUESTION, "parts": PARTS, "answers": ANSWERS, "room": ROOM, "chunks": CHUNKS, "practice": {"parts": practice_answer.PARTS, "least": practice_answer.LEAST}})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), trace)
        self.assertEqual([trace["shipped"], trace["taken"], trace["givers"], trace["shippedAnswered"], trace["ruleAnswered"], trace["practice"]["taken"], trace["practice"]["without"], [len(found) for found in trace["practice"]["lists"]]],
                         [["refunds-1", "refunds-2", "exceptions-2"], ["refunds-1", "exceptions-1", "refunds-2"], [0, 1, 0], 1, 2, ["refunds-1", "refunds-2"], ["refunds-1", "exceptions-2", "refunds-2"], [2, 0]])
        numbers = [chunk["whole"] for chunk in trace["chunks"]] + [value for chunk in trace["chunks"] for value in chunk["parts"]]
        self.assertTrue(all(abs(value * 1e6 % 1 - 0.5) > 1e-3 or value in (0.0, 0.5) for value in numbers), "no match sits on the edge of its sixth place")


if __name__ == "__main__":
    unittest.main()
