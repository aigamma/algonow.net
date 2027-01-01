"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly: the labels of every cached
run are compared with the labels of the same run with no cache at all
(lesson_support.py). The last pin the page's animation, its further inputs
and the limits of what it can draw. The seeded property checks and the
measurement of what shipped live beside this file in test_measurements.py."""
import copy
import json
import re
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


def derive_trace(data=None):
    """Everything the animation shows, from the real functions: for each of
    the four runs the calls made and the labels both ways, which labels are
    stale, the size of each cache, and the practice variation. Of the
    lesson's own prompts, or of any input of the same fields, whose runs,
    prompts and new instruction the real functions are given in place of the
    lesson's."""
    if data is None:
        runs, prompts, new = RUNS, PROMPTS, NEW
    else:
        runs, prompts, new = [tuple(each) for each in data["runs"]], data["prompts"], data["new"]
    old_cache, new_cache = {}, {}
    rows = []
    for model, instruction in runs:
        want = without_a_cache(teacher, prompts, model, instruction)
        shipped, shipped_calls = run(model, instruction, old_cache, key_shipped, prompts)
        ruled, ruled_calls = run(model, instruction, new_cache, key_complete, prompts)
        rows.append({"model": model, "instruction": "new" if instruction == new else "old",
                     "shipped": {"calls": shipped_calls, "labels": shipped, "stale": [place for place in range(len(prompts)) if shipped[place] != want[place]]},
                     "rule": {"calls": ruled_calls, "labels": ruled, "stale": [place for place in range(len(prompts)) if ruled[place] != want[place]]}})
    keys = {practice_answer.text_key(model, instruction, prompt) for model, instruction in (runs[0], runs[-1]) for prompt in prompts}
    return {
        "prompts": list(prompts),
        "runs": rows,
        "cache": {"shipped": len(old_cache), "rule": len(new_cache)},
        "calls": {"shipped": sum(row["shipped"]["calls"] for row in rows), "rule": sum(row["rule"]["calls"] for row in rows)},
        "practice": {"shared": practice_answer.text_key_shipped("m", "ab", "c"), "keys": len(keys)},
    }


# The limits of the figure (labelCacheModel.js), mirrored in its order: the model refuses, with the first limit an input
# breaks, any prompts whose four runs it cannot tell truthfully or whose picture it cannot hold.
PREFIX = "these prompts cannot be drawn truthfully: "
FIELDS = ["old", "new", "runs", "prompts"]
COUNT = 12          # the title counts twelve prompts
SEVERAL = 2         # the captions count the stale labels as several
MOST_STALE = 5      # the note of a fifth stale label arrives at 3.0 s, before the line as shipped at 3.2; a sixth at 3.4
LONGEST = 36        # a prompt of 36 characters ends at 254.8 px, short of the cursor that walks down the column at 256
NAMES = [16, 13]    # the names of the old teacher and of the new one end inside the teacher box, at 878.8 and 875.9 of 882
CHAR = 6.3          # a character of the 10.5 px text, 0.6 em, as the audits measure it
LIMITS = ["fields", "instructions", "runs", "teachers", "prompts", "prompt", "repeated", "stale"]
DURATION = {"intro": 4.2, "first": 4.6, "changed": 4.4, "stale": 4.6, "rule": 4.6, "totals": 4.2, "practice": 4.4}
FURTHER_CAPTIONS = [
    [
        "12 prompts to label. A cache keeps every label, so that a run that is repeated does not pay for the same labels twice.",
        "Run 1 asks teacher-v1 for all 12 labels, both ways. Run 2 asks for 0: every label comes out of the cache.",
        "Then the teacher becomes teacher-v2, with a new instruction. As shipped the key is the prompt alone, so all 12 are found, and run 3 makes 0 calls.",
        "Asked directly, the new teacher gives another label for 4 of the 12. Those 4 labels in the new set are the old teacher's.",
        "With the rule the key holds the teacher and the instruction too. Nothing is found under the new ones, so run 3 makes 12 calls, and run 4 makes 0.",
        "In all: 12 calls and 4 stale labels as shipped, 24 calls and 0 stale labels with the rule. The cache holds 12 labels, or 24.",
        "Practice variation: a key of text for a cache in a file. Written one after another, two requests share the key mabc; as a JSON list, 24 requests have 24 keys.",
    ],
    [
        "12 prompts to label. A cache keeps every label, so that a run that is repeated does not pay for the same labels twice.",
        "Run 1 asks teacher-v1 for all 12 labels, both ways. Run 2 asks for 0: every label comes out of the cache.",
        "Then the teacher becomes teacher-v2, with a new instruction. As shipped the key is the prompt alone, so all 12 are found, and run 3 makes 0 calls.",
        "Asked directly, the new teacher gives another label for 2 of the 12. Those 2 labels in the new set are the old teacher's.",
        "With the rule the key holds the teacher and the instruction too. Nothing is found under the new ones, so run 3 makes 12 calls, and run 4 makes 0.",
        "In all: 12 calls and 2 stale labels as shipped, 24 calls and 0 stale labels with the rule. The cache holds 12 labels, or 24.",
        "Practice variation: a key of text for a cache in a file. Written one after another, two requests share the key mabc; as a JSON list, 24 requests have 24 keys.",
    ],
]


def keyed(value, keys):
    """A mapping of exactly these keys, as JSON reads an object."""
    return isinstance(value, dict) and len(value) == len(keys) and all(key in value for key in keys)


def is_text(value):
    """One or more characters from the space to the tilde, each 0.6 em wide."""
    return isinstance(value, str) and re.fullmatch(r"[\x20-\x7e]+", value) is not None


def is_run(run):
    """A teacher and an instruction: a list of exactly two texts."""
    return isinstance(run, list) and len(run) == 2 and all(isinstance(part, str) for part in run)


def stale_count(data):
    """How many prompts the new teacher, asked directly with the new instruction, labels otherwise than the old one."""
    (first, old), (second, new) = data["runs"][0], data["runs"][2]
    return sum(1 for prompt in data["prompts"] if teacher(first, old, prompt, []) != teacher(second, new, prompt, []))


def first_broken(data):
    """The key of the first limit an input breaks, in the model's order, or None when the figure draws it."""
    if not keyed(data, FIELDS):
        return "fields"
    old, new, runs, prompts = data["old"], data["new"], data["runs"], data["prompts"]
    if not (isinstance(old, str) and isinstance(new, str) and old != new):
        return "instructions"
    if not (isinstance(runs, list) and len(runs) == 4 and all(is_run(each) for each in runs) and runs[1] == runs[0] and runs[3] == runs[2]
            and runs[0][1] == old and runs[2][1] == new):
        return "runs"
    first, second = runs[0][0], runs[2][0]
    if not (is_text(first) and len(first) <= NAMES[0] and is_text(second) and len(second) <= NAMES[1] and first != second):
        return "teachers"
    if not (isinstance(prompts, list) and len(prompts) == COUNT):
        return "prompts"
    if not all(is_text(prompt) and len(prompt) <= LONGEST for prompt in prompts):
        return "prompt"
    if len(set(prompts)) < len(prompts):
        return "repeated"
    if not SEVERAL <= stale_count(data) <= MOST_STALE:
        return "stale"
    return None


def limits_broken(data):
    """The key of the first limit an input breaks, which the model refuses it at, in a list; empty when it is drawn."""
    key = first_broken(data)
    return [key] if key else []


def captions_of(trace):
    """The figure's seven captions of a trace, with the seconds each is on show, as buildTimeline writes them."""
    one, two, three, four = trace["runs"]
    count, stale = len(trace["prompts"]), len(three["shipped"]["stale"])
    calls, cache, practice = trace["calls"], trace["cache"], trace["practice"]
    return [
        ("intro", DURATION["intro"], f"{count} prompts to label. A cache keeps every label, so that a run that is repeated does not pay for the same labels twice."),
        ("first", DURATION["first"], f"Run 1 asks {one['model']} for all {one['shipped']['calls']} labels, both ways. Run 2 asks for {two['shipped']['calls']}: every label comes out of the cache."),
        ("changed", DURATION["changed"], f"Then the teacher becomes {three['model']}, with a new instruction. As shipped the key is the prompt alone, so all {count} are found, and run 3 makes {three['shipped']['calls']} calls."),
        ("stale", DURATION["stale"], f"Asked directly, the new teacher gives another label for {stale} of the {count}. Those {stale} labels in the new set are the old teacher's."),
        ("rule", DURATION["rule"], f"With the rule the key holds the teacher and the instruction too. Nothing is found under the new ones, so run 3 makes {three['rule']['calls']} calls, and run 4 makes {four['rule']['calls']}."),
        ("totals", DURATION["totals"], f"In all: {calls['shipped']} calls and {stale} stale labels as shipped, {calls['rule']} calls and {len(four['rule']['stale'])} stale labels with the rule. The cache holds {cache['shipped']} labels, or {cache['rule']}."),
        ("practice", DURATION["practice"], f"Practice variation: a key of text for a cache in a file. Written one after another, two requests share the key {practice['shared']}; as a JSON list, {practice['keys']} requests have {practice['keys']} keys."),
    ]


def lines_of(trace):
    """The five lines under the table of the finished picture, as drawScene writes them."""
    one, two, three, four = trace["runs"]
    count, calls, cache, practice = len(trace["prompts"]), trace["calls"], trace["cache"], trace["practice"]
    return [
        f"runs 1 and 2, {one['model']}: {one['shipped']['calls']} calls and then {two['shipped']['calls']}, both ways",
        f"run 3 as shipped, {three['model']} and a new instruction: {three['shipped']['calls']} calls, and {len(three['shipped']['stale'])} of {count} labels are stale",
        f"run 3 with the rule: {three['rule']['calls']} calls and {len(three['rule']['stale'])} stale labels; run 4: {four['rule']['calls']} calls",
        f"in all {calls['shipped']} calls as shipped and {calls['rule']} with the rule; the cache holds {cache['shipped']} labels, or {cache['rule']}",
        f"practice: as text, two requests shared the key {practice['shared']}; as a JSON list, {practice['keys']} requests have {practice['keys']} keys",
    ]


GONE = "@gone@"
# Inputs at the edges of the limits: the same list, under the same names, as the node suite's. Each is the lesson's
# prompts, the shop's or the school's with changes, a path and a value each (GONE takes the name away), or a whole
# input. Each is drawn (key None), or refused at the first limit it breaks.
LIMIT_CASES = json.loads(r"""[
  {"name": "an input without old", "base": "lesson", "changes": [[["old"], "@gone@"]], "key": "fields"},
  {"name": "an input without new", "base": "lesson", "changes": [[["new"], "@gone@"]], "key": "fields"},
  {"name": "an input without runs", "base": "lesson", "changes": [[["runs"], "@gone@"]], "key": "fields"},
  {"name": "an input without prompts", "base": "lesson", "changes": [[["prompts"], "@gone@"]], "key": "fields"},
  {"name": "an input with a fifth field, the file of the cache", "base": "lesson", "changes": [[["cache"], "labels.json"]], "key": "fields"},
  {"name": "an input with instruction for new", "base": "lesson", "changes": [[["new"], "@gone@"], [["instruction"], "Label the ticket as billing, refund, outage, or account."]], "key": "fields"},
  {"name": "an input that is a list of the four values", "base": null, "input": ["Label the ticket as billing, outage, or account.", "Label the ticket as billing, refund, outage, or account.", [["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account."]], ["refund for a double charge", "the invoice shows the wrong tax", "dashboard is down since noon", "cannot log in after the update", "change the email on my profile", "refund the unused seats", "error 502 on every page", "charge appeared twice this month", "log in loop on the mobile app", "where is my refund", "add a teammate to the workspace", "export is down for one region"]], "key": "fields"},
  {"name": "an input that is null", "base": null, "input": null, "key": "fields"},
  {"name": "an input that is a text", "base": null, "input": "twelve prompts", "key": "fields"},
  {"name": "an input with a fifth field named __proto__", "base": null, "input": {"old": "Label the ticket as billing, outage, or account.", "new": "Label the ticket as billing, refund, outage, or account.", "runs": [["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account."]], "prompts": ["refund for a double charge", "the invoice shows the wrong tax", "dashboard is down since noon", "cannot log in after the update", "change the email on my profile", "refund the unused seats", "error 502 on every page", "charge appeared twice this month", "log in loop on the mobile app", "where is my refund", "add a teammate to the workspace", "export is down for one region"], "__proto__": {"old": "Label the ticket as billing, refund, outage, or account."}}, "key": "fields"},
  {"name": "an old instruction that is the new one", "base": "lesson", "changes": [[["old"], "Label the ticket as billing, refund, outage, or account."]], "key": "instructions"},
  {"name": "an old instruction that is a number", "base": "lesson", "changes": [[["old"], 1]], "key": "instructions"},
  {"name": "a new instruction that is null", "base": "lesson", "changes": [[["new"], null]], "key": "instructions"},
  {"name": "a new instruction that is true", "base": "lesson", "changes": [[["new"], true]], "key": "instructions"},
  {"name": "an old instruction that is a list of its words", "base": "lesson", "changes": [[["old"], ["Label", "the", "ticket", "as", "billing,", "outage,", "or", "account."]]], "key": "instructions"},
  {"name": "two instructions that are both empty", "base": "lesson", "changes": [[["old"], ""], [["new"], ""]], "key": "instructions"},
  {"name": "an old instruction that is empty and a new one of one letter, which are never drawn", "base": "lesson", "changes": [[["old"], ""], [["new"], "x"], [["runs"], [["teacher-v1", ""], ["teacher-v1", ""], ["teacher-v2", "x"], ["teacher-v2", "x"]]]], "key": null},
  {"name": "a new instruction that ends in a letter past ASCII, which is never drawn", "base": "lesson", "changes": [[["new"], "Label the ticket as billing, refund, outage, or account. é"], [["runs"], [["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account. é"], ["teacher-v2", "Label the ticket as billing, refund, outage, or account. é"]]]], "key": null},
  {"name": "a new instruction that ends in a lone surrogate, which is never drawn", "base": "lesson", "changes": [[["new"], "Label the ticket as billing, refund, outage, or account.\ud800"], [["runs"], [["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account.\ud800"], ["teacher-v2", "Label the ticket as billing, refund, outage, or account.\ud800"]]]], "key": null},
  {"name": "instructions that differ in a capital letter alone", "base": "lesson", "changes": [[["new"], "label the ticket as billing, outage, or account."], [["runs"], [["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v2", "label the ticket as billing, outage, or account."], ["teacher-v2", "label the ticket as billing, outage, or account."]]]], "key": null},
  {"name": "three runs", "base": "lesson", "changes": [[["runs"], [["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account."]]]], "key": "runs"},
  {"name": "five runs", "base": "lesson", "changes": [[["runs"], [["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account."]]]], "key": "runs"},
  {"name": "no runs", "base": "lesson", "changes": [[["runs"], []]], "key": "runs"},
  {"name": "runs that are an object", "base": "lesson", "changes": [[["runs"], {"1": ["teacher-v1", "Label the ticket as billing, outage, or account."]}]], "key": "runs"},
  {"name": "runs that are a text", "base": "lesson", "changes": [[["runs"], "four runs"]], "key": "runs"},
  {"name": "runs that are a text of four letters", "base": "lesson", "changes": [[["runs"], "abcd"]], "key": "runs"},
  {"name": "a run of three parts, with a temperature", "base": "lesson", "changes": [[["runs"], [["teacher-v1", "Label the ticket as billing, outage, or account.", 0], ["teacher-v1", "Label the ticket as billing, outage, or account.", 0], ["teacher-v2", "Label the ticket as billing, refund, outage, or account.", 0], ["teacher-v2", "Label the ticket as billing, refund, outage, or account.", 0]]]], "key": "runs"},
  {"name": "a run of three texts, with a temperature written out", "base": "lesson", "changes": [[["runs"], [["teacher-v1", "Label the ticket as billing, outage, or account.", "t=0"], ["teacher-v1", "Label the ticket as billing, outage, or account.", "t=0"], ["teacher-v2", "Label the ticket as billing, refund, outage, or account.", "t=0"], ["teacher-v2", "Label the ticket as billing, refund, outage, or account.", "t=0"]]]], "key": "runs"},
  {"name": "a run of the teacher alone", "base": "lesson", "changes": [[["runs", 1], ["teacher-v1"]]], "key": "runs"},
  {"name": "a run whose instruction is a number", "base": "lesson", "changes": [[["runs", 3], ["teacher-v2", 2]]], "key": "runs"},
  {"name": "runs whose teacher is a number", "base": "lesson", "changes": [[["runs"], [[1, "Label the ticket as billing, outage, or account."], [1, "Label the ticket as billing, outage, or account."], [2, "Label the ticket as billing, refund, outage, or account."], [2, "Label the ticket as billing, refund, outage, or account."]]]], "key": "runs"},
  {"name": "runs whose teacher is true", "base": "lesson", "changes": [[["runs"], [[true, "Label the ticket as billing, outage, or account."], [true, "Label the ticket as billing, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account."]]]], "key": "runs"},
  {"name": "run 2 with the new instruction, not run 1 again", "base": "lesson", "changes": [[["runs", 1], ["teacher-v1", "Label the ticket as billing, refund, outage, or account."]]], "key": "runs"},
  {"name": "run 4 with the old teacher, not run 3 again", "base": "lesson", "changes": [[["runs", 3], ["teacher-v1", "Label the ticket as billing, refund, outage, or account."]]], "key": "runs"},
  {"name": "run 2 with the new teacher, not run 1 again", "base": "lesson", "changes": [[["runs", 1], ["teacher-v2", "Label the ticket as billing, outage, or account."]]], "key": "runs"},
  {"name": "runs 1 and 2 with the new instruction", "base": "lesson", "changes": [[["runs"], [["teacher-v1", "Label the ticket as billing, refund, outage, or account."], ["teacher-v1", "Label the ticket as billing, refund, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account."]]]], "key": "runs"},
  {"name": "runs 3 and 4 with the old instruction", "base": "lesson", "changes": [[["runs"], [["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v2", "Label the ticket as billing, outage, or account."], ["teacher-v2", "Label the ticket as billing, outage, or account."]]]], "key": "runs"},
  {"name": "the runs in the other order, the new teacher first", "base": "lesson", "changes": [[["runs"], [["teacher-v2", "Label the ticket as billing, refund, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account."], ["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v1", "Label the ticket as billing, outage, or account."]]]], "key": "runs"},
  {"name": "runs with instructions that are neither of the two", "base": "lesson", "changes": [[["runs"], [["teacher-v1", "a"], ["teacher-v1", "a"], ["teacher-v2", "b"], ["teacher-v2", "b"]]]], "key": "runs"},
  {"name": "the same teacher both times, with a new instruction", "base": "lesson", "changes": [[["runs"], [["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v1", "Label the ticket as billing, refund, outage, or account."], ["teacher-v1", "Label the ticket as billing, refund, outage, or account."]]]], "key": "teachers"},
  {"name": "an old teacher of 16 characters, the most", "base": "lesson", "changes": [[["runs"], [["teacher-v1-large", "Label the ticket as billing, outage, or account."], ["teacher-v1-large", "Label the ticket as billing, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account."]]]], "key": null},
  {"name": "an old teacher of 17 characters", "base": "lesson", "changes": [[["runs"], [["teacher-v1-larger", "Label the ticket as billing, outage, or account."], ["teacher-v1-larger", "Label the ticket as billing, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account."]]]], "key": "teachers"},
  {"name": "a new teacher of 13 characters, the most", "base": "lesson", "changes": [[["runs"], [["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v2-xl", "Label the ticket as billing, refund, outage, or account."], ["teacher-v2-xl", "Label the ticket as billing, refund, outage, or account."]]]], "key": null},
  {"name": "a new teacher of 14 characters", "base": "lesson", "changes": [[["runs"], [["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v2-xxl", "Label the ticket as billing, refund, outage, or account."], ["teacher-v2-xxl", "Label the ticket as billing, refund, outage, or account."]]]], "key": "teachers"},
  {"name": "a new teacher of 16 characters, which fits where the old one stands", "base": "lesson", "changes": [[["runs"], [["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v2-large", "Label the ticket as billing, refund, outage, or account."], ["teacher-v2-large", "Label the ticket as billing, refund, outage, or account."]]]], "key": "teachers"},
  {"name": "an old teacher of one letter", "base": "lesson", "changes": [[["runs"], [["a", "Label the ticket as billing, outage, or account."], ["a", "Label the ticket as billing, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account."]]]], "key": null},
  {"name": "an old teacher named by one space", "base": "lesson", "changes": [[["runs"], [[" ", "Label the ticket as billing, outage, or account."], [" ", "Label the ticket as billing, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account."]]]], "key": null},
  {"name": "an old teacher that is empty", "base": "lesson", "changes": [[["runs"], [["", "Label the ticket as billing, outage, or account."], ["", "Label the ticket as billing, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account."]]]], "key": "teachers"},
  {"name": "a new teacher that is empty", "base": "lesson", "changes": [[["runs"], [["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v1", "Label the ticket as billing, outage, or account."], ["", "Label the ticket as billing, refund, outage, or account."], ["", "Label the ticket as billing, refund, outage, or account."]]]], "key": "teachers"},
  {"name": "a new teacher with a tab", "base": "lesson", "changes": [[["runs"], [["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher\tv2", "Label the ticket as billing, refund, outage, or account."], ["teacher\tv2", "Label the ticket as billing, refund, outage, or account."]]]], "key": "teachers"},
  {"name": "an old teacher with the character past the tilde", "base": "lesson", "changes": [[["runs"], [["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account."]]]], "key": "teachers"},
  {"name": "an old teacher with a letter past ASCII", "base": "lesson", "changes": [[["runs"], [["léa-v1", "Label the ticket as billing, outage, or account."], ["léa-v1", "Label the ticket as billing, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account."]]]], "key": "teachers"},
  {"name": "a new teacher with a character beyond the basic plane", "base": "lesson", "changes": [[["runs"], [["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v1", "Label the ticket as billing, outage, or account."], ["v2😀", "Label the ticket as billing, refund, outage, or account."], ["v2😀", "Label the ticket as billing, refund, outage, or account."]]]], "key": "teachers"},
  {"name": "teachers whose names differ in a capital letter alone", "base": "lesson", "changes": [[["runs"], [["teacher-v2", "Label the ticket as billing, outage, or account."], ["teacher-v2", "Label the ticket as billing, outage, or account."], ["Teacher-v2", "Label the ticket as billing, refund, outage, or account."], ["Teacher-v2", "Label the ticket as billing, refund, outage, or account."]]]], "key": null},
  {"name": "teachers with quotes and a backslash in their names, so that only the refunds are stale", "base": "lesson", "changes": [[["runs"], [["\"v1\"\\", "Label the ticket as billing, outage, or account."], ["\"v1\"\\", "Label the ticket as billing, outage, or account."], ["\"v2\"\\", "Label the ticket as billing, refund, outage, or account."], ["\"v2\"\\", "Label the ticket as billing, refund, outage, or account."]]]], "key": null},
  {"name": "eleven prompts", "base": "lesson", "changes": [[["prompts"], ["refund for a double charge", "the invoice shows the wrong tax", "dashboard is down since noon", "cannot log in after the update", "change the email on my profile", "refund the unused seats", "error 502 on every page", "charge appeared twice this month", "log in loop on the mobile app", "where is my refund", "add a teammate to the workspace"]]], "key": "prompts"},
  {"name": "thirteen prompts", "base": "lesson", "changes": [[["prompts"], ["refund for a double charge", "the invoice shows the wrong tax", "dashboard is down since noon", "cannot log in after the update", "change the email on my profile", "refund the unused seats", "error 502 on every page", "charge appeared twice this month", "log in loop on the mobile app", "where is my refund", "add a teammate to the workspace", "export is down for one region", "reset my password"]]], "key": "prompts"},
  {"name": "no prompts", "base": "lesson", "changes": [[["prompts"], []]], "key": "prompts"},
  {"name": "prompts that are a text", "base": "lesson", "changes": [[["prompts"], "twelve prompts"]], "key": "prompts"},
  {"name": "prompts that are a text of twelve letters", "base": "lesson", "changes": [[["prompts"], "abcdefghijkl"]], "key": "prompts"},
  {"name": "prompts that are an object", "base": "lesson", "changes": [[["prompts"], {"0": "refund for a double charge", "1": "the invoice shows the wrong tax", "2": "dashboard is down since noon", "3": "cannot log in after the update", "4": "change the email on my profile", "5": "refund the unused seats", "6": "error 502 on every page", "7": "charge appeared twice this month", "8": "log in loop on the mobile app", "9": "where is my refund", "10": "add a teammate to the workspace", "11": "export is down for one region"}]], "key": "prompts"},
  {"name": "prompts that are null", "base": "lesson", "changes": [[["prompts"], null]], "key": "prompts"},
  {"name": "thirteen prompts, the last of 40 characters", "base": "lesson", "changes": [[["prompts"], ["refund for a double charge", "the invoice shows the wrong tax", "dashboard is down since noon", "cannot log in after the update", "change the email on my profile", "refund the unused seats", "error 502 on every page", "charge appeared twice this month", "log in loop on the mobile app", "where is my refund", "add a teammate to the workspace", "export is down for one region", "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"]]], "key": "prompts"},
  {"name": "a prompt of 36 characters, the most", "base": "lesson", "changes": [[["prompts", 4], "change the email on my profile today"]], "key": null},
  {"name": "a prompt of 37 characters", "base": "lesson", "changes": [[["prompts", 4], "change the email on my profile, today"]], "key": "prompt"},
  {"name": "a refund of 36 characters in the shop", "base": "shop", "changes": [[["prompts", 2], "refund for a jacket that never comes"]], "key": null},
  {"name": "a prompt of one letter", "base": "lesson", "changes": [[["prompts", 10], "a"]], "key": null},
  {"name": "a prompt of one space", "base": "lesson", "changes": [[["prompts", 10], " "]], "key": null},
  {"name": "an empty prompt", "base": "lesson", "changes": [[["prompts", 0], ""]], "key": "prompt"},
  {"name": "a prompt that is a number", "base": "lesson", "changes": [[["prompts", 11], 502]], "key": "prompt"},
  {"name": "a prompt that is null", "base": "lesson", "changes": [[["prompts", 2], null]], "key": "prompt"},
  {"name": "a prompt that is true", "base": "lesson", "changes": [[["prompts", 2], true]], "key": "prompt"},
  {"name": "a prompt that is a list of its words", "base": "lesson", "changes": [[["prompts", 8], ["log", "in", "loop", "on", "the", "mobile", "app"]]], "key": "prompt"},
  {"name": "a prompt with a tab", "base": "lesson", "changes": [[["prompts", 6], "error 502\ton every page"]], "key": "prompt"},
  {"name": "a prompt with a line break", "base": "lesson", "changes": [[["prompts", 6], "error 502\non every page"]], "key": "prompt"},
  {"name": "a prompt with a letter past ASCII", "base": "lesson", "changes": [[["prompts", 1], "the invoice shows the wrong tax région"]], "key": "prompt"},
  {"name": "a prompt with the character past the tilde", "base": "lesson", "changes": [[["prompts", 1], "the invoice"]], "key": "prompt"},
  {"name": "a prompt with a character below the space", "base": "lesson", "changes": [[["prompts", 1], "the invoice\u001f"]], "key": "prompt"},
  {"name": "a prompt with a lone surrogate", "base": "lesson", "changes": [[["prompts", 3], "cannot log in\ud800"]], "key": "prompt"},
  {"name": "a prompt with a character beyond the basic plane", "base": "lesson", "changes": [[["prompts", 3], "cannot log in 😀"]], "key": "prompt"},
  {"name": "a prompt with quotes and a backslash", "base": "lesson", "changes": [[["prompts", 9], "where is my \"refund\" \\ now"]], "key": null},
  {"name": "a prompt with a tilde", "base": "lesson", "changes": [[["prompts", 10], "add a teammate ~ to the workspace"]], "key": null},
  {"name": "a long prompt first, and then a prompt that comes twice", "base": "lesson", "changes": [[["prompts", 2], "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"], [["prompts", 11], "refund for a double charge"]], "key": "prompt"},
  {"name": "prompt 12 is prompt 1 again", "base": "lesson", "changes": [[["prompts", 11], "refund for a double charge"]], "key": "repeated"},
  {"name": "prompt 7 is prompt 6 again", "base": "lesson", "changes": [[["prompts", 6], "refund the unused seats"]], "key": "repeated"},
  {"name": "prompt 2 is prompt 1 again in the school", "base": "school", "changes": [[["prompts", 1], "projector in room 12 is down"]], "key": "repeated"},
  {"name": "two prompts that differ in a capital letter alone", "base": "lesson", "changes": [[["prompts", 10], "Export is down for one region"]], "key": null},
  {"name": "two prompts that differ in a space at the end", "base": "lesson", "changes": [[["prompts", 10], "export is down for one region "]], "key": null},
  {"name": "a sixth stale label, a refund where a teammate was", "base": "lesson", "changes": [[["prompts", 10], "refund for a late order"]], "key": "stale"},
  {"name": "a fifth stale label in the shop", "base": "shop", "changes": [[["prompts", 11], "refund my gift card"]], "key": null},
  {"name": "a sixth stale label in the shop", "base": "shop", "changes": [[["prompts", 11], "refund my gift card"], [["prompts", 7], "refund the shipping fee"]], "key": "stale"},
  {"name": "one stale label in the school", "base": "school", "changes": [[["prompts", 6], "screen fails on the library PCs"]], "key": "stale"},
  {"name": "no stale label in the school", "base": "school", "changes": [[["prompts", 6], "screen fails on the library PCs"], [["prompts", 1], "cannot find the grade book"]], "key": "stale"},
  {"name": "twelve stale labels, every prompt a refund", "base": "lesson", "changes": [[["prompts"], ["refund 1", "refund 2", "refund 3", "refund 4", "refund 5", "refund 6", "refund 7", "refund 8", "refund 9", "refund 10", "refund 11", "refund 12"]]], "key": "stale"},
  {"name": "a new instruction without refund, so that only the log-ins are stale", "base": "lesson", "changes": [[["new"], "Label the ticket as billing, outage, account, or login."], [["runs"], [["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v2", "Label the ticket as billing, outage, account, or login."], ["teacher-v2", "Label the ticket as billing, outage, account, or login."]]]], "key": null},
  {"name": "a new instruction without refund and a teacher that is not teacher-v2, so that none is stale", "base": "lesson", "changes": [[["new"], "Label the ticket as billing, outage, account, or login."], [["runs"], [["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v3", "Label the ticket as billing, outage, account, or login."], ["teacher-v3", "Label the ticket as billing, outage, account, or login."]]]], "key": "stale"},
  {"name": "an old instruction that names refund too, so that only the log-ins are stale", "base": "lesson", "changes": [[["old"], "Label the ticket as refund, billing, outage, or account."], [["runs"], [["teacher-v1", "Label the ticket as refund, billing, outage, or account."], ["teacher-v1", "Label the ticket as refund, billing, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account."], ["teacher-v2", "Label the ticket as billing, refund, outage, or account."]]]], "key": null},
  {"name": "the old teacher called teacher-v2, with the new instruction apart", "base": "lesson", "changes": [[["runs"], [["teacher-v2", "Label the ticket as billing, outage, or account."], ["teacher-v2", "Label the ticket as billing, outage, or account."], ["teacher-v1", "Label the ticket as billing, refund, outage, or account."], ["teacher-v1", "Label the ticket as billing, refund, outage, or account."]]]], "key": null},
  {"name": "a new teacher that is not teacher-v2, so that only the refunds are stale", "base": "shop", "changes": [[["runs"], [["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v3", "Label the ticket as billing, refund, outage, or account."], ["teacher-v3", "Label the ticket as billing, refund, outage, or account."]]]], "key": null},
  {"name": "the school with a new teacher that is not teacher-v2, so that none is stale", "base": "school", "changes": [[["runs"], [["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v1", "Label the ticket as billing, outage, or account."], ["teacher-v3", "Label the ticket as billing, refund, outage, or account."], ["teacher-v3", "Label the ticket as billing, refund, outage, or account."]]]], "key": "stale"}
]""")


def input_of(case):
    """The input of an edge case: its base with its changes made, or its whole input."""
    if case["base"] is None:
        return copy.deepcopy(case["input"])
    lesson = json.loads((FIXTURES / "prompts.json").read_text(encoding="utf-8"))
    shop, school = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
    data = copy.deepcopy({"lesson": lesson, "shop": shop, "school": school}[case["base"]])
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
    def test_prompts_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "prompts.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"old": OLD, "new": NEW, "runs": [list(each) for each in RUNS], "prompts": PROMPTS})

    def test_expected_trace_is_what_the_solution_does(self):
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), derive_trace())


PUBLISHED_CAPTIONS = [
    "12 prompts to label. A cache keeps every label, so that a run that is repeated does not pay for the same labels twice.",
    "Run 1 asks teacher-v1 for all 12 labels, both ways. Run 2 asks for 0: every label comes out of the cache.",
    "Then the teacher becomes teacher-v2, with a new instruction. As shipped the key is the prompt alone, so all 12 are found, and run 3 makes 0 calls.",
    "Asked directly, the new teacher gives another label for 5 of the 12. Those 5 labels in the new set are the old teacher's.",
    "With the rule the key holds the teacher and the instruction too. Nothing is found under the new ones, so run 3 makes 12 calls, and run 4 makes 0.",
    "In all: 12 calls and 5 stale labels as shipped, 24 calls and 0 stale labels with the rule. The cache holds 12 labels, or 24.",
    "Practice variation: a key of text for a cache in a file. Written one after another, two requests share the key mabc; as a JSON list, 24 requests have 24 keys.",
]

# The sweep of the count tests, the same in both suites: the lesson's first 0 to 15 prompts, with three more after its
# twelve; the lesson's prompt 5 of 1 to 40 letters; its prompt 11 an a and then each character from 30 to 128; twelve
# prompts of which the first 0 to 12 ask for a refund; the shop's prompts with the first 0 to 8 of those that keep their
# label turned into log-ins; the old teacher's name of 1 to 20 letters, and the new teacher's; and the lesson's prompt
# 12 made prompt 1 to 12.
SWEEP_MORE = ["reset my password", "add a second admin", "rename the workspace"]
SWEEP_KINDS = ("counts", "lengths", "characters", "refunds", "logins", "old names", "new names", "repeats")


def sweep_letters(count, first):
    """`count` letters from `first` onward, starting again after 26."""
    return "".join(chr(first + place % 26) for place in range(count))


def sweep_input(base, change):
    """A copy of an input with one change made."""
    data = copy.deepcopy(base)
    change(data)
    return data


def sweep_teachers(data, first, second):
    """The four runs with these two teachers, the first with the old instruction and the second with the new."""
    data["runs"] = [[first, data["old"]], [first, data["old"]], [second, data["new"]], [second, data["new"]]]


def sweep_inputs():
    """Every input of the sweep, with its kind and what it is."""
    lesson = own_prompts()
    shop = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))[0]
    for count in range(0, 16):
        yield "counts", f"the lesson's first {count} prompts", sweep_input(lesson, lambda data: data.update(prompts=(data["prompts"] + SWEEP_MORE)[:count]))
    for length in range(1, 41):
        yield "lengths", f"prompt 5 of {length} letters", sweep_input(lesson, lambda data: data["prompts"].__setitem__(4, sweep_letters(length, 97)))
    for code in range(30, 129):
        yield "characters", f"prompt 11 an a and the character {code}", sweep_input(lesson, lambda data: data["prompts"].__setitem__(10, "a" + chr(code)))
    for refunds in range(0, 13):
        yield "refunds", f"twelve prompts, the first {refunds} of them refunds", sweep_input(
            lesson, lambda data: data.update(prompts=[f"refund {place + 1}" if place < refunds else f"note {place + 1}" for place in range(12)]))
    for logins in range(0, 9):
        def turn(data, logins=logins):
            for place in [0, 1, 3, 4, 6, 7, 9, 11][:logins]:
                data["prompts"][place] = f"log in {place + 1}"
        yield "logins", f"the shop with {logins} log-ins", sweep_input(shop, turn)
    for length in range(1, 21):
        yield "old names", f"the old teacher's name of {length} letters", sweep_input(lesson, lambda data: sweep_teachers(data, sweep_letters(length, 65), "teacher-v2"))
    for length in range(1, 21):
        yield "new names", f"the new teacher's name of {length} letters", sweep_input(lesson, lambda data: sweep_teachers(data, "teacher-v1", sweep_letters(length, 65)))
    for place in range(1, 13):
        yield "repeats", f"prompt 12 made prompt {place}", sweep_input(lesson, lambda data: data["prompts"].__setitem__(11, data["prompts"][place - 1]))


def printable(value):
    """A text the figure can write: one character or more, each from the space to the tilde."""
    return isinstance(value, str) and len(value) > 0 and all(" " <= character <= "~" for character in value)


# The geometry and the pace that set the limits, written here again: a prompt is written from 28 px, 6.3 px a character,
# and the cursor that walks down the column of what shipped stands 6 px left of it, at 256, with 1 px kept between; the
# teacher box runs from 770 to 882 px, and writes the old teacher's name from 8 px into it and slides the new one in from
# 24 px; and the note of the k-th stale label leaves 0.6 + 0.4 (k - 1) s into its step and travels for 0.8 s, all before
# the line as shipped begins 3.2 s into the step.
def prompt_fits(prompt):
    return 28 + len(prompt) * 6.3 + 1 <= 262 - 6


def name_fits(name, start):
    return 770 + start + len(name) * 6.3 <= 770 + 112


def notes_in_time(stale_labels):
    return 0.6 + 0.4 * (stale_labels - 1) + 0.8 <= 3.2


def labels_of(data, run):
    """The labels that the teacher of a run gives with its instruction, asked directly for every prompt."""
    model, instruction = data["runs"][run]
    return [teacher(model, instruction, prompt, []) for prompt in data["prompts"]]


def conditions(data):
    """What must hold for the figure to draw an input, worked out another way. Each is asked only once those before it
    hold."""
    def runs_told():
        runs = data["runs"]
        return (isinstance(runs, list) and len(runs) == 4 and all(isinstance(run, list) and len(run) == 2 and all(isinstance(part, str) for part in run) for run in runs)
                and runs == [[runs[0][0], data["old"]]] * 2 + [[runs[2][0], data["new"]]] * 2)

    def stale_in_time():
        stale_labels = sum(1 for before, after in zip(labels_of(data, 0), labels_of(data, 2)) if before != after)
        return stale_labels >= 2 and notes_in_time(stale_labels)

    return [
        ("the input is the old instruction, the new one, the runs and the prompts", lambda: isinstance(data, dict) and sorted(data) == sorted(FIELDS)),
        ("the instructions are two different texts", lambda: isinstance(data["old"], str) and isinstance(data["new"], str) and data["old"] != data["new"]),
        ("run 1 with the old instruction and run 3 with the new, each repeated by the run after it", runs_told),
        ("two different teachers, whose names are printable and end inside the teacher box",
         lambda: printable(data["runs"][0][0]) and printable(data["runs"][2][0]) and name_fits(data["runs"][0][0], 8) and name_fits(data["runs"][2][0], 24)
         and data["runs"][0][0] != data["runs"][2][0]),
        ("twelve prompts, as the title counts them", lambda: isinstance(data["prompts"], list) and len(data["prompts"]) == 12),
        ("every prompt printable, and written short of the cursor", lambda: all(printable(prompt) and prompt_fits(prompt) for prompt in data["prompts"])),
        ("no prompt twice", lambda: len(set(data["prompts"])) == 12),
        ("several stale labels, whose notes arrive before the line as shipped", stale_in_time),
    ]


def drawable(data):
    """Whether every condition holds of an input, asked in their order."""
    return all(holds() for _, holds in conditions(data))


def trace_worked_out(data):
    """The trace, from what the caches promise rather than run: run 1 asks for every prompt, both ways; run 2 finds every
    label; as shipped, run 3 and run 4 find every prompt under its old key and keep the old teacher's labels, which are
    stale wherever the new teacher, asked directly, gives another; with the rule, run 3 asks the new teacher for every
    prompt and run 4 finds them all; the cache as shipped holds one label for each prompt, and that of the rule two."""
    prompts = data["prompts"]
    count = len(prompts)
    (first, _), (second, _) = data["runs"][0], data["runs"][2]
    before, after = labels_of(data, 0), labels_of(data, 2)
    stale_places = [place for place in range(count) if before[place] != after[place]]

    def row(model, instruction, shipped_calls, shipped_stale, rule_calls, rule_labels):
        return {"model": model, "instruction": instruction, "shipped": {"calls": shipped_calls, "labels": before, "stale": shipped_stale},
                "rule": {"calls": rule_calls, "labels": rule_labels, "stale": []}}

    return {
        "prompts": prompts,
        "runs": [row(first, "old", count, [], count, before), row(first, "old", 0, [], 0, before),
                 row(second, "new", 0, stale_places, count, after), row(second, "new", 0, stale_places, 0, after)],
        "cache": {"shipped": count, "rule": 2 * count},
        "calls": {"shipped": count, "rule": 2 * count},
        "practice": {"shared": "mabc", "keys": 2 * count},
    }


def captions_worked_out(data):
    """The seven captions, written from what the caches promise."""
    count = len(data["prompts"])
    stale_labels = sum(1 for before, after in zip(labels_of(data, 0), labels_of(data, 2)) if before != after)
    first, second = data["runs"][0][0], data["runs"][2][0]
    return [
        f"{count} prompts to label. A cache keeps every label, so that a run that is repeated does not pay for the same labels twice.",
        f"Run 1 asks {first} for all {count} labels, both ways. Run 2 asks for 0: every label comes out of the cache.",
        f"Then the teacher becomes {second}, with a new instruction. As shipped the key is the prompt alone, so all {count} are found, and run 3 makes 0 calls.",
        f"Asked directly, the new teacher gives another label for {stale_labels} of the {count}. Those {stale_labels} labels in the new set are the old teacher's.",
        f"With the rule the key holds the teacher and the instruction too. Nothing is found under the new ones, so run 3 makes {count} calls, and run 4 makes 0.",
        f"In all: {count} calls and {stale_labels} stale labels as shipped, {2 * count} calls and 0 stale labels with the rule. The cache holds {count} labels, or {2 * count}.",
        f"Practice variation: a key of text for a cache in a file. Written one after another, two requests share the key mabc; as a JSON list, {2 * count} requests have {2 * count} keys.",
    ]


def lines_worked_out(data):
    """The five lines under the table of the finished picture, written from what the caches promise."""
    count = len(data["prompts"])
    stale_labels = sum(1 for before, after in zip(labels_of(data, 0), labels_of(data, 2)) if before != after)
    first, second = data["runs"][0][0], data["runs"][2][0]
    return [
        f"runs 1 and 2, {first}: {count} calls and then 0, both ways",
        f"run 3 as shipped, {second} and a new instruction: 0 calls, and {stale_labels} of {count} labels are stale",
        f"run 3 with the rule: {count} calls and 0 stale labels; run 4: 0 calls",
        f"in all {count} calls as shipped and {2 * count} with the rule; the cache holds {count} labels, or {2 * count}",
        f"practice: as text, two requests shared the key mabc; as a JSON list, {2 * count} requests have {2 * count} keys",
    ]


class FurtherInputs(unittest.TestCase):
    """After each rest the figure replays two further sets of twelve prompts for the same two teachers, and turns away any
    input it could not draw truthfully. These pin both further sets to the lesson's functions, and the limits to their
    edges."""

    def claims_hold(self, data, trace, what):
        """What the captions say of an input, checked another way: the trace is what the caches promise, every condition
        holds of it, and the real functions, called as the lesson calls them with real caches, do what the captions say:
        run 1 asks the old teacher for every prompt, both ways, and run 2 for none; as shipped the new teacher is never
        asked, and the labels stay the old teacher's, of which stale counts those the new teacher would not give; with the
        rule run 3 asks the new teacher for every prompt and run 4 for none; the caches hold one label for each prompt,
        under the prompt, and two, under each teacher, instruction and prompt; and the practice answer's keys are text,
        one for each request, from which the three parts read back."""
        self.assertEqual(trace, trace_worked_out(data), what)
        for claim, holds in conditions(data):
            self.assertTrue(holds(), f"{what}: {claim}")
        prompts = data["prompts"]
        (first, old), (second, new) = data["runs"][0], data["runs"][2]
        shipped, ruled = {}, {}
        asked = {"shipped": [], "rule": []}
        labels = {"shipped": [], "rule": []}
        for model, instruction in data["runs"]:
            for side, cache, make_key in (("shipped", shipped, key_shipped), ("rule", ruled, key_complete)):
                calls = []
                labels[side].append(label_all(prompts, model, instruction, cache, make_key, calls))
                asked[side].append(calls)
        self.assertEqual(asked["shipped"], [[(first, prompt) for prompt in prompts], [], [], []], f"{what}: as shipped only run 1 asks")
        self.assertEqual(asked["rule"], [[(first, prompt) for prompt in prompts], [], [(second, prompt) for prompt in prompts], []], f"{what}: with the rule run 3 asks the new teacher")
        self.assertEqual(labels["shipped"], [labels_of(data, 0)] * 4, f"{what}: as shipped every run gives the old teacher's labels")
        self.assertEqual(labels["rule"], [labels_of(data, 0)] * 2 + [labels_of(data, 2)] * 2, f"{what}: with the rule each run gives its own teacher's labels")
        self.assertEqual([stale(labels["shipped"][2], second, new, prompts), stale(labels["rule"][2], second, new, prompts)], [len(trace["runs"][2]["shipped"]["stale"]), 0], what)
        self.assertEqual([set(shipped), set(ruled)], [set(prompts), {(first, old, prompt) for prompt in prompts} | {(second, new, prompt) for prompt in prompts}], what)
        keys = {practice_answer.text_key(model, instruction, prompt) for model, instruction in (data["runs"][0], data["runs"][-1]) for prompt in prompts}
        self.assertEqual(len(keys), 2 * len(prompts), what)
        self.assertTrue(all(isinstance(key, str) and tuple(json.loads(key)) in set(ruled) for key in keys), what)
        self.assertEqual([practice_answer.text_key_shipped("m", "ab", "c"), practice_answer.text_key_shipped("m", "a", "bc")], ["mabc", "mabc"], what)
        self.assertEqual([caption for _, _, caption in captions_of(trace)], captions_worked_out(data), what)
        self.assertEqual(lines_of(trace), lines_worked_out(data), what)

    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        """After each rest the figure replays two further sets of twelve prompts (alternate-inputs.json), labelled by the
        lesson's two teachers with its two instructions: a web shop's help desk, where four prompts ask for a refund, so
        that as shipped those four labels stay billing where the new teacher gives refund; then a school's IT desk, where
        two prompts are about logging in, so that as shipped those two stay outage where the new teacher gives account.
        Each trace (alternate-traces.json) is what the real functions give, and the captions say what was found."""
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        traces = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))
        self.assertEqual(len(inputs), 2)
        self.assertEqual([derive_trace(data) for data in inputs], traces)
        own = own_prompts()
        self.assertEqual(derive_trace(own), derive_trace(), "the lesson's own prompts are traced as before")
        for data, trace, what in zip([own, *inputs], [derive_trace(), *traces], ["the lesson", "the shop", "the school"]):
            self.assertEqual(list(data), FIELDS, what)
            self.assertEqual(limits_broken(data), [], what)
            self.claims_hold(data, trace, what)
        for data in inputs:
            self.assertEqual({key: data[key] for key in ("old", "new", "runs")}, {key: own[key] for key in ("old", "new", "runs")}, "the same two teachers and instructions")
        every = [derive_trace(), *traces]
        features = [(data["prompts"][0], trace["runs"][2]["shipped"]["stale"][0], len(trace["runs"][2]["shipped"]["stale"]),
                     tuple(sorted({trace["runs"][2]["rule"]["labels"][place] for place in trace["runs"][2]["shipped"]["stale"]})))
                    for data, trace in zip([own, *inputs], every)]
        for one in range(3):
            for other in range(one + 1, 3):
                for which, value in enumerate(features[one]):
                    self.assertNotEqual(value, features[other][which], f"each further input is another set than the lesson's: {one}, {other}, {which}")
        self.assertEqual([[set(data["prompts"]) & set(other["prompts"]) for other in [own, *inputs] if other is not data] for data in [own, *inputs]], [[set(), set()]] * 3, "no prompt is in two sets")
        # Which labels are stale, what shipped for them and what the new teacher gives.
        self.assertEqual([(stale_places, [trace["runs"][0]["shipped"]["labels"][place] for place in stale_places], [trace["runs"][2]["rule"]["labels"][place] for place in stale_places])
                          for trace in every for stale_places in [trace["runs"][2]["shipped"]["stale"]]], [
            ([0, 3, 5, 8, 9], ["billing", "outage", "billing", "outage", "billing"], ["refund", "account", "refund", "account", "refund"]),
            ([2, 5, 8, 10], ["billing"] * 4, ["refund"] * 4),
            ([1, 6], ["outage"] * 2, ["account"] * 2)])
        self.assertEqual([(trace["cache"], trace["calls"], trace["practice"], [(row["shipped"]["calls"], row["rule"]["calls"], len(row["rule"]["stale"])) for row in trace["runs"]]) for trace in every],
                         [({"shipped": 12, "rule": 24}, {"shipped": 12, "rule": 24}, {"shared": "mabc", "keys": 24}, [(12, 12, 0), (0, 0, 0), (0, 12, 0), (0, 0, 0)])] * 3)
        # The prompts of each further set, as the figure writes them.
        self.assertEqual([data["prompts"] for data in inputs], [
            ["checkout page is down", "charged twice for one order", "refund for a jacket that never came", "change my delivery address",
             "invoice for my company", "refund to the old card", "error when applying a coupon", "where do I track my parcel",
             "partial refund for a broken lid", "payment error at checkout", "cancel my order and refund it", "add a gift note to my order"],
            ["projector in room 12 is down", "cannot log in to the grade book", "new laptop for a teacher", "printer error on the second floor",
             "invoice from the software vendor", "wifi is down in the gym", "log in fails on the library PCs", "reset a student email account",
             "charge for the lost tablet", "add a class to the timetable", "error 404 on the school website", "order more headphones"]])
        self.assertEqual([caption for _, _, caption in captions_of(derive_trace())], PUBLISHED_CAPTIONS, "the lesson's own captions are as before")
        self.assertEqual([[caption for _, _, caption in captions_of(trace)] for trace in traces], FURTHER_CAPTIONS)
        for trace in traces:
            for _, seconds, caption in captions_of(trace):
                self.assertLessEqual(len(caption) / seconds, 60)
                self.assertNotRegex(caption, "[\u2014\u2013]")

    def test_the_limits_of_the_figure_turn_away_what_it_cannot_draw_each_at_its_edge(self):
        """Each input at an edge is drawn, or refused at the limit it breaks: the same inputs as the node suite, whose
        model refuses each at the first of these keys, with its reason. Every limit refuses an input first, and a
        condition worked out here fails exactly where a limit does."""
        cases = limit_cases()
        self.assertEqual((len(cases), len({name for name, _, _ in cases})), (100, 100))
        for name, data, keys in cases:
            with self.subTest(name):
                self.assertEqual(limits_broken(data), keys)
                self.assertEqual(drawable(data), not keys)
        drawn = {name: data for name, data, keys in cases if not keys}
        self.assertEqual(len(drawn), 23)
        self.assertEqual({keys[0] for _, _, keys in cases if keys}, set(LIMITS), "every limit refuses an input first")
        # Where the two languages part, the limits refuse the input in both, or both draw it alike: True is no text in
        # either; a character beyond the basic plane is two in JavaScript and one in Python, and is no printable ASCII in
        # either; and an instruction, which is never drawn, may hold any text, a lone surrogate too.
        by_name = {name: data for name, data, _ in cases}
        self.assertEqual((isinstance(True, str), len("\U0001f600")), (False, 1))
        for name, key in (("runs whose teacher is true", "runs"), ("a prompt that is true", "prompt"), ("a new teacher with a character beyond the basic plane", "teachers"),
                          ("a prompt with a character beyond the basic plane", "prompt"), ("a prompt with a lone surrogate", "prompt"),
                          ("a new instruction that ends in a lone surrogate, which is never drawn", None), ("a new instruction that ends in a letter past ASCII, which is never drawn", None),
                          ("an input with a fifth field named __proto__", "fields")):
            self.assertEqual(limits_broken(by_name[name]), [key] if key else [], name)
        # A prompt starts at 28 px, 6.3 px a character: 36 end at 254.8, 1.2 px short of the cursor at 256, and 37 at
        # 261.1. The teacher box ends at 882: the old teacher's name, from 778, ends at 878.8 with 16 characters and at
        # 885.1 with 17, and the new one's, from 794, at 875.9 with 13 and at 882.2 with 14. The note of the fifth stale
        # label arrives 3.0 s into its step, and of a sixth 3.4 s, after the line as shipped begins at 3.2 s.
        self.assertEqual((COUNT, SEVERAL, MOST_STALE, LONGEST, NAMES, CHAR), (12, 2, 5, 36, [16, 13], 6.3))
        self.assertEqual([round(28 + length * CHAR, 6) for length in (36, 37)], [254.8, 261.1])
        self.assertEqual([round(778 + 16 * CHAR, 6), round(778 + 17 * CHAR, 6), round(794 + 13 * CHAR, 6), round(794 + 14 * CHAR, 6)], [878.8, 885.1, 875.9, 882.2])
        self.assertEqual([round(0.6 + 0.4 * (stale_labels - 1) + 0.8, 6) for stale_labels in (5, 6)], [3.0, 3.4])
        self.assertEqual([prompt_fits("x" * 36), prompt_fits("x" * 37), name_fits("x" * 16, 8), name_fits("x" * 17, 8), name_fits("x" * 13, 24), name_fits("x" * 14, 24),
                          notes_in_time(5), notes_in_time(6)], [True, False, True, False, True, False, True, False])
        for name, data in drawn.items():
            with self.subTest(name):
                trace = derive_trace(data)
                self.claims_hold(data, trace, name)
                self.assertTrue(all(len(caption) / seconds <= 60 for _, seconds, caption in captions_of(trace)), name)

    def test_every_input_the_limits_allow_is_drawn_and_every_other_is_refused(self):
        """The lesson's first 0 to 15 prompts, with three more after its twelve; its prompt 5 of 1 to 40 letters; its prompt
        11 an a and then each character from 30 to 128; twelve prompts of which the first 0 to 12 ask for a refund; the
        shop's prompts with the first 0 to 8 of those that keep their label turned into log-ins; the old teacher's name of
        1 to 20 letters, and the new teacher's; and the lesson's prompt 12 made prompt 1 to 12: the limits draw exactly
        those every condition holds of, worked out here, 1, 36, 95, 4, 2, 16, 13 and 1 of each, and
        refuse every other. The captions of each are read at 60 characters a second at most. The node suite holds the
        model to the same counts."""
        allowed = dict.fromkeys(SWEEP_KINDS, 0)
        swept = dict.fromkeys(SWEEP_KINDS, 0)
        fastest = 0
        longest = 0
        for kind, what, data in sweep_inputs():
            swept[kind] += 1
            allow = drawable(data)
            self.assertEqual(limits_broken(data) == [], allow, what)
            if allow:
                allowed[kind] += 1
                trace = derive_trace(data)
                self.claims_hold(data, trace, what)
                fastest = max([fastest] + [len(caption) / seconds for _, seconds, caption in captions_of(trace)])
                longest = max([longest] + [len(line) for line in lines_worked_out(data)])
        self.assertEqual(swept, {"counts": 16, "lengths": 40, "characters": 99, "refunds": 13, "logins": 9, "old names": 20, "new names": 20, "repeats": 12})
        self.assertEqual((allowed, longest), ({"counts": 1, "lengths": 36, "characters": 95, "refunds": 4, "logins": 2, "old names": 16, "new names": 13, "repeats": 1}, 93), "the counts allowed, and the longest line under the table in the sweep")
        self.assertLessEqual(fastest, 60)


def own_prompts():
    """The lesson's own input, as the fixture holds it."""
    return json.loads((FIXTURES / "prompts.json").read_text(encoding="utf-8"))


if __name__ == "__main__":
    unittest.main()
