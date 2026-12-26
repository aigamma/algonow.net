"""Seeded property checks, and the measurement of what shipped.

The properties compare the lesson's two ways of serving with the same found
another way, one prompt at a time (lesson_support.py), on thousands of seeded
lists of requests. The measurement serves a seeded stream of 20,000 requests
in which a few prompts are asked very often, with answers that never grow old
and with answers that live for a minute, and bursts of requests for one new
prompt, and pins what the lesson page reports."""
import collections
import random
import unittest

from lesson_support import STREAM, burst, by_prompt, stream
from single_flight import practice_answer
from single_flight.solution import DURATION, REQUESTS, serve, serve_shipped, waited


def random_requests(rng):
    clock = 0.0
    out = []
    for _ in range(rng.randint(0, 14)):
        clock = round(clock + rng.choice([0.0, 0.1, 0.4, 1.0, 2.5, 6.0]), 1)
        out.append((clock, rng.choice("abc")))
    return out


class Properties(unittest.TestCase):
    def test_random_requests_are_served_as_one_prompt_at_a_time_says(self):
        rng = random.Random(6803)
        calls_shipped = calls_rule = 0
        for _ in range(5_000):
            requests = random_requests(rng)
            duration = rng.choice([0.5, 1.0, 3.0])
            shipped = serve_shipped(requests, duration)
            rule = serve(requests, duration)
            self.assertEqual(shipped, by_prompt(requests, duration, False), (requests, duration))
            self.assertEqual(rule, by_prompt(requests, duration, True), (requests, duration))
            self.assertEqual(rule[0], len({prompt for arrival, prompt in requests}), "one call for each prompt")
            self.assertLessEqual(rule[0], shipped[0])
            for (arrival, prompt), (how_shipped, at_shipped), (how, at) in zip(requests, shipped[1], rule[1]):
                self.assertTrue(arrival <= at <= at_shipped + 1e-9, "answered after it arrived, and no later than as shipped")
            calls_shipped += shipped[0]
            calls_rule += rule[0]
        self.assertEqual([calls_shipped, calls_rule], [16_362, 12_047], "calls in all, over the 5,000 lists")

    def test_answers_that_grow_old_are_served_as_one_prompt_at_a_time_says(self):
        rng = random.Random(6804)
        calls = collections.Counter()
        for _ in range(3_000):
            requests = random_requests(rng)
            duration = rng.choice([0.5, 1.0, 3.0])
            for ttl in (0.0, 2.0, 100.0):
                got = practice_answer.serve(requests, duration, ttl)
                self.assertEqual(got, by_prompt(requests, duration, True, ttl), (requests, duration, ttl))
                calls[ttl] += got[0]
            self.assertTrue(calls[0.0] >= calls[2.0] >= calls[100.0])
        self.assertEqual(dict(calls), {0.0: 15_660, 2.0: 13_481, 100.0: 7_285}, "calls in all, for three times to live")


class Measurement(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.requests = stream()

    def test_the_stream_is_20000_requests_for_1768_prompts(self):
        self.assertEqual(STREAM, {"seed": 6801, "requests": 20000, "prompts": 2000, "each_second": 20.0, "duration": 3.0})
        self.assertEqual([len(self.requests), len({prompt for arrival, prompt in self.requests}), self.requests[-1][0]], [20_000, 1_768, 992.615])
        self.assertEqual(collections.Counter(prompt for arrival, prompt in self.requests).most_common(2), [("prompt 0", 2_460), ("prompt 1", 1_216)], "one prompt is an eighth of all the requests")
        self.assertEqual(stream()[:5], self.requests[:5], "the same seed gives the same stream")

    def test_in_a_steady_stream_the_rule_saves_67_calls_of_1835(self):
        shipped_calls, shipped = serve_shipped(self.requests, STREAM["duration"])
        calls, answers = serve(self.requests, STREAM["duration"])
        self.assertEqual([shipped_calls, calls], [1_835, 1_768])
        self.assertEqual(dict(collections.Counter(how for how, at in answers)), {"call": 1_768, "wait": 67, "cache": 18_165})
        by_prompt_calls = collections.Counter(prompt for (arrival, prompt), (how, at) in zip(self.requests, shipped) if how == "call")
        self.assertEqual(by_prompt_calls.most_common(1), [("prompt 0", 11)], "the prompt that is asked most often gets eleven calls as shipped, for one answer")
        self.assertEqual([round(waited(self.requests, shipped) / 20_000, 3), round(waited(self.requests, answers) / 20_000, 3)], [0.275, 0.27])

    def test_when_answers_live_for_a_minute_every_end_of_life_is_a_small_burst(self):
        shipped_calls, shipped = by_prompt(self.requests, STREAM["duration"], False, 60.0)
        calls, answers = practice_answer.serve(self.requests, STREAM["duration"], 60.0)
        self.assertEqual([shipped_calls, calls, shipped_calls - calls], [7_127, 6_435, 692])
        top = collections.Counter(prompt for (arrival, prompt), (how, at) in zip(self.requests, shipped) if how == "call").most_common(1)
        top_rule = collections.Counter(prompt for (arrival, prompt), (how, at) in zip(self.requests, answers) if how == "call").most_common(1)
        self.assertEqual([top, top_rule], [[("prompt 0", 131)], [("prompt 0", 16)]], "for the prompt that is asked most often: 131 calls without sharing, and 16 with it")

    def test_a_burst_for_one_new_prompt_is_one_call_with_the_rule(self):
        rows = []
        for count, seconds in ((40, 2.0), (200, 4.0), (200, 10.0)):
            requests = burst(6802, count, seconds)
            shipped_calls, shipped = serve_shipped(requests, 3.0)
            calls, answers = serve(requests, 3.0)
            rows.append((shipped_calls, calls, round(waited(requests, shipped) / count, 3), round(waited(requests, answers) / count, 3)))
        self.assertEqual(rows, [(40, 1, 3.0, 2.018), (154, 1, 2.31, 1.08), (59, 1, 0.885, 0.429)])

    def test_the_twelve_requests_of_the_lesson_in_numbers(self):
        shipped_calls, shipped = serve_shipped(REQUESTS, DURATION)
        calls, answers = serve(REQUESTS, DURATION)
        self.assertEqual([shipped_calls, calls, round(waited(REQUESTS, shipped), 1), round(waited(REQUESTS, answers), 1)], [9, 2, 27.0, 17.4])
        self.assertEqual(shipped_calls * DURATION, 27.0, "27 seconds of model time as shipped, where 6 are enough")


if __name__ == "__main__":
    unittest.main()
