"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: the totals of the rule are
compared with totals made another way, in one pass (lesson_support.py), on
seeded streams, for nights that are skipped, and for nights that run again
later. A seeded stream of sixty days is counted beside this file, in
test_measurements.py."""
import json
import random
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, run_alone, run_source_alone, stream, totals_another_way
from late_records import practice_answer, starter
from late_records.solution import NIGHTS, TICKETS, arrived_by, count, named, night_as_shipped, night_by_adding, night_by_the_rule, run

TRUTH = {1: 4, 2: 3, 3: 3, 4: 2}


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_twelve_tickets_of_four_days_and_four_of_them_late(self):
        late = [ticket for ticket in TICKETS if ticket[2] > ticket[1]]
        self.assertEqual([len(TICKETS), len({ticket[0] for ticket in TICKETS}), sorted({ticket[1] for ticket in TICKETS}), all(ticket[2] >= ticket[1] for ticket in TICKETS), [ticket[0] for ticket in late], {ticket[3] for ticket in late},
                          [ticket[2] - ticket[1] for ticket in late], sum(1 for ticket in TICKETS if ticket[3] == "mobile"), NIGHTS],
                         [12, 12, [1, 2, 3, 4], True, ["t3", "t4", "t7", "t10"], {"mobile"}, [1, 3, 1, 2], 5, [1, 2, 3, 4, 5]], "four tickets come one to three days late, all of them from the mobile app")

    def test_the_python_constructs_do_what_the_page_says(self):
        touched = set()
        for day in (3, 1, 3, 2, 1):
            touched.add(day)
        totals = {1: 2}
        totals[1] = totals.get(1, 0) + 1
        totals[4] = totals.get(4, 0) + 1
        copy = dict(totals)
        copy[1] = 9
        pair = ({"a": 1}, [[1], [2]])
        self.assertEqual([sorted(touched), len(touched), [night for night in (2, 3, 4, 5) if 2 < night <= 4], totals, copy, pair[0], sum({1: 4, 2: 3}.values()), 4 not in {1: 2}, f"{2:>5}|{'day 1':<10}|{4:>13}|", ", ".join(["1", "4"]), list(range(max(1, 2 - 2), 2 + 1))],
                         [[1, 2, 3], 3, [3, 4], {1: 3, 4: 1}, {1: 9, 4: 1}, {"a": 1}, 7, True, "    2|day 1     |            4|", "1, 4", [1, 2]], "a set holds each day once; a copy of a dictionary can change without the first one changing")

    def test_the_store_of_a_night_holds_what_has_arrived_and_count_counts_one_day_of_it(self):
        self.assertEqual([[len(arrived_by(TICKETS, night)) for night in (0, 1, 2, 3, 4, 5, 9)], [ticket[0] for ticket in arrived_by(TICKETS, 2)], arrived_by([], 3), [count(arrived_by(TICKETS, night), 1) for night in (0, 1, 2, 3, 4, 5)],
                          [count(TICKETS, day) for day in (1, 2, 3, 4, 5)], count([], 1), count([("a", 2, 2, "web"), ("b", 2, 9, "web")], 2)],
                         [[0, 2, 5, 8, 11, 12, 12], ["t1", "t2", "t3", "t5", "t6"], [], [0, 2, 3, 3, 4, 4], [4, 3, 3, 2, 0], 0, 2], "day 1 has two tickets in the store on its own night, a third a night later, and the fourth on night 4")

    def test_as_shipped_every_day_is_counted_once_and_the_late_tickets_are_in_no_total(self):
        totals, work = run(TICKETS, NIGHTS, night_as_shipped)
        self.assertEqual([totals, work, sum(totals.values()), len(TICKETS) - sum(totals.values())], [{1: 2, 2: 2, 3: 2, 4: 2, 5: 0}, [[1], [2], [3], [4], [5]], 8, 4], "8 of 12 tickets are in a total; the 4 late ones are in none")
        one = {}
        self.assertEqual([night_as_shipped(one, arrived_by(TICKETS, 2), 0, 2), one, night_as_shipped(one, arrived_by(TICKETS, 2), 1, 2), one], [[2], {2: 2}, [2], {2: 2}], "what shipped does not ask when it last ran")

    def test_by_the_rule_every_day_that_arrivals_touch_is_counted_again(self):
        totals, work = run(TICKETS, NIGHTS, night_by_the_rule)
        self.assertEqual([totals, work, sum(len(days) for days in work)], [TRUTH, [[1], [1, 2], [2, 3], [1, 4], [3]], 8], "night 4 goes back to day 1, and night 5 to day 3: 8 counts of a day in 5 nights")
        steps = {}
        seen = []
        for last, night in ((0, 1), (1, 2), (2, 3), (3, 4), (4, 5)):
            night_by_the_rule(steps, arrived_by(TICKETS, night), last, night)
            seen.append(dict(steps))
        self.assertEqual(seen, [{1: 2}, {1: 3, 2: 2}, {1: 3, 2: 3, 3: 2}, {1: 4, 2: 3, 3: 2, 4: 2}, {1: 4, 2: 3, 3: 3, 4: 2}], "the totals after each night")
        self.assertEqual([[ticket[0] for ticket in TICKETS if ticket[2] == night] for night in (1, 2, 4)], [["t1", "t2"], ["t3", "t5", "t6"], ["t4", "t11", "t12"]], "the trace on the page: what arrived on the nights 1, 2, and 4")
        quiet = {1: 4}
        self.assertEqual([night_by_the_rule(quiet, TICKETS, 5, 9), quiet, night_by_the_rule({}, [], 0, 3), night_by_the_rule({}, TICKETS, 3, 3)], [[], {1: 4}, [], []], "a night without arrivals counts nothing")

    def test_the_rule_gives_the_totals_of_everything_that_has_arrived(self):
        rng = random.Random(1181)
        for case in range(60):
            tickets = stream(seed=1182 + case, days=6)
            rng.shuffle(tickets)
            nights = [night for night in range(1, 22) if rng.random() < 0.7] + [22]
            totals = {}
            last = 0
            for night in nights:
                night_by_the_rule(totals, arrived_by(tickets, night), last, night)
                self.assertEqual(totals, totals_another_way(tickets, night), f"case {case}, night {night}, with nights that are skipped and tickets in any order")
                last = night
            self.assertEqual([run(tickets, nights, night_by_the_rule)[0], sum(totals.values())], [totals, len(tickets)])

    def test_a_second_run_of_a_night_changes_nothing_with_the_rule_and_counts_twice_by_adding(self):
        ruled, added, shipped = run(TICKETS, NIGHTS, night_by_the_rule)[0], run(TICKETS, NIGHTS, night_by_adding)[0], run(TICKETS, NIGHTS, night_as_shipped)[0]
        again_ruled, again_added = dict(ruled), dict(added)
        self.assertEqual([night_by_the_rule(again_ruled, TICKETS, 3, 4), again_ruled, night_by_adding(again_added, TICKETS, 3, 4), again_added, sum(again_added.values()), added, shipped],
                         [[1, 4], TRUTH, [1, 4], {1: 5, 2: 3, 3: 3, 4: 4}, 15, TRUTH, {1: 2, 2: 2, 3: 2, 4: 2, 5: 0}], "the three arrivals of night 4 are added a second time: 15 tickets in the totals where there are 12")
        for last, night in ((0, 1), (1, 2), (2, 3), (3, 4), (4, 5), (0, 5), (1, 4), (2, 9)):
            later = dict(ruled)
            night_by_the_rule(later, TICKETS, last, night)
            self.assertEqual(later, TRUTH, f"the run of ({last}, {night}] again, on the store of today, changes nothing")
        right_after = run(TICKETS, [1, 2, 3, 4], night_by_the_rule)[0]
        before = dict(right_after)
        night_by_the_rule(right_after, arrived_by(TICKETS, 4), 3, 4)
        self.assertEqual([right_after, before], [{1: 4, 2: 3, 3: 2, 4: 2}, {1: 4, 2: 3, 3: 2, 4: 2}], "and so does a second run right after the first, on the store of that night")

    def test_a_night_that_is_skipped(self):
        shipped, shipped_work = run(TICKETS, [1, 2, 3, 5], night_as_shipped)
        ruled, ruled_work = run(TICKETS, [1, 2, 3, 5], night_by_the_rule)
        added = run(TICKETS, [1, 2, 3, 5], night_by_adding)[0]
        self.assertEqual([shipped, 4 in shipped, shipped_work, ruled, ruled_work, added, run(TICKETS, [5], night_by_the_rule), run(TICKETS, [2, 4], night_by_the_rule)[0]],
                         [{1: 2, 2: 2, 3: 2, 5: 0}, False, [[1], [2], [3], [5]], TRUTH, [[1], [1, 2], [2, 3], [1, 3, 4]], TRUTH, (TRUTH, [[1, 2, 3, 4]]), {1: 4, 2: 3, 3: 2, 4: 2}], "as shipped day 4 has no total at all; with the rule night 5 asks what arrived since night 3")

    def test_by_adding_is_right_when_every_night_runs_once(self):
        totals, work = run(TICKETS, NIGHTS, night_by_adding)
        some = {3: 7}
        self.assertEqual([totals, work, night_by_adding({}, TICKETS, 0, 1), night_by_adding(some, TICKETS, 4, 5), some, night_by_adding({}, TICKETS, 1, 1)], [TRUTH, [[1], [1, 2], [2, 3], [1, 4], [3]], [1], [3], {3: 8}, []], "one is added to what is there")

    def test_run_remembers_the_last_night_and_named_puts_days_into_words(self):
        calls = []

        def spy(totals, store, last, night):
            calls.append((last, night, len(store), dict(totals)))
            totals[night] = True
            return [night]

        self.assertEqual([run(TICKETS, [2, 3, 7], spy), calls, run(TICKETS, [], spy)], [({2: True, 3: True, 7: True}, [[2], [3], [7]]), [(0, 2, 5, {}), (2, 3, 8, {2: True}), (3, 7, 12, {2: True, 3: True})], ({}, [])],
                         "each night gets the store of that night, and the night of the run before")
        self.assertEqual([named([3]), named([1, 4]), named([1, 2, 3])], ["day 3", "days 1, 4", "days 1, 2, 3"])

    def test_inputs_are_not_modified(self):
        tickets, nights = list(TICKETS), list(NIGHTS)
        for job in (night_as_shipped, night_by_adding, night_by_the_rule):
            run(TICKETS, NIGHTS, job)
        store = arrived_by(TICKETS, 3)
        kept = list(store)
        for job in (night_as_shipped, night_by_adding, night_by_the_rule):
            job({}, store, 2, 3)
        count(store, 1)
        self.assertEqual([TICKETS, NIGHTS, store, store is TICKETS], [tickets, nights, kept, False])


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its night_job replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def night_job(totals, store, last, night):")
        end = source.index("def run(tickets, nights):")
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
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: night 5 counts the days 3, 4, and 5; got [5]\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual([starter.TICKETS, starter.NIGHTS, starter.BACK, starter.run(TICKETS, NIGHTS), starter.count(TICKETS, 1), len(starter.arrived_by(TICKETS, 2))], [TICKETS, NIGHTS, 2, ({1: 2, 2: 2, 3: 2, 4: 2, 5: 0}, 5), 4, 5],
                         "as shipped the practice file is the job that shipped: every day is counted once")

    def test_starter_check_catches_a_version_that_counts_days_before_the_first(self):
        body = '''def night_job(totals, store, last, night):
    counted = []
    for day in range(night - BACK, night + 1):
        totals[day] = count(store, day)
        counted.append(day)
    return counted'''
        self.assertEqual(self.first_line_of(body), "NOT OK: night 2 counts the days 1 and 2, since there is no day before day 1; got [0, 1, 2]")

    def test_starter_check_catches_a_version_that_adds_to_a_total(self):
        body = '''def night_job(totals, store, last, night):
    counted = []
    for day in range(max(1, night - BACK), night + 1):
        totals[day] = totals.get(day, 0) + count(store, day)
        counted.append(day)
    return counted'''
        self.assertEqual(self.first_line_of(body), "NOT OK: a total is written over, so day 3 has 3 and day 4 has 2; got {1: 2, 3: 5, 4: 4, 5: 0}")

    def test_starter_check_catches_a_version_that_forgets_the_days_further_back(self):
        body = '''def night_job(totals, store, last, night):
    totals.clear()
    counted = []
    for day in range(max(1, night - BACK), night + 1):
        totals[day] = count(store, day)
        counted.append(day)
    return counted'''
        self.assertEqual(self.first_line_of(body), "NOT OK: a day that is further back keeps its total, so day 1 has 2; got {3: 3, 4: 2, 5: 0}")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def night_job(totals, store, last, night):
    counted = []
    day = night
    while day >= 1 and day >= night - BACK:
        totals[day] = count(store, day)
        counted.insert(0, day)
        day -= 1
    return counted'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_counts_the_last_days_again_and_misses_what_comes_later(self):
        job = practice_answer.night_job
        totals = {1: 2, 3: 2, 4: 2}
        self.assertEqual([job({}, TICKETS, 4, 5), job({}, TICKETS, 1, 2), job({}, TICKETS, 0, 1), job(totals, TICKETS, 4, 5), totals, practice_answer.BACK], [[3, 4, 5], [1, 2], [1], [3, 4, 5], {1: 2, 3: 3, 4: 2, 5: 0}, 2])
        self.assertEqual([practice_answer.run(TICKETS, NIGHTS), practice_answer.run(TICKETS, [1, 2, 3, 5]), practice_answer.run([], [1, 2])], [({1: 3, 2: 3, 3: 3, 4: 2, 5: 0}, 12), ({1: 3, 2: 3, 3: 3, 4: 2, 5: 0}, 9), ({1: 0, 2: 0}, 3)],
                         "t4 comes three days after day 1, one day too late for a look back of two: 11 of 12; a night that is skipped is made up for by the next one")
        for case in range(30):
            tickets = stream(seed=1190 + case, days=8)
            totals, counts = practice_answer.run(tickets, list(range(1, 23)))
            late = sum(1 for ticket in tickets if ticket[2] - ticket[1] > 2)
            self.assertEqual([sum(totals.values()), counts], [len(tickets) - late, 1 + 2 + 3 * 20], f"case {case}: exactly the tickets that are more than two days late are in no total")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        solution = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual([answer.count("# --- answer begins ---"), answer.count("# --- answer ends ---")], [1, 1])

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        self.assertEqual(segment(answer, "import sys", "# --- answer begins ---"), segment(source, "import sys", "def night_job(totals, store, last, night):"))
        self.assertEqual(segment(answer, "def run(tickets, nights):"), segment(source, "def run(tickets, nights):"))
        self.assertEqual(segment(source, "# A ticket: its name, the day it was written", "def night_job(totals, store, last, night):"), segment(solution, "# A ticket: its name, the day it was written", "def night_as_shipped(totals, store, last, night):"), "the practice file has the tickets, the nights, the store, and the count of the worked example")
        self.assertIn("    totals[night] = count(store, night)\n    return [night]\n\n\ndef run", source)


def derive_trace():
    """Everything the animation shows, from the real functions: the
    tickets, and for each of the three jobs what every night counted and
    the totals after it; the tickets that arrived late; a second run of
    one night; a night that is skipped; and the practice variation."""
    days = sorted({ticket[1] for ticket in TICKETS})

    def way(job):
        totals = {}
        nights = []
        last = 0
        for night in NIGHTS:
            counted = job(totals, arrived_by(TICKETS, night), last, night)
            nights.append({"night": night, "counted": counted, "totals": [totals.get(day) for day in days]})
            last = night
        return {"nights": nights, "inTotal": sum(totals[day] for day in days if day in totals), "counts": sum(len(one["counted"]) for one in nights)}

    ruled, added = run(TICKETS, NIGHTS, night_by_the_rule)[0], run(TICKETS, NIGHTS, night_by_adding)[0]
    again_ruled, again_added = dict(ruled), dict(added)
    again = NIGHTS[-2]
    night_by_the_rule(again_ruled, TICKETS, again - 1, again)
    night_by_adding(again_added, TICKETS, again - 1, again)
    without = [night for night in NIGHTS if night != again]
    skipped_shipped, skipped_ruled = run(TICKETS, without, night_as_shipped)[0], run(TICKETS, without, night_by_the_rule)[0]
    looked, counts = practice_answer.run(TICKETS, NIGHTS)
    late = [ticket for ticket in TICKETS if ticket[2] > ticket[1]]
    return {"days": days, "nights": NIGHTS, "tickets": [list(ticket) for ticket in TICKETS], "truth": [count(TICKETS, day) for day in days],
            "shipped": way(night_as_shipped), "adding": way(night_by_adding), "rule": way(night_by_the_rule),
            "late": [ticket[0] for ticket in late], "lateSources": sorted({ticket[3] for ticket in late}),
            "again": {"night": again, "adding": sum(again_added.values()), "rule": sum(again_ruled.values())},
            "skipped": {"night": again, "shippedHasDay": again in skipped_shipped, "rule": sum(skipped_ruled.values())},
            "practice": {"back": practice_answer.BACK, "totals": [looked.get(day) for day in days], "inTotal": sum(looked[day] for day in days), "counts": counts,
                         "missed": [ticket[0] for ticket in TICKETS if ticket[2] - ticket[1] > practice_answer.BACK]}}


class AnimationFixtures(unittest.TestCase):
    def test_tickets_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "tickets.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"tickets": [list(ticket) for ticket in TICKETS], "nights": NIGHTS, "practice": {"back": practice_answer.BACK}})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), trace)
        self.assertEqual([trace["truth"], [one["totals"] for one in trace["shipped"]["nights"]][-1], [one["counted"] for one in trace["rule"]["nights"]], trace["rule"]["nights"][1]["totals"], trace["shipped"]["inTotal"], trace["rule"]["inTotal"], trace["shipped"]["counts"], trace["rule"]["counts"],
                          trace["late"], trace["lateSources"], trace["again"], trace["skipped"], trace["practice"]],
                         [[4, 3, 3, 2], [2, 2, 2, 2], [[1], [1, 2], [2, 3], [1, 4], [3]], [3, 2, None, None], 8, 12, 5, 8, ["t3", "t4", "t7", "t10"], ["mobile"], {"night": 4, "adding": 15, "rule": 12}, {"night": 4, "shippedHasDay": False, "rule": 12},
                          {"back": 2, "totals": [3, 3, 3, 2], "inTotal": 11, "counts": 12, "missed": ["t4"]}])


if __name__ == "__main__":
    unittest.main()
