"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: labels and counts are exact,
and every averaged probability is compared to twelve decimal places with the
same mean taken over exact fractions (lesson_support.py). The seeded property
checks and the comparison of one teacher, a vote, and the average live beside
this file in test_measurements.py."""
import copy
import json
import unittest
from fractions import Fraction

from lesson_support import FIXTURES, PACKAGE, exact_average, exact_top, expected, run_alone, run_source_alone
from teacher_ensemble import practice_answer
from teacher_ensemble.solution import LABELS, TICKETS, average_rows, shown, spaced, top_label, vote

NAMES = ["a", "b", "c"]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_six_tickets_with_three_valid_rows_each(self):
        self.assertEqual([ticket["id"] for ticket in TICKETS], ["t1", "t2", "t3", "t4", "t5", "t6"])
        self.assertEqual([ticket["gold"] for ticket in TICKETS], ["refund", "cancel", "upgrade", "cancel", "refund", "upgrade"])
        for ticket in TICKETS:
            self.assertEqual(len(ticket["teachers"]), 3)
            for row in ticket["teachers"]:
                self.assertEqual(len(row), len(LABELS))
                self.assertEqual(sum(Fraction(str(value)) for value in row), 1, "each row sums to exactly one as written")

    def test_averaged_rows_equal_the_exact_means(self):
        for ticket in TICKETS:
            averaged = average_rows(ticket["teachers"])
            for got, want in zip(averaged, exact_average(ticket["teachers"]), strict=True):
                self.assertAlmostEqual(got, float(want), places=12, msg=ticket["id"])
            self.assertAlmostEqual(sum(averaged), 1.0, places=12)
        self.assertEqual(exact_average(TICKETS[3]["teachers"]), [Fraction(1, 3), Fraction(17, 30), Fraction(1, 10)])
        self.assertEqual([spaced(average_rows(ticket["teachers"])) for ticket in TICKETS],
                         ["0.80 0.13 0.07", "0.30 0.60 0.10", "0.08 0.28 0.63", "0.33 0.57 0.10", "0.73 0.18 0.08", "0.08 0.62 0.30"])

    def test_top_labels_votes_and_right_answers(self):
        tops = [[top_label(row, LABELS) for row in ticket["teachers"]] for ticket in TICKETS]
        self.assertEqual(tops, [["refund", "refund", "refund"], ["refund", "cancel", "cancel"], ["upgrade", "upgrade", "cancel"],
                                ["cancel", "refund", "refund"], ["refund", "refund", "refund"], ["cancel", "cancel", "upgrade"]])
        votes = [vote(ticket["teachers"], LABELS) for ticket in TICKETS]
        self.assertEqual(votes, ["refund", "cancel", "upgrade", "refund", "refund", "cancel"])
        averaged = [top_label(average_rows(ticket["teachers"]), LABELS) for ticket in TICKETS]
        self.assertEqual(averaged, ["refund", "cancel", "upgrade", "cancel", "refund", "cancel"])
        gold = [ticket["gold"] for ticket in TICKETS]
        right = {name: sum(1 for row, answer in zip(tops, gold) if row[index] == answer) for index, name in enumerate(NAMES)}
        right["vote"] = sum(1 for got, answer in zip(votes, gold) if got == answer)
        right["average"] = sum(1 for got, answer in zip(averaged, gold) if got == answer)
        self.assertEqual(right, {"a": 4, "b": 4, "c": 4, "vote": 4, "average": 5})
        for ticket, label in zip(TICKETS, averaged):
            self.assertEqual(label, exact_top(exact_average(ticket["teachers"]), LABELS))

    def test_ties_go_to_the_earliest_label(self):
        self.assertEqual(top_label([0.4, 0.4, 0.2], LABELS), "refund")
        self.assertEqual(top_label([0.2, 0.4, 0.4], LABELS), "cancel")
        one_each = [[0.8, 0.1, 0.1], [0.1, 0.8, 0.1], [0.1, 0.1, 0.8]]
        self.assertEqual(vote(one_each, LABELS), "refund", "one vote each: the earliest label")
        self.assertEqual(vote(list(reversed(one_each)), LABELS), "refund", "whatever the order of the teachers")
        self.assertEqual(vote([[0.1, 0.8, 0.1], [0.1, 0.1, 0.8], [0.2, 0.2, 0.6]], LABELS), "upgrade")

    def test_invalid_inputs_are_rejected(self):
        with self.assertRaises(ValueError) as caught:
            average_rows([])
        self.assertEqual(str(caught.exception), "no rows to average")
        with self.assertRaises(ValueError) as caught:
            average_rows([[0.5, 0.5], [0.2, 0.3, 0.5]])
        self.assertIn("zip() argument 2 is longer than argument 1", str(caught.exception))
        with self.assertRaises(ValueError):
            average_rows([[0.2, 0.3, 0.5], [0.5, 0.5]])
        with self.assertRaises(ValueError) as caught:
            average_rows([[2.1, 0.9, 0.6], [0.2, 0.3, 0.5]])
        self.assertEqual(str(caught.exception), "a row must sum to 1, got 3.60")
        with self.assertRaises(ValueError):
            average_rows([[0.2, 0.3, 0.4]])
        self.assertEqual(average_rows([[0.1 + 0.2, 0.7]]), [0.1 + 0.2, 0.7], "a sum that misses one by float noise is accepted")

    def test_one_row_is_its_own_average_and_inputs_are_not_modified(self):
        self.assertEqual(average_rows([[0.2, 0.3, 0.5]]), [0.2, 0.3, 0.5])
        before = copy.deepcopy(TICKETS)
        labels_before = list(LABELS)
        for ticket in TICKETS:
            average_rows(ticket["teachers"])
            vote(ticket["teachers"], LABELS)
        self.assertEqual((TICKETS, LABELS), (before, labels_before))

    def test_printing_helpers(self):
        self.assertEqual((shown("cancel", "cancel"), shown("refund", "cancel")), ("cancel", "refund*"))
        self.assertEqual(spaced([0.8, 0.4 / 3, 0.2 / 3]), "0.80 0.13 0.07")
        self.assertEqual(spaced([]), "")


class PracticeVariation(unittest.TestCase):
    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertTrue(result.stdout.startswith("NOT OK: average_rows does not accept weights yet"), result.stdout)
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def edited_starter(self, body):
        """The starter with its average_rows replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def average_rows(rows):")
        end = starter.index("def top_label")
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def test_starter_check_catches_weights_that_are_ignored_or_unchecked(self):
        ignored = '''def average_rows(rows, weights=None):
    averaged = []
    for column in zip(*rows, strict=True):
        averaged.append(sum(column) / len(column))
    return averaged'''
        result = run_source_alone(self.edited_starter(ignored))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.splitlines()[0], "NOT OK: expected t4 with weights 3, 1, 1 to be 0.22 0.70 0.08; got 0.33 0.57 0.10")
        unchecked = '''def average_rows(rows, weights=None):
    if weights is None:
        weights = [1] * len(rows)
    averaged = []
    for column in zip(*rows, strict=True):
        weighted_sum = 0.0
        for probability, weight in zip(column, weights):
            weighted_sum += probability * weight
        averaged.append(weighted_sum / sum(weights))
    return averaged'''
        result = run_source_alone(self.edited_starter(unchecked))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertIn("NOT OK: two weights for three teachers must be rejected", result.stdout)
        self.assertEqual(result.stderr, "")

    def test_following_the_hint_in_the_starter_prints_the_expected_output(self):
        """The plainest function the hint describes, without the answer's extra guard."""
        hinted = '''def average_rows(rows, weights=None):
    if not rows:
        raise ValueError("no rows to average")
    if weights is None:
        weights = [1] * len(rows)
    for row in rows:
        if abs(sum(row) - 1.0) > 1e-6:
            raise ValueError(f"a row must sum to 1, got {sum(row):.2f}")
    averaged = []
    for column in zip(*rows, strict=True):
        running = 0.0
        for probability, weight in zip(column, weights, strict=True):
            running += probability * weight
        averaged.append(running / sum(weights))
    return averaged'''
        result = run_source_alone(self.edited_starter(hinted))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_weights_each_teacher_and_leaves_the_plain_mean_alone(self):
        weights = practice_answer.WEIGHTS
        self.assertEqual(weights, [3, 1, 1])
        for ticket in TICKETS:
            rows = ticket["teachers"]
            for got, same in zip(practice_answer.average_rows(rows), average_rows(rows), strict=True):
                self.assertAlmostEqual(got, same, places=12, msg="without weights nothing changes beyond the last bit of a float")
            self.assertEqual(spaced(practice_answer.average_rows(rows)), spaced(average_rows(rows)))
            weighted = practice_answer.average_rows(rows, weights=weights)
            for got, want in zip(weighted, exact_average(rows, weights), strict=True):
                self.assertAlmostEqual(got, float(want), places=12, msg=ticket["id"])
            for got, same in zip(practice_answer.average_rows(rows, weights=[1, 1, 1]), average_rows(rows), strict=True):
                self.assertAlmostEqual(got, same, places=12)
            for got, same in zip(practice_answer.average_rows(rows, weights=[6, 2, 2]), weighted, strict=True):
                self.assertAlmostEqual(got, same, places=12, msg="only the proportions of the weights matter")
        self.assertEqual([spaced(practice_answer.average_rows(ticket["teachers"], weights=weights)) for ticket in TICKETS],
                         ["0.80 0.14 0.06", "0.40 0.50 0.10", "0.09 0.25 0.66", "0.22 0.70 0.08", "0.74 0.17 0.09", "0.07 0.69 0.24"])
        self.assertEqual(exact_average(TICKETS[3]["teachers"], weights), [Fraction(11, 50), Fraction(7, 10), Fraction(2, 25)])

    def test_answer_rejects_bad_weights_and_keeps_the_row_checks(self):
        rows = TICKETS[0]["teachers"]
        for bad in ([3, 1], [3, 1, 1, 1]):
            with self.assertRaises(ValueError):
                practice_answer.average_rows(rows, weights=bad)
        with self.assertRaises(ValueError) as caught:
            practice_answer.average_rows(rows, weights=[0, 0, 0])
        self.assertEqual(str(caught.exception), "weights must sum to more than 0, got 0")
        with self.assertRaises(ValueError):
            practice_answer.average_rows([])
        with self.assertRaises(ValueError):
            practice_answer.average_rows([[2.1, 0.9, 0.6]], weights=[1])
        self.assertEqual(practice_answer.average_rows(rows, weights=[1, 0, 0]), rows[0], "a teacher with all the weight is the answer")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        solution = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        self.assertEqual(segment(answer, "LABELS = ", "# --- answer begins ---"), segment(starter, "LABELS = ", "def average_rows"))
        self.assertEqual(segment(answer, "def top_label"), segment(starter, "def top_label"))
        self.assertEqual(segment(starter, "LABELS = ", "def average_rows"), segment(solution, "LABELS = ", "def average_rows"),
                         "the practice runs on the same labels and tickets")
        self.assertEqual(segment(starter, "def top_label", "WEIGHTS = "), segment(solution, "def top_label", "if __name__"),
                         "and with the same top_label, vote, shown, and spaced")
        self.assertEqual(segment(starter, "    if not rows:", "def top_label"), segment(solution, "    if not rows:", "def top_label"),
                         "the starter's average_rows is the solution's, apart from its docstring")


def six(value):
    return round(float(value), 6)


def derive_trace(labels=LABELS, teachers=NAMES, weights=practice_answer.WEIGHTS, tickets=TICKETS):
    """Everything the animation needs, from the real functions: for every
    ticket its gold label, the three rows, each teacher's top label, the vote,
    the averaged row and its top label, and the practice answer's weighted row
    and top label; then how many answers each method got right. Floats carry
    six decimals. The animation's JavaScript port must reproduce this exactly.
    The defaults are the lesson's own labels, teachers, weights and tickets."""
    right = {name: 0 for name in teachers}
    right.update({"vote": 0, "average": 0, "weighted": 0})
    records = []
    for ticket in tickets:
        gold = ticket["gold"]
        rows = ticket["teachers"]
        tops = [top_label(row, labels) for row in rows]
        averaged = average_rows(rows)
        weighted = practice_answer.average_rows(rows, weights=weights)
        record = {"id": ticket["id"], "gold": gold, "rows": rows, "tops": tops, "vote": vote(rows, labels),
                  "averaged": [six(value) for value in averaged], "top": top_label(averaged, labels),
                  "weighted": [six(value) for value in weighted], "weightedTop": top_label(weighted, labels)}
        for name, label in zip(teachers, tops):
            right[name] += label == gold
        right["vote"] += record["vote"] == gold
        right["average"] += record["top"] == gold
        right["weighted"] += record["weightedTop"] == gold
        records.append(record)
    return {"labels": labels, "teachers": teachers, "weights": weights, "tickets": records, "right": right}


class AnimationFixtures(unittest.TestCase):
    """The page's animation runs on tickets.json and replays expected-trace.json;
    after each rest it replays the further tickets in alternate-inputs.json,
    whose traces are alternate-traces.json. All are pinned to the lesson files
    here, so the picture cannot drift."""

    def test_tickets_fixture_is_the_lesson_input(self):
        fixture = json.loads((FIXTURES / "tickets.json").read_text(encoding="utf-8"))
        self.assertEqual(fixture, {"labels": LABELS, "teachers": NAMES, "weights": practice_answer.WEIGHTS, "tickets": TICKETS})

    def test_expected_trace_is_what_the_solution_does(self):
        fixture = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        trace = derive_trace()
        self.assertEqual(fixture, trace)
        self.assertEqual(trace["right"], {"a": 4, "b": 4, "c": 4, "vote": 4, "average": 5, "weighted": 5})
        fourth = trace["tickets"][3]
        self.assertEqual((fourth["id"], fourth["gold"], fourth["tops"], fourth["vote"], fourth["averaged"], fourth["top"]),
                         ("t4", "cancel", ["cancel", "refund", "refund"], "refund", [0.333333, 0.566667, 0.1], "cancel"))
        self.assertEqual((fourth["weighted"], fourth["weightedTop"]), ([0.22, 0.7, 0.08], "cancel"))
        sixth = trace["tickets"][5]
        self.assertEqual((sixth["vote"], sixth["averaged"], sixth["top"]), ("cancel", [0.083333, 0.616667, 0.3], "cancel"))

    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        """Each further input is traced by the real functions and stays inside
        what the captions state and the canvas has room for, as the model's
        refuse() holds it: three labels of at most nine characters and three
        teachers of at most six, two to six tickets with ids of at most five
        characters, a first weight above one and the others one in a line that
        clears its score, rows that sum to one with one top each, an average
        whose top prints apart from the other labels, a first ticket where every
        teacher and the average say the gold label, every lone mistake
        outvoted, never every teacher wrong, two wrong teachers on one label
        leaning at most 0.60 against one sure at least 0.75 where the average
        is right, or sure at least 0.70 and carrying the average where it is
        wrong, the averaged rows scoring more than the vote and every teacher,
        and the weights leaving the score as it is and the moves the practice
        prints visible. Beyond that, worked in exact fractions: no printed
        average on a rounding tie, one top to every weighted average, and the
        weights leaving every answer as it is."""
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        stored = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))
        self.assertEqual(len(inputs), 2)
        self.assertEqual(stored, [derive_trace(data["labels"], data["teachers"], data["weights"], data["tickets"]) for data in inputs])

        def tie(value):
            doubled = value * 200
            return doubled.denominator == 1 and doubled.numerator % 2 == 1

        def one_top(values):
            return sorted(values)[-1] != sorted(values)[-2]

        def kind(record, teachers):
            wrong = [label for label in record["tops"] if label != record["gold"]]
            if not wrong:
                return "agree"
            if len(wrong) == 1:
                return "alone"
            if len(set(wrong)) > 1:
                return "split"
            return "rescued" if record["top"] == record["gold"] else "shared"

        for data, trace in zip(inputs, stored):
            labels, teachers, weights = data["labels"], data["teachers"], data["weights"]
            self.assertEqual((len(labels), len(teachers)), (3, 3))
            self.assertTrue(2 <= len(data["tickets"]) <= 6)
            self.assertTrue(all(len(label) <= 9 for label in labels) and all(len(name) <= 6 for name in teachers))
            self.assertTrue(weights[0] > 1 and all(weight == 1 for weight in weights[1:]))
            self.assertLessEqual(6.3 * len("practice: weights " + " ".join(str(weight) for weight in weights)), 162)
            for ticket, record in zip(data["tickets"], trace["tickets"]):
                self.assertLessEqual(len(ticket["id"]), 5)
                rows, gold = ticket["teachers"], ticket["gold"]
                for row in rows:
                    self.assertEqual(sum(Fraction(str(value)) for value in row), 1)
                    self.assertTrue(one_top(row), f"{ticket['id']}: one top in each row")
                exact, weighted = exact_average(rows), exact_average(rows, weights)
                self.assertFalse(any(tie(value) for value in exact), f"{ticket['id']}: no average on a rounding tie")
                printed = [f"{float(value):.2f}" for value in exact]
                self.assertEqual(printed.count(printed[labels.index(record["top"])]), 1, f"{ticket['id']}: the top prints apart")
                self.assertTrue(one_top(weighted), f"{ticket['id']}: one top in the weighted average")
                self.assertEqual((record["top"], record["weightedTop"]), (exact_top(exact, labels), exact_top(weighted, labels)))
                self.assertEqual(record["weightedTop"], record["top"], "the weights leave every answer as it is")
                wrong = [name for name, label in zip(teachers, record["tops"]) if label != gold]
                self.assertLess(len(wrong), 3, "never every teacher wrong")

                def given(name, label):
                    return Fraction(str(rows[teachers.index(name)][labels.index(label)]))
                if kind(record, teachers) == "alone":
                    self.assertEqual(record["top"], gold, "a lone mistake is outvoted")
                if kind(record, teachers) == "rescued":
                    said = record["tops"][teachers.index(wrong[0])]
                    sure = next(name for name, label in zip(teachers, record["tops"]) if label == gold)
                    self.assertTrue(all(given(name, said) <= Fraction(3, 5) for name in wrong) and given(sure, gold) >= Fraction(3, 4))
                if kind(record, teachers) == "shared":
                    said = record["tops"][teachers.index(wrong[0])]
                    self.assertEqual(record["top"], said)
                    self.assertTrue(all(given(name, said) >= Fraction(7, 10) for name in wrong))
            first = trace["tickets"][0]
            self.assertEqual(set(first["tops"]) | {first["top"]}, {first["gold"]})
            right = trace["right"]
            self.assertTrue(right["average"] > right["vote"] and all(right["average"] > right[name] for name in teachers))
            self.assertEqual(right["weighted"], right["average"])
            helped = next((r for r in trace["tickets"] if kind(r, teachers) == "rescued" and r["tops"][0] == r["gold"]), None)
            hurt = next((r for r in trace["tickets"] if kind(r, teachers) == "alone" and r["tops"][0] != r["gold"]), None)
            for record in (helped, hurt):
                if record:
                    rows = next(ticket["teachers"] for ticket in data["tickets"] if ticket["id"] == record["id"])
                    column = labels.index(record["gold"])
                    self.assertFalse(tie(exact_average(rows, weights)[column]), "no printed weighted average on a rounding tie")
                    self.assertNotEqual(f"{record['averaged'][column]:.2f}", f"{record['weighted'][column]:.2f}", "the practice's move shows")
        # What the further inputs show that the lesson's own cannot. In the lesson teacher a, the one that shipped,
        # rescues the only ticket the vote gets wrong and the average gets right, and every wrong pair agrees. In the
        # second input teacher c rescues a ticket while a is wrong with b, and b and c share a mistake while a is right,
        # so the practice follows only a ticket where a is wrong; in the third the teachers split three ways, one label
        # each, so the vote falls to the earliest label while the average weighs how sure each one is.
        own = derive_trace()
        kinds = [[kind(record, trace["teachers"]) for record in trace["tickets"]] for trace in (own, *stored)]
        self.assertEqual(kinds, [["agree", "alone", "alone", "rescued", "agree", "shared"], ["agree", "rescued", "alone", "shared", "alone"],
                                 ["agree", "split", "alone", "rescued", "agree", "shared"]])
        second, third = stored
        rescue = second["tickets"][1]
        self.assertEqual((rescue["tops"], rescue["vote"], rescue["top"]), (["billing", "billing", "login"], "billing", "login"))
        self.assertEqual((second["tickets"][3]["tops"], second["tickets"][3]["top"]), (["billing", "login", "login"], "login"))
        self.assertEqual(second["right"], {"a": 3, "b": 3, "c": 3, "vote": 3, "average": 4, "weighted": 4})
        split = third["tickets"][1]
        self.assertEqual((split["tops"], split["vote"], split["top"], split["gold"]), (["bug", "feature", "question"], "bug", "question", "question"))
        self.assertEqual(third["right"], {"a": 3, "b": 4, "c": 4, "vote": 3, "average": 5, "weighted": 5})


if __name__ == "__main__":
    unittest.main()
