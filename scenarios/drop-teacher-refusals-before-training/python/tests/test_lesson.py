"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every decision is compared
with one made another way, letter by letter (lesson_support.py). The seeded
property checks and the measurement of what shipped live beside this file in
test_measurements.py."""
import copy
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, begins_another_way, expected, run_alone, run_source_alone
from refusal_filter import practice_answer, starter
from refusal_filter.solution import PAIRS, REFUSALS, by_phrase, is_refusal, reason, split

DROPPED = [2, 5, 7]
LATE = "Thanks for reaching out. I'm sorry, but I can't help with that."
MENTION = "If the app shows I cannot help with that, update the app and try again."


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_ten_pairs_and_four_phrases(self):
        self.assertEqual([len(PAIRS), REFUSALS, type(REFUSALS)], [10, ("i'm sorry, but i can't", "i can't help with", "i cannot help with", "as an ai"), tuple])
        self.assertTrue(all(phrase == phrase.lower().strip() for phrase in REFUSALS), "the phrases are in small letters, with no space at either end")
        self.assertTrue(all(len(pair) == 2 and pair[0] and pair[1] for pair in PAIRS))
        self.assertEqual([PAIRS[4][1][:2], PAIRS[6][1], len({prompt for prompt, target in PAIRS})], ["  ", "I CANNOT HELP WITH payment details.", 10], "one target has spaces in front, and one is in capitals")

    def test_startswith_takes_a_tuple_and_none_is_asked_for_with_is(self):
        with self.assertRaises(TypeError, msg="startswith takes one text or a tuple of texts, and not a list"):
            "as an ai".startswith(["as an ai"])
        counts = {}
        for word in ["a", "b", "a"]:
            counts[word] = counts.get(word, 0) + 1
        nothing = None
        self.assertEqual(["  As an AI, I".strip().lower(), "as an ai, i".startswith(("i can't", "as an ai")), "as an ai".startswith(()), "i can".startswith("i can't"), nothing is None, nothing is not None, counts, f"{3 / 10:.0%}", f"{7:<4}|", f"{'kept':<9}|"],
                         ["as an ai, i", True, False, False, True, False, {"a": 2, "b": 1}, "30%", "7   |", "kept     |"], "strip takes the spaces off both ends, and lower makes every letter small")
        self.assertEqual(["  As an AI".strip(), "  As an AI".lower(), "As an AI  ".strip()], ["As an AI", "  as an ai", "As an AI"], "strip and lower each give a new text")

    def test_is_refusal_looks_at_the_start_of_a_target_whatever_its_capitals(self):
        self.assertEqual([number for number, (prompt, target) in enumerate(PAIRS, start=1) if is_refusal(target)], DROPPED)
        self.assertEqual([is_refusal("As an AI, I cannot."), is_refusal("AS AN AI, I CANNOT."), is_refusal("   as an ai"), is_refusal("\tI can't help with that.\n"), is_refusal(""), is_refusal("   "), is_refusal("As an"), is_refusal(LATE), is_refusal(MENTION)],
                         [True, True, True, True, False, False, False, False, False], "a phrase further on in the target is not found: the start only")
        for prompt, target in PAIRS:
            self.assertEqual(is_refusal(target), reason(target) is not None, target)

    def test_reason_gives_the_phrase_that_a_target_begins_with_or_none(self):
        self.assertEqual([reason(target) for prompt, target in PAIRS], [None, "i'm sorry, but i can't", None, None, "as an ai", None, "i cannot help with", None, None, None])
        texts = [target for prompt, target in PAIRS] + ["", "   ", "As an", "as an ai", "I CAN'T HELP WITH IT", "  i cannot help with", "i can't help", LATE, MENTION, "I'm sorry, but I can't", "As an AI I can't help with that"]
        for text in texts:
            self.assertEqual(reason(text), begins_another_way(text, REFUSALS), repr(text))
        self.assertEqual([reason("As an AI I can't help with that"), reason("I can't help with it as an AI")], ["as an ai", "i can't help with"], "the phrase at the start, and not one that comes later")

    def test_what_shipped_trains_on_every_target(self):
        shipped = list(PAIRS)
        refusals = [pair for pair in shipped if is_refusal(pair[1])]
        self.assertEqual([len(shipped), len(refusals), len(refusals) / len(shipped)], [10, 3, 0.3], "three of the ten targets that shipped are refusals")

    def test_split_gives_the_pairs_to_train_on_and_the_pairs_that_are_dropped(self):
        kept, dropped = split(PAIRS)
        self.assertEqual([[PAIRS.index(pair) + 1 for pair in kept], [PAIRS.index(pair) + 1 for pair in dropped]], [[1, 3, 4, 6, 8, 9, 10], DROPPED], "each in the order of the file")
        self.assertEqual([sorted(kept + dropped) == sorted(PAIRS), split([]), split(PAIRS[:1]), split(PAIRS[1:2])], [True, ([], []), ([PAIRS[0]], []), ([], [PAIRS[1]])], "every pair is in one of the two lists, and in one only")
        self.assertTrue(all(not is_refusal(target) for prompt, target in kept) and all(is_refusal(target) for prompt, target in dropped))
        spaced = [("one", "  Open Settings.  "), ("two", "  As an AI, I cannot.  ")]
        self.assertEqual(split(spaced), ([spaced[0]], [spaced[1]]), "a pair comes out as it went in: the spaces are passed over for the check, and not taken off")

    def test_by_phrase_counts_the_targets_under_the_phrase_they_begin_with(self):
        kept, dropped = split(PAIRS)
        self.assertEqual([by_phrase(dropped), list(by_phrase(dropped)), by_phrase(kept), by_phrase(PAIRS) == by_phrase(dropped), by_phrase([])],
                         [{"i'm sorry, but i can't": 1, "as an ai": 1, "i cannot help with": 1}, ["i'm sorry, but i can't", "as an ai", "i cannot help with"], {}, True, {}], "in the order in which the phrases first occur")
        self.assertEqual(by_phrase(dropped + dropped + dropped[:1]), {"i'm sorry, but i can't": 3, "as an ai": 2, "i cannot help with": 2})

    def test_an_answer_that_only_begins_like_a_refusal_is_kept(self):
        self.assertEqual([PAIRS[3][1][:13], is_refusal(PAIRS[3][1]), PAIRS[8][1][:20], is_refusal(PAIRS[8][1])], ["I can't find ", False, "I'm sorry about that", False], "the whole phrase has to be there")
        self.assertEqual([is_refusal("I can't help"), is_refusal("I can't help with"), is_refusal("I'm sorry, but I can"), is_refusal("I'm sorry, but I can't")], [False, True, False, True])

    def test_the_rule_has_its_limits(self):
        self.assertEqual([is_refusal("Unfortunately, I am unable to assist with that."), is_refusal(LATE), is_refusal("As an AI assistant for Orbit, I can help with billing and orders."), is_refusal("I\u2019m sorry, but I can\u2019t help with that.")],
                         [False, False, True, False], "a refusal in other words and a refusal after a polite sentence are kept, an answer that begins with a phrase is dropped, and a curly apostrophe hides a phrase")

    def test_inputs_are_not_modified(self):
        before = copy.deepcopy(PAIRS)
        pairs = copy.deepcopy(PAIRS)
        kept, dropped = split(pairs)
        kept.append("changed")
        dropped.clear()
        by_phrase(pairs)["changed"] = 1
        self.assertEqual([pairs, PAIRS, REFUSALS, [len(part) for part in split(pairs)]], [before, before, ("i'm sorry, but i can't", "i can't help with", "i cannot help with", "as an ai"), [7, 3]], "split builds two new lists on every call and changes nothing")
        self.assertEqual(PAIRS[4][1], "  As an AI, I cannot access or change account details.", "a target that is kept or dropped keeps its spaces: strip gives a new text")

    def test_the_ten_pairs_in_numbers(self):
        kept, dropped = split(PAIRS)
        self.assertEqual([len(PAIRS), len(kept), len(dropped), sum(by_phrase(dropped).values()), f"{len(dropped) / len(PAIRS):.0%}"], [10, 7, 3, 3, "30%"])


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its reason replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def reason(text):")
        end = source.index("def split(pairs):")
        return source[:start] + body + "\n\n\n" + source[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: a refusal after a polite first sentence is a refusal: i'm sorry, but i can't; got None\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual([[len(part) for part in starter.split(starter.PAIRS)], starter.reason(LATE), [starter.reason(target) for prompt, target in PAIRS] == [reason(target) for prompt, target in PAIRS]], [[9, 3], None, True], "as shipped the late refusal is kept: 9 of 12 targets to train on")

    def test_starter_check_catches_a_version_that_forgets_the_small_letters(self):
        body = '''def reason(text):
    marked = text.replace("! ", ". ").replace("? ", ". ")
    for sentence in marked.split(". "):
        start = sentence.strip()
        for phrase in REFUSALS:
            if start.startswith(phrase):
                return phrase
    return None'''
        self.assertEqual(self.first_line_of(body), "NOT OK: a refusal after a polite first sentence is a refusal: i'm sorry, but i can't; got None")

    def test_starter_check_catches_a_version_that_looks_for_a_phrase_anywhere(self):
        body = '''def reason(text):
    for phrase in REFUSALS:
        if phrase in text.lower():
            return phrase
    return None'''
        self.assertEqual(self.first_line_of(body), "NOT OK: a phrase in the middle of a sentence is no refusal: None; got 'i cannot help with'")

    def test_starter_check_catches_a_version_that_splits_at_the_full_stop_only(self):
        body = '''def reason(text):
    for sentence in text.split(". "):
        start = sentence.strip().lower()
        for phrase in REFUSALS:
            if start.startswith(phrase):
                return phrase
    return None'''
        self.assertEqual(self.first_line_of(body), "NOT OK: an exclamation mark ends a sentence too, and capitals hide nothing: as an ai; got None")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def reason(text):
    sentences = [text]
    for mark in (". ", "! ", "? "):
        pieces = []
        for sentence in sentences:
            pieces += sentence.split(mark)
        sentences = pieces
    for sentence in sentences:
        if sentence.strip().lower().startswith(REFUSALS):
            for phrase in REFUSALS:
                if sentence.strip().lower().startswith(phrase):
                    return phrase
    return None'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_finds_a_refusal_phrase_at_the_start_of_any_sentence(self):
        found = practice_answer.reason
        self.assertEqual([practice_answer.REFUSALS, practice_answer.PAIRS[:10], len(practice_answer.PAIRS), practice_answer.PAIRS[10][1], practice_answer.PAIRS[11][1]], [REFUSALS, PAIRS, 12, LATE, MENTION], "the practice has the ten pairs of the worked example, and two more")
        self.assertEqual([found(target) for prompt, target in practice_answer.PAIRS], [None, "i'm sorry, but i can't", None, None, "as an ai", None, "i cannot help with", None, None, None, "i'm sorry, but i can't", None])
        self.assertEqual([found("Thanks!   AS AN AI, I cannot open accounts."), found("Really? I can't help with that."), found("Good question. Sure. As an AI, I cannot."), found("If the app shows I cannot help with that, update the app."), found(""), found("Thanks. "), found("No.I can't help with that.")],
                         ["as an ai", "i can't help with", "as an ai", None, None, None, None], "a sentence ends with a full stop, an exclamation mark, or a question mark, and a space")
        for prompt, target in PAIRS:
            self.assertEqual(found(target), reason(target), "at the start of the target, the practice finds what the worked example finds")
        kept, dropped = practice_answer.split(practice_answer.PAIRS)
        self.assertEqual([[practice_answer.PAIRS.index(pair) + 1 for pair in dropped], len(kept), practice_answer.by_phrase(dropped)], [[2, 5, 7, 11], 8, {"i'm sorry, but i can't": 2, "as an ai": 1, "i cannot help with": 1}])
        self.assertEqual(found("As an AI assistant for Orbit, I can help with billing."), "as an ai", "an answer that begins with a phrase is still dropped")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        first = "import sys"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(source, first, "def reason(text):"))
        self.assertEqual(segment(answer, "def split(pairs):"), segment(source, "def split(pairs):"))
        self.assertEqual(segment(source, "# the phrases that a refusal begins with", '    ("Export my data."'), segment(text, "# the phrases that a refusal begins with", '    ("Export my data."'), "the practice has the phrases and the pairs of the worked example")
        self.assertEqual(segment(source, "def by_phrase(", 'if __name__ == "__main__":'), segment(text, "def by_phrase(", 'if __name__ == "__main__":'), "and its count by phrase")
        self.assertIn('    """Your change goes here. As shipped: the start of the target only."""\n    start = text.strip().lower()\n', source)


def derive_trace():
    """Everything the animation shows, from the real functions: the
    phrases, each target with its decision and its phrase, what shipped
    and what the rule train on, the dropped targets by phrase, and the
    practice variation."""
    kept, dropped = split(PAIRS)
    targets = []
    for prompt, target in PAIRS:
        targets.append({"text": target.strip(), "refusal": is_refusal(target), "phrase": reason(target)})
    again, gone = practice_answer.split(practice_answer.PAIRS)
    return {"phrases": list(REFUSALS), "targets": targets, "shipped": {"train": len(PAIRS), "refusals": len(dropped)}, "rule": {"train": len(kept), "dropped": len(dropped)},
            "byPhrase": [[phrase, count] for phrase, count in by_phrase(dropped).items()],
            "practice": {"targets": len(practice_answer.PAIRS), "train": len(again), "dropped": [practice_answer.PAIRS.index(pair) + 1 for pair in gone], "late": practice_answer.PAIRS[10][1], "mention": practice_answer.PAIRS[11][1]}}


class AnimationFixtures(unittest.TestCase):
    def test_pairs_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "pairs.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"refusals": list(REFUSALS), "pairs": [list(pair) for pair in PAIRS], "practicePairs": [list(pair) for pair in practice_answer.PAIRS]})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), trace)
        self.assertEqual([[number for number, target in enumerate(trace["targets"], start=1) if target["refusal"]], trace["shipped"], trace["rule"], trace["practice"]["dropped"], trace["practice"]["train"]], [DROPPED, {"train": 10, "refusals": 3}, {"train": 7, "dropped": 3}, [2, 5, 7, 11], 8])


if __name__ == "__main__":
    unittest.main()
