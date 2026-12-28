"""The functions of the worked example on a seeded index, and the files that
the lesson page and its animation read.

lesson_support.py says how the index is made: 300 pages of 3 to 45 tokens,
embedded in batches of 16 that are filled up with pads to their longest page,
and a query about each page that is embedded alone. A way of making the
vectors is measured by how many of the 300 queries find their own page as the
closest one. Each measured number is held against a second way to it: a count
of the tokens, or the same vectors made in another way."""
import collections
import json
import math
import unittest

import trace_support
from lesson_support import FIXTURES, RUN, batches, dot, found, index, measured, pages, slots, unit
from masked_mean import practice_answer, starter
from masked_mean.solution import BATCH, PAD, QUERY, closest, cosine, mean_of_real, mean_of_row


class TheIndex(unittest.TestCase):
    def test_the_index_has_300_pages_of_ten_lengths_and_a_pad_that_is_no_vector_of_zeros(self):
        pad, made = pages()
        lengths = collections.Counter(len(tokens) for number, tokens, query in made)
        self.assertEqual([len(made), sorted(lengths.items()), sum(len(tokens) for number, tokens, query in made), sorted({len(query) for number, tokens, query in made}), {len(vector) for number, tokens, query in made for vector in tokens}, len(pad),
                          round(math.hypot(*pad), 3), [number for number, tokens, query in made[:3]]],
                         [300, [(3, 28), (4, 26), (5, 32), (6, 38), (8, 35), (10, 37), (14, 25), (20, 23), (30, 25), (45, 31)], 4181, [3, 4, 5, 6], {12}, 12, 2.272, [0, 1, 2]],
                         "300 pages with 4,181 tokens in all, from 28 pages of 3 tokens to 31 pages of 45; a query has 3 to 6 tokens; every vector has 12 numbers, and the vector at a pad has a length of 2.27")

    def test_the_index_is_the_same_every_time_and_another_seed_gives_another(self):
        pages.cache_clear()
        first = pages()
        pages.cache_clear()
        self.assertEqual(first, pages())
        self.assertNotEqual(first[1][:5], pages(17402)[1][:5])

    def test_a_batch_is_filled_up_to_its_longest_page_and_two_places_in_three_hold_a_pad(self):
        table = batches()
        pad, made = pages()
        self.assertEqual([len(table), sorted(collections.Counter(len(batch) for batch in table).items()), slots(table), round(8359 / 12540, 3), 12540 - 4181, all(len(row) == len(mask) == len(batch[0][1]) for batch in table for number, row, mask in batch),
                          all(mask == sorted(mask, reverse=True) for batch in table for number, row, mask in batch), all(row[place] == list(pad) for batch in table for number, row, mask in batch for place in range(sum(mask), len(mask))),
                          [number for batch in table for number, row, mask in batch] == list(range(300)), sorted(collections.Counter(len(batch[0][2]) for batch in table).items()), sum(len(mask) == sum(mask) for batch in table for number, row, mask in batch),
                          slots(batches(by_length=True)), slots(batches(size=1)), slots(batches(size=64)), 300 * 45],
                         [19, [(12, 1), (16, 18)], (12540, 8359), 0.667, 8359, True, True, True, True, [(30, 4), (45, 15)], 38, (4588, 407), (4181, 0), (13500, 9319), 13500],
                         "19 batches in the order the pages came, 15 of them filled up to 45 places and 4 to 30: 12,540 places, of which 8,359 hold a pad, two in three; only 38 pages are as long as their batch; sorted by length the batches have 407 pads, "
                         "and in batches of 64 every row has 45 places")


class Measured(unittest.TestCase):
    def test_as_shipped_77_of_300_queries_find_their_page_and_no_page_of_three_tokens_is_found(self):
        kept = index(batches(), False)
        hits, by_length = found(kept)
        pad, made = pages()
        short = [number for number, tokens, query in made if len(tokens) == 3]
        self.assertEqual([measured()["shipped"], hits, by_length, sum(count[1] for count in by_length[:3]), round(sum(cosine(list(pad), kept[number]) for number in short) / len(short), 2), measured(17402)["shipped"]],
                         [[77, 12540, 8359, 19], 77, [[3, 0, 28], [4, 0, 26], [5, 0, 32], [6, 1, 38], [8, 1, 35], [10, 6, 37], [14, 6, 25], [20, 12, 23], [30, 20, 25], [45, 31, 31]], 0, 0.99, [80, 13260, 8668, 19]],
                         "with the mean of the whole row 77 of 300 queries find their page: none of the 86 pages with 3, 4 or 5 tokens, and all 31 pages of 45 tokens, which have no pads; the vector of a page of 3 tokens points the way of a pad, with a "
                         "cosine of 0.99; another seed gives 80")

    def test_with_the_rule_210_queries_find_their_page_and_the_vectors_are_those_of_pages_embedded_alone(self):
        ruled, alone = index(batches(), True), index(batches(size=1), False)
        hits, by_length = found(ruled)
        pad, made = pages()
        short = [number for number, tokens, query in made if len(tokens) == 3]
        self.assertEqual([measured()["the rule"], hits, by_length, sum(ruled[number] == alone[number] for number in ruled), measured()["alone"], round(sum(cosine(list(pad), ruled[number]) for number in short) / len(short), 2), measured(17402)["the rule"],
                          measured(17402)["alone"]],
                         [[210, 12540, 8359, 19], 210, [[3, 15, 28], [4, 15, 26], [5, 23, 32], [6, 22, 38], [8, 25, 35], [10, 25, 37], [14, 20, 25], [20, 19, 23], [30, 20, 25], [45, 26, 31]], 300, [210, 4181, 0, 300], 0.01, [205, 13260, 8668, 19],
                          [205, 4592, 0, 300]],
                         "with the mean of the real tokens 210 of 300 queries find their page, 15 of the 28 pages of 3 tokens among them; every one of the 300 vectors is the vector of its page embedded alone, which takes 300 calls of the model and not 19; "
                         "the pages of 45 tokens are found 26 times and not 31, since the short pages are in the running again")

    def test_the_vector_of_a_page_as_shipped_depends_on_the_batch_it_shares(self):
        small, large, alone = index(batches(), False), index(batches(size=64), False), index(batches(size=1), False)
        ruled, wide = index(batches(), True), index(batches(size=64), True)
        self.assertEqual([sum(small[number] != large[number] for number in small), 4 * 16, sum(small[number] != alone[number] for number in small), 300 - 38, sum(ruled[number] == wide[number] for number in ruled), measured()["larger"], measured(17402)["larger"]],
                         [64, 64, 262, 262, 300, [68, 13500, 9319, 5], [78, 13500, 8908, 5]],
                         "as shipped 262 pages have another vector in a batch of 16 than alone, every page that is not the longest of its batch, and the 64 pages of the four batches that end at 30 places have yet another in batches of 64; with the rule "
                         "all 300 have one vector; in batches of 64 what shipped finds 68 pages")

    def test_sorting_the_pages_by_length_leaves_few_pads_and_nearly_repairs_what_shipped(self):
        kept = index(batches(by_length=True), False)
        ruled = index(batches(), True)
        self.assertEqual([measured()["sorted"], found(kept)[0], sum(kept[number] == ruled[number] for number in kept), measured(17402)["sorted"], measured(17402)["the rule"][0]], [[203, 4588, 407, 19], 203, 215, [205, 4892, 300, 19], 205],
                         "with the pages sorted by length before they are batched the mean of the whole row finds 203 pages, 7 fewer than the rule, with 407 pads in 4,588 places; 215 pages are as long as their batch and have the right vector, and 85 do "
                         "not; on another seed it finds 205, as many as the rule")

    def test_a_model_that_writes_zeros_at_a_pad_hides_the_fault_from_the_cosine(self):
        zeros = index(batches(pad=[0.0] * RUN["numbers"]), False)
        ruled = index(batches(), True)
        self.assertEqual([measured()["zeros"], sum(zeros[number] == ruled[number] for number in zeros), found(zeros, by="dot")[0], found(ruled, by="dot")[0], all(math.isclose(cosine(zeros[number], ruled[number]), 1.0, abs_tol=1e-9) for number in zeros)],
                         [[210, 12540, 8359, 19], 38, 38, 118, True],
                         "if the model wrote zeros at a pad, the mean of the whole row would only be shorter than the mean of the real tokens, with the same direction, and the cosine would find the same 210 pages; only 38 vectors are right; by the dot product "
                         "38 pages are found where the vectors of the rule find 118")

    def test_practice_on_the_index_the_dot_product_of_unit_vectors_finds_what_the_cosine_finds(self):
        ruled = index(batches(), True)
        units = {number: practice_answer.unit(vector) for number, vector in ruled.items()}
        kept = {number: starter.unit(vector) for number, vector in ruled.items()}
        pad, made = pages()
        same = 0
        for number, tokens, query in made:
            vector = mean_of_row([list(token) for token in query])
            same += closest(vector, ruled)[0] == max(units, key=lambda other: dot(practice_answer.unit(vector), units[other]))
        self.assertEqual([found(ruled, by="dot")[0], found(kept, by="dot")[0], found(units, by="dot")[0], same, all(math.isclose(math.hypot(*vector), 1.0, abs_tol=1e-12) for vector in units.values()),
                          all(math.isclose(this, that, abs_tol=1e-12) for number in units for this, that in zip(units[number], unit(ruled[number])))],
                         [118, 118, 210, 300, True, True],
                         "by the plain dot product the vectors of the rule find 118 pages, as shipped in the practice file too; made into vectors of length one by the answer they find 210, and for every one of the 300 queries the closest page by dot "
                         "product is the closest page by cosine")


class PageAndPicture(unittest.TestCase):
    def test_the_numbers_of_the_page_are_those_of_the_worked_example(self):
        query = mean_of_row(QUERY)
        shipped = {name: mean_of_row(vectors) for name, vectors, mask in BATCH}
        ruled = {name: mean_of_real(vectors, mask) for name, vectors, mask in BATCH}
        self.assertEqual([[[round(value, 2) for value in vector] for vector in shipped.values()], list(ruled.values()), query, closest(query, shipped)[0], [f"{cosine(query, vector):.2f}" for vector in shipped.values()], closest(query, ruled)[0],
                          [f"{cosine(query, vector):.2f}" for vector in ruled.values()], 8 / 2, (8 + 4 * PAD[0]) / 6, round((2 + 4 * PAD[1]) / 6, 2), round(15 / math.sqrt(17 * 18), 4), round(1 / math.sqrt(17), 4), round(8 / 17, 4),
                          [f"{practice_answer.dot(practice_answer.QUERY, vector):.2f}" for vector in practice_answer.VECTORS.values()],
                          [f"{practice_answer.dot(practice_answer.unit(practice_answer.QUERY), practice_answer.unit(vector)):.2f}" for vector in practice_answer.VECTORS.values()]],
                         [[[0.0, 1.67], [3.0, 3.0], [-0.5, 3.0]], [[4.0, 1.0], [3.0, 3.0], [1.0, 4.0]], [4.0, 1.0], "billing and plans", ["0.24", "0.86", "0.08"], "reset a password", ["1.00", "0.86", "0.47"], 4.0, 0.0, 1.67, 0.8575, 0.2425, 0.4706, ["17.00", "30.00", "8.00"], ["1.00", "0.86", "0.47"]],
                         "as shipped the first text is 0.00 and 1.67 and the query finds billing and plans with 0.86; with the rule it is 4.00 and 1.00 and the query finds it with 1.00; the dot products of the practice file are 17, 30 and 8 as kept and "
                         "1.00, 0.86 and 0.47 with a length of one")

    def test_batch_fixture_is_the_lesson_input(self):
        held = json.loads((FIXTURES / "batch.json").read_text(encoding="utf-8"))
        self.assertEqual(held, {"pad": PAD, "batch": [[name, vectors, mask] for name, vectors, mask in BATCH], "query": QUERY, "practice": {"vectors": [[name, vector] for name, vector in starter.VECTORS.items()], "query": starter.QUERY}})
        self.assertEqual([held["batch"][0][1][2], held["batch"][0][2], held["practice"]["vectors"][1], starter.VECTORS == practice_answer.VECTORS], [[-2.0, 2.0], [1, 1, 0, 0, 0, 0], ["billing and plans", [6.0, 6.0]], True],
                         "the fixture holds each row with its pads written out, as the model gives a batch back")

    def test_expected_trace_is_what_the_solution_does(self):
        held = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        self.assertEqual(held, json.loads(json.dumps(trace_support.derive_trace())))
        self.assertEqual([held["pad"], held["longest"], [[text["name"], text["real"], text["shown"]] for text in held["texts"]], held["texts"][0]["cosines"], held["query"]["vector"], held["query"]["shown"], held["shipped"], held["rule"], held["alone"],
                          held["practice"]["shipped"], held["practice"]["answer"]["closest"], [[name, plain, round(score, 2)] for name, plain, score in held["practice"]["answer"]["rows"]]],
                         [[-2.0, 2.0], 6, [["reset a password", 2, ["[ 0.00,  1.67]", "[ 4.00,  1.00]"]], ["billing and plans", 6, ["[ 3.00,  3.00]", "[ 3.00,  3.00]"]], ["export your data", 3, ["[-0.50,  3.00]", "[ 1.00,  4.00]"]]], [0.24253562503633297, 1.0],
                          [4.0, 1.0], "[ 4.00,  1.00]", {"closest": "billing and plans", "cosine": 0.8574929257125442, "text": "0.86", "own": "0.24"}, {"closest": "reset a password", "cosine": 1.0, "text": "1.00"}, [4.0, 1.0],
                          {"rows": [["reset a password", 17.0, 17.0], ["billing and plans", 30.0, 30.0], ["export your data", 8.0, 8.0]], "closest": "billing and plans"}, "reset a password",
                          [["reset a password", 17.0, 1.0], ["billing and plans", 30.0, 0.86], ["export your data", 8.0, 0.47]]])

    def test_checks_fixture_is_what_the_lesson_files_give_for_other_inputs(self):
        held = json.loads((FIXTURES / "checks.json").read_text(encoding="utf-8"))
        self.assertEqual(held, json.loads(json.dumps(trace_support.derive_checking())))
        self.assertEqual([len(held["rows"]), len(held["pairs"]), len(held["indexes"]), len(held["units"]), [row["rule"] for row in held["rows"] if isinstance(row["rule"], dict)], [pair[2] for pair in held["pairs"] if isinstance(pair[2], dict)],
                          [one["closest"] for one in held["indexes"]], [row["shown"][0] for row in held["rows"][5:8]]],
                         [13, 13, 6, 10, [{"error": "ValueError", "says": "a row without a real token has no mean"}, {"error": "ValueError", "says": "two lists of one length"}, {"error": "ValueError", "says": "two lists of one length"}],
                          [{"error": "ZeroDivisionError"}, {"error": "ZeroDivisionError"}, {"error": "ValueError", "says": "two lists of one length"}], [["first", 1.0], ["only", -1.0], [None, -2.0], ["up", 1.0], ["nearest", 1.0], {"error": "ZeroDivisionError"}],
                          ["[ 0.12,  0.62]", "[ 0.38,  0.88]", "[-0.12, -0.62]"]])


if __name__ == "__main__":
    unittest.main()
