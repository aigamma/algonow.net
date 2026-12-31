"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every outcome is compared
with an independent table that names it from three yes-or-no facts
(lesson_support.py). The seeded property checks and the measurement of what
shipped live beside this file in test_measurements.py."""
import copy
import itertools
import json
import random
import unittest
from collections import Counter

from lesson_support import FIXTURES, LABELS, PACKAGE, expected, named, run_alone, run_source_alone
from error_breakdown import practice_answer
from error_breakdown.solution import NOTES, ROWS, STUDENT, TEACHER, breakdown, outcome, share_right

LESSON = {"right": 13, "inherited": 3, "own": 2, "both wrong": 1, "fixed": 1}
BY_LABEL = {"access": {"inherited": 3, "right": 1, "both wrong": 1}, "billing": {"right": 6, "fixed": 1, "own": 1}, "bug": {"right": 6, "own": 1}}


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_twenty_tickets_with_a_label_and_two_answers(self):
        self.assertEqual(len(ROWS), 20)
        self.assertTrue(all(len(row) == 3 and set(row) <= set(LABELS) for row in ROWS))
        self.assertEqual(Counter(label for label, _, _ in ROWS), {"billing": 8, "bug": 7, "access": 5})
        self.assertEqual((TEACHER, STUDENT), (1, 2))
        self.assertEqual(list(NOTES), ["right", "inherited", "own", "both wrong", "fixed"])

    def test_the_five_outcomes_of_a_ticket(self):
        self.assertEqual(outcome("access", "access", "access"), "right")
        self.assertEqual(outcome("access", "bug", "access"), "fixed")
        self.assertEqual(outcome("access", "access", "bug"), "own")
        self.assertEqual(outcome("access", "bug", "bug"), "inherited")
        self.assertEqual(outcome("access", "bug", "billing"), "both wrong")

    def test_every_combination_of_three_answers_gets_the_outcome_of_the_table(self):
        seen = set()
        for label, teacher, student in itertools.product(LABELS, repeat=3):
            self.assertEqual(outcome(label, teacher, student), named(label, teacher, student))
            seen.add(outcome(label, teacher, student))
        self.assertEqual(seen, set(NOTES), "all five outcomes can happen, and no sixth")

    def test_the_breakdown_of_the_lesson(self):
        counts = breakdown(ROWS)
        self.assertEqual(dict(counts), LESSON)
        self.assertEqual(sum(counts.values()), 20, "every ticket has exactly one outcome")
        self.assertEqual(counts, Counter(named(*row) for row in ROWS))

    def test_what_shipped_is_two_shares(self):
        self.assertEqual((share_right(ROWS, TEACHER), share_right(ROWS, STUDENT)), (0.75, 0.7))
        self.assertEqual(share_right(ROWS, 0), 1.0, "a label agrees with itself")
        self.assertEqual(share_right([("bug", "bug", "access")], TEACHER), 1.0)
        self.assertEqual(share_right([("bug", "bug", "access")], STUDENT), 0.0)

    def test_the_shares_follow_from_the_breakdown(self):
        counts, total = breakdown(ROWS), len(ROWS)
        self.assertEqual((counts["right"] + counts["own"]) / total, share_right(ROWS, TEACHER), "the teacher is right on the tickets that are right or the student's own error")
        self.assertEqual((counts["right"] + counts["fixed"]) / total, share_right(ROWS, STUDENT))
        agree = sum(1 for _, teacher, student in ROWS if teacher == student)
        self.assertEqual((counts["right"] + counts["inherited"], agree), (16, 16), "the two agree when both are right, or on an inherited error")
        self.assertEqual(counts["inherited"] + counts["own"] + counts["both wrong"], 6, "the student's errors")

    def test_no_tickets_cannot_be_scored_and_have_an_empty_breakdown(self):
        with self.assertRaises(ValueError) as caught:
            share_right([], TEACHER)
        self.assertEqual(str(caught.exception), "there are no tickets to score")
        self.assertEqual(breakdown([]), Counter())

    def test_an_outcome_that_never_happened_counts_as_zero(self):
        counts = breakdown([("bug", "bug", "bug")] * 4)
        self.assertEqual((counts["right"], counts["own"], counts["inherited"]), (4, 0, 0))
        self.assertEqual(list(counts), ["right"], "reading a missing outcome does not add it")

    def test_the_order_of_the_tickets_changes_nothing(self):
        rows = list(ROWS)
        random.Random(3).shuffle(rows)
        self.assertEqual(breakdown(rows), breakdown(ROWS))
        self.assertEqual(share_right(rows, STUDENT), share_right(ROWS, STUDENT))

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy(ROWS)
        breakdown(ROWS)
        share_right(ROWS, TEACHER)
        practice_answer.breakdown_by_label(ROWS)
        self.assertEqual(ROWS, before)


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its breakdown_by_label replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def breakdown_by_label(rows):")
        end = starter.index('if __name__ == "__main__":')
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertTrue(result.stdout.startswith("NOT OK: every label needs a breakdown of its own, access, billing, bug; got all\n"), result.stdout)
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_a_version_that_sorts_by_the_answer_of_the_teacher(self):
        by_teacher = '''def breakdown_by_label(rows):
    by_label = {}
    for label, teacher, student in rows:
        by_label.setdefault(teacher, Counter())[outcome(label, teacher, student)] += 1
    return by_label'''
        result = run_source_alone(self.edited_starter(by_teacher))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.splitlines()[0], "NOT OK: the five access tickets are 3 inherited, 1 right, and 1 both wrong; got {'right': 1}")
        self.assertEqual(result.stderr, "")

    def test_starter_check_catches_a_version_that_counts_only_the_errors(self):
        errors_only = '''def breakdown_by_label(rows):
    by_label = {}
    for label, teacher, student in rows:
        counts = by_label.setdefault(label, Counter())
        if student != label:
            counts[outcome(label, teacher, student)] += 1
    return by_label'''
        result = run_source_alone(self.edited_starter(errors_only))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.splitlines()[0], "NOT OK: the five access tickets are 3 inherited, 1 right, and 1 both wrong; got {'inherited': 3, 'both wrong': 1}")
        self.assertEqual(result.stderr, "")

    def test_a_version_with_an_explicit_test_for_a_new_label_also_prints_the_expected_output(self):
        explicit = '''def breakdown_by_label(rows):
    by_label = {}
    for row in rows:
        if row[0] not in by_label:
            by_label[row[0]] = Counter()
        by_label[row[0]][outcome(row[0], row[1], row[2])] += 1
    return by_label'''
        result = run_source_alone(self.edited_starter(explicit))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_keeps_a_breakdown_for_each_label(self):
        by_label = practice_answer.breakdown_by_label(ROWS)
        self.assertEqual({label: dict(counts) for label, counts in by_label.items()}, BY_LABEL)
        self.assertEqual({label: sum(counts.values()) for label, counts in by_label.items()}, {"billing": 8, "bug": 7, "access": 5})
        together = Counter()
        for counts in by_label.values():
            together.update(counts)
        self.assertEqual(together, breakdown(ROWS), "the labels together are the breakdown of all the tickets")
        self.assertEqual(practice_answer.breakdown_by_label([]), {})
        self.assertEqual(practice_answer.breakdown_by_label([("bug", "bug", "access")]), {"bug": Counter({"own": 1})})

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        first = "from collections import Counter"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(starter, first, "def breakdown_by_label"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(starter, 'if __name__ == "__main__":'))
        rows = "# One row for each test ticket"
        self.assertEqual(segment(starter, rows, "def breakdown_by_label"), segment(text, rows, "def share_right"), "the practice runs on the same rows, with the same outcome and breakdown")


def derive_trace(data=None):
    """Everything the animation needs, from the real functions: every ticket
    with its three answers and its outcome, the two shares that shipped, the
    breakdown, the agreement, the errors, and the practice answer's
    breakdown for each label. The animation's JavaScript port must reproduce
    this exactly. With no input it is the lesson's own rows; the further
    inputs of the figure are inputs of the same form as rows.json."""
    rows = [tuple(row) for row in data["rows"]] if data else list(ROWS)
    notes = dict(data["notes"]) if data else NOTES
    counts = breakdown(rows)
    total = len(rows)
    by_label = practice_answer.breakdown_by_label(rows)
    return {
        "tickets": [{"label": label, "teacher": teacher, "student": student, "outcome": outcome(label, teacher, student)} for label, teacher, student in rows],
        "shipped": {"teacher": f"{100 * share_right(rows, TEACHER):.0f}", "student": f"{100 * share_right(rows, STUDENT):.0f}",
                    "lost": f"{100 * (share_right(rows, TEACHER) - share_right(rows, STUDENT)):.0f}"},
        "counts": {name: counts[name] for name in notes},
        "notes": notes,
        "agree": counts["right"] + counts["inherited"], "agreePercent": f"{100 * (counts['right'] + counts['inherited']) / total:.0f}",
        "errors": counts["inherited"] + counts["own"] + counts["both wrong"],
        "copy": counts["right"] + counts["own"], "studentRight": counts["right"] + counts["fixed"],
        "practice": {label: {name: by_label[label][name] for name in notes if by_label[label][name]} for label in sorted(by_label)},
    }


# ------------------------------------------------------------------ further inputs and the limits of the figure

# After each rest the figure replays two further test sets (alternate-inputs.json): an airline desk of eighteen
# tickets, then a bank of fifteen, traced by derive_trace in alternate-traces.json. captions() is the figure's
# buildTimeline, and limits_broken() its limits in the model's order: the model refuses a test set at the first limit
# it breaks, with the reason, and draws only what its captions can state truthfully and its canvas has room for.
DURATIONS = [4.0, 4.0, 4.6, 4.2, 4.0, 4.4, 4.2]


def captions(trace):
    """The seven captions of the figure for a trace, as its buildTimeline writes them."""
    tickets, shipped, counts, practice = trace["tickets"], trace["shipped"], trace["counts"], trace["practice"]
    n = len(tickets)
    weak = next(label for label in practice if practice[label].get("inherited") == counts["inherited"])
    weak_total = sum(practice[weak].values())
    return [
        f"{n} test tickets. For each one there is the label, the teacher's answer, and the student's answer. A wrong answer is outlined in red.",
        f"What shipped compared two numbers: the teacher is right on {shipped['teacher']}% and the student on {shipped['student']}%. {shipped['lost']} points were lost, so the plan was to distill for longer.",
        f"Look at the {trace['errors']} tickets the student gets wrong. On {counts['inherited']} of them it gives the teacher's wrong answer: those errors are inherited. On {counts['both wrong']} more, the teacher is wrong as well, in another way.",
        f"On only {counts['own']} is the teacher right. Those errors are the student's own, and they are the ones that copying the teacher better could cure.",
        f"The other {n - trace['errors']} tickets: {counts['right']} where both are right, and {counts['fixed']} that the student fixes, where the teacher is wrong.",
        f"The student agrees with the teacher on {trace['agree']} of {n} tickets. A perfect copy would get {trace['copy']} right, {trace['copy'] - trace['studentRight']} more than now. To go further, the teacher's own errors have to be fixed.",
        f"Practice variation: make the same breakdown for each label. All {counts['inherited']} inherited errors are {weak} tickets, where the teacher gets {practice[weak].get('right', 0) + practice[weak].get('own', 0)} of {weak_total} right.",
    ]


MAX_TICKETS = 20       # 20 columns 39 px apart from 96 px end at 872 px of the 900
MAX_ERRORS_STEP = 5    # that step marks one every 0.8 s from 0.5 s: the fifth lands at 4.4 s of its 4.6
W, LEFT, CHAR = 900, 28, 10.5 * 0.6
SHORT = {"billing": "bill", "bug": "bug", "access": "acc"}
LIMITS = ["fields", "notes", "tickets", "ticket", "boxes", "own", "inherited", "both wrong", "fixed", "right", "errors step", "labels",
          "weak label", "halfway", "lost", "practice width", "pace"]


def is_word(value):
    """A word of letters and digits that starts with a letter, as the model's WORD."""
    return isinstance(value, str) and value != "" and value[0].isascii() and value[0].isalpha() and all(c.isascii() and c.isalnum() for c in value)


def cell_text(word):
    """What a box shows of an answer: its short name, or its first four characters."""
    return SHORT.get(word, word[:4])


def apart(count, n):
    """A count of n tickets exactly halfway between two whole percents with the lower one even, where toFixed rounds up
    and format to the even one (62.5 prints as 63 and as 62, while 37.5 prints as 38 in both). In JavaScript no count
    of no tickets is apart (200 * count % 0 is NaN)."""
    count = abs(count)
    return n > 0 and (200 * count) % n == 0 and (200 * count // n) % 4 == 1


def practice_line(practice):
    return "practice, by label: " + "   ".join(f"{name}: " + ", ".join(f"{count} {kind}" for kind, count in found.items()) for name, found in practice.items())


def limits_broken(data):
    """The limits of the model that `data` breaks, in the model's order; the model refuses at the first."""
    keys = []
    if not (isinstance(data, dict) and sorted(data) == ["notes", "rows"]):
        return ["fields"]
    rows, notes = data["rows"], data["notes"]
    if not (isinstance(notes, dict) and list(notes.items()) == list(NOTES.items())):
        keys.append("notes")
    if not isinstance(rows, list) or len(rows) > MAX_TICKETS:
        return keys + ["tickets"]
    if not all(isinstance(row, list) and len(row) == 3 and all(is_word(word) for word in row) for row in rows):
        return keys + ["ticket"]
    words = list(dict.fromkeys(word for row in rows for word in row))
    if len({cell_text(word) for word in words}) < len(words):
        keys.append("boxes")
    counts = breakdown([tuple(row) for row in rows])
    if not counts["own"] >= 2:
        keys.append("own")
    if not counts["inherited"] > counts["own"]:
        keys.append("inherited")
    if not counts["both wrong"] >= 1:
        keys.append("both wrong")
    if not (counts["fixed"] >= 1 and counts["fixed"] < counts["own"]):
        keys.append("fixed")
    if not counts["right"] >= 1:
        keys.append("right")
    if not counts["inherited"] + counts["both wrong"] <= MAX_ERRORS_STEP:
        keys.append("errors step")
    if len({row[0] for row in rows}) < 2:
        keys.append("labels")
    if len({row[0] for row in rows if outcome(*row) == "inherited"}) > 1:
        keys.append("weak label")
    n = len(rows)
    teacher, student, agree = counts["right"] + counts["own"], counts["right"] + counts["fixed"], counts["right"] + counts["inherited"]
    if any(apart(count, n) for count in (teacher, student, agree, teacher - student)):
        keys.append("halfway")
    if keys:
        return keys
    trace = derive_trace(data)
    shipped = trace["shipped"]
    if int(shipped["lost"]) != int(shipped["teacher"]) - int(shipped["student"]):
        keys.append("lost")
    if LEFT + len(practice_line(trace["practice"])) * CHAR > W - LEFT:
        keys.append("practice width")
    if not keys and max(len(text) / seconds for text, seconds in zip(captions(trace), DURATIONS)) > 60:
        keys.append("pace")
    return keys


def stream_of(right, inherited, own, both_wrong, fixed, labels=("access", "billing", "bug")):
    """Tickets with exactly these outcomes, under two labels: the inherited errors and the tickets both get wrong are
    tickets of the first label, which the teacher takes for the second; the rest are tickets of the second label, whose
    wrong answers are the third. The notes are the lesson's."""
    weak, main, other = labels
    rows = ([[weak, main, main]] * inherited + [[weak, main, other]] * both_wrong + [[main, main, other]] * own
            + [[main, other, main]] * fixed + [[main, main, main]] * right)
    return {"rows": [list(row) for row in rows], "notes": dict(NOTES)}


def limit_cases():
    """(name, input, the limits it breaks) for every edge: streams just inside, drawn, and just outside, refused."""
    own = json.loads((FIXTURES / "rows.json").read_text(encoding="utf-8"))
    alternates = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))

    def but(base, **changes):
        return {**copy.deepcopy(base), **changes}

    def without(base, name):
        return {key: value for key, value in copy.deepcopy(base).items() if key != name}

    def with_rows(base, change):
        data = copy.deepcopy(base)
        change(data["rows"])
        return data

    def set_at(index, field, value):
        def change(rows):
            rows[index][field] = value
        return change

    def renamed(base, old, new):
        data = copy.deepcopy(base)
        data["rows"] = [[new if word == old else word for word in row] for row in data["rows"]]
        return data

    notes = dict(NOTES)
    return [
        ("the lesson's tickets", own, []),
        ("the airline desk", alternates[0], []),
        ("the bank", alternates[1], []),
        ("nine tickets under two labels, the fewest the captions allow", stream_of(2, 3, 2, 1, 1), []),
        ("one ticket where both are right", stream_of(1, 4, 2, 1, 1), []),
        ("the student fixing one fewer than its own errors", stream_of(10, 4, 3, 1, 2), []),
        ("a label named constructor", renamed(own, "access", "constructor"), []),
        ("a label in capitals", renamed(own, "access", "Access"), []),
        ("a label with a digit", renamed(own, "access", "tier2"), []),
        ("an answer that is no label", with_rows(own, set_at(13, 1, "spam")), []),
        ("a practice line that ends at its margin", renamed(own, "access", "accountaccessrequest"), []),
        ("an input without its notes", without(own, "notes"), ["fields"]),
        ("an input with a key more", but(own, seed=3), ["fields"]),
        ("an input with a key renamed", {"tickets": own["rows"], "notes": notes}, ["fields"]),
        ("a list for the input", [own], ["fields"]),
        ("no input at all", None, ["fields"]),
        ("a note reworded", but(own, notes={**notes, "right": "both get it right"}), ["notes"]),
        ("the notes in another order", but(own, notes=dict(reversed(list(notes.items())))), ["notes"]),
        ("a note missing", but(own, notes={name: note for name, note in notes.items() if name != "fixed"}), ["notes"]),
        ("the notes as text", but(own, notes="right, inherited, own, both wrong, fixed"), ["notes"]),
        ("twenty-one tickets", with_rows(own, lambda rows: rows.append(["bug", "bug", "bug"])), ["tickets"]),
        ("the tickets as text", but(own, rows="billing billing billing"), ["tickets"]),
        ("a ticket of two answers", with_rows(own, lambda rows: rows.__setitem__(4, ["bug", "bug"])), ["ticket"]),
        ("a ticket of four answers", with_rows(own, lambda rows: rows.__setitem__(4, ["bug", "bug", "bug", "bug"])), ["ticket"]),
        ("a label that is a number", with_rows(own, set_at(4, 0, 7)), ["ticket"]),
        ("an answer of two words", with_rows(own, set_at(13, 1, "sign in")), ["ticket"]),
        ("a student's answer of two words", with_rows(own, set_at(13, 2, "sign in")), ["ticket"]),
        ("an empty answer", with_rows(own, set_at(13, 1, "")), ["ticket"]),
        ("an answer that is a number", with_rows(own, set_at(13, 1, 7)), ["ticket"]),
        ("an answer that starts with a digit", with_rows(own, set_at(13, 1, "2fa")), ["ticket"]),
        ("an answer with a hyphen", with_rows(own, set_at(13, 1, "sign-in")), ["ticket"]),
        ("an answer written as a list", with_rows(own, set_at(13, 1, ["sign"])), ["ticket"]),
        ("a ticket written as an object", with_rows(own, lambda rows: rows.__setitem__(4, {"label": "bug", "teacher": "bug", "student": "bug"})), ["ticket"]),
        ("two answers that show alike", with_rows(own, set_at(5, 1, "bills")), ["boxes"]),
        ("an answer that shows as the short name of another", with_rows(own, set_at(13, 1, "acc")), ["boxes"]),
        ("one error of the student's own", stream_of(13, 3, 1, 1, 1), ["own", "fixed"]),
        ("as many inherited errors as the student's own", stream_of(12, 2, 2, 1, 1), ["inherited"]),
        ("no ticket where both are wrong", stream_of(14, 3, 2, 0, 1), ["both wrong"]),
        ("no ticket the student fixes", stream_of(14, 3, 2, 1, 0), ["fixed"]),
        ("as many tickets fixed as errors of its own", stream_of(12, 3, 2, 1, 2), ["fixed"]),
        ("no ticket where both are right", stream_of(0, 3, 2, 1, 1), ["right"]),
        ("six errors where the teacher is wrong as well", stream_of(10, 4, 3, 2, 1), ["errors step"]),
        ("one label", {"rows": [["billing", "bug", "bug"]] * 3 + [["billing", "bug", "access"], ["billing", "billing", "bug"], ["billing", "billing", "access"],
                                                                   ["billing", "bug", "billing"]] + [["billing", "billing", "billing"]] * 6, "notes": notes}, ["labels"]),
        ("inherited errors under two labels", with_rows(own, set_at(2, 0, "billing")), ["weak label"]),
        ("eight tickets, where the points lost are 12.5 and the teacher's 37.5% prints as 38 in both", stream_of(1, 3, 2, 1, 1), ["halfway"]),
        ("sixteen tickets, where the teacher's share is 62.5%", stream_of(8, 3, 2, 2, 1), ["halfway"]),
        ("sixteen tickets, where the student's share is 62.5%", stream_of(9, 3, 2, 1, 1), ["halfway"]),
        ("sixteen tickets, where the two agree on 62.5%", stream_of(6, 4, 3, 1, 2), ["halfway"]),
        ("eighteen tickets, where the points lost print one more than the difference", stream_of(11, 3, 2, 1, 1), ["lost"]),
        ("a practice line a character past its margin", renamed(own, "access", "accountaccessrequests"), ["practice width"]),
        ("no tickets at all", but(own, rows=[]), ["own", "inherited", "both wrong", "fixed", "right", "labels"]),
        ("several limits at once", with_rows(but(own, notes={**notes, "own": "its own"}), set_at(2, 0, "billing")), ["notes", "weak label"]),
    ]

def count_scan():
    """Every set of the five counts up to 21 tickets, as stream_of builds it: how many break each limit first, and the
    sets that are drawn."""
    tally, drawn = Counter(), []
    for right in range(22):
        for inherited in range(22 - right):
            for own in range(22 - right - inherited):
                for both_wrong in range(22 - right - inherited - own):
                    for fixed in range(22 - right - inherited - own - both_wrong):
                        keys = limits_broken(stream_of(right, inherited, own, both_wrong, fixed))
                        tally[keys[0] if keys else "drawn"] += 1
                        if not keys:
                            drawn.append((right, inherited, own, both_wrong, fixed))
    return tally, drawn


def rows_of(counts, weak, split, other="b"):
    """Tickets with these counts under two labels: the weak one holds every inherited error and split[kind] of each
    other outcome, and the other label the rest."""
    rows = []
    for kind, total in zip(NOTES, counts):
        for index in range(total):
            label = weak if kind == "inherited" or index < split.get(kind, 0) else other
            not_label = other if label == weak else weak
            rows.append({"right": [label, label, label], "inherited": [label, not_label, not_label], "own": [label, label, not_label],
                         "both wrong": [label, not_label, "c"], "fixed": [label, not_label, label]}[kind])
    return rows


def widest_paces(drawn):
    """The widest pace of each caption over every test set the limits draw. The captions depend on the five counts, and
    the last also on the weak label: its name, which only the practice line bounds, how many of its tickets the
    teacher gets right, and how many it has. So the longest name goes with one other label of one letter, and every
    way to split the other outcomes between the two labels is tried, the name as long as 133 characters of line allow."""
    widest = [0.0] * 7
    for counts in drawn:
        right, inherited, own, both_wrong, fixed = counts
        for split_counts in itertools.product(range(right + 1), range(own + 1), range(both_wrong + 1), range(fixed + 1)):
            if sum(split_counts) == right + own + both_wrong + fixed:
                continue  # the other label needs a ticket
            split = dict(zip(["right", "own", "both wrong", "fixed"], split_counts))
            length = 134 - len(practice_line(derive_trace({"rows": rows_of(counts, "w", split), "notes": dict(NOTES)})["practice"]))
            data = {"rows": rows_of(counts, "w" * max(1, length), split), "notes": dict(NOTES)}
            if limits_broken(data):
                continue
            for index, (text, seconds) in enumerate(zip(captions(derive_trace(data)), DURATIONS)):
                widest[index] = max(widest[index], len(text) / seconds)
    return [round(pace, 1) for pace in widest]


FURTHER_CAPTIONS = [
    [
        "18 test tickets. For each one there is the label, the teacher's answer, and the student's answer. A wrong answer is outlined in red.",
        "What shipped compared two numbers: the teacher is right on 67% and the student on 61%. 6 points were lost, so the plan was to distill for longer.",
        "Look at the 7 tickets the student gets wrong. On 3 of them it gives the teacher's wrong answer: those errors are inherited. On 2 more, the teacher is wrong as well, in another way.",
        "On only 2 is the teacher right. Those errors are the student's own, and they are the ones that copying the teacher better could cure.",
        "The other 11 tickets: 10 where both are right, and 1 that the student fixes, where the teacher is wrong.",
        "The student agrees with the teacher on 13 of 18 tickets. A perfect copy would get 12 right, 1 more than now. To go further, the teacher's own errors have to be fixed.",
        "Practice variation: make the same breakdown for each label. All 3 inherited errors are seat tickets, where the teacher gets 3 of 7 right.",
    ],
    [
        "15 test tickets. For each one there is the label, the teacher's answer, and the student's answer. A wrong answer is outlined in red.",
        "What shipped compared two numbers: the teacher is right on 60% and the student on 47%. 13 points were lost, so the plan was to distill for longer.",
        "Look at the 8 tickets the student gets wrong. On 4 of them it gives the teacher's wrong answer: those errors are inherited. On 1 more, the teacher is wrong as well, in another way.",
        "On only 3 is the teacher right. Those errors are the student's own, and they are the ones that copying the teacher better could cure.",
        "The other 7 tickets: 6 where both are right, and 1 that the student fixes, where the teacher is wrong.",
        "The student agrees with the teacher on 10 of 15 tickets. A perfect copy would get 9 right, 2 more than now. To go further, the teacher's own errors have to be fixed.",
        "Practice variation: make the same breakdown for each label. All 4 inherited errors are fees tickets, where the teacher gets 3 of 7 right.",
    ],
]


class AnimationFixtures(unittest.TestCase):
    """The page's animation runs on rows.json and replays expected-trace.json;
    both are pinned to the lesson files here, so the picture cannot drift."""

    def test_rows_fixture_is_the_lesson_input(self):
        fixture = json.loads((FIXTURES / "rows.json").read_text(encoding="utf-8"))
        self.assertEqual(fixture, {"rows": [list(row) for row in ROWS], "notes": NOTES})
        self.assertEqual(list(fixture["notes"]), list(NOTES), "the outcomes keep their order in the file")

    def test_expected_trace_is_what_the_solution_does(self):
        fixture = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        trace = derive_trace()
        self.assertEqual(fixture, trace)
        self.assertEqual(trace["counts"], LESSON)
        self.assertEqual(trace["shipped"], {"teacher": "75", "student": "70", "lost": "5"})
        self.assertEqual((trace["agree"], trace["agreePercent"], trace["errors"], trace["copy"], trace["studentRight"]), (16, "80", 6, 15, 14))
        self.assertEqual([index + 1 for index, ticket in enumerate(trace["tickets"]) if ticket["outcome"] == "inherited"], [3, 10, 17])
        self.assertEqual(trace["practice"], {"access": {"right": 1, "inherited": 3, "both wrong": 1}, "billing": {"right": 6, "own": 1, "fixed": 1}, "bug": {"right": 6, "own": 1}})


    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        """After each rest the figure replays two further test sets (alternate-inputs.json): an airline desk of
        eighteen tickets and a bank of fifteen. Their traces (alternate-traces.json) are what the real functions give,
        every outcome is the one the independent table names, and the captions say what was measured."""
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        traces = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))
        self.assertEqual(len(inputs), 2)
        self.assertEqual([derive_trace(data) for data in inputs], traces)
        own = json.loads((FIXTURES / "rows.json").read_text(encoding="utf-8"))
        self.assertEqual(derive_trace(own), derive_trace(), "the lesson's own rows are traced as before")
        self.assertEqual(limits_broken(own), [])
        for data, trace in zip(inputs, traces):
            rows = [tuple(row) for row in data["rows"]]
            self.assertEqual(data["notes"], NOTES)
            self.assertEqual(limits_broken(data), [])
            self.assertEqual([ticket["outcome"] for ticket in trace["tickets"]], [named(*row) for row in rows], "every outcome is the one the table names")
            self.assertEqual(trace["counts"], {name: sum(1 for row in rows if named(*row) == name) for name in NOTES})
            self.assertEqual(trace["agree"], sum(1 for _, teacher, student in rows if teacher == student), "the two agree when both are right, or on an inherited error")
            by_label = {}
            for row in rows:
                by_label.setdefault(row[0], Counter())[named(*row)] += 1
            self.assertEqual(trace["practice"], {label: {name: by_label[label][name] for name in NOTES if by_label[label][name]} for label in sorted(by_label)})
            self.assertEqual(len({ticket["label"] for ticket in trace["tickets"] if ticket["outcome"] == "inherited"}), 1, "all the inherited errors are tickets of one label")
        airline, bank = traces
        self.assertEqual((len(airline["tickets"]), airline["counts"], airline["shipped"], airline["agree"], airline["agreePercent"]),
                         (18, {"right": 10, "inherited": 3, "own": 2, "both wrong": 2, "fixed": 1}, {"teacher": "67", "student": "61", "lost": "6"}, 13, "72"))
        self.assertEqual((len(bank["tickets"]), bank["counts"], bank["shipped"], bank["agree"], bank["agreePercent"]),
                         (15, {"right": 6, "inherited": 4, "own": 3, "both wrong": 1, "fixed": 1}, {"teacher": "60", "student": "47", "lost": "13"}, 10, "67"))
        self.assertEqual([[index + 1 for index, ticket in enumerate(trace["tickets"]) if ticket["outcome"] == "inherited"] for trace in traces], [[2, 8, 15], [2, 4, 8, 13]])
        self.assertEqual([airline["practice"]["seat"], bank["practice"]["fees"]], [{"right": 2, "inherited": 3, "own": 1, "both wrong": 1}, {"right": 3, "inherited": 4}],
                         "the teacher gets 3 of the 7 seat tickets right, one of them an error of the student's own, and 3 of the 7 fee tickets")
        self.assertEqual([captions(trace) for trace in traces], FURTHER_CAPTIONS)
        for trace in traces:
            for text, seconds in zip(captions(trace), DURATIONS):
                self.assertLessEqual(len(text) / seconds, 60)
                self.assertNotRegex(text, "[\u2014\u2013]")

    def test_the_limits_of_the_figure_turn_away_what_it_cannot_draw_each_at_its_edge(self):
        """Each test set at an edge is drawn, or refused at the limit it breaks: the same cases as the node suite,
        whose model refuses each at the first of these keys, with the reason. Every set of the five counts up to 21
        tickets is drawn or refused as here, and no caption of a set that is drawn is read faster than 45.7
        characters a second, so the check of the pace refuses nothing the other limits let through."""
        cases = limit_cases()
        self.assertEqual((len(cases), len({name for name, _, _ in cases})), (52, 52))
        for name, data, keys in cases:
            with self.subTest(name):
                self.assertEqual(limits_broken(data), keys)
        self.assertEqual(sum(1 for _, _, keys in cases if not keys), 11)
        self.assertEqual({keys[0] for _, _, keys in cases if keys}, set(LIMITS) - {"pace"}, "every limit but the pace refuses a case first")
        lines = {name: len(practice_line(derive_trace(data)["practice"])) for name, data, keys in cases if name.startswith("a practice line")}
        self.assertEqual(lines, {"a practice line that ends at its margin": 133, "a practice line a character past its margin": 134})
        self.assertEqual((round(LEFT + 133 * CHAR, 1), round(LEFT + 134 * CHAR, 1), W - LEFT), (865.9, 872.2, 872))
        tally, drawn = count_scan()
        self.assertEqual(dict(tally), {"tickets": 12650, "own": 19481, "inherited": 24817, "both wrong": 2160, "fixed": 4497, "right": 564, "errors step": 1553,
                                       "halfway": 6, "lost": 8, "drawn": 44})
        self.assertEqual(sorted({sum(counts) for counts in drawn}), [9, 10, 11, 12, 13, 14, 15, 17, 18, 19, 20], "eight or sixteen tickets always print a share apart")
        self.assertEqual((max(c[0] for c in drawn), max(c[0] + c[4] for c in drawn), max(c[2] for c in drawn), max(c[1] for c in drawn)), (13, 14, 3, 4),
                         "at most 13 where both are right, 14 in the step of the rest, 3 errors of its own and 4 inherited")
        self.assertEqual(widest_paces(drawn), [33.0, 36.5, 39.1, 31.7, 26.0, 37.7, 45.7])


if __name__ == "__main__":
    unittest.main()
