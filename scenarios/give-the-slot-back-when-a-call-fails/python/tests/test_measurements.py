"""The measurement of the rule, on seeded requests whose calls overlap.

6,000 seeded requests, about 3 a second for 33 minutes, and a gateway with
8 slots (lesson_support.py). A call lasts 0.3 to 1.7 seconds. 39 calls run
out of time, after 3 seconds, 14 lose their connection, and 33 are cancelled
part way, as when a client goes away. All of it is made up. So the numbers
below show what each way of giving a slot back does when calls overlap and
some of them fail, and not how any real gateway is loaded. Every number was
produced by running the lesson's own functions."""
import random
import threading
import unittest

from lesson_support import RUN, all_refused_from, killed_in_try, overlapping, plan, refused_per, tally, world
from slot_back import practice_answer
from slot_back.solution import as_shipped, by_the_rule, serve


def refused_in(outcomes, count):
    return sum(1 for outcome in outcomes[:count] if outcome == "refused")


class Measurements(unittest.TestCase):
    def test_the_run_is_6000_seeded_requests_at_three_a_second(self):
        requests = plan()
        lasts = sorted(lasts for arrive, lasts, fate in requests)
        self.assertEqual([RUN, len(requests), tally(fate for arrive, lasts, fate in requests), requests[0], round(requests[-1][0] / 60, 1), lasts[len(lasts) // 2], lasts[-1]],
                         [{"seed": 13401, "requests": 6000, "rate": 3.0, "limit": 8, "timeouts": 0.006, "resets": 0.002, "cancels": 0.004}, 6000, {"answer": 5914, "cancel": 33, "timeout": 39, "reset": 14}, (0.2742, 0.934, "answer"), 33.3, 1.0154, 3.0],
                         "6,000 requests in 33 minutes; 39 calls run out of time, 14 lose their connection, and 33 are cancelled; half of the calls last a second or less, and none more than 3")
        self.assertTrue(plan() is plan() and plan(RUN["seed"] + 1)[0] != requests[0], "the same seed gives the same requests")

    def test_without_a_limit_twelve_calls_run_at_once(self):
        free = world("rule", 10 ** 9)
        self.assertEqual([tally(free["outcomes"]), free["most"], free["taken"], free["same"]], [{"answered": 5914, "cancelled": 33, "failed": 53}, 12, 0, True],
                         "with no limit nothing is refused, and 12 calls run at once at the most: the load that the 8 slots are there to keep away from the backend")

    def test_with_the_rule_the_limit_holds_and_no_slot_is_lost(self):
        rule = world("rule")
        self.assertEqual([tally(rule["outcomes"]), rule["most"], rule["most_taken"], rule["taken"], rule["same"], refused_per(rule["outcomes"], 500), all_refused_from(rule["outcomes"])],
                         [{"answered": 5864, "refused": 51, "cancelled": 33, "failed": 52}, 8, 8, 0, True, [11, 3, 6, 6, 4, 3, 6, 0, 5, 2, 3, 2], None],
                         "with the rule 51 of 6,000 requests are refused, each of them while 8 calls were running; never more than 8 calls run, the count is the number of running calls at every moment, and it ends at 0")

    def test_as_shipped_every_request_is_refused_from_request_1229_on(self):
        shipped, requests = world("shipped"), plan()
        lost = [place + 1 for place, outcome in enumerate(shipped["outcomes"]) if outcome in ("failed", "cancelled")]
        self.assertEqual([tally(shipped["outcomes"]), shipped["taken"], shipped["same"], all_refused_from(shipped["outcomes"]), round(requests[1228][0] / 60, 1), lost, refused_per(shipped["outcomes"], 500)],
                         [{"answered": 655, "refused": 5337, "cancelled": 3, "failed": 5}, 8, False, 1229, 6.5, [83, 129, 289, 293, 403, 529, 796, 1228], [77, 313, 447, 500, 500, 500, 500, 500, 500, 500, 500, 500]],
                         "as shipped 8 calls that fail or are cancelled cost the 8 slots, the last of them request 1,228; from request 1,229 on, six and a half minutes in, every request is refused, and the count says 8 with no call running")

    def test_the_first_lost_slots_already_cost_requests(self):
        shipped, rule = world("shipped")["outcomes"], world("rule")["outcomes"]
        self.assertEqual([[refused_in(shipped, count), refused_in(rule, count)] for count in (83, 300, 500, 1000, 1228)], [[3, 3], [17, 8], [77, 11], [390, 14], [565, 16]],
                         "up to the first lost slot both refuse the same 3 requests; of the first 500 requests what shipped refuses 77 and the rule 11, of the first 1,000 it is 390 and 14: every lost slot is capacity that is gone")

    def test_except_exception_loses_a_slot_with_every_cancelled_request(self):
        repair, requests = world("except"), plan()
        cancelled = [place + 1 for place, outcome in enumerate(repair["outcomes"]) if outcome == "cancelled"]
        self.assertEqual([tally(repair["outcomes"]), repair["taken"], all_refused_from(repair["outcomes"]), round(requests[2660][0] / 60, 1), cancelled, tally(repair["outcomes"])["failed"]],
                         [{"answered": 1379, "refused": 4601, "cancelled": 8, "failed": 12}, 8, 2661, 14.7, [83, 289, 293, 475, 549, 1149, 1885, 2660], 12],
                         "a repair with except Exception gives the slot back for the 12 calls that fail, and loses it for each of 8 cancelled calls: from request 2,661 on, under 15 minutes in, every request is refused")

    def test_a_slot_taken_inside_try_lets_more_calls_in_than_the_limit(self):
        inside = world("inside")
        self.assertEqual([tally(inside["outcomes"]), inside["taken"], inside["most"], inside["same"]], [{"answered": 5911, "refused": 3, "cancelled": 33, "failed": 53}, -3, 11, False],
                         "with the slot taken inside try, each of 3 refused requests gives back a slot that it never took: the count ends at minus 3, and 11 calls run at once against a limit of 8")

    def test_a_slot_that_expires_brings_lost_slots_back_and_can_let_too_many_calls_in(self):
        short, long = world("expire 2.0"), world("expire 5.0")
        self.assertEqual([[tally(run["outcomes"])["refused"], run["most"], all_refused_from(run["outcomes"])] for run in (short, long)], [[53, 9, None], [69, 8, None]],
                         "slots that expire after 5 seconds, longer than any call: the limit holds, the service never ends, and 69 requests are refused where the rule refuses 51, because each lost slot is missing for 5 seconds. After 2 seconds: 9 calls at once against a limit of 8")

    def test_more_slots_only_put_the_end_off(self):
        many, rule = world("shipped", 32), world("rule", 32)
        self.assertEqual([all_refused_from(many["outcomes"]), many["taken"], tally(many["outcomes"])["refused"], tally(rule["outcomes"]).get("refused", 0), rule["most"]], [2455, 32, 3795, 0, 12],
                         "with 32 slots, where the rule refuses nothing, what shipped refuses every request from request 2,455 on")

    def test_other_seeded_runs_tell_the_same_story(self):
        got = []
        for seed in (13402, 13403):
            rule, shipped = world("rule", RUN["limit"], seed), world("shipped", RUN["limit"], seed)
            got.append([tally(rule["outcomes"])["refused"], rule["taken"], rule["most"], all_refused_from(shipped["outcomes"]), shipped["taken"]])
        self.assertEqual(got, [[39, 0, 8, 669, 8], [63, 0, 8, 1327, 8]])

    def test_the_practice_answer_counts_the_calls_of_the_run_that_ran_out_of_time(self):
        answer, rule, requests = world("answer"), world("rule"), plan()
        timed = sum(1 for (arrive, lasts, fate), outcome in zip(requests, answer["outcomes"]) if fate == "timeout" and outcome == "failed")
        self.assertEqual([answer["timeouts"], timed, rule["timeouts"], answer["outcomes"] == rule["outcomes"], answer["taken"], answer["same"]], [38, 38, 0, True, 0, True],
                         "the practice answer counts 38 timeouts, one for each of the 38 calls that got a slot and ran out of time (the 39th was refused), and changes nothing else")

    def test_finally_does_not_run_in_a_process_that_is_killed(self):
        self.assertEqual(killed_in_try(), ("slot taken\n", ""), "a process that is killed while it waits inside try prints nothing more: its finally never runs")

    def test_the_with_statement_gives_back_on_an_error_as_finally_does(self):
        slots = threading.BoundedSemaphore(1)
        with self.assertRaises(TimeoutError):
            with slots:
                held = slots.acquire(blocking=False)
                raise TimeoutError("late")
        free = slots.acquire(blocking=False)
        self.assertEqual([held, free], [False, True], "inside with the one slot is taken; after an error inside it the slot is free again")


class SeededProperties(unittest.TestCase):
    """The functions of the lesson against counts made another way, and the world against itself."""

    def test_one_after_another_both_versions_do_what_a_plain_count_says(self):
        rng = random.Random(1341)
        for round_ in range(300):
            names = [f"q{place}" for place in range(int(rng.random() * 40))]
            fails = {name: ("timeout" if rng.random() < 0.5 else "reset") for name in names if rng.random() < 0.25}
            limit = int(rng.random() * 6)

            def call(request):
                if fails.get(request) == "timeout":
                    raise TimeoutError(request)
                if fails.get(request) == "reset":
                    raise ConnectionError(request)
                return request

            lost, shipped_log, shipped_taken, rule_log = 0, [], [], []
            for name in names:
                rule_log.append((name, "refused" if limit == 0 else ("failed" if name in fails else "answered")))
                if lost >= limit:
                    shipped_log.append((name, "refused"))
                elif name in fails:
                    lost += 1
                    shipped_log.append((name, "failed"))
                else:
                    shipped_log.append((name, "answered"))
                shipped_taken.append(lost)
            self.assertEqual([serve(as_shipped, names, call, limit), serve(by_the_rule, names, call, limit)], [(shipped_log, shipped_taken), (rule_log, [0] * len(names))], f"round {round_}")

    def test_the_world_is_the_same_every_time(self):
        requests = plan(RUN["seed"], 1500)
        first, again = overlapping(as_shipped, requests, RUN["limit"]), overlapping(as_shipped, requests, RUN["limit"])
        self.assertEqual(first, again)
        self.assertEqual(first["outcomes"], world("shipped")["outcomes"][:1500], "and the first 1,500 requests of the long run are this run")

    def test_in_the_world_no_version_runs_more_calls_than_slots_and_only_the_rule_keeps_the_count_true(self):
        rng = random.Random(1342)
        for round_ in range(12):
            requests = plan(RUN["seed"] + 100 + round_, 400)
            limit = 1 + int(rng.random() * 9)
            rule, shipped, answer = overlapping(by_the_rule, requests, limit), overlapping(as_shipped, requests, limit), overlapping(practice_answer.handle, requests, limit)
            bad = sum(1 for outcome in shipped["outcomes"] if outcome in ("failed", "cancelled"))
            self.assertTrue(rule["most"] <= limit and shipped["most"] <= limit and rule["same"] and rule["taken"] == 0, f"round {round_}")
            self.assertEqual([shipped["taken"], shipped["same"], answer["outcomes"], set(tally(rule["outcomes"])) <= {"answered", "refused", "failed", "cancelled"}], [min(bad, limit), bad == 0, rule["outcomes"], True],
                             f"round {round_}: what shipped ends with one slot lost for every call that failed or was cancelled")


if __name__ == "__main__":
    unittest.main()
