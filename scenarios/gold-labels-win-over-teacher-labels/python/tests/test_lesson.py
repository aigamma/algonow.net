"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: both merges are compared with
the same merge stated ticket by ticket, in which no dictionary is written over
another (lesson_support.py). The last pin the page's animation, its further
inputs and the limits of what it can draw. The seeded property checks and the
measurement of what shipped live beside this file in test_measurements.py."""
import copy
import json
import re
import unittest

from gold_first import practice_answer
from gold_first.solution import GOLD, TEACHER, disagreements, merged, merged_shipped
from lesson_support import FIXTURES, PACKAGE, differing, expected, run_alone, run_source_alone, run_with_hash_seed, table_as_shipped, table_by_rule

EVERY = sorted(set(GOLD) | set(TEACHER))


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_ten_teacher_labels_and_five_gold_ones(self):
        self.assertEqual((len(TEACHER), len(GOLD), len(EVERY)), (10, 5, 11))
        self.assertEqual(list(TEACHER), [f"t{number:02d}" for number in range(1, 11)])
        self.assertEqual(list(GOLD), ["t02", "t05", "t07", "t09", "t11"])
        self.assertEqual(sorted(set(GOLD) & set(TEACHER)), ["t02", "t05", "t07", "t09"], "both labeled four tickets")
        self.assertEqual(sorted(set(GOLD) - set(TEACHER)), ["t11"], "and one ticket has a gold label only")
        self.assertEqual(sorted(set(TEACHER.values()) | set(GOLD.values())), ["billing", "chargeback", "login", "refund", "shipping"])

    def test_in_a_merge_the_later_dictionary_wins_and_a_key_keeps_its_first_place(self):
        shipped = merged_shipped(GOLD, TEACHER)
        self.assertEqual(shipped, {**GOLD, **TEACHER})
        self.assertEqual(shipped, GOLD | TEACHER, "the bar between two dictionaries merges them the same way")
        updated = dict(GOLD)
        updated.update(TEACHER)
        self.assertEqual(shipped, updated, "and so does update")
        self.assertEqual(list(shipped), ["t02", "t05", "t07", "t09", "t11", "t01", "t03", "t04", "t06", "t08", "t10"],
                         "the tickets of the first dictionary keep their places, and the new ones follow")
        self.assertEqual(({"a": 1, "b": 2} | {"b": 3, "c": 4}, {**{"b": 3, "c": 4}, **{"a": 1, "b": 2}}), ({"a": 1, "b": 3, "c": 4}, {"b": 2, "c": 4, "a": 1}))
        self.assertEqual(list({**{"b": 3, "c": 4}, **{"a": 1, "b": 2}}), ["b", "c", "a"])

    def test_the_rule_gives_the_gold_label_where_there_is_one_and_the_teachers_otherwise(self):
        labels = merged(GOLD, TEACHER)
        self.assertEqual(labels, table_by_rule(GOLD, TEACHER))
        self.assertEqual(labels["t05"], ("chargeback", "gold"))
        self.assertEqual(labels["t09"], ("refund", "gold"))
        self.assertEqual(labels["t11"], ("chargeback", "gold"), "a ticket that only a person labeled")
        self.assertEqual(labels["t01"], ("refund", "teacher"))
        for ticket, label in GOLD.items():
            self.assertEqual(labels[ticket], (label, "gold"))
        for ticket, label in TEACHER.items():
            if ticket not in GOLD:
                self.assertEqual(labels[ticket], (label, "teacher"))
        self.assertEqual({ticket: label for ticket, (label, source) in labels.items()}, {**TEACHER, **GOLD}, "the labels alone are the merge with gold as the later dictionary")
        self.assertEqual(list(labels), [f"t{number:02d}" for number in range(1, 12)], "the teacher's tickets in their order, and then the one that is gold only")

    def test_every_ticket_of_either_source_is_in_both_tables_once(self):
        self.assertEqual(sorted(merged(GOLD, TEACHER)), EVERY)
        self.assertEqual(sorted(merged_shipped(GOLD, TEACHER)), EVERY)
        self.assertEqual(len(merged(GOLD, TEACHER)), 11)

    def test_every_label_has_its_source_and_five_are_gold(self):
        labels = merged(GOLD, TEACHER)
        sources = [source for label, source in labels.values()]
        self.assertEqual((sources.count("gold"), sources.count("teacher")), (5, 6))
        self.assertEqual(sorted(ticket for ticket, (label, source) in labels.items() if source == "gold"), sorted(GOLD))
        for entry in labels.values():
            self.assertIsInstance(entry, tuple)
            self.assertEqual(len(entry), 2)
        label, source = labels["t05"]
        self.assertEqual((label, source), ("chargeback", "gold"), "a tuple is taken apart into two names")

    def test_what_shipped_keeps_three_of_five_gold_labels(self):
        shipped = merged_shipped(GOLD, TEACHER)
        self.assertEqual(shipped, table_as_shipped(GOLD, TEACHER))
        kept = [ticket for ticket in GOLD if shipped[ticket] == GOLD[ticket]]
        self.assertEqual(kept, ["t02", "t07", "t11"], "two on which the teacher agreed anyway, and the one that the teacher did not label")
        self.assertEqual({ticket: shipped[ticket] for ticket in ("t05", "t09")}, {"t05": "refund", "t09": "billing"}, "the teacher's labels, where a person had said chargeback and refund")
        for ticket in TEACHER:
            self.assertEqual(shipped[ticket], TEACHER[ticket], "as shipped, the table cannot differ from the teacher anywhere the teacher has a label")

    def test_the_disagreements_are_the_tickets_with_two_different_labels(self):
        differ = disagreements(GOLD, TEACHER)
        self.assertEqual(differ, [("t05", "chargeback", "refund"), ("t09", "refund", "billing")])
        self.assertEqual(set(differ), differing(GOLD, TEACHER))
        self.assertNotIn("t11", [ticket for ticket, ours, theirs in differ], "a ticket that only one of them labeled is no disagreement")
        self.assertEqual(disagreements(TEACHER, TEACHER), [])
        self.assertEqual(disagreements({"a": "x", "b": "y"}, {"b": "y", "a": "z", "c": "x"}), [("a", "x", "z")])
        self.assertEqual(disagreements({"b": "1", "a": "1"}, {"a": "2", "b": "2"}), [("b", "1", "2"), ("a", "1", "2")], "in the order of the gold labels")

    def test_the_two_tables_differ_exactly_where_the_sources_disagree(self):
        shipped, labels = merged_shipped(GOLD, TEACHER), merged(GOLD, TEACHER)
        changed = [ticket for ticket in EVERY if shipped[ticket] != labels[ticket][0]]
        self.assertEqual(changed, [ticket for ticket, ours, theirs in disagreements(GOLD, TEACHER)])
        same = {"t02": "login", "t07": "shipping"}
        self.assertEqual(merged_shipped(same, TEACHER), {ticket: label for ticket, (label, source) in merged(same, TEACHER).items()},
                         "with no disagreement the two merges give the same labels, which is why the mistake is easy to miss")

    def test_no_labels_and_labels_from_one_source_only(self):
        self.assertEqual((merged({}, {}), merged_shipped({}, {}), disagreements({}, {})), ({}, {}, []))
        self.assertEqual(merged(GOLD, {}), {ticket: (label, "gold") for ticket, label in GOLD.items()})
        self.assertEqual(merged({}, TEACHER), {ticket: (label, "teacher") for ticket, label in TEACHER.items()})
        self.assertEqual((disagreements(GOLD, {}), disagreements({}, TEACHER)), ([], []))

    def test_ticket_names_with_two_digits_sort_as_text_in_the_order_of_the_tickets(self):
        self.assertEqual(sorted(merged(GOLD, TEACHER)), [f"t{number:02d}" for number in range(1, 12)])
        self.assertEqual(sorted(["t2", "t10", "t1"]), ["t1", "t10", "t2"], "without the leading zero, t10 would come before t2")

    def test_inputs_are_not_modified_and_every_call_returns_a_new_dictionary(self):
        gold, teacher = copy.deepcopy(GOLD), copy.deepcopy(TEACHER)
        first, second = merged(GOLD, TEACHER), merged(GOLD, TEACHER)
        self.assertEqual(first, second)
        self.assertIsNot(first, second)
        shipped = merged_shipped(GOLD, TEACHER)
        self.assertIsNot(shipped, GOLD)
        self.assertIsNot(shipped, TEACHER)
        disagreements(GOLD, TEACHER)
        practice_answer.training_table(GOLD, TEACHER, {"t05"})
        self.assertEqual((GOLD, TEACHER), (gold, teacher))
        self.assertEqual((list(GOLD), list(TEACHER)), (list(gold), list(teacher)), "nor is their order")


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its training_table replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def training_table(gold, teacher, held_out):")
        end = starter.index("def listed(tickets):")
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: t05 and t07 are held out for evaluation, and must not be in the table; in it: t05 t07\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_a_version_that_leaves_out_only_tickets_with_a_teacher_label_of_refund(self):
        partly = '''def training_table(gold, teacher, held_out):
    table = {}
    for ticket, entry in merged(gold, teacher).items():
        if ticket in held_out and teacher.get(ticket) == "refund":
            continue
        table[ticket] = entry
    return table'''
        self.assertEqual(self.first_line_of(partly), "NOT OK: t05 and t07 are held out for evaluation, and must not be in the table; in it: t07")

    def test_starter_check_catches_a_version_that_leaves_out_every_gold_ticket(self):
        no_gold = '''def training_table(gold, teacher, held_out):
    table = {}
    for ticket, entry in merged(gold, teacher).items():
        if ticket in gold:
            continue
        table[ticket] = entry
    return table'''
        self.assertEqual(self.first_line_of(no_gold), "NOT OK: the other 9 tickets are all in the table; got: t01 t03 t04 t06 t08 t10")

    def test_starter_check_catches_a_version_that_takes_the_teachers_label_for_the_rest(self):
        teacher_only = '''def training_table(gold, teacher, held_out):
    table = {}
    for ticket, label in {**gold, **teacher}.items():
        if ticket not in held_out:
            table[ticket] = (label, "teacher")
    return table'''
        self.assertEqual(self.first_line_of(teacher_only),
                         "NOT OK: a ticket that is not held out has the label and the source of the merge; got for t09, t11, and t01: ('billing', 'teacher'), ('chargeback', 'teacher'), ('refund', 'teacher')")

    def test_starter_check_catches_a_version_that_returns_labels_without_their_source(self):
        bare = '''def training_table(gold, teacher, held_out):
    table = {}
    for ticket, (label, source) in merged(gold, teacher).items():
        if ticket not in held_out:
            table[ticket] = label
    return table'''
        self.assertEqual(self.first_line_of(bare), "NOT OK: a ticket that is not held out has the label and the source of the merge; got for t09, t11, and t01: refund, chargeback, refund")

    def test_starter_check_catches_a_version_that_deletes_from_the_labels_that_came_in(self):
        deleting = '''def training_table(gold, teacher, held_out):
    for ticket in held_out:
        gold.pop(ticket, None)
        teacher.pop(ticket, None)
    return merged(gold, teacher)'''
        self.assertEqual(self.first_line_of(deleting),
                         "NOT OK: the labels that came in are left as they were, and with nothing held out the table is the whole merge; gold has 3 labels, the teacher 8")

    def test_starter_check_catches_a_version_with_the_two_tickets_written_into_it(self):
        fixed = '''def training_table(gold, teacher, held_out):
    table = merged(gold, teacher)
    del table["t05"]
    del table["t07"]
    return table'''
        self.assertEqual(self.first_line_of(fixed),
                         "NOT OK: the labels that came in are left as they were, and with nothing held out the table is the whole merge; gold has 5 labels, the teacher 10")

    def test_a_version_that_deletes_from_its_own_copy_also_prints_the_expected_output(self):
        other = '''def training_table(gold, teacher, held_out):
    table = merged(gold, teacher)
    for ticket in held_out:
        if ticket in table:
            del table[ticket]
    return table'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_the_output_is_the_same_in_whatever_order_a_set_is_walked(self):
        orders = set()
        for seed in range(12):
            orders.add(run_with_hash_seed(["-c", "print(' '.join({'t05', 't07'}))"], seed).stdout.strip())
            for name in ("practice_answer.py", "solution.py"):
                result = run_with_hash_seed([name], seed)
                self.assertEqual(result.returncode, 0, result.stderr)
                wanted = expected("expected-practice-output.txt" if name == "practice_answer.py" else "expected-output.txt")
                self.assertEqual(result.stdout.replace("\r\n", "\n"), wanted, (name, seed))
        self.assertEqual(orders, {"t05 t07", "t07 t05"}, "among these seeds the set of the two tickets is walked in both orders")

    def test_answer_is_the_merge_without_the_tickets_that_are_held_out(self):
        table_of, held = practice_answer.training_table, practice_answer.HELD_OUT
        self.assertEqual((held, type(held)), ({"t05", "t07"}, set))
        self.assertEqual((practice_answer.GOLD, practice_answer.TEACHER), (GOLD, TEACHER))
        self.assertEqual(practice_answer.merged(GOLD, TEACHER), merged(GOLD, TEACHER), "the practice file merges as the worked example does")
        table = table_of(GOLD, TEACHER, held)
        self.assertEqual(sorted(table), ["t01", "t02", "t03", "t04", "t06", "t08", "t09", "t10", "t11"])
        for ticket, entry in table.items():
            self.assertEqual(entry, merged(GOLD, TEACHER)[ticket])
        self.assertEqual(sum(source == "gold" for label, source in table.values()), 3)
        self.assertEqual(table_of(GOLD, TEACHER, set()), merged(GOLD, TEACHER))
        self.assertEqual(table_of(GOLD, TEACHER, set(EVERY)), {})
        self.assertEqual(table_of(GOLD, TEACHER, {"t99"}), merged(GOLD, TEACHER), "a ticket that has no label can be held out, and nothing happens")
        self.assertEqual(sorted(table_of(GOLD, TEACHER, ["t01", "t11"])), ["t02", "t03", "t04", "t05", "t06", "t07", "t08", "t09", "t10"], "a list of tickets works as a set does")
        self.assertEqual(list(table), [ticket for ticket in merged(GOLD, TEACHER) if ticket not in held], "the tickets keep the order of the merge")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        first = "import sys"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(starter, first, "def training_table(gold, teacher, held_out):"))
        self.assertEqual(segment(answer, "def listed(tickets):"), segment(starter, "def listed(tickets):"))
        self.assertEqual(segment(starter, "TEACHER = {", "HELD_OUT = "), segment(text, "TEACHER = {", "def merged_shipped("), "the practice has the labels of the worked example")
        self.assertEqual(segment(starter, "def merged(gold, teacher):", "def training_table("), segment(text, "def merged(gold, teacher):", "def disagreements("), "and its merge, unchanged")


def derive_trace(data=None):
    """Everything the animation shows, from the real functions: for every
    ticket the two labels that came in, the label of each merge, and the
    source under the rule, then how many gold labels each table holds, the
    disagreements, and the practice variation. Of the lesson's own labels,
    or of any input of the same fields."""
    if data is None:
        gold, teacher, held_out = GOLD, TEACHER, practice_answer.HELD_OUT
    else:
        gold, teacher, held_out = data["gold"], data["teacher"], data["heldOut"]
    shipped, labels = merged_shipped(gold, teacher), merged(gold, teacher)
    table = practice_answer.training_table(gold, teacher, held_out)
    return {
        "tickets": [{"id": ticket, "teacher": teacher.get(ticket), "gold": gold.get(ticket), "shipped": shipped[ticket], "rule": labels[ticket][0],
                     "source": labels[ticket][1], "replaced": ticket in gold and shipped[ticket] != gold[ticket]} for ticket in sorted(labels)],
        "gold": {"count": len(gold), "shipped": sum(shipped[ticket] == label for ticket, label in gold.items()),
                 "rule": sum(labels[ticket] == (label, "gold") for ticket, label in gold.items())},
        "both": len(set(gold) & set(teacher)),
        "differ": [{"id": ticket, "gold": ours, "teacher": theirs} for ticket, ours, theirs in disagreements(gold, teacher)],
        "practice": {"heldOut": sorted(held_out), "tickets": len(table),
                     "gold": sum(source == "gold" for label, source in table.values()), "teacher": sum(source == "teacher" for label, source in table.values())},
    }


# The limits of the figure (goldFirstModel.js), mirrored in its order: the model refuses, with the first limit an
# input breaks, any labels whose steps it cannot tell truthfully or whose picture it cannot hold.
PREFIX = "these labels cannot be drawn truthfully: "
FIELDS = ["teacher", "gold", "heldOut"]
MOST_ID = 10
MOST_LABEL = 14
MOST_TICKETS = 11
MOST_LINE = 133
PACE = 60
GOLD_FROM, GOLD_PACE, WRITING, COUNTED_AT = 0.5, 0.5, 0.25, 3.3
DURATION = {"intro": 4.2, "shippedGold": 4.2, "shippedTeacher": 4.6, "shippedCount": 4.0, "ruleTeacher": 4.2, "ruleGold": 4.4, "differ": 4.2, "practice": 4.4}
LIMITS = ["fields", "labels", "id", "label", "held out", "held out ticket", "held twice", "tickets", "gold", "replaced", "held", "table", "lines",
          "captions pace"]
FURTHER_CAPTIONS = [
    [
        "The teacher labeled 8 tickets, and people labeled 6 by hand. Both labeled 4 of them, and 2 tickets have a gold label only.",
        "As shipped, the merge starts from the gold labels: 6 tickets have one.",
        "Then the teacher's labels are written over them. Where both have a label the later one wins, so a03 and a07 lose the label that a person gave them.",
        "4 of 6 gold labels are left in the table. The other 2 were corrections of the teacher.",
        "With the rule, the teacher's labels go in first, each with its source.",
        "Then the gold labels are written over them, so a ticket that a person labeled keeps that label. 6 of 6 gold labels are in the table.",
        "Where both labeled, they disagree on 2 of 4 tickets: a07 and a03. That list is a first check of the teacher as well.",
        "Practice variation: a02, a07 and a10 are held out for evaluation, so they stay out of the training table, which has 7 tickets.",
    ],
    [
        "The teacher labeled 7 tickets, and people labeled 4 by hand. Both labeled 3 of them, and one ticket has a gold label only.",
        "As shipped, the merge starts from the gold labels: 4 tickets have one.",
        "Then the teacher's labels are written over them. Where both have a label the later one wins, so s03 and s06 lose the label that a person gave them.",
        "2 of 4 gold labels are left in the table. The other 2 were corrections of the teacher.",
        "With the rule, the teacher's labels go in first, each with its source.",
        "Then the gold labels are written over them, so a ticket that a person labeled keeps that label. 4 of 4 gold labels are in the table.",
        "Where both labeled, they disagree on 2 of 3 tickets: s06 and s03. That list is a first check of the teacher as well.",
        "Practice variation: s01 and s08 are held out for evaluation, so they stay out of the training table, which has 6 tickets.",
    ],
]


def keyed(value, keys):
    """A mapping of exactly these keys, as JSON reads an object."""
    return isinstance(value, dict) and len(value) == len(keys) and all(key in value for key in keys)


def is_id(value):
    """1 to 10 lowercase letters and digits that begin with a letter; fullmatch, as $ in Python also matches before a
    newline at the end and in JavaScript does not."""
    return isinstance(value, str) and len(value) <= MOST_ID and re.fullmatch(r"[a-z][a-z0-9]*", value) is not None


def is_label(value):
    return isinstance(value, str) and len(value) <= MOST_LABEL and re.fullmatch(r"[A-Za-z0-9_-]+", value) is not None


def and_(words):
    return "".join(words) if len(words) < 2 else ", ".join(words[:-1]) + " and " + words[-1]


def captions_of(trace):
    """The figure's eight captions of a trace, with the seconds each is on show, as buildTimeline writes them."""
    tickets, gold, both, differ, practice = trace["tickets"], trace["gold"], trace["both"], trace["differ"], trace["practice"]
    by_teacher = sum(ticket["teacher"] is not None for ticket in tickets)
    gold_only = sum(ticket["teacher"] is None for ticket in tickets)
    replaced = [ticket["id"] for ticket in tickets if ticket["replaced"]]
    only = "one ticket has" if gold_only == 1 else f"{gold_only} tickets have"
    texts = [
        ("intro", f"The teacher labeled {by_teacher} tickets, and people labeled {gold['count']} by hand. Both labeled {both} of them, and {only} a gold label only."),
        ("shippedGold", f"As shipped, the merge starts from the gold labels: {gold['count']} tickets have one."),
        ("shippedTeacher", f"Then the teacher's labels are written over them. Where both have a label the later one wins, so {and_(replaced)} lose the label that a person gave them."),
        ("shippedCount", f"{gold['shipped']} of {gold['count']} gold labels are left in the table. The other {gold['count'] - gold['shipped']} were corrections of the teacher."),
        ("ruleTeacher", "With the rule, the teacher's labels go in first, each with its source."),
        ("ruleGold", f"Then the gold labels are written over them, so a ticket that a person labeled keeps that label. {gold['rule']} of {gold['count']} gold labels are in the table."),
        ("differ", f"Where both labeled, they disagree on {len(differ)} of {both} tickets: {and_([entry['id'] for entry in differ])}. That list is a first check of the teacher as well."),
        ("practice", f"Practice variation: {and_(practice['heldOut'])} are held out for evaluation, so they stay out of the training table, which has {practice['tickets']} tickets."),
    ]
    return [(kind, DURATION[kind], text) for kind, text in texts]


def lines_of(trace):
    """The line of the disagreements and the practice line, as the finished picture writes them."""
    differ, practice = trace["differ"], trace["practice"]
    listed = ", ".join(f"{entry['id']} (gold {entry['gold']}, the teacher {entry['teacher']})" for entry in differ)
    return [f"both labeled {trace['both']} tickets, and disagree on {len(differ)}: {listed}",
            f"practice: {and_(practice['heldOut'])} are held out for evaluation, and the training table has {practice['tickets']} tickets"]


def labels_broken(labels):
    """The key of the first limit a set of labels breaks: every id before any label."""
    if not isinstance(labels, dict):
        return "labels"
    if not all(is_id(ticket) for ticket in labels):
        return "id"
    if not all(is_label(label) for label in labels.values()):
        return "label"
    return None


def first_broken(data):
    """The key of the first limit an input breaks, in the model's order, or None when the figure draws it."""
    if not keyed(data, FIELDS):
        return "fields"
    for labels in (data["teacher"], data["gold"]):
        broken = labels_broken(labels)
        if broken:
            return broken
    held = data["heldOut"]
    if not isinstance(held, list):
        return "held out"
    for index, ticket in enumerate(held):
        if not (isinstance(ticket, str) and (ticket in data["teacher"] or ticket in data["gold"])):
            return "held out ticket"
        if held.index(ticket) < index:
            return "held twice"
    trace = derive_trace(data)
    if len(trace["tickets"]) > MOST_TICKETS:
        return "tickets"
    if GOLD_FROM + (trace["gold"]["count"] - 1) * GOLD_PACE + WRITING > COUNTED_AT:
        return "gold"
    if sum(ticket["replaced"] for ticket in trace["tickets"]) < 2:
        return "replaced"
    if len(trace["practice"]["heldOut"]) < 2:
        return "held"
    if trace["practice"]["tickets"] < 2:
        return "table"
    if any(len(line) > MOST_LINE for line in lines_of(trace)):
        return "lines"
    if any(len(caption) / seconds > PACE for _, seconds, caption in captions_of(trace)):
        return "captions pace"
    return None


def limits_broken(data):
    """The key of the first limit an input breaks, which the model refuses it at, in a list; empty when it is drawn."""
    key = first_broken(data)
    return [key] if key else []


GONE = "@gone@"
# Inputs at the edges of the limits: the same list, under the same names, as the node suite's. Each is the lesson's
# labels, the airline's or the software company's with changes, a path and a value each (GONE takes the name away),
# or a whole input. Each is drawn (key None), or refused at the first limit it breaks.
LIMIT_CASES = json.loads(r"""[
  {"name": "an input with a further field", "base": "lesson", "changes": [[["note"], "tickets"]], "key": "fields"},
  {"name": "an input without its tickets held out", "base": "lesson", "changes": [[["heldOut"], "@gone@"]], "key": "fields"},
  {"name": "an input whose tickets held out are named held_out", "base": "lesson", "changes": [[["held_out"], ["t05", "t07"]], [["heldOut"], "@gone@"]], "key": "fields"},
  {"name": "a list for an input", "base": null, "input": [{"t01": "refund", "t02": "login", "t03": "billing", "t04": "refund", "t05": "refund", "t06": "login", "t07": "shipping", "t08": "billing", "t09": "billing", "t10": "shipping"}, {"t02": "login", "t05": "chargeback", "t07": "shipping", "t09": "refund", "t11": "chargeback"}, ["t05", "t07"]], "key": "fields"},
  {"name": "null for an input", "base": null, "input": null, "key": "fields"},
  {"name": "a text for an input", "base": null, "input": "labels.json", "key": "fields"},
  {"name": "the teacher's labels as a list of pairs", "base": "lesson", "changes": [[["teacher"], [["t01", "refund"], ["t02", "login"], ["t03", "billing"], ["t04", "refund"], ["t05", "refund"], ["t06", "login"], ["t07", "shipping"], ["t08", "billing"], ["t09", "billing"], ["t10", "shipping"]]]], "key": "labels"},
  {"name": "the gold labels as null", "base": "lesson", "changes": [[["gold"], null]], "key": "labels"},
  {"name": "the gold labels as a text", "base": "lesson", "changes": [[["gold"], "t02=login t05=chargeback"]], "key": "labels"},
  {"name": "no gold labels at all", "base": "lesson", "changes": [[["gold"], {}]], "key": "replaced"},
  {"name": "no labels of the teacher at all", "base": "lesson", "changes": [[["teacher"], {}]], "key": "replaced"},
  {"name": "an id of 10 characters, the most there is", "base": "lesson", "changes": [[["gold"], {"t02": "login", "t05": "chargeback", "t07": "shipping", "t09": "refund", "t123456789": "chargeback"}]], "key": null},
  {"name": "an id of 11 characters", "base": "lesson", "changes": [[["gold"], {"t02": "login", "t05": "chargeback", "t07": "shipping", "t09": "refund", "t1234567890": "chargeback"}]], "key": "id"},
  {"name": "an id of digits alone, which JavaScript puts first", "base": "lesson", "changes": [[["teacher"], {"t01": "refund", "t02": "login", "t03": "billing", "t04": "refund", "t05": "refund", "t06": "login", "t07": "shipping", "t08": "billing", "t09": "billing", "10": "shipping"}]], "key": "id"},
  {"name": "an id that begins with a digit", "base": "lesson", "changes": [[["teacher"], {"t01": "refund", "t02": "login", "t03": "billing", "t04": "refund", "t05": "refund", "t06": "login", "t07": "shipping", "t08": "billing", "t09": "billing", "1t0": "shipping"}]], "key": "id"},
  {"name": "an id with a capital letter", "base": "lesson", "changes": [[["gold"], {"t02": "login", "t05": "chargeback", "t07": "shipping", "t09": "refund", "T11": "chargeback"}]], "key": "id"},
  {"name": "an id named toString, a property every object has", "base": "lesson", "changes": [[["gold"], {"t02": "login", "t05": "chargeback", "t07": "shipping", "t09": "refund", "toString": "chargeback"}]], "key": "id"},
  {"name": "an id named valueOf", "base": "lesson", "changes": [[["teacher"], {"t01": "refund", "t02": "login", "t03": "billing", "t04": "refund", "t05": "refund", "t06": "login", "t07": "shipping", "t08": "billing", "t09": "billing", "valueOf": "shipping"}]], "key": "id"},
  {"name": "an id named constructor, 11 characters", "base": "lesson", "changes": [[["gold"], {"t02": "login", "t05": "chargeback", "t07": "shipping", "t09": "refund", "constructor": "chargeback"}]], "key": "id"},
  {"name": "an id with a newline at its end", "base": "lesson", "changes": [[["gold"], {"t02": "login", "t05": "chargeback", "t07": "shipping", "t09": "refund", "t11\n": "chargeback"}]], "key": "id"},
  {"name": "an empty id", "base": "lesson", "changes": [[["gold"], {"t02": "login", "t05": "chargeback", "t07": "shipping", "t09": "refund", "": "chargeback"}]], "key": "id"},
  {"name": "an id with a hyphen", "base": "lesson", "changes": [[["teacher"], {"t01": "refund", "t02": "login", "t03": "billing", "t04": "refund", "t05": "refund", "t06": "login", "t07": "shipping", "t08": "billing", "t09": "billing", "t-10": "shipping"}]], "key": "id"},
  {"name": "an id with an accented letter", "base": "lesson", "changes": [[["gold"], {"t02": "login", "t05": "chargeback", "t07": "shipping", "t09": "refund", "té11": "chargeback"}]], "key": "id"},
  {"name": "an id of digits alone after a label of the same set that is no label", "base": "lesson", "changes": [[["teacher"], {"t01": "re fund", "t02": "login", "t03": "billing", "t04": "refund", "t05": "refund", "t06": "login", "t07": "shipping", "t08": "billing", "t09": "billing", "t10": "shipping", "7": "login"}]], "key": "id"},
  {"name": "an id with a capital letter after a label of the same set that is no label", "base": "lesson", "changes": [[["teacher"], {"t01": "re fund", "t02": "login", "t03": "billing", "t04": "refund", "t05": "refund", "t06": "login", "t07": "shipping", "t08": "billing", "t09": "billing", "T10": "shipping"}]], "key": "id"},
  {"name": "a label of the teacher's that is no label, before an id of the gold labels that is none", "base": "lesson", "changes": [[["teacher", "t03"], "bill ing"], [["gold"], {"t02": "login", "t05": "chargeback", "t07": "shipping", "t09": "refund", "T11": "chargeback"}]], "key": "label"},
  {"name": "a label of 14 characters, the most there is", "base": "lesson", "changes": [[["gold", "t05"], "payment_failed"]], "key": null},
  {"name": "a label of 15 characters", "base": "lesson", "changes": [[["gold", "t05"], "billing_dispute"]], "key": "label"},
  {"name": "an empty label", "base": "lesson", "changes": [[["teacher", "t03"], ""]], "key": "label"},
  {"name": "a label with a space", "base": "lesson", "changes": [[["gold", "t05"], "charge back"]], "key": "label"},
  {"name": "a label with a slash", "base": "lesson", "changes": [[["teacher", "t04"], "refund/return"]], "key": "label"},
  {"name": "a label with an accented letter", "base": "lesson", "changes": [[["gold", "t11"], "réclamation"]], "key": "label"},
  {"name": "a label with a newline at its end", "base": "lesson", "changes": [[["gold", "t05"], "chargeback\n"]], "key": "label"},
  {"name": "a label that is a number", "base": "lesson", "changes": [[["teacher", "t03"], 5]], "key": "label"},
  {"name": "a label that is null", "base": "lesson", "changes": [[["gold", "t02"], null]], "key": "label"},
  {"name": "a label that is true", "base": "lesson", "changes": [[["gold", "t02"], true]], "key": "label"},
  {"name": "a label that is a list", "base": "lesson", "changes": [[["teacher", "t03"], ["billing"]]], "key": "label"},
  {"name": "a label that holds a lone surrogate", "base": "lesson", "changes": [[["gold", "t11"], "charge\ud800"]], "key": "label"},
  {"name": "labels with capitals, digits, underscores and hyphens", "base": "lesson", "changes": [[["teacher", "t01"], "Refund"], [["teacher", "t03"], "BILLING_2"], [["gold", "t11"], "charge-back"]], "key": null},
  {"name": "the tickets held out as a text", "base": "lesson", "changes": [[["heldOut"], "t05,t07"]], "key": "held out"},
  {"name": "the tickets held out as an object", "base": "lesson", "changes": [[["heldOut"], {"t05": true, "t07": true}]], "key": "held out"},
  {"name": "the tickets held out as null", "base": "lesson", "changes": [[["heldOut"], null]], "key": "held out"},
  {"name": "a ticket held out that has no label", "base": "lesson", "changes": [[["heldOut"], ["t05", "t12"]]], "key": "held out ticket"},
  {"name": "a ticket held out that is a number", "base": "lesson", "changes": [[["heldOut"], [5, "t07"]]], "key": "held out ticket"},
  {"name": "a ticket held out that is a list holding the id of a ticket", "base": "lesson", "changes": [[["heldOut"], [["t05"], "t07"]]], "key": "held out ticket"},
  {"name": "a ticket held out that is true, where a ticket is named true", "base": "lesson", "changes": [[["teacher"], {"t01": "refund", "t02": "login", "t03": "billing", "t04": "refund", "t05": "refund", "t06": "login", "t07": "shipping", "t08": "billing", "t09": "billing", "t10": "shipping", "true": "login"}], [["heldOut"], [true, "t07"]]], "key": "held out ticket"},
  {"name": "a ticket held out twice", "base": "lesson", "changes": [[["heldOut"], ["t05", "t07", "t05"]]], "key": "held twice"},
  {"name": "a ticket held out that has a gold label only", "base": "lesson", "changes": [[["heldOut"], ["t07", "t11"]]], "key": null},
  {"name": "tickets held out in another order than the rows", "base": "lesson", "changes": [[["heldOut"], ["t07", "t05", "t01"]]], "key": null},
  {"name": "twelve tickets, a ticket more for the teacher", "base": "lesson", "changes": [[["teacher", "t12"], "login"]], "key": "tickets"},
  {"name": "twelve tickets, a ticket more for gold", "base": "lesson", "changes": [[["gold", "t12"], "refund"]], "key": "tickets"},
  {"name": "eleven tickets of the airline, a ticket more for gold", "base": "airline", "changes": [[["gold"], {"a07": "rebooking", "a01": "baggage", "a09": "delay", "a03": "refund", "a10": "baggage", "a05": "seat", "a11": "seat"}], [["gold", "a05"], "@gone@"]], "key": null},
  {"name": "six gold labels, the most there is, one more for t01", "base": "lesson", "changes": [[["gold", "t01"], "refund"]], "key": null},
  {"name": "seven gold labels", "base": "airline", "changes": [[["gold", "a08"], "baggage"]], "key": "gold"},
  {"name": "seven gold labels, all of them replaced but five", "base": "lesson", "changes": [[["gold", "t01"], "refund"], [["gold", "t03"], "billing"]], "key": "gold"},
  {"name": "two gold labels, both replaced, and no ticket with a gold label only", "base": "lesson", "changes": [[["gold"], {"t05": "chargeback", "t09": "refund"}]], "key": null},
  {"name": "one gold label replaced as shipped", "base": "lesson", "changes": [[["gold", "t09"], "billing"]], "key": "replaced"},
  {"name": "no gold label replaced as shipped", "base": "lesson", "changes": [[["gold", "t05"], "refund"], [["gold", "t09"], "billing"]], "key": "replaced"},
  {"name": "gold labels for tickets the teacher did not label, and none replaced", "base": "software", "changes": [[["gold"], {"s08": "access", "s09": "outage"}], [["heldOut"], ["s01", "s08"]]], "key": "replaced"},
  {"name": "three gold labels replaced, too many for the line of the disagreements even with short labels", "base": "software", "changes": [[["teacher", "s05"], "bug"], [["gold"], {"s06": "feature", "s02": "billing", "s08": "access", "s03": "outage", "s05": "ux"}]], "key": "lines"},
  {"name": "three gold labels replaced, with ids and labels of one letter, on four rows", "base": null, "input": {"teacher": {"a": "x", "b": "x", "c": "x", "d": "y"}, "gold": {"a": "y", "b": "y", "c": "y"}, "heldOut": ["c", "d"]}, "key": null},
  {"name": "one ticket held out", "base": "lesson", "changes": [[["heldOut"], ["t05"]]], "key": "held"},
  {"name": "no ticket held out", "base": "lesson", "changes": [[["heldOut"], []]], "key": "held"},
  {"name": "every ticket but two held out", "base": "lesson", "changes": [[["heldOut"], ["t01", "t02", "t03", "t04", "t05", "t06", "t07", "t08", "t09"]]], "key": null},
  {"name": "every ticket but one held out", "base": "lesson", "changes": [[["heldOut"], ["t01", "t02", "t03", "t04", "t05", "t06", "t07", "t08", "t09", "t10"]]], "key": "table"},
  {"name": "every ticket held out", "base": "software", "changes": [[["heldOut"], ["s01", "s02", "s03", "s04", "s05", "s06", "s07", "s08"]]], "key": "table"},
  {"name": "a line of the disagreements of 133 characters, the most there is", "base": "lesson", "changes": [[["teacher", "t05"], "refund_request"], [["gold", "t09"], "refunds"]], "key": null},
  {"name": "a line of the disagreements of 134 characters", "base": "lesson", "changes": [[["teacher", "t05"], "refund_request"], [["gold", "t09"], "refunds"], [["gold", "t05"], "chargebacks"]], "key": "lines"},
  {"name": "four gold labels replaced, too many for the line of the disagreements", "base": "lesson", "changes": [[["gold"], {"t02": "billing", "t05": "chargeback", "t07": "login", "t09": "refund"}]], "key": "lines"},
  {"name": "eleven tickets with ids of 10 characters, six gold labels and four held out, at the edges of the figure", "base": null, "input": {"teacher": {"ticket0001": "refund", "ticket0002": "login", "ticket0003": "billing", "ticket0004": "refund", "ticket0005": "refund", "ticket0006": "login", "ticket0007": "shipping", "ticket0008": "billing", "ticket0009": "billing"}, "gold": {"ticket0005": "fraud", "ticket0002": "login", "ticket0009": "refund", "ticket0010": "refund", "ticket0011": "login", "ticket0007": "shipping"}, "heldOut": ["ticket0001", "ticket0005", "ticket0010", "ticket0011"]}, "key": null},
  {"name": "five tickets held out with ids of 10 characters, too many for the practice line", "base": null, "input": {"teacher": {"ticket0001": "refund", "ticket0002": "login", "ticket0003": "billing", "ticket0004": "refund", "ticket0005": "refund", "ticket0006": "login", "ticket0007": "shipping", "ticket0008": "billing", "ticket0009": "billing"}, "gold": {"ticket0005": "fraud", "ticket0002": "login", "ticket0009": "refund", "ticket0010": "refund", "ticket0011": "login", "ticket0007": "shipping"}, "heldOut": ["ticket0001", "ticket0005", "ticket0010", "ticket0011", "ticket0003"]}, "key": "lines"}
]""")


def input_of(case):
    """The input of an edge case: its base with its changes made, or its whole input."""
    if case["base"] is None:
        return copy.deepcopy(case["input"])
    lesson = json.loads((FIXTURES / "labels.json").read_text(encoding="utf-8"))
    airline, software = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
    data = copy.deepcopy({"lesson": lesson, "airline": airline, "software": software}[case["base"]])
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
    def test_labels_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "labels.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"teacher": TEACHER, "gold": GOLD, "heldOut": sorted(practice_answer.HELD_OUT)})
        self.assertEqual((list(data["teacher"]), list(data["gold"])), (list(TEACHER), list(GOLD)), "in the order of the lesson files, which the merges depend on")

    def test_expected_trace_is_what_the_solution_does(self):
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), derive_trace())


PUBLISHED_CAPTIONS = [
    "The teacher labeled 10 tickets, and people labeled 5 by hand. Both labeled 4 of them, and one ticket has a gold label only.",
    "As shipped, the merge starts from the gold labels: 5 tickets have one.",
    "Then the teacher's labels are written over them. Where both have a label the later one wins, so t05 and t09 lose the label that a person gave them.",
    "3 of 5 gold labels are left in the table. The other 2 were corrections of the teacher.",
    "With the rule, the teacher's labels go in first, each with its source.",
    "Then the gold labels are written over them, so a ticket that a person labeled keeps that label. 5 of 5 gold labels are in the table.",
    "Where both labeled, they disagree on 2 of 4 tickets: t05 and t09. That list is a first check of the teacher as well.",
    "Practice variation: t05 and t07 are held out for evaluation, so they stay out of the training table, which has 9 tickets.",
]


class FurtherInputs(unittest.TestCase):
    """After each rest the figure replays two further inputs, and turns away any input it could not draw truthfully.
    These pin both further inputs to the lesson's functions, and the limits to their edges."""

    def claims_hold(self, data, trace, what):
        """What the captions say of an input, checked another way: both tables ticket by ticket (lesson_support.py),
        where no dictionary is written over another. Two tickets or more lose their gold label as shipped, each labeled
        by both and differently, and they are the disagreements; the gold labels left are all the others, and with the
        rule every gold label is in the table, from gold. The disagreements come in the order of the gold labels. Two
        tickets or more are held out, each with a label and none twice, and the training table holds every other
        ticket, two or more."""
        gold, teacher, held = data["gold"], data["teacher"], data["heldOut"]
        shipped, rule = table_as_shipped(gold, teacher), table_by_rule(gold, teacher)
        every = sorted(set(gold) | set(teacher))
        self.assertEqual(trace["tickets"], [{"id": ticket, "teacher": teacher.get(ticket), "gold": gold.get(ticket), "shipped": shipped[ticket],
                                             "rule": rule[ticket][0], "source": rule[ticket][1], "replaced": ticket in gold and shipped[ticket] != gold[ticket]}
                                            for ticket in every], f"{what}: both tables, ticket by ticket")
        lose = [ticket for ticket in every if ticket in gold and shipped[ticket] != gold[ticket]]
        self.assertGreaterEqual(len(lose), 2, f"{what}: two tickets or more lose their gold label as shipped")
        for ticket in lose:
            self.assertTrue(ticket in teacher and teacher[ticket] != gold[ticket] and shipped[ticket] == teacher[ticket], f"{what}: {ticket} keeps the teacher's label")
        found = differing(gold, teacher)
        self.assertEqual(sorted(lose), sorted(ticket for ticket, _, _ in found), f"{what}: the tickets that lose their gold label are the disagreements")
        self.assertEqual(trace["gold"], {"count": len(gold), "shipped": len(gold) - len(lose), "rule": len(gold)}, f"{what}: with the rule every gold label is in")
        self.assertTrue(all(rule[ticket] == (label, "gold") for ticket, label in gold.items()), what)
        self.assertEqual(trace["both"], len(set(gold) & set(teacher)), what)
        self.assertEqual([(entry["id"], entry["gold"], entry["teacher"]) for entry in trace["differ"]],
                         [(ticket, label, teacher.get(ticket)) for ticket, label in gold.items() if (ticket, label, teacher.get(ticket)) in found],
                         f"{what}: the disagreements, in the order of the gold labels")
        self.assertTrue(len(held) >= 2 and len(set(held)) == len(held) and all(ticket in every for ticket in held), f"{what}: the tickets held out")
        table = [ticket for ticket in every if ticket not in held]
        self.assertGreaterEqual(len(table), 2, f"{what}: the training table")
        self.assertEqual(trace["practice"], {"heldOut": sorted(held), "tickets": len(table), "gold": sum(rule[ticket][1] == "gold" for ticket in table),
                                             "teacher": sum(rule[ticket][1] == "teacher" for ticket in table)}, what)

    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        """After each rest the figure replays two further inputs (alternate-inputs.json): an airline's ten tickets, eight
        labeled by the teacher and six by people in the order the leads checked them, where as shipped a03 and a07
        lose the label a person gave them and a02, a07 and a10 are held out; and a software company's eight, labeled
        by the teacher in the order its batch finished and four of them by people, where s03 and s06 lose theirs and
        s01 and s08 are held out. Each trace (alternate-traces.json) is what the real functions give with the labels,
        and the captions say what was found."""
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        traces = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))
        self.assertEqual(len(inputs), 2)
        self.assertEqual([derive_trace(data) for data in inputs], traces)
        own = json.loads((FIXTURES / "labels.json").read_text(encoding="utf-8"))
        self.assertEqual(derive_trace(own), derive_trace(), "the lesson's own labels are traced as before")
        for data, trace, what in zip([own, *inputs], [derive_trace(), *traces], ["the lesson", "the airline", "the software company"]):
            self.assertEqual(sorted(data), ["gold", "heldOut", "teacher"], what)
            self.assertEqual(limits_broken(data), [], what)
            self.claims_hold(data, trace, what)
        rows = [[f"{t['id']} {t['teacher'] or '-'} {t['gold'] or '-'} {t['shipped']} {t['rule']} {t['source']}{' replaced' if t['replaced'] else ''}" for t in trace["tickets"]]
                for trace in traces]
        self.assertEqual(rows, [
            ["a01 baggage baggage baggage baggage gold", "a02 loyalty - loyalty loyalty teacher", "a03 rebooking refund rebooking refund gold replaced",
             "a04 seat - seat seat teacher", "a05 seat seat seat seat gold", "a06 refund - refund refund teacher", "a07 refund rebooking refund rebooking gold replaced",
             "a08 baggage - baggage baggage teacher", "a09 - delay delay delay gold", "a10 - baggage baggage baggage gold"],
            ["s01 billing - billing billing teacher", "s02 billing billing billing billing gold", "s03 bug outage bug outage gold replaced", "s04 access - access access teacher",
             "s05 access - access access teacher", "s06 bug feature bug feature gold replaced", "s07 bug - bug bug teacher", "s08 - access access access gold"]])
        self.assertEqual([(trace["gold"], trace["both"], [(entry["id"], entry["gold"], entry["teacher"]) for entry in trace["differ"]], trace["practice"]) for trace in traces], [
            ({"count": 6, "shipped": 4, "rule": 6}, 4, [("a07", "rebooking", "refund"), ("a03", "refund", "rebooking")],
             {"heldOut": ["a02", "a07", "a10"], "tickets": 7, "gold": 4, "teacher": 3}),
            ({"count": 4, "shipped": 2, "rule": 4}, 3, [("s06", "feature", "bug"), ("s03", "outage", "bug")],
             {"heldOut": ["s01", "s08"], "tickets": 6, "gold": 3, "teacher": 3})])
        self.assertEqual([list(data["gold"]) for data in inputs], [["a07", "a01", "a09", "a03", "a10", "a05"], ["s06", "s02", "s08", "s03"]],
                         "the gold labels in the order people gave them, which the disagreements follow")
        self.assertEqual([[caption for _, _, caption in captions_of(trace)] for trace in traces], FURTHER_CAPTIONS)
        self.assertEqual([caption for _, _, caption in captions_of(derive_trace())], PUBLISHED_CAPTIONS, "the lesson's own captions are as before")
        for trace in traces:
            for _, seconds, caption in captions_of(trace):
                self.assertLessEqual(len(caption) / seconds, PACE)
                self.assertNotRegex(caption, "[\u2014\u2013]")

    def test_the_limits_of_the_figure_turn_away_what_it_cannot_draw_each_at_its_edge(self):
        """Each input at an edge is drawn, or refused at the limit it breaks: the same inputs as the node suite, whose
        model refuses each at the first of these keys, with its reason. One limit stands behind the others and refuses
        nothing they let through, as the next test shows."""
        cases = limit_cases()
        self.assertEqual((len(cases), len({name for name, _, _ in cases})), (71, 71))
        for name, data, keys in cases:
            with self.subTest(name):
                self.assertEqual(limits_broken(data), keys)
        drawn = {name: data for name, data, keys in cases if not keys}
        self.assertEqual(len(drawn), 12)
        self.assertEqual({keys[0] for _, _, keys in cases if keys}, set(LIMITS) - {"captions pace"}, "every limit but one refuses an input first")
        # Where the two languages part, the limits refuse the input in both. True is the number 1 in Python and no text
        # in either; JavaScript puts a key of digits alone first where Python keeps the order of the file, so every id
        # of a set is checked before its labels; $ in Python also matches before a newline at the end; and a lone
        # surrogate is no letter of a label in either.
        by_name = {name: data for name, data, _ in cases}
        self.assertEqual((True == 1, list({"t1": "refund", "7": "login"}), re.match(r"^[a-z][a-z0-9]*$", "t11\n") is not None), (True, ["t1", "7"], True))
        for name, key in (("a ticket held out that is true, where a ticket is named true", "held out ticket"), ("an id of digits alone, which JavaScript puts first", "id"),
                          ("an id of digits alone after a label of the same set that is no label", "id"), ("an id with a newline at its end", "id"),
                          ("a label that holds a lone surrogate", "label"), ("an id named toString, a property every object has", "id"),
                          ("a ticket held out that is a list holding the id of a ticket", "held out ticket"),
                          ("a label of the teacher's that is no label, before an id of the gold labels that is none", "label")):
            self.assertEqual(limits_broken(by_name[name]), [key], name)
        # The edges: an id of 10 characters ends at 91 px, before the teacher's column at 96; a label of 14 characters
        # takes 88.2 px of its box of 96; row 11 ends at 353 px, above the counts at 370; a line of 133 characters ends
        # at 865.9 px, within 872; and with the rule a sixth gold label is written by 3.25 s, before the count at 3.3 s.
        self.assertEqual((28 + MOST_ID * 6.3, round(MOST_LABEL * 6.3, 6), 72 + (MOST_TICKETS - 1) * 26 + 18 + 3, round(28 + MOST_LINE * 6.3, 6),
                          GOLD_FROM + 5 * GOLD_PACE + WRITING, COUNTED_AT), (91.0, 88.2, 353, 865.9, 3.25, 3.3))
        for name, data in drawn.items():
            with self.subTest(name):
                trace = derive_trace(data)
                self.claims_hold(data, trace, name)
                self.assertTrue(all(len(line) <= MOST_LINE for line in lines_of(trace)), name)

    def test_the_limit_that_stands_behind_the_others_refuses_nothing_they_let_through(self):
        """The model checks that no caption is read faster than 60 characters a second, and that cannot refuse an input
        the other limits let through. What a caption writes besides the lesson's words is counts and ids. Every count
        has one digit but that of the teacher's labels, which may be 10 or 11: there are at most 6 gold labels and 11
        tickets, two of them or more held out. The ids are those of the tickets that lose their gold label, which are
        the disagreements, and of the tickets held out. The line of the disagreements holds two of ids of 10 characters
        at the most, or three of 14 characters in all, so the captions name them in 25 characters at the most; the
        practice line names the tickets held out in 57. A trace with 11 labels of the teacher, 6 gold labels and those
        ids has its captions read at no more than 37.95 characters a second, the practice's the fastest, and no input
        drawn has a caption longer than it."""
        widest = copy.deepcopy(derive_trace())
        ids = [letter * MOST_ID for letter in "abcdefghijk"]
        widest["tickets"] = [{**widest["tickets"][0], "id": ticket, "teacher": "x", "replaced": index < 2} for index, ticket in enumerate(ids)]
        widest["gold"] = {"count": 6, "shipped": 4, "rule": 6}
        widest["both"] = 6
        widest["differ"] = [{"id": ticket, "gold": "x", "teacher": "y"} for ticket in ids[:2]]
        widest["practice"] = {"heldOut": [*ids[:4], "e" * 6], "tickets": 9, "gold": 0, "teacher": 0}
        self.assertEqual((len(and_(widest["practice"]["heldOut"])), len(and_(ids[:2]))), (57, 25))
        paces = {kind: len(caption) / seconds for kind, seconds, caption in captions_of(widest)}
        self.assertEqual(max(paces, key=paces.get), "practice")
        self.assertEqual(round(paces["practice"], 2), 37.95)
        self.assertLess(max(paces.values()), PACE)
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        for name, data in [*[(f"further input {index}", data) for index, data in enumerate(inputs, 2)], *[(name, data) for name, data, keys in limit_cases() if not keys]]:
            trace = derive_trace(data)
            self.assertTrue(len(trace["differ"]) <= 3 and len(and_([entry["id"] for entry in trace["differ"]])) <= 25 and len(and_(trace["practice"]["heldOut"])) <= 57,
                            f"{name}: the ids the captions name")
            for (kind, _, caption), (_, _, wide) in zip(captions_of(trace), captions_of(widest)):
                self.assertLessEqual(len(caption), len(wide), f"{name}, {kind}")


if __name__ == "__main__":
    unittest.main()
