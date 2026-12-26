"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every count of calls and every
answer is compared with the same found another way, one prompt at a time
(lesson_support.py). The seeded property checks and the measurement of what
shipped live beside this file in test_measurements.py."""
import copy
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, by_prompt, expected, run_alone, run_source_alone
from single_flight import practice_answer, starter
from single_flight.solution import DURATION, REQUESTS, serve, serve_shipped, waited

SHIPPED = [("call", 3.0), ("call", 3.2), ("call", 3.5), ("call", 3.9), ("call", 4.1), ("call", 4.4), ("call", 5.0), ("call", 5.6), ("cache", 3.4), ("call", 6.6), ("cache", 4.2), ("cache", 5.0)]
RULE = [("call", 3.0), ("wait", 3.0), ("wait", 3.0), ("call", 3.9), ("wait", 3.0), ("wait", 3.0), ("wait", 3.9), ("wait", 3.0), ("cache", 3.4), ("wait", 3.9), ("cache", 4.2), ("cache", 5.0)]


def rounded(answers):
    return [(how, round(at, 6)) for how, at in answers]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_twelve_requests_for_two_prompts_in_the_order_they_arrive(self):
        arrivals = [arrival for arrival, prompt in REQUESTS]
        self.assertEqual([len(REQUESTS), DURATION, arrivals == sorted(arrivals), len(set(arrivals))], [12, 3.0, True, 12])
        self.assertEqual([sum(1 for arrival, prompt in REQUESTS if prompt == name) for name in ("refund policy", "opening hours")], [8, 4])
        self.assertEqual(sum(1 for arrival, prompt in REQUESTS if prompt == "refund policy" and arrival < DURATION), 6, "six requests for one prompt arrive before its first call is done")
        self.assertEqual([arrivals[0], arrivals[-1]], [0.0, 5.0])

    def test_a_dictionary_remembers_and_zip_walks_two_lists_together(self):
        ready = {}
        self.assertEqual(["refund" in ready, "refund" not in ready], [False, True])
        ready["refund"] = 3.0
        self.assertEqual(["refund" in ready, ready["refund"] <= 3.4, ready["refund"] <= 2.6], [True, True, False])
        pairs = []
        for (arrival, prompt), (how, at) in zip([(0.2, "p")], [("wait", 3.0)]):
            pairs.append((arrival, prompt, how, at))
        self.assertEqual(pairs, [(0.2, "p", "wait", 3.0)], "zip gives one item of each list at a time, and each can be taken apart at once")
        self.assertEqual(list(zip([1, 2, 3], ["a", "b"])), [(1, "a"), (2, "b")], "zip stops with the shorter list")
        self.assertEqual([round(1.1 + 3.0, 1), "call" + ", answered " + str(3.0), f"{'wait':<6}|{0.2:<9}|{17.4:.1f}"], [4.1, "call, answered 3.0", "wait  |0.2      |17.4"])
        calls, answers = serve(REQUESTS[:1], DURATION)
        self.assertEqual([calls, answers], [1, [("call", 3.0)]], "two values come back into two names")

    def test_what_shipped_makes_a_call_for_every_request_that_misses_the_cache(self):
        calls, answers = serve_shipped(REQUESTS, DURATION)
        self.assertEqual([calls, rounded(answers)], [9, SHIPPED])
        self.assertEqual(sum(1 for how, at in answers if how == "call"), calls)
        self.assertEqual(rounded(serve_shipped([(0.0, "p"), (2.9, "p"), (3.0, "p"), (5.8, "p"), (5.95, "p")], 3.0)[1]),
                         [("call", 3.0), ("call", 5.9), ("cache", 3.0), ("cache", 5.8), ("cache", 5.95)], "the answer is in the cache from the end of the first call, and it stays there")
        self.assertEqual(serve_shipped([], 3.0), (0, []))

    def test_the_rule_starts_one_call_for_a_prompt_and_lets_the_others_wait_for_it(self):
        calls, answers = serve(REQUESTS, DURATION)
        self.assertEqual([calls, rounded(answers)], [2, RULE])
        self.assertEqual([sum(1 for how, at in answers if how == kind) for kind in ("call", "wait", "cache")], [2, 7, 3])
        self.assertEqual(rounded(serve([(0.0, "p"), (2.9, "p"), (3.0, "p"), (5.8, "p")], 3.0)[1]), [("call", 3.0), ("wait", 3.0), ("cache", 3.0), ("cache", 5.8)],
                         "a request that arrives at the moment the call is done finds the answer in the cache")
        self.assertEqual(rounded(serve([(0.0, "a"), (0.1, "b"), (0.2, "a"), (0.3, "b")], 1.0)[1]), [("call", 1.0), ("call", 1.1), ("wait", 1.0), ("wait", 1.1)], "each prompt has a call of its own")
        self.assertEqual([serve([], 3.0), serve([(7.0, "p")], 0.5)], [(0, []), (1, [("call", 7.5)])])

    def test_both_ways_agree_with_a_walk_through_one_prompt_at_a_time(self):
        lists = [REQUESTS, [], [(0.0, "p")], [(0.0, "p"), (0.0, "p")], [(0.0, "p"), (3.0, "p"), (3.0, "q"), (6.0, "q"), (6.0, "p")],
                 [(0.0, "a"), (0.5, "b"), (1.0, "a"), (1.5, "b"), (2.0, "c"), (4.0, "a"), (4.4, "c"), (5.1, "c")]]
        for requests in lists:
            for duration in (0.5, 3.0):
                self.assertEqual(serve_shipped(requests, duration), by_prompt(requests, duration, False), (requests, duration))
                self.assertEqual(serve(requests, duration), by_prompt(requests, duration, True), (requests, duration))

    def test_waited_adds_up_the_time_from_arrival_to_answer(self):
        shipped = serve_shipped(REQUESTS, DURATION)[1]
        answers = serve(REQUESTS, DURATION)[1]
        self.assertEqual([round(waited(REQUESTS, shipped), 6), round(waited(REQUESTS, answers), 6), waited([], [])], [27.0, 17.4, 0.0])
        for (arrival, prompt), (how_shipped, at_shipped), (how, at) in zip(REQUESTS, shipped, answers):
            self.assertLessEqual(at, at_shipped + 1e-9, "with the rule no request is answered later than as shipped")
            self.assertGreaterEqual(at, arrival)
        self.assertEqual(round(waited(REQUESTS[7:8], answers[7:8]), 6), 0.4, "the request that arrived at 2.6 waits 0.4 seconds for a call that began at 0.0")

    def test_the_rule_has_its_limits(self):
        calls, answers = serve([(0.0, "p"), (1.0, "p"), (2.0, "p")], 30.0)
        self.assertEqual([calls, answers], [1, [("call", 30.0), ("wait", 30.0), ("wait", 30.0)]], "everybody who waits shares the fate of the one call: when it is slow, all of them are slow")
        self.assertEqual(serve([(0.0, "p"), (100_000.0, "p")], 3.0)[1][1], ("cache", 100_000.0), "an answer never grows old here, which is the practice variation")
        self.assertEqual(serve([(0.0, "Refund policy"), (0.1, "refund policy")], 3.0)[0], 2, "two prompts that differ in one letter are two prompts")

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy(REQUESTS)
        serve(REQUESTS, DURATION)
        serve_shipped(REQUESTS, DURATION)
        first = serve(REQUESTS, DURATION)[1]
        first.append(("changed", 0.0))
        self.assertEqual(len(serve(REQUESTS, DURATION)[1]), 12, "every call builds a new list")
        self.assertEqual(REQUESTS, before)


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its fresh replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def fresh(done, arrival, ttl):")
        end = source.index("def serve(requests, duration, ttl):")
        return source[:start] + body + "\n\n\n" + source[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    def version(self, expression):
        return f"def fresh(done, arrival, ttl):\n    return {expression}"

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: an answer that was done at 3.0 is 67 seconds old at 70.0, which is more than 60.0: not fresh; got True\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual([starter.fresh(3.0, 1e9, 60.0), starter.serve(REQUESTS + starter.LATER, DURATION, starter.TTL)[0]], [True, 2], "as shipped, an answer in the cache is fresh for ever")

    def test_starter_check_catches_a_version_for_which_nothing_is_fresh(self):
        self.assertEqual(self.first_line_of(self.version("False")), "NOT OK: an answer that was done at 3.0 is 37 seconds old at 40.0, which is less than 60.0: fresh; got False")

    def test_starter_check_catches_a_version_that_lets_an_answer_die_at_its_last_second(self):
        self.assertEqual(self.first_line_of(self.version("arrival - done < ttl")), "NOT OK: an answer that is exactly 60.0 seconds old may still be used; got False")

    def test_starter_check_catches_a_version_that_uses_the_constant_and_not_the_value_handed_in(self):
        self.assertEqual(self.first_line_of(self.version("arrival - done <= TTL")), "NOT OK: the time to live is the one that is handed in: after 20 seconds an answer with 10 seconds to live is not fresh; got True")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def fresh(done, arrival, ttl):
    last_moment = done + ttl
    if arrival > last_moment:
        return False
    return True'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_lets_an_answer_be_used_for_its_time_to_live_and_no_longer(self):
        fresh = practice_answer.fresh
        self.assertEqual([practice_answer.REQUESTS, practice_answer.DURATION, practice_answer.TTL, len(practice_answer.LATER)], [REQUESTS, DURATION, 60.0, 6], "the practice has the requests of the worked example")
        self.assertEqual([fresh(3.0, 70.0, 60.0), fresh(3.0, 40.0, 60.0), fresh(3.0, 63.0, 60.0), fresh(50.0, 70.0, 10.0), fresh(3.0, 3.0, 0.0), fresh(3.0, 3.5, 0.0)], [False, True, True, False, True, False])
        requests = REQUESTS + practice_answer.LATER
        calls, answers = practice_answer.serve(requests, DURATION, practice_answer.TTL)
        self.assertEqual([calls, rounded(answers[:12]), rounded(answers[12:])], [5, RULE, [("cache", 61.0), ("cache", 62.5), ("call", 67.3), ("wait", 67.3), ("call", 69.0), ("call", 133.0)]])
        self.assertEqual(practice_answer.serve(requests, DURATION, float("inf")), serve(requests, DURATION), "with a time to live without end it is the worked example")
        for ttl in (0.0, 1.0, 60.0, 1000.0):
            self.assertEqual(practice_answer.serve(requests, DURATION, ttl), by_prompt(requests, DURATION, True, ttl), ttl)
        self.assertEqual([practice_answer.serve(requests, DURATION, ttl)[0] for ttl in (0.0, 1.0, 60.0, 1000.0)], [9, 6, 5, 2], "the shorter an answer lives, the more calls are made")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        first = "import sys"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(source, first, "def fresh(done, arrival, ttl):"))
        self.assertEqual(segment(answer, "def serve(requests, duration, ttl):"), segment(source, "def serve(requests, duration, ttl):"))
        self.assertEqual(segment(source, "DURATION = 3.0", "LATER = ["), segment(text, "DURATION = 3.0", "def serve_shipped("), "the practice has the requests of the worked example")
        self.assertIn('    fresh whatever its age."""\n    return True\n', source)


def derive_trace():
    """Everything the animation shows, from the real functions: every request
    with its arrival, its prompt, and what happens to it both ways and when
    it is answered; the calls and the waiting of each way; and the practice
    variation."""
    shipped_calls, shipped = serve_shipped(REQUESTS, DURATION)
    calls, answers = serve(REQUESTS, DURATION)
    prompts = []
    for arrival, prompt in REQUESTS:
        if prompt not in prompts:
            prompts.append(prompt)
    more = practice_answer.REQUESTS + practice_answer.LATER
    return {
        "duration": DURATION,
        "prompts": prompts,
        "requests": [{"arrival": arrival, "prompt": prompt, "shipped": {"how": shipped[place][0], "at": round(shipped[place][1], 3)}, "rule": {"how": answers[place][0], "at": round(answers[place][1], 3)}}
                     for place, (arrival, prompt) in enumerate(REQUESTS)],
        "shipped": {"calls": shipped_calls, "waited": round(waited(REQUESTS, shipped), 1)},
        "rule": {"calls": calls, "waited": round(waited(REQUESTS, answers), 1), "waits": sum(1 for how, at in answers if how == "wait"), "hits": sum(1 for how, at in answers if how == "cache")},
        "practice": {"requests": len(more), "ttl": practice_answer.TTL, "calls": practice_answer.serve(more, DURATION, practice_answer.TTL)[0], "callsBefore": serve(more, DURATION)[0]},
    }


class AnimationFixtures(unittest.TestCase):
    def test_requests_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "requests.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"duration": DURATION, "requests": [list(request) for request in REQUESTS], "practice": {"ttl": practice_answer.TTL, "later": [list(request) for request in practice_answer.LATER]}})

    def test_expected_trace_is_what_the_solution_does(self):
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), derive_trace())


if __name__ == "__main__":
    unittest.main()
