"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every count of right decisions
is compared with one found another way, from the four kinds of decision
(lesson_support.py). The seeded property checks and the measurement of what
shipped live beside this file in test_measurements.py."""
import copy
import json
import random
import unittest

from lesson_support import FIXTURES, PACKAGE, RUNS, draw, expected, kinds, run_alone, run_source_alone
from threshold_choice import practice_answer, starter
from threshold_choice.solution import CANDIDATES, SPLIT, TICKETS, accuracy, best_threshold, report, report_shipped, right

FIRST, OTHER = TICKETS[:SPLIT], TICKETS[SPLIT:]
RIGHT = {"all": [11, 12, 14, 18, 20, 19, 19, 18, 16], "first": [4, 5, 5, 8, 9, 9, 11, 10, 9], "other": [7, 7, 9, 10, 11, 10, 8, 8, 7]}


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_one_draw_of_24_tickets_and_nine_thresholds(self):
        self.assertEqual([len(TICKETS), SPLIT, CANDIDATES], [24, 12, [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9]])
        self.assertEqual([sum(1 for score, urgent in part if urgent) for part in (TICKETS, FIRST, OTHER)], [11, 4, 7])
        self.assertEqual(len({score for score, urgent in TICKETS}), 24, "no two tickets have the same score")
        self.assertTrue(all(score not in CANDIDATES for score, urgent in TICKETS), "and no score stands on a threshold")
        self.assertEqual(TICKETS, draw(random.Random(RUNS["lesson_seed"]), 24), "the tickets are one draw from the model that the measurement draws from")

    def test_a_slice_cuts_a_list_and_a_comparison_is_a_value(self):
        self.assertEqual([[1, 2, 3, 4][:2], [1, 2, 3, 4][2:], [1, 2, 3, 4][:0]], [[1, 2], [3, 4], []])
        self.assertEqual([(0.7 >= 0.5) == True, (0.3 >= 0.5) == False, (0.3 >= 0.5) == True, 0.5 >= 0.5], [True, True, False, True], "a comparison gives True or False, which can be compared again")
        best = None
        self.assertTrue(best is None or 1 / 0, "or does not look at its second part when the first is true")
        self.assertEqual([not [], not [1]], [True, False], "an empty list counts as false")
        threshold, share = 0.5, 20 / 24
        self.assertEqual([f"{share:.1%}", f"{11 / 12:.1%}", f"{8 / 12:.1%}", f"{threshold:<6}|", f"{7:<4}|"], ["83.3%", "91.7%", "66.7%", "0.5   |", "7   |"])
        one, two, three = report(FIRST, OTHER, CANDIDATES)
        self.assertEqual([one, round(two, 4), round(three, 4)], [0.7, 0.9167, 0.6667], "three values come back, and three names take them")

    def test_right_counts_the_tickets_that_a_threshold_decides_rightly(self):
        for name, part in (("all", TICKETS), ("first", FIRST), ("other", OTHER)):
            self.assertEqual([right(part, threshold) for threshold in CANDIDATES], RIGHT[name], name)
            for threshold in CANDIDATES:
                hits, misses, alarms, passes = kinds(part, threshold)
                self.assertEqual(right(part, threshold), hits + passes, (name, threshold))
        self.assertEqual([right([(0.5, True)], 0.5), right([(0.5, False)], 0.5), right([(0.49, True)], 0.5), right([(0.49, False)], 0.5)], [1, 0, 0, 1],
                         "a score that reaches the threshold is flagged")
        self.assertEqual([right([], 0.5), right(TICKETS, 0.0), right(TICKETS, 1.0)], [0, 11, 13], "with every ticket flagged the urgent ones are right, and with none the others")

    def test_accuracy_is_the_share_of_right_decisions(self):
        self.assertEqual([accuracy(TICKETS, 0.5), accuracy(FIRST, 0.7), accuracy(OTHER, 0.7), accuracy([(0.9, True)], 0.5)], [20 / 24, 11 / 12, 8 / 12, 1.0])
        with self.assertRaises(ValueError) as caught:
            accuracy([], 0.5)
        self.assertEqual(str(caught.exception), "no tickets to decide on")

    def test_best_threshold_is_the_first_of_the_candidates_with_the_most_right_decisions(self):
        self.assertEqual([best_threshold(TICKETS, CANDIDATES), best_threshold(FIRST, CANDIDATES), best_threshold(OTHER, CANDIDATES)], [0.5, 0.7, 0.5])
        tied = [(0.35, False), (0.75, True)]
        self.assertEqual([right(tied, 0.4), right(tied, 0.5), right(tied, 0.6), right(tied, 0.7)], [2, 2, 2, 2])
        self.assertEqual([best_threshold(tied, [0.4, 0.5, 0.6, 0.7]), best_threshold(tied, [0.7, 0.6, 0.5, 0.4])], [0.4, 0.7], "of several that are equally good, the one that was tried first")
        self.assertEqual([best_threshold(FIRST, [0.3]), best_threshold(FIRST, []), best_threshold(FIRST, [0.9, 0.7, 0.1])], [0.3, None, 0.7])
        for part in (TICKETS, FIRST, OTHER):
            chosen = best_threshold(part, CANDIDATES)
            self.assertEqual(right(part, chosen), max(right(part, threshold) for threshold in CANDIDATES))

    def test_what_shipped_reports_on_the_tickets_that_the_threshold_was_chosen_on(self):
        self.assertEqual(report_shipped(TICKETS, CANDIDATES), (0.5, 20 / 24))
        self.assertEqual(report_shipped(FIRST, CANDIDATES), (0.7, 11 / 12), "on the first twelve alone it would have reported 91.7 percent")
        threshold, reported = report_shipped(TICKETS, CANDIDATES)
        self.assertTrue(all(reported >= accuracy(TICKETS, other) for other in CANDIDATES), "what it reports is the highest of the nine numbers, whatever the tickets are")

    def test_report_chooses_on_one_part_and_reports_on_the_other(self):
        self.assertEqual(report(FIRST, OTHER, CANDIDATES), (0.7, 11 / 12, 8 / 12))
        self.assertEqual(report(OTHER, FIRST, CANDIDATES), (0.5, 11 / 12, 9 / 12), "the other way round: again better on the part that the choice saw")
        self.assertEqual(report(TICKETS, TICKETS, CANDIDATES), (0.5, 20 / 24, 20 / 24), "with one set for both there is nothing to compare")
        self.assertLess(accuracy(OTHER, 0.7), accuracy(OTHER, 0.5), "on the other part another threshold would have been better, and the report does not use it")

    def test_the_report_has_its_limits(self):
        self.assertEqual(round(1 / len(OTHER), 3), 0.083, "one ticket is more than eight points of the report")
        even, odd = TICKETS[::2], TICKETS[1::2]
        threshold, seen, unseen = report(even, odd, CANDIDATES)
        self.assertEqual([threshold, round(seen, 4), round(unseen, 4)], [0.5, 0.9167, 0.75], "another split of the same tickets gives another threshold and another report")
        self.assertEqual(report_shipped(TICKETS, CANDIDATES)[0], 0.5, "and the threshold chosen on all 24 is the one that half of them chose")

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy([TICKETS, CANDIDATES])
        report(FIRST, OTHER, CANDIDATES)
        report_shipped(TICKETS, CANDIDATES)
        self.assertEqual([TICKETS, CANDIDATES], before)


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its worth replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def worth(tickets, threshold):")
        end = source.index("def best_threshold(tickets, candidates):")
        return source[:start] + body + "\n\n\n" + source[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    def version(self, miss, alarm, hit="pass"):
        return f'''def worth(tickets, threshold):
    cost = 0
    for score, urgent in tickets:
        flagged = score >= threshold
        if urgent and not flagged:
            {miss}
        if flagged and not urgent:
            {alarm}
        if flagged == urgent:
            {hit}
    return -cost'''

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: an urgent ticket that is not flagged costs 5, so the worth is -5; got 0\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual([starter.worth(FIRST, threshold) for threshold in CANDIDATES], RIGHT["first"], "as shipped, the worth is the number of right decisions")
        self.assertEqual(starter.best_threshold(FIRST, CANDIDATES), 0.7)

    def test_starter_check_catches_a_version_that_lets_a_false_alarm_cost_nothing(self):
        self.assertEqual(self.first_line_of(self.version("cost += MISS", "pass")), "NOT OK: a flagged ticket that is not urgent costs 1, so the worth is -1; got 0")

    def test_starter_check_catches_a_version_that_pays_for_right_decisions(self):
        self.assertEqual(self.first_line_of(self.version("cost += MISS", "cost += ALARM", "cost -= 1")), "NOT OK: two right decisions cost nothing, so the worth is 0; got 2")

    def test_starter_check_catches_a_version_that_keeps_only_the_last_cost(self):
        self.assertEqual(self.first_line_of(self.version("cost = MISS", "cost = ALARM")), "NOT OK: the costs are added up: two misses and one false alarm are worth -11; got -5")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def worth(tickets, threshold):
    misses = 0
    alarms = 0
    for score, urgent in tickets:
        if urgent:
            if score < threshold:
                misses += 1
        elif score >= threshold:
            alarms += 1
    return -(MISS * misses + ALARM * alarms)'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_makes_a_miss_cost_five_times_a_false_alarm(self):
        worth = practice_answer.worth
        self.assertEqual([practice_answer.TICKETS, practice_answer.CANDIDATES, practice_answer.SPLIT, practice_answer.MISS, practice_answer.ALARM], [TICKETS, CANDIDATES, SPLIT, 5, 1],
                         "the practice has the tickets of the worked example")
        self.assertEqual([worth([(0.3, True)], 0.5), worth([(0.8, False)], 0.5), worth([(0.8, True), (0.2, False)], 0.5), worth([(0.3, True), (0.8, False), (0.4, True)], 0.5), worth([], 0.5)], [-5, -1, 0, -11, 0])
        self.assertEqual([-worth(FIRST, threshold) for threshold in CANDIDATES], [8, 7, 7, 4, 7, 7, 5, 10, 15])
        for part in (FIRST, OTHER, TICKETS):
            for threshold in CANDIDATES:
                hits, misses, alarms, passes = kinds(part, threshold)
                self.assertEqual(worth(part, threshold), -(5 * misses + alarms), threshold)
        self.assertEqual([practice_answer.best_threshold(FIRST, CANDIDATES), -worth(FIRST, 0.4), -worth(OTHER, 0.4), -worth(OTHER, 0.7)], [0.4, 4, 2, 20])
        self.assertEqual(practice_answer.best_threshold([(0.35, False), (0.75, True)], [0.4, 0.5]), 0.4, "of two that are equally good, the first")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        first = "import sys"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(source, first, "def worth(tickets, threshold):"))
        self.assertEqual(segment(answer, "def best_threshold(tickets, candidates):"), segment(source, "def best_threshold(tickets, candidates):"))
        self.assertEqual(segment(source, "CANDIDATES = [", "def worth("), segment(text, "CANDIDATES = [", "def right("), "the practice has the tickets of the worked example")
        self.assertIn("        if flagged == urgent:\n            count += 1\n    return count\n", source)


def derive_trace():
    """Everything the animation shows, from the real functions: every ticket
    with its score, whether it is urgent, and its part; the right decisions
    of every threshold on all the tickets and on each part; what shipped
    and what the rule report; which tickets of the report part the chosen
    threshold decides wrongly; and the practice variation."""
    first, other = TICKETS[:SPLIT], TICKETS[SPLIT:]
    shipped_threshold, shipped_accuracy = report_shipped(TICKETS, CANDIDATES)
    threshold, seen, unseen = report(first, other, CANDIDATES)
    chosen = practice_answer.best_threshold(first, CANDIDATES)

    def wrong(threshold_value):
        return [place for place, (score, urgent) in enumerate(TICKETS) if (score >= threshold_value) != urgent]

    return {
        "candidates": CANDIDATES,
        "split": SPLIT,
        "tickets": [{"score": score, "urgent": urgent, "part": "first" if place < SPLIT else "other"} for place, (score, urgent) in enumerate(TICKETS)],
        "right": {"all": [right(TICKETS, value) for value in CANDIDATES], "first": [right(first, value) for value in CANDIDATES], "other": [right(other, value) for value in CANDIDATES]},
        "shipped": {"threshold": shipped_threshold, "right": right(TICKETS, shipped_threshold), "percent": round(100 * shipped_accuracy, 1), "wrong": wrong(shipped_threshold)},
        "rule": {"threshold": threshold, "seen": right(first, threshold), "unseen": right(other, threshold), "seenPercent": round(100 * seen, 1), "unseenPercent": round(100 * unseen, 1),
                 "wrong": wrong(threshold)},
        "practice": {"miss": practice_answer.MISS, "alarm": practice_answer.ALARM, "threshold": chosen, "cost": -practice_answer.worth(other, chosen), "costBefore": -practice_answer.worth(other, threshold)},
    }


class AnimationFixtures(unittest.TestCase):
    def test_tickets_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "tickets.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"candidates": CANDIDATES, "split": SPLIT, "tickets": [list(ticket) for ticket in TICKETS], "practice": {"miss": practice_answer.MISS, "alarm": practice_answer.ALARM}})

    def test_expected_trace_is_what_the_solution_does(self):
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), derive_trace())


if __name__ == "__main__":
    unittest.main()
