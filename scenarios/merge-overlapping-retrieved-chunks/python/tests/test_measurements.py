"""Property checks and measurements behind the lesson page.

Seeded random sets of hits compare the merge with an independent one that
marks every word position, and check what must always hold: the merged spans
cover exactly the words the hits cover, never overlap or touch, and send no
word twice. The last group measures what shipped on the lesson's own hits.
Everything is seeded, so every expectation here is stable."""
import random
import unittest

from lesson_support import covered, merge_by_marking, random_hits
from chunk_merge import practice_answer
from chunk_merge.solution import BUDGET, DOCS, HITS, count_words, merge_spans, passage


class Properties(unittest.TestCase):
    def test_the_merge_matches_an_independent_marking_on_seeded_random_hits(self):
        rng = random.Random(83)
        for _ in range(300):
            hits = random_hits(rng)
            merged = merge_spans(hits)
            self.assertEqual(set(merged), merge_by_marking(hits))
            self.assertEqual(len(set(merged)), len(merged))
            scores = [score for _, _, _, score in merged]
            self.assertEqual(scores, sorted(scores, reverse=True), "the best score first")

    def test_merged_spans_cover_the_same_words_once_and_never_touch(self):
        rng = random.Random(83)
        sent = different = repeated_sets = 0
        for _ in range(300):
            hits = random_hits(rng)
            merged = merge_spans(hits)
            self.assertEqual(covered(merged), covered(hits), "no word is lost and none is added")
            total, distinct = count_words(merged)
            self.assertEqual(total, distinct, "no word is sent twice")
            by_doc = sorted(merged)
            for one, other in zip(by_doc, by_doc[1:]):
                if one[0] == other[0]:
                    self.assertLess(one[2], other[1], "two spans of a document have at least one word between them")
            hit_total, hit_distinct = count_words(hits)
            sent += hit_total
            different += hit_distinct
            repeated_sets += hit_total > hit_distinct
        self.assertEqual((sent, different, repeated_sets), (12073, 10116, 184))

    def test_merging_twice_or_in_another_order_changes_nothing(self):
        rng = random.Random(7)
        for _ in range(300):
            hits = random_hits(rng)
            merged = merge_spans(hits)
            self.assertEqual(merge_spans(merged), merged)
            shuffled = list(hits)
            rng.shuffle(shuffled)
            self.assertEqual(merge_spans(shuffled), merged)

    def test_bridging_matches_the_marking_with_holes_filled_on_seeded_random_hits(self):
        rng = random.Random(95)
        for _ in range(300):
            hits = random_hits(rng)
            plain = merge_spans(hits)
            for gap in (0, 1, 3):
                bridged = practice_answer.merge_spans_bridging(hits, gap)
                self.assertEqual(set(bridged), merge_by_marking(hits, gap))
                self.assertTrue(covered(plain) <= covered(bridged), "bridging only ever adds the words in the gaps")
                self.assertLessEqual(count_words(bridged)[0] - count_words(plain)[0], gap * max(0, len(plain) - len(bridged)), "at most max_gap words for each join")
            self.assertEqual(practice_answer.merge_spans_bridging(hits, 0), plain)


class WhatShipped(unittest.TestCase):
    """The evaluation that separates the two prompts, on the lesson's own hits."""

    def test_what_shipped_sends_eight_of_its_forty_words_twice(self):
        sent, different = count_words(HITS)
        self.assertEqual((sent, different, sent - different), (40, 32, 8))
        seen = set()
        twice = []
        for doc, start, end, _ in HITS:
            for index in range(start, end):
                if (doc, index) in seen:
                    twice.append((doc, index))
                seen.add((doc, index))
        self.assertEqual(sorted(twice), [("faq", index) for index in range(4, 12)], "words 4 to 11 of the faq")
        self.assertEqual(" ".join(DOCS["faq"].split()[4:12]), "open the account page and choose security. Enter")

    def test_the_merged_prompt_holds_the_same_words_in_thirty_two(self):
        merged = merge_spans(HITS)
        self.assertEqual(count_words(merged), (32, 32))
        text = " ".join(passage(DOCS, span) for span in merged)
        self.assertEqual(len(text.split()), 32)
        for hit in HITS:
            self.assertIn(passage(DOCS, hit), text, "every retrieved window can still be read in the merged prompt")

    def test_with_room_for_thirty_two_words_what_shipped_drops_a_hit_and_merging_does_not(self):
        used = 0
        kept = []
        for hit in HITS:
            if used + hit[2] - hit[1] <= BUDGET:
                used += hit[2] - hit[1]
                kept.append(hit)
        self.assertEqual([hit for hit in HITS if hit not in kept], [("guide", 0, 8, 0.58)], "the only hit from the second document")
        self.assertLessEqual(count_words(merge_spans(HITS))[0], BUDGET)

    def test_the_more_the_windows_overlap_the_more_is_repeated(self):
        rows = []
        for stride in (8, 6, 4, 2, 1):
            windows = [("faq", start, start + 8, 0.5) for start in range(0, 17, stride)]
            sent, different = count_words(windows)
            rows.append((stride, len(windows), sent, different, len(merge_spans(windows))))
        self.assertEqual(rows, [(8, 3, 24, 24, 1), (6, 3, 24, 20, 1), (4, 5, 40, 24, 1), (2, 9, 72, 24, 1), (1, 17, 136, 24, 1)])

    def test_bridging_two_holes_costs_four_words(self):
        hits = HITS + [("faq", 18, 26, 0.61)]
        plain = merge_spans(hits)
        bridged = practice_answer.merge_spans_bridging(hits, 2)
        self.assertEqual((len(plain), count_words(plain)[0], len(bridged), count_words(bridged)[0]), (4, 40, 2, 44))
        self.assertEqual(sorted(covered(bridged) - covered(plain)), [("faq", 16), ("faq", 17), ("faq", 26), ("faq", 27)])


if __name__ == "__main__":
    unittest.main()
