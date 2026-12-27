"""Checks of the worked example and the practice variation.

The lesson files are run alone, the way a learner would run them, and what
they print is compared with the fixtures byte for byte. The functions are
checked on the chunks of the lesson. The same functions on seeded input, and
the measurement, are in test_measurements.py."""
import json
import math
import unittest
from unittest import mock

from lesson_support import FIXTURES, PACKAGE, expected, plain, run_alone, run_source_alone
from trace_support import NAMES, best_score, derive_trace, sizes
from embed_limit import practice_answer, solution, starter
from embed_limit.solution import CHUNKS, LIMIT, QUESTIONS, STOP, as_shipped, by_the_rule, embed, match, never_read, pieces, search, words_of

REFUNDS = CHUNKS[0][1]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_seven_chunks_three_of_them_longer_than_the_embedder_reads(self):
        counts = [len(words_of(text)) for name, text in CHUNKS]
        self.assertEqual([LIMIT, NAMES, counts, sum(counts), [count > LIMIT for count in counts].count(True), [sizes([words_of(sentence) for sentence in text.split(". ")]) for name, text in CHUNKS if len(words_of(text)) > LIMIT],
                          [gold for question, gold in QUESTIONS], len(STOP), all(word == word.lower() and word.isalpha() for word in STOP)],
                         [20, ["refunds", "cards", "exports", "links", "keys", "seats", "password"], [42, 10, 37, 14, 36, 13, 13], 165, 3, [[16, 14, 12], [12, 13, 12], [14, 12, 10]], ["refunds", "refunds", "exports", "keys", "password"], 32, True],
                         "three chunks of three sentences are longer than 20 words, and no sentence is")
        self.assertEqual(words_of(REFUNDS)[18:22], ["card", "was", "closed", "the"], "the embedder stops one word before the word closed")

    def test_the_python_constructs_do_what_the_page_says(self):
        piece = ["a", "b"]
        parts = []
        parts.append(piece)
        piece = []
        piece = piece + ["c"]
        with self.assertRaises(ValueError) as refused:
            raise ValueError(f"a sentence of {45} words does not fit into {20}")
        self.assertEqual([["a", "b", "c"][:20], ["a", "b", "c"][:2], {"card", "closed"} & {"card", "paid"}, len({"card", "closed"} & {"bank"}), "A. B, c".lower().replace(".", " ").replace(",", " ").split(), "One two. Three. Four".split(". "),
                          max(0, 13 - 20), max(0, 42 - 20), parts, piece, (0.5, "keys") > (0.4, "seats"), not set(), not {"a"}, f"{'cards':<9}|{10:>5}|{3:>7}", str(refused.exception), math.sqrt(36)],
                         [["a", "b", "c"], ["a", "b"], {"card"}, 0, ["a", "b", "c"], ["One two", "Three", "Four"], 0, 22, [["a", "b"]], ["c"], True, True, False, "cards    |   10|      3", "a sentence of 45 words does not fit into 20", 6.0],
                         "a slice past the end gives what there is; a list that is started again leaves the one put away as it was")

    def test_the_embedder_reads_the_limit_and_drops_the_rest_without_an_error(self):
        words = words_of(REFUNDS)
        self.assertEqual([words_of("A refund, sent. Twice."), words_of(""), sorted(embed(words)), embed(words) == embed(words[:LIMIT]), embed(words[:19]) == embed(words), "closed" in embed(words), "closed" in embed(words[1:]), embed([]), embed(["the", "of", "a"]),
                          all(words_of(text) == plain(text) for name, text in CHUNKS), all(words_of(question) == plain(question) for question, gold in QUESTIONS)],
                         [["a", "refund", "sent", "twice"], [], ["arrive", "business", "card", "days", "five", "paid", "refund", "sent", "takes"], True, True, False, True, set(), set(), True, True],
                         "the vector of refunds is the vector of its first 20 words: closed, at place 21, is not in it, and no error is raised")
        with mock.patch.object(solution, "LIMIT", 5):
            self.assertEqual(sorted(solution.embed(words)), ["refund", "sent"], "with a limit of 5 the embedder reads: a refund is sent to")

    def test_match_is_the_cosine_of_two_sets(self):
        self.assertEqual([match({"a", "b"}, {"a", "b"}), match({"a", "b"}, {"c"}), match(set(), {"a"}), match({"a"}, set()), match({"a", "b", "c", "d"}, {"a"}), match({"a"}, {"a", "b", "c", "d"}), round(match({"card", "closed", "go", "money"}, embed(words_of(CHUNKS[1][1]))), 6)],
                         [1.0, 0.0, 0.0, 0.0, 0.5, 0.5, 0.447214], "the same set gives 1, nothing in common 0, and one word of four against a vector of one word a half")

    def test_as_shipped_one_vector_for_each_chunk_whatever_its_length(self):
        index = as_shipped(CHUNKS)
        refunds = index[0][1]
        self.assertEqual([[name for name, vector in index], [word in refunds for word in ("refund", "card", "closed", "bank", "money", "wire")], [len(vector) for name, vector in index], never_read(CHUNKS), [never_read([chunk]) for chunk in CHUNKS], never_read([])],
                         [NAMES, [True, True, False, False, False, False], [9, 5, 11, 8, 9, 6, 7], 55, [22, 0, 17, 0, 16, 0, 0], 0], "55 of 165 words are in no vector: 22 of refunds, 17 of exports, and 16 of keys")
        with mock.patch.object(solution, "LIMIT", 42):
            whole = solution.as_shipped(CHUNKS)
            self.assertEqual([solution.never_read(CHUNKS), "wire" in whole[0][1], [solution.search(question, whole) for question, gold in QUESTIONS], round(match(embed(words_of(QUESTIONS[1][0])), whole[0][1]), 6)], [0, True, ["refunds", "cards", "exports", "keys", "password"], 0.327327],
                             "an embedder that reads 42 words reads every chunk whole, and still sends the closed card to cards: one vector for 42 words matches a short question less well than a short chunk does")

    def test_pieces_packs_whole_sentences_and_refuses_one_that_does_not_fit(self):
        two = "A closed card can be replaced on the billing page. Seats can be added at any time."
        self.assertEqual([[sizes(pieces(text, LIMIT)) for name, text in CHUNKS], pieces(CHUNKS[1][1], LIMIT) == [words_of(CHUNKS[1][1])], sizes(pieces(two, LIMIT)), sizes(pieces(two, 16)), pieces("", LIMIT), sizes(pieces(REFUNDS, 30)), sizes(pieces(REFUNDS, 42)), sizes(pieces(REFUNDS, 16)),
                          " ".join(pieces(REFUNDS, LIMIT)[1])],
                         [[[16, 14, 12], [10], [12, 13, 12], [14], [14, 12, 10], [13], [13]], True, [17], [10, 7], [], [30, 12], [42], [16, 14, 12], "if that card was closed the bank forwards the money to the new account"],
                         "two sentences that fit together are one piece, and a text that fits comes back as one piece")
        with self.assertRaises(ValueError) as refused:
            pieces(REFUNDS, 15)
        self.assertEqual(str(refused.exception), "a sentence of 16 words does not fit into 15", "a sentence of exactly the limit fits; one word more is refused")

    def test_by_the_rule_every_word_is_in_a_vector(self):
        index = by_the_rule(CHUNKS)
        shipped = as_shipped(CHUNKS)
        held = {name: set() for name in NAMES}
        for name, vector in index:
            held[name] |= vector
        whole = {name: set(words_of(text)) - STOP for name, text in CHUNKS}
        self.assertEqual([[name for name, vector in index], held == whole, [name for name, vector in shipped if vector != whole[name]], sum(len(piece) for name, text in CHUNKS for piece in pieces(text, LIMIT)), [word in held["refunds"] for word in ("closed", "bank", "money", "wire")]],
                         [["refunds"] * 3 + ["cards"] + ["exports"] * 3 + ["links"] + ["keys"] * 3 + ["seats", "password"], True, ["refunds", "exports", "keys"], 165, [True, True, True, True]],
                         "13 vectors, which together hold every word that says something; as shipped three vectors hold less")
        with mock.patch.object(solution, "pieces", wraps=solution.pieces) as cut:
            solution.by_the_rule(CHUNKS)
        self.assertEqual([call.args for call in cut.call_args_list], [(text, LIMIT) for name, text in CHUNKS], "every chunk is measured against the limit")

    def test_search_names_the_chunk_of_the_best_vector(self):
        self.assertEqual([search("x", [("one", {"x", "y"}), ("two", {"x", "y"})]), search("x", [("one", {"x", "y", "z"}), ("two", {"x", "y"})]), search("nothing of this is there", as_shipped(CHUNKS)), search("the of a", by_the_rule(CHUNKS)), search("refund", []),
                          search("How do I reset my password.", as_shipped(CHUNKS))],
                         ["one", "two", None, None, None, "password"], "of two equal matches the first; of two vectors with the same shared word the smaller; no name for no match")
        self.assertEqual([search(" ".join(["x"] * 20 + ["y"]), [("one", {"x", "a", "b", "c"}), ("two", {"y"})]), search(" ".join(["x"] * 19 + ["y"]), [("one", {"x", "a", "b", "c"}), ("two", {"y"})])], ["one", "two"],
                         "the question is read by the same embedder: its word at place 21 is not in its vector")

    def test_as_shipped_three_questions_find_another_chunk(self):
        index = as_shipped(CHUNKS)
        found = [search(question, index) for question, gold in QUESTIONS]
        asked = embed(words_of(QUESTIONS[1][0]))
        self.assertEqual([found, sum(1 for mine, (question, gold) in zip(found, QUESTIONS) if mine == gold), sorted(asked), sorted(asked & index[0][1]), round(match(asked, index[0][1]), 6), sorted(asked & index[1][1]), round(match(asked, index[1][1]), 6)],
                         [["refunds", "cards", "links", "seats", "password"], 2, ["card", "closed", "go", "money"], ["card"], 0.166667, ["card", "closed"], 0.447214],
                         "the closed card shares one word with the vector of refunds and two with cards, so cards is found")

    def test_with_the_rule_every_question_finds_its_chunk(self):
        index = by_the_rule(CHUNKS)
        found = [search(question, index) for question, gold in QUESTIONS]
        self.assertEqual([found == [gold for question, gold in QUESTIONS], [best_score(question, index) for question, gold in QUESTIONS], [best_score(question, as_shipped(CHUNKS))[0] for question, gold in QUESTIONS], sorted(embed(words_of(QUESTIONS[1][0])) & index[1][1])],
                         [True, [(0.447214, 0), (0.566947, 1), (0.632456, 6), (0.5, 9), (0.534522, 12)], [0.447214, 0.447214, 0.316228, 0.333333, 0.534522], ["card", "closed", "money"]],
                         "5 of 5: the second piece of refunds holds card, closed, and money, and matches with 0.57")

    def test_inputs_are_not_modified(self):
        chunks, asked = list(CHUNKS), list(QUESTIONS)
        shipped, ruled = as_shipped(CHUNKS), by_the_rule(CHUNKS)
        for question, gold in QUESTIONS:
            search(question, shipped)
            search(question, ruled)
        never_read(CHUNKS)
        self.assertEqual([CHUNKS, QUESTIONS, len(shipped), len(ruled)], [chunks, asked, 7, 13])


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its pieces replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def pieces(text, limit):")
        end = source.index("def sizes(parts):")
        return source[:start] + body + "\n\n\n" + source[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    # The answer of the practice variation, as text: each wrong version below is this text with one part changed.
    CUT = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8").split("# --- answer begins ---\n")[1].split("# --- answer ends ---")[0].rstrip()
    PARTS = '''            start = 0
            for left in range(math.ceil(len(words) / limit), 0, -1):
                size = math.ceil((len(words) - start) / left)
                parts.append(words[start:start + size])
                start += size
'''

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: a sentence that is too long is cut, and not refused; got ValueError: a sentence of 45 words does not fit into 20\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual([starter.LIMIT, len(starter.words_of(starter.LONG)), sizes([starter.words_of(sentence) for sentence in starter.TEXT.split(". ")]), starter.pieces(REFUNDS, LIMIT) == pieces(REFUNDS, LIMIT), starter.words_of("A, b.")],
                         [LIMIT, 45, [10, 7, 45, 9], True, ["a", "b"]], "as shipped the practice file refuses a sentence of 45 words")
        whole = self.CUT.replace(self.PARTS, "            parts.append(words)\n")
        self.assertEqual(self.first_line_of(whole), "NOT OK: every word once and in order, and no piece over 20 words; got 71 of 71 words in pieces of 17, 45, 9", "the long sentence kept whole: a piece that the embedder would cut again")
        left_out = self.CUT.replace(self.PARTS, "")
        self.assertEqual(self.first_line_of(left_out), "NOT OK: every word once and in order, and no piece over 20 words; got 26 of 71 words in pieces of 17, 9", "the long sentence left out")

    def test_starter_check_catches_a_cut_every_twenty_words(self):
        body = self.CUT.replace(self.PARTS, "            for start in range(0, len(words), limit):\n                parts.append(words[start:start + limit])\n")
        self.assertEqual(self.first_line_of(body), "NOT OK: 45 words and a limit of 20 give three parts of 15; got 20, 20, 5")

    def test_starter_check_catches_parts_that_are_not_nearly_equal(self):
        body = self.CUT.replace(self.PARTS, "            size = math.ceil(len(words) / math.ceil(len(words) / limit))\n            for start in range(0, len(words), size):\n                parts.append(words[start:start + size])\n")
        self.assertEqual(self.first_line_of(body), "NOT OK: 43 words and a limit of 7 give seven parts of 6 or 7; got 7, 7, 7, 7, 7, 7, 1", "one size for every part is right for 45 words and leaves a part of one word here")
        down = self.CUT.replace("size = math.ceil((len(words) - start) / left)", "size = (len(words) - start) // left")
        result = run_source_alone(self.edited_starter(down))
        self.assertEqual([result.returncode, result.stdout.replace("\r\n", "\n")], [0, expected("expected-practice-output.txt")], "rounding each size down, so that the longer part comes last, is as good")

    def test_starter_check_catches_a_version_that_gives_every_sentence_a_piece_of_its_own(self):
        body = self.CUT.replace("        if len(piece) + len(words) > limit:\n", "        if piece:\n")
        self.assertEqual(self.first_line_of(body), "NOT OK: the short sentences are packed as before, 17, 15, 15, 15, 9; got 10, 7, 15, 15, 15, 9")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = self.CUT.replace(self.PARTS, '''            count = (len(words) + limit - 1) // limit
            small = len(words) // count
            start = 0
            for part in range(count):
                size = small
                if part < len(words) % count:
                    size = small + 1
                parts.append(words[start:start + size])
                start = start + size
''')
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_cuts_a_long_sentence_into_parts_of_nearly_equal_length(self):
        cut = practice_answer.pieces
        long = " ".join(f"w{number}" for number in range(61))
        self.assertEqual([sizes(cut(practice_answer.LONG, 20)), sizes(cut(practice_answer.TEXT, 20)), sizes(cut(long, 20)), sizes(cut(long, 60)), sizes(cut(long, 61)), sizes(cut(long, 1))[:3], len(cut(long, 1)), sizes(cut("a b c. " + long + ". d e", 20)), [sizes(cut(text, LIMIT)) for name, text in CHUNKS] == [sizes(pieces(text, LIMIT)) for name, text in CHUNKS]],
                         [[15, 15, 15], [17, 15, 15, 15, 9], [16, 15, 15, 15], [31, 30], [61], [1, 1, 1], 61, [3, 16, 15, 15, 15, 2], True],
                         "61 words give 16, 15, 15, and 15; the sentences around the long one keep pieces of their own; the chunks of the lesson are cut as before")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual([answer.count("# --- answer begins ---"), answer.count("# --- answer ends ---")], [1, 1])

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        self.assertEqual(segment(answer, "import math", "# --- answer begins ---"), segment(source, "import math", "def pieces(text, limit):"))
        self.assertEqual(segment(answer, "def sizes(parts):"), segment(source, "def sizes(parts):"))
        self.assertEqual(segment(source, "def words_of(text):", "def pieces(text, limit):"), segment(text, "def words_of(text):", "def embed(words):"), "the words_of of the worked example")
        shipped = segment(source, "    parts = []\n    piece = []", "def sizes(parts):")
        self.assertEqual(shipped, segment(text, "    parts = []\n    piece = []", "def by_the_rule(chunks):"), "and, as shipped, its pieces")


class AnimationFixtures(unittest.TestCase):
    def test_chunks_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "chunks.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"limit": LIMIT, "stop": sorted(STOP), "chunks": [[name, text] for name, text in CHUNKS], "questions": [[question, gold] for question, gold in QUESTIONS], "long": practice_answer.LONG})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), trace)
        self.assertEqual([trace["chunks"][0], trace["words"], trace["neverRead"], trace["vectors"], trace["right"], [[row["shipped"], row["ruled"], row["shippedScore"], row["ruledScore"], row["piece"]] for row in trace["questions"]], trace["questions"][1]["asked"],
                          trace["featured"]["question"], [len(sentence) for sentence in trace["featured"]["sentences"]], " ".join(trace["featured"]["rival"]), trace["featured"]["ownScore"], trace["featured"]["rivalScore"], trace["practice"]],
                         [{"name": "refunds", "words": 42, "read": 20, "pieces": [16, 14, 12]}, 165, 55, {"shipped": 7, "ruled": 13}, {"shipped": 2, "ruled": 5},
                          [["refunds", "refunds", 0.447214, 0.447214, 0], ["cards", "refunds", 0.447214, 0.566947, 1], ["links", "exports", 0.316228, 0.632456, 2], ["seats", "keys", 0.333333, 0.5, 1], ["password", "password", 0.534522, 0.534522, 0]], ["card", "closed", "go", "money"],
                          1, [16, 14, 12], "a closed card can be replaced on the billing page", 0.166667, 0.447214, {"long": 45, "every": [20, 20, 5], "parts": [15, 15, 15]}])


if __name__ == "__main__":
    unittest.main()
