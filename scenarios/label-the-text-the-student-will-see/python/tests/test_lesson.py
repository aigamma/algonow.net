"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every label is compared with
one found another way, from the place of each sign among the words, without
cutting any text (lesson_support.py). The seeded property checks and the
measurement of what shipped live beside this file in test_measurements.py."""
import copy
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, both_ends, everything, expected, first_words, label_by_places, run_alone, run_source_alone
from seen_text import practice_answer, starter
from seen_text.solution import LIMIT, SIGNS, TICKETS, changed, cut, labels_seen, labels_shipped, teacher

TEXTS = dict(TICKETS)
WHOLE = {"t01": "cancel", "t02": "refund", "t03": "bug", "t04": "cancel", "t05": "question", "t06": "refund", "t07": "bug", "t08": "question", "t09": "cancel", "t10": "refund", "t11": "cancel", "t12": "bug"}
CHANGED = ["t04", "t06", "t07", "t09", "t11"]
SEEN = {ticket: ("question" if ticket in CHANGED else label) for ticket, label in WHOLE.items()}


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_twelve_tickets_of_nine_to_26_words(self):
        self.assertEqual([ticket for ticket, text in TICKETS], [f"t{number:02d}" for number in range(1, 13)])
        self.assertEqual([len(text.split()) for ticket, text in TICKETS], [12, 15, 14, 20, 10, 22, 19, 9, 22, 13, 26, 9])
        self.assertEqual([LIMIT, SIGNS], [12, [("cancel", "cancel"), ("refund", "refund"), ("error", "bug")]])
        self.assertEqual(sum(1 for text in TEXTS.values() if len(text.split()) > LIMIT), 8, "eight tickets are longer than the student reads")

    def test_words_are_cut_with_split_a_slice_and_join(self):
        self.assertEqual(["Please Cancel it".lower(), "cancel" in "please cancel it", "cancel" in "please stop it"], ["please cancel it", True, False])
        self.assertEqual(["a b c d".split()[:2], " ".join(["a", "b"]), "a b".split()[:5], [1, 2, 3][len([1, 2, 3]) - 2:], [1, 2, 3][-0:]], [["a", "b"], "a b", ["a", "b"], [2, 3], [1, 2, 3]],
                         "a slice past the end takes what there is, and a slice from minus zero takes everything")
        out = {}
        out["t01"] = "cancel"
        self.assertEqual([out, ["t04"] != ["t04", "t06"], f"{'t01':<8}{12:<7}|"], [{"t01": "cancel"}, True, "t01     12     |"])
        note = "12 of 20 words"
        note = note + ", and not the request"
        self.assertEqual(note, "12 of 20 words, and not the request", "a text is made longer by putting two together")

    def test_the_teacher_stand_in_gives_the_first_sign_that_a_text_holds(self):
        self.assertEqual([teacher(text) for ticket, text in TICKETS], list(WHOLE.values()))
        self.assertEqual([teacher("I want a refund, or else I cancel"), teacher("An ERROR again"), teacher("nothing of the kind"), teacher("")], ["cancel", "bug", "question", "question"],
                         "the signs are tried in their order, whatever the order in the text, and capitals do not matter")
        for text in TEXTS.values():
            self.assertEqual(teacher(text), label_by_places(text, SIGNS, everything))

    def test_cut_gives_the_first_words_of_a_text(self):
        self.assertEqual([cut("a b c d e", 3), cut("a b", 3), cut("  a   b  c ", 2), cut("a b c", 0), cut("", 4)], ["a b c", "a b", "a b", "", ""])
        self.assertEqual(cut(TEXTS["t04"], LIMIT), "Hello, I have been a customer for three years and I was", "the request of this ticket is in the words that are cut off")
        for text in TEXTS.values():
            self.assertEqual(len(cut(text, LIMIT).split()), min(LIMIT, len(text.split())))

    def test_what_shipped_labels_the_whole_ticket(self):
        self.assertEqual(labels_shipped(TICKETS), WHOLE)
        self.assertEqual(labels_shipped([]), {})

    def test_labels_seen_are_the_labels_of_the_cut_texts(self):
        self.assertEqual(labels_seen(TICKETS, LIMIT), SEEN)
        for ticket, text in TICKETS:
            self.assertEqual(labels_seen(TICKETS, LIMIT)[ticket], label_by_places(text, SIGNS, first_words(LIMIT)), ticket)
        self.assertEqual([labels_seen(TICKETS, 100), labels_seen(TICKETS, 26)], [WHOLE, WHOLE], "a cut that is as long as the longest ticket changes nothing")
        self.assertEqual(set(labels_seen(TICKETS, 0).values()), {"question"}, "a student that reads nothing can be told nothing")

    def test_changed_names_the_tickets_whose_label_depends_on_words_past_the_cut(self):
        self.assertEqual(changed(TICKETS, LIMIT), CHANGED)
        self.assertEqual([len(changed(TICKETS, limit)) for limit in (0, 6, 12, 18, 20, 26)], [10, 6, 5, 4, 0, 0], "the longer the student reads, the fewer labels depend on what it does not see")
        self.assertEqual(changed([], LIMIT), [])

    def test_the_count_has_its_limits(self):
        both = [("x", "I asked for a refund last year and got it, thanks. This time the reason is another one: please cancel.")]
        self.assertEqual([labels_shipped(both)["x"], labels_seen(both, LIMIT)["x"], changed(both, LIMIT)], ["cancel", "refund", ["x"]],
                         "a label can change into another label, and not only into a question")
        self.assertEqual(teacher("We had to cancel the meeting because of a terror alert"), "cancel", "the stand-in looks for letters and knows no meaning")
        self.assertEqual(teacher("a terror alert"), "bug", "and it finds a sign inside another word")

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy([TICKETS, SIGNS])
        first = labels_seen(TICKETS, LIMIT)
        first["t01"] = "changed"
        self.assertEqual(labels_seen(TICKETS, LIMIT), SEEN, "every call builds a new dictionary")
        changed(TICKETS, LIMIT)
        self.assertEqual([TICKETS, SIGNS], before)


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its cut replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def cut(text, limit):")
        end = source.index("def labels_shipped(tickets):")
        return source[:start] + body + "\n\n\n" + source[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    def version(self, guard, tail, last):
        return f'''def cut(text, limit):
    words = text.split()
{guard}    head = limit // 2
    tail = {tail}
    return " ".join(words[:head] + {last})'''

    GUARD = '    if len(words) <= limit:\n        return " ".join(words)\n'

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: of ten words and a limit of 4, the first two and the last two are kept; got 'a b c d'\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual([starter.cut(TEXTS["t04"], LIMIT), starter.changed(TICKETS, LIMIT)], [cut(TEXTS["t04"], LIMIT), CHANGED], "as shipped, the cut is that of the worked example")

    def test_starter_check_catches_a_version_that_cuts_a_short_text_as_well(self):
        self.assertEqual(self.first_line_of(self.version("", "limit - head", "words[len(words) - tail:]")), "NOT OK: a text that is not longer than the limit comes back as it is; got 'a b b c'")

    def test_starter_check_catches_a_version_that_takes_half_from_each_end(self):
        self.assertEqual(self.first_line_of(self.version(self.GUARD, "limit // 2", "words[len(words) - tail:]")), "NOT OK: with a limit of 5, two words come from the start and three from the end; got 'a b f g'")

    def test_starter_check_catches_a_version_that_slices_from_minus_zero(self):
        self.assertEqual(self.first_line_of(self.version(self.GUARD, "limit - head", "words[-tail:]")), "NOT OK: with a limit of 0 nothing is kept; got 'a b c'")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def cut(text, limit):
    words = text.split()
    kept = []
    for place, word in enumerate(words):
        if len(words) <= limit or place < limit // 2 or place >= len(words) - (limit - limit // 2):
            kept.append(word)
    return " ".join(kept)'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_keeps_the_start_and_the_end_of_a_long_text(self):
        answer = practice_answer.cut
        self.assertEqual([practice_answer.TICKETS, practice_answer.LIMIT, practice_answer.SIGNS], [TICKETS, LIMIT, SIGNS], "the practice has the tickets of the worked example")
        self.assertEqual([answer("a b c d e f g h i j", 4), answer("a b c", 4), answer("a b c d e f g", 5), answer("a b c", 0), answer("a b c d", 4), answer("a b c d e", 1), answer("", 3)],
                         ["a b i j", "a b c", "a b e f g", "", "a b c d", "e", ""])
        self.assertEqual(answer(TEXTS["t04"], LIMIT), "Hello, I have been a customer but now please cancel my plan.")
        self.assertEqual([answer("  a   b ", 4), answer(" a  b c   d e ", 2)], ["a b", "a e"], "single spaces between the words, as the cut of the worked example gives them")
        for ticket, text in TICKETS:
            self.assertEqual(len(answer(text, LIMIT).split()), min(LIMIT, len(text.split())), "never more words than the limit")
            self.assertEqual(practice_answer.teacher(answer(text, LIMIT)), label_by_places(text, SIGNS, both_ends(LIMIT)), ticket)
        self.assertEqual([practice_answer.changed(TICKETS, LIMIT), practice_answer.labels_seen(TICKETS, LIMIT)["t11"]], [["t11"], "question"])

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        first = "import sys"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(source, first, "def cut(text, limit):"))
        self.assertEqual(segment(answer, "def labels_shipped(tickets):"), segment(source, "def labels_shipped(tickets):"))
        self.assertEqual(segment(source, "LIMIT = 12", "def cut("), segment(text, "LIMIT = 12", "def cut("), "the practice has the tickets and the teacher of the worked example")
        self.assertEqual(segment(source, "def labels_shipped(", 'if __name__ == "__main__":'), segment(text, "def labels_shipped(", 'if __name__ == "__main__":'), "and its three functions")
        self.assertIn('    return " ".join(text.split()[:limit])\n', source)


def derive_trace():
    """Everything the animation shows, from the real functions: for every
    ticket its number of words, the place of the word that decides its
    label, its label from the whole text and from the cut text, and
    whether the two differ; the totals; and the practice variation."""
    whole = labels_shipped(TICKETS)
    seen = labels_seen(TICKETS, LIMIT)
    moved = changed(TICKETS, LIMIT)
    rows = []
    for ticket, text in TICKETS:
        words = text.split()
        decides = None
        for sign, label in SIGNS:
            if label == whole[ticket] and decides is None:
                for place, word in enumerate(words):
                    if sign in word.lower():
                        decides = place
                        break
        rows.append({"ticket": ticket, "words": len(words), "decides": decides, "whole": whole[ticket], "seen": seen[ticket], "changed": ticket in moved})
    head = LIMIT // 2
    return {
        "limit": LIMIT,
        "tickets": rows,
        "changed": moved,
        "practice": {"head": head, "tail": LIMIT - head, "changed": practice_answer.changed(TICKETS, LIMIT)},
    }


class AnimationFixtures(unittest.TestCase):
    def test_tickets_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "tickets.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"limit": LIMIT, "signs": [list(sign) for sign in SIGNS], "tickets": [list(ticket) for ticket in TICKETS]})

    def test_expected_trace_is_what_the_solution_does(self):
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), derive_trace())


if __name__ == "__main__":
    unittest.main()
