"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: both merges are compared with
the same merge stated ticket by ticket, in which no dictionary is written over
another (lesson_support.py). The seeded property checks and the measurement of
what shipped live beside this file in test_measurements.py."""
import copy
import json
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


def derive_trace():
    """Everything the animation shows, from the real functions: for every
    ticket the two labels that came in, the label of each merge, and the
    source under the rule, then how many gold labels each table holds, the
    disagreements, and the practice variation."""
    shipped, labels = merged_shipped(GOLD, TEACHER), merged(GOLD, TEACHER)
    table = practice_answer.training_table(GOLD, TEACHER, practice_answer.HELD_OUT)
    return {
        "tickets": [{"id": ticket, "teacher": TEACHER.get(ticket), "gold": GOLD.get(ticket), "shipped": shipped[ticket], "rule": labels[ticket][0],
                     "source": labels[ticket][1], "replaced": ticket in GOLD and shipped[ticket] != GOLD[ticket]} for ticket in sorted(labels)],
        "gold": {"count": len(GOLD), "shipped": sum(shipped[ticket] == label for ticket, label in GOLD.items()),
                 "rule": sum(labels[ticket] == (label, "gold") for ticket, label in GOLD.items())},
        "both": len(set(GOLD) & set(TEACHER)),
        "differ": [{"id": ticket, "gold": ours, "teacher": theirs} for ticket, ours, theirs in disagreements(GOLD, TEACHER)],
        "practice": {"heldOut": sorted(practice_answer.HELD_OUT), "tickets": len(table),
                     "gold": sum(source == "gold" for label, source in table.values()), "teacher": sum(source == "teacher" for label, source in table.values())},
    }


class AnimationFixtures(unittest.TestCase):
    def test_labels_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "labels.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"teacher": TEACHER, "gold": GOLD, "heldOut": sorted(practice_answer.HELD_OUT)})
        self.assertEqual((list(data["teacher"]), list(data["gold"])), (list(TEACHER), list(GOLD)), "in the order of the lesson files, which the merges depend on")

    def test_expected_trace_is_what_the_solution_does(self):
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), derive_trace())


if __name__ == "__main__":
    unittest.main()
