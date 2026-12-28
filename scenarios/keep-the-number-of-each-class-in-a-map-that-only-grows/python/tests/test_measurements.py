"""What the lesson's functions do on two hundred seeded histories of ten weeks.

The histories are made up (lesson_support.py says how), and the numbers
below were read off a run and are pinned here, so that a change to the
lesson's functions that changes what they store is seen. The tests call
numbers_as_shipped, numbers_with, names_of and misread of solution.py, and
retire and numbers_with of the two practice files."""
import unittest

from lesson_support import NAMES, RUN, histories, measured, retirements
from class_numbers import solution


class Measurements(unittest.TestCase):
    def test_the_seeded_histories_are_200_histories_of_ten_weeks_of_200_tickets(self):
        all_of = histories()
        found = measured()
        self.assertEqual([RUN, len(all_of), {len(weeks) for weeks in all_of}, {len(week) for weeks in all_of for week in weeks}, found["examples"], min(found["classes"]), max(found["classes"]), sum(found["classes"]), found["quiet"],
                          all(set(week) <= set(NAMES) for weeks in all_of for week in weeks), len(NAMES)],
                         [{"seed": 15401, "histories": 200, "weeks": 10, "start": 4, "tickets": 200, "new": 0.45}, 200, {10}, {200}, 400000, 4, 12, 1619, 0, True, 14],
                         "a history ends with 4 to 12 classes, 8.1 on average; in no week of any history is a class without a ticket, so every move of a number here comes from a new class")

    def test_as_shipped_205742_of_400000_stored_examples_read_as_another_class(self):
        found = measured()
        self.assertEqual([found["shipped"], round(100 * found["shipped"] / found["examples"], 1), found["histories with any"]], [205742, 51.4, 198],
                         "more than half of all stored examples, and at least one example in 198 of the 200 histories")

    def test_with_the_rule_no_stored_example_reads_as_another_class(self):
        self.assertEqual([measured()["rule"], measured(15402)["rule"]], [0, 0])

    def test_how_much_is_misread_depends_on_where_the_new_classes_fall_in_the_alphabet(self):
        shares = measured()["shares"]
        misread = [round(share * 2000) for share in shares]
        self.assertEqual([misread[0], misread[1], misread[2], misread[100], misread[-1], sum(1 for count in misread if count >= 1000)], [0, 0, 60, 1104, 1800, 115],
                         "of the 2,000 examples of a history: two histories lose none, one in which no new class appears and one whose only new class comes last in the alphabet; the history in the middle loses 1,104, the worst 1,800, and 115 histories lose half or more")

    def test_a_model_of_the_first_week_looks_far_worse_when_its_numbers_are_read_with_those_of_the_last_week(self):
        found = measured()
        self.assertEqual([found["predictions"], found["read with the map"], found["read as shipped"], round(100 * found["read with the map"] / found["predictions"], 1), round(100 * found["read as shipped"] / found["predictions"], 1)],
                         [40000, 37003, 8428, 92.5, 21.1], "the same 40,000 predictions are right 92.5 percent of the time when they are read with the map that was kept, and 21.1 percent with the numbers of the last week")

    def test_a_number_that_was_given_is_never_given_again_when_a_retired_class_stays_in_the_map(self):
        shipped, answer = retirements("starter"), retirements("practice_answer")
        self.assertEqual([shipped, answer], [{"shared": 145, "reused": 55, "lost": 200}, {"shared": 0, "reused": 0, "lost": 0}],
                         "as the practice file ships, two classes end with one number in 145 of 200 histories, and the number of the retired class is given again in 55; with the class kept in the map, in none")

    def test_with_the_rule_the_numbers_follow_the_order_in_which_the_classes_first_came(self):
        checked = 0
        for weeks in histories()[:40]:
            number_of = {}
            for week in weeks:
                before = dict(number_of)
                solution.numbers_with(number_of, list(week))
                self.assertEqual({label: number_of[label] for label in before}, before)
                checked += 1
            truth = [label for week in weeks for label in week]
            self.assertEqual(solution.names_of(number_of), list(dict.fromkeys(truth)))
        self.assertEqual(checked, 400)

    def test_another_seed_tells_the_same_story(self):
        found = measured(15402)
        self.assertEqual([found["shipped"], found["histories with any"], round(found["shares"][100] * 2000), found["read with the map"], found["read as shipped"]], [216318, 200, 1123, 36923, 8047])


if __name__ == "__main__":
    unittest.main()
