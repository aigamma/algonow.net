"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every run is compared with
the same replica run another way, by a clock that is stepped a quarter of a
second at a time with the line of waiting requests kept as a list
(lesson_support.py). The last pin the page's animation, its further inputs and
the limits of what it can draw. The seeded property checks and the measurement
of what shipped live beside this file in test_measurements.py."""
import copy
import json
import math
import sys
import unittest
from decimal import ROUND_HALF_UP, Decimal
from fractions import Fraction

from lesson_support import FIXTURES, PACKAGE, expected, run_alone, run_source_alone, stepped
from load_shedding import practice_answer
from load_shedding.solution import ARRIVALS, PATIENCE, SERVICE, busy_until, cell, in_time, run, run_shipped

SHIPPED = [2.0, 4.0, 6.0, 8.0, 10.0, 12.0, 14.0, 16.0, 18.0, 20.0, 22.0, 24.0]
RULE = [2.0, 4.0, 6.0, None, None, None, 8.0, None, None, None, 10.0, None]
HINTS = [1.5, 1.0, 0.5, 1.5, 1.0, 0.5, 1.5]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_twelve_requests_four_times_faster_than_the_replica(self):
        self.assertEqual(ARRIVALS, [place * 0.5 for place in range(12)])
        self.assertEqual([SERVICE, PATIENCE], [2.0, 5.0])
        self.assertEqual(SERVICE / (ARRIVALS[1] - ARRIVALS[0]), 4.0, "a request every half second, and two seconds for each: four times what the replica can do")
        self.assertEqual(ARRIVALS, sorted(ARRIVALS))

    def test_max_picks_the_later_moment_and_none_stands_for_no_answer(self):
        self.assertEqual([max(1.5, 6.0), max(7.0, 6.0)], [6.0, 7.0], "a request starts when it has arrived and the replica is free")
        answered = [2.0, None, 8.0, None]
        self.assertEqual(answered.count(None), 2)
        self.assertEqual([moment is not None for moment in answered], [True, False, True, False])
        self.assertIs(None == 0.0, False, "no answer is not an answer at the moment zero")
        seen = []
        for number in range(4):
            if number == 1:
                continue
            seen.append(number)
        self.assertEqual(seen, [0, 2, 3])
        self.assertEqual(f"{8.0:4.1f}|{24.0:4.1f}|{1.5:.1f}|{'x':<5}|{7:>3}|", " 8.0|24.0|1.5|x    |  7|")
        self.assertEqual(ARRIVALS[-1], 5.5)

    def test_what_shipped_answers_every_request_in_its_turn(self):
        self.assertEqual(run_shipped(ARRIVALS, SERVICE), SHIPPED)
        self.assertEqual(run_shipped([0.0, 10.0], 2.0), [2.0, 12.0], "a request that finds the replica idle starts at once")
        self.assertEqual(run_shipped([0.0, 0.0, 0.0], 2.0), [2.0, 4.0, 6.0], "three at the same moment are answered one after another")
        self.assertEqual(run_shipped([1.0], 0.5), [1.5])
        self.assertEqual(run_shipped([], 2.0), [])

    def test_the_rule_refuses_a_request_whose_answer_could_not_come_in_time(self):
        self.assertEqual(run(ARRIVALS, SERVICE, PATIENCE), RULE)
        self.assertEqual(run([1.0], 2.0, 5.0), [3.0])
        self.assertEqual(run([0.0, 0.0, 0.0, 0.0], 2.0, 5.0), [2.0, 4.0, None, None], "the third would be answered after 6 seconds")
        self.assertEqual(run([0.0, 0.0, 1.0], 2.0, 5.0), [2.0, 4.0, 6.0], "an answer at the very moment the caller would leave still counts")
        self.assertEqual(run([0.0, 0.0, 1.0], 2.0, 4.75), [2.0, 4.0, None], "a quarter of a second less patience, and it is refused")
        self.assertEqual(run(ARRIVALS, SERVICE, 100.0), SHIPPED, "with endless patience nothing is refused")
        self.assertEqual(run(ARRIVALS, SERVICE, 1.5), [None] * 12, "when one answer takes longer than a caller waits, every request is refused")
        self.assertEqual(run([], 2.0, 5.0), [])

    def test_both_ways_are_what_a_stepped_clock_gives(self):
        cases = [ARRIVALS, [0.0, 0.0, 0.0, 0.0], [0.0, 10.0, 10.25, 10.5, 11.0, 14.0], [0.5, 0.5, 2.5, 4.5, 4.75, 5.0, 9.0], [3.0], []]
        for arrivals in cases:
            for service, patience in ((2.0, 5.0), (2.0, 2.0), (1.0, 5.0), (0.5, 0.75), (3.0, 4.0)):
                self.assertEqual(run_shipped(arrivals, service), stepped(arrivals, service), (arrivals, service))
                self.assertEqual(run(arrivals, service, patience), stepped(arrivals, service, patience), (arrivals, service, patience))

    def test_in_time_counts_the_answers_that_a_caller_still_waited_for(self):
        self.assertEqual([in_time(ARRIVALS, SHIPPED, PATIENCE), in_time(ARRIVALS, RULE, PATIENCE)], [3, 5])
        self.assertEqual(in_time([1.0], [6.0], 5.0), 1, "an answer at the very moment the caller would leave counts")
        self.assertEqual(in_time([1.0], [6.25], 5.0), 0)
        self.assertEqual(in_time([1.0, 2.0], [None, None], 5.0), 0, "a request that was refused was not answered")
        self.assertEqual(in_time([], [], 5.0), 0)

    def test_busy_until_is_the_last_answer(self):
        self.assertEqual([busy_until(SHIPPED), busy_until(RULE)], [24.0, 10.0])
        self.assertEqual([busy_until([]), busy_until([None, None]), busy_until([4.0, None, 2.0])], [0.0, 0.0, 4.0])

    def test_with_the_rule_no_answer_comes_too_late_and_nobody_waits_for_the_refused(self):
        for patience in (2.0, 3.5, 5.0, 8.0):
            answered = run(ARRIVALS, SERVICE, patience)
            kept = [ARRIVALS[place] for place in range(12) if answered[place] is not None]
            self.assertEqual(in_time(ARRIVALS, answered, patience), len(kept), f"every request that is accepted is answered in time ({patience})")
            self.assertEqual([moment for moment in answered if moment is not None], run_shipped(kept, SERVICE), "the accepted ones are answered as if the refused had never come")
        self.assertEqual([SHIPPED[place] - ARRIVALS[place] for place in range(4)], [2.0, 3.5, 5.0, 6.5], "as shipped the wait grows by a second and a half with every request")

    def test_cell_writes_what_happened_to_one_request(self):
        self.assertEqual(cell(1.0, 6.0, 5.0), "answered at  6.0")
        self.assertEqual(cell(1.5, 8.0, 5.0), "answered at  8.0, too late")
        self.assertEqual(cell(5.5, 24.0, 5.0), "answered at 24.0, too late")
        self.assertEqual(cell(1.5, None, 5.0), "refused at 1.5")

    def test_the_two_ways_on_the_twelve_requests(self):
        old, new = run_shipped(ARRIVALS, SERVICE), run(ARRIVALS, SERVICE, PATIENCE)
        late = [place + 1 for place in range(12) if old[place] - ARRIVALS[place] > PATIENCE]
        self.assertEqual(late, [4, 5, 6, 7, 8, 9, 10, 11, 12], "as shipped everything after the third request is answered too late")
        self.assertEqual(len(late) * SERVICE, 18.0, "eighteen seconds of work for answers that nobody waited for")
        self.assertEqual([place + 1 for place in range(12) if new[place] is None], [4, 5, 6, 8, 9, 10, 12])
        self.assertEqual([place + 1 for place in range(12) if new[place] is not None], [1, 2, 3, 7, 11])
        self.assertEqual(busy_until(old) - busy_until(new), 14.0, "and the replica is free fourteen seconds sooner")

    def test_inputs_are_not_modified_and_every_call_returns_a_new_list(self):
        before = copy.deepcopy(ARRIVALS)
        one, two = run(ARRIVALS, SERVICE, PATIENCE), run(ARRIVALS, SERVICE, PATIENCE)
        run_shipped(ARRIVALS, SERVICE)
        self.assertEqual(ARRIVALS, before)
        self.assertEqual(one, two)
        self.assertIsNot(one, two)


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its retry_after replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def retry_after(arrive, free_at, service, patience):")
        end = starter.index('if __name__ == "__main__":')
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    def version(self, expression):
        return f"def retry_after(arrive, free_at, service, patience):\n    return {expression}"

    WHEN = "NOT OK: request 4 arrives at 1.5 while the replica is busy until 6.0; a request is accepted when it waits at most 3.0 seconds for the replica, which is from 3.0 on: come back in 1.5; got "
    NEVER_LESS = "NOT OK: a request that would be accepted now has nothing to wait for: 0.0, and never less; got "

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), self.WHEN + "1.0\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_a_version_that_can_give_less_than_nothing(self):
        self.assertEqual(self.first_line_of(self.version("free_at - (patience - service) - arrive")), self.NEVER_LESS + "-3.0")

    def test_starter_check_catches_a_version_that_waits_until_the_replica_is_free(self):
        self.assertEqual(self.first_line_of(self.version("max(free_at - arrive, 0.0)")), self.WHEN + "4.5", "three seconds longer than the caller has to stay away")

    def test_starter_check_catches_a_version_that_forgets_the_service_time(self):
        self.assertEqual(self.first_line_of(self.version("max(free_at - patience - arrive, 0.0)")), self.WHEN + "0.0", "the caller would come back at once, and be refused again")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def retry_after(arrive, free_at, service, patience):
    wait = 0.0
    while max(arrive + wait, free_at) + service - (arrive + wait) > patience:
        wait += 0.25
    return wait'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_gives_the_moment_from_which_a_request_would_be_accepted(self):
        retry_after, turned_away = practice_answer.retry_after, practice_answer.refused
        self.assertEqual([practice_answer.ARRIVALS, practice_answer.SERVICE, practice_answer.PATIENCE], [ARRIVALS, SERVICE, PATIENCE], "the practice has the requests of the worked example")
        away = turned_away(ARRIVALS, SERVICE, PATIENCE)
        self.assertEqual([number for number, arrive, free_at in away], [place + 1 for place in range(12) if RULE[place] is None], "the practice refuses the requests that the worked example refuses")
        self.assertEqual([(arrive, free_at) for number, arrive, free_at in away], [(1.5, 6.0), (2.0, 6.0), (2.5, 6.0), (3.5, 8.0), (4.0, 8.0), (4.5, 8.0), (5.5, 10.0)])
        self.assertEqual([retry_after(arrive, free_at, SERVICE, PATIENCE) for number, arrive, free_at in away], HINTS)
        for number, arrive, free_at in away:
            back = arrive + retry_after(arrive, free_at, SERVICE, PATIENCE)
            self.assertLessEqual(max(back, free_at) + SERVICE - back, PATIENCE, "a caller that comes back then is accepted, if nobody else has come")
            early = back - 0.25
            self.assertGreater(max(early, free_at) + SERVICE - early, PATIENCE, "and a quarter of a second sooner it is not")
        self.assertEqual([retry_after(0.0, 0.0, 2.0, 5.0), retry_after(9.0, 6.0, 2.0, 5.0), retry_after(3.0, 6.0, 2.0, 5.0)], [0.0, 0.0, 0.0])
        self.assertEqual(retry_after(0.0, 6.0, 2.0, 2.0), 6.0, "with no patience to spare, the caller has to wait until the replica is free")
        self.assertEqual(turned_away([], SERVICE, PATIENCE), [])

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        first = "import sys"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(starter, first, "def retry_after(arrive, free_at, service, patience):"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(starter, 'if __name__ == "__main__":'))
        self.assertEqual(segment(starter, "SERVICE = 2.0", "def refused("), segment(text, "SERVICE = 2.0", "def run_shipped("), "the practice has the requests of the worked example")
        self.assertIn('    """Your change goes here. As shipped every caller is told one second."""\n    return 1.0\n', starter)
        self.assertIn("        if start + service - arrive > patience:\n", segment(starter, "def refused(", "def retry_after("), "its refused has the test of the worked rule")


def derive_trace(data=None):
    """Everything the animation shows, from the real functions: for every
    request when it arrives and when it is answered both ways, the totals
    both ways, and the practice variation. Of the lesson's own requests, or of
    any input of the same keys, whose service time, patience and arrivals the
    real functions are given in place of the lesson's."""
    if data is None:
        service, patience, arrivals = SERVICE, PATIENCE, ARRIVALS
    else:
        service, patience, arrivals = data["service"], data["patience"], data["arrivals"]
    old, new = run_shipped(arrivals, service), run(arrivals, service, patience)
    hints = [practice_answer.retry_after(arrive, free_at, service, patience) for number, arrive, free_at in practice_answer.refused(arrivals, service, patience)]
    return {
        "service": service,
        "patience": patience,
        "requests": [{"arrive": arrivals[place], "shipped": old[place], "late": old[place] - arrivals[place] > patience, "rule": new[place]} for place in range(len(arrivals))],
        "shipped": {"inTime": in_time(arrivals, old, patience), "late": len(arrivals) - in_time(arrivals, old, patience), "busyUntil": busy_until(old)},
        "rule": {"inTime": in_time(arrivals, new, patience), "refused": new.count(None), "busyUntil": busy_until(new)},
        "practice": {"hints": hints, "early": sum(1 for hint in hints if hint > 1.0), "late": sum(1 for hint in hints if hint < 1.0)},
    }


# The limits of the figure (loadSheddingModel.js), mirrored in its order: the model refuses, with the first limit an
# input breaks, any requests whose story its captions cannot tell truthfully or whose picture it cannot hold.
PREFIX = "these requests cannot be drawn truthfully: "
INPUT = ["service", "patience", "arrivals"]
COUNT = 12          # the title counts twelve requests
LONGEST = 24.5      # the clock of 33 px a second from 70 px, and the ring 6 px outside the late answers, drawn 1.5 px wide, end at 885.25 px
WORDS = [3.5, 19]   # where the words answered after the caller left may start: after the words answered in time, and ending inside the canvas
RINGS = 6           # the rings that close, half a second apart, on the answers kept after the wait came down, before the rings leave
X0 = 70             # where the clock starts, in px
PER_SECOND = 33     # px a second
CLOSE_IN = 6        # how far outside its box a ring starts, in px
CHAR = 6.3          # a character of the 10.5 px text, 0.6 em, as the audits measure it
REFUSED = "refused at the door: "
LIMITS = ["input", "count", "half", "positive", "start", "order", "late", "after", "intime", "wasted", "clock", "words", "kept", "refused", "hints", "list"]
DURATION = {"intro": 4.2, "shipped": 5.0, "wasted": 4.2, "rule": 5.0, "kept": 4.4, "free": 4.2, "practice": 4.4}
FURTHER_CAPTIONS = [
    [
        "12 requests arrive, one every 0.5 seconds. The replica needs 1.5 seconds for each, and a caller waits 4.0.",
        "As shipped every request waits its turn. The first 3 are answered in time. Request 4 is answered at 6.0, and its caller left at 5.5.",
        "From then on every answer comes too late: 9 answers, 13.5 seconds of work for nobody, and the replica is busy until 18.0.",
        "The rule looks at the line when a request arrives. Request 4 would be answered 4.5 seconds after it came, so it is refused at the door.",
        "Requests 5, 8 and 11 arrive when the wait has come down, and are answered in time: 6 of 12 in all, and no answer comes too late.",
        "The replica is free at 9.0, 9.0 seconds sooner, and 6 callers were told at once.",
        "Practice variation: tell a refused caller when to come back. The answers are 1.0 and 0.5 seconds, where the file that shipped said 1.0 every time.",
    ],
    [
        "12 requests arrive within 11.0 seconds. The replica needs 2.0 seconds for each, and a caller waits 6.0.",
        "As shipped every request waits its turn. The first 4 are answered in time. Request 5 is answered at 10.0, and its caller left at 9.0.",
        "From then on every answer comes too late: 8 answers, 16.0 seconds of work for nobody, and the replica is busy until 24.0.",
        "The rule looks at the line when a request arrives. Request 5 would be answered 7.0 seconds after it came, so it is refused at the door.",
        "Requests 7, 10, 11 and 12 arrive when the wait has come down, and are answered in time: 8 of 12 in all, and no answer comes too late.",
        "The replica is free at 16.0, 8.0 seconds sooner, and 4 callers were told at once.",
        "Practice variation: tell a refused caller when to come back. The answers are 1.5, 1.0 and 0.5 seconds, where the file that shipped said 1.0 every time.",
    ],
]


def keyed(value, keys):
    """A mapping of exactly these keys, as JSON reads an object."""
    return isinstance(value, dict) and len(value) == len(keys) and all(key in value for key in keys)


def is_half(value):
    """A number of seconds that is a multiple of a half, as the model reads a number of JSON: not a bool, and whole once
    doubled, which an endless number or one that doubles past the largest is not."""
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return False
    try:
        doubled = float(value) * 2
    except OverflowError:
        return False
    return math.isfinite(doubled) and doubled.is_integer()


def fixed1(value):
    """A number with one decimal, as JavaScript's toFixed(1) writes it: of two as near, the greater."""
    return str(Decimal(value).quantize(Decimal("0.1"), rounding=ROUND_HALF_UP))


def x_of(seconds):
    """Where a moment of the clock stands, in px."""
    return X0 + seconds * PER_SECOND


def refused_numbers(trace):
    """The numbers of the requests the rule refuses, in order."""
    return [place + 1 for place, request in enumerate(trace["requests"]) if request["rule"] is None]


def list_text(numbers):
    """The refused list, as the figure writes it."""
    return REFUSED + ", ".join(str(number) for number in numbers)


def list_end(trace):
    """Where the refused list ends with the ring that closes on it, in px, summed in the model's order: written 14 px after
    the last answer of the rule, and ringed from 4 px and 6 px outside it, 1.5 px wide."""
    return x_of(trace["rule"]["busyUntil"]) + 14 + len(list_text(refused_numbers(trace))) * CHAR + 4 + CLOSE_IN + 0.75


def free_end(trace):
    """Where the inside of the outline of the seconds the replica is free ends, in px: 1 px before the end of the last
    answer that shipped, drawn 1.5 px wide."""
    return x_of(trace["shipped"]["busyUntil"]) - 1 - 0.75


def first_broken(data):
    """The key of the first limit an input breaks, in the model's order, or None when the figure draws it."""
    if not keyed(data, INPUT):
        return "input"
    service, patience, arrivals = (data[key] for key in INPUT)
    if not (isinstance(arrivals, list) and len(arrivals) == COUNT):
        return "count"
    if not all(is_half(value) for value in [service, patience, *arrivals]):
        return "half"
    # The model's numbers are doubles, so the trace is taken of the same doubles.
    service, patience, arrivals = float(service), float(patience), [float(arrive) for arrive in arrivals]
    if not (service > 0 and patience > 0):
        return "positive"
    if arrivals[0] != 0:
        return "start"
    if any(not arrivals[at] > arrivals[at - 1] for at in range(1, COUNT)):
        return "order"
    trace = derive_trace({"service": service, "patience": patience, "arrivals": arrivals})
    requests, shipped, rule, practice = (trace[key] for key in ("requests", "shipped", "rule", "practice"))
    first = next((place for place, request in enumerate(requests) if request["late"]), None)
    if first is None:
        return "late"
    if not all(request["late"] for request in requests[first + 1:]):
        return "after"
    if shipped["inTime"] < 2:
        return "intime"
    if shipped["late"] < 2:
        return "wasted"
    if shipped["busyUntil"] > LONGEST:
        return "clock"
    start = requests[first]["shipped"] - service
    if start < WORDS[0] or start > WORDS[1]:
        return "words"
    later = [place + 1 for place, request in enumerate(requests) if place > first and request["rule"] is not None]
    if len(later) < 2 or len(later) > RINGS:
        return "kept"
    if rule["refused"] < 2:
        return "refused"
    if len(set(practice["hints"])) < 2:
        return "hints"
    if list_end(trace) > free_end(trace):
        return "list"
    return None


def limits_broken(data):
    """The key of the first limit an input breaks, which the model refuses it at, in a list; empty when it is drawn."""
    key = first_broken(data)
    return [key] if key else []


def and_(words):
    """Words joined as the captions join them: commas, and the last after 'and'."""
    return "".join(words) if len(words) < 2 else ", ".join(words[:-1]) + " and " + words[-1]


def captions_of(trace):
    """The figure's seven captions of a trace, with the seconds each is on show, as buildTimeline writes them."""
    requests, service, patience, shipped, rule, practice = (trace[key] for key in ("requests", "service", "patience", "shipped", "rule", "practice"))
    first = next(place for place, request in enumerate(requests) if request["late"])
    later = [str(place + 1) for place, request in enumerate(requests) if place > first and request["rule"] is not None]
    hints = [fixed1(hint) for hint in sorted(set(practice["hints"]), reverse=True)]
    paces = {requests[place + 1]["arrive"] - requests[place]["arrive"] for place in range(len(requests) - 1)}
    pace = f", one every {fixed1(requests[1]['arrive'] - requests[0]['arrive'])} seconds" if len(paces) == 1 else f" within {fixed1(requests[-1]['arrive'])} seconds"
    late = requests[first]
    return [
        ("intro", DURATION["intro"], f"{len(requests)} requests arrive{pace}. The replica needs {fixed1(service)} seconds for each, and a caller waits {fixed1(patience)}."),
        ("shipped", DURATION["shipped"], f"As shipped every request waits its turn. The first {shipped['inTime']} are answered in time. Request {first + 1} is answered at {fixed1(late['shipped'])}, and its caller left at {fixed1(late['arrive'] + patience)}."),
        ("wasted", DURATION["wasted"], f"From then on every answer comes too late: {shipped['late']} answers, {fixed1(shipped['late'] * service)} seconds of work for nobody, and the replica is busy until {fixed1(shipped['busyUntil'])}."),
        ("rule", DURATION["rule"], f"The rule looks at the line when a request arrives. Request {first + 1} would be answered {fixed1(late['shipped'] - late['arrive'])} seconds after it came, so it is refused at the door."),
        ("kept", DURATION["kept"], f"Requests {and_(later)} arrive when the wait has come down, and are answered in time: {rule['inTime']} of {len(requests)} in all, and no answer comes too late."),
        ("free", DURATION["free"], f"The replica is free at {fixed1(rule['busyUntil'])}, {fixed1(shipped['busyUntil'] - rule['busyUntil'])} seconds sooner, and {rule['refused']} callers were told at once."),
        ("practice", DURATION["practice"], f"Practice variation: tell a refused caller when to come back. The answers are {and_(hints)} seconds, where the file that shipped said 1.0 every time."),
    ]


def lines_of(trace):
    """The four lines under the lanes of the finished picture, as drawScene writes them."""
    requests, service, patience, shipped, rule, practice = (trace[key] for key in ("requests", "service", "patience", "shipped", "rule", "practice"))
    return [
        f"as shipped: {shipped['inTime']} of {len(requests)} answered in time, {shipped['late']} after the caller left, busy until {fixed1(shipped['busyUntil'])}",
        f"with the rule: {rule['inTime']} of {len(requests)} answered in time, {rule['refused']} refused at the door, busy until {fixed1(rule['busyUntil'])}",
        f"refused when more than {fixed1(patience - service)} seconds of work stand before a request: {fixed1(patience)} of patience, less {fixed1(service)} for its answer",
        f"practice: of the {rule['refused']} refused, {practice['early']} would come back too early after one second, and {practice['late']} later than they had to",
    ]


GONE = "@gone@"
# Inputs at the edges of the limits: the same list, under the same names, as the node suite's. Each is the lesson's
# requests, the faster replica's or the burst's with changes, a path and a value each (GONE takes the name away), or a
# whole input.
# Each is drawn (key None), or refused at the first limit it breaks.
LIMIT_CASES = json.loads(r"""[
  {"name": "no patience", "base": "lesson", "changes": [[["patience"], "@gone@"]], "key": "input"},
  {"name": "a key the figure does not know", "base": "lesson", "changes": [[["rate"], 2.0]], "key": "input"},
  {"name": "a list in place of the input", "base": null, "input": [2.0, 5.0, [0.0, 0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0, 5.5]], "key": "input"},
  {"name": "nothing in place of the input", "base": null, "input": null, "key": "input"},
  {"name": "eleven arrivals", "base": "lesson", "changes": [[["arrivals"], [0.0, 0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0]]], "key": "count"},
  {"name": "thirteen arrivals", "base": "lesson", "changes": [[["arrivals"], [0.0, 0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0, 5.5, 6.0]]], "key": "count"},
  {"name": "the arrivals written as text", "base": "lesson", "changes": [[["arrivals"], "0.0, 0.5, 1.0"]], "key": "count"},
  {"name": "no list of arrivals", "base": "lesson", "changes": [[["arrivals"], null]], "key": "count"},
  {"name": "a service time of 1.75 seconds", "base": "lesson", "changes": [[["service"], 1.75]], "key": "half"},
  {"name": "a patience of 5.25 seconds", "base": "lesson", "changes": [[["patience"], 5.25]], "key": "half"},
  {"name": "request 5 at 2.25 seconds", "base": "lesson", "changes": [[["arrivals", 4], 2.25]], "key": "half"},
  {"name": "request 2 at a tenth of a second", "base": "lesson", "changes": [[["arrivals", 1], 0.1]], "key": "half"},
  {"name": "the service time written as text", "base": "lesson", "changes": [[["service"], "2.0"]], "key": "half"},
  {"name": "a patience that is true", "base": "lesson", "changes": [[["patience"], true]], "key": "half"},
  {"name": "request 12 at no time", "base": "lesson", "changes": [[["arrivals", 11], null]], "key": "half"},
  {"name": "a service time so large that doubled it is endless", "base": "lesson", "changes": [[["service"], 1e+308]], "key": "half"},
  {"name": "whole seconds written as whole numbers", "base": "lesson", "changes": [[["service"], 2], [["patience"], 5], [["arrivals", 0], 0], [["arrivals", 2], 1], [["arrivals", 4], 2]], "key": null},
  {"name": "no service time at all", "base": "lesson", "changes": [[["service"], 0]], "key": "positive"},
  {"name": "a patience below zero", "base": "lesson", "changes": [[["patience"], -5.0]], "key": "positive"},
  {"name": "request 1 at half a second, every request half a second later", "base": "lesson", "changes": [[["arrivals"], [0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0, 5.5, 6.0]]], "key": "start"},
  {"name": "request 1 before the clock starts", "base": "lesson", "changes": [[["arrivals", 0], -0.5]], "key": "start"},
  {"name": "request 1 at minus zero, which is zero", "base": "lesson", "changes": [[["arrivals", 0], -0.0]], "key": null},
  {"name": "requests 5 and 6 at the same moment", "base": "lesson", "changes": [[["arrivals", 5], 2.0]], "key": "order"},
  {"name": "requests 4 and 5 the other way round", "base": "lesson", "changes": [[["arrivals", 3], 2.0], [["arrivals", 4], 1.5]], "key": "order"},
  {"name": "request 2 at the moment of request 1", "base": "lesson", "changes": [[["arrivals", 1], 0.0]], "key": "order"},
  {"name": "callers who wait 18.5 seconds, as long as the longest wait", "base": "lesson", "changes": [[["patience"], 18.5]], "key": "late"},
  {"name": "callers who wait 100 seconds", "base": "lesson", "changes": [[["patience"], 100.0]], "key": "late"},
  {"name": "request 12 long after the rest", "base": "lesson", "changes": [[["arrivals", 11], 30.0]], "key": "after"},
  {"name": "request 12 at 19.0, answered when its caller's patience runs out", "base": "lesson", "changes": [[["arrivals", 11], 19.0]], "key": "after"},
  {"name": "the burst with its last three after a lull", "base": "burst", "changes": [[["arrivals", 9], 14.0], [["arrivals", 10], 16.0], [["arrivals", 11], 18.0]], "key": "after"},
  {"name": "callers who wait 3.0 seconds", "base": "lesson", "changes": [[["patience"], 3.0]], "key": "intime"},
  {"name": "callers who wait less than one answer takes", "base": "lesson", "changes": [[["patience"], 1.5]], "key": "intime"},
  {"name": "a service time of half the largest number", "base": "lesson", "changes": [[["service"], 8.988465674311579e+307]], "key": "intime"},
  {"name": "callers who wait 18.0 seconds", "base": "lesson", "changes": [[["patience"], 18.0]], "key": "wasted"},
  {"name": "callers who wait 17.0 seconds, as long as request 11 does", "base": "lesson", "changes": [[["patience"], 17.0]], "key": "wasted"},
  {"name": "the lesson's requests after the first two and a half seconds later", "base": "lesson", "changes": [[["arrivals"], [0.0, 3.0, 3.5, 4.0, 4.5, 5.0, 5.5, 6.0, 6.5, 7.0, 7.5, 8.0]]], "key": "clock"},
  {"name": "the lesson's requests after the first two seconds later", "base": "lesson", "changes": [[["arrivals"], [0.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0, 5.5, 6.0, 6.5, 7.0, 7.5]]], "key": null},
  {"name": "a service time of 2.5 seconds", "base": "lesson", "changes": [[["service"], 2.5]], "key": "clock"},
  {"name": "the faster replica for callers who wait 3.0 seconds", "base": "faster", "changes": [[["patience"], 3.0]], "key": "words"},
  {"name": "a first late answer that starts at 3.5", "base": null, "input": {"service": 1.5, "patience": 2.0, "arrivals": [0.0, 2.0, 2.5, 3.0, 3.5, 4.5, 5.5, 6.0, 6.5, 7.0, 7.5, 8.5]}, "key": null},
  {"name": "callers who wait 16.5 seconds", "base": "lesson", "changes": [[["patience"], 16.5]], "key": "words"},
  {"name": "a request every two seconds, then four close together from 18.0", "base": null, "input": {"service": 1.5, "patience": 2.0, "arrivals": [0.0, 2.0, 4.0, 6.0, 8.0, 10.0, 12.0, 14.0, 18.0, 18.5, 19.0, 19.5]}, "key": "words"},
  {"name": "a request every two seconds, then four close together from 17.5", "base": null, "input": {"service": 1.5, "patience": 2.0, "arrivals": [0.0, 2.0, 4.0, 6.0, 8.0, 10.0, 12.0, 14.0, 17.5, 18.0, 18.5, 19.0]}, "key": "kept"},
  {"name": "callers who wait 15.0 seconds", "base": "lesson", "changes": [[["patience"], 15.0]], "key": "kept"},
  {"name": "no answer kept after the first refusal", "base": null, "input": {"service": 1.5, "patience": 2.5, "arrivals": [0.0, 1.5, 3.0, 5.0, 7.0, 9.0, 9.5, 12.0, 14.0, 14.5, 15.0, 15.5]}, "key": "kept"},
  {"name": "seven answers kept after the first refusal", "base": null, "input": {"service": 2.0, "patience": 2.5, "arrivals": [0.0, 2.0, 4.0, 5.0, 6.0, 8.0, 10.0, 11.0, 13.0, 15.0, 17.0, 19.0]}, "key": "kept"},
  {"name": "six answers kept after the first refusal", "base": null, "input": {"service": 2.0, "patience": 2.5, "arrivals": [0.0, 2.0, 2.5, 3.5, 4.0, 5.0, 6.0, 7.0, 9.0, 11.0, 13.0, 15.0]}, "key": null},
  {"name": "two answers kept after the first refusal", "base": null, "input": {"service": 2.0, "patience": 2.5, "arrivals": [0.0, 2.0, 4.0, 6.0, 8.0, 8.5, 10.5, 11.0, 11.5, 12.5, 13.0, 13.5]}, "key": null},
  {"name": "one request refused", "base": null, "input": {"service": 2.0, "patience": 3.0, "arrivals": [0.0, 2.0, 4.0, 6.0, 7.0, 9.0, 10.0, 12.0, 14.0, 16.0, 18.0, 19.0]}, "key": "refused"},
  {"name": "two requests refused, with one answer for both", "base": null, "input": {"service": 2.0, "patience": 4.5, "arrivals": [0.0, 2.5, 4.0, 4.5, 5.5, 7.0, 8.5, 10.5, 13.0, 13.5, 16.0, 18.5]}, "key": "hints"},
  {"name": "two requests refused, with a list too long for the seconds saved", "base": null, "input": {"service": 2.0, "patience": 4.0, "arrivals": [0.0, 1.5, 3.0, 5.0, 7.0, 8.0, 8.5, 9.5, 11.5, 13.0, 14.0, 16.0]}, "key": "list"},
  {"name": "three requests refused, with a list too long for the seconds saved", "base": null, "input": {"service": 2.0, "patience": 3.5, "arrivals": [0.0, 2.0, 4.0, 6.5, 7.0, 8.0, 8.5, 11.0, 12.0, 14.0, 14.5, 16.5]}, "key": "list"},
  {"name": "every refused caller told to come back in the same time", "base": null, "input": {"service": 2.0, "patience": 5.0, "arrivals": [0.0, 2.0, 3.0, 4.0, 5.0, 6.0, 8.0, 10.0, 11.0, 12.0, 14.0, 16.0]}, "key": "hints"},
  {"name": "two different answers in the practice", "base": null, "input": {"service": 2.0, "patience": 3.5, "arrivals": [0.0, 0.5, 1.5, 2.0, 3.0, 3.5, 4.0, 5.0, 5.5, 6.0, 7.0, 7.5]}, "key": null},
  {"name": "a refused list 1.9 px too long for the seconds saved", "base": null, "input": {"service": 2.0, "patience": 3.0, "arrivals": [0.0, 1.0, 1.5, 2.5, 3.0, 3.5, 4.0, 4.5, 7.5, 9.0, 10.0, 14.0]}, "key": "list"},
  {"name": "a refused list that fits with 0.5 px to spare", "base": null, "input": {"service": 1.5, "patience": 3.0, "arrivals": [0.0, 1.0, 2.0, 3.0, 3.5, 4.0, 4.5, 5.0, 5.5, 6.0, 6.5, 8.5]}, "key": null},
  {"name": "request 12 at 18.5, kept by the rule at the end of the clock", "base": "lesson", "changes": [[["arrivals", 11], 18.5]], "key": "list"},
  {"name": "callers who wait 6.0 seconds", "base": "lesson", "changes": [[["patience"], 6.0]], "key": null},
  {"name": "callers who wait 10.0 seconds for a burst", "base": null, "input": {"service": 2.0, "patience": 10.0, "arrivals": [0.0, 0.5, 1.0, 1.5, 2.0, 2.5, 3.5, 4.0, 4.5, 5.5, 6.5, 7.5]}, "key": null},
  {"name": "the burst for callers who wait 5.0 seconds", "base": "burst", "changes": [[["patience"], 5.0]], "key": null}
]""")


def input_of(case):
    """The input of an edge case: its base with its changes made, or its whole input."""
    if case["base"] is None:
        return copy.deepcopy(case["input"])
    lesson = json.loads((FIXTURES / "arrivals.json").read_text(encoding="utf-8"))
    faster, burst = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
    data = copy.deepcopy({"lesson": lesson, "faster": faster, "burst": burst}[case["base"]])
    for path, value in case["changes"]:
        holder = data
        for part in path[:-1]:
            holder = holder[part]
        if value == GONE:
            del holder[path[-1]]
        else:
            holder[path[-1]] = copy.deepcopy(value)
    return data


def limit_cases():
    """Each edge input with its name and the limits it is refused at: the first it breaks, or none."""
    return [(case["name"], input_of(case), [case["key"]] if case["key"] else []) for case in LIMIT_CASES]


class AnimationFixtures(unittest.TestCase):
    def test_arrivals_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "arrivals.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"service": SERVICE, "patience": PATIENCE, "arrivals": ARRIVALS})

    def test_expected_trace_is_what_the_solution_does(self):
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), derive_trace())


PUBLISHED_CAPTIONS = [
    "12 requests arrive, one every 0.5 seconds. The replica needs 2.0 seconds for each, and a caller waits 5.0.",
    "As shipped every request waits its turn. The first 3 are answered in time. Request 4 is answered at 8.0, and its caller left at 6.5.",
    "From then on every answer comes too late: 9 answers, 18.0 seconds of work for nobody, and the replica is busy until 24.0.",
    "The rule looks at the line when a request arrives. Request 4 would be answered 6.5 seconds after it came, so it is refused at the door.",
    "Requests 7 and 11 arrive when the wait has come down, and are answered in time: 5 of 12 in all, and no answer comes too late.",
    "The replica is free at 10.0, 14.0 seconds sooner, and 7 callers were told at once.",
    "Practice variation: tell a refused caller when to come back. The answers are 1.5, 1.0 and 0.5 seconds, where the file that shipped said 1.0 every time.",
]

# The sweep of the count tests, the same in both suites: the lesson's requests for callers who wait 0.5 to 20.0 seconds;
# with a service time of 0.5 to 3.0 seconds; with request 12 at each half second from 6.0 to 30.0; with every request
# after the first 0.0 to 5.0 seconds later; the faster replica for callers who wait 1.5 to 19.0 seconds; the burst for
# callers who wait 2.0 to 20.0 seconds; the burst with its last three 0.5 to 4.0 seconds apart after request 9; and twelve
# requests one every 0.5, 1.0 or 1.5 seconds, 2.0 seconds for each, for callers who wait 2.5 to 8.0 seconds.
SWEEP_KINDS = ("patience", "service", "request 12", "later", "faster patience", "burst patience", "burst calm", "paces")


def halves(first, last):
    """Every half second from `first` to `last`."""
    return [first + index / 2 for index in range(round((last - first) * 2) + 1)]


def sweep_inputs():
    """Every input of the sweep, with its kind and what it is."""
    lesson = own_requests()
    faster, burst = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
    for patience in halves(0.5, 20):
        yield "patience", f"the lesson's requests for callers who wait {patience:.1f} seconds", dict(lesson, patience=patience)
    for service in halves(0.5, 3):
        yield "service", f"the lesson's requests with a service time of {service:.1f} seconds", dict(lesson, service=service)
    for moment in halves(6, 30):
        yield "request 12", f"the lesson's request 12 at {moment:.1f}", dict(lesson, arrivals=lesson["arrivals"][:11] + [moment])
    for later in halves(0, 5):
        yield "later", f"the lesson's requests after the first {later:.1f} seconds later", dict(lesson, arrivals=[arrive if place == 0 else arrive + later for place, arrive in enumerate(lesson["arrivals"])])
    for patience in halves(1.5, 19):
        yield "faster patience", f"the faster replica for callers who wait {patience:.1f} seconds", dict(faster, patience=patience)
    for patience in halves(2, 20):
        yield "burst patience", f"the burst for callers who wait {patience:.1f} seconds", dict(burst, patience=patience)
    for gap in halves(0.5, 4):
        yield "burst calm", f"the burst with its last three {gap:.1f} seconds apart", dict(burst, arrivals=burst["arrivals"][:9] + [5 + gap, 5 + 2 * gap, 5 + 3 * gap])
    for pace in (0.5, 1.0, 1.5):
        for patience in halves(2.5, 8):
            yield "paces", f"a request every {pace:.1f} seconds for callers who wait {patience:.1f}", {"service": 2.0, "patience": patience, "arrivals": [place * pace for place in range(12)]}


# The picture that sets the limits, written here again: the clock 33 px a second from 70 px; the words answered in time,
# 16 characters of 6.3 px, from 70 px, and the words answered after the caller left, 30 characters, from the start of the
# first answer that came too late; the ring on the answers nobody waited for 6 px outside them, drawn 1.5 px wide; the
# rings on the answers kept after the first refusal closing half a second apart, each in 0.4 seconds, and leaving 3.4
# seconds into their step; the refused list 14 px after the rule's last answer, ringed from 4 px and 6 px outside it, and
# the outline of the seconds the replica is free ending 1 px before the last answer that shipped, drawn 1.5 px wide.
CANVAS = 900       # the width of the canvas, in px


def x_at(seconds):
    return 70 + 33 * seconds


def half_second(value):
    """A number of seconds that one decimal writes exactly: a number of JSON that is not a bool, read as a double, a
    multiple of a half, and at most half the largest double, so that doubled it is still a number."""
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return False
    try:
        number = float(value)
    except OverflowError:
        return False
    if not math.isfinite(number):
        return False
    doubled = 2 * Fraction(number)
    return doubled.denominator == 1 and abs(doubled) <= Fraction(sys.float_info.max)


def shipped_another_way(arrivals, service):
    """What shipped, worked out another way than the walk: a request is answered at the latest of each earlier arrival,
    its own among them, with the answers of every request from that one on, done one after another."""
    return [max(arrivals[first] + (place - first + 1) * service for first in range(place + 1)) for place in range(len(arrivals))]


def hints_another_way(arrivals, service, patience, answered):
    """The practice's answers, worked out another way than the formula: for each refused request, the moment the replica
    is free of the work accepted before it, and the fewest quarter seconds after which a request that arrives then would
    wait no longer than its caller will."""
    out = []
    for place, moment in enumerate(answered):
        if moment is not None:
            continue
        free_at = max([one for one in answered[:place] if one is not None], default=0.0)
        wait = 0.0
        while max(arrivals[place] + wait, free_at) + service - (arrivals[place] + wait) > patience:
            wait += 0.25
        out.append(wait)
    return out


def refused_list(answered):
    """The refused list, as the figure writes it."""
    return "refused at the door: " + ", ".join(str(place + 1) for place, moment in enumerate(answered) if moment is None)


def conditions(data):
    """What must hold for the figure to draw an input, worked out another way. Each is asked only once those before it
    hold: what shipped by the latest of the earlier arrivals with the answers from them on, and the rule on the quarter
    second clock of lesson_support, once what shipped ends within the canvas."""
    def floats():
        return float(data["service"]), float(data["patience"]), [float(arrive) for arrive in data["arrivals"]]

    def shipped():
        service, _, arrivals = floats()
        return shipped_another_way(arrivals, service)

    def late():
        _, patience, arrivals = floats()
        return [moment - arrive > patience for moment, arrive in zip(shipped(), arrivals)]

    def first():
        return late().index(True) if True in late() else None

    def rule():
        service, patience, arrivals = floats()
        return stepped(arrivals, service, patience)

    def later():
        return [place for place, moment in enumerate(rule()) if place > first() and moment is not None]

    def hints():
        service, patience, arrivals = floats()
        return hints_another_way(arrivals, service, patience, rule())

    def saved():
        return Fraction(max(shipped())) - Fraction(max([moment for moment in rule() if moment is not None], default=0.0))

    return [
        ("the input is service, patience and arrivals", lambda: isinstance(data, dict) and sorted(data) == sorted(INPUT)),
        ("twelve arrivals, as the title counts twelve requests", lambda: isinstance(data["arrivals"], list) and len(data["arrivals"]) == 12),
        ("every number a multiple of half a second, which one decimal writes exactly", lambda: all(half_second(value) for value in [data["service"], data["patience"], *data["arrivals"]])),
        ("a service time and a patience more than nothing", lambda: data["service"] > 0 and data["patience"] > 0),
        ("request 1 at the start of the clock", lambda: data["arrivals"][0] == 0),
        ("each request later than the one before", lambda: all(later_one > earlier for earlier, later_one in zip(data["arrivals"], data["arrivals"][1:]))),
        ("as shipped one answer at least after its caller left", lambda: first() is not None),
        ("as shipped every answer from the first that came too late on too late", lambda: all(late()[first():])),
        ("as shipped two answers at least in time", lambda: first() >= 2),
        ("as shipped two answers at least too late", lambda: 12 - first() >= 2),
        ("the ring on the late answers, 6 px outside them and 1.5 px wide, ends inside the canvas", lambda: x_at(max(shipped())) + 6 + 0.75 <= CANVAS),
        ("the words answered after the caller left start a character clear of the words answered in time, and end inside the canvas",
         lambda: x_at(shipped()[first()] - float(data["service"])) >= 70 + 17 * CHAR and x_at(shipped()[first()] - float(data["service"])) + 30 * CHAR <= CANVAS),
        ("two to six answers kept after the first refusal, whose rings close before the rings leave", lambda: len(later()) >= 2 and 0.2 + 0.5 * (len(later()) - 1) + 0.4 <= 3.4),
        ("two requests at least refused, as the caption counts the callers told", lambda: rule().count(None) >= 2),
        ("two different answers at least in the practice", lambda: len(set(hints())) >= 2),
        ("the refused list and its ring inside the outline of the seconds the replica is free",
         lambda: 33 * saved() - 14 - Fraction(63, 10) * len(refused_list(rule())) - 4 - 6 - Fraction(3, 4) >= 1 + Fraction(3, 4)),
    ]


def drawable(data):
    """Whether every condition holds of an input, asked in their order."""
    return all(holds() for _, holds in conditions(data))


def trace_worked_out(data):
    """The trace, worked out another way than the lesson's loops: both runs on the quarter-second clock of lesson_support,
    the totals counted from them, and the practice's answers counted out a quarter second at a time."""
    service, patience, arrivals = data["service"], data["patience"], data["arrivals"]
    shipped = stepped(arrivals, service)
    rule = stepped(arrivals, service, patience)
    hints = hints_another_way(arrivals, service, patience, rule)
    in_time_shipped = sum(1 for moment, arrive in zip(shipped, arrivals) if moment - arrive <= patience)
    return {
        "service": service,
        "patience": patience,
        "requests": [{"arrive": arrive, "shipped": moment, "late": moment - arrive > patience, "rule": kept} for arrive, moment, kept in zip(arrivals, shipped, rule)],
        "shipped": {"inTime": in_time_shipped, "late": len(arrivals) - in_time_shipped, "busyUntil": max(shipped)},
        "rule": {"inTime": sum(1 for kept, arrive in zip(rule, arrivals) if kept is not None and kept - arrive <= patience), "refused": rule.count(None),
                 "busyUntil": max([kept for kept in rule if kept is not None], default=0.0)},
        "practice": {"hints": hints, "early": sum(1 for hint in hints if hint > 1), "late": sum(1 for hint in hints if hint < 1)},
    }


def words(items):
    """Words as the captions join them."""
    return items[0] if len(items) == 1 else ", ".join(items[:-1]) + " and " + items[-1]


def captions_worked_out(data):
    """The seven captions, written from the trace worked out another way; what the limits fix is written as it is."""
    trace = trace_worked_out(data)
    service, patience, arrivals = data["service"], data["patience"], data["arrivals"]
    requests, shipped, rule = trace["requests"], trace["shipped"], trace["rule"]
    first = next(place for place, request in enumerate(requests) if request["late"])
    later = [str(place + 1) for place, request in enumerate(requests) if place > first and request["rule"] is not None]
    gaps = {later_one - earlier for earlier, later_one in zip(arrivals, arrivals[1:])}
    pace = f", one every {arrivals[1] - arrivals[0]:.1f} seconds" if len(gaps) == 1 else f" within {arrivals[-1]:.1f} seconds"
    hints = [f"{hint:.1f}" for hint in sorted(set(trace["practice"]["hints"]), reverse=True)]
    return [
        f"12 requests arrive{pace}. The replica needs {service:.1f} seconds for each, and a caller waits {patience:.1f}.",
        f"As shipped every request waits its turn. The first {first} are answered in time. Request {first + 1} is answered at {requests[first]['shipped']:.1f}, and its caller left at {arrivals[first] + patience:.1f}.",
        f"From then on every answer comes too late: {12 - first} answers, {(12 - first) * service:.1f} seconds of work for nobody, and the replica is busy until {shipped['busyUntil']:.1f}.",
        f"The rule looks at the line when a request arrives. Request {first + 1} would be answered {requests[first]['shipped'] - arrivals[first]:.1f} seconds after it came, so it is refused at the door.",
        f"Requests {words(later)} arrive when the wait has come down, and are answered in time: {12 - rule['refused']} of 12 in all, and no answer comes too late.",
        f"The replica is free at {rule['busyUntil']:.1f}, {shipped['busyUntil'] - rule['busyUntil']:.1f} seconds sooner, and {rule['refused']} callers were told at once.",
        f"Practice variation: tell a refused caller when to come back. The answers are {words(hints)} seconds, where the file that shipped said 1.0 every time.",
    ]


def lines_worked_out(data):
    """The four lines under the lanes of the finished picture, written from the trace worked out another way."""
    trace = trace_worked_out(data)
    service, patience = data["service"], data["patience"]
    first = next(place for place, request in enumerate(trace["requests"]) if request["late"])
    refused, hints = trace["rule"]["refused"], trace["practice"]["hints"]
    return [
        f"as shipped: {first} of 12 answered in time, {12 - first} after the caller left, busy until {trace['shipped']['busyUntil']:.1f}",
        f"with the rule: {12 - refused} of 12 answered in time, {refused} refused at the door, busy until {trace['rule']['busyUntil']:.1f}",
        f"refused when more than {patience - service:.1f} seconds of work stand before a request: {patience:.1f} of patience, less {service:.1f} for its answer",
        f"practice: of the {refused} refused, {sum(1 for hint in hints if hint > 1)} would come back too early after one second, and {sum(1 for hint in hints if hint < 1)} later than they had to",
    ]


class FurtherInputs(unittest.TestCase):
    """After each rest the figure replays two further sets of twelve requests for one replica, and turns away any input
    it could not draw truthfully. These pin both further sets to the lesson's functions, and the limits to their edges."""

    def claims_hold(self, data, trace, what):
        """What the captions say of an input, checked another way: the trace is what the quarter-second clock gives,
        every condition holds of it, and the real functions, called as the lesson calls them, do what the captions say:
        as shipped the first requests are answered in time and every one from the first late one on too late; the rule
        refuses that one first, answers the ones before it as shipped, and answers every request it keeps in time; the
        replica is free sooner; and the practice tells each refused caller the fewest seconds after which it would be
        accepted, in at least two different answers."""
        self.assertEqual(trace, trace_worked_out(data), what)
        for claim, holds in conditions(data):
            self.assertTrue(holds(), f"{what}: {claim}")
        service, patience, arrivals = data["service"], data["patience"], data["arrivals"]
        old, new = run_shipped(arrivals, service), run(arrivals, service, patience)
        self.assertEqual(old, shipped_another_way(arrivals, service), f"{what}: what shipped, worked out a third way")
        late = [moment - arrive > patience for moment, arrive in zip(old, arrivals)]
        first = late.index(True)
        self.assertEqual(late, [False] * first + [True] * (12 - first), f"{what}: the first are answered in time, and every one from the first late one on too late")
        self.assertEqual((in_time(arrivals, old, patience), busy_until(old)), (first, trace["shipped"]["busyUntil"]), what)
        self.assertGreaterEqual(min(first, 12 - first), 2, f"{what}: the captions count the answers in time and those too late in the plural")
        self.assertEqual((new[:first], new[first]), (old[:first], None), f"{what}: the rule answers the requests before the first late one as shipped, and refuses that one")
        kept = [place for place, moment in enumerate(new) if moment is not None]
        self.assertTrue(all(new[place] - arrivals[place] <= patience for place in kept), f"{what}: the rule answers every request it keeps in time")
        self.assertEqual(in_time(arrivals, new, patience), len(kept), f"{what}: no answer comes too late")
        self.assertLess(busy_until(new), busy_until(old), f"{what}: the replica is free sooner")
        away = practice_answer.refused(arrivals, service, patience)
        self.assertEqual([number for number, _, _ in away], [place + 1 for place, moment in enumerate(new) if moment is None], f"{what}: the practice refuses the requests the rule refuses")
        hints = [practice_answer.retry_after(arrive, free_at, service, patience) for _, arrive, free_at in away]
        self.assertEqual(hints, trace["practice"]["hints"], what)
        for (_, arrive, free_at), hint in zip(away, hints):
            back = arrive + hint
            self.assertLessEqual(max(back, free_at) + service - back, patience, f"{what}: a caller that comes back then is accepted, if nobody else has come")
            self.assertGreater(max(back - 0.25, free_at) + service - (back - 0.25), patience, f"{what}: and a quarter of a second sooner it is not")
        self.assertGreaterEqual(len(set(hints)), 2, f"{what}: the practice caption names two answers at least")
        self.assertEqual([caption for _, _, caption in captions_of(trace)], captions_worked_out(data), what)
        self.assertEqual(lines_of(trace), lines_worked_out(data), what)

    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        """After each rest the figure replays two further sets of twelve requests (alternate-inputs.json): a faster
        replica, 1.5 seconds for each answer, for callers who wait 4.0, with a request every half second; then the
        lesson's replica, for callers who wait 6.0, with a trickle, a burst and a calm that comes one every two seconds,
        whose last three as shipped wait 13 seconds and with the rule 5. Each trace (alternate-traces.json) is what the
        real functions give, and the captions say what was found."""
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        traces = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))
        self.assertEqual(len(inputs), 2)
        self.assertEqual([derive_trace(data) for data in inputs], traces)
        own = own_requests()
        self.assertEqual(derive_trace(own), derive_trace(), "the lesson's own requests are traced as before")
        every = [derive_trace(), *traces]
        for data, trace, what in zip([own, *inputs], every, ["the lesson", "the faster replica", "the burst"]):
            self.assertEqual(list(data), INPUT, what)
            self.assertEqual(limits_broken(data), [], what)
            self.claims_hold(data, trace, what)
        # The inputs, and for each the answers as shipped and with the rule, the requests refused and those kept after the
        # first refusal, the moments the replica is free, and the practice: the lesson's, the faster replica's and the
        # burst's.
        self.assertEqual(inputs, [{"service": 1.5, "patience": 4.0, "arrivals": [0.0, 0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0, 5.5]},
                                  {"service": 2.0, "patience": 6.0, "arrivals": [0.0, 1.0, 2.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0, 7.0, 9.0, 11.0]}])

        def facts(trace):
            requests = trace["requests"]
            first = next(place for place, request in enumerate(requests) if request["late"])
            return ([request["shipped"] for request in requests], [request["rule"] for request in requests],
                    [place + 1 for place, request in enumerate(requests) if request["rule"] is None],
                    [place + 1 for place, request in enumerate(requests) if place > first and request["rule"] is not None],
                    trace["shipped"]["busyUntil"], trace["rule"]["busyUntil"], trace["practice"])

        self.assertEqual([facts(trace) for trace in every], [
            ([2.0, 4.0, 6.0, 8.0, 10.0, 12.0, 14.0, 16.0, 18.0, 20.0, 22.0, 24.0], [2.0, 4.0, 6.0, None, None, None, 8.0, None, None, None, 10.0, None],
             [4, 5, 6, 8, 9, 10, 12], [7, 11], 24.0, 10.0, {"hints": [1.5, 1.0, 0.5, 1.5, 1.0, 0.5, 1.5], "early": 3, "late": 2}),
            ([1.5, 3.0, 4.5, 6.0, 7.5, 9.0, 10.5, 12.0, 13.5, 15.0, 16.5, 18.0], [1.5, 3.0, 4.5, None, 6.0, None, None, 7.5, None, None, 9.0, None],
             [4, 6, 7, 9, 10, 12], [5, 8, 11], 18.0, 9.0, {"hints": [0.5, 1.0, 0.5, 1.0, 0.5, 1.0], "early": 0, "late": 3}),
            ([2.0, 4.0, 6.0, 8.0, 10.0, 12.0, 14.0, 16.0, 18.0, 20.0, 22.0, 24.0], [2.0, 4.0, 6.0, 8.0, None, None, 10.0, None, None, 12.0, 14.0, 16.0],
             [5, 6, 8, 9], [7, 10, 11, 12], 24.0, 16.0, {"hints": [1.0, 0.5, 1.5, 1.0], "early": 1, "late": 1})])
        # The last three of the burst, one every two seconds, as fast as the replica answers: as shipped each waits 13
        # seconds behind the backlog, and with the rule 5.
        burst = traces[1]["requests"][-3:]
        self.assertEqual([(request["shipped"] - request["arrive"], request["rule"] - request["arrive"]) for request in burst], [(13.0, 5.0)] * 3)
        # The patience, how many are refused, when the replica is free with the rule, and how many answers it keeps after
        # the first refusal: no two inputs share one.
        features = [(trace["patience"], trace["rule"]["refused"], trace["rule"]["busyUntil"], len(facts(trace)[3])) for trace in every]
        for one in range(3):
            for other in range(one + 1, 3):
                for which, value in enumerate(features[one]):
                    self.assertNotEqual(value, features[other][which], f"each further input is other requests than the lesson's: {one}, {other}, {which}")
        self.assertEqual([lines_of(trace) for trace in traces], [lines_worked_out(data) for data in inputs])
        self.assertEqual([caption for _, _, caption in captions_of(derive_trace())], PUBLISHED_CAPTIONS, "the lesson's own captions are as before")
        self.assertEqual([[caption for _, _, caption in captions_of(trace)] for trace in traces], FURTHER_CAPTIONS)
        for trace in traces:
            for _, seconds, caption in captions_of(trace):
                self.assertLessEqual(len(caption) / seconds, 60)
                self.assertNotRegex(caption, "[\u2014\u2013]")

    def test_the_limits_of_the_figure_turn_away_what_it_cannot_draw_each_at_its_edge(self):
        """Each input at an edge is drawn, or refused at the limit it breaks: the same inputs as the node suite, whose
        model refuses each at the first of these keys, with its reason. Every limit refuses an input first, and a
        condition worked out here fails exactly where a limit does."""
        cases = limit_cases()
        self.assertEqual((len(cases), len({name for name, _, _ in cases})), (60, 60))
        for name, data, keys in cases:
            with self.subTest(name):
                self.assertEqual(limits_broken(data), keys)
                self.assertEqual(drawable(data), not keys)
        drawn = {name: data for name, data, keys in cases if not keys}
        self.assertEqual(len(drawn), 11)
        self.assertEqual({keys[0] for _, _, keys in cases if keys}, set(LIMITS), "every limit refuses an input first")
        # Where the two languages part, the limits read the input as the model does: JSON's true is a bool, which Python
        # counts as the number 1 and the model as no number; a whole number of JSON is a number in both; minus zero is
        # zero in both; a number twice as large as the largest double is no number to the model, so that half the largest
        # is the largest that doubles; and the clock of lesson_support, stepped a quarter second at a time, would take
        # longer than any run to reach the answers of half the largest double, where what shipped, worked out here, does
        # not count the seconds.
        by_name = {name: data for name, data, _ in cases}
        self.assertEqual((isinstance(True, int), True + 1, -0.0 == 0, 2 * (sys.float_info.max / 2) == sys.float_info.max, math.isinf(2 * 1e308)), (True, 2, True, True, True))
        for name, key in (("a patience that is true", "half"), ("whole seconds written as whole numbers", None), ("request 1 at minus zero, which is zero", None),
                          ("a service time so large that doubled it is endless", "half"), ("a service time of half the largest number", "intime"),
                          ("request 12 at 19.0, answered when its caller's patience runs out", "after"), ("callers who wait 17.0 seconds, as long as request 11 does", "wasted")):
            self.assertEqual(limits_broken(by_name[name]), [key] if key else [], name)
        # The clock runs 33 px a second from 70 px: the ring on the late answers, 6 px outside them and 1.5 px wide, ends
        # at 885.25 for a clock of 24.5 seconds, and at 901.75 for one of 25. The words answered after the caller left,
        # 30 characters of 6.3 px, start at 185.5 from 3.5 seconds, 14.7 px after the words answered in time, and at 169
        # from 3.0, inside them; they end at 886 from 19.0, and at 902.5 from 19.5. The sixth ring on an answer kept
        # after the first refusal has closed 3.1 seconds into its step, and a seventh would close at 3.6, after the rings
        # leave at 3.4.
        self.assertEqual((COUNT, LONGEST, WORDS, RINGS, CHAR), (12, 24.5, [3.5, 19], 6, 6.3))
        self.assertEqual([x_at(seconds) + 6 + 0.75 for seconds in (24.5, 25)], [885.25, 901.75])
        self.assertEqual([round(value, 6) for value in (x_at(3.5), x_at(3.5) - (70 + 16 * CHAR), x_at(3.0), 70 + 16 * CHAR, x_at(19) + 30 * CHAR, x_at(19.5) + 30 * CHAR)],
                         [185.5, 14.7, 169.0, 170.8, 886.0, 902.5])
        self.assertEqual([round(0.2 + 0.5 * (rings - 1) + 0.4, 6) for rings in (6, 7)], [3.1, 3.6])
        for name, data in drawn.items():
            with self.subTest(name):
                trace = derive_trace(data)
                self.claims_hold(data, trace, name)
                self.assertTrue(all(len(caption) / seconds <= 60 for _, seconds, caption in captions_of(trace)), name)

    def test_every_input_the_limits_allow_is_drawn_and_every_other_is_refused(self):
        """The lesson's requests for callers who wait 0.5 to 20.0 seconds; with a service time of 0.5 to 3.0 seconds;
        with request 12 at each half second from 6.0 to 30.0; with every request after the first 0.0 to 5.0 seconds
        later; the faster replica for callers who wait 1.5 to 19.0 seconds; the burst for callers who wait 2.0 to 20.0
        seconds; the burst with its last three 0.5 to 4.0 seconds apart; and twelve requests one every 0.5, 1.0 or 1.5
        seconds for callers who wait 2.5 to 8.0 seconds: the limits draw exactly those every condition holds of, worked
        out here, 12, 1, 16, 5, 3, 8, 6 and 9 of each, and refuse every other. The captions of each
        are read at 60 characters a second at most. The node suite holds the model to the same counts."""
        allowed = dict.fromkeys(SWEEP_KINDS, 0)
        swept = dict.fromkeys(SWEEP_KINDS, 0)
        fastest = 0
        longest = 0
        for kind, what, data in sweep_inputs():
            swept[kind] += 1
            allow = drawable(data)
            self.assertEqual(limits_broken(data) == [], allow, what)
            if allow:
                allowed[kind] += 1
                trace = derive_trace(data)
                self.claims_hold(data, trace, what)
                fastest = max([fastest] + [len(caption) / seconds for _, seconds, caption in captions_of(trace)])
                longest = max([longest] + [len(line) for line in lines_worked_out(data)])
        self.assertEqual(swept, {"patience": 40, "service": 6, "request 12": 49, "later": 11, "faster patience": 36, "burst patience": 37, "burst calm": 8, "paces": 36})
        self.assertEqual((allowed, longest), ({"patience": 12, "service": 1, "request 12": 16, "later": 5, "faster patience": 3, "burst patience": 8, "burst calm": 6, "paces": 9}, 108), "the counts allowed, and the longest line under the lanes in the sweep")
        self.assertLessEqual(fastest, 60)


def own_requests():
    """The lesson's own input, as the fixture holds it."""
    return json.loads((FIXTURES / "arrivals.json").read_text(encoding="utf-8"))


if __name__ == "__main__":
    unittest.main()
