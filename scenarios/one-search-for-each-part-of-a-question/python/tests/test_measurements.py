"""The measurement of the rule, on a seeded handbook.

A seeded handbook (lesson_support.py): 170 chunks about 40 topics, and
1,000 questions in two parts, each part about another topic, with the chunk
that answers each part known. The search is the lesson's own, word for word,
and it is really run: once for the whole question, and once for each part.
The numbers of the handbook are made up, so the results show how the ways of
searching differ here, and not what any real handbook does. Every number
below was produced by running the lesson's own functions."""
import random
import unittest

from lesson_support import RUN, best_of_all, handbook, match_another_way, one_after_the_other, part_about, questions, turns_another_way
from question_parts import practice_answer
from question_parts.solution import answered, as_shipped, best_first, by_parts, match, names_of, search, take_turns

ROOM = RUN["room"]
CHUNKS, ASKED = questions()


def searched(chunks, asked, k):
    """One search for each part of each question."""
    return [[search(part, chunks, k) for part in parts] for parts, answers in asked]


def measure(chunks, asked, k, lists=None):
    """For each way: in how many questions every part has its answer among
    the k chunks, the first part has not, and the last part has not."""
    out = {"whole": [0, 0, 0], "turns": [0, 0, 0], "best": [0, 0, 0], "after": [0, 0, 0]}
    for (parts, answers), found in zip(asked, lists or searched(chunks, asked, k)):
        ways = {"whole": as_shipped(" ".join(parts), chunks, k), "turns": take_turns([names_of(pairs) for pairs in found], k), "best": best_of_all(found, k, best_first), "after": one_after_the_other(found, k)}
        for way, names in ways.items():
            out[way][0] += answered(names, answers) == len(answers)
            out[way][1] += answers[0] not in names
            out[way][2] += answers[-1] not in names
    return out


def with_floor(found, least, k):
    """The turns between the lists of one question, with a floor."""
    return take_turns([names_of(practice_answer.above(pairs, least)) for pairs in found], k)


LISTS = searched(CHUNKS, ASKED, ROOM)
TWO = measure(CHUNKS, ASKED, ROOM, LISTS)


class Measurements(unittest.TestCase):
    def test_the_handbook_is_170_seeded_chunks_and_1000_questions_in_two_parts(self):
        topics = {}
        for name in CHUNKS:
            topics[name[:3]] = topics.get(name[:3], 0) + 1
        alone = [names_of(found[0]) for found in LISTS]
        self.assertEqual([RUN["seed"], len(CHUNKS), len(topics), min(topics.values()), max(topics.values()), len(ASKED), sorted({len(part.split()) for parts, answers in ASKED for part in parts})], [11401, 170, 40, 3, 6, 1000, [3, 4, 5, 6, 7]])
        self.assertEqual([sum(1 for names, (parts, answers) in zip(alone, ASKED) if names[0] == answers[0]), sum(1 for names, (parts, answers) in zip(alone, ASKED) if answers[0] in names[:2]), sum(1 for names, (parts, answers) in zip(alone, ASKED) if answers[0] in names)],
                         [920, 995, 1000], "searched alone, the first part has its answer in first place for 920 questions, among the first two for 995, and among four for all")
        self.assertTrue(questions(count=50)[1] == ASKED[:50] and questions(count=50, seed=11402)[1] != ASKED[:50], "the same seed gives the same questions")
        for parts, answers in ASKED[:60]:
            self.assertEqual(by_parts(parts, CHUNKS, ROOM), take_turns([names_of(search(part, CHUNKS, ROOM)) for part in parts], ROOM), "by_parts is one search for each part, and turns")

    def test_one_search_for_the_whole_question_answers_both_parts_for_347_of_1000(self):
        self.assertEqual(TWO["whole"], [347, 1, 653], "with room for 4, one search has the answer of both parts for 347 questions; the answer of the second, shorter part is missing for 653")

    def test_one_search_for_each_part_answers_both_parts_for_982(self):
        self.assertEqual(TWO["turns"], [982, 5, 13], "with turns between the results both parts are answered for 982 questions; the first part misses its answer for 5 and the second for 13")

    def test_the_best_matches_of_both_lists_together_answer_both_parts_for_512(self):
        self.assertEqual([TWO["best"], TWO["after"]], [[512, 0, 488], [1, 0, 999]],
                         "the 4 best matches of both lists together: 512, since a longer part has the higher matches; one list after the other: 1")

    def test_three_parts_need_more_room(self):
        chunks, asked = questions(count=300, parts=3)
        four, six = measure(chunks, asked, 4), measure(chunks, asked, 6)
        self.assertEqual([four["whole"][0], four["turns"][0], four["best"][0], six["whole"][0], six["turns"][0], six["best"][0]], [5, 208, 8, 34, 292, 88],
                         "300 questions in three parts: with room for 4, turns answer all parts for 208 and one search for 5; with room for 6, for 292 and 34")

    def test_with_one_chunk_for_a_topic_the_whole_question_is_enough(self):
        rows = []
        for least, most in ((1, 1), (1, 2), (2, 3)):
            chunks, asked = questions(count=500, least_chunks=least, most_chunks=most)
            got = measure(chunks, asked, ROOM)
            rows.append([len(chunks), got["whole"][0], got["turns"][0]])
        self.assertEqual(rows, [[40, 500, 500], [59, 491, 500], [100, 412, 498]],
                         "with one chunk for each topic one search answers both parts for all 500 questions; with one or two, for 491; with two or three, for 412: the parts matter where a topic has several chunks that crowd the room")

    def test_a_part_that_the_handbook_does_not_answer_fills_its_turns_with_other_topics(self):
        rng, full, answer, common = handbook()
        rest = {name: text for name, text in full.items() if not name.startswith("k39")}
        rng = random.Random(11402)
        asked = []
        for _ in range(300):
            topic = int(rng.random() * 39)
            first = part_about(rng, full, answer, topic, 5 + int(rng.random() * 3), common)
            asked.append(([first, part_about(rng, full, answer, 39, 3 + int(rng.random() * 2), common)], answer[topic]))
        lists = [[search(part, rest, ROOM) for part in parts] for parts, right in asked]
        table = []
        for least in (0.0, 0.2, 0.4):
            taken = [with_floor(found, least, ROOM) for found in lists]
            table.append([least, sum(1 for names, (parts, right) in zip(taken, asked) for name in names if not name.startswith(right[:3])), sum(1 for names, (parts, right) in zip(taken, asked) if right not in names)])
        self.assertEqual([table, round(max(score for found in lists for name, score in found[1]), 3)], [[[0.0, 592, 1], [0.2, 0, 0], [0.4, 0, 0]], 0.154],
                         "300 questions whose second part is about a topic that is not in the handbook: without a floor 592 chunks of other topics go to the model, and with a floor of 0.2 none; such a part matches at 0.154 at most")
        self.assertEqual(practice_answer.by_parts(asked[0][0], rest, ROOM, 0.2), with_floor(lists[0], 0.2, ROOM))

    def test_a_floor_that_is_too_high_loses_the_answers_of_short_parts(self):
        both = [sum(1 for (parts, answers), found in zip(ASKED, LISTS) if answered(with_floor(found, least, ROOM), answers) == 2) for least in (0.0, 0.2, 0.3, 0.4)]
        right = sorted(match(parts[1], CHUNKS[answers[1]]) for parts, answers in ASKED)
        self.assertEqual([both, round(right[0], 3), round(right[len(right) // 2], 3)], [[982, 982, 983, 560], 0.309, 0.401],
                         "on the questions that the handbook does answer, floors of 0.2 and 0.3 lose nothing, and a floor of 0.4 loses the answers of 422 questions: the answer of a short part matches at 0.309 or more, 0.401 in the middle")
        for (parts, answers), found in zip(ASKED[:150], LISTS):
            lists = [names_of(pairs) for pairs in found]
            self.assertEqual(take_turns(lists, ROOM), turns_another_way(lists, ROOM))
            for name in lists[0]:
                self.assertAlmostEqual(match(parts[0], CHUNKS[name]), match_another_way(parts[0], CHUNKS[name]), places=12)


if __name__ == "__main__":
    unittest.main()
