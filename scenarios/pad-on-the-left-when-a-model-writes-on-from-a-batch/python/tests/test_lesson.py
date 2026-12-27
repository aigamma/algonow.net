"""Checks of the worked example and the practice variation.

The lesson files are run alone, the way a learner would run them, and what
they print is compared with the fixtures byte for byte. The functions are
checked on the prompts of the lesson and on small inputs made for one
purpose each. The same functions on 200 seeded prompts for a small
stand-in model are measured in test_measurements.py."""
import contextlib
import io
import json
import random
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, run_alone, run_source_alone
from trace_support import derive_trace
from left_pad import practice_answer, starter
from left_pad.solution import END, LIMIT, NEXT, PAD, PROMPTS, alone, generate, next_token, pad, same, show

ALONE = [["five", "days"], ["are", "sent", "by", "mail"], ["weeks"]]


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_three_prompts_of_different_lengths_and_a_table_for_a_model(self):
        chains = []
        for start in ("refunds", "exports", "trials"):
            chain, token = [start], NEXT[start]
            while token != END:
                chain.append(token)
                token = NEXT[token]
            chains.append(" ".join(chain))
        self.assertEqual([PROMPTS, [len(prompt) for prompt in PROMPTS], PAD, END, LIMIT, chains, len(NEXT), PAD in NEXT, END in NEXT, sorted(set(NEXT.values()) - set(NEXT))],
                         [[["refunds", "take"], ["exports"], ["trials", "last", "two"]], [2, 1, 3], "<pad>", "<end>", 6, ["refunds take five days", "exports are sent by mail", "trials last two weeks"], 13, False, False, ["<end>"]],
                         "three prompts of 2, 1, and 3 tokens, and a table that knows three sentences word by word; it has no entry for a pad")

    def test_the_python_constructs_do_what_the_page_says(self):
        row = ["a", "b"]
        copy = list(row)
        copy.append("c")
        counted = []
        for step in range(5):
            if step == 2:
                break
            counted.append(step)
        self.assertEqual([[PAD] * 2, [PAD] * 0, [PAD] * -1, [PAD] * 2 + row, row + [PAD], row, copy, " ".join([]), " ".join([]) or "nothing", " ".join(["a"]) or "nothing", f"{'a b':<6}|", {"a": 1}.get("b", END), row[-1], counted,
                          max(0, 3), ["a", "b", "c"][-2:], ["a"][-2:], ["a", "b", "c"][:2]],
                         [["<pad>", "<pad>"], [], [], ["<pad>", "<pad>", "a", "b"], ["a", "b", "<pad>"], ["a", "b"], ["a", "b", "c"], "", "nothing", "a", "a b   |", "<end>", "b", [0, 1], 3, ["b", "c"], ["a"], ["a", "b"]],
                         "a list times a number repeats it, and times 0 or less it is empty; + joins two lists into a new one; list makes a copy; an empty text counts as false, so or gives the word after it; "
                         "break leaves a loop; an index of -1 is the last item, and a slice from -2 is the last two")

    def test_next_token_follows_the_last_token_and_ends_after_one_it_never_saw(self):
        self.assertEqual([next_token(["refunds"]), next_token(["exports", "refunds"]), next_token(["trials", "last", "two"]), next_token(["days"]), next_token(["refunds", PAD]), next_token([PAD]), next_token(["zebra"]), next_token([END])],
                         ["take", "take", "weeks", END, END, END, END, END],
                         "only the last token of a row counts; after a pad, or any token that the table does not have, the stand-in ends the answer")

    def test_pad_brings_every_row_to_the_width_of_the_longest(self):
        left, right = pad(PROMPTS, "left"), pad(PROMPTS, "right")
        rows = [["a"], ["b", "c"], []]
        self.assertEqual([left, right, [len(row) for row in left + right], pad(rows, "left"), pad(rows, "right"), rows, pad([["a", "b"]], "left"), pad([["a", "b"]], "right"), pad([], "left"), pad([[], []], "right"),
                          pad(PROMPTS, "left")[2] is PROMPTS[2], pad([["a"], ["b", "c"]], "right")[0][-1], pad([["a"], ["b", "c"]], "left")[0][-1]],
                         [[[PAD, "refunds", "take"], [PAD, PAD, "exports"], ["trials", "last", "two"]], [["refunds", "take", PAD], ["exports", PAD, PAD], ["trials", "last", "two"]], [3] * 6,
                          [[PAD, "a"], ["b", "c"], [PAD, PAD]], [["a", PAD], ["b", "c"], [PAD, PAD]], [["a"], ["b", "c"], []], [["a", "b"]], [["a", "b"]], [], [[], []], False, PAD, "a"],
                         "every row gets the pads that it lacks to the width of the longest; with the pads on the left a row ends with its own last token, and with the pads on the right a shorter row ends with a pad")

    def test_generate_writes_on_from_the_right_end_of_every_row(self):
        seen = []

        def looping(row):
            seen.append(list(row))
            return "x"

        asked = []

        def once(row):
            asked.append(len(row))
            return END if len(asked) == 1 else "x"

        def padding(row):
            return PAD

        self.assertEqual([generate(once, [["a"]], 3), asked, generate(padding, [["a"]], 2)], [[[]], [1], [[PAD, PAD]]],
                         "after the end token the model is not asked again for that row; and a pad that a model writes is a token like any other, which does not end the row")
        self.assertEqual([generate(next_token, [["refunds"]], LIMIT), generate(next_token, [["exports"], ["trials", "last"]], LIMIT), generate(next_token, [["exports"]], 2), generate(next_token, [["exports"]], 0), generate(next_token, [], LIMIT),
                          generate(next_token, [["days"], ["zebra"], [PAD]], LIMIT), generate(looping, [["a"]], 3), seen, generate(next_token, [["exports"]], 99)],
                         [[["take", "five", "days"]], [["are", "sent", "by", "mail"], ["two", "weeks"]], [["are", "sent"]], [[]], [], [[], [], []], [["x", "x", "x"]], [["a"], ["a", "x"], ["a", "x", "x"]], [["are", "sent", "by", "mail"]]],
                         "the model is asked with the row as it has grown so far; the end token ends a row and is not part of its answer; the limit ends a row that does not end")

    def test_as_shipped_only_the_longest_prompt_of_the_batch_gets_its_answer(self):
        rows = pad(PROMPTS, "right")
        shipped = generate(next_token, rows, LIMIT)
        self.assertEqual([shipped, same(shipped, ALONE), [row[-1] for row in rows], [next_token(row) for row in rows]], [[[], [], ["weeks"]], 1, [PAD, PAD, "two"], [END, END, "weeks"]],
                         "with the pads on the right two of the three rows end with a pad, and the stand-in ends their answers at once: one answer of three is what the prompt gets alone")

    def test_with_the_pads_on_the_left_every_prompt_gets_what_it_gets_alone(self):
        ruled = generate(next_token, pad(PROMPTS, "left"), LIMIT)
        self.assertEqual([alone(next_token, PROMPTS, LIMIT), ruled, same(ruled, ALONE), [row[-1] for row in pad(PROMPTS, "left")]], [ALONE, ALONE, 3, ["take", "exports", "two"]],
                         "with the pads on the left every row ends with the last token of its prompt, and gets what it gets alone")
        # For seeded batches of prompts from the three sentences: the left side always gives the answers that the prompts get alone,
        # and the right side gives them for the rows that end with no pad, and nothing for the others.
        rng = random.Random(1471)
        sentences = [["refunds", "take", "five", "days"], ["exports", "are", "sent", "by", "mail"], ["trials", "last", "two", "weeks"]]
        for round_ in range(300):
            batch = []
            for _ in range(1 + int(rng.random() * 5)):
                sentence = sentences[int(rng.random() * 3)]
                batch.append(sentence[:1 + int(rng.random() * (len(sentence) - 1))])
            wanted = alone(next_token, batch, LIMIT)
            width = max(len(prompt) for prompt in batch)
            self.assertEqual([generate(next_token, pad(batch, "left"), LIMIT), generate(next_token, pad(batch, "right"), LIMIT)], [wanted, [wanted[place] if len(batch[place]) == width else [] for place in range(len(batch))]], f"round {round_}")

    def test_same_counts_the_answers_that_are_what_was_wanted_and_show_prints_a_batch(self):
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            show([["a", PAD], ["b", "c"]], [[], ["d", "e"]])
        self.assertEqual([same([], []), same([["a"], []], [["a"], []]), same([["a"], ["b"]], [["a"], ["c"]]), same([[], ["b"]], [["a"], ["b", "c"]]), same([["a", "b"]], [["b", "a"]]), out.getvalue()],
                         [0, 2, 1, 0, 0, "  a <pad>                gives nothing\n  b c                    gives d e\n"],
                         "an answer counts when it is the wanted one token for token; a row is printed in 22 places, and an empty answer as the word nothing")

    def test_inputs_are_not_modified(self):
        prompts, table = [list(prompt) for prompt in PROMPTS], dict(NEXT)
        rows = pad(PROMPTS, "right")
        kept = [list(row) for row in rows]
        generate(next_token, rows, LIMIT)
        generate(next_token, pad(PROMPTS, "left"), LIMIT)
        alone(next_token, PROMPTS, LIMIT)
        self.assertEqual([PROMPTS, NEXT, rows], [prompts, table, kept], "generate grows a copy of every row, and leaves the batch as it was")


class PracticeVariation(unittest.TestCase):
    # The answer of the practice variation, as text: each wrong version below is this text with one part changed.
    ANSWER = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8").split("# --- answer begins ---\n")[1].split("# --- answer ends ---")[0].rstrip()

    def edited_starter(self, body):
        """The starter with its fit replaced by `body`."""
        source = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = source.index("def fit(row, width):")
        end = source.index('if __name__ == "__main__":')
        return source[:start] + body + "\n\n\n" + source[end:]

    def first_line_of(self, body):
        self.assertNotEqual(body, self.ANSWER)
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"),
                         "NOT OK: a prompt of 3 tokens cut to 2 gives ['refunds', 'take']; the model writes on from the end of a row, so the last tokens are the ones to keep\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        module = starter
        cut = [module.fit(prompt, module.WIDTH) for prompt in module.PROMPTS]
        answers = module.generate(module.next_token, module.pad(cut, "left"), module.LIMIT)
        self.assertEqual([cut, answers, module.alone(module.next_token, module.PROMPTS, module.LIMIT)],
                         [[["refunds", "take"], ["exports", "are"], ["trials"]], [["five", "days"], ["sent", "by", "mail"], ["last", "two", "weeks"]], [["days"], ["sent", "by", "mail"], ["last", "two", "weeks"]]],
                         "as shipped the long prompt loses its last token, and the model writes the word that the prompt already had: five days, where the whole prompt gets days")

    def test_starter_check_catches_a_version_that_drops_the_first_token_of_every_prompt(self):
        self.assertEqual(self.first_line_of(self.ANSWER.replace("    return row[-width:]", "    return row[1:]")), "NOT OK: a prompt that fits is not to be cut")

    def test_starter_check_catches_a_version_that_cuts_the_list_it_is_given(self):
        body = self.ANSWER.replace("    return row[-width:]", "    while len(row) > width:\n        del row[0]\n    return row")
        self.assertEqual(self.first_line_of(body), "NOT OK: fit changed the prompt it was given; return a new list")

    def test_starter_check_catches_a_version_that_keeps_the_wrong_tokens(self):
        self.assertEqual(self.first_line_of(self.ANSWER.replace("    return row[-width:]", "    return row[width:]")),
                         "NOT OK: a prompt of 3 tokens cut to 2 gives ['five']; the model writes on from the end of a row, so the last tokens are the ones to keep")
        self.assertEqual(self.first_line_of(self.ANSWER.replace("    return row[-width:]", "    return list(reversed(row))[:width]")),
                         "NOT OK: a prompt of 3 tokens cut to 2 gives ['five', 'take']; the model writes on from the end of a row, so the last tokens are the ones to keep")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def fit(row, width):
    kept = []
    for place in range(len(row)):
        if place >= len(row) - width:
            kept.append(row[place])
    return kept'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"), "a loop that keeps the tokens from the place where the last width of them begin")

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_keeps_the_last_tokens_of_a_prompt_that_is_too_long(self):
        module = practice_answer
        long = ["a", "b", "c", "d"]
        cut = [module.fit(prompt, module.WIDTH) for prompt in module.PROMPTS]
        answers = module.generate(module.next_token, module.pad(cut, "left"), module.LIMIT)
        full = module.alone(module.next_token, module.PROMPTS, module.LIMIT)
        self.assertEqual([module.fit(long, 1), module.fit(long, 2), module.fit(long, 3), module.fit(long, 4), module.fit(long, 9), module.fit([], 2), long, module.fit(long, 4) is long, cut, module.pad(cut, "left"), answers, full,
                          module.same(answers, full), module.PROMPTS, module.WIDTH],
                         [["d"], ["c", "d"], ["b", "c", "d"], ["a", "b", "c", "d"], ["a", "b", "c", "d"], [], ["a", "b", "c", "d"], False, [["take", "five"], ["exports", "are"], ["trials"]],
                          [["take", "five"], ["exports", "are"], [PAD, "trials"]], [["days"], ["sent", "by", "mail"], ["last", "two", "weeks"]], [["days"], ["sent", "by", "mail"], ["last", "two", "weeks"]], 3,
                          [["refunds", "take", "five"], ["exports", "are"], ["trials"]], 2],
                         "the last tokens are kept, a prompt that fits comes back whole as a new list, and all three prompts get what the whole prompt gets alone")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        def outside(name, start_mark, end_mark):
            source = (PACKAGE / name).read_text(encoding="utf-8")
            body = source.split('"""', 2)[2]
            return body[:body.index(start_mark)], body[body.index(end_mark) + len(end_mark):]

        before_answer, after_answer = outside("practice_answer.py", "# --- answer begins ---\n", "# --- answer ends ---\n")
        before_starter, after_starter = outside("starter.py", "def fit(row, width):", "    return row[:width]\n")
        self.assertEqual([before_answer, after_answer], [before_starter, after_starter])
        worked = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        for name in ("next_token", "pad", "generate", "alone", "same", "show"):
            body = worked[worked.index(f"def {name}("):]
            body = body[:body.index("\n\n\n")]
            self.assertIn(body, before_starter, f"{name} of the practice file is {name} of the worked example")


class Fixtures(unittest.TestCase):
    def test_batch_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "batch.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"pad": PAD, "end": END, "limit": LIMIT, "next": NEXT, "prompts": PROMPTS, "practice": {"prompts": starter.PROMPTS, "width": starter.WIDTH}})
        self.assertEqual([starter.PROMPTS, starter.WIDTH, starter.NEXT, starter.LIMIT, starter.PAD, starter.END], [practice_answer.PROMPTS, practice_answer.WIDTH, NEXT, LIMIT, PAD, END], "the practice files have the table of the worked example")

    def test_expected_trace_is_what_the_solution_does(self):
        trace = json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8"))
        self.assertEqual(trace, json.loads(json.dumps(derive_trace())))
        self.assertEqual([trace["width"], trace["alone"], trace["right"]["same"], trace["left"]["same"], trace["right"]["answers"], trace["left"]["rows"][1], trace["practice"]["shipped"]["same"], trace["practice"]["answer"]["same"],
                          trace["practice"]["shipped"]["rows"][0], trace["practice"]["answer"]["rows"][0]],
                         [3, ALONE, 1, 3, [[], [], ["weeks"]], [PAD, PAD, "exports"], 2, 3, ["refunds", "take"], ["take", "five"]])


if __name__ == "__main__":
    unittest.main()
