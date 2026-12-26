"""Seeded property checks of the worked example, and the measurement of what
shipped: a thousand requests from an incident in which the model is down for
six attempts in ten, run as shipped, with the shared deadline, with the
practice answer's reserve, and with two other ways to stay inside the
deadline. Every number the lesson page quotes about the incident is pinned
here."""
import random
import unittest

from lesson_support import INCIDENT, incident_requests, random_request, walked
from shared_deadline import practice_answer, solution
from shared_deadline.solution import ATTEMPT_TIMEOUT, DEADLINE, FIRST_WAIT, REQUESTS, in_time, late_work, run_shipped, run_with_deadline


def walk(attempts, deadline=None, timeout=ATTEMPT_TIMEOUT):
    return walked(attempts, timeout, FIRST_WAIT, deadline)


class Properties(unittest.TestCase):
    def test_random_requests_equal_a_request_walked_through_time(self):
        rng = random.Random(3801)
        outcomes = {"answered": 0, "gave up": 0}
        for _ in range(2000):
            attempts, deadline = random_request(rng)
            self.assertEqual(run_shipped(attempts), walk(attempts), attempts)
            run = run_with_deadline(attempts, deadline)
            self.assertEqual(run, walk(attempts, deadline), (attempts, deadline))
            outcomes[run["outcome"]] += 1
        self.assertGreater(min(outcomes.values()), 400, outcomes)

    def test_with_the_deadline_nothing_happens_after_it(self):
        rng = random.Random(3802)
        cut = 0
        for _ in range(2000):
            attempts, deadline = random_request(rng)
            shipped, run = run_shipped(attempts), run_with_deadline(attempts, deadline)
            self.assertLessEqual(run["elapsed"], max(deadline, 0))
            self.assertEqual(late_work(run, deadline), 0)
            for start, end, _ in run["log"]:
                self.assertTrue(start < deadline and end <= deadline and end - start <= ATTEMPT_TIMEOUT)
            self.assertLessEqual(len(run["log"]), len(shipped["log"]))
            self.assertLessEqual(run["elapsed"], shipped["elapsed"])
            cut += run != shipped
        self.assertGreater(cut, 500, "the deadline changes many of these runs")

    def test_an_answer_that_came_in_time_is_the_same_answer_with_the_deadline(self):
        rng = random.Random(3803)
        kept = lost = 0
        for _ in range(2000):
            attempts, deadline = random_request(rng)
            shipped, run = run_shipped(attempts), run_with_deadline(attempts, deadline)
            if in_time(shipped, deadline):
                self.assertEqual(run, shipped, (attempts, deadline))
                kept += 1
            else:
                self.assertEqual(run["outcome"], "gave up", (attempts, deadline))
                lost += shipped["outcome"] == "answered"
        self.assertGreater(kept, 400)
        self.assertGreater(lost, 200, "answers that came too late as shipped are not waited for")

    def test_the_practice_answer_is_the_walk_with_a_shorter_deadline_and_ends_inside_the_whole_one(self):
        rng = random.Random(3804)
        outcomes = {"answered": 0, "fallback": 0}
        for _ in range(2000):
            attempts, deadline = random_request(rng)
            deadline = max(deadline, 50)
            reserve = rng.randrange(0, deadline, 50)
            run = walk(attempts, deadline - reserve)
            want = run if run["outcome"] == "answered" else {"outcome": "fallback", "elapsed": run["elapsed"] + reserve, "log": run["log"]}
            got = practice_answer.run_with_fallback(attempts, deadline, reserve)
            self.assertEqual(got, want, (attempts, deadline, reserve))
            self.assertLessEqual(got["elapsed"], deadline)
            if got["outcome"] == "answered":
                self.assertEqual(run_with_deadline(attempts, deadline), got, "a real answer with the reserve is the same answer without it")
            outcomes[got["outcome"]] += 1
        self.assertGreater(min(outcomes.values()), 400, outcomes)


class WhatShipped(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.requests = incident_requests()
        cls.shipped = [run_shipped(attempts) for attempts in cls.requests]
        cls.shared = [run_with_deadline(attempts, DEADLINE) for attempts in cls.requests]

    def test_the_four_requests_do_6900_ms_of_work_after_the_deadline_as_shipped(self):
        shipped = [run_shipped(attempts) for attempts in REQUESTS.values()]
        shared = [run_with_deadline(attempts, DEADLINE) for attempts in REQUESTS.values()]
        self.assertEqual((sum(late_work(run, DEADLINE) for run in shipped), sum(late_work(run, DEADLINE) for run in shared)), (6900, 0))
        self.assertEqual((sum(in_time(run, DEADLINE) for run in shipped), sum(in_time(run, DEADLINE) for run in shared)), (2, 2))
        self.assertEqual(shipped[2]["elapsed"] - DEADLINE, 2100, "the third request is answered 2,100 ms after its caller has gone")

    def test_the_worst_case_as_shipped_is_every_timeout_and_every_wait_added_up(self):
        self.assertEqual(run_shipped(REQUESTS["down"])["elapsed"], 4 * ATTEMPT_TIMEOUT + FIRST_WAIT + 2 * FIRST_WAIT + 4 * FIRST_WAIT)
        self.assertEqual(run_shipped(REQUESTS["down"])["elapsed"], 9400)
        self.assertGreater(run_shipped(REQUESTS["down"])["elapsed"], 3 * DEADLINE)

    def test_the_incident_has_a_thousand_requests_of_four_attempts(self):
        self.assertEqual((INCIDENT, len(self.requests)), ({"seed": 1901, "requests": 1000}, 1000))
        self.assertTrue(all(len(attempts) == 4 for attempts in self.requests))
        down = sum(needed == 60000 for attempts in self.requests for needed in attempts)
        self.assertTrue(2300 < down < 2500, f"about six attempts in ten meet a model that is down, got {down}")
        for attempts, shipped, shared in zip(self.requests, self.shipped, self.shared):
            self.assertEqual(shipped, walk(attempts))
            self.assertEqual(shared, walk(attempts, DEADLINE))

    def test_in_the_incident_half_of_the_answers_as_shipped_came_too_late(self):
        answered = sum(run["outcome"] == "answered" for run in self.shipped)
        kept = sum(in_time(run, DEADLINE) for run in self.shipped)
        self.assertEqual((answered, kept, answered - kept, len(self.shipped) - answered), (754, 378, 376, 246))
        self.assertEqual(sum(run["outcome"] == "answered" for run in self.shared), 378)
        for shipped, shared in zip(self.shipped, self.shared):
            if in_time(shipped, DEADLINE):
                self.assertEqual(shared, shipped, "every answer that came in time is the same answer with the deadline")

    def test_in_the_incident_the_deadline_removes_a_third_of_the_attempts_and_half_of_the_busy_time(self):
        self.assertEqual((sum(len(run["log"]) for run in self.shipped), sum(len(run["log"]) for run in self.shared)), (2521, 1697))
        self.assertEqual(sum(1 for run in self.shipped for start, _, _ in run["log"] if start >= DEADLINE), 824, "attempts that started when nobody was waiting")
        self.assertEqual((sum(late_work(run, DEADLINE) for run in self.shipped), sum(late_work(run, DEADLINE) for run in self.shared)), (2110750, 0))
        self.assertEqual((sum(run["elapsed"] for run in self.shipped), sum(run["elapsed"] for run in self.shared)), (4990450, 2412100))

    def test_in_the_incident_the_reserve_trades_real_answers_for_fallbacks(self):
        kept = [practice_answer.run_with_fallback(attempts, DEADLINE, practice_answer.RESERVE) for attempts in self.requests]
        self.assertEqual((sum(run["outcome"] == "answered" for run in kept), sum(run["outcome"] == "fallback" for run in kept)), (342, 658))
        self.assertEqual(sum(run["outcome"] == "gave up" for run in self.shared), 622)
        self.assertTrue(all(run["elapsed"] <= DEADLINE for run in kept))

    def test_one_attempt_without_a_retry_answers_fewer_requests_in_time(self):
        single = [run_shipped(attempts[:1]) for attempts in self.requests]
        self.assertTrue(all(run["elapsed"] <= ATTEMPT_TIMEOUT for run in single), "one attempt always ends inside the deadline")
        self.assertEqual(sum(in_time(run, DEADLINE) for run in single), 303)

    def test_four_short_attempts_that_fit_the_deadline_answer_fewest(self):
        short = 400
        self.assertEqual(4 * short + 7 * FIRST_WAIT, DEADLINE, "four attempts of 400 ms and their waits take exactly the deadline")
        solution.ATTEMPT_TIMEOUT = short
        try:
            runs = [run_shipped(attempts) for attempts in self.requests]
            healthy = run_shipped([600, 600, 600, 600])
        finally:
            solution.ATTEMPT_TIMEOUT = ATTEMPT_TIMEOUT
        self.assertEqual(run_shipped([600])["outcome"], "answered", "the setting is restored")
        for attempts, run in zip(self.requests, runs):
            self.assertEqual(run, walk(attempts, timeout=short))
            self.assertLessEqual(run["elapsed"], DEADLINE)
        self.assertEqual(sum(in_time(run, DEADLINE) for run in runs), 113)
        self.assertEqual((healthy["outcome"], healthy["elapsed"], len(healthy["log"])), ("gave up", 3000, 4), "an answer that takes 600 ms never arrives")


if __name__ == "__main__":
    unittest.main()
