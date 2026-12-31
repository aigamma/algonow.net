"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: the chunks are compared with
an independent reading of the page that keeps the open heading of each level
in a dictionary, and the retriever with an independent score
(lesson_support.py). The seeded property checks and the measurement of what
shipped live beside this file in test_measurements.py."""
import copy
import itertools
import json
import re
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, first_best, grouped_chunks, line_chunks, paths, run_alone, run_source_alone, shared, word_set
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


def derive_trace(data=None):
    """Everything the animation needs, from the real functions: every line of
    the page with the path that is open after it, the chunks without and with
    their headings, every question with its score against every chunk both
    ways, how many questions come out right, what the headings cost in
    words, and the practice answer's chunks. The animation's JavaScript port
    must reproduce this exactly. With no input it is the lesson's own page;
    the further inputs of the figure are inputs of the same form as
    page.json."""
    page = data["page"] if data else PAGE
    asked_questions = [tuple(entry) for entry in data["questions"]] if data else QUESTIONS
    long_page = data["longPage"] if data else practice_answer.LONG_PAGE
    page_lines = page.splitlines()
    chunks = chunks_with_paths(page)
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
    for question, wanted in asked_questions:
        asked = words(question)
        questions.append({"text": question, "wanted": wanted,
                          "plain": {"scores": [len(asked & words(text)) for text in plain], "pick": best(question, plain)},
                          "headed": {"scores": [len(asked & words(text)) for text in with_paths], "pick": best(question, with_paths)}})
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


# ------------------------------------------------------------------ further inputs and the limits of the figure

# After each rest the figure replays two further help pages (alternate-inputs.json): a shop of thirteen lines, then a
# grocer of fourteen, four levels deep, traced by derive_trace in alternate-traces.json. captions() is the figure's
# buildTimeline, and limits_broken() its limits in the model's order: the model refuses a page at the first limit it
# breaks, with the reason, and draws only what its captions can state truthfully and its canvas has room for.
DURATIONS = [4.0, 4.4, 4.6, 4.2, 4.8, 3.6, 5.0, 4.2, 4.0]
WALK_ENDS = [0, 1, 3, 4]
WALK = [4.6, 4.2, 4.8, 3.6]
# The heading the two twins share, as the captions name it: the chunks about refunds, both refund chunks.
TOPICS = {"Refunds": ("refunds", "refund"), "Returns": ("returns", "return"), "Invoices": ("invoices", "invoice"),
          "Payments": ("payments", "payment"), "Fees": ("fees", "fee"), "Trials": ("trials", "trial"),
          "Repairs": ("repairs", "repair"), "Delivery": ("delivery", "delivery"), "Pickup": ("pickup", "pickup"),
          "Shipping": ("shipping", "shipping")}


def plural(count, word):
    return f"{count} {word}{'' if count == 1 else 's'}"


def listed(items):
    """Names in a sentence: A, B and C."""
    return ", ".join(items[:-1]) + " and " + items[-1] if len(items) > 1 else "".join(items)


def ops_of(trace):
    """What every heading does to the list: its level, the titles it takes out, and the one it appends."""
    lines = trace["lines"]
    return [{"level": line["level"], "closed": (lines[index - 1]["path"] if index else [])[line["level"] - 1:], "opened": line["path"][-1]}
            if "level" in line else None for index, line in enumerate(lines)]


def words_in_order(text):
    """The words of a text in the order they first appear, as the figure lists them."""
    found = []
    for raw in text.lower().split():
        word = raw.strip(".,:?>")
        if word and word not in found:
            found.append(word)
    return found


def only(a, b):
    """The words of text a that text b does not have."""
    return [word for word in words_in_order(a) if word not in words(b)]


def captions(trace):
    """The nine captions of the figure for a trace, as its buildTimeline writes them."""
    lines, chunks, questions, right, practice = trace["lines"], trace["chunks"], trace["questions"], trace["right"], trace["practice"]
    ops = ops_of(trace)
    asked = questions[0]
    wrong, wanted = chunks[asked["plain"]["pick"]], chunks[asked["wanted"]]
    topic = TOPICS[wanted["path"][-1]]
    headings = sum(1 for line in lines if "level" in line)
    out = [f"A help page of {len(lines)} lines: {headings} headings and {len(chunks)} paragraphs. A heading starts with one # for each level.",
           f"What shipped made one chunk of each paragraph and threw the headings away. Now the two chunks about {topic[0]} differ in one word: "
           f"{only(wrong['text'], wanted['text'])[0]} or {only(wanted['text'], wrong['text'])[0]}."]
    start = 0
    for index, last in enumerate(WALK_ENDS):
        to = next(i for i, line in enumerate(lines) if line.get("chunk") == last)
        first = ops[start]
        name = f"The heading {first['opened']}"
        out.append([
            f"Read the page from the top and keep the open headings in a list. Each heading is appended, and the first paragraph gets a copy of the list: {', '.join(lines[to]['path'])}.",
            f"{name} has level {first['level']}, so it first deletes what is open at level {first['level']} or deeper: {listed(first['closed'])}. Then it is appended, and the next paragraph gets its copy.",
            f"{name} has level {first['level']}, and it closes {len(first['closed'])} headings at once: {listed(first['closed'])}. The paragraphs under it get paths that start {', '.join(lines[start]['path'])}.",
            f"{name} has level {first['level']} and closes everything that was open. The last paragraph gets {', '.join(lines[to]['path'])}.",
        ][index])
        start = to + 1
    lucky = sum(1 for entry in questions if entry["plain"]["pick"] == entry["wanted"] and entry["plain"]["scores"].count(max(entry["plain"]["scores"])) > 1)
    out.append(f"Ask: {asked['text']} The text alone shares {asked['plain']['scores'][asked['wanted']]} word with both {topic[1]} chunks, and the first wins: "
               f"the wrong one, under the heading {wrong['path'][1]}. With its path, the chunk under {wanted['path'][1]} shares {asked['headed']['scores'][asked['wanted']]}.")
    out.append(f"Over all {len(questions)} questions the text alone finds {right['plain']}, and {lucky} of those only by a tie that the order of the page decided. "
               f"With the path in front, all {right['headed']} are right.")
    out.append(f"Practice variation: join the lines of one paragraph into one chunk. A page of {practice['lines']} lines then gives "
               f"{plural(len(practice['chunks']), 'chunk')}, where one chunk for each line makes {practice['perLine']}.")
    return out


W, LEFT, PAGE_X, CHAR, RIGHT, CHUNK_X, ALONE_X = 900, 28, 40, 6.3, 360, 384, 770
PRINTABLE = re.compile(r"[\x20-\x7e]*")
TITLE = re.compile(r"[A-Za-z0-9]+( [A-Za-z0-9]+)*")
LINE_MAX = 50                      # a line of the page ends by the chunk numbers at 360 px
LINES_MAX = 14                     # the last line keeps two lines between it and the question at 332 px
READ_GAP = 0.7                     # a heading's title reaches the list 0.7 s after the bar reaches its line
PRACTICE_MAX = 999999              # three counts of six digits at most end the practice line by 840.7 px
LIMITS = ["fields", "page", "characters", "blank", "spaces", "heading", "skip", "width", "lines", "questions", "question", "long page",
          "practice lines", "paragraphs", "wanted", "end", "first", "appends", "second", "deletes", "third", "at once", "under", "fourth",
          "pace", "ask", "one word", "apart", "topic", "about", "with path", "all", "lucky", "practice", "list", "did", "chunk path",
          "question line", "tally line", "captions pace"]


def split_lines(text):
    """str.splitlines() for a text whose lines end with a line feed, as the model cuts a page."""
    lines = text.split("\n")
    if lines and lines[-1] == "":
        lines.pop()
    return lines


def level_of(line):
    return len(line) - len(line.lstrip("#"))


def is_number(value):
    """A whole number of JSON: JavaScript reads 3.0 as 3, and true is no number."""
    return (isinstance(value, int) and not isinstance(value, bool)) or (isinstance(value, float) and value.is_integer())


def list_text(titles):
    return "path = [" + ", ".join(f'"{title}"' for title in titles) + "]"


def did_text(op):
    return f"level {op['level']}: del path[{op['level'] - 1}:] takes out {', '.join(op['closed']) if op['closed'] else 'nothing'}; append adds {op['opened']}"


def ends(length, x=RIGHT):
    return x + length * CHAR


def limits_broken(data):
    """The limits of the model that `data` breaks, in the model's order; the model refuses at the first. A
    structural fault ends the list where the model could not go on."""
    broken = []
    if not (isinstance(data, dict) and sorted(data) == sorted(["page", "questions", "longPage"])):
        return ["fields"]
    page = data["page"]
    if not isinstance(page, str):
        return ["page"]
    lines = split_lines(page)
    if any(not PRINTABLE.fullmatch(line) for line in lines):
        return ["characters"]
    if any(not line.strip(" ") for line in lines):
        broken.append("blank")
    if any(line != line.strip(" ") for line in lines if line.strip(" ")):
        broken.append("spaces")
    if any(line.startswith("#") and not (line[level_of(line):level_of(line) + 1] == " " and TITLE.fullmatch(line[level_of(line) + 1:])) for line in lines):
        broken.append("heading")
    depth, skip = 0, False
    for line in lines:
        if line.startswith("#"):
            skip = skip or level_of(line) > depth + 1
            depth = min(level_of(line), depth + 1)
    if skip:
        broken.append("skip")
    if any(len(line) > LINE_MAX for line in lines):
        broken.append("width")
    if len(lines) > LINES_MAX:
        broken.append("lines")
    questions = data["questions"]
    if not (isinstance(questions, list) and questions and all(isinstance(entry, list) and len(entry) == 2 and isinstance(entry[0], str)
                                                              and is_number(entry[1]) and entry[1] >= 0 for entry in questions)):
        return broken + ["questions"]
    if any(not (PRINTABLE.fullmatch(question) and question.strip(" ") and question == question.strip(" ")) for question, _ in questions):
        broken.append("question")
    long_page = data["longPage"]
    if not isinstance(long_page, str):
        broken.append("long page")
    else:
        long_lines = split_lines(long_page)
        if len(long_lines) > PRACTICE_MAX:
            broken.append("practice lines")
        if any(not PRINTABLE.fullmatch(line) for line in long_lines):
            broken.append("long page")
    if broken:
        return broken
    # JSON reads 3.0 as 3 in JavaScript: the model sees the number of a chunk, and so does the trace here.
    return run_broken(derive_trace({**data, "questions": [[question, int(wanted)] for question, wanted in questions]}))


def run_broken(trace):
    """The limits of the reading of the page, in the model's order."""
    lines, chunks, questions = trace["lines"], trace["chunks"], trace["questions"]
    if len(chunks) != 5:
        return ["paragraphs"]
    if any(entry["wanted"] >= len(chunks) for entry in questions):
        return ["wanted"]
    broken = []
    at = [next(i for i, line in enumerate(lines) if line.get("chunk") == number) for number in range(5)]
    ops = ops_of(trace)
    if at[4] != len(lines) - 1:
        broken.append("end")
    if at[0] == 0:
        return broken + ["first"]
    if any(ops[i]["closed"] for i in range(at[0])):
        broken.append("appends")
    if at[1] - at[0] != 2:
        return broken + ["second"]
    if not ops[at[0] + 1]["closed"]:
        broken.append("deletes")
    third = ops[at[1] + 1]
    if third is None:
        return broken + ["third"]
    if len(third["closed"]) < 2:
        broken.append("at once")
    if any(ops[i] and ops[i]["level"] <= third["level"] for i in range(at[1] + 2, at[3])):
        broken.append("under")
    if ops[at[3] + 1] is None or ops[at[3] + 1]["level"] != 1:
        broken.append("fourth")
    stretches = [(0, at[0]), (at[0] + 1, at[1]), (at[1] + 1, at[3]), (at[3] + 1, at[4])]
    if any((WALK[k] - 1.0) / (to - start + 1) < READ_GAP for k, (start, to) in enumerate(stretches)):
        broken.append("pace")
    asked = questions[0]
    scores = asked["plain"]["scores"]
    tops = [number for number, score in enumerate(scores) if score == max(scores)]
    if not (max(scores) == 1 and len(tops) == 2 and tops[1] == asked["wanted"]):
        return broken + ["ask"]
    wrong, wanted = chunks[tops[0]], chunks[tops[1]]
    if not (len(only(wrong["text"], wanted["text"])) == 1 and len(only(wanted["text"], wrong["text"])) == 1):
        broken.append("one word")
    a, b = wrong["path"], wanted["path"]
    if not (len(a) == len(b) and len(a) >= 3 and a[1] != b[1] and all(x == y for i, (x, y) in enumerate(zip(a, b)) if i != 1)):
        broken.append("apart")
    if not (b and b[-1] in TOPICS):
        broken.append("topic")
    if b and sum(1 for chunk in chunks if b[-1] in chunk["path"]) != 2:
        broken.append("about")
    headed_scores = asked["headed"]["scores"]
    if not (asked["headed"]["pick"] == asked["wanted"] and headed_scores[asked["wanted"]] >= 2 and headed_scores.count(max(headed_scores)) == 1):
        broken.append("with path")
    if any(entry["headed"]["pick"] != entry["wanted"] for entry in questions):
        broken.append("all")
    if not any(entry["plain"]["pick"] == entry["wanted"] and entry["plain"]["scores"].count(max(entry["plain"]["scores"])) > 1 for entry in questions):
        broken.append("lucky")
    practice = trace["practice"]
    if not len(practice["chunks"]) < practice["perLine"]:
        broken.append("practice")
    if any(ends(len(list_text(line["path"]))) > W - LEFT for line in lines):
        broken.append("list")
    if any(op and ends(len(did_text(op))) > W - LEFT for op in ops):
        broken.append("did")
    if any(ends(len(" > ".join(chunk["path"]) + ":"), CHUNK_X) > ALONE_X - 12.5 for chunk in chunks):
        broken.append("chunk path")
    if ends(len(f"question: {asked['text']}   words shared with each chunk are on the right"), LEFT) > W - LEFT:
        broken.append("question line")
    tally = (f"the {len(questions)} questions get chunks {' '.join(str(entry['plain']['pick']) for entry in questions)} from the text alone, "
             f"and {' '.join(str(entry['headed']['pick']) for entry in questions)} with the path")
    if ends(len(tally), LEFT) > W - LEFT:
        broken.append("tally line")
    if broken:
        return broken
    if max(len(caption) / seconds for caption, seconds in zip(captions(trace), DURATIONS)) > 60:
        return ["captions pace"]
    return []


def skeletons():
    """Every page the limits of its reading allow, as a heading level or P for each line: headings that only append,
    then P0; one heading that deletes, then P1; a heading that closes two or more, then P2 and P3 under it; a heading
    of level 1, then P4; each stretch within its pace, and fourteen lines at most."""
    def tails(depth, lowest):
        for size in range(2, 5):
            for kinds in itertools.product("HP", repeat=size):
                if kinds.count("P") != 2 or kinds[-1] != "P":
                    continue
                found = [[]]
                for kind_of_line in kinds:
                    grown = []
                    for start in found:
                        current = next((item for item in reversed(start) if item != "P"), depth)
                        if kind_of_line == "P":
                            grown.append(start + ["P"])
                        else:
                            grown.extend(start + [level] for level in range(lowest + 1, current + 2))
                    found = grown
                yield from found
    for first in range(1, 5):
        for second in range(1, first + 1):
            for third in range(1, second):
                for tail in tails(third, third):
                    for last in ([1, "P"], [1, 1, "P"], [1, 2, "P"]):
                        lines = list(range(1, first + 1)) + ["P", second, "P", third] + tail + last
                        if len(lines) <= LINES_MAX:
                            yield lines


def widest_question_caption():
    """The longest caption of the question over every page the limits draw: (its length, the skeletons, the twins
    with a topic that some titles fit). The caption names the first question, at most 75 characters (its line ends by
    872 px), the singular of the topic, the second headings of the two twins, and the score with the path, two digits
    at most. Every skeleton is tried, with every pair of twins (paths of three or more that differ only at index 1,
    under a topic no other chunk has in its path) and every topic; the two second headings are as long as the lines of
    the page, the lines of what each heading did, the lists and the chunk paths allow, with every other title a single
    character, as a longer one only takes room."""
    fixed_part = len("Ask: " + " The text alone shares 1 word with both " + " chunks, and the first wins: the wrong one, under the heading "
                     + ". With its path, the chunk under " + " shares " + ".")
    longest, count, fitted = 0, 0, 0
    for lines in skeletons():
        count += 1
        path, after, closed = [], [], {}
        for index, item in enumerate(lines):
            if item != "P":
                closed[index] = path[item - 1:]
                del path[item - 1:]
                path.append(index)
            after.append(list(path))
        chunk_lines = [index for index, item in enumerate(lines) if item == "P"]
        for wrong, wanted in itertools.combinations(range(5), 2):
            a, b = after[chunk_lines[wrong]], after[chunk_lines[wanted]]
            if len(a) != len(b) or len(a) < 3 or a[1] == b[1]:
                continue
            same = {y: x for place, (x, y) in enumerate(zip(a, b)) if place != 1 and x != y}   # one title, where the twins share it
            A, B, T = a[1], b[1], a[-1]
            if any(T in [same.get(h, h) for h in after[chunk_lines[c]]] for c in range(5) if c not in (wrong, wanted)):
                continue

            def terms(headings):
                named = [same.get(h, h) for h in headings]
                return sum(1 for h in named if h not in (A, B, T)), named.count(A), named.count(B), named.count(T)
            rows = []      # (characters besides A, B and the topic; how often A, B and the topic count; the room)
            for index, item in enumerate(lines):
                p = after[index]
                if item != "P":
                    own_part, ka, kb, kt = terms([index])
                    rows.append((item + 1 + own_part, ka, kb, kt, LINE_MAX))
                    shut = closed[index]
                    rest, ka2, kb2, kt2 = terms(shut) if shut else (len("nothing"), 0, 0, 0)
                    rows.append((46 + rest + 2 * max(0, len(shut) - 1) + own_part, ka + ka2, kb + kb2, kt + kt2, 81))
                rest, ka, kb, kt = terms(p)
                if p:
                    rows.append((7 + rest + 4 * len(p), ka, kb, kt, 81))
                if item == "P":
                    rows.append((rest + 3 * (len(p) - 1) + 1, ka, kb, kt, 59))
            for topic, (_, singular) in TOPICS.items():
                room_a = room_b = room_both = LINE_MAX
                fits = True
                for spent, ka, kb, kt, room in rows:
                    spare = room - spent - kt * len(topic)
                    assert ka <= 1 and kb <= 1
                    if ka and kb:
                        room_both = min(room_both, spare)
                    elif ka:
                        room_a = min(room_a, spare)
                    elif kb:
                        room_b = min(room_b, spare)
                    elif spare < 0:
                        fits = False
                both = min(room_a + room_b, room_both)
                if fits and room_a >= 1 and room_b >= 1 and both >= 2:
                    fitted += 1
                    longest = max(longest, fixed_part + 75 + len(singular) + both + 2)
    return longest, count, fitted


def split_page(text):
    lines = text.split("\n")
    if lines and lines[-1] == "":
        lines.pop()
    return lines


def long_titles(a, b, B="B", w="W", z="Z"):
    """Second headings as long as the lines of what each heading did allow: the twins are chunks 0 and 2, under
    Delivery, and the heading of level 1 after chunk 3 takes out a, B and w."""
    page = [f"# {a}", f"## {b}", "### Delivery", "Delivery takes 2 days.", "### Fees", "Fees are shown at checkout.", f"## {B}",
            "### Delivery", "Delivery takes 5 days.", f"### {w}", "Returns are free.", f"# {z}", "Sign in with a code."]
    return {"page": "\n".join(page) + "\n",
            "questions": [[f"How long does delivery take for {B}?", 2], ["How much are the fees?", 1], ["Can I get help?", 0]],
            "longPage": "# Delivery\nDelivery takes 2 days.\nIt can take longer.\n"}


def widest(question, A="Orders Placed Through Stores", B="B C D E F G H J K L M N"):
    """The page whose caption of the question is the longest the limits allow: a first question of 75 characters,
    the second heading of the wrong twin opened while the first stretch only appends, and that of the right twin
    taken out by the heading of level 1 after it, each line of what they did ending at 870.3 px."""
    page = ["# S", f"## {A}", "### Pickup", "Pickup opens at 9.", "### X", "Fees are shown at checkout.", "# S", "Prices include sales tax.",
            f"## {B}", "### Pickup", "Pickup opens at 11.", "# Q", "Sign up with an email."]
    return {"page": "\n".join(page) + "\n",
            "questions": [[question, 3], ["Where are the fees shown?", 1], ["When does pickup open in the first store?", 0]],
            "longPage": "# Pickup\nPickup opens at 9.\nBring your code.\n"}


WIDEST_QUESTION = "When does pickup open for B C D E F G H J K L M N, and who can help me now?"


def limit_cases():
    """(name, input, the limits it breaks) for every edge: pages just inside, drawn, and just outside, refused."""
    own = json.loads((FIXTURES / "page.json").read_text(encoding="utf-8"))
    shop, grocer = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))

    def but(base, **changes):
        return {**copy.deepcopy(base), **copy.deepcopy(changes)}

    def without(base, name):
        return {key: value for key, value in copy.deepcopy(base).items() if key != name}

    def paged(base, lines):
        return but(base, page="\n".join(lines) + "\n")

    def edit(base, index, text):
        lines = split_page(base["page"])
        lines[index] = text
        return paged(base, lines)

    def insert(base, index, text):
        lines = split_page(base["page"])
        lines.insert(index, text)
        return paged(base, lines)

    def drop(base, *indexes):
        return paged(base, [line for index, line in enumerate(split_page(base["page"])) if index not in indexes])

    def asked(base, index, question):
        data = copy.deepcopy(base)
        data["questions"][index] = question
        return data

    def renamed(base, old, new):
        return paged(base, [f"{line[:line.index(' ') + 1]}{new}" if line.startswith("#") and line[line.index(" ") + 1:] == old else line
                            for line in split_page(base["page"])])

    def practice_of(lines):
        return "# Billing\nRefunds reach your card.\nWeekends do not count.\n" + "\n" * (lines - 3)

    return [
        # Drawn: the lesson's page, the two further pages, and pages at an edge.
        ("the lesson's page", own, []),
        ("the shop", shop, []),
        ("the grocer", grocer, []),
        ("a chunk number written as 2.0", asked(own, 0, [own["questions"][0][0], 2.0]), []),
        ("a title with a digit", renamed(own, "Password", "Password 2"), []),
        ("a line of fifty characters", edit(own, 13, "Reset your password from the sign-in page on time."), []),
        ("a line of what a heading did that ends at its margin", renamed(own, "Password", "Password and Sign In Options"), []),
        ("a chunk path that ends at its margin", long_titles("Customer Service", "Orders Placed Through Stores"), []),
        ("a third stretch of five lines", insert(shop, 8, "### Care"), []),
        ("sixteen questions", but(own, questions=own["questions"] * 3 + [own["questions"][4]]), []),
        ("a practice page that joins into one chunk", but(own, longPage="# Billing\nRefunds reach your card.\nWeekends do not count.\n"), []),
        ("a practice page of 999999 lines", but(own, longPage=practice_of(999999)), []),
        ("the widest caption", widest(WIDEST_QUESTION), []),
        # Refused: the input.
        ("an input without its practice page", without(own, "longPage"), ["fields"]),
        ("an input with a key more", but(own, seed=3), ["fields"]),
        ("an input with a key renamed", {"text": own["page"], "questions": copy.deepcopy(own["questions"]), "longPage": own["longPage"]}, ["fields"]),
        ("a list for the input", [copy.deepcopy(own)], ["fields"]),
        ("no input at all", None, ["fields"]),
        ("the page as a number", but(own, page=7), ["page"]),
        ("the page as a list of lines", but(own, page=split_page(own["page"])), ["page"]),
        ("a tab in a line", edit(own, 3, "Refunds reach your card\twithin 10 working days."), ["characters"]),
        ("a letter with an accent", edit(own, 6, "## Europ\u00e9"), ["characters"]),
        ("a page with a carriage return", but(own, page=own["page"].replace("\n", "\r\n")), ["characters"]),
        ("an empty line", insert(drop(own, 13), 4, ""), ["blank"]),
        ("a line of spaces", insert(drop(own, 13), 4, "   "), ["blank"]),
        ("a line with a space at its end", edit(own, 3, "Refunds reach your card within 10 working days. "), ["spaces"]),
        ("a line with a space at its start", edit(own, 3, " Refunds reach your card within 10 working days."), ["spaces"]),
        ("a heading without its space", edit(own, 0, "#Billing"), ["heading"]),
        ("a heading without a title", edit(own, 11, "#"), ["heading"]),
        ("a heading of two spaces", edit(own, 0, "#  Billing"), ["heading"]),
        ("a title with a hyphen", edit(own, 12, "## Pass-word"), ["heading"]),
        ("a title with a colon", edit(own, 12, "## Password:"), ["heading"]),
        ("a title of two spaces between words", edit(own, 1, "## United  States"), ["heading"]),
        ("a heading that skips a level", drop(own, 1), ["skip"]),
        ("a line of fifty-one characters", edit(own, 13, "Reset your password from the sign-in page, on time."), ["width"]),
        ("fifteen lines", insert(own, 13, "### Reset"), ["lines"]),
        ("the questions as text", but(own, questions="How long do refunds take in Europe?"), ["questions"]),
        ("no questions", but(own, questions=[]), ["questions"]),
        ("a chunk number as text", asked(own, 1, ["When are invoices issued in Europe?", "3"]), ["questions"]),
        ("a chunk number below 0", asked(own, 1, ["When are invoices issued in Europe?", -1]), ["questions"]),
        ("a chunk number of 2.5", asked(own, 1, ["When are invoices issued in Europe?", 2.5]), ["questions"]),
        ("a chunk number that is true", asked(own, 1, ["When are invoices issued in Europe?", True]), ["questions"]),
        ("a question without its chunk", asked(own, 1, ["When are invoices issued in Europe?"]), ["questions"]),
        ("a question of three parts", asked(own, 1, ["When are invoices issued in Europe?", 3, 3]), ["questions"]),
        ("a question that is a number", asked(own, 1, [7, 3]), ["questions"]),
        ("an empty question", asked(own, 1, ["", 3]), ["question"]),
        ("a question with a space at its start", asked(own, 1, [" When are invoices issued in Europe?", 3]), ["question"]),
        ("a question with a letter with an accent", asked(own, 1, ["When are invoices issued in Europ\u00e9?", 3]), ["question"]),
        ("no practice page", but(own, longPage=None), ["long page"]),
        ("a practice page with a letter with an accent", but(own, longPage="# Billing\nRefunds reach your card.\nCaf\u00e9 cards do not count.\n"), ["long page"]),
        ("a practice page of a million lines", but(own, longPage=practice_of(1000000)), ["practice lines"]),
        # Refused: the reading of the page.
        ("four paragraphs", drop(own, 13), ["paragraphs"]),
        ("six paragraphs", insert(shop, 8, "Bags fit in the overhead bin."), ["paragraphs"]),
        ("a question that wants chunk 5", asked(own, 4, ["How do I reset my password?", 5]), ["wanted"]),
        ("a heading after the last paragraph", paged(shop, split_page(shop["page"]) + ["## More"]), ["end"]),
        ("a page that opens with a paragraph", paged(shop, ["Welcome to the shop."] + [line for index, line in enumerate(split_page(shop["page"])) if index != 7]), ["first"]),
        ("a first stretch that closes a heading", insert(shop, 1, "## Kids"), ["appends"]),
        ("two headings between the first two paragraphs", insert(shop, 5, "#### Fit"), ["second"]),
        ("a heading after the first paragraph that closes nothing", edit(own, 4, "#### Invoices"), ["deletes", "about", "did"]),
        ("the third paragraph right after the second", drop(own, 6, 7), ["third"]),
        ("a third heading that closes one", edit(own, 6, "### Europe"), ["at once", "under", "apart", "with path", "all", "did"]),
        ("a heading at the level of the third between its paragraphs", edit(own, 9, "## Invoices"), ["under", "all"]),
        ("a heading of level 2 after the fourth paragraph", edit(own, 11, "## Access"), ["fourth"]),
        ("the last paragraph right after the fourth", drop(own, 11, 12), ["fourth"]),
        ("a third stretch of six lines", insert(insert(drop(shop, 11), 8, "### Care"), 7, "### Dust"), ["pace"]),
        ("a last stretch of four lines", insert(shop, 12, "### Change"), ["pace"]),
        ("a first question that shares two words with the twins", asked(own, 0, ["How long do refunds take to reach Europe?", 2]), ["ask"]),
        ("a first question that three chunks share a word with", asked(own, 0, ["How long do refunds take in Europe, says this page?", 2]), ["ask"]),
        ("a first question answered by the first twin", asked(own, 0, ["How long do refunds take in United States?", 0]), ["ask"]),
        ("twins that differ in two words", edit(own, 8, "Refunds reach your card within 5 business days."), ["one word"]),
        ("twins under the same path", edit(own, 6, "## United States"), ["apart", "with path", "all", "did"]),
        ("twins two levels deep", paged(own, ["# Billing", "## United States", "Refunds reach your card within 10 working days.", "## Canada",
                                              "Invoices are issued on day 1 of each month.", "# Billing", "## Europe", "Refunds reach your card within 5 working days.",
                                              "Invoices are issued on day 28 of each month.", "# Access", "Reset your password from the sign-in page."]), ["apart", "topic"]),
        ("twins under last headings that differ", edit(own, 7, "### Returns"), ["apart", "about"]),
        ("twins under paths of different lengths", insert(shop, 9, "#### Care"), ["apart", "topic", "about"]),
        ("twins under a heading the captions do not know", renamed(own, "Refunds", "Refund Rules"), ["topic"]),
        ("twins under a heading named constructor", renamed(own, "Refunds", "constructor"), ["topic"]),
        ("a third chunk about returns", paged(shop, [line for index, line in enumerate(split_page(shop["page"])) if index != 8][:7]
                                                 + ["### Returns"] + [line for index, line in enumerate(split_page(shop["page"])) if index != 8][7:]), ["about", "with path", "all"]),
        ("a first question that the path does not decide", asked(own, 0, ["How long do refunds take?", 2]), ["with path", "all"]),
        ("a first question that the path gives to another chunk", asked(own, 0, ["How long do refunds take for United States cards in Europe?", 2]), ["with path", "all"]),
        ("a first question that a later chunk ties with the path", asked(renamed(shop, "Email", "Login"), 0, ["How long do returns of bags take, account login?", 3]), ["with path"]),
        ("a question that the path gets wrong", asked(own, 1, ["When are invoices issued in Europe?", 1]), ["all"]),
        ("no question won by a tie", but(own, questions=[own["questions"][0], own["questions"][1], own["questions"][4]]), ["lucky"]),
        ("a practice page that joins nothing", but(own, longPage="# Billing\nRefunds reach your card.\n"), ["practice"]),
        ("a list past its margin", long_titles("Customer Service and Support", "Orders Placed Through Store"), ["list", "chunk path"]),
        ("a line of what a heading did a character past its margin", renamed(own, "Password", "Passwords and Sign In Options"), ["did"]),
        ("a chunk path a character past its margin", long_titles("Customer Services", "Orders Placed Through Stores"), ["chunk path"]),
        ("a second heading of the wrong twin a character longer", widest(WIDEST_QUESTION, A="Orders Placed Through a Store"), ["did"]),
        ("a second heading of the right twin a character longer", widest(WIDEST_QUESTION, B="BB C D E F G H J K L M N"), ["did"]),
        ("a first question a character longer", widest(WIDEST_QUESTION + "!"), ["question line"]),
        ("seventeen questions", but(own, questions=own["questions"] * 3 + own["questions"][3:5]), ["tally line"]),
        ("several limits at once", edit(edit(own, 3, "Refunds reach your card within 10 working days. "), 12, "## Pass-word"), ["spaces", "heading"]),
    ]

FURTHER_CAPTIONS = [
    [
        "A help page of 13 lines: 8 headings and 5 paragraphs. A heading starts with one # for each level.",
        "What shipped made one chunk of each paragraph and threw the headings away. Now the two chunks about returns differ in one word: 30 or 14.",
        "Read the page from the top and keep the open headings in a list. Each heading is appended, and the first paragraph gets a copy of the list: Orders, Shoes, Returns.",
        "The heading Sizes has level 3, so it first deletes what is open at level 3 or deeper: Returns. Then it is appended, and the next paragraph gets its copy.",
        "The heading Bags has level 2, and it closes 2 headings at once: Shoes and Sizes. The paragraphs under it get paths that start Orders, Bags.",
        "The heading Account has level 1 and closes everything that was open. The last paragraph gets Account, Email.",
        "Ask: How long do returns of bags take? The text alone shares 1 word with both return chunks, and the first wins: the wrong one, under the heading Shoes. With its path, the chunk under Bags shares 2.",
        "Over all 4 questions the text alone finds 3, and 1 of those only by a tie that the order of the page decided. With the path in front, all 4 are right.",
        "Practice variation: join the lines of one paragraph into one chunk. A page of 8 lines then gives 2 chunks, where one chunk for each line makes 4.",
    ],
    [
        "A help page of 14 lines: 9 headings and 5 paragraphs. A heading starts with one # for each level.",
        "What shipped made one chunk of each paragraph and threw the headings away. Now the two chunks about pickup differ in one word: 9 or 11.",
        "Read the page from the top and keep the open headings in a list. Each heading is appended, and the first paragraph gets a copy of the list: Shop, Canada, Groceries, Delivery.",
        "The heading Pickup has level 4, so it first deletes what is open at level 4 or deeper: Delivery. Then it is appended, and the next paragraph gets its copy.",
        "The heading Mexico has level 2, and it closes 3 headings at once: Canada, Groceries and Pickup. The paragraphs under it get paths that start Shop, Mexico.",
        "The heading Help has level 1 and closes everything that was open. The last paragraph gets Help.",
        "Ask: What time does pickup open for Mexico? The text alone shares 1 word with both pickup chunks, and the first wins: the wrong one, under the heading Canada. With its path, the chunk under Mexico shares 2.",
        "Over all 5 questions the text alone finds 4, and 2 of those only by a tie that the order of the page decided. With the path in front, all 5 are right.",
        "Practice variation: join the lines of one paragraph into one chunk. A page of 11 lines then gives 3 chunks, where one chunk for each line makes 5.",
    ],
]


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


    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        """After each rest the figure replays two further help pages (alternate-inputs.json): a shop of thirteen
        lines and a grocer of fourteen. Their traces (alternate-traces.json) are what the real functions give, the
        chunks and paths are what the independent reading of a page gives, every score and pick is the independent
        one, and the captions say what was measured."""
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        traces = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))
        self.assertEqual(len(inputs), 2)
        self.assertEqual([derive_trace(data) for data in inputs], traces)
        own = json.loads((FIXTURES / "page.json").read_text(encoding="utf-8"))
        self.assertEqual(derive_trace(own), derive_trace(), "the lesson's own page is traced as before")
        self.assertEqual(limits_broken(own), [])
        for data, trace in zip(inputs, traces):
            self.assertEqual(limits_broken(data), [])
            self.assertEqual([(chunk["path"], chunk["text"]) for chunk in trace["chunks"]], line_chunks(data["page"]), "the independent reading agrees")
            self.assertEqual([line["path"] for line in trace["lines"]], paths(data["page"].splitlines()))
            plain = [chunk["text"] for chunk in trace["chunks"]]
            with_paths = [chunk["headed"] for chunk in trace["chunks"]]
            for (question, wanted), entry in zip(data["questions"], trace["questions"]):
                self.assertEqual((entry["text"], entry["wanted"]), (question, wanted))
                self.assertEqual(entry["plain"]["scores"], [shared(question, text) for text in plain])
                self.assertEqual(entry["headed"]["scores"], [shared(question, text) for text in with_paths])
                self.assertEqual((entry["plain"]["pick"], entry["headed"]["pick"]), (first_best(question, plain), first_best(question, with_paths)))
            practice = trace["practice"]
            self.assertEqual([(chunk["path"], chunk["text"]) for chunk in practice["chunks"]], grouped_chunks(data["longPage"]))
            self.assertEqual((practice["lines"], practice["perLine"]), (len(data["longPage"].splitlines()), len(line_chunks(data["longPage"]))))
        shop, grocer = traces
        features = [(len(trace["lines"]), sum(1 for line in trace["lines"] if "level" in line), max(len(line["path"]) for line in trace["lines"]),
                     [trace["questions"][0]["plain"]["pick"], trace["questions"][0]["wanted"]], trace["chunks"][trace["questions"][0]["wanted"]]["path"][-1],
                     trace["right"], (trace["practice"]["lines"], trace["practice"]["perLine"], len(trace["practice"]["chunks"]))) for trace in traces]
        self.assertEqual(features, [(13, 8, 3, [0, 3], "Returns", {"plain": 3, "headed": 4}, (8, 4, 2)), (14, 9, 4, [1, 3], "Pickup", {"plain": 4, "headed": 5}, (11, 5, 3))])
        self.assertEqual([op["closed"] for op in ops_of(grocer) if op and len(op["closed"]) > 1], [["Canada", "Groceries", "Pickup"], ["Shop", "Mexico", "Groceries", "Pickup"]],
                         "the heading Mexico closes three at once, and Help closes all four that are open")
        self.assertEqual([[only(trace["chunks"][a]["text"], trace["chunks"][b]["text"]) for a, b in ((first, second), (second, first))]
                          for trace, (first, second) in zip(traces, ((0, 3), (1, 3)))], [[["30"], ["14"]], [["9"], ["11"]]], "the twins differ in one word")
        self.assertEqual([captions(trace) for trace in traces], FURTHER_CAPTIONS)
        for trace in traces:
            for caption, seconds in zip(captions(trace), DURATIONS):
                self.assertLessEqual(len(caption) / seconds, 60)
                self.assertNotRegex(caption, "[\u2014\u2013]")
        self.assertEqual(captions(derive_trace()), captions(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))))

    def test_the_limits_of_the_figure_turn_away_what_it_cannot_draw_each_at_its_edge(self):
        """Each page at an edge is drawn, or refused at the limit it breaks: the same cases as the node suite, whose
        model refuses each at the first of these keys, with the reason. No page the limits draw has a caption faster
        than 56.6 characters a second, so the check of the pace refuses nothing the other limits let through."""
        cases = limit_cases()
        self.assertEqual((len(cases), len({name for name, _, _ in cases})), (91, 91))
        for name, data, keys in cases:
            with self.subTest(name):
                self.assertEqual(limits_broken(data), keys)
        drawn = {name: data for name, data, keys in cases if not keys}
        self.assertEqual(len(drawn), 13)
        self.assertEqual({keys[0] for _, _, keys in cases if keys}, set(LIMITS) - {"captions pace"}, "every limit but the pace of the captions refuses a case first")
        trace_of = {name: derive_trace({**data, "questions": [[question, int(wanted)] for question, wanted in data["questions"]]}) for name, data in drawn.items()}
        # The edges, in characters and where they end: a line of the page, the line of what a heading did, a chunk
        # path, the line of the first question, the line of the picks, and the counts of the practice page.
        widths = {
            "a line of fifty characters": max(len(line) for line in drawn["a line of fifty characters"]["page"].splitlines()),
            "a line of what a heading did that ends at its margin": max(len(did_text(op)) for op in ops_of(trace_of["a line of what a heading did that ends at its margin"]) if op),
            "a chunk path that ends at its margin": max(len(" > ".join(chunk["path"]) + ":") for chunk in trace_of["a chunk path that ends at its margin"]["chunks"]),
            "the widest caption": len(f"question: {WIDEST_QUESTION}   words shared with each chunk are on the right"),
        }
        self.assertEqual(widths, {"a line of fifty characters": 50, "a line of what a heading did that ends at its margin": 81,
                                  "a chunk path that ends at its margin": 59, "the widest caption": 133})
        self.assertEqual([round(ends(50, PAGE_X), 1), round(ends(81), 1), round(ends(82), 1), round(ends(59, CHUNK_X), 1), round(ends(60, CHUNK_X), 1),
                          round(ends(133, LEFT), 1), round(ends(134, LEFT), 1)], [355.0, 870.3, 876.6, 755.7, 762.0, 865.9, 872.2])
        self.assertEqual((len(trace_of["sixteen questions"]["questions"]), trace_of["a practice page of 999999 lines"]["practice"]["lines"]), (16, 999999))
        self.assertEqual(captions(trace_of["a practice page that joins into one chunk"])[8],
                         "Practice variation: join the lines of one paragraph into one chunk. A page of 3 lines then gives 1 chunk, where one chunk for each line makes 2.")
        # The fastest caption the limits allow is the question's: a first question of 75 characters, second headings
        # of 28 and 23, and the two chunks about pickup. Every skeleton of a page bounds it at 283 characters in 5 s.
        widest_trace = trace_of["the widest caption"]
        question = captions(widest_trace)[6]
        self.assertEqual((len(question), len(WIDEST_QUESTION), [len(chunk["path"][1]) for chunk in widest_trace["chunks"] if chunk["path"][-1] == "Pickup"]), (283, 75, [28, 23]))
        self.assertEqual(round(len(question) / 5.0, 1), 56.6)
        self.assertEqual(widest_question_caption(), (283, 198, 560))
        for name, trace in trace_of.items():
            with self.subTest(name):
                self.assertLessEqual(max(len(caption) / seconds for caption, seconds in zip(captions(trace), DURATIONS)), 56.6 + 1e-9)


if __name__ == "__main__":
    unittest.main()
