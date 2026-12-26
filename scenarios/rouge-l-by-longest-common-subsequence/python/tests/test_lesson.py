"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: the last entry of every table
is compared with a search that tries every subsequence of the shorter list
(lesson_support.py). The seeded property checks and the measurement of what
shipped live beside this file in test_measurements.py."""
import copy
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, in_order, longest_by_recursion, longest_by_trying, run_alone, run_source_alone
from rouge_l import practice_answer
from rouge_l.solution import CANDIDATES, REFERENCE, f1, lcs_table, overlap, rouge_l, words

REF = ["the", "customer", "asked", "for", "a", "refund", "of", "the", "second", "charge"]
TEXTS = dict(CANDIDATES)


def two(value):
    return f"{value:.2f}"


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_one_reference_and_four_candidates(self):
        self.assertEqual(words(REFERENCE), REF)
        self.assertEqual([name for name, _ in CANDIDATES], ["close", "jumbled", "short", "swapped"])
        self.assertEqual([len(words(text)) for _, text in CANDIDATES], [10, 10, 5, 10])
        self.assertEqual(sorted(words(TEXTS["jumbled"])), sorted(REF), "the jumbled summary has the words of the reference, every one as often")
        self.assertEqual(sorted(words(TEXTS["swapped"])), sorted(REF), "and so has the one with two nouns swapped")
        self.assertNotEqual(words(TEXTS["jumbled"]), REF)

    def test_words_are_in_lower_case_and_lose_the_punctuation_around_them(self):
        self.assertEqual(words("Refund, please!  It's 9:00..."), ["refund", "please", "it's", "9:00"], "what stands inside a word stays")
        self.assertEqual((words(""), words("  ... "), words("One")), ([], [], ["one"]))
        self.assertEqual(words("The the THE"), ["the", "the", "the"])
        self.assertEqual(words("second: the"), ["second", "the"])

    def test_the_table_of_the_short_summary(self):
        table = lcs_table(words(TEXTS["short"]), REF)
        self.assertEqual(table, [
            [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
            [0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1],
            [0, 0, 1, 2, 2, 2, 2, 2, 2, 2, 2],
            [0, 0, 1, 2, 3, 3, 3, 3, 3, 3, 3],
            [0, 0, 1, 2, 3, 4, 4, 4, 4, 4, 4],
            [0, 0, 1, 2, 3, 4, 5, 5, 5, 5, 5]])
        self.assertEqual((len(table), len(table[0])), (6, 11), "one row and one column more than there are words")
        self.assertEqual((lcs_table([], []), lcs_table(["a"], []), lcs_table([], ["a"])), ([[0]], [[0], [0]], [[0, 0]]))

    def test_the_last_entry_is_the_longest_common_subsequence(self):
        for name, length in (("close", 8), ("jumbled", 4), ("short", 5), ("swapped", 8)):
            ours = words(TEXTS[name])
            self.assertEqual(lcs_table(ours, REF)[-1][-1], length, name)
            self.assertEqual(longest_by_trying(ours, REF), length)
            self.assertEqual(longest_by_recursion(tuple(ours), tuple(REF)), length)
            self.assertEqual(lcs_table(REF, ours)[-1][-1], length, "the same whichever text comes first")
        self.assertEqual(lcs_table(REF, REF)[-1][-1], 10)
        self.assertEqual(lcs_table(["a", "b", "c"], ["x", "y"])[-1][-1], 0)
        self.assertEqual(lcs_table(["a", "b", "c"], ["c", "b", "a"])[-1][-1], 1, "three different words in the opposite order have one in common in order")
        self.assertEqual(lcs_table(["a", "b", "a", "b"], ["b", "a", "b", "a"])[-1][-1], 3)

    def test_every_entry_is_the_answer_for_the_words_before_it(self):
        ours = words(TEXTS["jumbled"])
        table = lcs_table(ours, REF)
        for i in range(len(ours) + 1):
            for j in range(len(REF) + 1):
                self.assertEqual(table[i][j], longest_by_trying(ours[:i], REF[:j]), (i, j))
        self.assertEqual([table[i][-1] for i in range(11)], [0, 1, 1, 2, 2, 2, 2, 3, 3, 3, 4])

    def test_the_table_is_small_where_trying_every_subsequence_is_not(self):
        self.assertEqual((2 ** 10, 10 * 10, 40 * 40), (1024, 100, 1600), "ten words have 1,024 subsequences, and the table 100 entries")
        self.assertGreater(2 ** 40, 10 ** 12, "forty words have more than a trillion")
        table = lcs_table(words(TEXTS["jumbled"]), REF)
        self.assertEqual(sum(len(row) - 1 for row in table[1:]), 100)

    def test_every_row_of_the_table_is_a_list_of_its_own(self):
        table = lcs_table(["a", "b"], ["a", "b", "c"])
        self.assertEqual(len({id(row) for row in table}), 3)
        trap = [[0] * 3] * 2
        trap[0][0] = 9
        self.assertEqual(trap, [[9, 0, 0], [9, 0, 0]], "a row repeated with a star is one row under two names")
        self.assertIs(trap[0], trap[1])

    def test_rouge_l_is_the_f1_of_the_words_in_common_in_the_same_order(self):
        self.assertEqual([two(rouge_l(text, REFERENCE)) for _, text in CANDIDATES], ["0.80", "0.40", "0.67", "0.80"])
        self.assertAlmostEqual(rouge_l(TEXTS["short"], REFERENCE), 2 * 1.0 * 0.5 / 1.5, msg="every word of the short summary is found, and half of the reference")
        self.assertAlmostEqual(rouge_l(TEXTS["jumbled"], REFERENCE), 0.4)
        self.assertEqual(rouge_l(REFERENCE, REFERENCE), 1.0)
        self.assertEqual(rouge_l("THE CUSTOMER, asked for a refund of the second charge!", REFERENCE), 1.0, "capital letters and punctuation do not count")
        self.assertEqual(rouge_l("nothing here", REFERENCE), 0.0)
        for _, text in CANDIDATES:
            self.assertAlmostEqual(rouge_l(text, REFERENCE), rouge_l(REFERENCE, text), msg="an F1 is the same from both sides")

    def test_what_shipped_gives_full_marks_to_the_right_words_in_any_order(self):
        self.assertEqual([two(overlap(text, REFERENCE)) for _, text in CANDIDATES], ["0.80", "1.00", "0.67", "1.00"])
        self.assertEqual(overlap(TEXTS["jumbled"], REFERENCE), 1.0)
        self.assertGreater(overlap(TEXTS["jumbled"], REFERENCE), overlap(TEXTS["close"], REFERENCE), "the jumbled summary beats the close one")
        self.assertLess(rouge_l(TEXTS["jumbled"], REFERENCE), rouge_l(TEXTS["close"], REFERENCE), "and with ROUGE-L it is the other way round")
        self.assertAlmostEqual(overlap("the the the", REFERENCE), f1(2, 3, 10), msg="a word counts as often as both texts have it")
        self.assertEqual(overlap("nothing here", REFERENCE), 0.0)

    def test_f1_is_the_harmonic_mean_of_precision_and_recall(self):
        self.assertAlmostEqual(f1(5, 5, 10), 2 / 3)
        self.assertAlmostEqual(f1(4, 10, 10), 0.4)
        self.assertAlmostEqual(f1(8, 10, 20), 2 * 0.8 * 0.4 / 1.2)
        self.assertEqual((f1(10, 10, 10), f1(0, 10, 10)), (1.0, 0.0))
        self.assertAlmostEqual(f1(3, 4, 6), f1(3, 6, 4), msg="swapping the two lengths swaps precision and recall")

    def test_an_empty_text_scores_zero_and_divides_nothing_by_zero(self):
        self.assertEqual((rouge_l("", REFERENCE), rouge_l(REFERENCE, ""), rouge_l("", ""), rouge_l("...", REFERENCE)), (0.0, 0.0, 0.0, 0.0))
        self.assertEqual((overlap("", REFERENCE), overlap(REFERENCE, ""), overlap("", "")), (0.0, 0.0, 0.0))
        self.assertEqual((f1(0, 0, 10), f1(0, 10, 0), f1(0, 0, 0)), (0.0, 0.0, 0.0))

    def test_inputs_are_not_modified(self):
        candidates = copy.deepcopy(CANDIDATES)
        ours, theirs = words(TEXTS["jumbled"]), list(REF)
        kept = (list(ours), list(theirs))
        lcs_table(ours, theirs)
        practice_answer.lcs_words(ours, theirs)
        rouge_l(TEXTS["jumbled"], REFERENCE)
        overlap(TEXTS["jumbled"], REFERENCE)
        self.assertEqual((ours, theirs, CANDIDATES), (kept[0], kept[1], candidates))


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its lcs_words replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def lcs_words(first, second):")
        end = starter.index("def in_order(part, whole):")
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        return result.stdout.splitlines()[0]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertTrue(result.stdout.startswith("NOT OK: the close summary has 8 words in common with the reference in the same order; got 0: nothing\n"), result.stdout)
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_a_version_that_takes_every_shared_word_whatever_its_place(self):
        any_place = '''def lcs_words(first, second):
    left = list(second)
    found = []
    for word in first:
        if word in left:
            left.remove(word)
            found.append(word)
    return found'''
        self.assertEqual(self.first_line_of(any_place), "NOT OK: the jumbled summary has 4 words in common with the reference in the same order; got 10: charge refund second customer the asked of a for the")

    def test_starter_check_catches_a_version_that_takes_the_first_shared_words_up_to_the_right_number(self):
        counted = '''def lcs_words(first, second):
    longest = lcs_table(first, second)[-1][-1]
    left = list(second)
    found = []
    for word in first:
        if word in left and len(found) < longest:
            left.remove(word)
            found.append(word)
    return found'''
        self.assertEqual(self.first_line_of(counted), "NOT OK: the words have to stand in this order in both texts; for the jumbled summary got charge refund second customer")

    def test_starter_check_catches_a_version_that_does_not_turn_the_words_round(self):
        backwards = '''def lcs_words(first, second):
    table = lcs_table(first, second)
    i = len(first)
    j = len(second)
    found = []
    while i > 0 and j > 0:
        if first[i - 1] == second[j - 1]:
            found.append(first[i - 1])
            i -= 1
            j -= 1
        elif table[i - 1][j] >= table[i][j - 1]:
            i -= 1
        else:
            j -= 1
    return found'''
        self.assertEqual(self.first_line_of(backwards), "NOT OK: the words have to stand in this order in both texts; for the close summary got charge of refund a for asked customer the")

    def test_a_version_that_puts_each_word_in_front_also_prints_the_expected_output(self):
        other = '''def lcs_words(first, second):
    table = lcs_table(first, second)
    i = len(first)
    j = len(second)
    found = []
    while i > 0 and j > 0:
        if first[i - 1] == second[j - 1]:
            found.insert(0, first[i - 1])
            i -= 1
            j -= 1
        elif table[i - 1][j] >= table[i][j - 1]:
            i -= 1
        else:
            j -= 1
    return found'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_a_version_that_goes_left_first_passes_the_checks_with_other_words_of_the_same_number(self):
        left_first = '''def lcs_words(first, second):
    table = lcs_table(first, second)
    i = len(first)
    j = len(second)
    found = []
    while i > 0 and j > 0:
        if first[i - 1] == second[j - 1]:
            found.append(first[i - 1])
            i -= 1
            j -= 1
        elif table[i][j - 1] >= table[i - 1][j]:
            j -= 1
        else:
            i -= 1
    found.reverse()
    return found'''
        result = run_source_alone(self.edited_starter(left_first))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        lines = result.stdout.replace("\r\n", "\n").splitlines()
        self.assertEqual([line[:26] for line in lines[1:5]], ["close    8 words in order:", "jumbled  4 words in order:", "short    5 words in order:", "swapped  8 words in order:"])
        self.assertNotEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"), "where two subsequences are as long, it names the other one")
        self.assertEqual(lines[-1], "OK")

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_names_the_words_that_are_in_common_in_the_same_order(self):
        lcs_words = practice_answer.lcs_words
        self.assertEqual(lcs_words(words(TEXTS["close"]), REF), ["the", "customer", "asked", "for", "a", "refund", "of", "charge"])
        self.assertEqual(lcs_words(words(TEXTS["jumbled"]), REF), ["customer", "asked", "of", "the"])
        self.assertEqual(lcs_words(words(TEXTS["short"]), REF), ["customer", "asked", "for", "a", "refund"])
        self.assertEqual(lcs_words(words(TEXTS["swapped"]), REF), ["the", "customer", "asked", "for", "a", "of", "the", "second"])
        for _, text in CANDIDATES:
            ours = words(text)
            found = lcs_words(ours, REF)
            self.assertEqual(len(found), lcs_table(ours, REF)[-1][-1])
            self.assertTrue(in_order(found, ours) and in_order(found, REF))
        self.assertEqual((lcs_words([], REF), lcs_words(REF, []), lcs_words(["x"], REF), lcs_words(REF, REF)), ([], [], [], REF))
        self.assertTrue(practice_answer.in_order(["a", "c"], ["a", "b", "c"]) and not practice_answer.in_order(["c", "a"], ["a", "b", "c"]))
        self.assertTrue(practice_answer.in_order([], ["a"]) and not practice_answer.in_order(["a", "a"], ["a"]))

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        first = "import sys"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(starter, first, "def lcs_words(first, second):"))
        self.assertEqual(segment(answer, "def in_order(part, whole):"), segment(starter, "def in_order(part, whole):"))
        self.assertEqual(segment(starter, 'REFERENCE = "The customer asked', "def lcs_words(first, second):"), segment(text, 'REFERENCE = "The customer asked', "def f1("), "the practice has the texts, words, and lcs_table of the worked example")


def walk_back(first, second):
    """The entries that the walk back through the table visits, from the
    last one, by the rule of the practice answer."""
    table = lcs_table(first, second)
    i, j = len(first), len(second)
    cells = []
    while i > 0 and j > 0:
        cells.append([i, j])
        if first[i - 1] == second[j - 1]:
            i, j = i - 1, j - 1
        elif table[i - 1][j] >= table[i][j - 1]:
            i -= 1
        else:
            j -= 1
    return cells


def derive_trace():
    """Everything the animation needs, from the real functions: the words of
    the reference, for every candidate its words, the words it shares with
    the reference in any order and in the same order, both scores, and the
    words the practice answer names, then the whole table of the jumbled
    summary and the entries the walk back visits. The animation's JavaScript
    port must reproduce this exactly."""
    reference = words(REFERENCE)
    candidates = []
    for name, text in CANDIDATES:
        ours = words(text)
        left = list(reference)
        shared = sum(1 for word in ours if word in left and not left.remove(word))
        candidates.append({"name": name, "text": text, "words": ours, "shared": shared, "inOrder": lcs_table(ours, reference)[-1][-1],
                           "overlap": f"{overlap(text, REFERENCE):.4f}", "rougeL": f"{rouge_l(text, REFERENCE):.4f}",
                           "named": practice_answer.lcs_words(ours, reference)})
    jumbled = words(TEXTS["jumbled"])
    return {"reference": REFERENCE, "referenceWords": reference, "candidates": candidates, "focus": "jumbled",
            "table": lcs_table(jumbled, reference), "path": walk_back(jumbled, reference)}


class AnimationFixtures(unittest.TestCase):
    """The page's animation runs on texts.json and replays expected-trace.json;
    both are pinned to the lesson files here, so the picture cannot drift."""

    def test_texts_fixture_is_the_lesson_input(self):
        fixture = json.loads((FIXTURES / "texts.json").read_text(encoding="utf-8"))
        self.assertEqual(fixture, {"reference": REFERENCE, "candidates": [{"name": name, "text": text} for name, text in CANDIDATES], "focus": "jumbled"})

    def test_expected_trace_is_what_the_solution_does(self):
        fixture = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        trace = derive_trace()
        self.assertEqual(fixture, trace)
        self.assertEqual([(entry["shared"], entry["inOrder"], entry["overlap"], entry["rougeL"]) for entry in trace["candidates"]],
                         [(8, 8, "0.8000", "0.8000"), (10, 4, "1.0000", "0.4000"), (5, 5, "0.6667", "0.6667"), (10, 8, "1.0000", "0.8000")])
        self.assertEqual((len(trace["table"]), len(trace["table"][0]), trace["table"][-1][-1]), (11, 11, 4))
        self.assertEqual(trace["path"][0], [10, 10])
        taken = [[i, j] for i, j in trace["path"] if words(TEXTS["jumbled"])[i - 1] == REF[j - 1]]
        self.assertEqual([REF[j - 1] for _, j in reversed(taken)], trace["candidates"][1]["named"], "the entries where the walk finds two equal words are the words it names")
        self.assertEqual(len(trace["path"]), 15)


if __name__ == "__main__":
    unittest.main()
