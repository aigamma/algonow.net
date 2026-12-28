"""What the lesson's functions do on six thousand seeded tickets.

The stream is made up (lesson_support.py says how), and the numbers below
were read off a run and are pinned here, so that a change to the lesson's
functions that changes what they do on a longer stream is seen. The tests
call the answer and run functions of solution.py, and the serve function of
the two practice files; nothing is worked out a second way here except the
plain truth of what the two models would answer."""
import random
import unittest

from lesson_support import PRICES, RUN, loaded, measured, truth, world
from shadow_run import practice_answer, solution, starter


def flaky(seed, share):
    """A candidate that fails on a share of its tickets: half of the failures are no answer in time, and half are
    a call that the handler cannot read. Otherwise it is the candidate of the worked example."""
    rng = random.Random(seed)

    def model(order, cents, days):
        draw = rng.random()
        if draw < share / 2:
            raise TimeoutError("the candidate gave no answer in time")
        if draw < share:
            return [("refund",)]
        return solution.candidate(order, cents, days)

    return model


def practice(module, seed=15203, share=0.03):
    """Every tenth ticket of the stream as a request of its own to the serve function of a practice file."""
    orders, stream = world()
    kept = module.candidate
    module.candidate = flaky(seed, share)
    errors, answered, written, noted = {}, 0, {}, 0
    try:
        with loaded(module, orders):
            for number, (order, cents) in enumerate(stream):
                if number % RUN["every"] != 0:
                    continue
                notes, failures = [], []
                try:
                    answered += len(module.serve([(order, cents)], notes, failures))
                except Exception as error:
                    errors[type(error).__name__] = errors.get(type(error).__name__, 0) + 1
                for failed, name in failures:
                    written[name] = written.get(name, 0) + 1
                noted += len(notes)
            paid = len(module.LEDGER)
    finally:
        module.candidate = kept
    return {"errors": errors, "answered": answered, "written": written, "noted": noted, "paid": paid}


class Measurements(unittest.TestCase):
    def test_the_seeded_stream_is_6000_tickets_of_which_every_tenth_is_mirrored(self):
        orders, stream = world()
        days = sorted(orders.values())
        self.assertEqual([RUN, len(stream), len(orders), len({order for order, cents in stream}), days[0], days[len(days) // 2], days[-1], round(sum(days) / len(days), 1), sum(1 for day in days if day <= 30),
                          sum(1 for day in days if 30 < day <= 45), sorted({cents for order, cents in stream}), sum(1 for order, cents in stream if cents > 10000), measured("rule")["mirrored"]],
                         [{"seed": 15201, "tickets": 6000, "every": 10}, 6000, 6000, 6000, 1, 20, 393, 28.5, 3944, 849, PRICES, 1479, 600],
                         "one ticket for each order; 3,944 orders were delivered within 30 days and 849 more within 45; 1,479 tickets ask for more than 100.00")

    def test_as_shipped_the_shadow_pays_349_refunds_on_600_mirrored_tickets(self):
        shipped = measured("shipped")
        self.assertEqual([shipped["payments"], shipped["cents"], shipped["live"], shipped["live cents"], shipped["twice"], shipped["twice cents"], shipped["unasked"], shipped["unasked cents"],
                          shipped["payments"] - shipped["live"], shipped["cents"] - shipped["live cents"], shipped["notes"]],
                         [4293, 30813500, 3944, 29502700, 283, 1051200, 66, 259600, 349, 1310800, 0],
                         "4,293 refunds where the live model made 3,944: 283 orders were paid twice and 66 were paid although the live model had refused, 13,108.00 in all, and nothing was written down")

    def test_with_the_rule_the_ledger_is_that_of_the_live_model_alone(self):
        rule = measured("rule")
        self.assertEqual([rule["payments"], rule["cents"], rule["live"], rule["twice"], rule["unasked"], rule["notes"], rule["both"] + rule["more"]], [3944, 29502700, 3944, 0, 0, 349, 349],
                         "3,944 refunds, all by the live model; and the 349 calls that the shadow paid as shipped are 349 notes")

    def test_the_notes_tell_how_often_the_candidate_would_answer_differently(self):
        rule = measured("rule")
        differ = rule["more"] + rule["fewer"]
        self.assertEqual([rule["both"], rule["more"], rule["more cents"], rule["fewer"], rule["fewer cents"], rule["neither"], differ, round(100 * differ / rule["mirrored"], 1), truth(), round(100 * truth() / RUN["tickets"], 1)],
                         [283, 66, 259600, 90, 1629000, 161, 156, 26.0, 1604, 26.7],
                         "of 600 mirrored tickets the candidate would refund 66 that the live model refused, 2,596.00, and would not refund 90 that it paid, 16,290.00: 26.0% answered differently, where over all 6,000 tickets it is 26.7%")

    def test_a_shadow_costs_a_second_model_call_and_a_second_look_up_for_every_mirrored_ticket(self):
        shipped, rule = measured("shipped"), measured("rule")
        self.assertEqual([shipped["models"], shipped["lookups"], rule["models"], rule["lookups"], measured("rule", every=1)["models"], measured("rule", every=1)["lookups"]], [6600, 6600, 6600, 6600, 12000, 12000],
                         "the reads of a shadow run are run: 6,600 look-ups for 6,000 tickets, as many with the rule as without it")

    def test_mirroring_every_ticket_as_shipped_pays_3618_refunds_that_should_not_be_paid(self):
        shipped, rule = measured("shipped", every=1), measured("rule", every=1)
        self.assertEqual([shipped["twice"], shipped["twice cents"], shipped["unasked"], shipped["unasked cents"], shipped["cents"] - shipped["live cents"], rule["payments"], rule["notes"], rule["more"] + rule["fewer"], truth()],
                         [2979, 11318200, 639, 2443400, 13761600, 3944, 3618, 1604, 1604],
                         "2,979 orders twice and 639 unasked, 137,616.00; with the rule nothing of it is paid, and the notes hold all 1,604 tickets that the two models answer differently")

    def test_a_candidate_that_fails_on_22_of_600_tickets_fails_22_customers_as_the_practice_file_ships(self):
        shipped, answer = practice(starter), practice(practice_answer)
        self.assertEqual([shipped["errors"], shipped["answered"], shipped["written"], shipped["paid"], answer["errors"], answer["answered"], answer["written"], answer["paid"], answer["noted"], shipped["noted"]],
                         [{"TimeoutError": 11, "ValueError": 11}, 578, {}, 373, {}, 600, {"TimeoutError": 11, "ValueError": 11}, 373, 339, 339],
                         "as the file ships 22 requests end with an error of a model that answers no customer, after the live model had answered and 373 refunds were paid; with a try of its own every request is answered and 22 failures are written down")

    def test_another_seed_tells_the_same_story(self):
        shipped, rule = measured("shipped", seed=15202), measured("rule", seed=15202)
        other, other_answer = practice(starter, seed=15204), practice(practice_answer, seed=15204)
        self.assertEqual([shipped["twice"], shipped["unasked"], shipped["cents"] - shipped["live cents"], rule["payments"], rule["live"], rule["notes"], rule["more"] + rule["fewer"], truth(15202), other["errors"], other_answer["errors"], other_answer["written"]],
                         [299, 58, 1261100, 3962, 3962, 357, 161, 1558, {"TimeoutError": 15, "ValueError": 7}, {}, {"TimeoutError": 15, "ValueError": 7}])


if __name__ == "__main__":
    unittest.main()
