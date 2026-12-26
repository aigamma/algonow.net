"""Seeded property checks, and the measurement of what shipped.

The properties compare the lesson's results with those of a search written
another way (lesson_support.py) on a seeded handbook of 800 pages. The
measurement asks for each of 200 topics by its short form, four ways: as
typed, with one long form as a phrase, with every long form, and with the
long form as loose words; and it pins what the lesson page reports."""
import unittest

from lesson_support import COMMON, RARE, RUN, every_form, handbook, one_form, search_another_way, search_loose
from query_glossary import practice_answer
from query_glossary.solution import GLOSSARY, PAGES, QUERIES, first_right, holds, search, search_shipped, words


class Measurement(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pages, cls.one, cls.every, cls.topic_of = handbook()

    def measure(self, run):
        """For the 200 queries: how many find nothing, how many have a page
        of their topic first, the pages shown among the first three and how
        many of them are of the topic, the pages of the topic that are
        found at all, and the number of results."""
        nothing = first = shown = shown_right = found_right = results = 0
        for short in self.one:
            got = run(short)
            results += len(got)
            if not got:
                nothing += 1
            elif self.topic_of[got[0][0]] == short:
                first += 1
            shown += len(got[:3])
            shown_right += sum(1 for page, points in got[:3] if self.topic_of[page] == short)
            found_right += sum(1 for page, points in got if self.topic_of[page] == short)
        return [nothing, first, shown, shown_right, found_right, results]

    def test_the_handbook_is_800_pages_of_200_topics(self):
        self.assertEqual(RUN, {"seed": 7201, "topics": 200, "pages_of_a_topic": 4, "shortest": 12, "longest": 20, "common_share": 0.5, "short_form": 0.30, "first_long_form": 0.45})
        self.assertEqual([len(self.pages), len(self.one), len(COMMON), len(RARE), len(set(COMMON) & set(RARE))], [800, 200, 20, 279, 0])
        named = [0, 0, 0]
        for page, text in self.pages:
            short = self.topic_of[page]
            page_words = words(text)
            named[0] += short in page_words
            named[1] += holds(page_words, self.every[short][0])
            named[2] += holds(page_words, self.every[short][1])
        self.assertEqual(named, [238, 382, 180], "by the short form, by the first long form, and by the second")
        self.assertEqual(handbook()[0][:3], self.pages[:3], "the same seed gives the same handbook")

    def test_every_result_is_the_one_that_a_search_written_another_way_gives(self):
        for short in list(self.one)[:60]:
            self.assertEqual(search_shipped(short, self.pages), search_another_way(short, self.pages, lambda word: []), short)
            self.assertEqual(search(short, self.pages, self.one), search_another_way(short, self.pages, one_form(self.one)), short)
            self.assertEqual(practice_answer.search(short, self.pages, self.every), search_another_way(short, self.pages, every_form(self.every)), short)

    def test_what_was_typed_stands_before_what_was_added(self):
        texts = dict(self.pages)
        for short in self.one:
            only_added = False
            for page, points in search(short, self.pages, self.one):
                has_word = short in words(texts[page])
                self.assertEqual(points >= 1, has_word, f"{short}: {page}")
                self.assertFalse(only_added and has_word, f"{short}: {page} holds the typed word and stands after a page that does not")
                only_added = only_added or not has_word

    def test_as_typed_42_of_200_queries_find_nothing(self):
        self.assertEqual(self.measure(lambda short: search_shipped(short, self.pages)), [42, 158, 238, 238, 238, 238],
                         "what is found is right, and it is 238 of the 800 pages, 29.8 percent")

    def test_one_long_form_as_a_phrase_finds_three_quarters_of_the_pages_of_a_topic(self):
        self.assertEqual(self.measure(lambda short: search(short, self.pages, self.one)), [0, 193, 561, 525, 620, 688])
        self.assertEqual([round(100 * 525 / 561, 1), round(100 * 620 / 800, 1)], [93.6, 77.5])

    def test_every_long_form_finds_every_page_of_a_topic(self):
        self.assertEqual(self.measure(lambda short: practice_answer.search(short, self.pages, self.every)), [0, 190, 600, 549, 800, 915])
        self.assertEqual(round(100 * 549 / 600, 1), 91.5)

    def test_loose_words_flood_the_results(self):
        self.assertEqual(self.measure(lambda short: search_loose(short, self.pages, self.one)), [0, 64, 600, 85, 769, 126_204])
        self.assertEqual(round(100 * 85 / 600, 1), 14.2)

    def test_a_full_point_for_a_phrase_lets_a_chance_page_stand_first(self):
        self.assertEqual(self.measure(lambda short: search_another_way(short, self.pages, one_form(self.one), 1.0))[:2], [0, 169], "169 queries have a page of their topic first, where half a point gives 193")

    def test_the_eight_queries_of_the_lesson_in_numbers(self):
        self.assertEqual([first_right(QUERIES, PAGES, {}), first_right(QUERIES, PAGES, GLOSSARY)], [4, 8])
        self.assertEqual(search_loose("sso", PAGES, GLOSSARY), [("p03", 1.5), ("p07", 1.0), ("p01", 0.5), ("p05", 0.5), ("p08", 0.5)], "as loose words, sso also finds the sign on the door")
        self.assertEqual([round(688 / 200, 1), round(915 / 200, 1), round(126_204 / 200)], [3.4, 4.6, 631], "results for a query: with one long form, with every long form, and with loose words")


if __name__ == "__main__":
    unittest.main()
