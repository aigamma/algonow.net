"""The same functions on seeded tickets with untidy blanks and marked spans.

The tickets are made up (see lesson_support.py). The counts show what the old
places of the spans mark once blanks are taken out, what the list of kept
places gives, and what a search for the marked words gives; they do not say
how untidy real text is."""
import statistics
import unittest

from lesson_support import RUN, labels, measured, start_by_hand, tickets, words_of
from moved_spans import practice_answer, solution, starter


def in_two_passes(text):
    """A wrong version of the practice variation: the blanks first, then the characters that cannot be seen."""
    letters, kept = starter.cleaned(text)
    seen, places = [], []
    for letter, place in zip(letters, kept):
        if letter not in starter.DROP:
            seen.append(letter)
            places.append(place)
    return "".join(seen), places


def out_first(text):
    """Another wrong version: the characters are taken out of the text before its places are counted."""
    for letter in starter.DROP:
        text = text.replace(letter, "")
    return starter.cleaned(text)


class SeededTickets(unittest.TestCase):
    def test_the_seeded_tickets_have_untidy_blanks_and_marked_spans(self):
        made = tickets()
        got = measured()
        self.assertEqual([len(made), RUN, got["tickets"], got["changed"], got["characters"], got["taken out"], got["spans"], got["said again"], got["other inside"], got["shorter"], sum(1 for text, spans, wanted in made if text != text.strip()),
                          sorted({label for text, spans, wanted in made for start, end, label in spans}), all(text.isascii() for text, spans, wanted in made), tickets() is made],
                         [4000, {"seed": 16001, "tickets": 4000}, 4000, 3736, 329986, 13003, 9823, 1042, 932, 655, 2102, ["address", "name", "order"], True, True],
                         "4,000 tickets of 329,986 characters with 9,823 marked spans; cleaning changes 3,736 of them and takes out 13,003 characters, 4 in 100; 2,102 tickets have a blank at an end; 932 spans have something other than one space between their "
                         "words, and 655 of them get shorter; and 1,042 mark an order number that was said before")
        for text, spans, wanted in made[:400]:
            for (start, end, label), want in zip(spans, wanted):
                self.assertEqual(" ".join(text[start:end].split()), want, "a span marks its words in the ticket as it came")
                self.assertTrue(start == 0 or text[start - 1].isspace(), "and it begins a word")

    def test_cleaned_is_the_same_text_as_the_usual_way_gives_and_has_a_place_for_each_character(self):
        for seed, unseen in ((RUN["seed"], False), (RUN["seed"], True), (RUN["seed"] + 1, False)):
            for text, spans, wanted in tickets(seed, unseen):
                clean, kept = solution.cleaned(text)
                self.assertEqual(clean, " ".join(text.split()))
                self.assertEqual(len(kept), len(clean))
                self.assertTrue(all(one < other for one, other in zip(kept, kept[1:])), "the places go up")
                self.assertTrue(all(text[place] == letter if letter != " " else text[place].isspace() for place, letter in zip(kept, clean)))

    def test_as_shipped_six_spans_in_ten_mark_other_characters_and_most_of_those_are_off_by_a_little(self):
        got = measured()
        self.assertEqual([got["still"], got["spans"] - got["still"], got["near"], got["apart"], got["nothing"], got["tickets with a wrong span"], got["first span still"], statistics.median(got["moves"]), max(got["moves"]),
                          round(statistics.mean(got["moves"]), 2), sum(1 for move in got["moves"] if move == 0), sum(1 for move in got["moves"] if 1 <= move <= 2)],
                         [3737, 6086, 5899, 187, 3, 2936, 2264, 1, 17, 1.41, 3904, 4173],
                         "3,737 of 9,823 spans still mark their words and 6,086 do not; 5,899 of those still touch the right place, 187 lie apart from it, and 3 mark nothing at all, for which Python raises no error; 2,936 of 4,000 tickets have a wrong span, and in "
                         "2,264 the first span is still right; 3,904 spans had no reason to move, 4,173 should have moved by one or two places, and the others by more, up to 17")
        self.assertEqual([9823 - 3904 - 4173, 3904 - 3737], [1746, 167], "167 spans begin where they began and still mark other characters, since a run of blanks inside them got shorter")

    def test_as_shipped_one_word_in_twelve_gets_another_label(self):
        got = measured()
        self.assertEqual([got["words"], got["words wrong"], got["span words"], got["span words wrong"], round(100 * got["words wrong"] / got["words"], 1)], [65795, 5364, 16553, 1784, 8.2],
                         "a model that puts a label on every word is trained on 65,795 words, and 5,364 of them, 8.2 in 100, get another label than the marks give them: 1,784 words of a span lose theirs or get another, and 3,580 words get one that is not theirs")
        self.assertEqual(got["words wrong"] - got["span words wrong"], 3580)
        self.assertEqual([labels("ab cd ef", [(3, 5, "x")]), labels("ab cd ef", [(4, 7, "x")]), labels("ab cd ef", []), labels("ab cd ef", [(2, 3, "x")]), labels("ab cd", [(0, 2, "x"), (1, 5, "y")]), words_of("ab  cd "), words_of(""), words_of(" a")],
                         [[None, "x", None], [None, "x", "x"], [None, None, None], [None, None, None], ["x", "y"], [(0, 2), (4, 6)], [], [(1, 2)]], "a word has the label of the first span that touches one of its characters")

    def test_with_the_rule_every_span_marks_its_words_and_a_separate_calculation_gives_the_same_places(self):
        got = measured()
        self.assertEqual([got["rule"], got["by hand"], got["spans"]], [9823, 9823, 9823], "all 9,823 spans mark the words that were marked, with one space where a run of blanks stood; the cleaned text before a span, made the usual way, is as long as the place says")
        self.assertEqual([start_by_hand("a  b", 3), start_by_hand("  a", 2), start_by_hand("a", 0), start_by_hand("a b  c", 5), start_by_hand(" \n", 2)], [2, 0, 0, 4, 0])
        text, spans, wanted = tickets()[0]
        clean, kept = solution.cleaned(text)
        self.assertEqual([[solution.marked(clean, solution.moved(span, kept)) for span in spans], list(wanted)], [list(wanted), list(wanted)])

    def test_a_search_for_the_marked_words_finds_another_place_for_one_span_in_eight(self):
        got = measured()
        self.assertEqual([got["first found wrong"], got["next found wrong"], got["said again"]], [1241, 253, 1042],
                         "the first place where the marked words stand is another place for 1,241 spans: an order number that is said twice, or once more without a mark; a search that goes on from the span before is wrong for 253, where a number that nobody marked "
                         "comes first")

    def test_the_practice_variation_on_tickets_with_characters_that_cannot_be_seen(self):
        made = tickets(RUN["seed"], True)
        got = {"with": 0, "unseen": 0, "spans": 0, "shipped": 0, "shipped left": 0, "answer": 0, "answer left": 0, "answer clean": 0, "two passes": 0, "two passes right": 0, "out first": 0, "out first same text": 0}
        for text, spans, wanted in made:
            count = starter.unseen(text)
            got["with"] += count > 0
            got["unseen"] += count
            got["spans"] += len(spans)
            clean, kept = starter.cleaned(text)
            got["shipped"] += sum(1 for span, want in zip(spans, wanted) if starter.marked(clean, starter.moved(span, kept)) == want)
            got["shipped left"] += starter.unseen(clean) > 0
            clean, kept = practice_answer.cleaned(text)
            got["answer"] += sum(1 for span, want in zip(spans, wanted) if practice_answer.marked(clean, practice_answer.moved(span, kept)) == want)
            got["answer left"] += practice_answer.unseen(clean)
            plain = text
            for letter in practice_answer.DROP:
                plain = plain.replace(letter, "")
            got["answer clean"] += clean == " ".join(plain.split())
            twice, places = in_two_passes(text)
            got["two passes"] += "  " in twice
            got["two passes right"] += sum(1 for span, want in zip(spans, wanted) if starter.marked(twice, starter.moved(span, places)) == want)
            early, places = out_first(text)
            got["out first same text"] += early == clean
            got["out first"] += sum(1 for span, want in zip(spans, wanted) if starter.marked(early, starter.moved(span, places)) == want)
        self.assertEqual(got, {"with": 2700, "unseen": 4465, "spans": 9812, "shipped": 9192, "shipped left": 2700, "answer": 9812, "answer left": 0, "answer clean": 4000, "two passes": 1084, "two passes right": 9672, "out first": 4495,
                               "out first same text": 4000},
                         "2,700 of 4,000 tickets hold 4,465 characters that cannot be seen; as shipped 620 of 9,812 spans do not mark their words, and with the answer all do; a version in two passes leaves two spaces in a row in 1,084 tickets and 140 spans "
                         "with them; and one that takes the characters out before it counts places gives the right text and moves 5,317 spans to the wrong place")
        self.assertEqual([9812 - 9192, 9812 - 9672, 9812 - 4495], [620, 140, 5317])

    def test_another_seed_tells_the_same_story(self):
        got = measured(RUN["seed"] + 1)
        self.assertEqual([got["spans"], got["still"], got["near"], got["apart"], got["rule"], got["by hand"], got["first found wrong"], got["next found wrong"], got["words wrong"], got["words"]], [9830, 3709, 5907, 214, 9830, 9830, 1129, 203, 5364, 65669])


if __name__ == "__main__":
    unittest.main()
