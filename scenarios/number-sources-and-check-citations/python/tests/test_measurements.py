"""Property checks and measurements behind the lesson page.

Seeded random result lists and answers check what must always hold: the
packing keeps exactly the hits an independent walk keeps and never goes over
the budget, the numbers of the context are the numbers of the sources, and
the citations found are the ones a regular expression finds. The last group
measures what shipped: how often a citation that is looked up among all the
hits points at a passage the model never saw. Everything is seeded, so
every expectation here is stable."""
import random
import unittest

from lesson_support import found_by_pattern, found_lists_by_pattern, greedy, random_answer, random_packs
from cited_sources import practice_answer
from cited_sources.solution import ANSWER, BUDGET, HITS, cited, numbered_context, pack, shipped_link, unknown_citations


def packed(hits, budget):
    """The kept hits, or None when nothing fits."""
    try:
        return pack(hits, budget)
    except ValueError:
        return None


class Properties(unittest.TestCase):
    def test_the_packing_keeps_what_an_independent_walk_keeps_and_never_goes_over_the_budget(self):
        empty = 0
        for hits, budget in random_packs():
            kept = packed(hits, budget)
            if kept is None:
                self.assertEqual(greedy(hits, budget), [])
                empty += 1
                continue
            self.assertEqual([hits.index(hit) for hit in kept], greedy(hits, budget))
            self.assertLessEqual(sum(len(text.split()) for _, text in kept), budget)
            self.assertEqual(kept, [hit for hit in hits if hit in kept], "the kept hits stay in the order of their rank")
        self.assertEqual(empty, 6)

    def test_the_numbers_of_the_context_are_the_numbers_of_the_sources(self):
        for hits, budget in random_packs(seed=1721, runs=300):
            kept = packed(hits, budget)
            if kept is None:
                continue
            context, sources = numbered_context(kept)
            self.assertEqual(list(sources), list(range(1, len(kept) + 1)))
            self.assertEqual(cited(context), list(sources), "every number of the context is in the list, once and in order")
            for line, (doc, text) in zip(context.split("\n"), kept):
                self.assertEqual((sources[cited(line)[0]], line.split("] ", 1)[1]), (doc, text))

    def test_the_citations_found_are_the_ones_a_pattern_finds_on_seeded_random_answers(self):
        rng = random.Random(1709)
        found = 0
        for _ in range(2000):
            answer = random_answer(rng)
            self.assertEqual(cited(answer), found_by_pattern(answer), answer)
            found += len(cited(answer))
        self.assertGreater(found, 2000)

    def test_the_practice_answer_finds_what_a_pattern_for_lists_finds_on_seeded_random_answers(self):
        rng = random.Random(1723)
        more = 0
        for _ in range(2000):
            answer = random_answer(rng)
            lists = practice_answer.cited_lists(answer)
            self.assertEqual(lists, found_lists_by_pattern(answer), answer)
            more += len(lists) > len(cited(answer))
        self.assertGreater(more, 500, "many answers hold a pair of brackets that the worked example cannot read")

    def test_no_citation_is_unknown_exactly_when_every_cited_number_is_a_source(self):
        rng = random.Random(1733)
        for _ in range(500):
            answer = random_answer(rng)
            sources = {number: f"doc-{number}.md" for number in range(1, rng.randint(1, 12))}
            unknown = unknown_citations(answer, sources)
            self.assertEqual(unknown, sorted(set(unknown)))
            self.assertEqual(unknown == [], all(number in sources for number in cited(answer)))
            self.assertTrue(all(number in cited(answer) and number not in sources for number in unknown))


class WhatShipped(unittest.TestCase):
    """The evaluation that separates a lookup among all the hits from a lookup in the list the prompt was built from."""

    def test_three_of_the_four_links_of_the_answer_open_the_wrong_thing(self):
        _, sources = numbered_context(pack(HITS, BUDGET))
        pairs = [(number, shipped_link(number, HITS), sources.get(number, "no such source")) for number in cited(ANSWER)]
        self.assertEqual([number for number, shipped, right in pairs if shipped != right], [2, 3, 4])
        self.assertEqual(pairs[1], (2, "refunds-policy.md", "refunds-calendar.md"), "the link under 2 opens the passage that did not fit into the prompt")

    def test_a_citation_that_no_passage_has_still_opens_a_document_as_shipped(self):
        _, sources = numbered_context(pack(HITS, BUDGET))
        self.assertEqual((shipped_link(4, HITS), 4 in sources, unknown_citations(ANSWER, sources)), ("refunds-us.md", False, [4]))
        self.assertEqual(shipped_link(0, HITS), HITS[-1][0], "and a citation of 0 opens the last hit")
        with self.assertRaises(IndexError):
            shipped_link(len(HITS) + 1, HITS)

    def test_on_a_thousand_random_result_lists_a_fifth_of_the_numbers_point_at_the_wrong_passage(self):
        prompts = with_wrong = numbers = wrong = 0
        for hits, budget in random_packs():
            kept = packed(hits, budget)
            if kept is None:
                continue
            _, sources = numbered_context(kept)
            bad = [number for number, doc in sources.items() if shipped_link(number, hits) != doc]
            prompts += 1
            with_wrong += bool(bad)
            numbers += len(sources)
            wrong += len(bad)
        self.assertEqual((prompts, with_wrong, numbers, wrong, round(100 * wrong / numbers, 1)), (994, 407, 2572, 500, 19.4))

    def test_a_link_is_right_as_shipped_exactly_when_no_hit_before_it_was_skipped(self):
        for hits, budget in random_packs(seed=1741, runs=300):
            kept = packed(hits, budget)
            if kept is None:
                continue
            _, sources = numbered_context(kept)
            for number, doc in sources.items():
                position = [name for name, _ in hits].index(doc)
                self.assertEqual(shipped_link(number, hits) == doc, position == number - 1)

    def test_a_year_in_brackets_is_taken_for_a_citation(self):
        sources = {1: "refunds-eu.md", 2: "refunds-calendar.md", 3: "cards.md"}
        self.assertEqual(cited("The rule changed [2024] and now reads as in [1]."), [2024, 1])
        self.assertEqual(unknown_citations("The rule changed [2024] and now reads as in [1].", sources), [2024], "a limit: brackets that mean something else are reported")

    def test_the_worked_example_misses_two_numbers_that_share_a_pair_of_brackets(self):
        answer = practice_answer.ANSWER
        self.assertEqual((cited(answer), practice_answer.cited_lists(answer)), ([3, 5], [1, 2, 3, 5]))
        self.assertEqual(unknown_citations(answer, practice_answer.SOURCES), [5], "the unknown one is found either way here, but 1 and 2 are never checked")


if __name__ == "__main__":
    unittest.main()
