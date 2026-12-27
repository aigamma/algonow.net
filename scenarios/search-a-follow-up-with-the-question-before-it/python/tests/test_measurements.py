"""The measurement of the rule, on seeded conversations.

400 seeded conversations of one to six questions over 200 seeded pages
(lesson_support.py). A question that stands alone has words of its topic;
a follow-up has only the words of what it asks about, which every topic
shares. All of it is made up. So the numbers below show what each way of
building the search does with one kind of conversation, and not what any
real chat looks like. Every number was produced by running the lesson's
own functions; the two other ways of building the search and the other
weights are in lesson_support.py."""
import functools
import random
import unittest

from lesson_support import KINDS, RUN, found_by, joined, one_before_at, whole, world
from follow_up import practice_answer, starter
from follow_up.solution import as_shipped, best, by_the_rule, shared, words

# Measured, for the five kinds of question in the order of KINDS: the first question of a conversation, a question
# that stands alone on the same topic, one that stands alone on a new topic, a follow-up after a question that
# stands alone, and a follow-up after a follow-up. Each entry is the questions that found their page among the 3
# best. Of each kind there are 400, 204, 301, 340, and 186 questions.
PINS = {
    "kinds": [200, 400, 1431, [400, 204, 301, 340, 186], [63, 73, 52, 67, 72, 73], ("t6a0", "t6w0 t6w1 t6w2 a0w0 a0w1 c21 c2 c9 c11"), ("t11w1 t11w0 a0w0 a0w1 c9 c13", "t11a0", "first")],
    "as shipped": [(399, 203, 301, 43, 19), 965],
    "the rule": [(399, 203, 300, 186, 24), 1112, 1, True],
    "joined": [(399, 175, 211, 272, 9), 1066, 90, 28],
    "whole": [(399, 154, 129, 227, 88), 997],
    "answer": [(399, 203, 300, 200, 41), 1143, 24],
    # for the weights 1/4, 1/2, 3/4, and 1: the follow-ups after a question that stands alone, the questions on a new topic, and all
    "weights": [[[94, 301, 1020], [186, 300, 1112], [251, 288, 1154], [247, 196, 1037]], True, True],
    # with five pages for a question: as shipped, the rule, the two questions as one text, and the practice answer
    "five": [[(400, 204, 301, 65, 34), 1004], [(400, 204, 301, 261, 30), 1196], [(400, 200, 267, 323, 17), 1207], [(400, 204, 301, 273, 58), 1236]],
    # two other seeds: the questions, and for the same four ways the follow-ups after a question that stands alone, the new topics, and all
    "seeds": [[1364, [47, 299, 973], [173, 295, 1096], [239, 211, 1040], [190, 295, 1134]], [1468, [47, 329, 982], [213, 323, 1146], [276, 232, 1078], [233, 323, 1197]]],
}


@functools.lru_cache(maxsize=None)
def found(way, seed=RUN["seed"], k=RUN["k"]):
    """The questions of each kind that find their page, for one way of building the search."""
    if way == "joined":
        search = functools.partial(joined, words=words, shared=shared, best=best)
    elif way == "whole":
        search = functools.partial(whole, words=words, shared=shared, best=best)
    elif isinstance(way, float):
        search = one_before_at(way, words, shared, best)
    else:
        search = {"as shipped": as_shipped, "the rule": by_the_rule, "answer": practice_answer.search, "starter": starter.search}[way]
    got = found_by(search, seed, k, words)
    return tuple(got[kind][0] for kind in KINDS)


class Measurements(unittest.TestCase):
    def test_the_world_is_400_seeded_conversations_over_200_seeded_pages(self):
        pages, talks = world()
        counts = [sum(1 for turns in talks for turn in turns if turn[2] == kind) for kind in KINDS]
        listed = dict((name, words(text)) for name, text in pages)
        leaning = [turn for turns in talks for turn in turns if turn[2] in KINDS[3:]]
        self.assertEqual([len(pages), len(talks), sum(counts), counts, [sum(1 for turns in talks if len(turns) == size) for size in range(1, 7)], pages[0], talks[0][0]], PINS["kinds"],
                         "200 pages and 400 conversations with 1,431 questions: 400 first questions, 204 that stand alone on the same topic, 301 on a new topic, 340 follow-ups after a question that stands alone, and 186 after a follow-up")
        self.assertTrue(world() is world() and world(RUN["seed"] + 1)[1][0] != talks[0], "the same seed gives the same world")
        # A follow-up has no word of its topic: of the five words that its page has of its own, the question has two.
        for question, wanted, kind in leaning:
            asked = words(question)
            self.assertEqual([sum(1 for word in asked if word.startswith("t")), sum(1 for word in asked if word.startswith("a") and word in listed[wanted])], [0, 2], question)
        for turns in talks:
            for question, wanted, kind in turns:
                if kind not in KINDS[3:]:
                    self.assertEqual(sum(1 for word in words(question) if word.startswith("t") and word in listed[wanted]), 2, question)

    def test_as_shipped_a_follow_up_finds_its_page_by_luck(self):
        self.assertEqual([found("as shipped"), sum(found("as shipped"))], PINS["as shipped"],
                         "as shipped 965 of 1,431 questions find their page: nearly every question that stands alone, 43 of 340 follow-ups after such a question, and 19 of 186 after a follow-up")

    def test_with_the_rule_more_than_half_of_the_follow_ups_find_their_page(self):
        ruled, shipped = found("the rule"), found("as shipped")
        self.assertEqual([ruled, sum(ruled), sum(shipped[:3]) - sum(ruled[:3]), found("starter") == ruled], PINS["the rule"],
                         "with the rule 1,112 questions find their page: 186 of 340 follow-ups where 43 did, and of the 905 questions that stand alone one fewer than as shipped (2 lose it and 1 finds it); the practice file as shipped is the rule")

    def test_question_by_question_the_rule_costs_two_questions_that_stand_alone_their_page(self):
        pages, talks = world()
        listed = [(name, words(text)) for name, text in pages]
        lost, gained = dict((kind, 0) for kind in KINDS), dict((kind, 0) for kind in KINDS)
        for turns in talks:
            so_far = []
            for question, wanted, kind in turns:
                so_far.append(question)
                alone, ruled = wanted in as_shipped(so_far, listed, RUN["k"]), wanted in by_the_rule(so_far, listed, RUN["k"])
                lost[kind] += 1 if alone and not ruled else 0
                gained[kind] += 1 if ruled and not alone else 0
        self.assertEqual([[lost[kind] for kind in KINDS], [gained[kind] for kind in KINDS]], [[0, 1, 1, 0, 2], [0, 1, 0, 143, 7]],
                         "of the 905 questions that stand alone, 2 lose their page with the rule and 1 finds it that had not; 143 follow-ups after a question that stands alone find their page and none loses it")

    def test_the_two_questions_as_one_text_find_more_follow_ups_and_lose_new_topics(self):
        got, shipped = found("joined"), found("as shipped")
        self.assertEqual([got, sum(got), shipped[2] - got[2], shipped[1] - got[1]], PINS["joined"],
                         "with the last two questions as one text 272 of 340 follow-ups find their page, more than with the rule; 90 of 301 questions on a new topic lose theirs, and 28 fewer of the 204 on the same topic find it")

    def test_the_whole_conversation_as_one_text_loses_more_than_half_of_the_new_topics(self):
        got = found("whole")
        self.assertEqual([got, sum(got)], PINS["whole"], "with the whole conversation as one text 129 of 301 questions on a new topic find their page, and 88 of 186 follow-ups after a follow-up")

    def test_the_weight_of_the_earlier_question_is_a_dial(self):
        got = [[found(weight)[3], found(weight)[2], sum(found(weight))] for weight in (0.25, 0.5, 0.75, 1.0)]
        self.assertEqual([got, found(0.5) == found("the rule"), found(0.0) == found("as shipped")], PINS["weights"],
                         "at a quarter, a half, three quarters, and the full weight, 94, 186, 251, and 247 of 340 follow-ups find their page, and 301, 300, 288, and 196 of 301 questions on a new topic: "
                         "more weight finds more follow-ups and costs more of the other questions")

    def test_the_practice_answer_finds_more_of_the_follow_ups_that_come_after_a_follow_up(self):
        got, ruled = found("answer"), found("the rule")
        self.assertEqual([got, sum(got), ruled[4]], PINS["answer"],
                         "with every earlier question at half the weight of the one after it, 41 of 186 follow-ups after a follow-up find their page where the rule finds 24, and 200 of 340 after a question that stands alone")

    def test_with_five_pages_for_a_question_the_same_order_holds(self):
        self.assertEqual([[found(way, RUN["seed"], 5), sum(found(way, RUN["seed"], 5))] for way in ("as shipped", "the rule", "joined", "answer")], PINS["five"],
                         "with five pages for a question, 65, 261, and 323 of 340 follow-ups find their page as shipped, with the rule, and with the two questions as one text, which still loses 34 of 301 questions on a new topic")

    def test_other_seeded_worlds_tell_the_same_story(self):
        got = []
        for seed in (13802, 13803):
            got.append([sum(found_by(as_shipped, seed, RUN["k"], words)[kind][1] for kind in KINDS)] + [[found(way, seed)[3], found(way, seed)[2], sum(found(way, seed))] for way in ("as shipped", "the rule", "joined", "answer")])
        self.assertEqual(got, PINS["seeds"])


class SeededProperties(unittest.TestCase):
    """The functions of the lesson against ones made another way, on seeded input."""

    def test_the_rule_ranks_the_pages_as_a_count_made_with_sets_does(self):
        pages, talks = world()
        listed = [(name, words(text)) for name, text in pages]
        rng = random.Random(1381)
        for round_ in range(200):
            turns = talks[int(rng.random() * len(talks))]
            upto = 1 + int(rng.random() * len(turns))
            asked = [question for question, wanted, kind in turns[:upto]]
            last, before = set(words(asked[-1])), set(words(asked[-2])) if upto > 1 else set()
            scored = sorted(range(len(listed)), key=lambda place: (-(len(last & set(listed[place][1])) + len(before & set(listed[place][1])) / 2), place))
            self.assertEqual(by_the_rule(asked, listed, 4), [listed[place][0] for place in scored[:4]], f"round {round_}")
            plain = sorted(range(len(listed)), key=lambda place: (-len(last & set(listed[place][1])), place))
            self.assertEqual(as_shipped(asked, listed, 4), [listed[place][0] for place in plain[:4]], f"round {round_}")

    def test_a_first_question_is_searched_alone_by_every_way(self):
        pages, talks = world()
        listed = [(name, words(text)) for name, text in pages]
        for turns in talks[:200]:
            one = [turns[0][0]]
            self.assertEqual([by_the_rule(one, listed, 3), practice_answer.search(one, listed, 3), starter.search(one, listed, 3)], [as_shipped(one, listed, 3)] * 3)

    def test_the_practice_answer_with_two_questions_is_the_rule_and_leaves_the_conversation_alone(self):
        pages, talks = world()
        listed = [(name, words(text)) for name, text in pages]
        for turns in talks[:200]:
            asked = [question for question, wanted, kind in turns]
            given = list(asked)
            got = practice_answer.search(given, listed, 3)
            self.assertEqual([given, practice_answer.search(asked[-2:], listed, 3), len(got), len(set(got))], [asked, by_the_rule(asked, listed, 3), 3, 3])

    def test_words_of_words_are_the_same_words(self):
        pages, talks = world()
        for name, text in pages[:100]:
            self.assertEqual([words(" ".join(words(text))), words(text.upper() + "?")], [words(text), words(text)])


if __name__ == "__main__":
    unittest.main()
