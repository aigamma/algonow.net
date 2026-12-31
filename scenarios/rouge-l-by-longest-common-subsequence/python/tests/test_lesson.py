"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: the last entry of every table
is compared with a search that tries every subsequence of the shorter list
(lesson_support.py). The last pin the page's animation, its further inputs
and the limits of what it can draw. The seeded property checks and the
measurement of what shipped live beside this file in test_measurements.py."""
import copy
import json
import re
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


def derive_trace(data=None):
    """Everything the animation needs, from the real functions: the words of
    the reference, for every candidate its words, the words it shares with
    the reference in any order and in the same order, both scores, and the
    words the practice answer names, then the whole table of the summary in
    the table (the jumbled one in the lesson's texts) and the entries the
    walk back visits. The lesson's texts by default, or any input of the same
    fields (a reference, the candidates and the summary in the table), as the
    figure's further inputs are. The animation's JavaScript port must
    reproduce this exactly."""
    if data is None:
        reference_text, pairs, focus = REFERENCE, CANDIDATES, "jumbled"
    else:
        reference_text, focus = data["reference"], data["focus"]
        pairs = [(entry["name"], entry["text"]) for entry in data["candidates"]]
    reference = words(reference_text)
    candidates = []
    for name, text in pairs:
        ours = words(text)
        left = list(reference)
        shared = sum(1 for word in ours if word in left and not left.remove(word))
        candidates.append({"name": name, "text": text, "words": ours, "shared": shared, "inOrder": lcs_table(ours, reference)[-1][-1],
                           "overlap": f"{overlap(text, reference_text):.4f}", "rougeL": f"{rouge_l(text, reference_text):.4f}",
                           "named": practice_answer.lcs_words(ours, reference)})
    chosen = words(dict(pairs)[focus])
    return {"reference": reference_text, "referenceWords": reference, "candidates": candidates, "focus": focus,
            "table": lcs_table(chosen, reference), "path": walk_back(chosen, reference)}


# The limits of the figure (rougeLModel.js), mirrored in its order: the model refuses, with the first limit an input
# breaks, any texts whose captions it cannot state truthfully or whose picture it cannot hold.
PREFIX = "these summaries cannot be drawn truthfully: "
FIELDS = ["reference", "candidates", "focus"]
CANDIDATE_FIELDS = ["name", "text"]
CANDIDATES_MIN = 3
CANDIDATES_MAX = 6
NAME_MAX = 9
WORDS_MIN = 3
WORDS_MAX = 10
WORD_MAX = 12
PAIR_MAX = 13
SUMMARY_MAX = 40
PACE = 60
NAME = re.compile(r"[a-z]+")
TEXT = re.compile(r"[\x20-\x7e]*")
DURATION = {"intro": 4.2, "shipped": 4.0, "rule": 4.8, "fill": 4.6, "result": 4.2, "all": 4.2, "limit": 4.2, "practice": 4.4}
LIMITS = ["fields", "reference", "candidates", "candidate", "name", "names", "close", "swapped", "focus", "text", "reference words", "word",
          "pair", "summary words", "focus order", "swapped order", "rounding", "close overlap", "lowest", "limit", "captions pace"]
FURTHER_CAPTIONS = [
    [
        "A reference, across the top, and a summary with the same 9 words in another order, down the side.",
        "What shipped asks how many words the two have in common, wherever they stand: 9 of 9, so the word overlap is 1.00.",
        "The table is filled row by row. An entry looks at one word of each text. Same words: the entry up and to the left, plus 1. Other words: the larger of the entry above and the entry to the left.",
        "Every entry is the answer for the words before it: how many of them the two texts have in common in the same order.",
        "The last entry is 4. That is 4 of the summary's 9 words, and 4 of the reference's 9: ROUGE-L is 0.44.",
        "All 4 summaries. Word overlap gives the jumbled one and the swapped one 1.00, above the close one. ROUGE-L puts the short one last, at 0.33.",
        "A limit: the swapped summary changes the meaning, and still scores 0.78, like the close one. Order is not meaning.",
        "Practice variation: walk back from the last entry, and take a word wherever the two are the same: the, nurse, gave, the.",
    ],
    [
        "A reference, across the top, and a summary with the same 10 words in another order, down the side.",
        "What shipped asks how many words the two have in common, wherever they stand: 10 of 10, so the word overlap is 1.00.",
        "The table is filled row by row. An entry looks at one word of each text. Same words: the entry up and to the left, plus 1. Other words: the larger of the entry above and the entry to the left.",
        "Every entry is the answer for the words before it: how many of them the two texts have in common in the same order.",
        "The last entry is 5. That is 5 of the summary's 10 words, and 5 of the reference's 10: ROUGE-L is 0.50.",
        "All 5 summaries. Word overlap gives the jumbled one, the swapped one, and the reversed one 1.00, above the close one. ROUGE-L puts the reversed one last, at 0.30.",
        "A limit: the swapped summary changes the meaning, and still scores 0.70, like the close one. Order is not meaning.",
        "Practice variation: walk back from the last entry, and take a word wherever the two are the same: the, build, because, an, old.",
    ],
]


def keyed(value, keys):
    return isinstance(value, dict) and len(value) == len(keys) and all(key in value for key in keys)


def is_text(value):
    """One line of printable ASCII characters, as the model's isText reads it."""
    return isinstance(value, str) and TEXT.fullmatch(value) is not None


def rearranged(ours, reference):
    """The same words as the reference, every one as often, in another order."""
    return ours != reference and sorted(ours) == sorted(reference)


def listed(items):
    """Items as the captions list them: a and b, or a, b, and c."""
    return f"{', '.join(items[:-1])}, and {items[-1]}" if len(items) > 2 else " and ".join(items)


def captions_of(trace):
    """The eight captions the model writes from a trace, each with its step and the seconds it lasts."""
    candidates = trace["candidates"]
    focus = next(entry for entry in candidates if entry["name"] == trace["focus"])
    by_name = {entry["name"]: entry for entry in candidates}
    full = [entry["name"] for entry in candidates if two_of(entry["overlap"]) == "1.00"]
    lowest = sorted(candidates, key=lambda entry: float(entry["rougeL"]))[0]
    texts = [
        ("intro", f"A reference, across the top, and a summary with the same {len(trace['referenceWords'])} words in another order, down the side."),
        ("shipped", f"What shipped asks how many words the two have in common, wherever they stand: {focus['shared']} of {len(focus['words'])}, "
                    f"so the word overlap is {two_of(focus['overlap'])}."),
        ("rule", "The table is filled row by row. An entry looks at one word of each text. Same words: the entry up and to the left, plus 1. "
                 "Other words: the larger of the entry above and the entry to the left."),
        ("fill", "Every entry is the answer for the words before it: how many of them the two texts have in common in the same order."),
        ("result", f"The last entry is {focus['inOrder']}. That is {focus['inOrder']} of the summary's {len(focus['words'])} words, and "
                   f"{focus['inOrder']} of the reference's {len(trace['referenceWords'])}: ROUGE-L is {two_of(focus['rougeL'])}."),
        ("all", f"All {len(candidates)} summaries. Word overlap gives {listed([f'the {name} one' for name in full])} {two_of(by_name[full[0]]['overlap'])}, "
                f"above the close one. ROUGE-L puts the {lowest['name']} one last, at {two_of(lowest['rougeL'])}."),
        ("limit", f"A limit: the swapped summary changes the meaning, and still scores {two_of(by_name['swapped']['rougeL'])}, like the close one. "
                  "Order is not meaning."),
        ("practice", f"Practice variation: walk back from the last entry, and take a word wherever the two are the same: {', '.join(focus['named'])}."),
    ]
    return [(kind, DURATION[kind], caption) for kind, caption in texts]


def two_of(text):
    """A score of four decimals as the figure shows it, at two."""
    return f"{float(text):.2f}"


def first_broken(data):
    """The key of the first limit an input breaks, in the model's order, or None when the figure draws it."""
    if not keyed(data, FIELDS):
        return "fields"
    reference, candidates, focus = data["reference"], data["candidates"], data["focus"]
    if not is_text(reference):
        return "reference"
    if not (isinstance(candidates, list) and CANDIDATES_MIN <= len(candidates) <= CANDIDATES_MAX):
        return "candidates"
    if not all(keyed(entry, CANDIDATE_FIELDS) for entry in candidates):
        return "candidate"
    if not all(isinstance(entry["name"], str) and NAME.fullmatch(entry["name"]) and len(entry["name"]) <= NAME_MAX for entry in candidates):
        return "name"
    names = [entry["name"] for entry in candidates]
    if len(set(names)) != len(names):
        return "names"
    if "close" not in names:
        return "close"
    if "swapped" not in names:
        return "swapped"
    if not (isinstance(focus, str) and focus in names):
        return "focus"
    if not all(is_text(entry["text"]) for entry in candidates):
        return "text"
    ours = words(reference)
    if not WORDS_MIN <= len(ours) <= WORDS_MAX:
        return "reference words"
    if any(len(word) > WORD_MAX for word in ours):
        return "word"
    if any(len(first) + len(second) > PAIR_MAX for first, second in zip(ours, ours[1:])):
        return "pair"
    if not all(1 <= len(words(entry["text"])) <= SUMMARY_MAX for entry in candidates):
        return "summary words"
    texts = {entry["name"]: entry["text"] for entry in candidates}
    if not rearranged(words(texts[focus]), ours):
        return "focus order"
    if not rearranged(words(texts["swapped"]), ours):
        return "swapped order"
    trace = derive_trace(data)
    if any(entry["overlap"].endswith("50") or entry["rougeL"].endswith("50") for entry in trace["candidates"]):
        return "rounding"
    by_name = {entry["name"]: entry for entry in trace["candidates"]}
    if two_of(by_name["close"]["overlap"]) == "1.00":
        return "close overlap"
    lows = [two_of(entry["rougeL"]) for entry in trace["candidates"]]
    if lows.count(min(lows, key=float)) != 1:
        return "lowest"
    if two_of(by_name["swapped"]["rougeL"]) != two_of(by_name["close"]["rougeL"]):
        return "limit"
    if any(len(caption) / seconds > PACE for _, seconds, caption in captions_of(trace)):
        return "captions pace"
    return None


def limits_broken(data):
    """The key of the first limit an input breaks, which the model refuses it at, in a list; empty when it is drawn."""
    key = first_broken(data)
    return [key] if key else []


GONE = "@gone@"
# Inputs at the edges of the limits: the same list, under the same names, as the node suite's. Each is the lesson's
# input, the ward's or the build's with changes, a path and a value each (GONE takes the name away), or a whole
# input. Each is drawn (key None), or refused at the
# first limit it breaks.
LIMIT_CASES = json.loads(r"""[
  {"name": "the lesson's texts", "base": "lesson", "changes": [], "key": null},
  {"name": "the ward's texts", "base": "ward", "changes": [], "key": null},
  {"name": "the build's texts", "base": "build", "changes": [], "key": null},
  {"name": "an input without a focus", "base": "ward", "changes": [[["focus"], "@gone@"]], "key": "fields"},
  {"name": "an input with a note besides", "base": "ward", "changes": [[["note"], "checked"]], "key": "fields"},
  {"name": "an input with a note in place of its focus", "base": "ward", "changes": [[["focus"], "@gone@"], [["note"], "jumbled"]], "key": "fields"},
  {"name": "an input that is a list", "base": null, "input": ["The nurse gave the patient a second dose today."], "key": "fields"},
  {"name": "an input that is a text", "base": null, "input": "The nurse gave the patient a second dose today.", "key": "fields"},
  {"name": "an input that is a number", "base": null, "input": 9, "key": "fields"},
  {"name": "a reference that is a number", "base": "ward", "changes": [[["reference"], 12]], "key": "reference"},
  {"name": "a reference of true", "base": "ward", "changes": [[["reference"], true]], "key": "reference"},
  {"name": "a reference that is null", "base": "ward", "changes": [[["reference"], null]], "key": "reference"},
  {"name": "a reference written as a list of words", "base": "ward", "changes": [[["reference"], ["the", "nurse", "gave"]]], "key": "reference"},
  {"name": "a reference with a new line after it", "base": "ward", "changes": [[["reference"], "The nurse gave the patient a second dose today.\n"]], "key": "reference"},
  {"name": "a reference with a tab between its words", "base": "ward", "changes": [[["reference"], "The\tnurse gave the patient a second dose today."]], "key": "reference"},
  {"name": "a reference with a no-break space", "base": "ward", "changes": [[["reference"], "The nurse gave the patient a second dose today."]], "key": "reference"},
  {"name": "a reference with a letter outside ASCII", "base": "ward", "changes": [[["reference"], "The nurse gave the patient a second dose todáy."]], "key": "reference"},
  {"name": "a reference with a byte order mark", "base": "ward", "changes": [[["reference"], "The﻿nurse gave the patient a second dose today."]], "key": "reference"},
  {"name": "a reference with a letter JavaScript lowers into two", "base": "ward", "changes": [[["reference"], "İhe nurse gave the patient a second dose today."]], "key": "reference"},
  {"name": "two summaries", "base": "ward", "changes": [[["candidates"], [{"name": "close", "text": "The nurse gave the patient a repeat injection today."}, {"name": "swapped", "text": "The patient gave the nurse a second dose today."}]]], "key": "candidates"},
  {"name": "three summaries", "base": "ward", "changes": [[["candidates"], [{"name": "close", "text": "The nurse gave the patient a repeat injection today."}, {"name": "jumbled", "text": "Second dose, the patient: today a nurse gave the."}, {"name": "swapped", "text": "The patient gave the nurse a second dose today."}]]], "key": null},
  {"name": "six summaries", "base": "build", "changes": [[["candidates"], [{"name": "close", "text": "The build broke because the cache kept an outdated library."}, {"name": "jumbled", "text": "Cache library: the build because an old held, failed the."}, {"name": "short", "text": "The build failed."}, {"name": "swapped", "text": "The cache failed because the library held an old build."}, {"name": "reversed", "text": "Library old an held cache the because failed build the."}, {"name": "brief", "text": "Old library."}]]], "key": null},
  {"name": "seven summaries", "base": "build", "changes": [[["candidates"], [{"name": "close", "text": "The build broke because the cache kept an outdated library."}, {"name": "jumbled", "text": "Cache library: the build because an old held, failed the."}, {"name": "short", "text": "The build failed."}, {"name": "swapped", "text": "The cache failed because the library held an old build."}, {"name": "reversed", "text": "Library old an held cache the because failed build the."}, {"name": "brief", "text": "Old library."}, {"name": "terse", "text": "Cache failed."}]]], "key": "candidates"},
  {"name": "summaries written as a text", "base": "ward", "changes": [[["candidates"], "close"]], "key": "candidates"},
  {"name": "summaries that are null", "base": "ward", "changes": [[["candidates"], null]], "key": "candidates"},
  {"name": "no summaries", "base": "ward", "changes": [[["candidates"], []]], "key": "candidates"},
  {"name": "a summary without a text", "base": "ward", "changes": [[["candidates", 2, "text"], "@gone@"]], "key": "candidate"},
  {"name": "a summary with a score besides", "base": "ward", "changes": [[["candidates", 2, "score"], 0.33]], "key": "candidate"},
  {"name": "a summary with a score in place of its text", "base": "ward", "changes": [[["candidates", 2, "text"], "@gone@"], [["candidates", 2, "score"], 0.33]], "key": "candidate"},
  {"name": "a summary written as a list", "base": "ward", "changes": [[["candidates", 2], ["short", "Second dose given."]]], "key": "candidate"},
  {"name": "a summary that is null", "base": "ward", "changes": [[["candidates", 2], null]], "key": "candidate"},
  {"name": "a summary named with 9 letters", "base": "build", "changes": [[["candidates", 4, "name"], "backwards"]], "key": null},
  {"name": "a summary named with 10 letters", "base": "build", "changes": [[["candidates", 4, "name"], "backwardly"]], "key": "name"},
  {"name": "a summary named with one letter", "base": "ward", "changes": [[["candidates", 2, "name"], "s"]], "key": null},
  {"name": "a summary with an empty name", "base": "ward", "changes": [[["candidates", 2, "name"], ""]], "key": "name"},
  {"name": "a summary named with a capital", "base": "ward", "changes": [[["candidates", 2, "name"], "Short"]], "key": "name"},
  {"name": "a summary named with a hyphen", "base": "ward", "changes": [[["candidates", 2, "name"], "too-short"]], "key": "name"},
  {"name": "a summary named with a digit", "base": "ward", "changes": [[["candidates", 2, "name"], "short2"]], "key": "name"},
  {"name": "a summary named with a space", "base": "ward", "changes": [[["candidates", 2, "name"], "too short"]], "key": "name"},
  {"name": "a summary named with a new line after it", "base": "ward", "changes": [[["candidates", 2, "name"], "short\n"]], "key": "name"},
  {"name": "a summary named with a letter outside ASCII", "base": "ward", "changes": [[["candidates", 2, "name"], "shórt"]], "key": "name"},
  {"name": "a summary named with the Kelvin sign", "base": "ward", "changes": [[["candidates", 2, "name"], "Kelvin"]], "key": "name"},
  {"name": "a summary named as a number", "base": "ward", "changes": [[["candidates", 2, "name"], 5]], "key": "name"},
  {"name": "a summary named true", "base": "ward", "changes": [[["candidates", 2, "name"], true]], "key": "name"},
  {"name": "two summaries named short", "base": "build", "changes": [[["candidates", 4, "name"], "short"]], "key": "names"},
  {"name": "no summary named close", "base": "ward", "changes": [[["candidates", 0, "name"], "near"]], "key": "close"},
  {"name": "no summary named swapped", "base": "ward", "changes": [[["candidates", 3, "name"], "switched"]], "key": "swapped"},
  {"name": "the summaries in another order", "base": "ward", "changes": [[["candidates"], [{"name": "swapped", "text": "The patient gave the nurse a second dose today."}, {"name": "short", "text": "Second dose given."}, {"name": "jumbled", "text": "Second dose, the patient: today a nurse gave the."}, {"name": "close", "text": "The nurse gave the patient a repeat injection today."}]]], "key": null},
  {"name": "the summary in the table named with 9 letters", "base": "ward", "changes": [[["candidates", 1, "name"], "scrambled"], [["focus"], "scrambled"]], "key": null},
  {"name": "a summary in the table that is not one of them", "base": "ward", "changes": [[["focus"], "mixed"]], "key": "focus"},
  {"name": "a summary in the table written as a list", "base": "ward", "changes": [[["focus"], ["jumbled"]]], "key": "focus"},
  {"name": "a summary in the table that is null", "base": "ward", "changes": [[["focus"], null]], "key": "focus"},
  {"name": "a summary in the table named with a capital", "base": "ward", "changes": [[["focus"], "Jumbled"]], "key": "focus"},
  {"name": "the swapped summary in the table", "base": "ward", "changes": [[["focus"], "swapped"]], "key": null},
  {"name": "the close summary in the table", "base": "ward", "changes": [[["focus"], "close"]], "key": "focus order"},
  {"name": "the short summary in the table", "base": "ward", "changes": [[["focus"], "short"]], "key": "focus order"},
  {"name": "a text that is a number", "base": "ward", "changes": [[["candidates", 2, "text"], 3]], "key": "text"},
  {"name": "a text of true", "base": "ward", "changes": [[["candidates", 2, "text"], true]], "key": "text"},
  {"name": "a text that is null", "base": "ward", "changes": [[["candidates", 2, "text"], null]], "key": "text"},
  {"name": "a text written as a list", "base": "ward", "changes": [[["candidates", 2, "text"], ["Second", "dose", "given."]]], "key": "text"},
  {"name": "a text with a new line after it", "base": "ward", "changes": [[["candidates", 2, "text"], "Second dose given.\n"]], "key": "text"},
  {"name": "a text with a tab between its words", "base": "ward", "changes": [[["candidates", 2, "text"], "Second\tdose given."]], "key": "text"},
  {"name": "a text with a letter outside ASCII", "base": "ward", "changes": [[["candidates", 2, "text"], "Second dose givén."]], "key": "text"},
  {"name": "a text with a character JavaScript does not split at", "base": "ward", "changes": [[["candidates", 2, "text"], "Second\u001fdose given."]], "key": "text"},
  {"name": "a reference of no words", "base": "ward", "changes": [[["reference"], " ... "]], "key": "reference words"},
  {"name": "a reference of 2 words", "base": "ward", "changes": [[["reference"], "Dose given."]], "key": "reference words"},
  {"name": "a reference of 3 words", "base": null, "input": {"reference": "Refund the charge.", "candidates": [{"name": "close", "text": "Refund that charge."}, {"name": "jumbled", "text": "Charge the refund."}, {"name": "short", "text": "Refund."}, {"name": "swapped", "text": "The refund charge."}], "focus": "jumbled"}, "key": null},
  {"name": "a reference of 11 words", "base": "build", "changes": [[["reference"], "The build failed because the cache held an old library today."]], "key": "reference words"},
  {"name": "a reference of 10 words in capitals and punctuation", "base": "build", "changes": [[["reference"], "THE BUILD FAILED, because: the cache held an old library!"]], "key": null},
  {"name": "a word of 12 characters in the reference", "base": null, "input": {"reference": "The nurse gave a prescription a second time.", "candidates": [{"name": "close", "text": "The nurse gave a prescription a different week."}, {"name": "jumbled", "text": "Second time: prescription a, a gave nurse the."}, {"name": "short", "text": "A second prescription."}, {"name": "swapped", "text": "A nurse gave the prescription a second time."}], "focus": "jumbled"}, "key": null},
  {"name": "a word of 13 characters in the reference", "base": null, "input": {"reference": "The nurse gave a prescriptions a second time.", "candidates": [{"name": "close", "text": "The nurse gave a prescription a different week."}, {"name": "jumbled", "text": "Second time: prescription a, a gave nurse the."}, {"name": "short", "text": "A second prescription."}, {"name": "swapped", "text": "A nurse gave the prescription a second time."}], "focus": "jumbled"}, "key": "word"},
  {"name": "two words of 14 characters together in the reference", "base": "build", "changes": [[["reference"], "The build stopped because the cache held an old library."]], "key": "pair"},
  {"name": "two words of 13 characters together at the end of the reference", "base": "build", "changes": [[["reference"], "The build failed because the cache held an ageing library."], [["candidates", 1, "text"], "Cache library: the build because an ageing held, failed the."], [["candidates", 3, "text"], "The cache failed because the library held an ageing build."], [["candidates", 4, "text"], "Library ageing an held cache the because failed build the."]], "key": null},
  {"name": "two words of 14 characters together at the end of the reference", "base": "build", "changes": [[["reference"], "The build failed because the cache held an ancient library."]], "key": "pair"},
  {"name": "a summary of no words", "base": "ward", "changes": [[["candidates", 2, "text"], "..."]], "key": "summary words"},
  {"name": "a summary of one word", "base": "ward", "changes": [[["candidates", 2, "text"], "Dose."]], "key": null},
  {"name": "a summary with a word more often than the reference has it", "base": "ward", "changes": [[["candidates", 2, "text"], "Second dose, second dose."]], "key": null},
  {"name": "a summary of 40 words", "base": "ward", "changes": [[["candidates", 2, "text"], "Second dose given, noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted."]], "key": null},
  {"name": "a summary of 41 words", "base": "ward", "changes": [[["candidates", 2, "text"], "Second dose given, noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted."]], "key": "summary words"},
  {"name": "a summary in the table in the reference's own order", "base": "ward", "changes": [[["candidates", 1, "text"], "The nurse gave the patient a second dose today."]], "key": "focus order"},
  {"name": "a summary in the table that is the reference in capitals and other punctuation", "base": "ward", "changes": [[["candidates", 1, "text"], "THE NURSE gave the patient, a second dose today!"]], "key": "focus order"},
  {"name": "a summary in the table with a word missing", "base": "ward", "changes": [[["candidates", 1, "text"], "Second dose, the patient: today a nurse gave."]], "key": "focus order"},
  {"name": "a summary in the table with a word twice", "base": "ward", "changes": [[["candidates", 1, "text"], "Second dose, the patient: today a nurse gave the the."]], "key": "focus order"},
  {"name": "a summary in the table with a word changed", "base": "ward", "changes": [[["candidates", 1, "text"], "Second dose, the patient: today a doctor gave the."]], "key": "focus order"},
  {"name": "a swapped summary in the reference's own order", "base": "ward", "changes": [[["candidates", 3, "text"], "The nurse gave the patient a second dose today."]], "key": "swapped order"},
  {"name": "a swapped summary with a word changed", "base": "ward", "changes": [[["candidates", 3, "text"], "The patient gave the doctor a second dose today."]], "key": "swapped order"},
  {"name": "a ROUGE-L halfway at four decimals", "base": "ward", "changes": [[["candidates", 2, "text"], "Dose second, then rest and check back."]], "key": "rounding"},
  {"name": "a word overlap halfway at four decimals", "base": "ward", "changes": [[["candidates", 2, "text"], "Today the dose given again by staff."]], "key": "rounding"},
  {"name": "a close summary with every word of the reference", "base": "ward", "changes": [[["candidates", 0, "text"], "The nurse gave the patient a second today dose."]], "key": "close overlap"},
  {"name": "two summaries with the lowest ROUGE-L", "base": "ward", "changes": [[["candidates"], [{"name": "close", "text": "The nurse gave the patient a repeat injection today."}, {"name": "jumbled", "text": "Second dose, the patient: today a nurse gave the."}, {"name": "short", "text": "Second dose given."}, {"name": "swapped", "text": "The patient gave the nurse a second dose today."}, {"name": "brief", "text": "Second dose given."}]]], "key": "lowest"},
  {"name": "two summaries with the lowest ROUGE-L at two decimals only", "base": "ward", "changes": [[["candidates"], [{"name": "close", "text": "The nurse gave the patient a repeat injection today."}, {"name": "jumbled", "text": "Second dose, the patient: today a nurse gave the."}, {"name": "short", "text": "Second dose given."}, {"name": "swapped", "text": "The patient gave the nurse a second dose today."}, {"name": "brief", "text": "The nurse gave the patient a second noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted noted."}]]], "key": "lowest"},
  {"name": "a swapped summary that scores apart from the close one", "base": "ward", "changes": [[["candidates", 3, "text"], "The patient gave the nurse a dose second today."]], "key": "limit"},
  {"name": "a close summary that scores like the swapped one only at two decimals", "base": "ward", "changes": [[["candidates", 0, "text"], "The nurse gave the patient a second dose today, as the ward chart says."]], "key": null},
  {"name": "a close summary that scores like the swapped one at four decimals too", "base": "lesson", "changes": [], "key": null}
]""")


def input_of(case):
    """The input of an edge case: its base with its changes made, or its whole input."""
    if case["base"] is None:
        return copy.deepcopy(case["input"])
    lesson = json.loads((FIXTURES / "texts.json").read_text(encoding="utf-8"))
    ward, build = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
    data = copy.deepcopy({"lesson": lesson, "ward": ward, "build": build}[case["base"]])
    for path, value in case["changes"]:
        holder = data
        for part in path[:-1]:
            holder = holder[part]
        if value == GONE:
            del holder[path[-1]]
        else:
            holder[path[-1]] = copy.deepcopy(value)
    return data


def limit_cases():
    """Each edge input with its name and the limits it is refused at: the first it breaks, or none."""
    return [(case["name"], input_of(case), [case["key"]] if case["key"] else []) for case in LIMIT_CASES]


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


PUBLISHED_CAPTIONS = [
    "A reference, across the top, and a summary with the same 10 words in another order, down the side.",
    "What shipped asks how many words the two have in common, wherever they stand: 10 of 10, so the word overlap is 1.00.",
    "The table is filled row by row. An entry looks at one word of each text. Same words: the entry up and to the left, plus 1. Other words: the larger of the entry above and the entry to the left.",
    "Every entry is the answer for the words before it: how many of them the two texts have in common in the same order.",
    "The last entry is 4. That is 4 of the summary's 10 words, and 4 of the reference's 10: ROUGE-L is 0.40.",
    "All 4 summaries. Word overlap gives the jumbled one and the swapped one 1.00, above the close one. ROUGE-L puts the jumbled one last, at 0.40.",
    "A limit: the swapped summary changes the meaning, and still scores 0.80, like the close one. Order is not meaning.",
    "Practice variation: walk back from the last entry, and take a word wherever the two are the same: customer, asked, of, the.",
]

class FurtherInputs(unittest.TestCase):
    """After each rest the figure replays two further sets of texts, and turns away any texts it could not draw
    truthfully. These pin both further inputs to the lesson's functions, and the limits to their edges."""

    def claims_hold(self, data, trace, what):
        """What the captions say of a set of texts, checked another way (lesson_support): the words in the same order
        are those a search that tries every subsequence of the shorter list finds, and the words the practice answer
        names are that many, in the same order in both texts; the words shared wherever they stand are counted word by
        word; the summary in the table and the swapped one have the reference's words, every one as often, in another
        order; the close one stays below a word overlap of 1.00; one summary alone has the lowest ROUGE-L; the swapped
        one scores what the close one does; and every score the figure shows at two decimals is what solution.py
        prints."""
        reference = words(data["reference"])
        by_name = {entry["name"]: entry for entry in trace["candidates"]}
        for entry in trace["candidates"]:
            ours = words(entry["text"])
            found = longest_by_trying(ours, reference)
            self.assertEqual(entry["inOrder"], found, f"{what}: {entry['name']}, the words in the same order")
            self.assertEqual(entry["shared"], sum(min(ours.count(word), reference.count(word)) for word in set(ours)), f"{what}: {entry['name']}, the words shared")
            self.assertTrue(len(entry["named"]) == found and in_order(entry["named"], ours) and in_order(entry["named"], reference), f"{what}: {entry['name']}, the words named")
            self.assertEqual((two(float(entry["overlap"])), two(float(entry["rougeL"]))), (two(overlap(entry["text"], data["reference"])), two(rouge_l(entry["text"], data["reference"]))),
                             f"{what}: {entry['name']} at two decimals, as solution.py prints it")
        for name in (data["focus"], "swapped"):
            ours = words(by_name[name]["text"])
            self.assertTrue(sorted(ours) == sorted(reference) and ours != reference, f"{what}: the {name} summary has the reference's words in another order")
        self.assertLess(float(two(float(by_name["close"]["overlap"]))), 1, f"{what}: the close summary is below 1.00")
        lows = [two(float(entry["rougeL"])) for entry in trace["candidates"]]
        self.assertEqual(lows.count(min(lows, key=float)), 1, f"{what}: one summary has the lowest ROUGE-L")
        self.assertEqual(two(float(by_name["swapped"]["rougeL"])), two(float(by_name["close"]["rougeL"])), f"{what}: the swapped summary scores like the close one")

    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        """After each rest the figure replays two further sets of texts (alternate-inputs.json): a ward's handover note,
        a reference of nine words with four summaries, and a failed build's report, a reference of ten words with five.
        Each trace (alternate-traces.json) is what the real functions give with the texts, and the captions say what
        was found."""
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        traces = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))
        self.assertEqual(len(inputs), 2)
        self.assertEqual([derive_trace(data) for data in inputs], traces)
        own = json.loads((FIXTURES / "texts.json").read_text(encoding="utf-8"))
        self.assertEqual(derive_trace(own), derive_trace(), "the lesson's own texts are traced as before")
        for data, trace in zip([own, *inputs], [derive_trace(), *traces]):
            self.assertEqual(limits_broken(data), [])
            self.claims_hold(data, trace, data["reference"])
            # Each reads as the lesson's texts do: the close summary shares all but at most three of the reference's
            # words, the short one has at most half as many words as the reference, rounded up, and the swapped one
            # moves two or three of its words.
            reference = words(data["reference"])
            texts = {entry["name"]: entry["text"] for entry in data["candidates"]}
            by_name = {entry["name"]: entry for entry in trace["candidates"]}
            self.assertGreaterEqual(by_name["close"]["shared"], len(reference) - 3, data["reference"])
            self.assertLessEqual(len(words(texts["short"])), -(-len(reference) // 2), data["reference"])
            self.assertIn(sum(word != place for word, place in zip(words(texts["swapped"]), reference)), (2, 3), data["reference"])
        self.assertEqual([[(entry["name"], entry["shared"], entry["inOrder"], entry["overlap"], entry["rougeL"]) for entry in trace["candidates"]] for trace in traces],
                         [[("close", 7, 7, "0.7778", "0.7778"), ("jumbled", 9, 4, "1.0000", "0.4444"), ("short", 2, 2, "0.3333", "0.3333"), ("swapped", 9, 7, "1.0000", "0.7778")],
                          [("close", 7, 7, "0.7000", "0.7000"), ("jumbled", 10, 5, "1.0000", "0.5000"), ("short", 3, 3, "0.4615", "0.4615"),
                           ("swapped", 10, 7, "1.0000", "0.7000"), ("reversed", 10, 3, "1.0000", "0.3000")]])
        self.assertEqual([(len(trace["path"]), trace["table"][-1][-1], trace["candidates"][1]["named"]) for trace in traces],
                         [(12, 4, ["the", "nurse", "gave", "the"]), (13, 5, ["the", "build", "because", "an", "old"])])
        for trace in traces:
            taken = [[i, j] for i, j in trace["path"] if trace["candidates"][1]["words"][i - 1] == trace["referenceWords"][j - 1]]
            self.assertEqual([trace["referenceWords"][j - 1] for _, j in reversed(taken)], trace["candidates"][1]["named"], "the walk back takes the words it names")
            self.assertEqual(trace["path"], walk_back(trace["candidates"][1]["words"], trace["referenceWords"]))
        self.assertEqual([[caption for _, _, caption in captions_of(trace)] for trace in traces], FURTHER_CAPTIONS)
        self.assertEqual([caption for _, _, caption in captions_of(derive_trace())], PUBLISHED_CAPTIONS, "the lesson's own captions are as before")
        for trace in traces:
            for _, seconds, caption in captions_of(trace):
                self.assertLessEqual(len(caption) / seconds, 60)
                self.assertNotRegex(caption, "[\u2014\u2013]")

    def test_the_limits_of_the_figure_turn_away_what_it_cannot_draw_each_at_its_edge(self):
        """Each input at an edge is drawn, or refused at the limit it breaks: the same inputs as the node suite, whose
        model refuses each at the first of these keys, with its reason. One limit stands behind the others and refuses
        nothing they let through, as the next test shows."""
        cases = limit_cases()
        self.assertEqual((len(cases), len({name for name, _, _ in cases})), (94, 94))
        for name, data, keys in cases:
            with self.subTest(name):
                self.assertEqual(limits_broken(data), keys)
        drawn = {name: data for name, data, keys in cases if not keys}
        self.assertEqual(len(drawn), 19)
        self.assertEqual({keys[0] for _, _, keys in cases if keys}, set(LIMITS) - {"captions pace"}, "every limit but one refuses an input first")
        # Where the two languages part, the limits refuse the input in both. Python's $ matches before a new line at the
        # end, where JavaScript's does not, nor fullmatch; True is the number 1 in Python, and in JavaScript no text; and
        # str.split splits at the unit separator, which the \s of JavaScript does not, and keeps together what is joined
        # by a byte order mark, which JavaScript splits at.
        by_name = {name: data for name, data, _ in cases}
        self.assertEqual((True == 1, isinstance(True, str), bool(re.match(r"[a-z]+$", "short\n")), bool(re.fullmatch(r"[a-z]+", "short\n")),
                          "a\x1fb".split(), "a\ufeffb".split()), (True, False, True, False, ["a", "b"], ["a\ufeffb"]))
        for name, key in (("a summary named with a new line after it", "name"), ("a reference with a new line after it", "reference"),
                          ("a text with a new line after it", "text"), ("a reference of true", "reference"), ("a text of true", "text"),
                          ("a summary named true", "name"), ("a text with a character JavaScript does not split at", "text"),
                          ("a reference with a byte order mark", "reference")):
            self.assertEqual(limits_broken(by_name[name]), [key], name)
        for name, data in drawn.items():
            with self.subTest(name):
                self.claims_hold(data, derive_trace(data), name)

    def test_the_limit_that_stands_behind_the_others_refuses_nothing_they_let_through(self):
        """The model checks that no caption is read faster than 60 characters a second, and that cannot refuse texts the
        other limits let through. What a caption writes besides the lesson's words is then a reference of at most 10
        words, with the summary in the table another order of them, so that at most 9 are in the same order; at most 6
        summaries, named close, swapped and at most 4 names of 9 letters; and words of at most 12 characters, two side
        by side at most 13, so that 9 of them come to at most 64. With each at its widest, the captions would be read
        at no more than 48.57 characters a second, the caption of all the summaries the fastest, then the practice's at
        40.68."""
        names = ["a" * 9, "b" * 9, "c" * 9, "d" * 9]
        named = ["l" * 12, "a"] * 4 + ["l" * 12]
        widest = {"referenceWords": ["w"] * 10, "focus": names[0], "candidates": [{"name": "close", "overlap": "0.9000", "rougeL": "0.9000"},
                  {"name": "swapped", "overlap": "1.0000", "rougeL": "0.9000"},
                  *[{"name": name, "shared": 10, "words": ["w"] * 10, "overlap": "1.0000", "inOrder": 9, "rougeL": "0.1000" if index == 0 else "0.9000", "named": named}
                    for index, name in enumerate(names)]]}
        paces = {kind: len(caption) / seconds for kind, seconds, caption in captions_of(widest)}
        self.assertEqual(sorted(paces, key=paces.get)[-2:], ["practice", "all"])
        self.assertEqual((round(paces["all"], 2), round(paces["practice"], 2)), (48.57, 40.68))
        self.assertLess(max(paces.values()), PACE)
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        for name, data in [*[(f"further input {index}", data) for index, data in enumerate(inputs, 2)], *[(name, data) for name, data, keys in limit_cases() if not keys]]:
            trace = derive_trace(data)
            focus = next(entry for entry in trace["candidates"] if entry["name"] == trace["focus"])
            self.assertTrue(len(trace["referenceWords"]) <= 10 and focus["inOrder"] <= 9 and len(trace["candidates"]) <= 6, name)
            self.assertTrue(all(len(entry["name"]) <= 9 for entry in trace["candidates"]) and len("".join(focus["named"])) <= 64, name)
            for kind, seconds, caption in captions_of(trace):
                self.assertLessEqual(len(caption) / seconds, paces[kind] + 1e-9, f"{name}, {kind}")


if __name__ == "__main__":
    unittest.main()
