"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: the identifiers are compared
with ones found with patterns, and every ranking with one made by a filter and
a stable sort (lesson_support.py). The seeded property checks and the
measurement of what shipped live beside this file in test_measurements.py."""
import copy
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, by_identifier_another_way, expected, identifiers_another_way, run_alone, run_source_alone
from exact_ids import practice_answer, starter
from exact_ids.solution import CHUNKS, ENDS, K, QUERIES, by_identifier, by_similarity, identifiers, is_identifier, told

FIRST, SECOND = QUERIES
IDS = [{"E-4021"}, {"E-4012"}, {"E-4010", "E-4012", "E-4019"}, set(), set(), {"E-4012"}]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_six_chunks_and_two_queries_with_their_similarities(self):
        self.assertEqual([len(CHUNKS), list(QUERIES), [len(scores) for scores in QUERIES.values()], K, ENDS], [6, ["What does error E-4012 mean?", "What does error E-4099 mean?"], [6, 6], 2, ".,:;?!()"])
        self.assertTrue(all(0 < score < 1 for scores in QUERIES.values() for score in scores) and all(len(set(scores)) == 6 for scores in QUERIES.values()), "no two chunks have one similarity")
        self.assertEqual([CHUNKS[5][:13], "E-4099" in " ".join(CHUNKS)], ["Error e-4012 ", False], "one chunk has its code in small letters, and no chunk has the second code")

    def test_strip_takes_signs_off_the_ends_and_a_set_can_be_asked_whether_it_lies_in_another(self):
        self.assertEqual(["E-4012?".strip(".,:;?!()"), "(E-4019),".strip(".,:;?!()"), "4.0.12.".strip(".,:;?!()"), "e-4012".upper(), "4".isdigit(), "E".isdigit(), "-".isalpha(), "e".isalpha()],
                         ["E-4012", "E-4019", "4.0.12", "E-4012", True, False, False, True], "strip with signs takes those signs off both ends, and none out of the middle")
        found = set()
        found.add("E-4012")
        found.add("E-4012")
        self.assertEqual([found, set() <= {"A"}, {"A"} <= {"A", "B"}, {"A", "C"} <= {"A", "B"}, {"A"} <= set(), sorted({"B", "A"}), " ".join(sorted(set())) or "none", "x" or "none", [] or "none"],
                         [{"E-4012"}, True, True, False, False, ["A", "B"], "none", "x", "none"], "a set holds a value once; the empty set lies in every set; and an empty text counts as false")
        first, second = {"one": 1, "two": 2}
        self.assertEqual([first, second, sorted(range(1, 4), key=lambda number: -[0.5, 0.9, 0.7][number - 1]), list(range(1, 3 + 1))[:2]], ["one", "two", [2, 3, 1], [1, 2]], "a dictionary that is taken apart gives its keys")

    def test_is_identifier_wants_a_digit_and_a_letter(self):
        tokens = ["E-4012", "v2", "4.0.12", "14", "error", "", "E-", "88123", "4012E", "e-4012", "A113", "2024-05-01", "3rd"]
        self.assertEqual([is_identifier(token) for token in tokens], [True, True, False, False, False, False, False, False, True, True, True, False, True],
                         "a plain number, a version of digits and dots, a date, and a word are no identifiers; 3rd is taken for one")

    def test_identifiers_gives_the_codes_of_a_text_in_capitals_and_without_the_ends(self):
        self.assertEqual([identifiers(chunk) for chunk in CHUNKS], IDS)
        self.assertEqual([identifiers(FIRST), identifiers(SECOND), identifiers("(E-4012) and e-4012, E-4012. then E-4013? v2: 4.0.12 14 days"), identifiers(""), identifiers("no code here")], [{"E-4012"}, {"E-4099"}, {"E-4012", "E-4013", "V2"}, set(), set()],
                         "the same code written three ways is one identifier")
        for text in CHUNKS + [FIRST, SECOND, "(E-4012) and e-4012, E-4012. then E-4013? v2: 4.0.12 14 days", "  E-4012  ", "E-4012\tv3\nA1"]:
            self.assertEqual(identifiers(text), identifiers_another_way(text), text)

    def test_what_shipped_hands_over_the_most_similar_chunks_and_another_error_comes_first(self):
        self.assertEqual([by_similarity(QUERIES[FIRST], K), by_similarity(QUERIES[FIRST], 6), by_similarity(QUERIES[SECOND], K)], [[1, 2], [1, 2, 6, 3, 4, 5], [1, 2]])
        top = by_similarity(QUERIES[FIRST], 1)[0]
        self.assertEqual([top, identifiers(CHUNKS[top - 1]), identifiers(FIRST) <= identifiers(CHUNKS[top - 1])], [1, {"E-4021"}, False], "the chunk that the model reads first is about E-4021")
        self.assertEqual([by_similarity([0.5, 0.9, 0.5, 0.9], 4), by_similarity([], 3), by_similarity([0.3], 5), by_similarity([0.2, 0.8], 0)], [[2, 4, 1, 3], [], [1], []], "of equal similarities the earlier chunk comes first")

    def test_by_identifier_ranks_only_the_chunks_that_hold_the_code(self):
        scores = QUERIES[FIRST]
        self.assertEqual([by_identifier(FIRST, CHUNKS, scores, K), by_identifier(FIRST, CHUNKS, scores, 6), by_identifier(FIRST, CHUNKS, scores, 1), by_identifier(FIRST, CHUNKS, scores, 0)], [[2, 6], [2, 6, 3], [2], []])
        for query, some in QUERIES.items():
            for k in range(7):
                self.assertEqual(by_identifier(query, CHUNKS, some, k), by_identifier_another_way(query, CHUNKS, some, k), (query, k))
        self.assertEqual(by_identifier("what does error e-4012 mean", CHUNKS, scores, K), [2, 6], "the code of the query in small letters finds the same chunks")
        held = by_identifier(FIRST, CHUNKS, scores, 6)
        self.assertTrue(all("E-4012" in identifiers(CHUNKS[number - 1]) for number in held) and [scores[number - 1] for number in held] == sorted([scores[number - 1] for number in held], reverse=True))

    def test_no_chunk_holds_the_code_and_none_is_handed_over(self):
        self.assertEqual([by_identifier(SECOND, CHUNKS, QUERIES[SECOND], K), by_identifier(SECOND, CHUNKS, QUERIES[SECOND], 6), by_similarity(QUERIES[SECOND], K)], [[], [], [1, 2]], "what shipped hands over two chunks about other errors")
        more = CHUNKS + ["Error E-4099 means that the link has been used already."]
        self.assertEqual(by_identifier(SECOND, more, QUERIES[SECOND] + [0.1], K), [7], "one chunk that holds the code is handed over, however low its similarity")

    def test_a_query_without_an_identifier_gets_what_shipped(self):
        for query in ("How do I contact support?", "How long is the 14 day trial?", "", "What changed in 4.0.12?"):
            self.assertEqual([identifiers(query), by_identifier(query, CHUNKS, QUERIES[FIRST], K), by_identifier(query, CHUNKS, QUERIES[FIRST], 6)], [set(), [1, 2], [1, 2, 6, 3, 4, 5]], query)

    def test_the_rule_has_its_limits(self):
        scores = QUERIES[FIRST]
        self.assertEqual([by_identifier("What does error E4012 mean?", CHUNKS, scores, K), by_identifier("Where is order 88123?", CHUNKS, scores, K), by_identifier("Are E-4010 and E-4012 related?", CHUNKS, scores, 6), by_identifier("What is E-4015?", CHUNKS, scores, 6), by_identifier("Why did my 3rd payment fail?", CHUNKS, scores, K)],
                         [[], [1, 2], [3], [], []],
                         "a code written without its hyphen finds nothing; an order number is not seen as an identifier; two codes have to stand in one chunk; a range of codes is not understood; and 3rd is taken for a code")

    def test_inputs_are_not_modified(self):
        before = [list(CHUNKS), copy.deepcopy(QUERIES)]
        chunks, scores = list(CHUNKS), list(QUERIES[FIRST])
        by_identifier(FIRST, chunks, scores, K).append(99)
        by_similarity(scores, K).append(99)
        identifiers(chunks[2]).add("changed")
        self.assertEqual([[chunks, {FIRST: scores, SECOND: QUERIES[SECOND]}], [CHUNKS, QUERIES], by_identifier(FIRST, chunks, scores, K), identifiers(chunks[2])], [before, before, [2, 6], {"E-4010", "E-4012", "E-4019"}], "the functions build new lists and new sets, and sort nothing in place")

    def test_told_puts_numbers_into_words_and_the_two_queries_in_numbers(self):
        self.assertEqual([told([2, 6]), told([1]), told([]), told([1, 2, 6])], ["2 and 6", "1", "", "1 and 2 and 6"])
        self.assertEqual([[by_similarity(scores, K), by_identifier(query, CHUNKS, scores, K)] for query, scores in QUERIES.items()], [[[1, 2], [2, 6]], [[1, 2], []]])


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its is_identifier replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def is_identifier(token):")
        end = source.index("def identifiers(text):")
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
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: 88123 has five digits, so it is an identifier; got False\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual([starter.identifiers(starter.QUERY), starter.by_identifier(starter.QUERY, starter.CHUNKS, starter.SCORES, starter.K), [starter.is_identifier(token) == is_identifier(token) for token in ("E-4012", "88123", "14", "v2")]],
                         [set(), [1, 2], [True] * 4], "as shipped the order number is not seen, and the chunk about another order comes first")

    def test_starter_check_catches_a_version_that_wants_six_digits(self):
        body = '''def is_identifier(token):
    digits = 0
    letter = False
    for sign in token:
        if sign.isdigit():
            digits += 1
        if sign.isalpha():
            letter = True
    return (digits > 0 and letter) or digits > 5'''
        self.assertEqual(self.first_line_of(body), "NOT OK: 88123 has five digits, so it is an identifier; got False")

    def test_starter_check_catches_a_version_that_takes_every_number_for_an_identifier(self):
        body = '''def is_identifier(token):
    for sign in token:
        if sign.isdigit():
            return True
    return False'''
        self.assertEqual(self.first_line_of(body), "NOT OK: 14 and 2024 are plain numbers, with fewer than five digits; got [True, True]")

    def test_starter_check_catches_a_version_that_counts_the_signs_and_not_the_digits(self):
        body = '''def is_identifier(token):
    digit = False
    letter = False
    for sign in token:
        if sign.isdigit():
            digit = True
        if sign.isalpha():
            letter = True
    return (digit and letter) or (digit and len(token) >= 5)'''
        self.assertEqual(self.first_line_of(body), "NOT OK: 4.0.12 has six signs and only four digits, and the digits are counted; got True")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def is_identifier(token):
    digits = [sign for sign in token if sign.isdigit()]
    letters = [sign for sign in token if sign.isalpha()]
    if len(digits) >= 5:
        return True
    return len(digits) > 0 and len(letters) > 0'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_takes_five_digits_or_more_for_an_identifier_too(self):
        tokens = ["88123", "14", "2024", "4.0.12", "E-4012", "v2", "881234", "88-123", "8812", "", "abc", "1.000.000"]
        self.assertEqual([practice_answer.is_identifier(token) for token in tokens], [True, False, False, False, True, True, True, True, False, False, False, True],
                         "five digits count however they are written, so 88-123 is an identifier, and so is a million written with dots")
        self.assertEqual([practice_answer.identifiers(practice_answer.QUERY), [practice_answer.identifiers(chunk) for chunk in practice_answer.CHUNKS], practice_answer.by_similarity(practice_answer.SCORES, practice_answer.K),
                          practice_answer.by_identifier(practice_answer.QUERY, practice_answer.CHUNKS, practice_answer.SCORES, practice_answer.K)], [{"88123"}, [{"88132"}, {"88123"}, set(), {"88123"}], [1, 2], [2, 4]])
        self.assertEqual([practice_answer.by_identifier(query, CHUNKS, scores, K) for query, scores in QUERIES.items()], [[2, 6], []], "the codes of the worked example are found as before")
        for token in ("E-4012", "v2", "4.0.12", "14", "error", "", "E-", "4012E", "A113", "3rd"):
            self.assertEqual(practice_answer.is_identifier(token), is_identifier(token), "a token with fewer than five digits is decided as in the worked example")
        self.assertEqual([practice_answer.is_identifier("2024-05-01"), is_identifier("2024-05-01"), practice_answer.is_identifier("12,500.00")], [True, False, True], "a date in digits and an amount have five digits or more, and are taken for identifiers")
        self.assertEqual([practice_answer.K, practice_answer.ENDS], [K, ENDS])

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        first = "import sys"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(source, first, "def is_identifier(token):"))
        self.assertEqual(segment(answer, "def identifiers(text):"), segment(source, "def identifiers(text):"))
        self.assertEqual(segment(source, "def identifiers(", 'if __name__ == "__main__":'), segment(text, "def identifiers(", 'if __name__ == "__main__":'), "the practice has the identifiers and the two rankings of the worked example")
        self.assertEqual(segment(source, "def is_identifier(", "def identifiers(").replace('    """Your change goes here. As shipped: a digit and a letter."""\n', ""), segment(text, "def is_identifier(", "def identifiers(").replace('    """Whether a token has a digit and a letter in it, like E-4012 or v2:\n    a code, and not a word or a plain number."""\n', ""),
                         "and its is_identifier as shipped")


def derive_trace():
    """Everything the animation shows, from the real functions: the
    chunks with their identifiers, and for each query its identifiers,
    the similarities, what shipped hands over, the chunks that hold the
    identifiers in the order of similarity, and what the rule hands
    over; and the practice variation."""
    asked = []
    for query, scores in QUERIES.items():
        asked.append({"text": query, "wanted": sorted(identifiers(query)), "scores": scores, "shipped": by_similarity(scores, K), "holding": by_identifier(query, CHUNKS, scores, len(CHUNKS)), "rule": by_identifier(query, CHUNKS, scores, K)})
    return {"k": K, "chunks": [{"text": chunk, "identifiers": sorted(identifiers(chunk))} for chunk in CHUNKS], "queries": asked,
            "practice": {"query": practice_answer.QUERY, "wanted": sorted(practice_answer.identifiers(practice_answer.QUERY)), "shipped": practice_answer.by_similarity(practice_answer.SCORES, practice_answer.K),
                         "rule": practice_answer.by_identifier(practice_answer.QUERY, practice_answer.CHUNKS, practice_answer.SCORES, practice_answer.K)}}


class AnimationFixtures(unittest.TestCase):
    def test_chunks_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "chunks.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"chunks": CHUNKS, "queries": [[query, scores] for query, scores in QUERIES.items()], "k": K, "ends": ENDS,
                                "practice": {"chunks": practice_answer.CHUNKS, "query": practice_answer.QUERY, "scores": practice_answer.SCORES}})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), trace)
        self.assertEqual([[chunk["identifiers"] for chunk in trace["chunks"]], [[query["wanted"], query["shipped"], query["holding"], query["rule"]] for query in trace["queries"]], trace["practice"]["rule"]],
                         [[sorted(some) for some in IDS], [[["E-4012"], [1, 2], [2, 6, 3], [2, 6]], [["E-4099"], [1, 2], [], []]], [2, 4]])


if __name__ == "__main__":
    unittest.main()
