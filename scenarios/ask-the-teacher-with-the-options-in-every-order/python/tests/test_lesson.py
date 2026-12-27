"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: the teacher and both ways of
asking it are compared with ones made another way (lesson_support.py), on the
eight tickets of the lesson and on seeded ones. 2,000 seeded tickets are
measured beside this file, in test_measurements.py."""
import json
import math
import random
import unittest
from unittest import mock

from lesson_support import FIXTURES, PACKAGE, asked_another_way, expected, highest, rule_another_way, run_alone, run_source_alone
from option_order import practice_answer, solution, starter
from option_order.solution import FIRST, LABELS, TICKETS, as_shipped, by_the_rule, softmax, teacher, top

ADDS = [FIRST, 0.0, 0.0, 0.0]
NOTHING = [0.0, 0.0, 0.0, 0.0]


def rounded(shares, places=6):
    return [round(shares[label], places) for label in LABELS]


def seeded_leans(rng):
    return [round(3 * rng.random() - 1, 2) for _ in LABELS]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_four_labels_and_eight_tickets_that_the_teacher_knows(self):
        golds = [gold for name, gold, leans in TICKETS]
        self.assertEqual([LABELS, FIRST, len(TICKETS), [golds.count(label) for label in LABELS], [len(leans) for name, gold, leans in TICKETS] == [4] * 8, [highest(asked_another_way(leans, LABELS, NOTHING)) for name, gold, leans in TICKETS] == golds,
                          [round(leans[LABELS.index(gold)] - leans[0], 1) for name, gold, leans in TICKETS if gold != "billing"]],
                         [["billing", "access", "bug", "other"], 0.8, 8, [2, 2, 2, 2], True, True, [0.5, 1.6, 0.5, 1.7, 0.6, 1.5]],
                         "two tickets for each label, and without a lean to a place the teacher is right about all eight; three tickets lean to their label by less than 0.8 more than to billing")

    def test_the_python_constructs_do_what_the_page_says(self):
        totals = {}
        for label in LABELS:
            totals[label] = 0.0
        totals["bug"] += 0.5
        pairs = []
        for label, share in zip(["bug", "other"], [0.6, 0.4]):
            pairs.append((label, share))
        places = []
        for place, label in enumerate(["bug", "other"]):
            places.append((place, label))
        self.assertEqual([LABELS[1:] + LABELS[:1], LABELS[3:] + LABELS[:3], LABELS[0:] + LABELS[:0], [LABELS[shift:] + LABELS[:shift] for shift in range(4)] == [LABELS[shift:] + LABELS[:shift] for shift in range(4)], totals, pairs, places, LABELS.index("bug"),
                          f"{'t2':<7}|{'access':<9}|{0.452377:.2f}", max([0.2, 1.4, 0.3]), math.exp(0.0)],
                         [["access", "bug", "other", "billing"], ["other", "billing", "access", "bug"], LABELS, True, {"billing": 0.0, "access": 0.0, "bug": 0.5, "other": 0.0}, [("bug", 0.6), ("other", 0.4)], [(0, "bug"), (1, "other")], 2, "t2     |access   |0.45", 1.4, 1.0],
                         "the labels from a place to the end, plus the labels before that place, are the labels turned; a turn by nothing is the list itself")

    def test_softmax_turns_scores_into_shares_that_add_up_to_one(self):
        self.assertEqual([[round(share, 6) for share in softmax([1.0, 2.0, 3.0])], softmax([5.0]), softmax([1000.0, 1000.0]), softmax([0.0, 0.0, 0.0, 0.0]), [round(share, 6) for share in softmax([-1000.0, 0.0])]], [[0.090031, 0.244728, 0.665241], [1.0], [0.5, 0.5], [0.25] * 4, [0.0, 1.0]],
                         "the largest score is taken off before exp, so large scores do no harm")
        rng = random.Random(1251)
        for case in range(200):
            scores = [round(8 * rng.random() - 4, 2) for _ in range(1 + int(rng.random() * 6))]
            whole = math.fsum(math.exp(score) for score in scores)
            for mine, score in zip(softmax(scores), scores):
                self.assertAlmostEqual(mine, math.exp(score) / whole, places=12, msg=f"case {case}")

    def test_the_teacher_adds_to_whatever_stands_first(self):
        leans = TICKETS[1][2]
        self.assertEqual([[round(share, 6) for share in teacher(leans, LABELS)], [round(share, 6) for share in teacher(leans, LABELS[1:] + LABELS[:1])], round(sum(teacher(leans, LABELS)), 12), len(teacher(leans, LABELS[:2]))],
                         [[0.452377, 0.335129, 0.100939, 0.111555], [0.642081, 0.086896, 0.096035, 0.174988], 1.0, 2], "with billing first the teacher gives it 0.45; with access first it gives access 0.64: a share for each place, in the order of the places")
        with mock.patch.object(solution, "FIRST", 0.0):
            fixed, moved = solution.teacher(leans, LABELS), solution.teacher(leans, LABELS[2:] + LABELS[:2])
        self.assertEqual([round(share, 12) for share in moved], [round(share, 12) for share in fixed[2:] + fixed[:2]], "a teacher that favors no place gives a label the same share wherever it stands")
        rng = random.Random(1252)
        for case in range(120):
            leans = seeded_leans(rng)
            order = LABELS[case % 4:] + LABELS[:case % 4]
            other = asked_another_way(leans, order, ADDS)
            for share, label in zip(teacher(leans, order), order):
                self.assertAlmostEqual(share, other[label], places=12, msg=f"case {case}")

    def test_as_shipped_one_ask_in_the_fixed_order(self):
        self.assertEqual([rounded(as_shipped(TICKETS[1][2])), list(as_shipped(TICKETS[1][2])), rounded(as_shipped([0.5, 0.5, 0.5, 0.5])), rounded(as_shipped(TICKETS[0][2]))],
                         [[0.452377, 0.335129, 0.100939, 0.111555], LABELS, [0.425897, 0.191368, 0.191368, 0.191368], [0.75397, 0.075592, 0.102039, 0.068399]], "a ticket that leans to no label gets 0.43 for billing: that is the lean to the first place alone")
        with mock.patch.object(solution, "teacher", wraps=solution.teacher) as asked:
            solution.as_shipped(TICKETS[1][2])
        self.assertEqual([call.args[1] for call in asked.call_args_list], [LABELS], "one ask")

    def test_by_the_rule_one_ask_for_every_rotation_and_every_share_back_to_its_label(self):
        self.assertEqual([rounded(by_the_rule(TICKETS[1][2])), list(by_the_rule(TICKETS[1][2])), rounded(by_the_rule([0.5, 0.5, 0.5, 0.5])), round(sum(by_the_rule(TICKETS[1][2]).values()), 12)], [[0.272195, 0.43449, 0.139603, 0.153712], LABELS, [0.25] * 4, 1.0],
                         "a ticket that leans to no label gets four equal shares")
        with mock.patch.object(solution, "teacher", wraps=solution.teacher) as asked:
            solution.by_the_rule(TICKETS[1][2])
        orders = [call.args[1] for call in asked.call_args_list]
        self.assertEqual([orders, [[order[place] for order in orders] for place in range(4)] == [LABELS[place:] + LABELS[:place] for place in range(4)]],
                         [[["billing", "access", "bug", "other"], ["access", "bug", "other", "billing"], ["bug", "other", "billing", "access"], ["other", "billing", "access", "bug"]], True], "four asks, and at each place every label stands once")
        rng = random.Random(1253)
        for case in range(200):
            leans = seeded_leans(rng)
            mine, other = by_the_rule(leans), rule_another_way(leans, ADDS)
            for label in LABELS:
                self.assertAlmostEqual(mine[label], other[label], places=12, msg=f"case {case}")
            if len(set(leans)) == 4:
                self.assertEqual(sorted(LABELS, key=lambda label: -mine[label]), sorted(LABELS, key=lambda label: -leans[LABELS.index(label)]), f"case {case}: the shares of the rule put the labels in the order in which the teacher leans to them")

    def test_top_is_the_label_with_the_largest_share(self):
        self.assertEqual([top({"billing": 0.1, "access": 0.2, "bug": 0.6, "other": 0.1}), top({"billing": 0.25, "access": 0.25, "bug": 0.25, "other": 0.25}), top({"billing": 0.1, "access": 0.4, "bug": 0.4, "other": 0.1}), top({"billing": 0.0, "access": 0.0, "bug": 0.0, "other": 1.0})],
                         ["bug", "billing", "access", "other"], "of two equal shares the label that comes first in the list")

    def test_as_shipped_billing_is_the_top_label_of_three_tickets_about_something_else(self):
        tops = [top(as_shipped(leans)) for name, gold, leans in TICKETS]
        golds = [gold for name, gold, leans in TICKETS]
        self.assertEqual([tops, sum(1 for mine, gold in zip(tops, golds) if mine == gold), [name for (name, gold, leans), mine in zip(TICKETS, tops) if mine != gold], tops.count("billing"), round(sum(as_shipped(leans)["billing"] for name, gold, leans in TICKETS) / 8, 4)],
                         [["billing", "billing", "bug", "billing", "access", "billing", "billing", "other"], 5, ["t2", "t4", "t6"], 5, 0.4247], "billing is the top label of 5 tickets, where 2 are about billing, and it gets 0.42 of all shares")

    def test_with_the_rule_every_ticket_gets_its_own_label(self):
        tops = [top(by_the_rule(leans)) for name, gold, leans in TICKETS]
        self.assertEqual([tops == [gold for name, gold, leans in TICKETS], tops.count("billing"), round(sum(by_the_rule(leans)["billing"] for name, gold, leans in TICKETS) / 8, 4), [round(by_the_rule(leans)[gold], 2) for name, gold, leans in TICKETS]],
                         [True, 2, 0.2682, [0.56, 0.43, 0.6, 0.43, 0.56, 0.46, 0.41, 0.54]], "8 of 8, and billing gets 0.27 of all shares")

    def test_two_orders_are_not_enough_for_four_options(self):
        back = LABELS[::-1]

        def both_ways(leans):
            ahead, behind = teacher(leans, LABELS), teacher(leans, back)
            return {label: (ahead[LABELS.index(label)] + behind[back.index(label)]) / 2 for label in LABELS}

        close = [1.0, 1.3, 0.1, 0.2]
        self.assertEqual([top(both_ways(close)), top(by_the_rule(close)), rounded(both_ways(close), 3), rounded(by_the_rule(close), 3)], ["billing", "access", [0.384, 0.332, 0.1, 0.184], [0.311, 0.412, 0.132, 0.145]],
                         "a ticket that leans to access by 0.3 more than to billing: asked as given and turned around, billing stands first once and access never, so billing is the top label; with every rotation it is access")
        self.assertEqual([top(both_ways(leans)) for name, gold, leans in TICKETS], [gold for name, gold, leans in TICKETS], "the eight tickets of the lesson happen to come out right with two orders; on 2,000 seeded tickets 260 do not")

    def test_inputs_are_not_modified(self):
        leans, labels = [list(ticket[2]) for ticket in TICKETS], list(LABELS)
        for name, gold, values in TICKETS:
            as_shipped(values)
            by_the_rule(values)
        self.assertEqual([[ticket[2] for ticket in TICKETS], LABELS], [leans, labels])


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its place_shares replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def place_shares(tickets, first):")
        end = source.index("def shown(shares):")
        return source[:start] + body + "\n\n\n" + source[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    LOOP = '''def place_shares(tickets, first):
    totals = [0.0] * len(LABELS)
    for name, gold, leans in tickets:
        for shift in range(len(LABELS)):
            order = LABELS[shift:] + LABELS[:shift]
            shares = teacher(leans, order, first)
            for place in range(len(LABELS)):
                totals[place] += shares[place]
    means = []
    for total in totals:
        means.append(total / (len(tickets) * len(LABELS)))
    return means'''

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: a teacher that favors no place gives every place 0.25; got 0.27, 0.25, 0.25, 0.23\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual([starter.LABELS, starter.TICKETS, [round(share, 6) for share in starter.place_shares(starter.TICKETS, 0.8)], [round(share, 6) for share in starter.teacher(TICKETS[1][2], LABELS, FIRST)], starter.softmax([0.0, 0.0])],
                         [LABELS, TICKETS, [0.424655, 0.195248, 0.19878, 0.181317], [round(share, 6) for share in teacher(TICKETS[1][2], LABELS)], [0.5, 0.5]], "as shipped the practice file asks every ticket once, in the fixed order: the first number is the mean share of billing")

    def test_starter_check_catches_a_version_that_divides_by_the_tickets_alone(self):
        body = self.LOOP.replace("means.append(total / (len(tickets) * len(LABELS)))", "means.append(total / len(tickets))")
        self.assertEqual(self.first_line_of(body), "NOT OK: the shares of the places add up to 1; got 1.59, 0.80, 0.80, 0.80")
        short = self.LOOP.replace("means.append(total / (len(tickets) * len(LABELS)))", "means.append(total / (len(tickets) * (len(LABELS) - 1)))")
        self.assertEqual(self.first_line_of(short), "NOT OK: the shares of the places add up to 1; got 0.53, 0.27, 0.27, 0.27", "a version that divides by one rotation too few is a third too high at every place")

    def test_starter_check_catches_a_version_that_gives_the_shares_back_to_the_labels(self):
        body = self.LOOP.replace("totals[place] += shares[place]", "totals[LABELS.index(order[place])] += shares[place]")
        self.assertEqual(self.first_line_of(body), "NOT OK: a teacher that favors no place gives every place 0.25; got 0.27, 0.25, 0.25, 0.23")

    def test_starter_check_catches_a_version_that_asks_in_two_rotations_only(self):
        body = self.LOOP.replace("for shift in range(len(LABELS)):", "for shift in range(2):").replace("means.append(total / (len(tickets) * len(LABELS)))", "means.append(total / (len(tickets) * 2))")
        self.assertEqual(self.first_line_of(body), "NOT OK: a teacher that favors no place gives every place 0.25; got 0.26, 0.25, 0.24, 0.25")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def place_shares(tickets, first):
    means = []
    for place in range(len(LABELS)):
        total = 0.0
        asks = 0
        for name, gold, leans in tickets:
            order = list(LABELS)
            for turn in range(len(LABELS)):
                total += teacher(leans, order, first)[place]
                asks += 1
                order = order[1:] + order[:1]
        means.append(total / asks)
    return means'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_measures_the_lean_to_a_place_whatever_the_tickets_are_about(self):
        measure = practice_answer.place_shares
        billing = [ticket for ticket in TICKETS if ticket[1] == "billing"]
        self.assertEqual([[round(share, 6) for share in measure(TICKETS, 0.8)], [round(share, 12) for share in measure(TICKETS, 0.0)], [round(share, 12) for share in measure(billing, 0.0)], [round(share, 4) for share in starter.place_shares(billing, 0.0)], [round(share, 4) for share in measure(TICKETS[:1], 0.8)],
                          round(sum(measure(TICKETS, 0.8)), 12)],
                         [[0.397237, 0.201235, 0.200459, 0.201069], [0.25] * 4, [0.25] * 4, [0.4999, 0.2056, 0.1506, 0.144], [0.3875, 0.2073, 0.1983, 0.2069], 1.0],
                         "on the two billing tickets alone, a teacher that favors no place still gets 0.25 for every place; as shipped the first place seems to get 0.50")
        rng = random.Random(1254)
        for case in range(60):
            some = [("x", "?", seeded_leans(rng)) for _ in range(1 + int(rng.random() * 6))]
            flat, lean = measure(some, 0.0), measure(some, 0.5 + rng.random())
            self.assertTrue(max(flat) - min(flat) < 1e-12 and lean[0] == max(lean) and lean[0] > 0.25 and abs(sum(lean) - 1) < 1e-12, f"case {case}: no lean gives four equal shares, and a lean to the first place shows at the first place")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual([answer.count("# --- answer begins ---"), answer.count("# --- answer ends ---")], [1, 1])

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        self.assertEqual(segment(answer, "import math", "# --- answer begins ---"), segment(source, "import math", "def place_shares(tickets, first):"))
        self.assertEqual(segment(answer, "def shown(shares):"), segment(source, "def shown(shares):"))
        self.assertEqual(segment(source, "# Tickets: a name, the gold label,", "def teacher(leans, order, first):"), segment(text, "# Tickets: a name, the gold label,", "def teacher(leans, order):"), "the practice file has the tickets and the softmax of the worked example")
        self.assertIn("        shares = teacher(leans, LABELS, first)\n        for place in range(len(LABELS)):\n            totals[place] += shares[place]\n    means = []\n    for total in totals:\n        means.append(total / len(tickets))\n    return means\n\n\ndef shown", source)


def derive_trace():
    """Everything the animation shows, from the real functions: the labels
    and what the teacher adds to the first place; for every ticket what
    the teacher answers in each rotation, place by place, the shares as
    shipped and with the rule, and the top label of each; the totals; and
    the practice variation."""
    rows = []
    for name, gold, leans in TICKETS:
        shipped, ruled = as_shipped(leans), by_the_rule(leans)
        asks = []
        for shift in range(len(LABELS)):
            order = LABELS[shift:] + LABELS[:shift]
            asks.append({"order": order, "shares": [round(share, 6) for share in teacher(leans, order)]})
        rows.append({"name": name, "gold": gold, "leans": leans, "asks": asks, "shipped": [round(shipped[label], 6) for label in LABELS], "ruled": [round(ruled[label], 6) for label in LABELS], "shippedTop": top(shipped), "ruledTop": top(ruled)})
    count = len(TICKETS)
    return {"labels": LABELS, "first": FIRST, "tickets": rows,
            "right": {"shipped": sum(1 for row in rows if row["shippedTop"] == row["gold"]), "ruled": sum(1 for row in rows if row["ruledTop"] == row["gold"])},
            "firstShare": {"shipped": round(sum(row["shipped"][0] for row in rows) / count, 6), "ruled": round(sum(row["ruled"][0] for row in rows) / count, 6)},
            "practice": {"places": [round(share, 6) for share in practice_answer.place_shares(TICKETS, FIRST)], "fixed": [round(share, 6) for share in starter.place_shares(TICKETS, FIRST)], "flat": [round(share, 6) for share in practice_answer.place_shares(TICKETS, 0.0)]}}


class AnimationFixtures(unittest.TestCase):
    def test_tickets_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "tickets.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"labels": LABELS, "first": FIRST, "tickets": [[name, gold, leans] for name, gold, leans in TICKETS]})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), trace)
        second = trace["tickets"][1]
        self.assertEqual([second["asks"][0], second["asks"][1], second["shipped"], second["ruled"], [row["shippedTop"] for row in trace["tickets"]], [row["ruledTop"] for row in trace["tickets"]] == [row["gold"] for row in trace["tickets"]], trace["right"], trace["firstShare"], trace["practice"]],
                         [{"order": LABELS, "shares": [0.452377, 0.335129, 0.100939, 0.111555]}, {"order": ["access", "bug", "other", "billing"], "shares": [0.642081, 0.086896, 0.096035, 0.174988]}, [0.452377, 0.335129, 0.100939, 0.111555], [0.272195, 0.43449, 0.139603, 0.153712],
                          ["billing", "billing", "bug", "billing", "access", "billing", "billing", "other"], True, {"shipped": 5, "ruled": 8}, {"shipped": 0.424655, "ruled": 0.26818},
                          {"places": [0.397237, 0.201235, 0.200459, 0.201069], "fixed": [0.424655, 0.195248, 0.19878, 0.181317], "flat": [0.25, 0.25, 0.25, 0.25]}])
        self.assertEqual([[f"{label} {share:.2f}" for label, share in zip(ask["order"], ask["shares"])] for ask in second["asks"]] + [[f"{share:.2f}" for share in second["ruled"]]],
                         [["billing 0.45", "access 0.34", "bug 0.10", "other 0.11"], ["access 0.64", "bug 0.09", "other 0.10", "billing 0.17"], ["bug 0.26", "other 0.13", "billing 0.23", "access 0.38"], ["other 0.28", "billing 0.23", "access 0.38", "bug 0.11"],
                          ["0.27", "0.43", "0.14", "0.15"]], "the trace on the page")
        for row in trace["tickets"]:
            back = [0.0, 0.0, 0.0, 0.0]
            for ask in row["asks"]:
                for label, share in zip(ask["order"], ask["shares"]):
                    back[LABELS.index(label)] += share / 4
            for mine, wanted in zip(back, row["ruled"]):
                self.assertAlmostEqual(mine, wanted, places=5, msg=f"{row['name']}: the shares of the rule are the four asks of the trace, each share back at its label, and their mean")


if __name__ == "__main__":
    unittest.main()
