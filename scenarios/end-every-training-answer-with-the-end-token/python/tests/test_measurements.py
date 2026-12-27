"""The measurement of the rule, on seeded answers.

2,000 seeded answers of one to four short sentences (lesson_support.py),
written to training rows by the lesson's own functions, and the lesson's
own model: a table of which token follows which. A thousand replies are
drawn from the table by chance, each next token as often as it followed
in the rows. The answers are made up, and a table of pairs is no language
model. So the numbers below show what an end token in the training rows
does to stopping, and not how a real model writes. Every number was
produced by running the lesson's own functions."""
import random
import unittest

from lesson_support import RUN, answers, drawn, follow_another_way, learn_another_way, reply_another_way, talks
from end_token import practice_answer, starter
from end_token.solution import END, as_shipped, by_the_rule, check, follow, learn, reply


def replies(rows, limit=RUN["limit"], first="<start>", seed=8):
    """A thousand replies drawn from the model of `rows`: how many stop by themselves, the tokens of all of
    them, how many end on a period, and how many go on to a turn of the user."""
    table = learn(rows)
    rng = random.Random(seed)
    out = [drawn(table, rng, limit, first) for _ in range(RUN["replies"])]
    return [sum(1 for tokens, by_itself in out if by_itself), sum(len(tokens) for tokens, by_itself in out), sum(1 for tokens, by_itself in out if tokens and tokens[-1] == "."), sum(1 for tokens, by_itself in out if "user:" in tokens)]


def without_end(share):
    """The rows of the rule, with the end token taken off a seeded share of them."""
    rng = random.Random(7)
    return [row if rng.random() >= share else row[:-1] for row in by_the_rule(answers())]


class Measurements(unittest.TestCase):
    def test_the_answers_are_2000_seeded_ones_and_about_half_have_one_sentence(self):
        rows = as_shipped(answers())
        periods = [row.count(".") for row in rows]
        self.assertEqual([RUN, len(rows), sum(len(row) for row in rows), round(sum(len(row) for row in rows) / len(rows), 2), max(len(row) for row in rows), sum(periods), periods.count(1), answers()[0]],
                         [{"seed": 12901, "answers": 2000, "replies": 1000, "limit": 60}, 2000, 27301, 13.65, 36, 3809, 1022, "the key will be late . the seat was ready ."], "2,000 answers of 13.65 tokens in the mean; 1,022 have one sentence")
        self.assertTrue(answers() is answers() and answers(RUN["seed"] + 1)[0] != answers()[0], "the same seed gives the same answers")

    def test_as_shipped_no_reply_of_a_thousand_stops_by_itself(self):
        rows = as_shipped(answers())
        self.assertEqual([replies(rows), learn(rows)["."], END in learn(rows)["."]], [[0, 60000, 143, 0], {"the": 1809}, False],
                         "after a period the rows have only the beginning of another sentence, 1,809 times: every reply runs to the limit of 60 tokens, and 857 of 1,000 are cut in the middle of a sentence")

    def test_with_the_rule_995_replies_stop_and_are_as_long_as_the_answers(self):
        rows = by_the_rule(answers())
        self.assertEqual([replies(rows), learn(rows)["."], round(replies(rows)[1] / 1000, 2)], [[995, 14608, 995, 0], {"the": 1809, "<end>": 2000}, 14.61],
                         "995 of 1,000 replies stop by themselves, after a period; a reply has 14.61 tokens in the mean, where the answers it learned from have 13.65")

    def test_a_set_with_some_rows_that_lack_the_end_token_gives_longer_replies_and_is_refused(self):
        got = []
        for share in (0.1, 0.25, 0.5, 0.9):
            rows = without_end(share)
            try:
                check(rows)
                refused = False
            except ValueError:
                refused = True
            got.append([sum(1 for row in rows if row[-1] != END)] + replies(rows)[:2] + [refused])
        self.assertEqual(got, [[212, 994, 15325, True], [540, 988, 16705, True], [1030, 954, 20363, True], [1797, 566, 41127, True]],
                         "212 rows of 2,000 without the end token: replies that are 5 percent longer, and nothing else to see; 1,030 rows without it: 39 percent longer. The check refuses every one of these sets")

    def test_the_limit_is_what_ends_a_reply_as_shipped(self):
        shipped, ruled = as_shipped(answers()), by_the_rule(answers())
        self.assertEqual([[replies(shipped, limit)[1], replies(ruled, limit)[1], 1000 - replies(ruled, limit)[0]] for limit in (20, 60, 200)], [[20000, 11639, 239], [60000, 14608, 5], [200000, 14659, 0]],
                         "as shipped a reply is as long as the limit allows, whatever the limit; with the rule a limit of 200 tokens cuts no reply, and a limit of 20 cuts 239 that had more to say")

    def test_the_most_likely_reply_goes_round_one_sentence_for_ever_as_shipped(self):
        shipped, ruled = reply(learn(as_shipped(answers())), "the", 60), reply(learn(by_the_rule(answers())), "the", 60)
        self.assertEqual([len(shipped[0]), shipped[1], " ".join(shipped[0][:10]), ruled, [row[0] for row in as_shipped(answers())].count("the")], [60, False, "the refund was late . the refund was late .", (["the", "refund", "was", "late", "."], True), 2000],
                         "with the most frequent token every time, as in the lesson: one sentence again and again as shipped, and that sentence once with the rule")

    def test_a_stop_at_the_first_period_ends_every_reply_and_cuts_half_of_the_answers(self):
        table = learn(as_shipped(answers()))
        rng = random.Random(8)
        cut = []
        for _ in range(RUN["replies"]):
            tokens = drawn(table, rng, RUN["limit"])[0]
            cut.append(tokens[:tokens.index(".") + 1] if "." in tokens else tokens)
        more = sum(1 for row in as_shipped(answers()) if row.count(".") > 1)
        self.assertEqual([round(sum(len(tokens) for tokens in cut) / len(cut), 2), more, round(more / 2000, 3)], [7.11, 978, 0.489],
                         "a server that cuts every reply at its first period needs no end token, and gives replies of 7.11 tokens: one sentence, where 978 of the 2,000 answers have more")

    def test_a_conversation_with_one_end_token_teaches_the_model_to_write_the_next_question(self):
        got = []
        for file in (starter, practice_answer):
            rows = [file.row_of(list(talk)) for talk in talks()]
            got.append([sum(row.count(END) for row in rows)] + replies(rows, 40, "assistant:", 9) + [file.learn(rows)["."]])
        self.assertEqual([len(talks()), sum(len(talk) // 2 for talk in talks()), got],
                         [500, 1265, [[500, 793, 21119, 810, 630, {"user:": 765, "<end>": 500}], [1265, 999, 8243, 999, 0, {"<end>": 1265}]]],
                         "500 conversations with 1,265 answers. One end token for a conversation: 630 of 1,000 replies go on to write a turn of the user. One for every answer: none does, and a reply has 8.2 tokens where it had 21.1")


class SeededProperties(unittest.TestCase):
    """The functions of the lesson against ones made another way (lesson_support.py), on seeded rows."""

    def test_the_table_and_the_most_frequent_follower_are_those_made_another_way(self):
        for rows in (as_shipped(answers()[:300]), by_the_rule(answers()[300:700]), [practice_answer.row_of(list(talk)) for talk in talks()[:100]]):
            table = learn(rows)
            self.assertEqual(table, learn_another_way(rows))
            self.assertEqual([list(after.items()) for after in table.values()], [list(after.items()) for after in learn_another_way(rows).values()], "the followers of a token stand in the order in which they were first seen")
            for token in list(table) + ["never seen", END]:
                self.assertEqual(follow(table, token), follow_another_way(table, token), token)

    def test_a_reply_is_the_one_made_another_way(self):
        for rows in (as_shipped(answers()[:200]), by_the_rule(answers()[:200]), [starter.row_of(list(talk)) for talk in talks()[:100]]):
            table = learn(rows)
            for first in list(table)[:40]:
                for limit in (1, 2, 7, 30):
                    self.assertEqual(reply(table, first, limit), reply_another_way(table, first, limit), f"a reply that begins with {first}, with a limit of {limit}")


if __name__ == "__main__":
    unittest.main()
