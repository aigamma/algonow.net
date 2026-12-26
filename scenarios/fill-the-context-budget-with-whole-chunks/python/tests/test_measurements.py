"""Seeded checks and the measurement of what shipped.

2,000 seeded queries (lesson_support.py): instructions of 40 tokens, a
question of 8 to 30, and 8 retrieved chunks of 20 to 120 tokens in the order
of their rank, of which one holds the answer. The prompt has room for 400
tokens. Every number below was produced by running the lesson's own
functions on those queries."""
import statistics
import unittest

from lesson_support import RUN, left_of_another_way, pack_another_way, pack_skipping_another_way, queries
from context_budget import practice_answer
from context_budget.solution import CHUNKS, INSTRUCTIONS, LIMIT, QUESTION, build, left_of, pack, prompt_shipped, size

ROOM = RUN["limit"]


class Measurements(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.queries = queries()
        cls.sizes = [[size(query["instructions"])] + [size(chunk) for chunk in query["chunks"]] + [size(query["question"])] for query in cls.queries]
        cls.rooms = [ROOM - sizes[0] - sizes[-1] for sizes in cls.sizes]
        cls.kept = [pack(query["chunks"], room) for query, room in zip(cls.queries, cls.rooms)]
        cls.skipped = [practice_answer.pack(query["chunks"], room) for query, room in zip(cls.queries, cls.rooms)]

    def test_the_queries_are_2000_with_eight_chunks_each(self):
        chunk_tokens = [tokens for sizes in self.sizes for tokens in sizes[1:-1]]
        self.assertEqual([RUN, len(self.queries), len(chunk_tokens), round(statistics.mean(chunk_tokens), 1), round(statistics.mean(sum(sizes) for sizes in self.sizes), 1)],
                         [{"seed": 8401, "queries": 2000, "limit": 400, "instructions": 40, "chunks": 8}, 2000, 16000, 70.1, 620.0], "all the parts of a query have 620 tokens on average, for a room of 400")
        self.assertEqual([sum(1 for query in self.queries if query["answer"] == rank) for rank in range(8)], [882, 526, 255, 152, 87, 58, 24, 16], "where the chunk with the answer stands in the ranking")
        self.assertTrue(queries() == self.queries, "the same seed gives the same queries")

    def test_every_packing_is_the_one_made_another_way(self):
        for query, sizes, room, kept, skipped in zip(self.queries, self.sizes, self.rooms, self.kept, self.skipped):
            self.assertTrue(kept == pack_another_way(query["chunks"], room) and skipped == pack_skipping_another_way(query["chunks"], room))
            self.assertEqual(left_of(sizes, ROOM), left_of_another_way(sizes, ROOM))

    def test_as_shipped_the_question_is_whole_in_8_of_2000_prompts(self):
        whole_question = 0
        cut_chunk = 0
        whole_answer = 0
        both = 0
        for query, sizes in zip(self.queries, self.sizes):
            stay = left_of(sizes, ROOM)
            question = stay[-1] == sizes[-1]
            answer = stay[1 + query["answer"]] == sizes[1 + query["answer"]]
            whole_question += question
            whole_answer += answer
            both += question and answer
            cut_chunk += any(0 < one < whole for one, whole in zip(stay[1:-1], sizes[1:-1]))
        self.assertEqual([whole_question, cut_chunk, whole_answer, both], [8, 1958, 1858, 8], "the question is whole in 8 prompts, a chunk is cut in the middle in 1,958, and only 8 prompts hold the whole question and the whole chunk with the answer")
        first = self.queries[0]
        shipped = prompt_shipped(first["instructions"], first["chunks"], first["question"], ROOM)
        self.assertEqual([size(shipped), first["question"] in shipped], [ROOM, False])

    def test_by_the_rule_the_question_is_whole_every_time_and_no_chunk_is_cut(self):
        with_answer = 0
        for query, kept in zip(self.queries, self.kept):
            prompt, again = build(query["instructions"], query["chunks"], query["question"], ROOM)
            self.assertTrue(again == kept and prompt.split("\n") == [query["instructions"]] + kept + [query["question"]] and size(prompt) <= ROOM)
            with_answer += query["chunks"][query["answer"]] in kept
        unused = [room - sum(size(chunk) for chunk in kept) for room, kept in zip(self.rooms, self.kept)]
        self.assertEqual([with_answer, round(statistics.mean(len(kept) for kept in self.kept), 2), round(statistics.mean(unused), 1)], [1827, 4.46, 40.3],
                         "1,827 prompts hold the whole question and the whole chunk with the answer; 4.46 chunks on average, and 40.3 tokens of room are left unused")

    def test_skipping_keeps_the_chunk_with_the_answer_in_1850_prompts_and_uses_more_of_the_room(self):
        with_answer = sum(1 for query, kept in zip(self.queries, self.skipped) if query["chunks"][query["answer"]] in kept)
        unused = [room - sum(size(chunk) for chunk in kept) for room, kept in zip(self.rooms, self.skipped)]
        self.assertEqual([with_answer, round(statistics.mean(len(kept) for kept in self.skipped), 2), round(statistics.mean(unused), 1), sum(1 for one, other in zip(self.kept, self.skipped) if one != other)], [1850, 4.91, 21.2, 801],
                         "the practice variation: 1,850 prompts with the answer, 4.91 chunks, 21.2 tokens unused, and another choice than the rule in 801 queries")
        self.assertTrue(all(skipped[:len(kept)] == kept for kept, skipped in zip(self.kept, self.skipped)), "it keeps everything that the rule keeps")

    def test_smallest_first_leaves_the_best_chunk_out_in_643_queries(self):
        with_answer = 0
        best_out = 0
        count = 0
        for query, room in zip(self.queries, self.rooms):
            kept = []
            left = room
            for chunk in sorted(query["chunks"], key=size):
                if size(chunk) <= left:
                    kept.append(chunk)
                    left -= size(chunk)
            with_answer += query["chunks"][query["answer"]] in kept
            best_out += query["chunks"][0] not in kept
            count += len(kept)
        self.assertEqual([with_answer, best_out, round(count / 2000, 2)], [1332, 643, 5.42], "more chunks, 5.42 on average, and the chunk with the answer in only 1,332 prompts")

    def test_a_prompt_by_the_rule_never_passes_the_limit(self):
        for query in self.queries[:300]:
            for limit in (80, 150, 400, 900):
                prompt, kept = build(query["instructions"], query["chunks"], query["question"], limit)
                self.assertTrue(size(prompt) <= limit and prompt.endswith(query["question"]) and kept == query["chunks"][:len(kept)])
        with self.assertRaises(ValueError):
            build(self.queries[0]["instructions"], self.queries[0]["chunks"], self.queries[0]["question"], 45)

    def test_the_five_chunks_of_the_lesson_in_numbers(self):
        sizes = [size(INSTRUCTIONS)] + [size(chunk) for chunk in CHUNKS] + [size(QUESTION)]
        prompt, kept = build(INSTRUCTIONS, CHUNKS, QUESTION, LIMIT)
        skipping = practice_answer.pack(CHUNKS, LIMIT - sizes[0] - sizes[-1])
        self.assertEqual([left_of(sizes, LIMIT), len(kept), size(prompt), practice_answer.numbers(skipping), sizes[0] + sizes[-1] + sum(size(chunk) for chunk in skipping)], [[8, 17, 22, 9, 4, 0, 0], 2, 54, [1, 2, 5], 59])


if __name__ == "__main__":
    unittest.main()
