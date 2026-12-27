"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: the bill is compared with one
made another way, without a cache that is kept up to date
(lesson_support.py). Seeded traffic is billed beside this file, in
test_measurements.py."""
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, bill_another_way, customer_in_front, expected, order_by_process, run_alone, run_source_alone, traffic
from stable_front import practice_answer, starter
from stable_front.solution import LIFETIME, READ, REQUESTS, STABLE, WRITE, against, as_shipped, bill, by_the_rule, plain, summary, tokens_of


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_eight_requests_and_three_parts_that_never_change(self):
        minutes = [request[0] for request in REQUESTS]
        self.assertEqual([STABLE, tokens_of(STABLE), [WRITE, READ, LIFETIME], len(REQUESTS), minutes, [second - first for first, second in zip(minutes, minutes[1:])], len({request[1] for request in REQUESTS}), sum(request[3] for request in REQUESTS)],
                         [[("rules", 1400), ("tools", 900), ("examples", 700)], 3000, [125, 10, 5], 8, [0, 1, 2, 3, 4, 12, 13, 14], [1, 1, 1, 1, 8, 1, 1], 8, 1250], "one gap of eight minutes, longer than the life of the cache; no two requests show the same time of day")

    def test_the_python_constructs_do_what_the_page_says(self):
        blocks = [("a", 1), ("b", 2), ("c", 3)]
        seen = {tuple(blocks[:2]): 7}
        kind, rate = "hit", READ
        self.assertEqual([tuple(blocks[:2]), tuple(blocks[:2]) in seen, tuple(blocks[:1]) in seen, [("a", 1), ("b", 2)] == blocks[:2], blocks[2:], blocks[:0], kind, rate], [(("a", 1), ("b", 2)), True, False, True, [("c", 3)], [], "hit", 10],
                         "a slice of a list as a tuple is a key that holds every block in its order")
        with self.assertRaises(TypeError):
            {}[blocks[:2]] = 1
        self.assertEqual([3008 * 125, 3000 * 10 // 100, f"{3008:,}", f"{31410.0:,.0f}", f"{'hit':<5}|", f"{3920.0:>11,.0f}|", f"{23.69:.0f}", 100 * (31410 - 25394) / 25394 > 23.6], [376000, 300, "3,008", "31,410", "hit  |", "      3,920|", "24", True], "percent as whole numbers keep the bill free of rounding")

    def test_both_ways_send_the_same_blocks_and_only_the_rule_has_one_front(self):
        fronts = {"shipped": set(), "rule": set()}
        for request in REQUESTS:
            shipped, mark = as_shipped(*request)
            ruled, mark_rule = by_the_rule(*request)
            self.assertEqual([sorted(shipped), mark, mark_rule, tokens_of(shipped), shipped[0][0].startswith("the time is"), ruled[:3]], [sorted(ruled), 4, 3, tokens_of(ruled), True, STABLE])
            fronts["shipped"].add(tuple(shipped[:mark]))
            fronts["rule"].add(tuple(ruled[:mark_rule]))
        self.assertEqual([len(fronts["shipped"]), len(fronts["rule"]), as_shipped(0, "14:00", "Ada", 150)[0], by_the_rule(0, "14:00", "Ada", 150)[0][3:]],
                         [8, 1, [("the time is 14:00", 8), ("rules", 1400), ("tools", 900), ("examples", 700), ("the customer is Ada", 10), ("question 0", 150)], [("the time is 14:00", 8), ("the customer is Ada", 10), ("question 0", 150)]],
                         "as shipped the eight fronts are eight different ones, since each begins with its time of day")

    def test_tokens_of_adds_up_the_tokens_of_blocks(self):
        self.assertEqual([tokens_of([]), tokens_of([("a", 5)]), tokens_of(STABLE), tokens_of(as_shipped(0, "14:00", "Ada", 150)[0])], [0, 5, 3000, 3168])

    def test_as_shipped_every_front_is_written_and_none_is_read(self):
        lines = bill(REQUESTS, as_shipped)
        self.assertEqual([[line[2] for line in lines], [line[1] for line in lines], [line[3] for line in lines], summary(lines)], [["write"] * 8, [3008] * 8, [392000, 395000, 389000, 397000, 393000, 391000, 394000, 390000], (0, 8, 3141000)],
                         "a front of 3,008 tokens at 125 percent is 3,760, and the rest of the prompt comes on top")

    def test_with_the_rule_six_of_eight_fronts_are_read(self):
        lines = bill(REQUESTS, by_the_rule)
        self.assertEqual([[line[2] for line in lines], [line[0] for line in lines], [line[3] for line in lines], summary(lines)], [["write", "hit", "hit", "hit", "hit", "write", "hit", "hit"], [0, 1, 2, 3, 4, 12, 13, 14], [391800, 49800, 43800, 51800, 47800, 390800, 48800, 44800], (6, 2, 1069400)],
                         "a hit is 300 for the front; the request after the gap of eight minutes writes the front again")
        self.assertEqual([plain(REQUESTS, as_shipped), plain(REQUESTS, by_the_rule), against(3141000, 2539400), against(1069400, 2539400), against(5, 5)], [2539400, 2539400, "24 percent more than without a cache", "58 percent less than without a cache", "0 percent less than without a cache"])

    def test_bill_agrees_with_a_bill_made_another_way(self):
        requests = traffic(count=300)
        for build in (as_shipped, by_the_rule, customer_in_front(STABLE), order_by_process(STABLE, 3)):
            lines = bill(requests, build)
            kinds, billed = bill_another_way(requests, build, LIFETIME, WRITE, READ)
            self.assertEqual([[line[2] for line in lines], [line[3] for line in lines]], [kinds, billed])
            self.assertEqual(summary(lines)[0] + summary(lines)[1], 300)
        self.assertEqual([summary(bill(requests, by_the_rule))[:2], summary(bill(requests, as_shipped))[:2], summary(bill(requests, customer_in_front(STABLE)))[:2]], [(296, 4), (3, 297), (54, 246)])

    def test_a_front_lives_five_minutes_after_its_last_use(self):
        def kinds(minutes):
            return [line[2] for line in bill([(minute, "09:00", "Ada", 100) for minute in minutes], by_the_rule)]
        self.assertEqual([kinds([0, 4.999]), kinds([0, 5]), kinds([0, 4, 8, 12]), kinds([0, 6, 7]), kinds([]), kinds([3])], [["write", "hit"], ["write", "write"], ["write", "hit", "hit", "hit"], ["write", "write", "hit"], [], ["write"]],
                         "every use begins the five minutes again, so a front that is used every four minutes is never written twice")

    def test_summary_counts_hits_and_writes_and_adds_up_the_bill(self):
        self.assertEqual([summary([]), summary([(0, 10, "write", 1250), (1, 10, "hit", 100), (2, 10, "hit", 100)]), summary(bill(REQUESTS[:1], by_the_rule))], [(0, 0, 0), (2, 1, 1450), (0, 1, 391800)])

    def test_inputs_are_not_modified(self):
        requests, stable = list(REQUESTS), list(STABLE)
        bill(REQUESTS, as_shipped)
        bill(REQUESTS, by_the_rule)
        plain(REQUESTS, by_the_rule)
        self.assertEqual([REQUESTS, STABLE], [requests, stable])


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its kind_of replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def kind_of(front_tokens, known):")
        end = source.index("def bill(requests, stable):")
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
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: a front of 700 tokens is under the minimum, so plain; got 'write'\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual([starter.bill(starter.REQUESTS, starter.SHORT), starter.REQUESTS == REQUESTS, starter.MINIMUM, [starter.WRITE, starter.READ, starter.LIFETIME]], [(6, 2, 356400), True, 1024, [125, 10, 5]],
                         "as shipped the bill of the short front counts 6 hits, and comes out at about half of what the provider will ask for")

    def test_starter_check_catches_a_version_that_reads_a_short_front_from_the_cache(self):
        body = '''def kind_of(front_tokens, known):
    if known:
        return "hit"
    if front_tokens < MINIMUM:
        return "plain"
    return "write"'''
        self.assertEqual(self.first_line_of(body), "NOT OK: a front under the minimum is never read from the cache; got 'hit'")

    def test_starter_check_catches_a_version_that_refuses_a_front_of_exactly_the_minimum(self):
        body = '''def kind_of(front_tokens, known):
    if front_tokens <= MINIMUM:
        return "plain"
    if known:
        return "hit"
    return "write"'''
        self.assertEqual(self.first_line_of(body), "NOT OK: a front of exactly the minimum is written; got 'plain'")

    def test_starter_check_catches_a_version_that_never_reads(self):
        body = '''def kind_of(front_tokens, known):
    if front_tokens < MINIMUM:
        return "plain"
    return "write"'''
        self.assertEqual(self.first_line_of(body), "NOT OK: a long front that is in the cache is a hit; got 'write'")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def kind_of(front_tokens, known):
    kind = "write"
    if known:
        kind = "hit"
    if not front_tokens >= MINIMUM:
        kind = "plain"
    return kind'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_bills_a_front_under_the_minimum_at_the_plain_price(self):
        kind_of = practice_answer.kind_of
        self.assertEqual([kind_of(tokens, known) for tokens, known in ((700, False), (700, True), (1023, True), (1024, False), (1024, True), (3000, False), (3000, True), (0, False))], ["plain", "plain", "plain", "write", "hit", "write", "hit", "plain"])
        self.assertEqual([practice_answer.bill(REQUESTS, practice_answer.SHORT), practice_answer.bill(REQUESTS, practice_answer.LONGER), practice_answer.bill([], practice_answer.LONGER), practice_answer.tokens_of(practice_answer.SHORT), practice_answer.tokens_of(practice_answer.LONGER)],
                         [(0, 0, 699400), (6, 2, 480400), (0, 0, 0), 700, 1100], "the short front is billed plain eight times: 8 times 718, and the questions")

    def test_a_longer_front_costs_less_once_it_passes_the_minimum(self):
        short, longer = practice_answer.bill(REQUESTS, practice_answer.SHORT), practice_answer.bill(REQUESTS, practice_answer.LONGER)
        self.assertEqual([longer[2] < short[2], round(100 * (short[2] - longer[2]) / short[2]), practice_answer.bill(REQUESTS, STABLE), summary(bill(REQUESTS, by_the_rule))], [True, 31, (6, 2, 1069400), (6, 2, 1069400)],
                         "400 more tokens in every prompt, and a bill that is 31 percent lower; for the front of the worked example the practice file bills what the worked example bills")
        self.assertEqual(practice_answer.bill([(0, "a", "b", 100), (1, "a", "b", 100)], practice_answer.SHORT)[:2], (0, 0), "a front that is not cached is not in the cache for the next request either")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        solution = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual([answer.count("# --- answer begins ---"), answer.count("# --- answer ends ---")], [1, 1])

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        self.assertEqual(segment(answer, "import sys", "# --- answer begins ---"), segment(source, "import sys", "def kind_of(front_tokens, known):"))
        self.assertEqual(segment(answer, "def bill(requests, stable):"), segment(source, "def bill(requests, stable):"))
        self.assertEqual(segment(source, "# A request: the minute it comes", "def tokens_of(blocks):"), segment(solution, "# A request: the minute it comes", "def as_shipped(minute, clock, customer, question):"), "the practice file has the requests of the worked example")
        self.assertEqual(segment(source, "def tokens_of(blocks):", "def kind_of(front_tokens, known):"), segment(solution, "def tokens_of(blocks):", "def bill(requests, build):"))
        self.assertIn('    if known:\n        return "hit"\n    return "write"\n\n\ndef bill', source)


def derive_trace():
    """Everything the animation shows, from the real functions: for both ways
    of building a prompt, every request with its blocks, its front, whether
    the front was a hit or a write, and what it is billed like; the totals,
    the bill without a cache, and the practice variation. Bills are whole
    numbers of hundredths of a plain token."""
    def way(build):
        rows = []
        for request, (minute, front_tokens, kind, billed) in zip(REQUESTS, bill(REQUESTS, build)):
            blocks, front = build(*request)
            rows.append({"minute": minute, "blocks": [list(block) for block in blocks], "front": front, "frontTokens": front_tokens, "kind": kind, "billed": billed})
        hits, writes, billed = summary(bill(REQUESTS, build))
        return {"requests": rows, "hits": hits, "writes": writes, "billed": billed}
    short, longer = practice_answer.bill(REQUESTS, practice_answer.SHORT), practice_answer.bill(REQUESTS, practice_answer.LONGER)
    return {"write": WRITE, "read": READ, "lifetime": LIFETIME, "stableTokens": tokens_of(STABLE), "without": plain(REQUESTS, as_shipped), "shipped": way(as_shipped), "rule": way(by_the_rule),
            "practice": {"minimum": practice_answer.MINIMUM, "short": {"tokens": 700, "hits": short[0], "writes": short[1], "billed": short[2]}, "longer": {"tokens": 1100, "hits": longer[0], "writes": longer[1], "billed": longer[2]}}}


class AnimationFixtures(unittest.TestCase):
    def test_requests_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "requests.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"write": WRITE, "read": READ, "lifetime": LIFETIME, "stable": [list(block) for block in STABLE], "requests": [list(request) for request in REQUESTS],
                                "practice": {"minimum": practice_answer.MINIMUM, "short": [list(block) for block in practice_answer.SHORT], "longer": [list(block) for block in practice_answer.LONGER]}})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), trace)
        self.assertEqual([[row["kind"] for row in trace["shipped"]["requests"]], [row["kind"] for row in trace["rule"]["requests"]], trace["shipped"]["billed"], trace["rule"]["billed"], trace["without"], trace["practice"]["short"], trace["practice"]["longer"]],
                         [["write"] * 8, ["write", "hit", "hit", "hit", "hit", "write", "hit", "hit"], 3141000, 1069400, 2539400, {"tokens": 700, "hits": 0, "writes": 0, "billed": 699400}, {"tokens": 1100, "hits": 6, "writes": 2, "billed": 480400}])


if __name__ == "__main__":
    unittest.main()
