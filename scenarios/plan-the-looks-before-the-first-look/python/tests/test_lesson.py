"""Checks of the worked example and the practice variation.

The lesson files are run alone, the way a learner would run them, and what
they print is compared with the fixtures byte for byte. The functions are
checked on the ten looks of the lesson and on small inputs made for one
purpose each. The same functions on two thousand seeded evaluations are
measured in test_measurements.py."""
import json
import math
import random
import statistics
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, run_alone, run_source_alone
from trace_support import derive_trace
from planned_looks import practice_answer, starter
from planned_looks.solution import ALARM, LOOKS, apart, better, bound_for, first_beyond, told

NORMAL = statistics.NormalDist()


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_ten_looks_at_500_tickets(self):
        distances = [round(apart(only_a, only_b), 2) for tickets, only_a, only_b in LOOKS]
        self.assertEqual([len(LOOKS), [tickets for tickets, only_a, only_b in LOOKS], distances, ALARM, all(LOOKS[place][1] >= LOOKS[place - 1][1] and LOOKS[place][2] >= LOOKS[place - 1][2] for place in range(1, 10)),
                          all(only_a + only_b <= tickets for tickets, only_a, only_b in LOOKS), [place + 1 for place, distance in enumerate(distances) if distance >= 1.96], max(distances)],
                         [10, [50, 100, 150, 200, 250, 300, 350, 400, 450, 500], [1.15, 1.88, 2.12, 1.72, 1.41, 1.17, 0.97, 0.68, 0.54, 0.41], 0.05, True, True, [3], 2.12],
                         "ten looks, fifty tickets apart; the counts only grow; the prompts are further apart than 1.96 at the third look and at no other, and never as far as 2.81")

    def test_the_python_constructs_do_what_the_page_says(self):
        seen = []
        for number, (tickets, only_a, only_b) in enumerate([(50, 4, 8), (100, 7, 16)], start=1):
            seen.append((number, tickets, only_a, only_b))

        def early(values):
            for value in values:
                if value > 1:
                    return value
            return None

        number, tickets, distance = (3, 150, 2.12)
        self.assertEqual([seen, round(NORMAL.inv_cdf(0.975), 3), round(NORMAL.inv_cdf(0.5), 3), round(NORMAL.cdf(1.96), 3), abs(-2.12), abs(2.12), math.sqrt(12) == 12 ** 0.5, early([0, 2, 3]), early([0, 1]), early([]) is None,
                          [1, 2, 3][-1], (3, 150, 2.12)[:2], (number, tickets, distance), f"{2.1213:.2f}", f"{2.0:.2f}", round(1 / 0.05), None is None, 0.0 == 0],
                         [[(1, 50, 4, 8), (2, 100, 7, 16)], 1.96, 0.0, 0.975, 2.12, 2.12, True, 2, None, True, 3, (3, 150), (3, 150, 2.12), "2.12", "2.00", 20, True, True],
                         "enumerate counts from 1 beside a triple that is taken apart; inv_cdf gives the value that a normal number stays under with a given chance, 1.96 for 0.975; a return inside a loop ends the function at the first "
                         "value that fits, and None comes back when none does")
        with self.assertRaises(statistics.StatisticsError):
            NORMAL.inv_cdf(1.0)

    def test_as_shipped_the_first_look_beyond_the_bound_for_one_look_ends_the_evaluation(self):
        one = bound_for(1, ALARM)
        stopped = first_beyond(LOOKS, one)
        self.assertEqual([round(one, 4), stopped[:2], round(stopped[2], 4), better(stopped[2]), told(stopped), first_beyond(LOOKS[3:], one), round(apart(*LOOKS[-1][1:]), 4), first_beyond(LOOKS[-1:], one)],
                         [1.96, (3, 150), 2.1213, "B", "look 3, after 150 tickets, is at 2.12: prompt B ships", None, 0.4082, None],
                         "the third look is at 2.12, beyond 1.96, and prompt B ships after 150 tickets. No later look is beyond the bound, and the last one, after 500 tickets, is at 0.41: one look at the end would have called no difference")

    def test_apart_counts_only_the_tickets_that_one_prompt_got_right(self):
        self.assertEqual([apart(0, 0), apart(4, 8) == 4 / math.sqrt(12), apart(8, 4) == -4 / math.sqrt(12), apart(5, 5), apart(0, 4), apart(4, 0), apart(0, 1), round(apart(46, 50), 4), apart(100, 100), round(apart(10, 22), 4),
                          apart(1, 3) == apart(4, 12) / 2],
                         [0.0, True, True, 0.0, 2.0, -2.0, 1.0, 0.4082, 0.0, 2.1213, True],
                         "the tickets that both prompts got right or both got wrong are not in the count; with no ticket apart the distance is nothing, and it is below nothing when prompt A is ahead. Four times the tickets with the "
                         "same shares are twice as far apart")
        # On seeded counts the distance is the number of tickets that speak for B, less the half that chance would give, in units of the spread of as many coin tosses.
        rng = random.Random(1511)
        for round_ in range(300):
            only_a, only_b = int(rng.random() * 60), int(rng.random() * 60)
            tosses = only_a + only_b
            want = 0.0 if tosses == 0 else (only_b - tosses / 2) / (math.sqrt(tosses) / 2)
            self.assertAlmostEqual(apart(only_a, only_b), want, places=12, msg=f"round {round_}")

    def test_bound_for_shares_one_chance_of_a_false_alarm_among_the_looks(self):
        self.assertEqual([round(bound_for(1, 0.05), 4), round(bound_for(10, 0.05), 4), round(bound_for(2, 0.05), 4), round(bound_for(20, 0.05), 4), round(bound_for(1, 0.01), 4), round(bound_for(5, 0.05), 4) == round(bound_for(1, 0.01), 4),
                          [bound_for(looks, 0.05) < bound_for(looks + 1, 0.05) for looks in range(1, 30)].count(False)],
                         [1.96, 2.807, 2.2414, 3.0233, 2.5758, True, 0],
                         "1.96 for one look and 2.81 for each of ten; five looks at 0.05 have the bound of one look at 0.01; every look more raises the bound")
        # The chances that the looks spend add up to the one chance, whatever the number of looks.
        for looks in (1, 2, 3, 7, 10, 20, 100):
            self.assertAlmostEqual(looks * 2 * (1 - NORMAL.cdf(bound_for(looks, 0.05))), 0.05, places=12, msg=f"{looks} looks")
        with self.assertRaises(ZeroDivisionError):
            bound_for(0, 0.05)
        with self.assertRaises(statistics.StatisticsError):
            bound_for(1, 0.0)

    def test_with_the_rule_no_look_is_beyond_the_shared_bound_and_the_evaluation_runs_to_its_end(self):
        shared = bound_for(len(LOOKS), ALARM)
        self.assertEqual([round(shared, 4), first_beyond(LOOKS, shared), told(first_beyond(LOOKS, shared)), first_beyond(LOOKS, 2.12), first_beyond(LOOKS, 2.13), first_beyond([], 1.96), first_beyond(LOOKS, 0.0)[:2],
                          first_beyond([(50, 9, 1)], 1.96)[:2], round(first_beyond([(50, 9, 1)], 1.96)[2], 4), told(first_beyond([(50, 9, 1)], 1.96)), first_beyond([(50, 0, 0), (100, 0, 4)], 2.0), first_beyond([(50, 0, 0), (100, 0, 4)], 2.01)],
                         [2.807, None, "no look is beyond it", (3, 150, apart(10, 22)), None, None, (1, 50), (1, 50), -2.5298, "look 1, after 50 tickets, is at -2.53: prompt A ships", (2, 100, 2.0), None],
                         "no look reaches 2.81, so nothing is called; a look that is exactly at the bound counts as beyond it; a look at which prompt A is far ahead stops the evaluation as well, for prompt A")

    def test_better_and_told_say_which_prompt_a_distance_speaks_for(self):
        self.assertEqual([better(2.12), better(-2.12), better(0.01), better(0.0), told(None), told((3, 150, 2.1213)), told((1, 50, -3.0)), told((10, 500, 2.004))],
                         ["B", "A", "B", "A", "no look is beyond it", "look 3, after 150 tickets, is at 2.12: prompt B ships", "look 1, after 50 tickets, is at -3.00: prompt A ships", "look 10, after 500 tickets, is at 2.00: prompt B ships"])

    def test_inputs_are_not_modified(self):
        looks = list(LOOKS)
        first_beyond(LOOKS, 1.96)
        first_beyond(LOOKS, 2.81)
        self.assertEqual(LOOKS, looks)


class PracticeVariation(unittest.TestCase):
    # The answer of the practice variation, as text: each wrong version below is this text with one part changed.
    ANSWER = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8").split("# --- answer begins ---\n")[1].split("# --- answer ends ---")[0].rstrip()
    SHARE = "        share = alarm * number / parts"

    def edited_starter(self, body):
        """The starter with its bounds replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def bounds(count, alarm):")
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
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: the bound of look 2 is 2.81, no lower than that of look 1; the share of a look grows with its number\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        shipped = starter.bounds(10, 0.05)
        self.assertEqual([len(shipped), sorted(set(round(bound, 4) for bound in shipped)), starter.first_beyond(starter.LOOKS, shipped), starter.bounds(1, 0.05) == [starter.bound_for(1, 0.05)]], [10, [2.807], None, True],
                         "as shipped every look has the bound 2.81, and no look of the practice evaluation is beyond it")

    def test_starter_check_catches_a_version_that_numbers_the_looks_from_nothing(self):
        body = self.ANSWER.replace("    for number in range(1, count + 1):", "    for number in range(count):")
        self.assertEqual(self.first_line_of(body), "NOT OK: a look with a share of nothing has no bound; the first look has the number 1")

    def test_starter_check_catches_a_version_whose_shares_do_not_add_up_to_the_one_chance(self):
        self.assertEqual(self.first_line_of(self.ANSWER.replace(self.SHARE, "        share = alarm * number / count")), "NOT OK: the bounds spend a chance of 0.2750, and the looks share one of 0.05; the shares add up to the whole chance, and no more")
        self.assertEqual(self.first_line_of(self.ANSWER.replace("        out.append(statistics.NormalDist().inv_cdf(1 - share / 2))", "        out.append(statistics.NormalDist().inv_cdf(1 - share))")),
                         "NOT OK: the bounds spend a chance of 0.1000, and the looks share one of 0.05; the shares add up to the whole chance, and no more")

    def test_starter_check_catches_a_version_that_gives_the_early_looks_the_larger_shares(self):
        self.assertEqual(self.first_line_of(self.ANSWER.replace(self.SHARE, "        share = alarm * (count + 1 - number) / parts")),
                         "NOT OK: the bound of look 2 is 2.64, no lower than that of look 1; the share of a look grows with its number")

    def test_starter_check_catches_a_version_whose_shares_grow_another_way(self):
        body = self.ANSWER.replace("    parts = count * (count + 1) / 2", "    parts = count * (count + 1) * (2 * count + 1) / 6").replace(self.SHARE, "        share = alarm * number * number / parts")
        self.assertEqual(self.first_line_of(body), "NOT OK: the bounds go from 3.83 to 2.48; with shares in proportion to the number of the look they go from 3.32 to 2.61")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def bounds(count, alarm):
    normal = statistics.NormalDist()
    parts = sum(range(1, count + 1))
    return [normal.inv_cdf(1 - alarm * number / parts / 2) for number in range(1, count + 1)]'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"), "the parts added up with sum and range, and the bounds in one line")

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_gives_every_look_a_share_in_proportion_to_its_number(self):
        module = practice_answer
        planned = module.bounds(10, 0.05)
        found = module.first_beyond(module.LOOKS, planned)
        self.assertEqual([[round(bound, 3) for bound in planned], found[:2], round(found[2], 4), module.first_beyond(module.LOOKS, [module.bound_for(10, 0.05)] * 10), module.bounds(1, 0.05) == [module.bound_for(1, 0.05)], module.bounds(0, 0.05),
                          [round(bound, 4) for bound in module.bounds(2, 0.06)], module.first_beyond(module.LOOKS, []), module.first_beyond(module.LOOKS, planned[:9]), module.first_beyond([(50, 0, 16)], [3.9])[:2],
                          [round(module.apart(only_a, only_b), 2) for tickets, only_a, only_b in module.LOOKS]],
                         [[3.317, 3.118, 2.997, 2.908, 2.838, 2.779, 2.728, 2.684, 2.644, 2.609], (10, 500), 2.7603, None, True, [], [round(NORMAL.inv_cdf(0.99), 4), round(NORMAL.inv_cdf(0.98), 4)], None, None, (1, 50),
                          [0.89, 1.26, 1.52, 1.77, 2.05, 2.24, 2.39, 2.47, 2.61, 2.76]],
                         "the bounds go down from 3.32 to 2.61, and the tenth look, at 2.76, is the first beyond its own; with the same share for every look the bound is 2.81 and nothing is found. One look has the bound of one look")
        # For any number of looks the shares are in proportion to the number of the look, and add up to the one chance.
        for count in (1, 2, 3, 7, 10, 20):
            for alarm in (0.05, 0.01, 0.2):
                spent = [2 * (1 - NORMAL.cdf(bound)) for bound in module.bounds(count, alarm)]
                self.assertAlmostEqual(sum(spent), alarm, places=12, msg=f"{count} looks at {alarm}")
                for number, share in enumerate(spent, start=1):
                    self.assertAlmostEqual(share / spent[0], number, places=6, msg=f"look {number} of {count} at {alarm}")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        def outside(name, start_mark, end_mark):
            source = (PACKAGE / name).read_text(encoding="utf-8")
            body = source.split('"""', 2)[2]
            return body[:body.index(start_mark)], body[body.index(end_mark) + len(end_mark):]

        before_answer, after_answer = outside("practice_answer.py", "# --- answer begins ---\n", "# --- answer ends ---\n")
        before_starter, after_starter = outside("starter.py", "def bounds(count, alarm):", "    return out\n")
        self.assertEqual([before_answer, after_answer], [before_starter, after_starter])
        worked = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        for name in ("apart", "bound_for"):
            body = worked[worked.index(f"def {name}("):]
            self.assertIn(body[:body.index("\n\n\n")], before_starter, f"{name} of the practice file is {name} of the worked example")
        self.assertEqual([starter.LOOKS, starter.ALARM, len(starter.LOOKS), [tickets for tickets, only_a, only_b in starter.LOOKS]], [practice_answer.LOOKS, ALARM, 10, [tickets for tickets, only_a, only_b in LOOKS]],
                         "the practice file has another evaluation with ten looks at the same tickets")


class Fixtures(unittest.TestCase):
    def test_looks_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "looks.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"alarm": ALARM, "looks": [list(look) for look in LOOKS], "practice": [list(look) for look in starter.LOOKS]})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        self.assertEqual(trace, json.loads(json.dumps(derive_trace())))
        self.assertEqual([trace["one"], trace["shared"], trace["shipped"], trace["rule"], trace["looks"][2], trace["practice"]["shipped"]["found"], trace["practice"]["answer"]["found"], trace["practice"]["answer"]["bounds"][0],
                          trace["practice"]["answer"]["bounds"][9], trace["practice"]["shipped"]["bounds"][0]],
                         [1.959964, 2.807034, {"look": 3, "tickets": 150, "apart": 2.12132, "better": "B"}, None, {"tickets": 150, "onlyA": 10, "onlyB": 22, "apart": 2.12132}, None,
                          {"look": 10, "tickets": 500, "apart": 2.760262, "better": "B"}, 3.317247, 2.608616, 2.807034])


if __name__ == "__main__":
    unittest.main()
