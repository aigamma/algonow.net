"""The measurement of what shipped, on seeded ratings.

A seeded world (lesson_support.py): 2,000 answers, each seen by 8 users. Every
user would give whole stars from 1 to 5 around the quality of the answer, and
4 in 10 of them rate; the export writes -1 for the others. What an answer
should get is known here, which it never is in production: the mean of the
stars of all eight users. The shares are made up, so the numbers show the
size of the effect in this world and nothing about real users. Every number
below was produced by running the lesson's own functions."""
import unittest

from lesson_support import BY_MOOD, RUN, mean_another_way, shipped_another_way, world
from sentinel_missing import practice_answer, starter
from sentinel_missing.solution import KEEP, MISSING, kept, mean_as_shipped, mean_of


def full(stars):
    """The mean that an answer would have, had every user rated."""
    return sum(stars) / len(stars)


def decisions(answers, decide):
    """[kept, kept where it should not be, dropped where it should be kept] for one way to decide."""
    made = [(full(stars) >= KEEP, decide(exported)) for stars, exported in answers]
    return [sum(1 for should, did in made if did), sum(1 for should, did in made if did and not should), sum(1 for should, did in made if should and not did)]


WORLD = world()
BY_RULE = lambda exported: kept(mean_of(exported)[0])


class Measurements(unittest.TestCase):
    def test_the_world_is_2000_seeded_answers_seen_by_8_users_of_whom_4_in_10_rate(self):
        gaps = sum(exported.count(MISSING) for stars, exported in WORLD)
        self.assertEqual([RUN, len(WORLD), sum(len(exported) for stars, exported in WORLD), gaps, 16000 - gaps, sum(1 for stars, exported in WORLD if exported.count(MISSING) == 8), sum(1 for stars, exported in WORLD if full(stars) >= KEEP)],
                         [{"seed": 10001, "answers": 2000, "users": 8, "share": 0.4}, 2000, 16000, 9531, 6469, 26, 597], "9,531 of 16,000 exported values are the sentinel, 26 answers have no rating at all, and 597 answers should be kept")
        self.assertTrue(all(1 <= star <= 5 for stars, exported in WORLD for star in stars) and all(value == MISSING or value == star for stars, exported in WORLD for star, value in zip(stars, exported)))
        self.assertTrue(world() == WORLD and world(seed=10002) != WORLD, "the same seed gives the same world")

    def test_on_the_seeded_answers_the_mean_is_the_one_made_another_way(self):
        for stars, exported in WORLD:
            mean, count = mean_of(exported)
            other, other_count = mean_another_way(exported)
            self.assertEqual([count, mean is None], [other_count, other is None])
            if mean is not None:
                self.assertAlmostEqual(mean, float(other), places=12)
            self.assertAlmostEqual(mean_as_shipped(exported), float(shipped_another_way(exported)), places=12)

    def test_as_shipped_the_mean_is_two_and_a_half_stars_too_low_and_almost_no_answer_is_kept(self):
        self.assertEqual(decisions(WORLD, lambda exported: kept(mean_as_shipped(exported))), [3, 0, 594], "3 answers are kept, where 597 should be")
        shift = sum(mean_as_shipped(exported) - full(stars) for stars, exported in WORLD) / len(WORLD)
        self.assertEqual(round(shift, 1), -2.5, "the mean as shipped is two and a half stars below the mean of all eight users")

    def test_by_the_rule_nine_in_ten_answers_with_a_rating_get_the_decision_of_all_eight_users(self):
        rated = [(stars, exported) for stars, exported in WORLD if mean_of(exported)[0] is not None]
        self.assertEqual([len(rated), decisions(rated, BY_RULE), decisions(WORLD, BY_RULE), sum(1 for stars, exported in rated if (full(stars) >= KEEP) == BY_RULE(exported))],
                         [1974, [669, 135, 52], [669, 135, 63], 1787], "669 answers are kept; 1,787 of the 1,974 answers with a rating get the decision of all eight; 11 answers that should be kept have no rating")
        shift = sum(mean_of(exported)[0] - full(stars) for stars, exported in rated) / len(rated)
        self.assertTrue(abs(shift) < 0.01, "the mean of the present ratings is neither too high nor too low on average")

    def test_a_mean_of_few_ratings_is_rough(self):
        table = []
        for present in range(1, 9):
            group = [(stars, exported) for stars, exported in WORLD if 8 - exported.count(MISSING) == present]
            table.append([len(group), sum(1 for stars, exported in group if (full(stars) >= KEEP) != BY_RULE(exported))])
        self.assertEqual(table, [[162, 30], [426, 62], [565, 46], [474, 34], [242, 10], [82, 5], [22, 0], [1, 0]], "with one or two ratings 92 of 588 decisions are wrong, and with five or more 15 of 347")
        self.assertEqual([table[0][1] + table[1][1], table[0][0] + table[1][0], sum(row[1] for row in table[4:]), sum(row[0] for row in table[4:])], [92, 588, 15, 347])
        at_least_three = lambda exported: BY_RULE(exported) and mean_of(exported)[1] >= 3
        self.assertEqual(decisions(WORLD, at_least_three), [453, 62, 206], "asking for three ratings halves the answers that are kept wrongly, 62 where it was 135, and drops 206 that should be kept, where it was 63")

    def test_where_unhappy_users_rate_more_often_the_mean_of_the_present_ratings_is_too_low(self):
        moody = world(by_mood=BY_MOOD)
        rated = [(stars, exported) for stars, exported in moody if mean_of(exported)[0] is not None]
        shift = sum(mean_of(exported)[0] - full(stars) for stars, exported in rated) / len(rated)
        self.assertEqual([BY_MOOD, len(moody) - len(rated), round(shift, 2), decisions(moody, BY_RULE), sum(1 for stars, exported in moody if full(stars) >= KEEP and mean_of(exported)[0] is None)],
                         [{1: 0.7, 2: 0.7, 3: 0.4, 4: 0.25, 5: 0.25}, 59, -0.2, [518, 66, 145], 45], "the mean of the present ratings is 0.2 stars too low, and 45 answers that should be kept have no rating at all")

    def test_filling_the_gaps_with_a_number_pulls_every_mean_to_that_number(self):
        present = [value for stars, exported in WORLD for value in exported if value != MISSING]
        overall = sum(present) / len(present)
        filled = lambda number: (lambda exported: sum(number if value == MISSING else value for value in exported) / len(exported) >= KEEP)
        self.assertEqual([round(overall, 2), decisions(WORLD, filled(overall)), decisions(WORLD, filled(0)), sum(1 for stars, exported in WORLD if MISSING not in exported)],
                         [3.25, [69, 0, 528], [4, 0, 593], 1], "with every gap filled by the mean of all ratings, 3.25 stars, 69 answers are kept and 528 that should be kept are dropped; one answer has all eight ratings")

    def test_a_second_sentinel_that_is_not_known_drops_the_answers_of_its_source(self):
        both = world(sentinels=(-1, 0))
        self.assertEqual([[stars for stars, exported in both] == [stars for stars, exported in WORLD], sum(1 for stars, exported in both if 0 in exported), sum(1 for stars, exported in both if -1 in exported)], [True, 1000, 999],
                         "the same stars and the same gaps; every second answer comes from the source that writes 0")
        mobile = [(stars, exported) for number, (stars, exported) in enumerate(both) if number % 2 == 1]
        self.assertEqual([decisions(both, lambda exported: starter.kept(starter.mean_of(exported)[0])), decisions(mobile, lambda exported: starter.kept(starter.mean_of(exported)[0])), sum(1 for stars, exported in mobile if full(stars) >= KEEP),
                          decisions(both, lambda exported: practice_answer.kept(practice_answer.mean_of(exported)[0]))], [[330, 71, 338], [3, 0, 302], 305, [669, 135, 63]],
                         "as the practice file ships, 3 of the 1,000 answers of the mobile app are kept, where 305 should be; with the change 669 are kept in all, as by the rule with one sentinel")


if __name__ == "__main__":
    unittest.main()
