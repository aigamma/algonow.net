"""Checks of the worked example and the practice variation.

The lesson files are run alone, the way a learner would run them, and what
they print is compared with the fixtures byte for byte. The functions are
checked on the twenty requests of the lesson and on small inputs made for
one purpose each. The same functions in a seeded backend with a queue are
measured in test_measurements.py."""
import json
import unittest
import unittest.mock

from lesson_support import FIXTURES, PACKAGE, expected, run_alone, run_source_alone
from trace_support import derive_trace
from retry_budget import practice_answer, solution, starter
from retry_budget.solution import ATTEMPTS, BACK, DOWN, MAX_TOKENS, ONCE, REQUESTS, as_shipped, backend, by_the_rule, may_retry, settle, summed


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_twenty_requests_an_outage_of_eight_and_two_calls_that_fail_by_chance(self):
        self.assertEqual([len(REQUESTS), len(set(REQUESTS)), DOWN, ONCE, ATTEMPTS, MAX_TOKENS, BACK, [request in REQUESTS for request in DOWN + ONCE] == [True] * 10, REQUESTS.index("r07"), REQUESTS.index("r18")],
                         [20, 20, ["r07", "r08", "r09", "r10", "r11", "r12", "r13", "r14"], ["r03", "r18"], 3, 4, 0.5, True, 6, 17],
                         "twenty requests; the backend is down for eight of them in a row; one call fails by chance before the outage and one after it")

    def test_the_python_constructs_do_what_the_page_says(self):
        seen = []
        number = 0
        while True:
            number += 1
            seen.append(number)
            if number == 3 or not number:
                break
        self.assertEqual([seen, min(4, 4.5), min(4, 3.5), max(0, -1), max(0, 2.5), 4 / 2, 2.5 > 4 / 2, 2 > 4 / 2, "r07" in DOWN, "r01" in DOWN, list(range(1, 3 + 1)), not True, (1, "a")[1], " and ".join(["r03", "r18"]), True or 1 / 0],
                         [[1, 2, 3], 4, 3.5, 0, 2.5, 2.0, True, False, True, False, [1, 2, 3], False, "a", "r03 and r18", True],
                         "while True runs until break; min and max keep a number in a range; a division gives a number with a fraction; in looks for an item in a list; or does not look at its second part when the first is true")

    def test_backend_is_down_for_the_outage_and_fails_once_for_two_requests(self):
        self.assertEqual([backend("r01", 1), backend("r07", 1), backend("r07", 3), backend("r03", 1), backend("r03", 2), backend("r18", 1), backend("r18", 2), backend("x", 1)], [True, False, False, False, True, False, True, True])

    def test_settle_gives_half_a_token_back_and_takes_one_away(self):
        self.assertEqual([settle(4, True), settle(3, True), settle(3.5, True), settle(0, True), settle(4, False), settle(1, False), settle(0.5, False), settle(0, False), settle(2.5, False)], [4, 3.5, 4, 0.5, 3, 0, 0, 0, 1.5],
                         "a call that is answered gives half a token back, never over 4; a call that fails takes one away, never under 0")

    def test_may_retry_only_while_the_budget_is_over_half(self):
        self.assertEqual([may_retry(4), may_retry(3), may_retry(2.5), may_retry(2), may_retry(1.5), may_retry(0)], [True, True, True, False, False, False], "over half of the maximum, and not at half")

    def test_as_shipped_every_request_of_the_outage_is_called_three_times(self):
        calls = as_shipped(REQUESTS)
        self.assertEqual([len(calls), [call for call in calls if call[0] == "r07"], [call for call in calls if call[0] == "r03"], [call for call in calls if call[0] == "r01"], summed(calls), len([call for call in calls if call[1] > 1])],
                         [38, [("r07", 1, False), ("r07", 2, False), ("r07", 3, False)], [("r03", 1, False), ("r03", 2, True)], [("r01", 1, True)],
                          (38, ["r01", "r02", "r03", "r04", "r05", "r06", "r15", "r16", "r17", "r18", "r19", "r20"], 24), 18],
                         "38 calls for 20 requests, 18 of them retries; during the outage the backend gets 24 calls for 8 requests, three times the load, and answers none")

    def test_by_the_rule_sends_one_retry_into_the_outage_and_then_none(self):
        calls = by_the_rule(REQUESTS)
        self.assertEqual([len(calls), [call[3] for call in calls], [call[:3] for call in calls if call[0] in ("r07", "r08")], [call for call in calls if call[0] == "r03"], summed(calls), [call[0] for call in calls if call[1] > 1]],
                         [22, [4, 4, 3, 3.5, 4, 4, 4, 3, 2, 1, 0, 0, 0, 0, 0, 0, 0.5, 1.0, 1.5, 0.5, 1.0, 1.5], [("r07", 1, False), ("r07", 2, False), ("r08", 1, False)], [("r03", 1, False, 3), ("r03", 2, True, 3.5)],
                          (22, ["r01", "r02", "r03", "r04", "r05", "r06", "r15", "r16", "r17", "r19", "r20"], 9), ["r03", "r07"]],
                         "22 calls; the call that fails by chance before the outage is tried again, with the budget at 3; in the outage the budget falls to 2 after two calls, and no retry is sent after that: 9 calls for 8 requests")

    def test_the_budget_comes_back_slowly_and_one_retry_that_would_have_helped_is_not_sent(self):
        calls = by_the_rule(REQUESTS)
        after = [call for call in calls if call[0] in ("r15", "r16", "r17", "r18", "r19", "r20")]
        self.assertEqual([after, backend("r18", 2), [request for request in summed(as_shipped(REQUESTS))[1] if request not in summed(calls)[1]]],
                         [[("r15", 1, True, 0.5), ("r16", 1, True, 1.0), ("r17", 1, True, 1.5), ("r18", 1, False, 0.5), ("r19", 1, True, 1.0), ("r20", 1, True, 1.5)], True, ["r18"]],
                         "after the outage three answered calls bring the budget to 1.5; the call of r18 fails by chance and is not tried again, though a second try would have been answered")

    def test_with_a_backend_that_is_well_both_ways_make_the_same_calls(self):
        well = ["a", "b", "r03", "c", "r18", "d"]
        self.assertEqual([[call[:3] for call in by_the_rule(well)], [call[3] for call in by_the_rule(well)], by_the_rule([]), as_shipped([])],
                         [as_shipped(well), [4, 4, 3, 3.5, 4, 3, 3.5, 4], [], []], "a single failure now and then is tried again as before: the budget is for the time when most calls fail")

    def test_every_call_counts_first_tries_and_retries_alike(self):
        calls = by_the_rule(["r07", "r08", "r09"])
        self.assertEqual([calls, summed(calls)], [[("r07", 1, False, 3), ("r07", 2, False, 2), ("r08", 1, False, 1), ("r09", 1, False, 0)], (4, [], 4)], "the retry of r07 takes a token like its first try")

    def test_with_a_larger_budget_a_request_is_still_tried_three_times_at_the_most(self):
        with unittest.mock.patch.multiple(solution, MAX_TOKENS=10):
            calls = solution.by_the_rule(["r07", "r08", "r09"])
        self.assertEqual([calls, solution.MAX_TOKENS], [[("r07", 1, False, 9), ("r07", 2, False, 8), ("r07", 3, False, 7), ("r08", 1, False, 6), ("r08", 2, False, 5), ("r09", 1, False, 4)], 4],
                         "with 10 tokens the budget allows more retries, and the limit of three tries for one request is what stops the first request; the budget stops the others")

    def test_summed_counts_calls_answered_requests_and_calls_of_the_outage(self):
        self.assertEqual([summed([]), summed([("r01", 1, True), ("r07", 1, False), ("r07", 2, False)]), summed([("r07", 1, False, 3)])], [(0, [], 0), (3, ["r01"], 2), (1, [], 1)])

    def test_inputs_are_not_modified(self):
        requests = list(REQUESTS)
        as_shipped(requests)
        by_the_rule(requests)
        self.assertEqual(requests, REQUESTS)


class PracticeVariation(unittest.TestCase):
    # The answer of the practice variation, as text: each wrong version below is this text with one part changed.
    ANSWER = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8").split("# --- answer begins ---\n")[1].split("# --- answer ends ---")[0].rstrip()

    def edited_starter(self, body):
        """The starter with its run replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def run(requests):")
        end = source.index('if __name__ == "__main__":')
        return source[:start] + body + "\n\n\n" + source[end:]

    def first_line_of(self, body):
        self.assertNotEqual(body, self.ANSWER)
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: a refused request leaves the budget as it is; at r02 it went from 4 to 3\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        calls = starter.run(starter.REQUESTS)
        self.assertEqual([len(calls), [call[0] for call in calls if call[2] == "answered"], [call[3] for call in calls], [call for call in calls if call[0] == "r02"]],
                         [13, ["r01", "r07", "r09", "r10", "r11", "r12"], [4, 3, 2, 1, 0, 0, 0, 0.5, 0, 0.5, 1.0, 1.5, 2.0], [("r02", 1, "refused", 3), ("r02", 2, "refused", 2)]],
                         "as shipped the refused requests use the budget up: the two calls that fail by chance are not tried again, and 6 of the 8 requests that can be answered are")

    def test_starter_check_catches_a_version_in_which_a_refusal_still_takes_a_token(self):
        body = self.ANSWER.replace('            if said != "refused":\n                tokens = settle(tokens, said == "answered")\n', '            tokens = settle(tokens, said == "answered")\n')
        self.assertEqual(self.first_line_of(body), "NOT OK: a refused request leaves the budget as it is; at r02 it went from 4 to 3", "not trying a refused request again is half of the change")

    def test_starter_check_catches_a_version_that_tries_a_refused_request_again(self):
        body = self.ANSWER.replace('if said != "failed" or attempt == ATTEMPTS', 'if said == "answered" or attempt == ATTEMPTS')
        self.assertEqual(self.first_line_of(body), "NOT OK: a refused request is not tried again, and r02 was")

    def test_starter_check_catches_a_version_in_which_a_refusal_gives_a_token_back(self):
        body = self.ANSWER.replace('            if said != "refused":\n                tokens = settle(tokens, said == "answered")\n', '            tokens = settle(tokens, said != "failed")\n')
        self.assertEqual(self.first_line_of(body), "NOT OK: a refused request leaves the budget as it is; at r04 it went from 3.5 to 4", "a refusal says nothing about the backend: it neither takes a token nor gives one back")

    def test_starter_check_catches_a_version_that_tries_nothing_again(self):
        body = self.ANSWER.replace('if said != "failed" or attempt == ATTEMPTS', 'if True or attempt == ATTEMPTS')
        self.assertEqual(self.first_line_of(body), "NOT OK: 6 of the 8 requests that can be answered are answered")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def run(requests):
    calls, tokens = [], MAX_TOKENS
    for request in requests:
        for attempt in range(1, ATTEMPTS + 1):
            said = backend(request, attempt)
            if said == "refused":
                calls.append((request, attempt, said, tokens))
                break
            tokens = settle(tokens, said == "answered")
            calls.append((request, attempt, said, tokens))
            if said == "answered" or not may_retry(tokens):
                break
    return calls'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"), "a for loop with break makes the same calls")

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_sends_a_refused_request_once_and_leaves_the_budget_as_it_is(self):
        module = practice_answer
        calls = module.run(module.REQUESTS)
        self.assertEqual([len(calls), [call[3] for call in calls], [call for call in calls if call[0] in module.REFUSED], [call[0] for call in calls if call[2] == "answered"], [call for call in calls if call[0] == "r08"], module.run([]), module.run(["r02", "r04"])],
                         [14, [4, 4, 3, 3.5, 3.5, 3.5, 3.5, 4, 3, 3.5, 4, 4, 4, 4], [("r02", 1, "refused", 4), ("r04", 1, "refused", 3.5), ("r05", 1, "refused", 3.5), ("r06", 1, "refused", 3.5)],
                          ["r01", "r03", "r07", "r08", "r09", "r10", "r11", "r12"], [("r08", 1, "failed", 3), ("r08", 2, "answered", 3.5)], [], [("r02", 1, "refused", 4), ("r04", 1, "refused", 4)]],
                         "14 calls: each refused request once, with the budget as it was before, and both calls that fail by chance are tried again and answered")
        self.assertEqual([module.backend("r02", 1), module.backend("r02", 3), module.backend("r03", 1), module.backend("r03", 2), module.backend("r01", 1)], ["refused", "refused", "failed", "answered", "answered"])

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        self.assertEqual([answer.count("# --- answer begins ---"), answer.count("# --- answer ends ---")], [1, 1])

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        self.assertEqual(segment(answer, "import sys", "# --- answer begins ---"), segment(source, "import sys", "def run(requests):"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(source, 'if __name__ == "__main__":'))
        for module in (starter, practice_answer):
            self.assertEqual([module.ATTEMPTS, module.MAX_TOKENS, module.BACK, len(module.REQUESTS), module.REFUSED, module.ONCE, module.settle(3, True), module.settle(0.5, False), module.may_retry(2), module.may_retry(2.5)],
                             [ATTEMPTS, MAX_TOKENS, BACK, 12, ["r02", "r04", "r05", "r06"], ["r03", "r08"], settle(3, True), settle(0.5, False), False, True], "the practice file has the budget of the worked example")


class AnimationFixtures(unittest.TestCase):
    def test_requests_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "requests.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"attempts": ATTEMPTS, "max_tokens": MAX_TOKENS, "back": BACK, "requests": REQUESTS, "down": DOWN, "once": ONCE,
                                "practice": {"requests": starter.REQUESTS, "refused": starter.REFUSED, "once": starter.ONCE}})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), json.loads(json.dumps(trace)))
        self.assertEqual([trace["shipped"]["made"], trace["shipped"]["outage"], len(trace["shipped"]["answered"]), trace["rule"]["made"], trace["rule"]["outage"], len(trace["rule"]["answered"]), trace["rule"]["lost"], trace["rule"]["calls"][8], trace["shipped"]["calls"][8],
                          len(trace["practice"]["shipped"]["calls"]), trace["practice"]["shipped"]["low"], len(trace["practice"]["shipped"]["answered"]), len(trace["practice"]["answer"]["calls"]), trace["practice"]["answer"]["low"], len(trace["practice"]["answer"]["answered"])],
                         [38, 24, 12, 22, 9, 11, ["r18"], ["r07", 2, False, 2], ["r07", 2, False], 13, 0, 6, 14, 3, 8])


if __name__ == "__main__":
    unittest.main()
