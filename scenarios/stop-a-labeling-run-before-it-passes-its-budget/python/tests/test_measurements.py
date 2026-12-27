"""The measurement of the rule, on seeded tickets and seeded long documents.

5,000 seeded tickets with a budget of 12 dollars, and 300 seeded long
documents with a budget of 20 (lesson_support.py). The prices are those of
the lesson, 3 dollars for a million tokens that are read and 15 for a
million that are written, and no answer is longer than the limit of 400
tokens. All of it is made up. So the numbers below show what each way of
watching the money does with one budget, and not what any real teacher
costs. Every number was produced by running the lesson's own functions; the
three other ways of watching the money are in lesson_support.py."""
import decimal
import functools
import random
import unittest
import unittest.mock

from lesson_support import RUN, check_after, check_after_groups, documents, orders, read_more_than_counted, tickets, typical_case, whole_file_worst
from spend_cap import practice_answer, solution, starter
from spend_cap.solution import MAX_OUTPUT, PRICE_IN, PRICE_OUT, as_shipped, by_the_rule, cost, dollars, teacher

BUDGET = RUN["budget"]
DOCUMENT_BUDGET = 20000000
# Measured: a look after every group of 1, 4, and 16 calls, on the tickets and then on the long documents (orders over
# the budget of 200, the most, and the mean, in millionths); and the rule with a count of the input that is too low.
PINS = {"after_groups": [[200, "$0.008640", 2884], [200, "$0.025395", 10138], [200, "$0.089520", 40464], [200, "$0.292171", 85734], [200, "$0.845746", 313975], [200, "$2.851996", 1025278]],
        "low_count": [351648, 166, 2, 3076, 0]}


@functools.lru_cache(maxsize=None)
def past(way, rows_name, at_once=0):
    """Over 200 seeded orders of the same rows, by how many millionths each run ended over its budget (under it, when
    the number is negative)."""
    rows, budget, seed = (tickets(), BUDGET, 13750) if rows_name == "tickets" else (documents(), DOCUMENT_BUDGET, 13760)
    typical = sum(row[2] for row in rows) // len(rows)
    out = []
    for order in orders(rows, 200, seed):
        if way == "after":
            spent = check_after(order, budget, cost, teacher)[1]
        elif way == "typical":
            spent = typical_case(order, budget, cost, teacher, typical)[1]
        elif way == "rule":
            spent = by_the_rule(order, budget)[1]
        else:
            spent = {"starter": starter, "answer": practice_answer}[way].run(order, budget, at_once)[1]
        out.append(spent - budget)
    return tuple(out)


class Measurements(unittest.TestCase):
    def test_the_run_is_5000_seeded_tickets_and_a_budget_of_12_dollars(self):
        rows = tickets()
        read, written = sum(row[1] for row in rows), sum(row[2] for row in rows)
        self.assertEqual([RUN, len(rows), rows[0], read, written, sum(1 for row in rows if row[2] == MAX_OUTPUT), max(row[2] for row in rows), dollars(read * PRICE_IN), dollars(written * PRICE_OUT), dollars(cost(read, written))],
                         [{"seed": 13701, "tickets": 5000, "budget": 12000000, "limit": 400}, 5000, ("k0001", 516, 201), 2589672, 1135189, 1154, 400, "$7.769016", "$17.027835", "$24.796851"],
                         "5,000 tickets: 2.6 million tokens to read for 7.77 dollars and 1.1 million to write for 17.03; 1,154 answers reach the limit of 400 tokens, and none is longer")
        self.assertTrue(tickets() is tickets() and tickets(RUN["seed"] + 1)[0] != rows[0], "the same seed gives the same tickets")

    def test_as_shipped_the_run_costs_twice_its_budget(self):
        labels, spent, estimate = as_shipped(tickets(), BUDGET)
        self.assertEqual([dollars(estimate), estimate <= BUDGET, len(labels), dollars(spent), dollars(spent - BUDGET), round(spent / BUDGET, 2)], ["$7.769016", True, 5000, "$24.796851", "$12.796851", 2.07],
                         "the input alone is estimated at 7.77 dollars, under the budget of 12, so the run begins; it labels all 5,000 tickets for 24.80 dollars, 12.80 over the budget")

    def test_with_the_rule_the_run_stops_a_fifth_of_a_cent_under_the_budget(self):
        labels, spent, stopped = by_the_rule(tickets(), BUDGET)
        self.assertEqual([len(labels), dollars(spent), dollars(BUDGET - spent), stopped, spent <= BUDGET], [2410, "$11.997894", "$0.002106", "k2411", True],
                         "with the rule 2,410 tickets are labeled for 11.997894 dollars, and the run stops before ticket 2,411")

    def test_what_shipped_is_all_or_nothing_and_the_rule_spends_what_it_is_given(self):
        got = []
        for budget in (6000000, 9000000, 12000000, 20000000, 30000000):
            labels, spent, estimate = as_shipped(tickets(), budget)
            ruled, paid, stopped = by_the_rule(tickets(), budget)
            got.append([len(labels), dollars(spent), len(ruled), dollars(paid), stopped])
        self.assertEqual(got, [[0, "$0.000000", 1208, "$5.994471", "k1209"], [5000, "$24.796851", 1808, "$8.996304", "k1809"], [5000, "$24.796851", 2410, "$11.997894", "k2411"],
                               [5000, "$24.796851", 4036, "$19.996797", "k4037"], [5000, "$24.796851", 5000, "$24.796851", None]],
                         "with 6 dollars the estimate is over the budget and what shipped labels nothing, where the rule labels 1,208 tickets; with 9, 12, or 20 dollars what shipped spends 24.80; with 30 both label everything")

    def test_a_look_after_every_call_passes_the_budget_every_time_by_under_a_cent(self):
        labels, spent = check_after(tickets(), BUDGET, cost, teacher)
        over = past("after", "tickets")
        self.assertEqual([len(labels), dollars(spent), sum(1 for value in over if value > 0), max(over), min(over)], [2412, "$12.003300", 200, 8640, 21],
                         "a run that looks at the money after every call labels 2,412 tickets for 12.003300 dollars; in 200 orders of the tickets it ends over the budget every time, by 0.000021 to 0.008640 dollars")

    def test_setting_aside_a_typical_answer_passes_the_budget_in_44_orders_of_200(self):
        over = past("typical", "tickets")
        self.assertEqual([sum(row[2] for row in tickets()) // 5000, sum(1 for value in over if value > 0), max(over)], [227, 44, 2325],
                         "with an answer of 227 tokens, the mean, set aside in place of the longest one, the run ends over the budget in 44 of 200 orders, by 0.002325 dollars at the most")

    def test_the_rule_never_passes_the_budget_and_leaves_half_a_cent(self):
        over = past("rule", "tickets")
        self.assertEqual([sum(1 for value in over if value > 0), -max(over), -min(over), round(-sum(over) / len(over))], [0, 294, 9705, 5130],
                         "with the rule no order of the tickets ends over the budget; between 0.000294 and 0.009705 dollars are left, 0.005130 on average")

    def test_one_estimate_of_the_whole_file_at_the_worst_case_says_no_to_a_run_that_fits_in_part(self):
        estimate, may_begin = whole_file_worst(tickets(), BUDGET, cost, MAX_OUTPUT)
        self.assertEqual([dollars(estimate), may_begin, len(by_the_rule(tickets(), BUDGET)[0])], ["$37.769016", False, 2410],
                         "an estimate of the whole file with the longest answer for every ticket is 37.77 dollars: the run may not begin, though 2,410 tickets fit the budget")

    def test_calls_at_once_pass_the_budget_as_the_practice_file_shipped(self):
        got = []
        for at_once in (4, 16, 64):
            labels, spent, groups = starter.run(tickets(), BUDGET, at_once)
            done, paid, sent = practice_answer.run(tickets(), BUDGET, at_once)
            got.append([len(labels), spent - BUDGET, groups, len(done), dollars(paid), sent])
        self.assertEqual(got, [[2412, 3300, 603, 2410, "$11.997894", 604], [2416, 16650, 151, 2410, "$11.997894", 153], [2432, 97260, 38, 2410, "$11.997894", 41]],
                         "with 4, 16, and 64 calls at once the practice file as shipped ends 0.0033, 0.0167, and 0.0973 dollars over the budget; the answer labels the 2,410 tickets of the rule for the same money, in a few groups more")

    def test_with_long_documents_what_shipped_labels_nothing_and_calls_at_once_pass_the_budget_by_dollars(self):
        rows = documents()
        labels, spent, estimate = as_shipped(rows, DOCUMENT_BUDGET)
        ruled, paid, stopped = by_the_rule(rows, DOCUMENT_BUDGET)
        four, sixteen, answer = past("starter", "documents", 4), past("starter", "documents", 16), past("answer", "documents", 16)
        self.assertEqual([len(rows), rows[0], sum(row[1] for row in rows), max(row[1] for row in rows), dollars(max(cost(row[1], MAX_OUTPUT) for row in rows)), dollars(estimate), len(labels), len(ruled), dollars(paid), stopped,
                          sum(1 for value in four if value > 0), dollars(max(four)), sum(1 for value in sixteen if value > 0), dollars(max(sixteen)), round(sum(max(0, value) for value in sixteen) / 200),
                          sum(1 for value in answer if value > 0), dollars(-min(answer)), round(-sum(answer) / 200)],
                         [300, ("d001", 20159, 266), 14108480, 113006, "$0.345018", "$42.325440", 0, 142, "$19.919151", "d143", 134, "$0.609229", 186, "$2.405368", 837559, 0, "$0.294335", 90978],
                         "300 documents of up to 113,006 tokens, a call of up to 0.35 dollars, and a budget of 20: the estimate of what shipped is 42.33, so it labels nothing, where the rule labels 142. "
                         "With 16 calls at once the practice file as shipped passes the budget in 186 of 200 orders, by up to 2.41 dollars; the answer never does, and leaves 0.09 dollars on average")

    def test_a_look_after_every_group_of_calls_passes_the_budget_by_more_the_more_go_out_at_once(self):
        got = []
        for rows, budget, seed in ((tickets(), BUDGET, 13750), (documents(), DOCUMENT_BUDGET, 13760)):
            for at_once in (1, 4, 16):
                over = [check_after_groups(order, budget, cost, teacher, at_once)[1] - budget for order in orders(rows, 200, seed)]
                got.append([sum(1 for value in over if value > 0), dollars(max(over)), round(sum(over) / 200)])
        self.assertEqual(got, PINS["after_groups"], "a look at the money after every group of calls ends over the budget in every order; with 16 long documents at once by up to 2.85 dollars of a budget of 20")
        self.assertEqual(check_after_groups(tickets(), BUDGET, cost, teacher, 1), check_after(tickets(), BUDGET, cost, teacher), "with one call at a time it is the look after every call")

    def test_a_count_of_the_input_that_is_too_low_lets_the_rule_pass_the_budget_and_a_margin_holds_it(self):
        rows, share = documents(), 0.05
        real = read_more_than_counted(rows, share, 13790)

        def billed(ticket):
            return f"label of {ticket[0]}", real[ticket[0]], ticket[2]

        plain, padded = [], []
        with unittest.mock.patch.object(solution, "teacher", billed):
            for order in orders(rows, 200, 13760):
                plain.append(by_the_rule(order, DOCUMENT_BUDGET)[1] - DOCUMENT_BUDGET)
                wide = [(name, counted + int(counted * share), tokens_out) for name, counted, tokens_out in order]
                padded.append(by_the_rule(wide, DOCUMENT_BUDGET)[1] - DOCUMENT_BUDGET)
        self.assertEqual(solution.teacher(("x", 5, 7)), ("label of x", 5, 7), "the teacher of the lesson is back in its place")
        self.assertEqual([sum(real[row[0]] - row[1] for row in rows), sum(1 for row in rows if cost(real[row[0]], row[2]) > cost(row[1], MAX_OUTPUT)),
                          sum(1 for value in plain if value > 0), max(plain), sum(1 for value in padded if value > 0)], PINS["low_count"],
                         "when a call reads up to 5 percent more tokens than were counted before it, a made-up size, the worst case is too low for many calls, and the rule ends over a budget of 20 dollars in 2 of 200 orders, by a "
                         "third of a cent at the most; with 5 percent added to every count, in none")

    def test_other_seeded_runs_tell_the_same_story(self):
        got = []
        for seed in (13702, 13703):
            labels, spent, estimate = as_shipped(tickets(seed), BUDGET)
            ruled, paid, stopped = by_the_rule(tickets(seed), BUDGET)
            got.append([dollars(estimate), dollars(spent), len(ruled), dollars(paid)])
        self.assertEqual(got, [["$7.935885", "$24.930750", 2392, "$11.995890"], ["$7.743444", "$24.529989", 2441, "$11.993883"]])


class SeededProperties(unittest.TestCase):
    """The functions of the lesson against ones made another way, on seeded input."""

    def test_the_rule_labels_the_longest_beginning_that_the_worst_cases_allow(self):
        rng = random.Random(1371)
        rows = tickets()
        for round_ in range(200):
            some = [rows[int(rng.random() * len(rows))] for _ in range(int(rng.random() * 40))]
            budget = int(rng.random() * 200000)
            labels, spent, stopped = by_the_rule(some, budget)
            count, total = 0, 0
            while count < len(some) and total + some[count][1] * PRICE_IN + MAX_OUTPUT * PRICE_OUT <= budget:
                total += some[count][1] * PRICE_IN + some[count][2] * PRICE_OUT
                count += 1
            self.assertEqual([labels, spent, stopped], [[f"label of {row[0]}" for row in some[:count]], total, some[count][0] if count < len(some) else None], f"round {round_}")
            self.assertTrue(spent <= budget)

    def test_the_practice_answer_never_passes_a_budget_and_is_the_rule_with_one_call_at_a_time(self):
        rng = random.Random(1372)
        rows = tickets()
        for round_ in range(200):
            some = [rows[int(rng.random() * len(rows))] for _ in range(int(rng.random() * 60))]
            budget, at_once = int(rng.random() * 300000), 1 + int(rng.random() * 12)
            labels, spent, groups = practice_answer.run(some, budget, at_once)
            self.assertTrue(spent <= budget and labels == [f"label of {row[0]}" for row in some[:len(labels)]] and groups <= len(labels) <= groups * at_once, f"round {round_}")
            self.assertEqual(practice_answer.run(some, budget, 1)[:2], by_the_rule(some, budget)[:2], f"round {round_}")
            self.assertEqual(starter.run(some, budget, 1), practice_answer.run(some, budget, 1), "with one call at a time nothing is on its way, and the practice file as shipped is right")

    def test_dollars_is_the_amount_divided_by_a_million_to_six_places(self):
        rng = random.Random(1373)
        for round_ in range(300):
            amount = int(rng.random() * 10 ** int(1 + rng.random() * 11))
            self.assertEqual(dollars(amount), f"${decimal.Decimal(amount) / 1000000:.6f}", f"round {round_}: {amount}")


if __name__ == "__main__":
    unittest.main()
