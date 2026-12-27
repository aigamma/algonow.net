"""The measurement of the rule, on seeded comparisons of two prompts.

Seeded comparisons (lesson_support.py): on every question either only the
new prompt is right, with a chance of 0.115, or only the old one, with a
chance of 0.085, or the two agree. So the new prompt is truly 3 points
better and the two disagree on 20 percent of the questions, as the pilot
of the lesson says. 2,000 comparisons are drawn for every number of
questions, and 2,000 more in which the two prompts are equally good. The
chances are made up. So the numbers below show how often each way of
reading a comparison names the right prompt, the wrong one, or neither in
this world, and not what any real pair of prompts will do. Every number
was produced by running the lesson's own functions."""
import math
import statistics
import unittest

from lesson_support import RUN, apart, comparisons, looked_at
from comparison_size.solution import FAR, MATTERS, as_shipped, interval, needed, verdict

NEW, OLD, UNSURE = "the new prompt is better", "the old prompt is better", "cannot tell"
SAME = (0.10, 0.10)       # the two prompts are equally good, and disagree on 20 percent


def ahead(questions, p_won=RUN["won"], p_lost=RUN["lost"]):
    """As shipped: in how many comparisons the new prompt is ahead, the old one, and neither."""
    said = [as_shipped(won, lost) for won, lost in comparisons(questions, p_won, p_lost)]
    return [said.count(NEW), said.count(OLD), said.count("a tie")]


def ruled(questions, p_won=RUN["won"], p_lost=RUN["lost"]):
    """With the rule: in how many comparisons the range is clear of zero for the new prompt, for the old one, and for neither."""
    said = [verdict(won, lost, questions) for won, lost in comparisons(questions, p_won, p_lost)]
    return [said.count(NEW), said.count(OLD), said.count(UNSURE)]


def held(questions, p_won=RUN["won"], p_lost=RUN["lost"]):
    """In how many comparisons the range holds the true difference."""
    count = 0
    for won, lost in comparisons(questions, p_won, p_lost):
        difference, low, high = interval(won, lost, questions)
        count += low <= p_won - p_lost <= high
    return count


class Measurements(unittest.TestCase):
    def test_the_comparisons_are_seeded_with_a_true_difference_of_three_points(self):
        runs = comparisons(200)
        self.assertEqual([RUN, len(runs), runs[:3], round(statistics.mean(won for won, lost in runs) / 200, 4), round(statistics.mean(lost for won, lost in runs) / 200, 4), min(won - lost for won, lost in runs), max(won - lost for won, lost in runs)],
                         [{"seed": 12101, "runs": 2000, "won": 0.115, "lost": 0.085}, 2000, ((23, 15), (24, 16), (25, 19)), 0.1149, 0.0848, -16, 27],
                         "on 200 questions a prompt that is truly 3 points better comes out anywhere from 16 questions behind to 27 ahead")
        self.assertTrue(comparisons(200) is runs and comparisons(200, RUN["won"], RUN["lost"], RUN["seed"] + 9)[:3] != runs[:3], "the same seed gives the same comparisons")
        self.assertEqual([round(RUN["won"] - RUN["lost"], 6), round(RUN["won"] + RUN["lost"], 6), needed(RUN["won"] + RUN["lost"], MATTERS)], [0.03, 0.2, 1735])

    def test_as_shipped_200_questions_name_the_wrong_prompt_in_293_of_2000_comparisons(self):
        self.assertEqual([ahead(200), ruled(200)], [[1639, 293, 68], [302, 4, 1694]],
                         "as shipped the old prompt is named in 293 comparisons, though the new one is truly better; with the rule it is named in 4, and 1,694 comparisons cannot tell")

    def test_the_needed_questions_show_the_difference_four_times_in_five(self):
        self.assertEqual([ruled(1735), [ruled(questions)[0] for questions in (200, 620, 1000, 1735, 3000)], ahead(1735)], [[1634, 0, 366], [302, 775, 1143, 1634, 1921], [1993, 7, 0]],
                         "with 1,735 questions the range is clear of zero for the new prompt in 1,634 of 2,000 comparisons, and never for the old one")
        self.assertEqual([needed(0.2, 0.05), ruled(620, 0.125, 0.075), needed(0.1, 0.03), ruled(864, 0.065, 0.035)], [620, [1619, 0, 381], 864, [1589, 0, 411]], "the same holds for 5 points, and for prompts that disagree on 10 percent")
        alone = math.ceil(1.96 ** 2 * (0.2 - MATTERS ** 2) / MATTERS ** 2)
        self.assertEqual([alone, ruled(alone)], [850, [1021, 1, 978]], "with 1.96 standard errors and nothing more, the size is 850 questions, and the range is clear of zero in every second comparison")

    def test_with_no_difference_as_shipped_still_names_a_winner(self):
        self.assertEqual([ahead(200, *SAME), ruled(200, *SAME), ahead(1735, *SAME), ruled(1735, *SAME)], [[952, 914, 134], [42, 49, 1909], [980, 975, 45], [47, 33, 1920]],
                         "two equally good prompts: as shipped one of them is named in 1,866 of 2,000 comparisons of 200 questions, and with the rule in 91")

    def test_the_range_holds_the_true_difference_in_about_95_of_100_comparisons(self):
        self.assertEqual([[held(questions) for questions in (200, 620, 1000, 1735, 3000)], held(200, *SAME), held(1735, *SAME)], [[1901, 1892, 1894, 1904, 1912], 1909, 1920], "between 94.6 and 96.0 percent of 2,000 comparisons")

    def test_a_pilot_of_forty_questions_puts_the_size_between_1299_and_2170(self):
        summary = []
        for size in (40, 200):
            sizes = sorted(needed((won + lost) / size, MATTERS) for won, lost in comparisons(size, RUN["won"], RUN["lost"], RUN["seed"] + 3))
            summary.append([sizes[1000], sizes[333], sizes[1666], sizes[0], sizes[-1], sum(1 for one in sizes if one < 1000), sum(1 for one in sizes if one > 2500)])
        self.assertEqual(summary, [[1735, 1299, 2170, 210, 3695, 162, 172], [1735, 1474, 1996, 907, 2606, 1, 3]],
                         "two pilots in three give a size from 1,299 to 2,170, and one pilot gave 210; a pilot of 200 questions gives 1,474 to 1,996")

    def test_looking_again_and_again_names_a_winner_where_there_is_none(self):
        out = []
        for p_won, p_lost in (SAME, (RUN["won"], RUN["lost"])):
            stopped, used = [], []
            for looks in looked_at(1735, 100, p_won, p_lost):
                said, at = UNSURE, looks[-1][2]
                for won, lost, questions in looks:
                    if verdict(won, lost, questions) != UNSURE:
                        said, at = verdict(won, lost, questions), questions
                        break
                stopped.append(said)
                used.append(at)
            once = [verdict(*looks[-1]) for looks in looked_at(1735, 100, p_won, p_lost)]
            out.append([[stopped.count(NEW), stopped.count(OLD), stopped.count(UNSURE)], [once.count(NEW), once.count(OLD), once.count(UNSURE)], round(statistics.mean(used), 1)])
        self.assertEqual([len(looked_at(1735, 100, *SAME)[0]), out], [18, [[[245, 253, 1502], [46, 50, 1904], 1441.4], [[1764, 13, 223], [1611, 0, 389], 780.8]]],
                         "two equally good prompts, read after every 100 questions and stopped at the first clear range: a winner in 498 of 2,000 comparisons, where one reading at the end names 96")

    def test_on_different_questions_2623_each_show_the_difference_four_times_in_five(self):
        out = []
        for each in (2623, 1735):
            clear = [0, 0, 0]
            for old, new in apart(each, 0.80, 0.83):
                share_old, share_new = old / each, new / each
                error = math.sqrt(share_old * (1 - share_old) / each + share_new * (1 - share_new) / each)
                clear[0 if share_new - share_old - 1.96 * error > 0 else (1 if share_new - share_old + 1.96 * error < 0 else 2)] += 1
            out.append(clear)
        self.assertEqual([len(apart(2623, 0.80, 0.83)), out, round(FAR, 1)], [1000, [[800, 0, 200], [609, 0, 391]], 2.8],
                         "prompts that are 80 and 83 percent right on their own questions: 2,623 questions each show the difference in 800 of 1,000 comparisons, and 1,735 each in 609")


if __name__ == "__main__":
    unittest.main()
