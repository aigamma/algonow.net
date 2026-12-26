"""Property checks, and the measurement of what shipped.

The properties compare the lesson's break-even with one found another way
(lesson_support.py): the bills of each way are added up month after month, in
exact fractions, until they cross. The measurement asks, for ten volumes and
twenty-one shares of escalated requests, when the project is repaid, and pins
what the lesson page reports."""
import math
import unittest

from lesson_support import SHARES, VOLUMES, first_month_repaid
from break_even import practice_answer, solution
from break_even.solution import blended_cost, break_even, months, one_time_cost, pays_shipped, request_cost, STUDENT, TEACHER


class Measurement(unittest.TestCase):
    def test_the_grid_is_ten_volumes_and_21_shares(self):
        self.assertEqual([len(VOLUMES), VOLUMES[0], VOLUMES[-1], len(SHARES), SHARES[0], SHARES[3], SHARES[-1]], [10, 10_000, 10_000_000, 21, 0.0, 0.15, 1.0])

    def test_every_break_even_is_the_first_month_in_which_the_bills_cross(self):
        for volume in VOLUMES:
            for share in SHARES:
                for hosting in (0, 60):
                    got = months(volume, share) if hosting == 0 else practice_answer.months(volume, share, 60.0)
                    want = first_month_repaid(solution, volume, share, hosting)
                    if got is None or got > 1200:
                        self.assertIsNone(want, (volume, share, hosting))
                    else:
                        self.assertEqual(math.ceil(got), want, (volume, share, hosting))

    def test_half_of_the_grid_is_repaid_later_than_two_years_or_never(self):
        times = [months(volume, share) for volume in VOLUMES for share in SHARES]
        within_year = sum(1 for time in times if time is not None and time <= 12)
        second_year = sum(1 for time in times if time is not None and 12 < time <= 24)
        later = sum(1 for time in times if time is not None and time > 24)
        never = sum(1 for time in times if time is None)
        self.assertEqual([len(times), within_year, second_year, later, never, round(100 * within_year / 210, 1), round(100 * (later + never) / 210, 1)], [210, 87, 18, 95, 10, 41.4, 50.0])
        self.assertIs(pays_shipped(), True, "and what shipped says yes for all 210")

    def test_a_request_saves_nothing_from_a_share_of_96_point_7_percent(self):
        limit = 1 - request_cost(STUDENT) / request_cost(TEACHER)
        self.assertEqual([round(100 * limit, 1), break_even(limit + 0.001), break_even(limit - 0.001) is None, round(request_cost(TEACHER) / request_cost(STUDENT), 1)], [96.7, None, False, 30.5])
        self.assertAlmostEqual(blended_cost(limit), request_cost(TEACHER), places=12)
        self.assertEqual([request_cost(TEACHER) - blended_cost(limit), break_even(limit), months(40_000, limit)], [0.0, None, None], "at this share a request saves exactly nothing, and nothing is divided by it")

    def test_ticket_routing_needs_218567_requests_a_month_to_be_repaid_in_a_year(self):
        self.assertEqual([math.ceil(break_even(0.15) / 12), math.ceil(break_even(0.15) / 24), round(months(218_567, 0.15), 2), round(months(109_284, 0.15), 2)], [218_567, 109_284, 12.0, 24.0])
        self.assertAlmostEqual(months(40_000, 0.15) * 40_000 * (request_cost(TEACHER) - blended_cost(0.15)), one_time_cost(), places=6)

    def test_a_server_of_sixty_dollars_a_month_makes_71_cells_never(self):
        times = [practice_answer.months(volume, share, 60.0) for volume in VOLUMES for share in SHARES]
        self.assertEqual([sum(1 for time in times if time is None), sum(1 for time in times if time is not None and time <= 12)], [71, 84])
        self.assertEqual([round(practice_answer.months(40_000, 0.15, 60.0), 1), round(practice_answer.months(2_000_000, 0.05, 60.0), 2), round(months(2_000_000, 0.05), 2)], [336.4, 1.19, 1.17])

    def test_the_three_features_of_the_lesson_in_numbers(self):
        self.assertEqual([round(months(40_000, 0.15) / 12, 1), round(40_000 * (request_cost(TEACHER) - blended_cost(0.15)), 2), round(40_000 * request_cost(TEACHER), 2), round(40_000 * blended_cost(0.15), 2)], [5.5, 74.53, 91.2, 16.67],
                         "ticket routing costs 91.20 dollars a month with the teacher and 16.67 with the student")
        self.assertEqual([round(2_000_000 * request_cost(TEACHER), 2), round(2_000_000 * blended_cost(0.05), 2), round(40_000 * blended_cost(0.97), 2)], [4560.0, 377.6, 91.46])


if __name__ == "__main__":
    unittest.main()
