"""The measurement of what shipped, on seeded questions.

A seeded world (lesson_support.py): 2,000 questions. 6 in 10 are about a fact
that release notes have stated one to four times, so that older notes say
something that is no longer true and match the question as well as the newest
one. The others are answered by an old guide that is still right. With the
right page come pages about something else. The page that holds the answer of
today is known here, which it is not for real questions. The shares, the
matches, and the ages are made up, so the numbers show how the rule and its
rivals behave in this world; the margin has to be chosen on questions of the
real system. Every number below was produced by running the lesson's own
functions."""
import unittest

from lesson_support import RUN, TODAY, plain, ranked_another_way, world
from near_tie import practice_answer, starter
from near_tie.solution import MARGIN, by_match, ranked

QUESTIONS = world()


def tally(order):
    """For an order of the chunks of a question: for how many changing and
    how many evergreen questions the right page comes first, their sum, for
    how many it is among the first two, and for how many an outdated note
    comes first."""
    first = {"changing": 0, "evergreen": 0}
    two = stale = 0
    for kind, chunks, right in QUESTIONS:
        names = [chunk[0] for chunk in order(chunks)]
        first[kind] += names[0] == right
        two += right in names[:2]
        stale += kind == "changing" and names[0].startswith("note") and names[0] != right
    return [first["changing"], first["evergreen"], first["changing"] + first["evergreen"], two, stale]


def halving(half_life, floor):
    """A rival: the match times a weight that halves with every half-life
    of age and is never less than the floor."""
    return lambda chunks: sorted(chunks, key=lambda chunk: chunk[3] * max(floor, 0.5 ** ((TODAY - chunk[1]).days / half_life)), reverse=True)


class Measurements(unittest.TestCase):
    def test_the_world_is_2000_seeded_questions_of_two_kinds(self):
        kinds = [kind for kind, chunks, right in QUESTIONS]
        older = sum(1 for kind, chunks, right in QUESTIONS if kind == "changing" and sum(1 for chunk in chunks if chunk[0].startswith("note")) > 1)
        reviewed = sum(1 for kind, chunks, right in QUESTIONS for chunk in chunks if kind == "evergreen" and chunk[0] == "guide" and chunk[2] is not None)
        self.assertEqual([RUN["seed"], len(QUESTIONS), kinds.count("changing"), kinds.count("evergreen"), older, reviewed], [10801, 2000, 1166, 834, 885, 493],
                         "1,166 questions about a fact that changes, 885 of them with at least one outdated note, and 834 that an old guide answers, 493 of which were reviewed in the last year")
        self.assertTrue(world() == QUESTIONS and world(seed=10802) != QUESTIONS, "the same seed gives the same questions")
        self.assertTrue(all(right in [chunk[0] for chunk in chunks] for kind, chunks, right in QUESTIONS))

    def test_on_the_seeded_questions_every_ranking_is_the_one_made_another_way(self):
        for kind, chunks, right in QUESTIONS:
            for margin in (0.05, 0.1, 0.2):
                self.assertEqual(ranked(plain(chunks), margin), ranked_another_way(plain(chunks), margin))
                self.assertEqual(practice_answer.ranked(chunks, margin), ranked_another_way(chunks, margin, day=lambda chunk: chunk[2] if chunk[2] is not None and chunk[2] > chunk[1] else chunk[1]))
                self.assertEqual([chunk[0] for chunk in starter.ranked(chunks, margin)], [chunk[0] for chunk in ranked(plain(chunks), margin)])

    def test_as_shipped_an_outdated_note_comes_first_for_572_questions(self):
        self.assertEqual(tally(lambda chunks: by_match(plain(chunks))), [594, 834, 1428, 1751, 572],
                         "by the match alone the right page is first for 1,428 of 2,000 questions: for every evergreen one, and for 594 of 1,166 about a fact that changes; an outdated note is first for 572")

    def test_by_the_rule_206_more_questions_get_the_right_page_first(self):
        self.assertEqual([MARGIN, tally(lambda chunks: ranked(plain(chunks), MARGIN))], [0.05, [800, 834, 1634, 1869, 366]], "with a margin of 0.05 the right page is first for 1,634 questions, and an outdated note for 366")
        better = sum(1 for kind, chunks, right in QUESTIONS if by_match(plain(chunks))[0][0] != right and ranked(plain(chunks), MARGIN)[0][0] == right)
        worse = sum(1 for kind, chunks, right in QUESTIONS if by_match(plain(chunks))[0][0] == right and ranked(plain(chunks), MARGIN)[0][0] != right)
        self.assertEqual([better, worse], [206, 0], "in this world no page about something else comes within 0.05 of a right guide, so the margin costs nothing here; the fourth question of the lesson shows that it can")

    def test_a_wider_margin_wins_more_and_then_loses_the_guides(self):
        rows = [tally(lambda chunks: ranked(plain(chunks), margin)) for margin in (0.02, 0.1, 0.15, 0.2, 0.3)]
        self.assertEqual(rows, [[672, 834, 1506, 1797, 494], [982, 806, 1788, 1926, 184], [1114, 724, 1838, 1968, 43], [1110, 599, 1709, 1945, 0], [796, 294, 1090, 1717, 0]],
                         "margins of 0.02, 0.1, 0.15, 0.2, and 0.3: the total goes from 1,506 up to 1,838 and down to 1,090, under what shipped, as more and more guides lose to a newer page about something else")
        hurt = [sum(1 for kind, chunks, right in QUESTIONS if by_match(plain(chunks))[0][0] == right and ranked(plain(chunks), margin)[0][0] != right) for margin in (0.1, 0.2)]
        self.assertEqual(hurt, [28, 281], "with a margin of 0.1, 28 questions that were right as shipped go wrong, and with 0.2, 281")

    def test_a_weight_that_halves_with_age_buries_the_guides(self):
        rows = [tally(halving(half_life, floor)) for half_life, floor in ((365, 0.25), (365, 0.0), (730, 0.5), (90, 0.5), (1460, 0.5))]
        self.assertEqual(rows, [[523, 92, 615, 1155, 0], [523, 57, 580, 930, 0], [889, 395, 1284, 1799, 20], [513, 753, 1266, 1690, 392], [1064, 423, 1487, 1819, 84]],
                         "a match that counts half after a year and never less than a quarter gets 615 of 2,000 right, against 1,428 as shipped: an old guide loses to any fresh page; the best of five settings gets 1,487, with 423 of 834 guides")

    def test_buckets_newest_first_and_a_cut_at_one_year(self):
        buckets = [tally(lambda chunks: sorted(chunks, key=lambda chunk: (int(chunk[3] / width), chunk[1]), reverse=True)) for width in (0.05, 0.1)]

        def last_year(chunks):
            young = [chunk for chunk in chunks if (TODAY - chunk[1]).days <= 365] or chunks
            return sorted(young, key=lambda chunk: chunk[3], reverse=True)

        self.assertEqual([buckets, tally(last_year), tally(lambda chunks: sorted(chunks, key=lambda chunk: chunk[1], reverse=True))], [[[705, 834, 1539, 1813, 461], [829, 834, 1663, 1883, 337]], [571, 127, 698, 756, 58], [73, 3, 76, 168, 0]],
                         "matches sorted into buckets of 0.05 and then by day get 1,539 right, 95 fewer than the margin of 0.05, since two matches on either side of an edge are no tie; only pages of the last year get 698, and the newest page first gets 76")

    def test_a_review_that_counts_gives_some_guides_back(self):
        rows = [[tally(lambda chunks: starter.ranked(chunks, margin))[1], tally(lambda chunks: practice_answer.ranked(chunks, margin))[1]] for margin in (0.05, 0.1, 0.2)]
        self.assertEqual(rows, [[834, 834], [806, 816], [599, 692]], "of 834 evergreen questions, with margins of 0.05, 0.1, and 0.2: as the practice file ships 834, 806, and 599 get the guide first, and with a review that counts 834, 816, and 692")
        self.assertEqual([tally(lambda chunks: practice_answer.ranked(chunks, margin))[0] for margin in (0.05, 0.1, 0.2)], [800, 982, 1110], "the questions about a fact that changes are the same both ways")


if __name__ == "__main__":
    unittest.main()
