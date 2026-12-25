"""Property checks and measurements behind the lesson page.

Seeded random pages check what must always hold: the chunks equal an
independent reading of the page, every line of text lands in exactly one
chunk, a path ends with the nearest heading above, and the practice answer
equals an independent grouping of lines. The last group measures what
shipped: with the headings cut away, a question about one region gets the
paragraph of whichever region comes first in the file. Everything is seeded,
so every expectation here is stable."""
import random
import unittest

from lesson_support import PACKAGE, first_best, grouped_chunks, kind, line_chunks, random_page, twin_page, word_set
from heading_chunks import practice_answer
from heading_chunks.solution import PAGE, QUESTIONS, best, chunks_with_paths, with_heading, words


def texts(chunks):
    return [text for _, text in chunks]


def headed(chunks):
    return [with_heading(chunk) for chunk in chunks]


class Properties(unittest.TestCase):
    def test_the_chunks_equal_an_independent_reading_on_seeded_random_pages(self):
        rng = random.Random(1109)
        chunks = with_path = deepest = 0
        for _ in range(300):
            page = random_page(rng)
            found = chunks_with_paths(page)
            self.assertEqual(found, line_chunks(page), repr(page))
            chunks += len(found)
            with_path += sum(1 for path, _ in found if path)
            deepest = max([deepest] + [len(path) for path, _ in found])
        self.assertGreater(with_path, 700, "the pages do exercise real paths")
        self.assertGreater(chunks - with_path, 20, "and text above the first heading")
        self.assertEqual(deepest, 4)

    def test_every_line_of_text_lands_in_exactly_one_chunk_in_order(self):
        rng = random.Random(1123)
        for _ in range(300):
            page = random_page(rng)
            lines_of_text = [line.strip() for line in page.split("\n") if kind(line) == "text"]
            self.assertEqual(texts(chunks_with_paths(page)), lines_of_text)

    def test_a_path_ends_with_the_nearest_heading_above_and_is_no_deeper_than_its_level(self):
        rng = random.Random(1129)
        for _ in range(300):
            page = random_page(rng)
            found = iter(chunks_with_paths(page))
            last = None
            for line in page.split("\n"):
                if kind(line) == "heading":
                    last = line
                elif kind(line) == "text":
                    path, _ = next(found)
                    if last is None:
                        self.assertEqual(path, [])
                    else:
                        self.assertEqual(path[-1], last.lstrip("#").strip())
                        self.assertLessEqual(len(path), len(last) - len(last.lstrip("#")))

    def test_words_and_best_agree_with_an_independent_score_on_seeded_random_texts(self):
        rng = random.Random(1151)
        for _ in range(300):
            page = random_page(rng)
            with_paths = headed(chunks_with_paths(page))
            for text in with_paths:
                self.assertEqual(words(text), word_set(text))
            if with_paths:
                question = " ".join(rng.sample(sorted(word_set(" ".join(with_paths)) | {"refunds", "europe", "how"}), 3)) + "?"
                self.assertEqual(best(question, with_paths), first_best(question, with_paths))

    def test_the_paragraphs_equal_an_independent_grouping_on_seeded_random_pages(self):
        rng = random.Random(1153)
        joined = 0
        for _ in range(300):
            page = random_page(rng)
            found = practice_answer.paragraph_chunks(page)
            self.assertEqual(found, grouped_chunks(page), repr(page))
            self.assertEqual(" ".join(texts(found)).split(), " ".join(texts(chunks_with_paths(page))).split(), "the same words in the same order as one chunk for each line")
            joined += len(chunks_with_paths(page)) - len(found)
        self.assertGreater(joined, 200, "the pages do hold paragraphs of more than one line")

    def test_one_line_paragraphs_give_the_same_chunks_either_way(self):
        rng = random.Random(1117)
        for _ in range(300):
            page = random_page(rng, apart=True)
            self.assertEqual(practice_answer.paragraph_chunks(page), chunks_with_paths(page), repr(page))


class WhatShipped(unittest.TestCase):
    """The evaluation that separates chunks with their headings from the text alone, on the lesson's page and beyond."""

    def right(self, questions, candidates):
        return sum(1 for question, wanted in questions if best(question, candidates) == wanted)

    def test_what_shipped_answers_three_of_five_and_the_headings_five_of_five(self):
        chunks = chunks_with_paths(PAGE)
        self.assertEqual((self.right(QUESTIONS, texts(chunks)), self.right(QUESTIONS, headed(chunks))), (3, 5))

    def test_the_two_refund_paragraphs_differ_in_one_word_until_the_headings_are_added(self):
        chunks = chunks_with_paths(PAGE)
        plain, with_paths = texts(chunks), headed(chunks)
        self.assertEqual(words(plain[0]) ^ words(plain[2]), {"10", "5"})
        self.assertEqual(words(with_paths[0]) ^ words(with_paths[2]), {"10", "5", "united", "states", "europe"})

    def test_swapping_the_regions_moves_the_errors_to_the_other_region(self):
        lines = PAGE.splitlines()
        swapped = "\n".join(lines[:1] + lines[6:11] + lines[1:6] + lines[11:]) + "\n"
        self.assertEqual(sorted(swapped.splitlines()), sorted(lines), "the same lines, with Europe first")
        chunks, moved = chunks_with_paths(PAGE), chunks_with_paths(swapped)
        questions = [(question, moved.index(chunks[wanted])) for question, wanted in QUESTIONS]
        self.assertEqual([wanted for _, wanted in questions], [0, 1, 2, 3, 4])
        self.assertEqual([best(question, texts(moved)) == wanted for question, wanted in questions], [True, True, False, False, True],
                         "now the questions about Europe are right and the ones about the United States are wrong")
        self.assertEqual(self.right(questions, headed(moved)), 5, "with the headings the order of the regions does not matter")

    def test_on_generated_pages_the_text_alone_answers_only_the_region_that_comes_first(self):
        rng = random.Random(1103)
        total = plain_right = headed_right = 0
        by_regions = {}
        for _ in range(100):
            page, questions, regions = twin_page(rng)
            chunks = chunks_with_paths(page)
            entry = by_regions.setdefault(regions, [0, 0])
            entry[0] += self.right(questions, texts(chunks))
            entry[1] += len(questions)
            total += len(questions)
            plain_right += self.right(questions, texts(chunks))
            headed_right += self.right(questions, headed(chunks))
            self.assertEqual(self.right(questions, texts(chunks)) * regions, len(questions), "exactly the questions about the first region")
        self.assertEqual((total, plain_right, round(100 * plain_right / total, 1), headed_right), (1108, 309, 27.9, 1108))
        self.assertEqual({regions: tuple(entry) for regions, entry in sorted(by_regions.items())}, {2: (68, 136), 3: (75, 225), 4: (83, 332), 5: (83, 415)})

    def test_only_the_nearest_heading_leaves_the_twins_alike(self):
        chunks = chunks_with_paths(PAGE)
        nearest = [f"{path[-1]}: {text}" for path, text in chunks]
        self.assertEqual([best(question, nearest) for question, _ in QUESTIONS], [0, 1, 0, 1, 4], "both refund paragraphs sit under a heading named Refunds")
        self.assertEqual(self.right(QUESTIONS, nearest), 3, "no better than the text alone")

    def test_without_the_copy_every_chunk_ends_with_the_path_of_the_last_heading(self):
        source = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(source.count("(list(path), line.strip())"), 1)
        shared = {"__name__": "shared"}
        exec(compile(source.replace("(list(path), line.strip())", "(path, line.strip())"), "shared.py", "exec"), shared)
        self.assertEqual([path for path, _ in shared["chunks_with_paths"](PAGE)], [["Access", "Password"]] * 5)

    def test_the_headings_cost_sixteen_words_on_top_of_forty_one(self):
        chunks = chunks_with_paths(PAGE)
        self.assertEqual(sum(len(text.split()) for _, text in chunks), 41)
        self.assertEqual(sum(len(" ".join(path).split()) for path, _ in chunks), 16)

    def test_a_region_named_with_another_word_is_not_helped(self):
        chunks = chunks_with_paths(PAGE)
        question = "How long do refunds take in the EU?"
        self.assertEqual((best(question, texts(chunks)), best(question, headed(chunks))), (0, 0), "the paragraph for the United States both ways: no heading says EU")

    def test_a_question_that_shares_no_word_still_gets_a_chunk(self):
        with_paths = headed(chunks_with_paths(PAGE))
        question = "Where is my parcel?"
        self.assertEqual([len(words(question) & words(text)) for text in with_paths], [0, 0, 0, 0, 0])
        self.assertEqual(best(question, with_paths), 0, "best always answers, and here its answer means nothing")

    def test_a_question_that_needs_both_lines_of_a_paragraph(self):
        page = practice_answer.LONG_PAGE
        question = "Do weekends count in the 5 working days of a refund?"
        asked = words(question)
        self.assertEqual([len(asked & words(text)) for text in headed(chunks_with_paths(page))], [3, 3, 3, 1], "one chunk for each line: no chunk shares more than three words")
        self.assertEqual([len(asked & words(text)) for text in headed(practice_answer.paragraph_chunks(page))], [6, 3, 1], "the whole paragraph shares six")


if __name__ == "__main__":
    unittest.main()
