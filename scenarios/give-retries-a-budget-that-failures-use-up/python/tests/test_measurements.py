"""The measurement of the rule, in a seeded backend with a queue.

Five minutes in ticks of a tenth of a second (lesson_support.py). About 80
requests a second come in; the backend serves 100 calls a second from one
queue, and 30 a second for half a minute. The gateway gives up on a call
after a second, and the call stays in the queue. A served call fails by
chance 1 time in 100. All of it is made up. So the numbers below show what
retries do to one backend that was slow for half a minute, and not how any
real backend behaves. The budget in every run is the lesson's own settle
and may_retry."""
import functools
import random
import unittest
import unittest.mock

from lesson_support import RUN, recovered, storm
from retry_budget import solution
from retry_budget.solution import MAX_TOKENS, may_retry, settle

# Measured, for one run: the calls that were sent, the requests that were answered, the requests that failed, the
# queue at the end of the slow half minute and at the end of the run, the calls and the answers of the last minute,
# and the second from which the backend was well again (None when it never was).
PINS = {
    # with these: the calls a second of the last minute, the most answers in a second after second 150, and the calls, answers, and failures of the first minute
    "as shipped": [[62802, 4890, 19129, 6034, 36018, 14608, 0, None], 243, 0, 4883, 4837, 0],
    # with these: the calls a second of the last minute, the calls of the slow half minute, and the failures of the first and of the last minute
    "the rule": [[24431, 16056, 8207, 1535, 1, 4918, 4865, 164], 82, 2436, 0, 1],
    # with these: the failures of the first and of the last minute
    "no retry": [[24264, 15894, 8369, 1534, 1, 4867, 4814, 164], 46, 52],
    "ten": [24436, 16048, 8215, 1539, 1, 4919, 4866, 164],
    # five minutes without a slow half minute, as shipped, with the rule, and with no retry: calls, answers, failures, and the longest queue
    "well": [[24506, 24262, 0, 6], [24505, 24261, 1, 6], [24264, 24023, 240, 6]],
    # two other seeds, as shipped, with the rule, and with no retry: answers, failures, and the second from which the backend was well
    "seeds": [[[4856, 18977, None], [15764, 8322, 165], [15623, 8463, 165]], [[4824, 18613, None], [15881, 7800, 160], [15724, 7957, 160]]],
}

# Measured: of 100 calls, after how many a retry is allowed, when 20, 30, and 50 of 100 calls fail.
PINS_SHARE = [87, 57, 8]


def always(tokens):
    """What shipped: a failed call may always be tried again."""
    return True


def never(tokens):
    """A gateway that tries nothing again."""
    return False


@functools.lru_cache(maxsize=None)
def run(way, seed=RUN["seed"], slow=RUN["slow"]):
    if way == "as shipped":
        return storm(always, None, 0, seed, slow=slow)
    if way == "no retry":
        return storm(never, None, 0, seed, slow=slow)
    return storm(may_retry, settle, MAX_TOKENS, seed, slow=slow)


def told(result):
    sent, answered, failed, depth = result
    return [sum(sent), sum(answered), sum(failed), depth[RUN["slow"][1] - 1], depth[-1], sum(sent[-60:]), sum(answered[-60:]), recovered(result)]


class Measurements(unittest.TestCase):
    def test_as_shipped_half_a_slow_minute_becomes_an_outage_that_lasts_to_the_end_of_the_run(self):
        sent, answered, failed, depth = run("as shipped")
        self.assertEqual([told(run("as shipped")), round(sum(sent[-60:]) / 60), max(answered[150:]), sum(sent[:60]), sum(answered[:60]), sum(failed[:60])], PINS["as shipped"],
                         "as shipped the backend does not get well again in the run: in the last minute the gateway sends 243 calls a second for about 80 requests a second, and none is answered in time")

    def test_with_the_rule_the_backend_is_well_again_74_seconds_after_the_slow_half_minute(self):
        sent, answered, failed, depth = run("the rule")
        self.assertEqual([told(run("the rule")), round(sum(sent[-60:]) / 60), sum(sent[60:90]), sum(failed[:60]), sum(failed[-60:])], PINS["the rule"],
                         "with the rule the gateway sends about one call for each request, the queue empties, and from second 164 the backend is well")

    def test_without_any_retry_the_backend_is_well_again_as_fast_and_chance_failures_stay(self):
        sent, answered, failed, depth = run("no retry")
        self.assertEqual([told(run("no retry")), sum(failed[:60]), sum(failed[-60:])], PINS["no retry"],
                         "with no retry at all the backend is well again at the same second, and in the first minute 46 requests fail by chance where the rule loses none")

    def test_with_the_numbers_of_the_grpc_example_the_run_is_nearly_the_same(self):
        with unittest.mock.patch.multiple(solution, MAX_TOKENS=10, BACK=0.1):
            result = storm(solution.may_retry, solution.settle, 10, RUN["seed"])
        self.assertEqual(told(result), PINS["ten"], "a budget of 10 tokens that an answered call fills by a tenth gives nearly the same run")
        self.assertEqual([solution.MAX_TOKENS, solution.BACK], [4, 0.5], "the numbers of the lesson are back in their place")

    def test_while_the_backend_is_well_the_rule_gives_up_one_request_and_no_retry_gives_up_240(self):
        got = []
        for way in ("as shipped", "the rule", "no retry"):
            sent, answered, failed, depth = run(way, RUN["seed"], (0, 0))
            got.append([sum(sent), sum(answered), sum(failed), max(depth)])
        self.assertEqual(got, PINS["well"], "in five minutes without a slow half minute, retries turn 240 failures by chance into none as shipped, and into 1 with the rule")

    def test_other_seeded_runs_tell_the_same_story(self):
        got = []
        for seed in (14002, 14003):
            got.append([told(run(way, seed))[1:3] + told(run(way, seed))[-1:] for way in ("as shipped", "the rule", "no retry")])
        self.assertEqual(got, PINS["seeds"])


class SeededProperties(unittest.TestCase):
    """The functions of the lesson against ones made another way, on seeded input."""

    def test_the_budget_stays_in_its_range_and_allows_a_retry_only_over_half(self):
        rng = random.Random(1401)
        for round_ in range(300):
            tokens, plain = MAX_TOKENS, float(MAX_TOKENS)
            for step in range(60):
                answered = rng.random() < 0.6
                tokens = settle(tokens, answered)
                plain = min(4.0, plain + 0.5) if answered else max(0.0, plain - 1.0)
                self.assertEqual([tokens, may_retry(tokens)], [plain, plain > 2.0], f"round {round_}, step {step}")
                self.assertTrue(0 <= tokens <= MAX_TOKENS and tokens * 2 == int(tokens * 2), "the budget is a whole number of half tokens")

    def test_with_a_fifth_of_the_calls_failing_the_budget_holds_and_with_half_it_runs_out(self):
        got = []
        for share in (0.2, 0.3, 0.5):
            rng = random.Random(1402)
            tokens, allowed = MAX_TOKENS, 0
            for step in range(20000):
                tokens = settle(tokens, rng.random() >= share)
                allowed += 1 if may_retry(tokens) else 0
            got.append(round(allowed / 200))
        self.assertEqual(got, PINS_SHARE, "with a fifth of the calls failing a retry is allowed most of the time, and with half of them failing almost never: a failure costs twice what an answer gives back")

    def test_no_request_is_lost_or_counted_twice_in_a_run(self):
        for way in ("as shipped", "the rule", "no retry"):
            sent, answered, failed, depth = run(way)
            self.assertTrue(all(value >= 0 for value in sent + answered + failed + depth))
            self.assertTrue(sum(sent) >= sum(answered) + sum(failed) and sum(answered) + sum(failed) <= sum(run("no retry")[0]), way)


if __name__ == "__main__":
    unittest.main()
