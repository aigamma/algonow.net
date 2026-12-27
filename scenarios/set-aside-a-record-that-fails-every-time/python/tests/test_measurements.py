"""The measurement of the rule, on a seeded stream.

5,000 seeded refund tickets (lesson_support.py). 15 have an amount that is
no number and 5 kill the process: these 20 fail every time. A write times
out on 2 tries in 100, and three times the store of rows cannot be reached,
for 6, 14, and 30 tries in a row. The run functions and the supervisor are
the lesson's own; the seeded faults stand in the place of the handle of a
lesson file. All of it is made up. So the numbers below show what a count
of tries does to a stream, and not how often a real stream fails. Every
number was produced by running the lesson's own functions."""
import unittest

from lesson_support import RUN, count_too_late, measure, outcome, played, scripted, stream, world
from set_aside import practice_answer, solution, starter
from set_aside.solution import LIMIT, as_shipped, by_the_rule, supervise


def short(result):
    """Runs, tickets written, good tickets set aside, and tickets that fail every time set aside."""
    return [result["runs"], result["written"], result["good aside"], result["poison aside"]]


class Measurements(unittest.TestCase):
    def test_the_stream_is_5000_seeded_tickets_and_20_fail_every_time(self):
        tickets, kinds, owner = stream()
        poison = [place for place, (name, amount) in enumerate(tickets) if kinds[name] != "good"]
        self.assertEqual([RUN["seed"], len(tickets), list(kinds.values()).count("bad"), list(kinds.values()).count("kill"), tickets[0], poison[0], kinds[tickets[poison[0]][0]], poison[1], kinds[tickets[poison[1]][0]], len(set(owner.values())),
                          sum(1 for name, amount in tickets if amount == "n/a")],
                         [13002, 5000, 15, 5, ("k0001", "41.58"), 321, "bad", 622, "kill", 800, 15],
                         "the first ticket that fails every time stands at place 321 and has an amount that is no number; the first that kills the process stands at place 622")
        self.assertTrue(stream() is stream() and stream(RUN["seed"] + 1)[0][0] != tickets[0], "the same seed gives the same stream")

    def test_as_shipped_the_stream_stops_at_the_first_ticket_that_fails_every_time(self):
        got = [measure(solution, "as_shipped", most=most) for most in (2000, 20000)]
        self.assertEqual([[one["runs"], one["written"], one["place"], one["good aside"], one["poison aside"], one["right"]] for one in got], [[2000, 321, 321, 0, 0, True], [20000, 321, 321, 0, 0, True]],
                         "321 of 5,000 tickets after 2,000 runs, and the same 321 after 20,000: the other 4,679 wait behind one ticket")

    def test_with_the_rule_every_ticket_that_fails_every_time_is_set_aside(self):
        got = measure(solution, "by_the_rule")
        self.assertEqual([short(got), got["place"], got["right"], got["written"] + got["good aside"] + got["poison aside"]], [[204, 4964, 16, 20], 5000, True, 5000],
                         "with at most 3 tries the stream ends after 204 runs: 4,964 tickets written with the right numbers, all 20 that fail every time set aside, and 16 good tickets set aside with them")

    def test_the_good_tickets_that_the_rule_sets_aside_all_met_an_outage(self):
        with_outages, without = measure(solution, "by_the_rule"), measure(solution, "by_the_rule", outages=())
        self.assertEqual([short(with_outages), with_outages["down"], with_outages["met"], short(without), without["down"]], [[204, 4964, 16, 20], 50, 16, [154, 4980, 0, 20], 0],
                         "each of the 16 good tickets had a try while the store was down, and without the three outages no good ticket is set aside: the 16 are what 50 tries against a store that was down cost")
        self.assertEqual([short(measure(solution, "by_the_rule", seed=seed)) for seed in (13001, 13003, 13004)], [[206, 4964, 16, 20], [211, 4965, 15, 20], [224, 4964, 16, 20]], "three other seeded streams give 16, 15, and 16")

    def test_a_low_limit_sets_good_tickets_aside_and_a_high_one_costs_runs(self):
        self.assertEqual([short(measure(solution, "by_the_rule", limit)) for limit in (1, 2, 3, 5, 8)], [[163, 4838, 142, 20], [184, 4952, 28, 20], [204, 4964, 16, 20], [244, 4971, 9, 20], [304, 4976, 4, 20]],
                         "a limit of 1, which sets a ticket aside at its first failure, loses 142 good tickets to the side; every try more for the 20 that fail every time costs 20 runs")
        self.assertEqual([short(measure(solution, "by_the_rule", limit, outages=())) for limit in (1, 2, 3, 5)], [[114, 4887, 93, 20], [134, 4977, 3, 20], [154, 4980, 0, 20], [194, 4980, 0, 20]],
                         "without outages a limit of 1 still sets aside 93 good tickets, each for one timeout that a second try would have got past")
        self.assertEqual([short(measure(solution, "by_the_rule", limit, outages=(), blip=0.0)) for limit in (1, 3)], [[21, 4980, 0, 20], [61, 4980, 0, 20]], "when nothing ever fails by chance a limit of 1 is enough and costs the fewest runs")

    def test_a_count_that_is_written_after_the_failure_never_counts_a_killed_run(self):
        got = [measure(solution, count_too_late(solution), most=most, outages=()) for most in (3000, 30000)]
        self.assertEqual([[one["runs"], one["written"], one["place"], one["poison aside"], one["good aside"]] for one in got], [[3000, 621, 622, 1, 0], [30000, 621, 622, 1, 0]],
                         "a version that counts in an except branch sets aside the ticket with a bad amount at place 321, and then stops for good at place 622, in front of the first ticket that kills the process")

    def test_the_practice_answer_sets_no_good_ticket_aside_in_an_outage(self):
        shipped, answer = measure(starter, "run_once"), measure(practice_answer, "run_once")
        self.assertEqual([short(shipped), short(answer), shipped["down"], answer["down"]], [[204, 4964, 16, 20], [204, 4980, 0, 20], 50, 50], "the same 50 tries meet an outage; counted they set aside 16 good tickets, and not counted none")
        long_shipped, long_answer = measure(starter, "run_once", outages=((1000, 300),)), measure(practice_answer, "run_once", outages=((1000, 300),))
        self.assertEqual([short(long_shipped), short(long_answer)], [[451, 4881, 99, 20], [454, 4980, 0, 20]], "one outage of 300 tries: 99 good tickets set aside as shipped, and none with the answer, for 3 runs more")
        self.assertEqual([short(measure(practice_answer, "run_once", limit)) for limit in (1, 2)], [[164, 4887, 93, 20], [184, 4977, 3, 20]], "the answer does nothing for a limit that is too low: timeouts still set good tickets aside")

    def test_later_tickets_of_a_customer_are_written_while_an_earlier_one_sits_aside(self):
        self.assertEqual([measure(practice_answer, "run_once")["late"], measure(solution, "by_the_rule")["late"], measure(solution, "by_the_rule", 1)["late"], measure(solution, "as_shipped", most=2000)["late"]], [46, 91, 370, 0],
                         "46 later tickets of the same customers are written while one of the 20 sits aside; what shipped writes none out of turn, because it writes nothing behind the ticket")

    def test_no_ticket_is_lost_and_none_is_both_written_and_set_aside(self):
        tickets, kinds, owner = stream()
        for module, run in ((solution, "by_the_rule"), (starter, "run_once"), (practice_answer, "run_once")):
            with played(module):
                store, log = module.supervise(getattr(module, run), list(tickets), world(), 100000)
            # Counts, and no comparison of the 5,000 names themselves: a test that fails must say so at once.
            names, rows, aside = set(name for name, amount in tickets), set(store["rows"]), set(store["aside"])
            self.assertEqual([len(rows) + len(aside), len(names - rows - aside), len(rows & aside)], [5000, 0, 0], run)
            self.assertEqual([all(count == LIMIT for count in store["aside"].values()), all(kinds[name] == "good" for name in store["rows"]), max(store["tries"].values())], [True, True, LIMIT], "nothing is tried more than 3 times, and no ticket that fails every time is written")


class SeededProperties(unittest.TestCase):
    """The functions of the lesson against an outcome worked out without a loop over runs (lesson_support.py), on
    small seeded streams for the lesson's own handle."""

    def test_the_rule_ends_where_a_count_without_a_loop_says(self):
        kills = solution.KILLS
        try:
            for seed in range(400):
                tickets, blips, solution.KILLS = scripted(seed)
                for most in (1, 3, 10, 60):
                    store, log = supervise(by_the_rule, tickets, dict(blips), most)
                    self.assertEqual((store["place"], list(store["rows"]), store["aside"], store["tries"], len(log)), outcome(tickets, blips, solution.KILLS, most, LIMIT), f"seed {seed}, at most {most} runs")
        finally:
            solution.KILLS = kills

    def test_what_shipped_ends_where_a_count_without_a_loop_says(self):
        kills = solution.KILLS
        try:
            for seed in range(400):
                tickets, blips, solution.KILLS = scripted(seed)
                for most in (1, 3, 10, 60):
                    store, log = supervise(as_shipped, tickets, dict(blips), most)
                    self.assertEqual((store["place"], list(store["rows"]), store["aside"], store["tries"], len(log)), outcome(tickets, blips, solution.KILLS, most), f"seed {seed}, at most {most} runs")
        finally:
            solution.KILLS = kills

    def test_no_ticket_is_worked_on_again_after_it_is_written_or_set_aside(self):
        calls = []
        real = solution.handle

        def counting(ticket, blips):
            calls.append(ticket[0])
            return real(ticket, blips)

        solution.handle = counting
        try:
            supervise(by_the_rule, solution.TICKETS, dict(solution.BLIPS), solution.MOST)
            ruled, calls[:] = list(calls), []
            supervise(as_shipped, solution.TICKETS, dict(solution.BLIPS), solution.MOST)
        finally:
            solution.handle = real
        self.assertEqual([ruled, calls], [["t1", "t2", "t3", "t4", "t4", "t5", "t6", "t6", "t6", "t7", "t8", "t9", "t9", "t9", "t10"], ["t1", "t2", "t3", "t4", "t4", "t5", "t6"] + ["t6"] * 8],
                         "the ten tickets of the lesson: 15 calls of the work either way. A run begins at the saved place, and a ticket that is set aside is never tried a fourth time")

    def test_the_practice_answer_is_the_rule_when_the_store_is_never_down(self):
        tickets = list(stream()[0])
        results = []
        for module, run in ((solution, "by_the_rule"), (starter, "run_once"), (practice_answer, "run_once")):
            with played(module):
                store, log = module.supervise(getattr(module, run), tickets, world(outages=()), 100000)
            results.append((store, log))
        # assertTrue, and not assertEqual: a difference between two stores of 5,000 rows must not be printed in full.
        self.assertTrue(results[0] == results[1], "as shipped the practice file is the rule")
        self.assertTrue(results[0] == results[2], "without an outage the answer leaves the same store and the same runs as the rule")
        self.assertEqual([len(results[0][1]), len(results[0][0]["rows"]), len(results[0][0]["aside"])], [154, 4980, 20])


if __name__ == "__main__":
    unittest.main()
