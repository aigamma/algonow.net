"""Measurements behind the claims of the page, and checks of the fixtures.

A seeded teacher writes soft labels for 1,000 tickets, 600 of them before the
class returns was added. A small student is trained on the rows, read by place
and by name with the functions of the lesson files, and asked about 2,000
other tickets; ten runs. Every number that the page gives for those runs is
pinned here, the two main ones are worked out a second time without the
lesson's functions, and the fixtures are held against what the lesson files
do.

The tickets, the teacher and the student are made up. The numbers show what
reading a share under another name does to a student; they are not numbers of
a real model."""
import json
import math
import unittest

from lesson_support import APPENDED, CENTER, FIXTURES, MIX_NEW, MIX_OLD, NEW, OLD, RUN, measured, other_orders, practice_measured, rewritten, set_orders, world
from trace_support import BY_HAND, TOPS, derive_reading, derive_trace
from class_names import practice_answer, solution, starter


class TheSeededRuns(unittest.TestCase):
    def test_a_run_has_600_rows_from_before_the_class_was_added_and_400_from_after(self):
        rows, asked = world(RUN["seed"])
        old = [row for row in rows if row["classes"] == OLD]
        new = [row for row in rows if row["classes"] == NEW]
        self.assertEqual([len(rows), len(old), len(new), len(asked), sorted({row["gold"] for row in old}), sorted({row["gold"] for row in new}), sorted({kind for kind, point in asked}), all(abs(sum(row["shares"]) - 1) < 1e-9 for row in rows),
                          all(len(row["shares"]) == len(row["classes"]) for row in rows), sorted(CENTER), round(sum(MIX_OLD.values()), 9), round(sum(MIX_NEW.values()), 9), APPENDED, round(math.dist(CENTER["returns"], CENTER["shipping"]), 2),
                          min(round(math.dist(CENTER[one], CENTER[other]), 2) for one in OLD for other in OLD if one < other)],
                         [1000, 600, 400, 2000, OLD, NEW, NEW, True, True, NEW, 1.0, 1.0, OLD + ["returns"], 1.62, 4.24],
                         "600 rows with the four classes of before and 400 with the five of today, each with shares that add up to one; the student is asked about 2,000 tickets of today. The centers of returns and shipping are 1.62 apart, where no two other classes "
                         "are nearer than 4.24")

    def test_the_runs_are_the_same_every_time_and_another_seed_gives_another(self):
        world.cache_clear()
        first = world(RUN["seed"])
        world.cache_clear()
        self.assertEqual([world(RUN["seed"]) == first, world(RUN["seed"] + 1) == first], [True, False])

    def test_by_place_every_old_row_that_the_teacher_gave_to_shipping_teaches_returns_and_no_sum_shows_it(self):
        found = measured()
        named, taught = 0, set()
        for number in range(RUN["runs"]):
            for row in world(RUN["seed"] + number)[0]:
                if row["classes"] == OLD and solution.top(row["shares"], row["classes"])[0] == "shipping":
                    named += 1
                    taught.add(solution.top(solution.by_place(row, NEW), NEW)[0])
        self.assertEqual([found["rows"], found["moved"], found["short"], found["refused by a check of the lengths"], named, sorted(taught)], [10000, 1785, 0, 6000, 1785, ["returns"]],
                         "of 10,000 rows the reading by place changes what 1,785 teach: every one of the old rows that the teacher gave to shipping now teaches returns; no row adds up to anything but one; and a check of the lengths would refuse the 6,000 old rows")

    def test_as_shipped_the_student_is_right_for_71_in_100_tickets_and_for_5_in_100_about_shipping(self):
        self.assertEqual([measured()["shipped"], measured(40)["shipped"]], [[0.71, 0.048, 0.969], [0.699, 0.0, 0.968]],
                         "trained on the rows read by place the student is right for 71.0% of the tickets, for 4.8% of those about shipping and for 96.9% of those about returns: it calls a parcel that does not come a return")

    def test_with_the_rule_it_is_right_for_84_in_100_and_the_old_rows_still_carry_the_old_mix_of_classes(self):
        found = measured()
        self.assertEqual([found["rule"], found["rule, shares of the new rows"], found["new rows only"], measured(40)["rule"], measured(40)["rule, shares of the new rows"], measured(40)["new rows only"]],
                         [[0.837, 0.903, 0.411], [0.845, 0.757, 0.711], [0.844, 0.735, 0.742], [0.796, 0.952, 0.04], [0.834, 0.772, 0.607], [0.832, 0.724, 0.696]],
                         "read by name the student is right for 83.7%, for 90.3% of the shipping tickets and for 41.1% of the returns tickets, since the old rows say that no ticket is about returns; with how common a class is taken from the rows of today it is right "
                         "for 84.5%, and with those rows alone for 84.4%. With 40 rows of today in place of 400 the three are 79.6%, 83.4% and 83.2%")

    def test_a_second_calculation_from_scratch_agrees(self):
        results = {"shipped": [], "rule": []}
        for number in range(RUN["runs"]):
            rows, asked = world(RUN["seed"] + number)
            for way in results:
                sums = {name: [0.0, 0.0, 0.0, 0.0] for name in NEW}
                for row in rows:
                    names = NEW if way == "shipped" else row["classes"]
                    for name, share in zip(names, row["shares"]):
                        sums[name][3] += share
                        for axis in range(3):
                            sums[name][axis] += share * row["point"][axis]
                total = sum(sums[name][3] for name in NEW)
                right = 0
                for kind, point in asked:
                    scores = {}
                    for name in NEW:
                        if sums[name][3] > 0:
                            scores[name] = -sum((point[axis] - sums[name][axis] / sums[name][3]) ** 2 for axis in range(3)) / (2 * RUN["spread"] ** 2) + math.log(sums[name][3] / total)
                    right += max(scores, key=scores.get) == kind
                results[way].append(right / len(asked))
        self.assertEqual([round(sum(values) / len(values), 3) for values in results.values()], [measured()["shipped"][0], measured()["rule"][0]])
        self.assertEqual([measured()["shipped"][0], measured()["rule"][0]], [0.71, 0.837])

    def test_a_list_of_classes_that_only_grows_is_read_right_by_place(self):
        same = 0
        for number in range(RUN["runs"]):
            for row in rewritten(world(RUN["seed"] + number)[0], APPENDED):
                same += dict(zip(APPENDED, solution.by_place(row, APPENDED))) == dict(zip(NEW, solution.by_name(row, NEW)))
        self.assertEqual([measured()["appended"], measured()["rule"], same, sorted(APPENDED) == APPENDED, sorted(APPENDED) == NEW], [[0.837, 0.903, 0.411], [0.837, 0.903, 0.411], 10000, False, True],
                         "with the new class at the end of the list, where sorting the names puts it before shipping, every one of the 10,000 rows gives each class by place the share that it has by name, and the student is the same")

    def test_another_order_of_the_same_names_is_read_wrong_by_place_and_a_check_of_the_lengths_lets_it_through(self):
        found = other_orders()
        self.assertEqual([[row["order"] for row in found], [row["in place"] for row in found], [row["shipped"] for row in found], [row["rule"] for row in found], [row["refused"] for row in found], all(sorted(row["order"]) == NEW for row in found)],
                         [[["account", "billing", "other", "shipping", "returns"], ["account", "billing", "returns", "shipping", "other"], ["billing", "returns", "account", "other", "shipping"], ["shipping", "returns", "billing", "account", "other"],
                           ["billing", "returns", "shipping", "account", "other"], ["billing", "shipping", "account", "returns", "other"]], [3, 2, 1, 0, 0, 1], [0.645, 0.458, 0.196, 0.017, 0.016, 0.125], [0.843] * 6, [0] * 6, True],
                         "with rows that were all written after the class was added, in six seeded orders of the five names, the student that reads by place is right for 64.5% with three names in their place and for 1.6% with none; read by name it is right "
                         "for 84.3% whatever the order, and every row has five shares, so a check of the lengths refuses none")

    def test_a_set_of_the_names_comes_out_in_another_order_from_one_run_of_python_to_the_next(self):
        orders = set_orders()
        self.assertEqual([len(orders) > 10, all(sorted(eval(order)) == NEW for order in orders), sorted(set(NEW)) == NEW], [True, True, True],
                         "in 20 runs of Python that differ in the seed of their hashes alone, the five names come out of a set in more than ten orders; sorted, a set is in one order every time")

    def test_practice_as_shipped_the_rows_that_still_say_misc_are_refused_and_the_answer_reads_them(self):
        self.assertEqual(practice_measured(), {"rows": 10000, "refused": 6000, "the answer reads a renamed row as the row with its new name": True, "without the refused rows": [0.844, 0.735, 0.742], "with the answer": [0.845, 0.757, 0.711]},
                         "with the old rows still saying misc, the practice file as shipped refuses 6,000 of 10,000 rows and the answer reads every one as the row with its new name; the student is right for 84.4% without the refused rows and for 84.5% with them")


class ThePage(unittest.TestCase):
    def test_the_numbers_of_the_page_are_those_of_the_worked_example(self):
        rows = solution.ROWS
        self.assertEqual([[solution.top(row["shares"], row["classes"]) for row in rows], [solution.top(solution.by_place(row, solution.CLASSES), solution.CLASSES) for row in rows], [solution.top(solution.by_name(row, solution.CLASSES), solution.CLASSES) for row in rows],
                          solution.by_place(rows[0], solution.CLASSES), solution.by_name(rows[0], solution.CLASSES), solution.by_name(rows[3], solution.CLASSES), practice_answer.by_name(starter.ROWS[4], starter.CLASSES)],
                         [[("shipping", 0.9), ("billing", 0.9), ("returns", 0.8), ("account", 0.85)], [("returns", 0.9), ("billing", 0.9), ("returns", 0.8), ("billing", 0.85)], [("shipping", 0.9), ("billing", 0.9), ("returns", 0.8), ("account", 0.85)],
                          [0.02, 0.03, 0.05, 0.9, 0.0], [0.02, 0.03, 0.05, 0.0, 0.9], [0.85, 0.04, 0.08, 0.01, 0.02], [0.1, 0.05, 0.7, 0.0, 0.15]])


class TheFixtures(unittest.TestCase):
    def test_rows_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "rows.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"classes": solution.CLASSES, "rows": solution.ROWS, "practice": {"renamed": starter.RENAMED, "row": starter.ROWS[4]}})
        self.assertEqual([starter.CLASSES, starter.ROWS[:4], practice_answer.RENAMED, len(starter.ROWS)], [solution.CLASSES, solution.ROWS, starter.RENAMED, 5])

    def test_expected_trace_is_what_the_solution_does(self):
        trace = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        self.assertEqual(trace, json.loads(json.dumps(derive_trace())))
        self.assertEqual([trace["classes"], [row["told"] for row in trace["rows"]], [row["shipped"]["top"] for row in trace["rows"]], [row["rule"]["top"] for row in trace["rows"]], [row["shipped"]["sum"] for row in trace["rows"]], trace["wrong"], trace["fixed"],
                          trace["practice"]["shipped"], trace["practice"]["answer"], trace["practice"]["renamed"], trace["practice"]["row"]["classes"]],
                         [solution.CLASSES, [["shipping", 0.9], ["billing", 0.9], ["returns", 0.8], ["account", 0.85]], [["returns", 0.9], ["billing", 0.9], ["returns", 0.8], ["billing", 0.85]], [["shipping", 0.9], ["billing", 0.9], ["returns", 0.8], ["account", 0.85]], [1.0] * 4, 2,
                          4, {"error": "ValueError"}, {"target": [0.1, 0.05, 0.7, 0.0, 0.15], "top": ["other", 0.7]}, {"misc": "other"}, ["account", "billing", "misc", "shipping"]])

    def test_reading_fixture_is_what_the_lesson_files_give_for_other_rows(self):
        reading = json.loads((FIXTURES / "reading.json").read_text(encoding="utf-8"))
        self.assertEqual(reading, json.loads(json.dumps(derive_reading())))
        refused = [sum(1 for row in reading[key] if isinstance(row[place], dict)) for key in ("by hand", "seeded") for place in (-4, -3, -2, -1)]
        self.assertEqual([len(reading["by hand"]), len(BY_HAND), len(reading["tops"]), len(TOPS), len(reading["seeded"]), refused, [row[1] for row in reading["tops"] if isinstance(row[1], dict)], sum(1 for row in reading["seeded"] if row[2] != row[3]),
                          sum(1 for row in reading["by hand"] if row[3] != row[4])],
                         [21, 21, 7, 7, 40, [0, 14, 14, 13, 0, 9, 9, 0], [{"error": "ValueError"}, {"error": "IndexError"}], 38, 1])


if __name__ == "__main__":
    unittest.main()
