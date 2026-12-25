"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: the chunks are compared with
an independent reading of the page that keeps the open heading of each level
in a dictionary, and the retriever with an independent score
(lesson_support.py). The seeded property checks and the measurement of what
shipped live beside this file in test_measurements.py."""
import copy
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, first_best, grouped_chunks, line_chunks, run_alone, run_source_alone, shared, word_set
from heading_chunks import practice_answer
from heading_chunks.solution import PAGE, QUESTIONS, best, chunks_with_paths, with_heading, words

CHUNKS = [
    (["Billing", "United States", "Refunds"], "Refunds reach your card within 10 working days."),
    (["Billing", "United States", "Invoices"], "Invoices are issued on day 1 of each month."),
    (["Billing", "Europe", "Refunds"], "Refunds reach your card within 5 working days."),
    (["Billing", "Europe", "Invoices"], "Invoices are issued on day 28 of each month."),
    (["Access", "Password"], "Reset your password from the sign-in page."),
]
LONG_CHUNKS = [
    (["Billing", "Europe", "Refunds"], "Refunds reach your card within 5 working days. Weekends and public holidays do not count."),
    (["Billing", "Europe", "Refunds"], "A refund goes to the card that paid."),
    (["Billing", "Europe", "Invoices"], "Invoices are issued on day 28 of each month."),
]


def texts(chunks):
    return [text for _, text in chunks]


def headed(chunks):
    return [with_heading(chunk) for chunk in chunks]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_a_page_of_fourteen_lines_and_five_questions(self):
        lines = PAGE.splitlines()
        self.assertEqual(len(lines), 14)
        self.assertEqual(sum(1 for line in lines if line.startswith("#")), 9, "nine headings, and five lines of text")
        self.assertTrue(all(line == line.strip() and line for line in lines))
        self.assertTrue(PAGE.endswith("page.\n"))
        self.assertEqual([wanted for _, wanted in QUESTIONS], [2, 3, 0, 1, 4], "every chunk answers one question")

    def test_the_chunks_of_the_lesson_page(self):
        chunks = chunks_with_paths(PAGE)
        self.assertEqual(chunks, CHUNKS)
        self.assertEqual(chunks, line_chunks(PAGE), "the independent reading of the page agrees")

    def test_a_heading_closes_every_heading_at_its_level_or_deeper(self):
        page = "# A\n## B\n### C\none\n### D\ntwo\n## E\nthree\n# F\nfour\n"
        self.assertEqual(chunks_with_paths(page), [(["A", "B", "C"], "one"), (["A", "B", "D"], "two"), (["A", "E"], "three"), (["F"], "four")])
        self.assertEqual(chunks_with_paths("# A\n## B\n# C\n## D\nx"), [(["C", "D"], "x")], "a new top heading closes everything under the old one")

    def test_a_heading_that_skips_a_level_sits_under_the_last_open_heading(self):
        self.assertEqual(chunks_with_paths("# A\n### C\nx\n## D\ny"), [(["A", "C"], "x"), (["A", "D"], "y")])
        self.assertEqual(chunks_with_paths("### C\nx"), [(["C"], "x")])
        self.assertEqual(chunks_with_paths("# A\n### C\nx\n## D\ny"), line_chunks("# A\n### C\nx\n## D\ny"))

    def test_text_above_the_first_heading_has_an_empty_path(self):
        chunks = chunks_with_paths("Welcome.\n# A\nx\n")
        self.assertEqual(chunks, [([], "Welcome."), (["A"], "x")])
        self.assertEqual(headed(chunks), ["Welcome.", "A: x"], "and nothing is put in front of it")

    def test_every_chunk_keeps_its_own_copy_of_the_path(self):
        chunks = chunks_with_paths("# A\n## B\none\ntwo\n## C\nthree\n# D\nfour\n")
        self.assertEqual([path for path, _ in chunks], [["A", "B"], ["A", "B"], ["A", "C"], ["D"]], "a later heading does not reach back into an earlier chunk")
        self.assertIsNot(chunks[0][0], chunks[1][0], "two chunks under one heading have two lists")
        chunks[0][0].append("changed")
        self.assertEqual(chunks[1][0], ["A", "B"])

    def test_empty_lines_and_spaces_make_no_chunk_and_are_trimmed(self):
        self.assertEqual(chunks_with_paths("#  A  \n\n   \n  one  \n##B\n\ttwo\n"), [(["A"], "one"), (["A", "B"], "two")])
        self.assertEqual(chunks_with_paths(""), [])
        self.assertEqual(chunks_with_paths("# A\n## B\n"), [], "headings alone make no chunk")
        self.assertEqual(chunks_with_paths("# A\none"), [(["A"], "one")], "the last line needs no line break")

    def test_with_heading_joins_the_path_and_the_text(self):
        self.assertEqual(with_heading((["Billing", "Europe", "Refunds"], "Five days.")), "Billing > Europe > Refunds: Five days.")
        self.assertEqual(with_heading((["Access"], "Reset it.")), "Access: Reset it.")
        self.assertEqual(headed(CHUNKS)[2], "Billing > Europe > Refunds: Refunds reach your card within 5 working days.")

    def test_words_are_a_set_in_lowercase_without_punctuation_at_the_ends(self):
        self.assertEqual(words("Refunds: reach, your CARD? Refunds."), {"refunds", "reach", "your", "card"})
        self.assertEqual(words("Billing > Europe > Refunds: 5 days."), {"billing", "europe", "refunds", "5", "days"}, "the mark between two headings is not a word")
        self.assertEqual(words("the sign-in page."), {"the", "sign-in", "page"}, "a mark inside a word stays")
        self.assertEqual(words(" ... ? "), set())
        for text in texts(CHUNKS) + headed(CHUNKS) + [question for question, _ in QUESTIONS]:
            self.assertEqual(words(text), word_set(text))

    def test_best_is_the_text_that_shares_the_most_words_and_the_first_of_equals(self):
        self.assertEqual(best("refunds in europe", ["invoices in japan", "refunds in europe", "refunds in japan"]), 1)
        self.assertEqual(best("refunds", ["refunds here", "refunds there"]), 0, "the first of two that share as many")
        self.assertEqual(best("Refunds?", ["invoices", "REFUNDS."]), 1, "case and punctuation do not count")
        self.assertEqual(best("refunds refunds refunds", ["refunds", "refunds take days"]), 0, "a word counts once")
        for question, _ in QUESTIONS:
            self.assertEqual(best(question, headed(CHUNKS)), first_best(question, headed(CHUNKS)))

    def test_what_shipped_gives_every_refund_question_the_first_refund_paragraph(self):
        plain = texts(chunks_with_paths(PAGE))
        self.assertEqual([best(question, plain) for question, _ in QUESTIONS], [0, 1, 0, 1, 4])
        europe = QUESTIONS[0][0]
        self.assertEqual([len(words(europe) & words(text)) for text in plain], [1, 0, 1, 0, 0], "the two refund paragraphs share one word with it, and the first wins")
        self.assertEqual([shared(europe, text) for text in plain], [1, 0, 1, 0, 0])

    def test_with_the_headings_every_question_gets_its_chunk(self):
        with_paths = headed(chunks_with_paths(PAGE))
        self.assertEqual([best(question, with_paths) for question, _ in QUESTIONS], [2, 3, 0, 1, 4])
        self.assertEqual([best(question, with_paths) for question, _ in QUESTIONS], [wanted for _, wanted in QUESTIONS])
        europe = QUESTIONS[0][0]
        self.assertEqual([len(words(europe) & words(text)) for text in with_paths], [1, 0, 2, 1, 0], "the chunk for Europe now shares the word Europe as well")

    def test_no_chunks_cannot_be_searched(self):
        with self.assertRaises(ValueError) as caught:
            best("How long do refunds take?", [])
        self.assertEqual(str(caught.exception), "there are no chunks to search")
        with self.assertRaises(ValueError):
            best("How long do refunds take?", headed(chunks_with_paths("")))

    def test_inputs_are_not_modified(self):
        chunks = chunks_with_paths(PAGE)
        before = copy.deepcopy(chunks)
        plain = texts(chunks)
        with_heading(chunks[0])
        best(QUESTIONS[0][0], plain)
        practice_answer.paragraph_chunks(PAGE)
        self.assertEqual(chunks, before)
        self.assertEqual(plain, texts(before))


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its paragraph_chunks replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def paragraph_chunks(text):")
        end = starter.index('if __name__ == "__main__":')
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def answer_body(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        return answer[answer.index("def paragraph_chunks(text):"):answer.index("# --- answer ends ---")].rstrip()

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        return result.stdout.splitlines()[0]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertTrue(result.stdout.startswith("NOT OK: the first paragraph has two lines, and both belong in one chunk; got 'Refunds reach your card within 5 working days.'\n"), result.stdout)
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_a_version_that_returns_nothing(self):
        self.assertEqual(self.first_line_of('def paragraph_chunks(text):\n    return []'),
                         "NOT OK: the first paragraph has two lines, and both belong in one chunk; got None")

    def test_starter_check_catches_a_version_that_forgets_the_end_of_the_page(self):
        body = self.answer_body()
        self.assertEqual(body.count('text.splitlines() + [""]'), 1)
        self.assertEqual(self.first_line_of(body.replace('text.splitlines() + [""]', "text.splitlines()")),
                         "NOT OK: the page has 3 paragraphs; got 2 chunks")

    def test_starter_check_catches_a_version_that_changes_the_path_before_it_closes_the_paragraph(self):
        late = '''def paragraph_chunks(text):
    path = []
    chunks = []
    open_lines = []
    for line in text.splitlines() + [""]:
        if line.strip() and not line.startswith("#"):
            open_lines.append(line.strip())
            continue
        if line.startswith("#"):
            level = len(line) - len(line.lstrip("#"))
            del path[level - 1:]
            path.append(line.lstrip("#").strip())
        if open_lines:
            chunks.append((list(path), " ".join(open_lines)))
            open_lines = []
    return chunks'''
        self.assertEqual(self.first_line_of(late),
                         "NOT OK: both paragraphs under Refunds belong to Billing > Europe > Refunds; got ['Billing', 'Europe', 'Refunds'] and ['Billing', 'Europe', 'Invoices']")

    def test_starter_check_catches_a_version_that_shares_one_path_among_the_chunks(self):
        body = self.answer_body()
        self.assertEqual(body.count("(list(path), "), 1)
        self.assertEqual(self.first_line_of(body.replace("(list(path), ", "(path, ")),
                         "NOT OK: both paragraphs under Refunds belong to Billing > Europe > Refunds; got ['Billing', 'Europe', 'Invoices'] and ['Billing', 'Europe', 'Invoices']")

    def test_starter_check_catches_a_version_that_never_closes_a_heading(self):
        body = self.answer_body()
        self.assertEqual(body.count("            del path[level - 1:]\n"), 1)
        line = self.first_line_of(body.replace("            del path[level - 1:]\n", ""))
        self.assertTrue(line.startswith("NOT OK: expected [(['Billing', 'Europe', 'Refunds'], "), line)

    def test_starter_check_catches_a_version_that_closes_only_one_heading(self):
        body = self.answer_body()
        one = "            if level <= len(path):\n                path.pop()\n"
        self.assertEqual(self.first_line_of(body.replace("            del path[level - 1:]\n", one)),
                         "NOT OK: a page with one line for each paragraph gives the chunks of the worked example")

    def test_a_version_that_collects_the_paragraph_in_a_string_also_prints_the_expected_output(self):
        other = '''def paragraph_chunks(text):
    path = []
    chunks = []
    paragraph = ""
    for line in text.splitlines():
        if line.startswith("#") or not line.strip():
            if paragraph:
                chunks.append((list(path), paragraph))
                paragraph = ""
            if line.startswith("#"):
                level = len(line) - len(line.lstrip("#"))
                path = path[:level - 1] + [line.lstrip("#").strip()]
        elif paragraph:
            paragraph = paragraph + " " + line.strip()
        else:
            paragraph = line.strip()
    if paragraph:
        chunks.append((list(path), paragraph))
    return chunks'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_joins_the_lines_of_a_paragraph(self):
        chunks = practice_answer.paragraph_chunks(practice_answer.LONG_PAGE)
        self.assertEqual(chunks, LONG_CHUNKS)
        self.assertEqual(chunks, grouped_chunks(practice_answer.LONG_PAGE), "the independent grouping agrees")
        self.assertEqual(len(chunks_with_paths(practice_answer.LONG_PAGE)), 4, "one chunk for each line would have made four")
        self.assertEqual(practice_answer.paragraph_chunks(PAGE), chunks_with_paths(PAGE))
        self.assertEqual(practice_answer.paragraph_chunks(""), [])
        self.assertEqual(practice_answer.paragraph_chunks("one\n two \n   \nthree\n# A\nfour\nfive"), [([], "one two"), ([], "three"), (["A"], "four five")],
                         "a line of spaces ends a paragraph too, and the last paragraph needs no empty line")
        self.assertIsNot(chunks[0][0], chunks[1][0])

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        first = "import sys"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(starter, first, "def paragraph_chunks"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(starter, 'if __name__ == "__main__":'))
        page = "# A help page. A heading starts"
        self.assertEqual(segment(starter, page, "# A page whose paragraphs"), segment(text, page, "# Test questions"), "the practice has the page of the worked example")
        functions = "def chunks_with_paths"
        self.assertEqual(segment(starter, functions, "def paragraph_chunks"), segment(text, functions, "def words("), "with the same chunks_with_paths and with_heading")


def derive_trace():
    """Everything the animation needs, from the real functions: every line of
    the page with the path that is open after it, the chunks without and with
    their headings, every question with its score against every chunk both
    ways, how many questions come out right, what the headings cost in
    words, and the practice answer's chunks. The animation's JavaScript port
    must reproduce this exactly."""
    page_lines = PAGE.splitlines()
    chunks = chunks_with_paths(PAGE)
    plain = texts(chunks)
    with_paths = headed(chunks)
    lines = []
    number = 0
    for index, line in enumerate(page_lines):
        # The path that is open after this line is the path a line of text right under it would get.
        entry = {"text": line, "path": chunks_with_paths("\n".join(page_lines[:index + 1] + ["probe"]))[-1][0]}
        if line.startswith("#"):
            entry["level"] = len(line) - len(line.lstrip("#"))
        elif line.strip():
            entry["chunk"] = number
            number += 1
        lines.append(entry)
    questions = []
    for question, wanted in QUESTIONS:
        asked = words(question)
        questions.append({"text": question, "wanted": wanted,
                          "plain": {"scores": [len(asked & words(text)) for text in plain], "pick": best(question, plain)},
                          "headed": {"scores": [len(asked & words(text)) for text in with_paths], "pick": best(question, with_paths)}})
    long_page = practice_answer.LONG_PAGE
    return {
        "lines": lines,
        "chunks": [{"path": path, "text": text, "headed": with_heading((path, text))} for path, text in chunks],
        "questions": questions,
        "right": {"plain": sum(1 for entry in questions if entry["plain"]["pick"] == entry["wanted"]),
                  "headed": sum(1 for entry in questions if entry["headed"]["pick"] == entry["wanted"])},
        "words": {"text": sum(len(text.split()) for text in plain), "path": sum(len(" ".join(path).split()) for path, _ in chunks)},
        "practice": {"lines": len(long_page.splitlines()), "perLine": len(chunks_with_paths(long_page)),
                     "chunks": [{"path": path, "text": text} for path, text in practice_answer.paragraph_chunks(long_page)]},
    }


class AnimationFixtures(unittest.TestCase):
    """The page's animation runs on page.json and replays expected-trace.json;
    both are pinned to the lesson files here, so the picture cannot drift."""

    def test_page_fixture_is_the_lesson_input(self):
        fixture = json.loads((FIXTURES / "page.json").read_text(encoding="utf-8"))
        self.assertEqual(fixture, {"page": PAGE, "questions": [list(entry) for entry in QUESTIONS], "longPage": practice_answer.LONG_PAGE})

    def test_expected_trace_is_what_the_solution_does(self):
        fixture = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        trace = derive_trace()
        self.assertEqual(fixture, trace)
        self.assertEqual([(chunk["path"], chunk["text"]) for chunk in trace["chunks"]], CHUNKS)
        self.assertEqual([line["path"] for line in trace["lines"]][5:8], [["Billing", "United States", "Invoices"], ["Billing", "Europe"], ["Billing", "Europe", "Refunds"]],
                         "the heading Europe closes two headings at once")
        self.assertEqual([line.get("chunk") for line in trace["lines"] if "level" not in line], [0, 1, 2, 3, 4])
        self.assertEqual(trace["right"], {"plain": 3, "headed": 5})
        self.assertEqual(trace["words"], {"text": 41, "path": 16})
        self.assertEqual((trace["practice"]["lines"], trace["practice"]["perLine"], len(trace["practice"]["chunks"])), (9, 4, 3))


if __name__ == "__main__":
    unittest.main()
