"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: every fitted example is
compared with one built another way, from the end, token by token
(lesson_support.py). The measurement of what shipped on seeded examples lives
beside this file in test_measurements.py."""
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, fit_another_way, run_alone, run_source_alone
from cut_prompt import practice_answer, starter
from cut_prompt.solution import EXAMPLES, LIMIT, cut_right, fit

NAMES = list(EXAMPLES)
PAIRS = list(EXAMPLES.values())
OLD_PROMPT, OLD_ANSWER = EXAMPLES["old address"]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_four_examples_of_a_prompt_and_an_answer(self):
        self.assertEqual([NAMES, [len(prompt) for prompt, answer in PAIRS], [len(answer) for prompt, answer in PAIRS], [answer[-1] for prompt, answer in PAIRS], LIMIT, [len(prompt) + len(answer) <= LIMIT for prompt, answer in PAIRS]],
                         [["wrong invoice", "old address", "logged out", "export"], [4, 15, 11, 4], [7, 6, 9, 16], ["<end>"] * 4, 14, [True, False, False, False]], "one example fits into 14 tokens, and three do not; one prompt is longer than the limit by itself")
        self.assertTrue(all("<end>" not in prompt and answer.count("<end>") == 1 for prompt, answer in PAIRS), "every answer ends with the end marker, and no prompt has one")

    def test_a_slice_from_the_end_takes_the_newest_items_and_minus_zero_takes_them_all(self):
        letters = ["a", "b", "c", "d"]
        self.assertEqual([letters[:2], letters[-2:], letters[-0:], letters[0:], letters[-9:], letters[:9], letters[-1:], letters[:0], (letters + ["e"])[:3], letters, ["x"] * 3, -0 == 0],
                         [["a", "b"], ["c", "d"], letters, letters, letters, letters, ["d"], [], ["a", "b", "c"], ["a", "b", "c", "d"], ["x", "x", "x"], True],
                         "minus zero is zero, so a slice from minus zero on is the whole list; a slice past either end is cut to the list, and two lists added give a new list")
        nothing = None
        kept, whole = 3, 0
        whole += kept == 3
        seen = []
        for name, (prompt, answer) in {"one": (["p"], ["a"])}.items():
            seen.append([name, prompt, answer])
        self.assertEqual([nothing is None, whole, max(0, -3), seen, f"{'answer 0 of 6':<20}|"], [True, 1, 0, [["one", ["p"], ["a"]]], "answer 0 of 6       |"])

    def test_what_shipped_keeps_the_first_tokens_and_cuts_whatever_comes_last(self):
        kept = [cut_right(prompt, answer, LIMIT) for prompt, answer in PAIRS]
        self.assertEqual([[len(tokens) for tokens in kept], [max(0, len(tokens) - len(prompt)) for tokens, (prompt, answer) in zip(kept, PAIRS)], kept[1] == OLD_PROMPT[:14], kept[1][-1], kept[2][11:], kept[3][-1]],
                         [[11, 14, 14, 14], [7, 0, 3, 10], True, "on", ["clear", "the", "saved"], "format"], "the answer of the second example is gone, and those of the third and the fourth stop in the middle, with no end marker")
        for prompt, answer in PAIRS:
            for limit in range(0, 22):
                self.assertEqual(cut_right(prompt, answer, limit), (prompt + answer)[:limit])
        self.assertEqual([cut_right(["a"] * 20, ["x"] * 5, 14).count("x"), cut_right([], ["x"] * 20, 14) == ["x"] * 14], [0, True], "a prompt that fills the room by itself leaves no token of the answer")

    def test_fit_keeps_the_answer_whole_after_the_end_of_the_prompt(self):
        fitted = [fit(prompt, answer, LIMIT) for prompt, answer in PAIRS]
        self.assertEqual([None if tokens is None else len(tokens) for tokens in fitted], [11, 14, 14, None])
        self.assertEqual([fitted[1][:8], fitted[1][8:], fitted[2][:5], fitted[2][5:] == PAIRS[2][1]], [["invoice", "still", "has", "the", "old", "address", "on", "it"], OLD_ANSWER, ["few", "minutes", "since", "the", "update"], True],
                         "the newest 8 tokens of the prompt stand before the whole answer")
        for prompt, answer in PAIRS:
            for limit in range(1, 24):
                tokens = fit(prompt, answer, limit)
                self.assertEqual(tokens, fit_another_way(prompt, answer, limit), limit)
                if tokens is not None:
                    self.assertTrue(len(tokens) <= limit and tokens[-len(answer):] == answer and tokens[:-len(answer)] == prompt[len(prompt) - (len(tokens) - len(answer)):])
                    self.assertEqual(tokens, (prompt + answer)[-limit:], "an example that is kept is the last tokens of prompt and answer, where what shipped kept the first")

    def test_fit_drops_an_example_whose_answer_leaves_no_room_for_any_prompt(self):
        self.assertEqual([fit(["a", "b"], ["x"] * 14, 14), fit(["a", "b"], ["x"] * 15, 14), fit(["a", "b"], ["x"] * 13, 14), fit(PAIRS[3][0], PAIRS[3][1], LIMIT), fit([], ["x"], 14)],
                         [None, None, ["b"] + ["x"] * 13, None, ["x"]], "with no room left, the example is dropped; a slice from minus zero would have kept the whole prompt, 16 tokens where 14 fit")
        self.assertEqual((["a", "b"][-0:] + ["x"] * 14)[:3], ["a", "b", "x"], "this is what the function would build without its test for no room")

    def test_an_example_that_fits_stays_as_it_is(self):
        prompt, answer = PAIRS[0]
        self.assertEqual([fit(prompt, answer, LIMIT), fit(prompt, answer, 11), fit(prompt, answer, 100), fit(["a", "b"], ["c"], LIMIT), cut_right(prompt, answer, LIMIT)], [prompt + answer] * 3 + [["a", "b", "c"], prompt + answer])
        fitted = fit(OLD_PROMPT, OLD_ANSWER, LIMIT)
        self.assertEqual(fit(fitted[:8], OLD_ANSWER, LIMIT), fitted, "fitting a second time changes nothing")

    def test_as_shipped_one_example_has_its_whole_answer_and_by_the_rule_three(self):
        shipped = [max(0, len(cut_right(prompt, answer, LIMIT)) - len(prompt)) == len(answer) for prompt, answer in PAIRS]
        ruled = [fit(prompt, answer, LIMIT) is not None for prompt, answer in PAIRS]
        self.assertEqual([shipped, ruled, sum(shipped), sum(ruled), ruled.count(False)], [[True, False, False, False], [True, True, True, False], 1, 3, 1])
        self.assertEqual([len(fit(prompt, answer, LIMIT)) - len(answer) for prompt, answer in PAIRS[:3]], [4, 8, 5], "by the rule the prompts keep 4 of 4, 8 of 15, and 5 of 11 tokens")

    def test_the_rule_cuts_the_oldest_tokens_and_what_shipped_cuts_the_newest(self):
        fitted = fit(OLD_PROMPT, OLD_ANSWER, LIMIT)
        self.assertEqual([OLD_PROMPT[:7], OLD_PROMPT[7:] == fitted[:8], len(OLD_PROMPT) - 8], [["i", "moved", "house", "last", "month", "and", "the"], True, 7],
                         "the first seven tokens of the prompt are cut: what was said first")
        cut = cut_right(PAIRS[2][0], PAIRS[2][1], LIMIT)
        self.assertEqual([cut[-3:], "<end>" in cut, PAIRS[2][1][3:]], [["clear", "the", "saved"], False, ["session", "and", "sign", "in", "again", "<end>"]], "as shipped the model is shown an answer that stops after three words")

    def test_the_table_in_the_output_is_the_one_made_another_way(self):
        lines = expected("expected-output.txt").splitlines()
        self.assertEqual([lines[0], lines[2].split(), len(lines), lines[-1]], ["4 examples, and room for 14 tokens in each", ["example", "prompt", "answer", "as", "shipped", "by", "the", "rule"], 12, "OK"])
        for row, (name, (prompt, answer)) in zip(lines[3:7], EXAMPLES.items()):
            kept = len([token for token in (prompt + answer)[:LIMIT][len(prompt):]])
            other = fit_another_way(prompt, answer, LIMIT)
            now = "dropped" if other is None else f"answer {len(answer)} of {len(answer)}, prompt {len(other) - len(answer)} of {len(prompt)}"
            self.assertEqual(row, f"{name:<15}{len(prompt):<8}{len(answer):<8}{f'answer {kept} of {len(answer)}':<20}{now}")
        self.assertEqual(lines[8:10], ["as shipped: examples with their whole answer: 1 of 4", "by the rule: examples with their whole answer: 3 of 4; dropped: 1"])

    def test_the_rule_has_its_limits(self):
        self.assertEqual(fit(["a", "b", "c"], ["x"] * 13, LIMIT), ["c"] + ["x"] * 13, "a prompt may be cut to its last token: the answer is whole, and the question is all but gone")
        self.assertEqual(fit(OLD_PROMPT, OLD_ANSWER, LIMIT)[:2], ["invoice", "still"], "the cut falls in the middle of a sentence, wherever the count of tokens puts it")
        self.assertEqual(fit(PAIRS[3][0], PAIRS[3][1], LIMIT), None, "an answer that is too long is dropped whole, so the model never sees a long answer")

    def test_inputs_are_not_modified(self):
        before = {name: (list(prompt), list(answer)) for name, (prompt, answer) in EXAMPLES.items()}
        for prompt, answer in PAIRS:
            first = cut_right(prompt, answer, LIMIT)
            second = fit(prompt, answer, LIMIT)
            first.append("more")
            if second is not None:
                second.append("more")
        self.assertEqual([EXAMPLES, len(before)], [before, 4], "both functions give a new list, and changing it does not change the example")


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its fit replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def fit(prompt, answer, limit, least):")
        end = source.index('if __name__ == "__main__":')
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
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: a prompt cut to 4 tokens is under the least of 6; got 14 tokens\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual([starter.fit(prompt, answer, starter.LIMIT, starter.LEAST) == fit(prompt, answer, LIMIT) for prompt, answer in starter.EXAMPLES.values()], [True] * 4, "as shipped it is the fit of the worked example, which keeps a prompt of five tokens")

    def test_starter_check_catches_a_version_that_drops_every_short_prompt(self):
        body = '''def fit(prompt, answer, limit, least):
    room = limit - len(answer)
    if room < 1:
        return None
    kept = prompt[-room:]
    if len(kept) < least:
        return None
    return kept + answer'''
        self.assertEqual(self.first_line_of(body), "NOT OK: a short prompt that fits whole is kept: 12 tokens; got None")

    def test_starter_check_catches_a_version_that_looks_at_the_room_and_not_at_the_prompt(self):
        body = '''def fit(prompt, answer, limit, least):
    room = limit - len(answer)
    if room < least:
        return None
    return prompt[-room:] + answer'''
        self.assertEqual(self.first_line_of(body), "NOT OK: a short prompt that fits whole is kept: 12 tokens; got None")

    def test_starter_check_catches_a_version_that_drops_a_prompt_cut_to_exactly_the_least(self):
        body = '''def fit(prompt, answer, limit, least):
    room = limit - len(answer)
    if room < 1:
        return None
    kept = prompt[-room:]
    if len(kept) <= least and len(kept) < len(prompt):
        return None
    return kept + answer'''
        self.assertEqual(self.first_line_of(body), "NOT OK: a prompt cut to exactly the least is kept: 14 tokens; got None")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def fit(prompt, answer, limit, least):
    room = limit - len(answer)
    if room < 1:
        return None
    if len(prompt) > room and room < least:
        return None
    return prompt[-room:] + answer'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_drops_an_example_whose_prompt_would_be_cut_under_the_least(self):
        rule = practice_answer.fit
        pairs = list(practice_answer.EXAMPLES.values())
        self.assertEqual([[None if tokens is None else len(tokens) for tokens in (rule(prompt, answer, practice_answer.LIMIT, practice_answer.LEAST) for prompt, answer in pairs)], practice_answer.EXAMPLES == EXAMPLES, starter.EXAMPLES == EXAMPLES, practice_answer.LIMIT, practice_answer.LEAST],
                         [[11, 14, None, None], True, True, 14, 6], "2 of 4 examples are kept: the prompt of logged out would be cut to 5 tokens")
        letters = ["a", "b", "c", "d", "e", "f", "g", "h"]
        self.assertEqual([rule(letters, ["x"] * 10, 14, 6), rule(["a", "b"], ["x"] * 10, 14, 6), rule(letters, ["x"] * 8, 14, 6) == letters[2:] + ["x"] * 8, rule(letters, ["x"] * 9, 14, 6), rule(letters, ["x"] * 14, 14, 0), rule(letters, ["x"] * 13, 14, 1)],
                         [None, ["a", "b"] + ["x"] * 10, True, None, None, ["h"] + ["x"] * 13])
        for prompt, answer in pairs + [(letters, ["x"] * 3), (letters[:3], ["x"] * 12)]:
            for least in (0, 1, 3, 6, 9):
                for limit in (8, 14, 20):
                    self.assertEqual(rule(prompt, answer, limit, least), fit_another_way(prompt, answer, limit, least), (limit, least))
            self.assertEqual(rule(prompt, answer, LIMIT, 1), fit(prompt, answer, LIMIT), "with a least of one token it is the rule of the worked example")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(file_text, start, end=None):
            return file_text[file_text.index(start):file_text.index(end) if end else None]

        first = "import sys"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(source, first, "def fit(prompt, answer, limit, least):"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(source, 'if __name__ == "__main__":'))
        self.assertIn("    room = limit - len(answer)\n    if room < 1:\n        return None\n    return prompt[-room:] + answer\n", source)


def derive_trace():
    """Everything the animation shows, from the real functions: each example
    with its prompt and its answer, how many tokens of the answer are kept as
    shipped, how many of the prompt are kept by the rule or None when the
    example is dropped, the totals, and the practice variation."""
    rows = []
    for name, (prompt, answer) in EXAMPLES.items():
        ruled = fit(prompt, answer, LIMIT)
        rows.append({"name": name, "prompt": prompt, "answer": answer, "answerKept": max(0, len(cut_right(prompt, answer, LIMIT)) - len(prompt)), "promptKept": None if ruled is None else len(ruled) - len(answer)})
    practice = []
    for name, (prompt, answer) in practice_answer.EXAMPLES.items():
        tokens = practice_answer.fit(prompt, answer, practice_answer.LIMIT, practice_answer.LEAST)
        practice.append([name, None if tokens is None else len(tokens) - len(answer)])
    return {"limit": LIMIT, "rows": rows, "wholeShipped": sum(1 for row in rows if row["answerKept"] == len(row["answer"])), "wholeRuled": sum(1 for row in rows if row["promptKept"] is not None),
            "dropped": sum(1 for row in rows if row["promptKept"] is None), "practice": {"least": practice_answer.LEAST, "rows": practice, "kept": sum(1 for name, kept in practice if kept is not None)}}


class AnimationFixtures(unittest.TestCase):
    def test_examples_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "examples.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"examples": [[name, prompt, answer] for name, (prompt, answer) in EXAMPLES.items()], "limit": LIMIT, "practice": {"least": practice_answer.LEAST}})

    def test_expected_trace_is_what_the_solution_does(self):
        trace = derive_trace()
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), trace)
        self.assertEqual([[row["name"] for row in trace["rows"]], [row["answerKept"] for row in trace["rows"]], [row["promptKept"] for row in trace["rows"]], trace["wholeShipped"], trace["wholeRuled"], trace["dropped"], trace["practice"]],
                         [NAMES, [7, 0, 3, 10], [4, 8, 5, None], 1, 3, 1, {"least": 6, "rows": [["wrong invoice", 4], ["old address", 8], ["logged out", None], ["export", None]], "kept": 2}])


if __name__ == "__main__":
    unittest.main()
