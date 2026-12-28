"""What the lesson's functions do on seeded pages and searches.

The pages and the searches are made up (lesson_support.py says how), and the
numbers below were read off a run and are pinned here, so that a change to
the lesson's functions that changes what a search finds is seen. The tests
call index_of, found and read of solution.py, and the same functions with
closest of the two practice files."""
import difflib
import unittest

from lesson_support import RUN, STRANGERS, WORDS, measured, world
from closest_word import solution


def told(found):
    return {key: found[key] for key in ("right", "wrong", "none", "asked")}


class Measurements(unittest.TestCase):
    def test_the_seeded_help_center_has_300_pages_and_3000_searches(self):
        pages, index, slips, strangers = world()
        self.assertEqual([RUN, len(pages), {len(text.split()) for text in pages.values()}, len(index), len(WORDS), len(STRANGERS), len(set(STRANGERS) & set(WORDS)), len(slips), len(strangers),
                          all(typed != word and typed not in index and word in index and other in index for typed, other, word in slips), all(known in index and stranger not in index for known, stranger in strangers),
                          all(solution.found(index, [word, other]) for typed, other, word in slips), sorted({len(word) for word in WORDS})[:2], sum(1 for typed, other, word in slips if len(word) <= 4)],
                         [{"seed": 15601, "pages": 300, "words": 6, "slips": 2000, "strangers": 1000}, 300, {6}, 262, 262, 60, 0, 2000, 1000, True, True, True, [3, 4], 312],
                         "every one of the 262 words is on a page; a search with a slip has a word that the index does not have where a word of a page was meant, and 312 of those words have four letters or fewer")

    def test_as_shipped_no_search_with_a_slip_finds_a_page(self):
        found = measured()
        self.assertEqual([found["shipped finds"], found["strangers shipped"]], [0, 0], "none of 2,000 searches with one slip finds anything; a search for a word that is not there finds nothing either, which is right")

    def test_with_the_rule_1821_of_2000_slips_are_read_as_the_word_that_was_meant(self):
        found = measured()
        self.assertEqual([told(found), found["wrong pages"], round(100 * found["right"] / 2000, 1)], [{"right": 1821, "wrong": 18, "none": 161, "asked": 0}, 0, 91.0],
                         "with a bar of 0.80: 91.0 percent of the searches find the pages that were wanted, 18 words are read as another word of the index, and 161 have no close word")

    def test_the_counts_are_those_of_a_separate_calculation(self):
        pages, index, slips, strangers = world()
        vocabulary = sorted(index)
        for bar in (0.6, 0.8):
            counts = {"right": 0, "wrong": 0, "none": 0}
            for typed, other, word in slips:
                close = difflib.get_close_matches(typed, vocabulary, n=1, cutoff=bar)
                counts["none" if not close else ("right" if close[0] == word else "wrong")] += 1
            read = sum(1 for known, stranger in strangers if difflib.get_close_matches(stranger, vocabulary, n=1, cutoff=bar))
            found = measured(bar)
            self.assertEqual([counts, read], [{key: found[key] for key in counts}, found["strangers read"]], f"bar {bar}")

    def test_a_short_word_is_often_too_far_from_its_slip(self):
        by = measured()["by length"]
        short = {key: sum(by[length][key] for length in by if length <= 4) for key in ("right", "wrong", "none")}
        longer = {key: sum(by[length][key] for length in by if length >= 5) for key in ("right", "wrong", "none")}
        self.assertEqual([short, longer, by[4], sorted(by)], [{"right": 147, "wrong": 4, "none": 161}, {"right": 1674, "wrong": 14, "none": 0}, {"right": 128, "wrong": 4, "none": 150, "asked": 0}, [3, 4, 5, 6, 7, 8, 9, 10, 12]],
                         "every word of five letters or more is read as some word after one slip; of 312 words of three or four letters, 161 are too far from their slip for a bar of 0.80")

    def test_the_bar_trades_slips_that_find_nothing_against_strange_words_that_find_something(self):
        rows = [(bar, told(measured(bar)), measured(bar)["strangers read"], measured(bar)["strangers shown"]) for bar in (0.6, 0.7, 0.8, 0.9)]
        self.assertEqual(rows, [(0.6, {"right": 1975, "wrong": 25, "none": 0, "asked": 0}, 740, 94), (0.7, {"right": 1964, "wrong": 25, "none": 11, "asked": 0}, 140, 9), (0.8, {"right": 1821, "wrong": 18, "none": 161, "asked": 0}, 41, 2),
                                (0.9, {"right": 767, "wrong": 4, "none": 1229, "asked": 0}, 0, 0)],
                         "at the bar of 0.60 that get_close_matches has when none is given, 740 of 1,000 words that the help center has nothing about are read as a word of the index, and 94 searches show pages for them; at 0.80 it is 41 and 2")

    def test_asking_when_two_words_are_equally_close_takes_8_of_18_wrong_readings_away(self):
        answer, shipped = measured(module_name="practice_answer"), measured(module_name="starter")
        self.assertEqual([told(answer), told(shipped), told(shipped) == told(measured()), answer["strangers read"], told(measured(0.6, module_name="practice_answer"))],
                         [{"right": 1809, "wrong": 10, "none": 161, "asked": 20}, {"right": 1821, "wrong": 18, "none": 161, "asked": 0}, True, 41, {"right": 1946, "wrong": 10, "none": 0, "asked": 44}],
                         "the search asks 20 times: 8 of the 18 wrong readings were guesses between two words that are equally close, and so were 12 of the right ones")

    def test_another_seed_tells_the_same_story(self):
        found = measured(seed=15602)
        self.assertEqual([told(found), found["shipped finds"], found["strangers read"], found["strangers shown"]], [{"right": 1830, "wrong": 17, "none": 153, "asked": 0}, 0, 21, 5])


if __name__ == "__main__":
    unittest.main()
