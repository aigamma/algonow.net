"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: the labels of every cached
run are compared with the labels of the same run with no cache at all
(lesson_support.py). The seeded property checks and the measurement of what
shipped live beside this file in test_measurements.py."""
import copy
import json
import unittest

from lesson_support import FIXTURES, PACKAGE, expected, run_alone, run_source_alone, without_a_cache
from label_cache import practice_answer
from label_cache.solution import NEW, OLD, PROMPTS, RUNS, key_complete, key_shipped, label_all, stale, teacher

V1 = ["billing", "billing", "outage", "outage", "account", "billing", "outage", "billing", "outage", "billing", "account", "outage"]
V2 = ["refund", "billing", "outage", "account", "account", "refund", "outage", "billing", "account", "refund", "account", "outage"]


def run(model, instruction, cache, make_key, prompts=PROMPTS):
    """One labeling run; returns the labels and the number of calls it made."""
    calls = []
    labels = label_all(prompts, model, instruction, cache, make_key, calls)
    return labels, len(calls)


class WorkedExample(unittest.TestCase):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))

    def test_the_lesson_input_is_twelve_prompts_two_teachers_and_two_instructions(self):
        self.assertEqual(len(PROMPTS), 12)
        self.assertEqual(len(set(PROMPTS)), 12, "no prompt is there twice")
        self.assertEqual([sum(1 for prompt in PROMPTS if word in prompt) for word in ("refund", "log in")], [3, 2])
        self.assertEqual(NEW, OLD.replace("billing, ", "billing, refund, "), "the new instruction has one class more: refund")
        self.assertEqual(RUNS, [("teacher-v1", OLD), ("teacher-v1", OLD), ("teacher-v2", NEW), ("teacher-v2", NEW)])

    def test_a_tuple_can_be_a_key_and_a_function_can_be_handed_on(self):
        cache = {}
        cache[("teacher-v1", OLD, "where is my refund")] = "billing"
        self.assertIn(("teacher-v1", OLD, "where is my refund"), cache, "an equal tuple finds the entry, though it is another object")
        self.assertNotIn(("teacher-v2", OLD, "where is my refund"), cache, "one part that differs is another key")
        self.assertNotIn("where is my refund", cache, "in looks at the keys, and the key is the whole tuple")
        with self.assertRaises(TypeError):
            cache[["teacher-v1", OLD, "where is my refund"]] = "billing"
        make_key = key_complete
        self.assertIs(make_key, key_complete)
        self.assertEqual(make_key("m", "i", "p"), ("m", "i", "p"))
        self.assertEqual(f"{'run':<6}|{12:>5}|{0:>7}|", "run   |   12|      0|")

    def test_the_teacher_answers_by_fixed_rules_and_every_call_is_counted(self):
        calls = []
        self.assertEqual([teacher("teacher-v1", OLD, prompt, calls) for prompt in PROMPTS], V1)
        self.assertEqual(calls, [("teacher-v1", prompt) for prompt in PROMPTS])
        self.assertEqual(without_a_cache(teacher, PROMPTS, "teacher-v2", NEW), V2)
        self.assertEqual([place for place in range(12) if V1[place] != V2[place]], [0, 3, 5, 8, 9])
        self.assertEqual(teacher("teacher-v1", NEW, "where is my refund", []), "refund", "the instruction alone changes this answer")
        self.assertEqual(teacher("teacher-v2", OLD, "where is my refund", []), "billing")
        self.assertEqual(teacher("teacher-v2", OLD, "cannot log in after the update", []), "account", "and the teacher alone changes this one")
        self.assertEqual(teacher("teacher-v1", NEW, "cannot log in after the update", []), "outage")

    def test_the_two_keys(self):
        self.assertEqual(key_shipped("teacher-v1", OLD, "where is my refund"), "where is my refund")
        self.assertEqual(key_shipped("teacher-v2", NEW, "where is my refund"), "where is my refund", "as shipped a new teacher and a new instruction have the old key")
        self.assertEqual(key_complete("teacher-v1", OLD, "where is my refund"), ("teacher-v1", OLD, "where is my refund"))
        keys = {key_complete(model, instruction, prompt) for model in ("teacher-v1", "teacher-v2") for instruction in (OLD, NEW) for prompt in PROMPTS}
        self.assertEqual(len(keys), 48, "with the rule every teacher, instruction, and prompt has a key of its own")
        self.assertEqual(len({key_shipped(model, instruction, prompt) for model, instruction, prompt in keys}), 12)

    def test_a_run_that_is_repeated_makes_no_calls_either_way(self):
        for make_key in (key_shipped, key_complete):
            cache = {}
            first, calls = run("teacher-v1", OLD, cache, make_key)
            self.assertEqual([first, calls, len(cache)], [V1, 12, 12])
            again, calls = run("teacher-v1", OLD, cache, make_key)
            self.assertEqual([again, calls, len(cache)], [V1, 0, 12], "the cache does its work")
            self.assertEqual(set(cache), {make_key("teacher-v1", OLD, prompt) for prompt in PROMPTS}, "the cache is filed under the keys that the function gives for the teacher, the instruction, and the prompt, in that order")
        cache = {}
        labels, calls = run("teacher-v1", OLD, cache, key_complete, [PROMPTS[0], PROMPTS[1], PROMPTS[0]])
        self.assertEqual([labels, calls], [["billing", "billing", "billing"], 2], "a prompt that comes twice in one run is asked once")
        self.assertEqual(label_all([], "teacher-v1", OLD, {}, key_complete, []), [])

    def test_as_shipped_the_new_teacher_is_never_asked(self):
        cache = {}
        run("teacher-v1", OLD, cache, key_shipped)
        labels, calls = run("teacher-v2", NEW, cache, key_shipped)
        self.assertEqual([labels, calls], [V1, 0], "every label is the old teacher's")
        self.assertEqual(stale(labels, "teacher-v2", NEW, PROMPTS), 5)
        self.assertEqual([PROMPTS[place] for place in range(12) if labels[place] != V2[place]],
                         ["refund for a double charge", "cannot log in after the update", "refund the unused seats", "log in loop on the mobile app", "where is my refund"])
        self.assertEqual(len(cache), 12)

    def test_with_the_rule_a_new_teacher_or_a_new_instruction_is_a_miss(self):
        cache = {}
        run("teacher-v1", OLD, cache, key_complete)
        labels, calls = run("teacher-v2", NEW, cache, key_complete)
        self.assertEqual([labels, calls, len(cache)], [V2, 12, 24])
        self.assertEqual(stale(labels, "teacher-v2", NEW, PROMPTS), 0)
        self.assertEqual(run("teacher-v2", NEW, cache, key_complete), (V2, 0), "and the new run is cached in its turn")
        for model, instruction in (("teacher-v1", NEW), ("teacher-v2", OLD)):
            labels, calls = run(model, instruction, cache, key_complete)
            self.assertEqual([labels, calls], [without_a_cache(teacher, PROMPTS, model, instruction), 12], "one part that changes is enough")
        self.assertEqual(len(cache), 48)

    def test_every_run_with_the_rule_gives_the_labels_of_a_run_without_a_cache(self):
        configurations = [("teacher-v1", OLD), ("teacher-v2", NEW), ("teacher-v1", NEW), ("teacher-v2", OLD)]
        for order in (configurations, configurations[::-1], configurations * 2):
            cache, shipped = {}, {}
            wrong = 0
            for model, instruction in order:
                want = without_a_cache(teacher, PROMPTS, model, instruction)
                self.assertEqual(run(model, instruction, cache, key_complete)[0], want, (model, instruction))
                wrong += run(model, instruction, shipped, key_shipped)[0] != want
            self.assertEqual(wrong, len(order) - sum(1 for each in order if each == order[0]), "as shipped only the runs of the first configuration are right")

    def test_going_back_to_the_old_teacher_costs_nothing_with_the_rule(self):
        cache = {}
        first, _ = run("teacher-v1", OLD, cache, key_complete)
        run("teacher-v2", NEW, cache, key_complete)
        back, calls = run("teacher-v1", OLD, cache, key_complete)
        self.assertEqual([back, calls], [first, 0], "both sets of labels are in the cache, side by side")

    def test_only_prompts_that_are_new_are_asked(self):
        more = PROMPTS + ["the export has no refund column", "two invoices for one order", "reset my password"]
        for make_key in (key_shipped, key_complete):
            cache = {}
            run("teacher-v2", NEW, cache, make_key)
            labels, calls = run("teacher-v2", NEW, cache, make_key, more)
            self.assertEqual([labels[:12], labels[12:], calls], [V2, ["refund", "billing", "account"], 3])

    def test_stale_counts_the_labels_that_the_teacher_would_not_give(self):
        self.assertEqual(stale(V1, "teacher-v1", OLD, PROMPTS), 0)
        self.assertEqual(stale(V1, "teacher-v2", NEW, PROMPTS), 5)
        self.assertEqual(stale(V1, "teacher-v1", NEW, PROMPTS), 3, "the instruction alone: the three refunds")
        self.assertEqual(stale(V1, "teacher-v2", OLD, PROMPTS), 2, "the teacher alone: the two that cannot log in")
        self.assertEqual(stale(["account"] * 12, "teacher-v2", NEW, PROMPTS), 8)
        self.assertEqual(stale([], "teacher-v2", NEW, []), 0)

    def test_inputs_are_not_modified_and_the_cache_is_only_added_to(self):
        before = copy.deepcopy(PROMPTS)
        cache = {}
        run("teacher-v1", OLD, cache, key_complete)
        held = dict(cache)
        run("teacher-v2", NEW, cache, key_complete)
        self.assertEqual(PROMPTS, before)
        self.assertEqual({key: cache[key] for key in held}, held, "no label that was cached is changed")
        one, two = run("teacher-v1", OLD, cache, key_complete)[0], run("teacher-v1", OLD, cache, key_complete)[0]
        self.assertIsNot(one, two)


class PracticeVariation(unittest.TestCase):
    def edited_starter(self, body):
        """The starter with its text_key replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def text_key(model, instruction, prompt):")
        end = starter.index('if __name__ == "__main__":')
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    def version(self, expression):
        return f"def text_key(model, instruction, prompt):\n    return {expression}"

    TOGETHER = "NOT OK: the instruction 'ab' with the prompt 'c' and the instruction 'a' with the prompt 'bc' are two requests, and they share the key "
    MARK = "NOT OK: a mark between the parts does not help when the mark can stand inside a part: two requests share the key "

    def test_starter_reports_not_ok_as_shipped(self):
        result = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), self.TOGETHER + "'mabc'\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")

    def test_starter_check_catches_a_version_that_returns_the_tuple(self):
        self.assertEqual(self.first_line_of(self.version("(model, instruction, prompt)")),
                         "NOT OK: the key has to be text, so that it can be a key in a file; got a tuple")

    def test_starter_check_catches_a_version_that_leaves_a_part_out(self):
        self.assertEqual(self.first_line_of(self.version("json.dumps([instruction, prompt])")),
                         "NOT OK: each of the three parts has to be in the key: two requests that differ in the model alone share the key '[\"i\", \"p\"]'")
        self.assertEqual(self.first_line_of(self.version("json.dumps([model, prompt])")),
                         "NOT OK: each of the three parts has to be in the key: two requests that differ in the instruction alone share the key '[\"m\", \"p\"]'")

    def test_starter_check_catches_a_version_that_puts_a_bar_between_the_parts(self):
        self.assertEqual(self.first_line_of(self.version('model + "|" + instruction + "|" + prompt')), self.MARK + "'m|a|b|c'")

    def test_starter_check_catches_a_version_that_puts_a_space_between_the_parts(self):
        self.assertEqual(self.first_line_of(self.version('" ".join([model, instruction, prompt])')), self.MARK + "'m a b c'")

    def test_a_version_written_another_way_also_prints_the_expected_output(self):
        other = '''def text_key(model, instruction, prompt):
    quoted = []
    for part in (model, instruction, prompt):
        quoted.append(json.dumps(part))
    return "[" + ", ".join(quoted) + "]"'''
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_writes_the_parts_so_that_none_runs_into_the_next(self):
        text_key = practice_answer.text_key
        self.assertEqual([practice_answer.OLD, practice_answer.NEW, practice_answer.PROMPTS], [OLD, NEW, PROMPTS], "the practice has the prompts and the instructions of the worked example")
        self.assertEqual(text_key("m", "ab", "c"), '["m", "ab", "c"]')
        self.assertNotEqual(text_key("m", "ab", "c"), text_key("m", "a", "bc"))
        self.assertEqual(practice_answer.text_key_shipped("m", "ab", "c"), practice_answer.text_key_shipped("m", "a", "bc"))
        awkward = ['a"', '"b', "a|b", 'a", "b', "a\\", "\\b", "caf\u00e9", "two\nlines", "", "Ab", "ab"]
        seen = {}
        for one in awkward:
            for other in awkward:
                key = text_key("m", one, other)
                self.assertIsInstance(key, str)
                self.assertEqual(json.loads(key), ["m", one, other], "the three parts can be read back out of the key, so two requests cannot share one")
                self.assertNotIn(key, seen)
                seen[key] = (one, other)
        keys = {text_key(model, instruction, prompt) for model, instruction in (("teacher-v1", OLD), ("teacher-v2", NEW)) for prompt in PROMPTS}
        self.assertEqual(len(keys), 24)
        self.assertEqual(text_key("m", "i", "p"), text_key("m", "i", "p"), "the same request has the same key every time")
        self.assertNotEqual(text_key("m", "i", "Where is my refund"), text_key("m", "i", "where is my refund"), "the key does not tidy the text: a capital letter makes another request")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        first = "import json"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(starter, first, "def text_key(model, instruction, prompt):"))
        self.assertEqual(segment(answer, 'if __name__ == "__main__":'), segment(starter, 'if __name__ == "__main__":'))
        self.assertEqual(segment(starter, "PROMPTS = [", "def text_key_shipped("), segment(text, "PROMPTS = [", "def teacher("), "the practice has the prompts of the worked example")
        self.assertEqual(segment(starter, 'OLD = "Label', "PROMPTS = [").strip(), segment(text, 'OLD = "Label', "RUNS = [").strip(), "and its two instructions")
        self.assertIn('    """Your change goes here. As shipped the three parts run together."""\n    return model + instruction + prompt\n', starter)


def derive_trace():
    """Everything the animation shows, from the real functions: for each of
    the four runs the calls made and the labels both ways, which labels are
    stale, the size of each cache, and the practice variation."""
    old_cache, new_cache = {}, {}
    rows = []
    for model, instruction in RUNS:
        want = without_a_cache(teacher, PROMPTS, model, instruction)
        old, old_calls = run(model, instruction, old_cache, key_shipped)
        new, new_calls = run(model, instruction, new_cache, key_complete)
        rows.append({"model": model, "instruction": "new" if instruction == NEW else "old",
                     "shipped": {"calls": old_calls, "labels": old, "stale": [place for place in range(len(PROMPTS)) if old[place] != want[place]]},
                     "rule": {"calls": new_calls, "labels": new, "stale": [place for place in range(len(PROMPTS)) if new[place] != want[place]]}})
    keys = {practice_answer.text_key(model, instruction, prompt) for model, instruction in (RUNS[0], RUNS[-1]) for prompt in PROMPTS}
    return {
        "prompts": PROMPTS,
        "runs": rows,
        "cache": {"shipped": len(old_cache), "rule": len(new_cache)},
        "calls": {"shipped": sum(row["shipped"]["calls"] for row in rows), "rule": sum(row["rule"]["calls"] for row in rows)},
        "practice": {"shared": practice_answer.text_key_shipped("m", "ab", "c"), "keys": len(keys)},
    }


class AnimationFixtures(unittest.TestCase):
    def test_prompts_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "prompts.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"old": OLD, "new": NEW, "runs": [list(each) for each in RUNS], "prompts": PROMPTS})

    def test_expected_trace_is_what_the_solution_does(self):
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), derive_trace())


if __name__ == "__main__":
    unittest.main()
