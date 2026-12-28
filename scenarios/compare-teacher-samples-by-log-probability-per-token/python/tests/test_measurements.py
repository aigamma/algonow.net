"""What the lesson's functions do on two thousand seeded tickets with four samples each.

The samples are made up (lesson_support.py says how), and the numbers below
were read off a run and are pinned here, so that a change to the lesson's
functions that changes what they keep is seen. The tests call total,
per_token, kept and shortest_kept of solution.py, and long_enough and
per_token of the two practice files."""
import math
import unittest

from lesson_support import KINDS, RUN, measured, penalized, practiced, world
from per_token import solution


class Measurements(unittest.TestCase):
    def test_the_seeded_tickets_are_2000_tickets_of_four_samples_of_three_kinds(self):
        tickets, found = world(), measured()
        self.assertEqual([RUN, len(tickets), {len(samples) for samples in tickets}, found["samples"], found["tokens"], found["kinds"], found["with a stub"], found["shipped"]["with an answer"], found["short samples"],
                          all(KINDS[text][0] <= len(logprobs) <= KINDS[text][1] and max(logprobs) < 0 for samples in tickets for text, logprobs in samples)],
                         [{"seed": 15501, "tickets": 2000, "samples": 4}, 2000, {4}, 8000, 139743, {"answer": 3985, "stub": 1627, "ramble": 2388}, 1191, 1870, 2075, True],
                         "8,000 samples of 17.5 tokens on average: 1,191 tickets have a stub among their samples and 1,870 an answer; 2,075 samples have six tokens or fewer")

    def test_the_picks_are_those_of_a_separate_calculation(self):
        tickets = world()
        by_total, by_token = solution.kept(list(tickets), solution.total), solution.kept(list(tickets), solution.per_token)
        for place, samples in enumerate(tickets):
            totals = [math.fsum(logprobs) for text, logprobs in samples]
            means = [math.fsum(logprobs) / len(logprobs) for text, logprobs in samples]
            self.assertIs(by_total[place], samples[totals.index(max(totals))], f"ticket {place}")
            self.assertIs(by_token[place], samples[means.index(max(means))], f"ticket {place}")

    def test_as_shipped_the_shortest_sample_wins_1679_tickets_of_2000_and_an_answer_is_kept_in_891_of_1870(self):
        shipped = measured()["shipped"]
        self.assertEqual([shipped, round(shipped["tokens"] / 2000, 2), round(measured()["tokens"] / 8000, 2), round(100 * shipped["answer kept"] / shipped["with an answer"], 1)],
                         [{"answer": 891, "stub": 1094, "ramble": 15, "tokens": 14745, "with an answer": 1870, "answer kept": 891, "short": 1355, "shortest": 1679}, 7.37, 17.47, 47.6],
                         "by the total the shortest sample of the ticket is kept 1,679 times of 2,000, and a stub in 1,094 of the 1,191 tickets that have one; a pick has 7.4 tokens where a sample has 17.5")

    def test_with_the_rule_an_answer_is_kept_in_1273_of_1870_tickets(self):
        rule = measured()["rule"]
        self.assertEqual([rule, round(rule["tokens"] / 2000, 2), round(100 * rule["answer kept"] / rule["with an answer"], 1)],
                         [{"answer": 1273, "stub": 710, "ramble": 17, "tokens": 23982, "with an answer": 1870, "answer kept": 1273, "short": 886, "shortest": 965}, 11.99, 68.1],
                         "per token an answer is kept in 68.1 percent of the tickets that have one, against 47.6; the shortest sample still wins 965 tickets")

    def test_per_token_a_sample_of_few_tokens_still_wins_more_often_than_its_share(self):
        found = measured()
        self.assertEqual([found["short samples"], round(100 * found["short samples"] / found["samples"], 1), found["rule"]["short"], round(100 * found["rule"]["short"] / 2000, 1), found["shipped"]["short"]], [2075, 25.9, 886, 44.3, 1355],
                         "samples of six tokens or fewer are 25.9 percent of all samples, and per token they are kept for 44.3 percent of the tickets: a mean of few numbers is more a matter of luck")

    def test_the_rule_does_less_when_a_stub_is_more_likely_per_token_than_an_answer(self):
        more, less = measured(stub=0.20)["rule"], measured(stub=0.45)["rule"]
        self.assertEqual([[more["answer kept"], more["stub"], more["with an answer"]], [less["answer kept"], less["stub"], less["with an answer"]], measured(stub=0.20)["shipped"]["answer kept"], measured(stub=0.45)["shipped"]["answer kept"]],
                         [[1013, 972, 1870], [1548, 427, 1870], 837, 993],
                         "when the tokens of a stub are more likely than those of an answer, per token keeps an answer in 1,013 of 1,870 tickets; when they are less likely, in 1,548; the total is under both")

    def test_more_samples_for_a_ticket_make_the_total_worse(self):
        shipped, rule = measured(each=8)["shipped"], measured(each=8)["rule"]
        self.assertEqual([[shipped["answer kept"], shipped["with an answer"], shipped["stub"], shipped["tokens"]], [rule["answer kept"], rule["with an answer"], rule["stub"], rule["tokens"]], round(shipped["tokens"] / 2000, 2), round(rule["tokens"] / 2000, 2)],
                         [[547, 1990, 1453, 9383], [1095, 1990, 905, 19407], 4.69, 9.7], "with eight samples there is nearly always a stub among them: the total keeps an answer in 547 of 1,990 tickets, and a pick has 4.7 tokens")

    def test_leaving_out_samples_under_five_tokens_keeps_an_answer_in_1579_tickets_and_a_ramble_in_80(self):
        answer, shipped = practiced("practice_answer", 5), practiced("starter", 5)
        self.assertEqual([answer, {key: shipped[key] for key in measured()["rule"]} == measured()["rule"], shipped["answers left out"], round(100 * answer["answer kept"] / answer["with an answer"], 1)],
                         [{"answer": 1579, "stub": 341, "ramble": 80, "tokens": 31047, "with an answer": 1870, "answer kept": 1579, "short": 481, "shortest": 529, "answers left out": 23}, True, 0, 84.4],
                         "with samples under five tokens left out an answer is kept in 84.4 percent of the tickets that have one; the cost: a ramble is kept 80 times against 17, and in 23 tickets every answer was among the samples left out")

    def test_a_length_penalty_with_a_power_above_one_keeps_more_answers_until_the_rambles_win(self):
        found = [penalized(power) for power in (0.0, 0.5, 1.0, 1.2, 1.5, 2.0)]
        self.assertEqual([[one["answer kept"] for one in found], [one["stub"] for one in found], [one["ramble"] for one in found], found[0] == measured()["shipped"], found[2] == measured()["rule"]],
                         [[891, 968, 1273, 1466, 1651, 1647], [1094, 1018, 710, 508, 257, 53], [15, 14, 17, 26, 92, 300], True, True],
                         "the total divided by the number of tokens raised to a power: 0 is the total and 1 is per token; a power of 1.5 keeps an answer in 1,651 of 1,870 tickets, and at 2.0 a ramble is kept 300 times")

    def test_another_seed_tells_the_same_story(self):
        found = measured(15502)
        self.assertEqual([[found["shipped"]["answer kept"], found["shipped"]["shortest"]], [found["rule"]["answer kept"], found["rule"]["shortest"]], found["shipped"]["with an answer"]], [[901, 1728], [1303, 982], 1894])


if __name__ == "__main__":
    unittest.main()
