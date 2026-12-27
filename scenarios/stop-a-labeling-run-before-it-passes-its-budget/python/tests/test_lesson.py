"""Checks of the worked example and the practice variation.

The lesson files are run alone, the way a learner would run them, and what
they print is compared with the fixtures byte for byte. The functions are
checked on the eight tickets of the lesson and on small inputs made for one
purpose each. The same functions on 5,000 seeded tickets and 300 seeded
long documents are measured in test_measurements.py."""
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, run_alone, run_source_alone
from trace_support import derive_trace
from spend_cap import practice_answer, starter
from spend_cap.solution import BUDGET, MAX_OUTPUT, PRICE_IN, PRICE_OUT, TICKETS, as_shipped, by_the_rule, cost, dollars, teacher


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_eight_tickets_two_prices_a_limit_and_a_budget(self):
        self.assertEqual([len(TICKETS), PRICE_IN, PRICE_OUT, MAX_OUTPUT, BUDGET, sum(ticket[1] for ticket in TICKETS), sum(ticket[2] for ticket in TICKETS), max(ticket[2] for ticket in TICKETS), [ticket[0] for ticket in TICKETS if ticket[2] == MAX_OUTPUT],
                          PRICE_OUT // PRICE_IN],
                         [8, 3, 15, 400, 20000, 4820, 2260, 400, ["t3"], 5],
                         "eight tickets with 4,820 tokens to read and 2,260 to write; no answer is longer than the limit of 400 tokens, and one reaches it; a token that is written costs five times one that is read")

    def test_the_python_constructs_do_what_the_page_says(self):
        pairs = []
        for name, tokens_in, tokens_out in TICKETS[:2]:
            pairs.append((name, tokens_in + tokens_out))

        def three():
            return ["a"], 2, None

        labels, spent, stopped = three()
        self.assertEqual([1234567 // 1000000, 1234567 % 1000000, f"{650:06d}", pairs, labels, spent, stopped, 1 <= 2 < 3, 3 <= 2 < 5, 0.1 + 0.2 == 0.3, 1 + 2 == 3, TICKETS[3][1], TICKETS[3][0]],
                         [1, 234567, "000650", [("t1", 930), ("t2", 660)], ["a"], 2, None, True, False, False, True, 350, "t4"],
                         "whole division and its remainder take a number of millionths apart, and 06d fills with zeros; a for line takes a tuple apart; a function gives three results; a <= b < c is two comparisons in one; tenths added as decimal fractions are not exact, whole numbers are")

    def test_teacher_gives_a_label_and_the_tokens_that_were_counted(self):
        self.assertEqual([teacher(TICKETS[0]), teacher(("x", 5, 7))], [("label of t1", 620, 310), ("label of x", 5, 7)])

    def test_cost_is_the_input_at_one_price_and_the_output_at_another(self):
        self.assertEqual([cost(620, 310), cost(0, 0), cost(1, 0), cost(0, 1), cost(1000000, 0), cost(0, 1000000), cost(350, MAX_OUTPUT), [cost(ticket[1], ticket[2]) for ticket in TICKETS]],
                         [6510, 0, 3, 15, 3000000, 15000000, 7050, [6510, 4140, 8700, 4650, 7050, 3810, 8280, 5220]], "a million tokens cost 3 dollars to read and 15 to write")

    def test_dollars_writes_millionths_with_whole_numbers_only(self):
        self.assertEqual([dollars(0), dollars(650), dollars(20000), dollars(48360), dollars(1000000), dollars(1234567), dollars(12000000), dollars(999999)],
                         ["$0.000000", "$0.000650", "$0.020000", "$0.048360", "$1.000000", "$1.234567", "$12.000000", "$0.999999"])

    def test_as_shipped_estimates_from_the_input_alone_and_never_looks_again(self):
        labels, spent, estimate = as_shipped(TICKETS, BUDGET)
        self.assertEqual([estimate, 4820 * PRICE_IN, len(labels), spent, spent - BUDGET, 2260 * PRICE_OUT, estimate <= BUDGET, labels[0], labels[-1]], [14460, 14460, 8, 48360, 28360, 33900, True, "label of t1", "label of t8"],
                         "the estimate is the cost of reading, 14,460 millionths, under the budget of 20,000; the run labels all eight tickets for 48,360, because what the teacher writes costs 33,900 more")

    def test_as_shipped_is_all_or_nothing(self):
        self.assertEqual([as_shipped(TICKETS, 14459), as_shipped(TICKETS, 14460)[1:], as_shipped(TICKETS, 10 ** 9)[1:], as_shipped([], 100)], [([], 0, 14460), (48360, 14460), (48360, 14460), ([], 0, 0)],
                         "one millionth under the estimate and no ticket is labeled; at the estimate or over it, every ticket is, whatever that costs")

    def test_by_the_rule_stops_before_the_call_that_could_pass_the_budget(self):
        labels, spent, stopped = by_the_rule(TICKETS, BUDGET)
        self.assertEqual([labels, spent, stopped, BUDGET - spent, cost(TICKETS[3][1], MAX_OUTPUT), spent + cost(TICKETS[3][1], MAX_OUTPUT) > BUDGET, spent + cost(TICKETS[3][1], TICKETS[3][2])],
                         [["label of t1", "label of t2", "label of t3"], 19350, "t4", 650, 7050, True, 24000],
                         "three tickets for 19,350; the call of t4 could cost 7,050, which is more than the 650 that are left, and it would in fact have cost 4,650")

    def test_by_the_rule_never_spends_more_than_any_budget(self):
        before = (-1, -1)
        for budget in range(0, 60001, 150):
            labels, spent, stopped = by_the_rule(TICKETS, budget)
            self.assertTrue(spent <= budget and (len(labels), spent) >= before and (stopped is None) == (len(labels) == len(TICKETS)), f"budget {budget}")
            before = (len(labels), spent)
        self.assertEqual([[len(by_the_rule(TICKETS, budget)[0]), by_the_rule(TICKETS, budget)[1], by_the_rule(TICKETS, budget)[2]] for budget in (0, 7859, 7860, 13949, 13950, 19349, 19350, 26399, 26400, 60000)],
                         [[0, 0, "t1"], [0, 0, "t1"], [1, 6510, "t2"], [1, 6510, "t2"], [2, 10650, "t3"], [2, 10650, "t3"], [3, 19350, "t4"], [3, 19350, "t4"], [4, 24000, "t5"], [8, 48360, None]],
                         "a call is made as soon as the budget covers what is spent and its worst case, to the millionth; with room for everything the run ends with no ticket to name")

    def test_the_worst_case_of_a_call_is_never_less_than_what_it_costs(self):
        for name, tokens_in, tokens_out in TICKETS:
            self.assertTrue(cost(tokens_in, tokens_out) <= cost(tokens_in, MAX_OUTPUT))
        self.assertEqual([cost(900, 400), cost(900, MAX_OUTPUT), [cost(ticket[1], MAX_OUTPUT) for ticket in TICKETS]], [8700, 8700, [7860, 7440, 8700, 7050, 8100, 7560, 8430, 7320]],
                         "an answer of 400 tokens costs exactly its worst case; the worst case is the input and the longest answer")

    def test_the_real_cost_takes_the_place_of_the_worst_case_after_a_call(self):
        kept, labeled = 0, 0
        for ticket in TICKETS:
            if kept + cost(ticket[1], MAX_OUTPUT) > BUDGET:
                break
            kept += cost(ticket[1], MAX_OUTPUT)
            labeled += 1
        self.assertEqual([labeled, kept, len(by_the_rule(TICKETS, BUDGET)[0])], [2, 15300, 3],
                         "a run that keeps every worst case as if it had been spent labels two tickets with this budget, where the rule labels three: what a call did not use is free again")

    def test_by_the_rule_stops_at_the_first_ticket_that_may_not_fit_and_does_not_skip_ahead(self):
        rows = [("a", 100, 100), ("b", 5000, 100), ("c", 100, 100)]
        self.assertEqual([by_the_rule(rows, 14000), cost(100, MAX_OUTPUT), by_the_rule(rows, 14000)[1] + cost(100, MAX_OUTPUT) <= 14000, by_the_rule([], 100)], [(["label of a"], 1800, "b"), 6300, True, ([], 0, None)],
                         "the call of c would have fitted, and the run still stops at b: the tickets that are labeled are the first ones, so the next run can go on where this one stopped")

    def test_inputs_are_not_modified(self):
        tickets = list(TICKETS)
        as_shipped(TICKETS, BUDGET)
        by_the_rule(TICKETS, BUDGET)
        self.assertEqual(TICKETS, tickets)


class PracticeVariation(unittest.TestCase):
    # The answer of the practice variation, as text: each wrong version below is this text with one part changed.
    ANSWER = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8").split("# --- answer begins ---\n")[1].split("# --- answer ends ---")[0].rstrip()

    def edited_starter(self, body):
        """The starter with its run replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def run(tickets, budget, at_once):")
        end = source.index('if __name__ == "__main__":')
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
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: the run spent $0.024000, over its budget of $0.020000\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual([[len(starter.run(starter.TICKETS, starter.BUDGET, at_once)[0]), starter.run(starter.TICKETS, starter.BUDGET, at_once)[1:]] for at_once in (1, 2, 3, 4, 8)],
                         [[3, (19350, 3)], [4, (24000, 2)], [3, (19350, 1)], [4, (24000, 1)], [8, (48360, 1)]],
                         "as shipped, with one call at a time the practice file is the worked example; with four at once each of the four is given the whole budget, and with eight at once every ticket goes out in one group for 48,360")
        got = starter.run(starter.TICKETS, starter.BUDGET, starter.AT_ONCE)
        self.assertEqual([len(got[0]), got[1:]], [4, (24000, 1)], "with the four calls at once of the practice file: four tickets in one group for 24,000")

    def test_starter_check_catches_a_version_that_never_lets_a_promise_go(self):
        body = self.ANSWER.replace("        group, promised = [], 0\n", "        group = []\n").replace("    labels, spent, groups, place = [], 0, 0, 0\n", "    labels, spent, groups, place, promised = [], 0, 0, 0, 0\n")
        self.assertNotEqual(body, self.ANSWER)
        self.assertEqual(self.first_line_of(body), "NOT OK: three tickets fit the budget, in two groups; 2 were labeled in 1", "a promise ends when its call comes back: what the call really cost is counted from then on")

    def test_starter_check_catches_a_version_that_sets_aside_what_a_call_will_really_cost(self):
        body = self.ANSWER.replace("            worst = cost(tickets[place][1], MAX_OUTPUT)\n", "            worst = cost(tickets[place][1], tickets[place][2])\n")
        self.assertNotEqual(body, self.ANSWER)
        self.assertEqual(self.first_line_of(body), "NOT OK: three tickets fit the budget, in two groups; 3 were labeled in 1", "what a call will write is not known before the call")

    def test_starter_check_catches_a_version_that_sends_one_call_at_a_time(self):
        body = self.ANSWER.replace("        while place < len(tickets) and len(group) < at_once:\n", "        while place < len(tickets) and len(group) < 1:\n")
        self.assertNotEqual(body, self.ANSWER)
        self.assertEqual(self.first_line_of(body), "NOT OK: three tickets fit the budget, in two groups; 3 were labeled in 3", "the calls still go out together where the budget has room for them")

    def test_starter_check_catches_a_version_that_sends_two_calls_at_the_most(self):
        body = self.ANSWER.replace("        while place < len(tickets) and len(group) < at_once:\n", "        while place < len(tickets) and len(group) < 2:\n")
        self.assertNotEqual(body, self.ANSWER)
        self.assertEqual(self.first_line_of(body), "NOT OK: with twice the budget four calls go out at once; 6 were labeled in 3 groups", "the number of calls that may go out together is the one that was asked for")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def run(tickets, budget, at_once):
    labels, spent, groups = [], 0, 0
    waiting = list(tickets)
    while waiting:
        room = budget - spent
        group = []
        for ticket in waiting[:at_once]:
            room -= cost(ticket[1], MAX_OUTPUT)
            if room < 0:
                break
            group.append(ticket)
        if len(group) == 0:
            return labels, spent, groups
        waiting = waiting[len(group):]
        groups = groups + 1
        for ticket in group:
            answer = teacher(ticket)
            labels.append(answer[0])
            spent = spent + cost(answer[1], answer[2])
    return labels, spent, groups'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_counts_what_is_promised_to_the_calls_that_are_on_their_way(self):
        module = practice_answer
        tickets, budget = module.TICKETS, module.BUDGET
        self.assertEqual([[len(module.run(tickets, budget, at_once)[0]), module.run(tickets, budget, at_once)[1:]] for at_once in (1, 2, 3, 4, 8)], [[3, (19350, 3)], [3, (19350, 2)], [3, (19350, 2)], [3, (19350, 2)], [3, (19350, 2)]],
                         "the same three tickets for the same money however many calls may go out at once; with two or more at once, t1 and t2 go together and t3 alone")
        self.assertEqual([[len(module.run(tickets, 2 * budget, 4)[0]), module.run(tickets, 2 * budget, 4)[1:]], module.run([], budget, 4), module.run(tickets, 0, 4), module.run(tickets, 7860, 4)[1:], [len(module.run(tickets, 10 ** 9, 3)[0]), module.run(tickets, 10 ** 9, 3)[1:]]],
                         [[6, (34860, 2)], ([], 0, 0), ([], 0, 0), (6510, 1), [8, (48360, 3)]])
        for at_once in (1, 2, 3, 4, 5, 8):
            for amount in range(0, 60001, 450):
                labels, spent, groups = module.run(tickets, amount, at_once)
                self.assertTrue(spent <= amount and labels == [f"label of {ticket[0]}" for ticket in tickets[:len(labels)]], f"{at_once} at once, a budget of {amount}")
            self.assertEqual(module.run(tickets, budget, 1)[:2], by_the_rule(TICKETS, BUDGET)[:2], "with one call at a time the answer is the rule of the worked example")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        self.assertEqual([answer.count("# --- answer begins ---"), answer.count("# --- answer ends ---")], [1, 1])

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        self.assertEqual(segment(answer, "import sys", "# --- answer begins ---"), segment(source, "import sys", "def run(tickets, budget, at_once):"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(source, 'if __name__ == "__main__":'))
        self.assertIn("            if spent + worst > budget:\n", source, "as shipped the practice file does not count the calls that are on their way")
        self.assertEqual([starter.TICKETS, starter.BUDGET, starter.MAX_OUTPUT, starter.PRICE_IN, starter.PRICE_OUT, starter.AT_ONCE, starter.cost(620, 310), starter.dollars(650), starter.teacher(TICKETS[0])],
                         [TICKETS, BUDGET, MAX_OUTPUT, PRICE_IN, PRICE_OUT, 4, cost(620, 310), dollars(650), teacher(TICKETS[0])], "the practice file has the tickets, the prices, the limit, and the budget of the worked example")
        self.assertEqual([practice_answer.TICKETS, practice_answer.BUDGET, practice_answer.AT_ONCE, practice_answer.cost(620, 310), practice_answer.dollars(650)], [TICKETS, BUDGET, 4, 6510, "$0.000650"])


class AnimationFixtures(unittest.TestCase):
    def test_tickets_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "tickets.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"budget": BUDGET, "prices": [PRICE_IN, PRICE_OUT], "limit": MAX_OUTPUT, "tickets": [list(ticket) for ticket in TICKETS], "at_once": starter.AT_ONCE})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), json.loads(json.dumps(trace)))
        self.assertEqual([trace["shipped"], trace["rule"]["labeled"], trace["rule"]["spent"], trace["rule"]["stopped"], trace["rule"]["steps"], trace["rows"][3], trace["practice"]],
                         [{"estimate": 14460, "labeled": 8, "spent": 48360}, 3, 19350, "t4",
                          [{"name": "t1", "before": 0, "set_aside": 7860, "after": 6510}, {"name": "t2", "before": 6510, "set_aside": 13950, "after": 10650}, {"name": "t3", "before": 10650, "set_aside": 19350, "after": 19350}],
                          {"name": "t4", "input": 1050, "cost": 4650, "worst": 7050}, {"at_once": 4, "shipped": {"labeled": 4, "spent": 24000, "groups": 1}, "answer": {"labeled": 3, "spent": 19350, "groups": 2}}])


if __name__ == "__main__":
    unittest.main()
