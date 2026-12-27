"""Checks of the worked example and the practice variation.

The lesson files are run alone, the way a learner would run them, and what
they print is compared with the fixtures byte for byte. The functions are
checked on the requests of the lesson and on every small case of a grid.
A seeded queue of 3,000 requests in front of four model slots is measured
in test_measurements.py."""
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, rule_another_way, run_alone, run_source_alone, shared_another_way
from trace_support import SHARED, derive_trace
from gone_client import practice_answer, starter
from gone_client.solution import EVERY, REQUESTS, as_shipped, by_the_rule, connected, unread


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_eight_requests_and_four_clients_leave(self):
        self.assertEqual([EVERY, [name for name, length, leaves in REQUESTS], [length for name, length, leaves in REQUESTS], [leaves for name, length, leaves in REQUESTS], sum(length for name, length, leaves in REQUESTS)],
                         [8, ["r1", "r2", "r3", "r4", "r5", "r6", "r7", "r8"], [120, 200, 80, 160, 240, 60, 180, 100], [None, 30, None, 0, 100, None, 45, None], 1140],
                         "four clients stay; r2, r5, and r7 leave while they read, and r4 left while it waited")

    def test_the_python_constructs_do_what_the_page_says(self):
        sent, seen = 0, []
        while sent < 20:
            if sent % 8 == 0:
                seen.append(sent)
            if sent == 17:
                break
            sent += 1
        leaves, after, nothing = "stays", 30, 0
        if after is not None:
            leaves = str(after)
        self.assertEqual([seen, sent, 0 % 8, 32 % 8, 33 % 8, None is None, nothing is None, None is None or 5 < 3, max(0, 32 - 45), max(0, 200 - 30), leaves, f"{'r2':<8}|{200:>6}|{'30':<7}|{170:>7}|"],
                         [[0, 8, 16], 17, 0, 0, 1, True, False, True, 0, 170, "30", "r2      |   200|30     |    170|"],
                         "the rest after a division by 8 is 0 at every eighth round, and at round 0; break leaves the loop at once; 0 is not None")

    def test_connected_says_whether_the_client_is_still_there(self):
        self.assertEqual([connected(None, 0), connected(None, 10 ** 6), connected(30, 0), connected(30, 29), connected(30, 30), connected(30, 31), connected(0, 0)], [True, True, True, True, False, False, False],
                         "a client that leaves after 30 tokens is there for the first 30 and gone when 30 have gone out; one that left while it waited is gone from the start")

    def test_as_shipped_every_token_whoever_is_there(self):
        self.assertEqual([as_shipped(120, None), as_shipped(200, 30), as_shipped(160, 0), as_shipped(0, None), [as_shipped(length, leaves) for name, length, leaves in REQUESTS]], [120, 200, 160, 0, [120, 200, 80, 160, 240, 60, 180, 100]])

    def test_by_the_rule_stops_at_the_first_look_after_the_client_has_left(self):
        self.assertEqual([by_the_rule(200, 30, 8), by_the_rule(240, 100, 8), by_the_rule(180, 45, 8), by_the_rule(120, None, 8), by_the_rule(200, 32, 8), by_the_rule(200, 33, 8), by_the_rule(100, 150, 8), by_the_rule(100, 97, 8), by_the_rule(100, 96, 8),
                          by_the_rule(200, 30, 1), by_the_rule(50, 10, 64), by_the_rule(0, None, 8), by_the_rule(200, 30, 16)],
                         [32, 104, 48, 120, 32, 40, 100, 100, 96, 30, 50, 0, 32],
                         "a client that leaves after 30 tokens is found gone at the look at 32; one that leaves at a look is found at that look; after the last look nothing stops the answer")
        for length in range(0, 41):
            for leaves in [None] + list(range(0, 46)):
                for every in range(1, 10):
                    self.assertEqual(by_the_rule(length, leaves, every), rule_another_way(length, leaves, every), f"an answer of {length}, a client that leaves after {leaves}, a look every {every}")

    def test_nothing_is_started_for_a_client_that_left_while_it_waited(self):
        self.assertEqual([by_the_rule(160, 0, 8), by_the_rule(160, 1, 8), by_the_rule(160, 0, 1), by_the_rule(5, 0, 8), as_shipped(160, 0)], [0, 8, 0, 0, 160], "the first look comes before the first token: no token for a client that has left, where what shipped makes all 160")

    def test_unread_counts_the_tokens_made_after_the_client_left(self):
        self.assertEqual([unread(200, 30), unread(32, 30), unread(120, None), unread(0, 0), unread(20, 30), unread(160, 0), [unread(by_the_rule(length, leaves, 8), leaves) for name, length, leaves in REQUESTS]], [170, 2, 0, 0, 0, 160, [0, 2, 0, 0, 4, 0, 3, 0]],
                         "never under zero: a client that leaves after an answer is done has read all of it")

    def test_as_shipped_more_than_half_of_the_tokens_are_unread(self):
        made = [as_shipped(length, leaves) for name, length, leaves in REQUESTS]
        lost = [unread(as_shipped(length, leaves), leaves) for name, length, leaves in REQUESTS]
        self.assertEqual([sum(made), lost, sum(lost), sum(made[:-1])], [1140, [0, 170, 0, 160, 140, 0, 135, 0], 605, 1040], "605 of 1,140 tokens were made for a client that had left, and the last request waits for 1,040 tokens of work")

    def test_with_the_rule_fewer_tokens_go_unread_than_lie_between_two_looks(self):
        made = [by_the_rule(length, leaves, EVERY) for name, length, leaves in REQUESTS]
        lost = [unread(by_the_rule(length, leaves, EVERY), leaves) for name, length, leaves in REQUESTS]
        self.assertEqual([made, sum(made), sum(lost), max(lost) < EVERY, sum(made[:-1]), [made[place] for place, (name, length, leaves) in enumerate(REQUESTS) if leaves is None] == [length for name, length, leaves in REQUESTS if leaves is None]],
                         [[120, 32, 80, 0, 104, 60, 48, 100], 544, 9, True, 444, True], "544 tokens, 9 unread; a client that stays gets its whole answer, and the last request waits for 444 tokens of work")

    def test_inputs_are_not_modified(self):
        before = list(REQUESTS)
        for name, length, leaves in REQUESTS:
            as_shipped(length, leaves)
            by_the_rule(length, leaves, EVERY)
        callers = [30, None]
        practice_answer.by_the_rule(200, callers, EVERY)
        self.assertEqual([REQUESTS, callers], [before, [30, None]])


class PracticeVariation(unittest.TestCase):
    # The answer of the practice variation, as text: each wrong version below is this text with one part changed.
    ANSWER = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8").split("# --- answer begins ---\n")[1].split("# --- answer ends ---")[0].rstrip()
    LOOK = '''            someone = False
            for leaves_after in callers:
                if connected(leaves_after, sent):
                    someone = True
            if not someone:
                break
'''

    def edited_starter(self, body):
        """The starter with its by_the_rule replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def by_the_rule(length, callers, every):")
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
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: one caller leaves after 30 tokens and one stays: all 200 tokens; got 32\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual([starter.EVERY, starter.by_the_rule(200, [30, None], 8), starter.by_the_rule(200, [None, 30], 8), [starter.by_the_rule(length, [leaves], 8) for name, length, leaves in REQUESTS] == [by_the_rule(length, leaves, 8) for name, length, leaves in REQUESTS],
                          starter.connected(30, 30)], [EVERY, 32, 200, True, False], "as shipped the practice file looks at the first caller only; with one caller it is the rule of the worked example")
        gone = self.ANSWER.replace(self.LOOK, '''            someone = True
            for leaves_after in callers:
                if not connected(leaves_after, sent):
                    someone = False
            if not someone:
                break
''')
        self.assertEqual(self.first_line_of(gone), "NOT OK: one caller leaves after 30 tokens and one stays: all 200 tokens; got 32", "a version that stops as soon as any caller has left")

    def test_starter_check_catches_a_version_that_looks_at_the_last_caller_only(self):
        body = self.ANSWER.replace(self.LOOK, "            if not connected(callers[-1], sent):\n                break\n")
        self.assertEqual(self.first_line_of(body), "NOT OK: one caller stays and one leaves after 30 tokens: all 200 tokens; got 32")

    def test_starter_check_catches_a_version_that_never_stops_a_shared_call(self):
        body = self.ANSWER.replace("            if not someone:\n", "            if not someone and len(callers) < 2:\n")
        self.assertEqual(self.first_line_of(body), "NOT OK: callers who leave after 30 and after 100 tokens: 104 tokens; got 200")

    def test_starter_check_catches_a_version_that_runs_a_call_nobody_waits_for(self):
        body = self.ANSWER.replace("            if not someone:\n", "            if not someone and callers:\n")
        self.assertEqual(self.first_line_of(body), "NOT OK: a call that nobody waits for is not started; got 200")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def by_the_rule(length, callers, every):
    sent = 0
    while sent < length:
        if sent % every == 0:
            left = 0
            for leaves_after in callers:
                if not connected(leaves_after, sent):
                    left += 1
            if left == len(callers):
                return sent
        sent += 1
    return sent'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_stops_a_shared_call_only_when_the_last_caller_has_left(self):
        shared = practice_answer.by_the_rule
        self.assertEqual([shared(200, [30, None], 8), shared(200, [None, 30], 8), shared(200, [30, 100], 8), shared(200, [100, 30], 8), shared(200, [], 8), shared(200, [30], 8), shared(200, [0, 0, 0], 8), shared(200, [0, 0, 1], 8), shared(200, [30, 31, 32, 33], 8),
                          [shared(length, [leaves], 8) for name, length, leaves in REQUESTS] == [by_the_rule(length, leaves, 8) for name, length, leaves in REQUESTS]],
                         [200, 200, 104, 104, 0, 32, 0, 8, 40, True], "the call ends at the first look after its last caller has left, in whatever order the callers are listed; with one caller it is the rule of the worked example")
        for length in (0, 7, 24, 40):
            for every in (1, 3, 8):
                for one in (None, 0, 5, 16, 50):
                    for other in (None, 0, 9, 24):
                        self.assertEqual(shared(length, [one, other], every), shared_another_way(length, [one, other], every), f"an answer of {length}, callers who leave after {one} and {other}, a look every {every}")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual([answer.count("# --- answer begins ---"), answer.count("# --- answer ends ---")], [1, 1])

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        self.assertEqual(segment(answer, "import sys", "# --- answer begins ---"), segment(source, "import sys", "def by_the_rule(length, callers, every):"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(source, 'if __name__ == "__main__":'))
        self.assertEqual(segment(source, "def connected(leaves_after, sent):", "def by_the_rule(length, callers, every):"), segment(text, "def connected(leaves_after, sent):", "def as_shipped(length, leaves_after):"), "the practice file has the connected of the worked example")
        self.assertIn("        if sent % every == 0 and not connected(callers[0], sent):\n            break\n", source, "as shipped the practice file asks the first caller only")


class AnimationFixtures(unittest.TestCase):
    def test_requests_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "requests.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"every": EVERY, "requests": [[name, length, leaves] for name, length, leaves in REQUESTS], "shared": SHARED})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), trace)
        self.assertEqual([trace["requests"][1], trace["requests"][3]["looks"], trace["requests"][0]["looks"][-3:], [row["ruledStart"] for row in trace["requests"]], trace["made"], trace["unread"], trace["lastStart"], trace["practice"]],
                         [{"name": "r2", "length": 200, "leaves": 30, "shipped": 200, "ruled": 32, "shippedUnread": 170, "ruledUnread": 2, "looks": [0, 8, 16, 24, 32], "shippedStart": 120, "ruledStart": 120}, [0], [96, 104, 112], [0, 120, 152, 232, 232, 336, 396, 444],
                          {"shipped": 1140, "ruled": 544}, {"shipped": 605, "ruled": 9}, {"shipped": 1040, "ruled": 444},
                          {"length": 200, "calls": [{"callers": [30, None], "first": 32, "all": 200}, {"callers": [30, 100], "first": 32, "all": 104}, {"callers": [30], "first": 32, "all": 32}]}])


if __name__ == "__main__":
    unittest.main()
