"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: the plans and the play of a
plan are compared with ones made another way (lesson_support.py), on the 24
minutes of the lesson and on seeded loads. A seeded day of 1,440 minutes is
measured beside this file, in test_measurements.py."""
import json
import math
import random
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, plan_another_way, run_alone, run_another_way, run_source_alone
from steady_scale import practice_answer, starter
from steady_scale.solution import CAPACITY, LOADS, START, WARMUP, WINDOW, as_shipped, by_the_rule, row, run, wanted

SHIPPED = as_shipped(LOADS, START, CAPACITY)
RULED = by_the_rule(LOADS, START, CAPACITY, WINDOW)
RAMP = [12, 14, 18, 22, 27, 33, 38, 44, 49, 47, 41, 36, 29, 24, 18, 13, 12, 11, 12, 11]


def totals(plan, loads=LOADS, capacity=CAPACITY, warmup=WARMUP):
    """The starts, the requests turned away, and the replica minutes of a plan."""
    ready, away, starts, paid = run(plan, loads, capacity, warmup)
    return starts, sum(away), paid


def seeded_loads(rng, minutes=60):
    """A seeded load that wanders: every minute a little more or less than the one before, and now and then a jump."""
    loads, level = [], 5 + int(rng.random() * 40)
    for _ in range(minutes):
        level = max(0, level + int(rng.random() * 13) - 6)
        if rng.random() < 0.08:
            level = int(rng.random() * 60)
        loads.append(level)
    return loads


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_twenty_four_minutes_of_a_load_that_wobbles(self):
        wants = [wanted(load, CAPACITY) for load in LOADS]
        self.assertEqual([len(LOADS), sum(LOADS), min(LOADS), max(LOADS), CAPACITY, WARMUP, WINDOW, START, wants, sum(1 for earlier, later in zip(wants, wants[1:]) if earlier != later)],
                         [24, 529, 11, 35, 10, 2, 5, 3, [3, 4, 3, 4, 3, 4, 3, 4, 3, 4, 2, 2, 4, 3, 2, 4, 2, 2, 2, 2, 2, 2, 2, 2], 15], "the number of replicas that the load wants changes 15 times in 24 minutes")

    def test_the_python_constructs_do_what_the_page_says(self):
        numbers = [3, 4, 3, 4, 2]
        pairs = []
        for place, number in enumerate(numbers[:2]):
            pairs.append((place, number))
        ready, away, starts, paid = ([1], [0], 2, 3)
        self.assertEqual([[0] * 3, [7] * 0, [0, 0] + [5] * 2, numbers[:2], numbers[:9], numbers[:-1], numbers[max(0, 1 - 5):1], numbers[max(0, 4 - 2):4], max(numbers[1:3]), pairs, math.ceil(31 / 10), math.ceil(30 / 10), math.ceil(0 / 10), max(0, -4),
                          f"{7:>3}|{12:>3}|{'plan':<10}|", starts + paid, row("  plan", [3, 3, 4]), row("minute", range(3)), row("x", [123, 5]), row("a label that is long", [1])],
                         [[0, 0, 0], [], [0, 0, 5, 5], [3, 4], [3, 4, 3, 4, 2], [3, 4, 3, 4], [3], [3, 4], 4, [(0, 3), (1, 4)], 4, 3, 0, 0, "  7| 12|plan      |", 5, "  plan      3  3  4", "minute      0  1  2", "x         123  5", "a label that is long  1"],
                         "a list times a number repeats it; a slice that begins before the list begins at its start; a number in three places is pushed to the right")

    def test_wanted_is_the_load_divided_by_what_one_replica_answers_rounded_up(self):
        self.assertEqual([wanted(load, 10) for load in (0, 1, 9, 10, 11, 20, 21, 35)] + [wanted(35, 7), wanted(36, 7), wanted(12.5, 10), type(wanted(31, 10))], [0, 1, 1, 1, 2, 2, 3, 4, 5, 6, 2, int],
                         "one request too many for the replicas that are there needs one replica more; a minute without requests wants none")

    def test_as_shipped_the_plan_for_a_minute_is_what_the_minute_before_needed(self):
        self.assertEqual([SHIPPED, len(SHIPPED), SHIPPED[1:] == [wanted(load, CAPACITY) for load in LOADS[:-1]], as_shipped([31], 2, 10), as_shipped([31, 5], 2, 10), as_shipped([31, 5, 99], 2, 10), as_shipped([35, 36], 1, 7)],
                         [[3, 3, 4, 3, 4, 3, 4, 3, 4, 3, 4, 2, 2, 4, 3, 2, 4, 2, 2, 2, 2, 2, 2, 2], 24, True, [2], [2, 4], [2, 4, 1], [1, 5]], "the first minute has the replicas that were there, and the load of the last minute plans nothing")
        self.assertEqual(sum(1 for earlier, later in zip(SHIPPED, SHIPPED[1:]) if earlier != later), 15, "as shipped the plan changes 15 times")

    def test_by_the_rule_the_plan_is_the_most_wanted_in_the_window_before(self):
        self.assertEqual([RULED, by_the_rule(LOADS, START, CAPACITY, 1) == SHIPPED, by_the_rule([31, 5, 5, 5, 5], 2, 10, 3), by_the_rule([31, 5, 5, 5, 5], 2, 10, 99), by_the_rule([5, 5, 31, 5], 1, 10, 2), by_the_rule([31], 2, 10, 5)],
                         [[3, 3, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 2, 2, 2], True, [2, 4, 4, 4, 1], [2, 4, 4, 4, 4], [1, 1, 1, 4], [2]],
                         "a busy minute holds the plan up for as many minutes as the window is long, and no longer; the replicas of the first minute are not in the window")
        self.assertEqual([sum(1 for earlier, later in zip(RULED, RULED[1:]) if earlier != later), RULED.index(2), [wanted(load, CAPACITY) for load in LOADS[16:21]]], [2, 21, [2, 2, 2, 2, 2]], "the plan of the rule changes twice: up at minute 2, and down at minute 21, after five minutes that want 2")
        wants = [wanted(load, CAPACITY) for load in LOADS]
        self.assertEqual([wants[max(0, minute - WINDOW):minute] for minute in (1, 2, 3, 20, 21)], [[3], [3, 4], [3, 4, 3], [4, 2, 2, 2, 2], [2, 2, 2, 2, 2]], "the trace on the page")
        rng = random.Random(1221)
        for case in range(60):
            loads = seeded_loads(rng)
            for window in (1, 2, 5, 9):
                plan = by_the_rule(loads, 3, 10, window)
                self.assertEqual(plan, plan_another_way(loads, 3, 10, window), f"case {case}, window {window}")
                self.assertTrue(all(plan[minute] >= wanted(loads[minute - 1], 10) for minute in range(1, len(loads))), "the plan is never under what the minute before needed: it rises at once")
            narrow, wide = by_the_rule(loads, 3, 10, 2), by_the_rule(loads, 3, 10, 5)
            self.assertTrue(all(more >= fewer for fewer, more in zip(narrow, wide)), f"case {case}: a longer window never plans fewer replicas")

    def test_run_plays_a_plan_against_the_load(self):
        self.assertEqual([run([2, 2, 2], [15, 20, 25], 10, 2), run([1, 2, 2, 2, 2], [10, 20, 20, 20, 20], 10, 2), run([1, 2, 2], [10, 20, 20], 10, 0), run([2, 3, 2, 3, 3, 3], [20, 30, 30, 30, 30, 30], 10, 2), run([3, 2, 3, 3, 3], [30, 20, 30, 30, 30], 10, 2)],
                         [([2, 2, 2], [0, 0, 5], 0, 6), ([1, 1, 1, 2, 2], [0, 10, 10, 0, 0], 1, 9), ([1, 2, 2], [0, 0, 0], 1, 5), ([2, 2, 2, 2, 2, 3], [0, 10, 10, 10, 10, 0], 2, 16), ([3, 2, 2, 2, 3], [0, 0, 10, 10, 0], 1, 14)],
                         "a replica answers two minutes after its start; one that is stopped while it loads was paid for and answered nothing; a replica that is stopped and wanted again loads again")
        rng = random.Random(1222)
        for case in range(60):
            loads = seeded_loads(rng)
            plan = [1 + int(rng.random() * 6) for _ in loads]
            for warmup in (0, 1, 3):
                mine = run(plan, loads, 10, warmup)
                self.assertEqual(mine, run_another_way(plan, loads, 10, warmup), f"case {case}, a warmup of {warmup}")
                self.assertTrue(all(up <= planned for up, planned in zip(mine[0], plan)) and mine[3] == sum(plan), "never more replicas ready than planned, and every planned replica is paid for")

    def test_as_shipped_the_fourth_replica_is_never_ready(self):
        ready, away, starts, paid = run(SHIPPED, LOADS, CAPACITY, WARMUP)
        self.assertEqual([max(ready), ready, away, starts, sum(away), paid, sum(1 for count in away if count), max(SHIPPED)], [3, [3] * 11 + [2] * 13, [0, 1, 0, 3, 0, 4, 0, 2, 0, 5, 0, 0, 13, 10, 0, 11, 0, 0, 0, 0, 0, 0, 0, 0], 9, 49, 69, 8, 4],
                         "9 starts and never more than 3 replicas ready, though the plan says 4 in seven minutes: 49 of 529 requests are turned away, in 8 minutes")
        self.assertEqual(totals(SHIPPED, warmup=0), (9, 39, 69), "a replica that needed no time to load would still be a minute late: 39 requests")

    def test_with_the_rule_one_start_serves_the_whole_busy_spell(self):
        ready, away, starts, paid = run(RULED, LOADS, CAPACITY, WARMUP)
        self.assertEqual([ready, away, starts, sum(away), paid, ready.index(4), ready[20:]], [[3, 3, 3, 3] + [4] * 17 + [2] * 3, [0, 1, 0, 3] + [0] * 20, 1, 4, 88, 4, [4, 2, 2, 2]],
                         "one start, ready from minute 4 on: 4 requests are turned away while it loads, and none after; 88 replica minutes where what shipped paid 69")
        self.assertEqual([run(RULED, LOADS, CAPACITY, WARMUP) == run_another_way(RULED, LOADS, CAPACITY, WARMUP), run(SHIPPED, LOADS, CAPACITY, WARMUP) == run_another_way(SHIPPED, LOADS, CAPACITY, WARMUP)], [True, True])

    def test_a_longer_window_trades_replica_minutes_for_starts(self):
        self.assertEqual([totals(by_the_rule(LOADS, START, CAPACITY, window)) for window in (1, 2, 3, 4, 5, 6, 8, 99)], [(9, 49, 69), (4, 28, 79), (1, 4, 84), (1, 4, 86), (1, 4, 88), (1, 4, 90), (1, 4, 94), (1, 4, 94)],
                         "here a window of 3 minutes is enough, since no dip is longer than 2; every minute more costs 2 replica minutes and gains nothing")

    def test_on_a_load_that_rises_and_falls_once_the_rule_only_costs(self):
        shipped, ruled = as_shipped(RAMP, 2, CAPACITY), by_the_rule(RAMP, 2, CAPACITY, WINDOW)
        self.assertEqual([totals(shipped, RAMP), totals(ruled, RAMP), shipped[:12] == ruled[:12], ruled[12:]], [(3, 60, 62), (3, 60, 74), True, [5, 5, 5, 5, 4, 3, 3, 2]],
                         "on the way up the two plans are the same, and both are late by the minute of looking and the two of loading: 60 requests either way; on the way down the rule holds each replica longer, 12 replica minutes more")

    def test_inputs_are_not_modified(self):
        loads, plan = list(LOADS), list(RULED)
        as_shipped(loads, START, CAPACITY)
        by_the_rule(loads, START, CAPACITY, WINDOW)
        run(plan, loads, CAPACITY, WARMUP)
        self.assertEqual([loads, plan], [LOADS, RULED])


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its wanted replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def wanted(load, capacity, least=1):")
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
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: a minute without requests still keeps 1 replica; got 0\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual([starter.CAPACITY, starter.NIGHT, [starter.wanted(load, 10) for load in (0, 9, 10, 11, 35)], starter.wanted(5, 10, 2)], [CAPACITY, [12, 6, 0, 0, 0, 7, 15], [wanted(load, 10) for load in (0, 9, 10, 11, 35)], 1],
                         "as shipped the practice file has the wanted of the worked example, and its floor is not used")

    def test_starter_check_catches_a_version_that_adds_the_floor(self):
        body = '''def wanted(load, capacity, least=1):
    return least + math.ceil(load / capacity)'''
        self.assertEqual(self.first_line_of(body), "NOT OK: 25 requests a minute need 3 replicas, with a floor of 1 as without; got 4")

    def test_starter_check_catches_a_version_that_keeps_the_floor_only_in_an_empty_minute(self):
        body = '''def wanted(load, capacity, least=1):
    if load == 0:
        return least
    return math.ceil(load / capacity)'''
        self.assertEqual(self.first_line_of(body), "NOT OK: with a floor of 2, a minute of 5 requests keeps 2 replicas; got 1")
        always_one = '''def wanted(load, capacity, least=1):
    return max(1, math.ceil(load / capacity))'''
        self.assertEqual(self.first_line_of(always_one), "NOT OK: with a floor of 2, a minute of 5 requests keeps 2 replicas; got 1")
        on_the_load = '''def wanted(load, capacity, least=1):
    return math.ceil(max(load, least) / capacity)'''
        self.assertEqual(self.first_line_of(on_the_load), "NOT OK: with a floor of 2, a minute of 5 requests keeps 2 replicas; got 1")

    def test_starter_check_catches_a_version_that_takes_a_floor_of_zero_for_no_floor(self):
        body = '''def wanted(load, capacity, least=1):
    least = least or 1
    return max(least, math.ceil(load / capacity))'''
        self.assertEqual(self.first_line_of(body), "NOT OK: a caller who passes a floor of 0 means none; got 1")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def wanted(load, capacity, least=1):
    count = math.ceil(load / capacity)
    if count < least:
        count = least
    return count'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_never_wants_fewer_replicas_than_the_floor(self):
        floor = practice_answer.wanted
        self.assertEqual([[floor(load, 10) for load in practice_answer.NIGHT], [floor(load, 10, 2) for load in practice_answer.NIGHT], [floor(load, 10, 0) for load in practice_answer.NIGHT], floor(0, 10), floor(25, 10), floor(5, 10, 2), floor(0, 10, 0), floor(31, 10, least=9)],
                         [[2, 1, 1, 1, 1, 1, 2], [2, 2, 2, 2, 2, 2, 2], [2, 1, 0, 0, 0, 1, 2], 1, 3, 2, 0, 9], "with a floor of 0 the function is the one of the worked example")
        rng = random.Random(1223)
        for case in range(200):
            load, capacity, least = int(rng.random() * 90), 1 + int(rng.random() * 12), int(rng.random() * 5)
            self.assertEqual([floor(load, capacity, least), floor(load, capacity, 0)], [max(least, wanted(load, capacity)), wanted(load, capacity)], f"case {case}")
        night = practice_answer.NIGHT
        kept = [floor(load, 10) for load in night]
        bare = [wanted(load, 10) for load in night]
        self.assertEqual([run([2] + bare[:-1], night, 10, WARMUP)[1], run([2] + kept[:-1], night, 10, WARMUP)[1]], [[0, 0, 0, 0, 0, 7, 15], [0, 0, 0, 0, 0, 0, 5]],
                         "played as shipped, the night without a floor turns away the first requests of the morning, 7 and then 15, since no replica is left; with a floor of 1 it turns away 5")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        solution = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual([answer.count("# --- answer begins ---"), answer.count("# --- answer ends ---")], [1, 1])

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        self.assertEqual(segment(answer, "import math", "# --- answer begins ---"), segment(source, "import math", "def wanted(load, capacity, least=1):"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(source, 'if __name__ == "__main__":'))
        self.assertEqual(segment(source, "CAPACITY = 10 ", "\n# The requests of each minute of a night."), segment(solution, "CAPACITY = 10 ", "WARMUP = 2 "), "the practice file has the capacity of the worked example")
        self.assertIn('    """Your change goes here. As shipped: `least` is not used."""\n    return math.ceil(load / capacity)\n\n\nif __name__', source)


def derive_trace():
    """Everything the animation shows, from the real functions: the load
    and what it wants, each plan with the replicas that are ready and the
    requests that are turned away in every minute and with its totals,
    the minutes at which the plan of the rule falls, and the practice
    variation."""
    out = {"capacity": CAPACITY, "warmup": WARMUP, "window": WINDOW, "start": START, "loads": LOADS, "wants": [wanted(load, CAPACITY) for load in LOADS]}
    for name, plan in (("shipped", SHIPPED), ("ruled", RULED)):
        ready, away, starts, paid = run(plan, LOADS, CAPACITY, WARMUP)
        out[name] = {"plan": plan, "ready": ready, "away": away, "starts": starts, "lost": sum(away), "paid": paid}
    out["falls"] = [minute for minute in range(1, len(RULED)) if RULED[minute] < RULED[minute - 1]]
    night = practice_answer.NIGHT
    out["practice"] = {"night": night, "least": 1, "plain": [wanted(load, CAPACITY) for load in night], "kept": [practice_answer.wanted(load, CAPACITY) for load in night]}
    return out


class AnimationFixtures(unittest.TestCase):
    def test_loads_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "loads.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"capacity": CAPACITY, "warmup": WARMUP, "window": WINDOW, "start": START, "loads": LOADS, "practice": {"night": practice_answer.NIGHT, "least": 1}})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), trace)
        self.assertEqual([trace["wants"][:6], trace["shipped"]["plan"][:6], trace["shipped"]["ready"][:6], trace["shipped"]["away"][:6], [trace["shipped"][key] for key in ("starts", "lost", "paid")], trace["ruled"]["plan"][:6], trace["ruled"]["ready"][:6],
                          [trace["ruled"][key] for key in ("starts", "lost", "paid")], trace["falls"], trace["practice"]],
                         [[3, 4, 3, 4, 3, 4], [3, 3, 4, 3, 4, 3], [3, 3, 3, 3, 3, 3], [0, 1, 0, 3, 0, 4], [9, 49, 69], [3, 3, 4, 4, 4, 4], [3, 3, 3, 3, 4, 4], [1, 4, 88], [21],
                          {"night": [12, 6, 0, 0, 0, 7, 15], "least": 1, "plain": [2, 1, 0, 0, 0, 1, 2], "kept": [2, 1, 1, 1, 1, 1, 2]}])


if __name__ == "__main__":
    unittest.main()
