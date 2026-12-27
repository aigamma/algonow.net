"""The measurement of the rule, on a seeded log.

A seeded log of 2,000 questions (lesson_support.py), in which what a real
log hides is known: how hard each question is, and whether its answer
would be right with the passage and without it. So the two numbers that
the rule works out from the log, what a perfect retriever and a perfect
generator could reach, can be compared with what really happens when a
stage is made better. The questions and both stages are made up: a
question is hard to retrieve for and hard to answer in the same measure,
and a real pipeline has more than one passage for a question. Every
number was produced by running the lesson's own functions."""
import unittest

from lesson_support import RUN, ceilings_another_way, seeded, stage_another_way, table_another_way
from stage_split import practice_answer
from stage_split.solution import as_shipped, by_the_rule, ceilings, stage, table


def after(shared=1.0, more_found=0.0, more_right=0.0, seed=RUN["seed"]):
    """How many answers are right when the retriever finds the passage more often by `more_found`, or the
    generator is right with the passage more often by `more_right`: the same questions and the same draws."""
    log, hidden = seeded(seed, shared=shared)
    right = 0
    for secret in hidden:
        found, with_it, without = secret["chances"]
        right += (secret["with"] < with_it + more_right) if secret["found"] < found + more_found else secret["right without"]
    return right


def estimate(shared=1.0, seed=RUN["seed"]):
    """What the split says a perfect retriever could reach, what it really reaches when every question is given
    its passage, and by how many points the first is over the second."""
    log, hidden = seeded(seed, shared=shared)
    said = ceilings(table(log))[0]
    real = after(shared, more_found=1.0, seed=seed)
    return [round(said, 4), real, round(100 * (said - real / len(log)), 2)]


class Measurements(unittest.TestCase):
    def test_the_log_is_2000_seeded_questions_and_the_passage_is_retrieved_for_1173(self):
        log, hidden = seeded()
        counts = table(log)
        self.assertEqual([RUN, len(log), log[0], counts[(True, True)] + counts[(True, False)], round(hidden[0]["difficulty"], 4), [round(chance, 4) for chance in hidden[0]["chances"]]],
                         [{"seed": 12711, "questions": 2000}, 2000, ("q0", "c0", ("x0a", "c0", "x0c"), True), 1173, 0.2884, [0.7058, 0.8635, 0.1212]], "2,000 questions; the passage is among the three chunks for 1,173")
        self.assertTrue(seeded()[0] is log and seeded(RUN["seed"] + 1)[0] != log, "the same seed gives the same log")

    def test_as_shipped_938_wrong_answers_and_no_word_on_where(self):
        log, hidden = seeded()
        right, total = as_shipped(log)
        failed = by_the_rule(log)
        self.assertEqual([right, total, total - right, failed, round(failed["retriever"] / (total - right), 3)], [1062, 2000, 938, {"retriever": 754, "generator": 184}, 0.804],
                         "one number, 53.1 percent right; the rule: 754 of 938 wrong answers, four in five, had no passage to answer from")

    def test_the_four_counts_and_what_each_stage_could_reach(self):
        log, hidden = seeded()
        counts = table(log)
        retriever, generator = ceilings(counts)
        self.assertEqual([counts, round(retriever, 4), round(generator, 4), round(counts[(False, True)] / (counts[(False, True)] + counts[(False, False)]), 4)],
                         [{(True, True): 989, (True, False): 184, (False, True): 73, (False, False): 754}, 0.8431, 0.623, 0.0883],
                         "right for 989 of 1,173 with the passage and 73 of 827 without: a perfect retriever about 84.3 percent, a perfect generator at most 62.3")

    def test_the_estimate_for_a_perfect_retriever_is_three_points_too_high(self):
        log, hidden = seeded()
        missed = [secret for (name, gold, retrieved, graded), secret in zip(log, hidden) if gold not in retrieved]
        found = [secret for (name, gold, retrieved, graded), secret in zip(log, hidden) if gold in retrieved]
        self.assertEqual([estimate(), sum(1 for secret in missed if secret["right with"]), len(missed), round(sum(secret["difficulty"] for secret in found) / len(found), 3), round(sum(secret["difficulty"] for secret in missed) / len(missed), 3)],
                         [[0.8431, 1628, 2.91], 639, 827, 0.423, 0.601],
                         "given its passage, every question: 1,628 right, 81.4 percent, where the split said 84.3. The questions that the retriever misses are the harder ones, and with the passage they are right for 639 of 827, not for 84 in 100")

    def test_the_ceiling_of_the_generator_is_exact(self):
        log, hidden = seeded()
        self.assertEqual([after(more_right=1.0), round(ceilings(table(log))[1] * len(log))], [1246, 1246], "a generator that is right whenever it has the passage: 1,246 right, which is what the split said, since nothing about it is an estimate")

    def test_a_better_retriever_gains_three_times_what_a_better_generator_gains(self):
        self.assertEqual([after(), after(more_found=0.2), after(more_right=0.1), after(more_right=0.2), after(more_found=0.2) - 1062, after(more_right=0.1) - 1062],
                         [1062, 1344, 1150, 1210, 282, 88],
                         "a retriever that finds the passage 20 points more often: 282 more right answers, 14.1 points; a generator that is 10 points better with the passage: 88 more, 4.4 points, and 20 points better: 148 more")

    def test_the_estimate_is_off_by_as_much_as_difficulty_is_shared(self):
        self.assertEqual([estimate(0.0), estimate(1.6)], [[0.7988, 1596, 0.08], [0.8579, 1613, 5.14]],
                         "when a hard question is no harder to retrieve for, the estimate is right to a tenth of a point; when difficulty counts for more, it is 5.1 points too high")

    def test_other_seeds_give_the_same_picture_and_a_small_log_a_rough_one(self):
        got = []
        for seed in (12721, 12731):
            log, hidden = seeded(seed)
            got.append([as_shipped(log)[0], by_the_rule(log), estimate(seed=seed)])
        self.assertEqual(got, [[998, {"retriever": 753, "generator": 249}, [0.7901, 1561, 0.96]], [1058, {"retriever": 728, "generator": 214}, [0.8234, 1602, 2.24]]])
        named, lowest, highest = 0, 1.0, 0.0
        for seed in range(12741, 12781):
            small = seeded(seed, 25)[0]
            failed = by_the_rule(small)
            said = ceilings(table(small))[0]
            named += failed["retriever"] > failed["generator"]
            lowest, highest = min(lowest, said), max(highest, said)
        self.assertEqual([named, round(lowest, 3), round(highest, 3)], [39, 0.6, 1.0], "40 logs of 25 questions: the retriever has the most wrong answers in 39, and the estimate for a perfect retriever runs from 60 to 100 percent")

    def test_of_754_failures_of_the_retriever_559_were_lost_at_the_cut(self):
        log, hidden = seeded()
        with_candidates = [(name, gold, list(retrieved) + ([gold] if secret["candidate"] and gold not in retrieved else []), retrieved, graded) for (name, gold, retrieved, graded), secret in zip(log, hidden)]
        self.assertEqual(practice_answer.by_stage(with_candidates), {"cut": 559, "generator": 184, "candidates": 195}, "the practice variation on the seeded log: for 559 of 754 the passage was a candidate and was not kept, and for 195 it was never a candidate")


class SeededProperties(unittest.TestCase):
    """The functions of the lesson against ones made another way (lesson_support.py), on seeded logs."""

    def test_the_stage_is_the_one_looked_up_in_a_table_of_the_four_cases(self):
        for shared in (0.0, 1.0):
            for name, gold, retrieved, graded in seeded(shared=shared)[0]:
                self.assertEqual(stage(gold, retrieved, graded), stage_another_way(gold, retrieved, graded), name)

    def test_the_table_and_the_ceilings_are_those_made_another_way(self):
        for seed in range(12741, 12761):
            for size in (1, 7, 60):
                log = seeded(seed, size)[0]
                self.assertEqual(table(log), table_another_way(log), f"seed {seed}, {size} questions")
                mine, other = ceilings(table(log)), ceilings_another_way(log)
                self.assertEqual([mine[0] is None, mine[1]], [other[0] is None, other[1]], f"seed {seed}, {size} questions")
                if mine[0] is not None:
                    self.assertAlmostEqual(mine[0], other[0], places=12, msg=f"seed {seed}, {size} questions")
                failed = by_the_rule(log)
                self.assertEqual(failed["retriever"] + failed["generator"], len(log) - as_shipped(log)[0], f"seed {seed}, {size} questions: every wrong answer has one stage")


if __name__ == "__main__":
    unittest.main()
