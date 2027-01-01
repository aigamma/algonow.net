"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly on files in a temporary
directory: every reading of an output file is compared with one made another
way (lesson_support.py). The last pin the page's animation, its further
inputs and the limits of what it can draw. The seeded property checks and the
measurement of what shipped live beside this file in test_measurements.py."""
import copy
import functools
import json
import os
import re
import tempfile
import unittest
from unittest import mock

from lesson_support import FIXTURES, PACKAGE, expected, label_another_way, read_another_way, read_text, run_alone, run_source_alone, write_text
from labeling_resume import practice_answer, solution
from labeling_resume.solution import KILLED_AT, PROMPTS, WORDS, finished, killed_run, label_all, label_all_shipped, teacher, whole_run

IDS = [prompt["id"] for prompt in PROMPTS]
LABELS = {prompt["id"]: label_another_way(prompt["text"]) for prompt in PROMPTS}
CUT = '{"id": "p06", "lab'


def line_of(name):
    return json.dumps({"id": name, "label": LABELS[name]}) + "\n"


def state(kill_at=0):
    return {"calls": 0, "kill_at": kill_at}


class InAFolder(unittest.TestCase):
    """A test with a temporary directory of its own, and a path in it."""
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.path = os.path.join(folder.name, "labels.jsonl")
        self.other = os.path.join(folder.name, "other.jsonl")


class WorkedExample(InAFolder):
    def test_solution_prints_exactly_the_expected_output_when_run_alone(self):
        result, left = run_alone("solution.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-output.txt"))
        self.assertEqual(left, ["solution.py"], "the run leaves no file behind: its output files were in a temporary directory")

    def test_the_lesson_input_is_eight_prompts_and_a_stand_in_for_the_teacher(self):
        self.assertEqual(IDS, [f"p{number:02d}" for number in range(1, 9)])
        self.assertEqual(len({prompt["text"] for prompt in PROMPTS}), 8)
        self.assertEqual(KILLED_AT, 6)
        self.assertEqual(LABELS, {"p01": "billing", "p02": "login", "p03": "refund", "p04": "export", "p05": "billing", "p06": "login", "p07": "plan", "p08": "export"})
        self.assertEqual([teacher(prompt, state()) for prompt in PROMPTS], list(LABELS.values()), "the stand-in answers as its rules say, worked out another way")
        self.assertEqual(len(WORDS), 7)
        self.assertEqual(teacher({"id": "x", "text": "Nothing that a rule knows"}, state()), "other")
        self.assertEqual(teacher({"id": "x", "text": "REFUND after I was CHARGED"}, state()), "billing", "the first rule that fits decides, in any case of letters")

    def test_the_stand_in_counts_its_calls_and_one_of_them_never_returns(self):
        counting = state(kill_at=3)
        self.assertEqual(teacher(PROMPTS[0], counting), "billing")
        self.assertEqual(teacher(PROMPTS[1], counting), "login")
        with self.assertRaisesRegex(ConnectionError, "the run was killed"):
            teacher(PROMPTS[2], counting)
        self.assertEqual(counting["calls"], 3, "the call that was killed is counted: it was made")
        self.assertEqual(teacher(PROMPTS[2], counting), "refund", "the stand-in goes on after it")
        never = state(kill_at=0)
        for prompt in PROMPTS * 3:
            teacher(prompt, never)
        self.assertEqual(never["calls"], 24)

    def test_append_adds_to_the_end_of_a_file_and_write_starts_it_again(self):
        with open(self.path, "a", encoding="utf-8", newline="\n") as handle:
            handle.write("one\n")
        with open(self.path, "a", encoding="utf-8", newline="\n") as handle:
            handle.write("two\n")
        self.assertEqual(read_text(self.path), "one\ntwo\n", "append makes the file when it is not there, and keeps what is")
        with open(self.path, "w", encoding="utf-8", newline="\n") as handle:
            handle.write("three\n")
        self.assertEqual(read_text(self.path), "three\n", "write throws away what was there")
        record = {"id": "p01", "label": "billing"}
        self.assertEqual(json.dumps(record), '{"id": "p01", "label": "billing"}')
        self.assertEqual(json.loads(json.dumps(record)), record)
        with self.assertRaises(json.JSONDecodeError):
            json.loads(CUT)
        self.assertTrue(issubclass(json.JSONDecodeError, ValueError))
        self.assertEqual("a\nb\n".split("\n"), ["a", "b", ""], "after the last line break comes one empty piece")
        self.assertEqual(("a\nb".endswith("\n"), "a\nb\n".endswith("\n")), (False, True))

    def test_what_shipped_writes_nothing_until_the_run_is_done(self):
        killed = state(kill_at=6)
        with self.assertRaises(ConnectionError):
            label_all_shipped(PROMPTS, self.path, killed)
        self.assertEqual(killed["calls"], 6)
        self.assertFalse(os.path.exists(self.path), "six calls were made, and not one label is on disk")
        again = state()
        label_all_shipped(PROMPTS, self.path, again)
        self.assertEqual(again["calls"], 8, "the next run starts from the first prompt")
        self.assertEqual(read_text(self.path), "".join(line_of(name) for name in IDS))
        third = state()
        label_all_shipped(PROMPTS[:2], self.path, third)
        self.assertEqual((third["calls"], read_text(self.path)), (2, line_of("p01") + line_of("p02")), "and a run that is done writes the file anew")

    def test_finished_reads_whole_records_and_counts_the_lines_that_are_none(self):
        self.assertEqual(finished(self.path), ({}, 0, True), "a file that is not there yet is an empty one")
        write_text(self.path, "")
        self.assertEqual(finished(self.path), ({}, 0, True))
        whole = "".join(line_of(name) for name in IDS[:5])
        write_text(self.path, whole)
        self.assertEqual(finished(self.path), ({name: LABELS[name] for name in IDS[:5]}, 0, True))
        write_text(self.path, whole + CUT)
        self.assertEqual(finished(self.path), ({name: LABELS[name] for name in IDS[:5]}, 1, False), "a line that was cut off is no record, and the file does not end with a whole line")
        write_text(self.path, whole + CUT + "\n" + line_of("p06"))
        self.assertEqual(finished(self.path), ({name: LABELS[name] for name in IDS[:6]}, 1, True), "the same cut line with records after it")
        write_text(self.path, whole[:-1])
        self.assertEqual(finished(self.path), ({name: LABELS[name] for name in IDS[:5]}, 0, False), "a last record that is whole but has no line break after it")
        write_text(self.path, "\n\n" + line_of("p01") + "   \n" + line_of("p02") + "\n")
        self.assertEqual(finished(self.path), ({"p01": "billing", "p02": "login"}, 0, True), "blank lines are neither records nor broken")

    def test_only_a_record_with_an_id_and_a_label_counts(self):
        texts = ['7\n', '"p01"\n', '["p01", "billing"]\n', '{"id": "p01"}\n', '{"label": "billing"}\n', '{}\n', 'null\n',
                 '{"id": "p01", "label": "billing"} trailing\n', "{'id': 'p01', 'label': 'billing'}\n"]
        for text in texts:
            write_text(self.path, text)
            self.assertEqual(finished(self.path), ({}, 1, True), text)
        write_text(self.path, '{"id": "p01", "label": "billing", "seconds": 0.8}\n{"label": null, "id": "p02"}\n')
        self.assertEqual(finished(self.path), ({"p01": "billing", "p02": None}, 0, True), "more fields do no harm, and the order of the fields does not matter")
        write_text(self.path, line_of("p01") + '{"id": "p01", "label": "refund"}\n' + line_of("p02"))
        self.assertEqual(finished(self.path), ({"p01": "refund", "p02": "login"}, 0, True), "a later record of an id replaces an earlier one")
        write_text(self.path, line_of("p01").replace("\n", "\r\n") + line_of("p02").replace("\n", "\r\n"))
        self.assertEqual(finished(self.path), ({"p01": "billing", "p02": "login"}, 0, True), "a file with the line breaks of another system reads the same")
        for text in texts + ["", CUT, line_of("p03") + CUT + "\n" + line_of("p04"), "\n" + line_of("p01") + "{}\n" + CUT]:
            write_text(self.path, text)
            self.assertEqual(finished(self.path), read_another_way(text), text)

    def test_the_rule_writes_every_label_as_it_arrives(self):
        fresh = state()
        self.assertEqual(label_all(PROMPTS, self.path, fresh), 0, "the file had nothing")
        self.assertEqual((fresh["calls"], read_text(self.path)), (8, "".join(line_of(name) for name in IDS)))
        seen = []
        real = solution.teacher

        def watching(prompt, counting):
            seen.append(read_text(self.other).count("\n"))
            return real(prompt, counting)

        with mock.patch.object(solution, "teacher", watching):
            label_all(PROMPTS, self.other, state())
        self.assertEqual(seen, [0, 1, 2, 3, 4, 5, 6, 7], "when the teacher is asked for a label, every label before it is already in the file")

    def test_a_run_that_is_killed_leaves_its_labels_and_the_next_one_asks_for_the_rest(self):
        killed = state(kill_at=6)
        with self.assertRaises(ConnectionError):
            label_all(PROMPTS, self.path, killed)
        self.assertEqual(killed["calls"], 6)
        self.assertEqual(read_text(self.path), "".join(line_of(name) for name in IDS[:5]), "five labels are on disk")
        second = state()
        self.assertEqual(label_all(PROMPTS, self.path, second), 5, "the labels the file had before")
        self.assertEqual(second["calls"], 3)
        self.assertEqual(read_text(self.path), "".join(line_of(name) for name in IDS))
        third = state()
        before = read_text(self.path)
        self.assertEqual((label_all(PROMPTS, self.path, third), third["calls"], read_text(self.path)), (8, 0, before), "a run with nothing left to do asks nothing and changes nothing")

    def test_a_line_that_was_cut_off_is_ended_before_a_record_is_added(self):
        with self.assertRaises(ConnectionError):
            label_all(PROMPTS, self.path, state(kill_at=6))
        with open(self.path, "a", encoding="utf-8", newline="\n") as handle:
            handle.write(CUT)
        self.assertEqual(finished(self.path), ({name: LABELS[name] for name in IDS[:5]}, 1, False))
        second = state()
        label_all(PROMPTS, self.path, second)
        self.assertEqual(second["calls"], 3, "p06 has no record, so it is asked for again, with p07 and p08")
        self.assertEqual(read_text(self.path), "".join(line_of(name) for name in IDS[:5]) + CUT + "\n" + "".join(line_of(name) for name in IDS[5:]))
        self.assertEqual(finished(self.path), (LABELS, 1, True), "the cut line stays in the file as a line that is no record")
        glued = "".join(line_of(name) for name in IDS[:5]) + CUT + line_of("p06")
        write_text(self.other, glued)
        self.assertEqual(finished(self.other)[0].get("p06"), None, "without that line break, the record of p06 would be part of the cut line, and lost")

    def test_killed_during_any_call_the_two_runs_make_nine_calls(self):
        for kill_at in range(1, 9):
            for cut in (False, True):
                path = self.path + f".{kill_at}.{cut}"
                first = state(kill_at)
                with self.assertRaises(ConnectionError):
                    label_all(PROMPTS, path, first)
                if cut:
                    with open(path, "a", encoding="utf-8", newline="\n") as handle:
                        handle.write(json.dumps({"id": IDS[kill_at - 1], "label": "x"})[:11])
                second = state()
                self.assertEqual(label_all(PROMPTS, path, second), kill_at - 1)
                self.assertEqual((first["calls"], second["calls"]), (kill_at, 8 - (kill_at - 1)), "one call is lost with the kill, and no label is paid for twice")
                self.assertEqual(finished(path), (LABELS, 1 if cut else 0, True))
                self.assertEqual(finished(path), read_another_way(read_text(path)))
            shipped_first, shipped_second = state(kill_at), state()
            with self.assertRaises(ConnectionError):
                label_all_shipped(PROMPTS, self.other, shipped_first)
            label_all_shipped(PROMPTS, self.other, shipped_second)
            self.assertEqual(shipped_first["calls"] + shipped_second["calls"], kill_at + 8, "as shipped, every call before the kill is made again")

    def test_a_label_in_the_file_is_kept_and_a_new_prompt_is_asked_for(self):
        write_text(self.path, '{"id": "p03", "label": "checked by a person"}\n')
        counting = state()
        self.assertEqual(label_all(PROMPTS, self.path, counting), 1)
        self.assertEqual(counting["calls"], 7, "p03 has a record, so the teacher is not asked about it")
        labels = finished(self.path)[0]
        self.assertEqual(labels["p03"], "checked by a person")
        self.assertEqual(list(labels), ["p03", "p01", "p02", "p04", "p05", "p06", "p07", "p08"], "the file is in the order in which the labels arrived")
        more = PROMPTS + [{"id": "p09", "text": "Refund the second charge"}, {"id": "p10", "text": "Add a seat"}]
        later = state()
        self.assertEqual((label_all(more, self.path, later), later["calls"]), (8, 2))
        self.assertEqual((finished(self.path)[0]["p09"], finished(self.path)[0]["p10"]), ("refund", "other"))
        self.assertEqual(label_all([], self.other, state()), 0)
        self.assertEqual(read_text(self.other), "", "no prompts: the file is made, and empty")

    def test_the_two_runs_of_the_demonstration(self):
        self.assertEqual(killed_run(label_all_shipped, self.path), 6)
        self.assertFalse(os.path.exists(self.path))
        self.assertEqual(whole_run(label_all_shipped, self.path), 8)
        self.assertEqual(killed_run(label_all, self.other), 6)
        self.assertEqual(len(finished(self.other)[0]), 5)
        self.assertEqual(whole_run(label_all, self.other), 3)
        self.assertEqual(finished(self.other), finished(self.path))

    def test_inputs_are_not_modified(self):
        prompts = copy.deepcopy(PROMPTS)
        label_all(PROMPTS, self.path, state())
        label_all_shipped(PROMPTS, self.other, state())
        first, second = finished(self.path), finished(self.path)
        self.assertEqual(first, second)
        self.assertIsNot(first[0], second[0])
        self.assertEqual(PROMPTS, prompts)
        self.assertEqual(read_text(self.path), read_text(self.other), "a run that is not killed leaves the same file either way")


class PracticeVariation(InAFolder):
    def edited_starter(self, body):
        """The starter with its finished_by replaced by `body`."""
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        start = starter.index("def finished_by(path, name):")
        end = starter.index("def shown(labels):")
        return starter[:start] + body + "\n\n\n" + starter[end:]

    def first_line_of(self, body):
        result = run_source_alone(self.edited_starter(body))
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stderr, "", "a wrong version is reported without a traceback")
        self.assertEqual(len(result.stdout.splitlines()), 1)
        return result.stdout.splitlines()[0]

    def version(self, record_lines, check=True):
        """A finished_by that reads the file as finished does and handles a parsed record with `record_lines`."""
        exists = '''    if not os.path.exists(path):
        return {}, 0, True
''' if check else ""
        return f'''def finished_by(path, name):
{exists}    with open(path, encoding="utf-8", newline="\\n") as handle:
        text = handle.read()
    labels = {{}}
    broken = 0
    for line in text.split("\\n"):
        if line.strip() == "":
            continue
        try:
            record = json.loads(line)
        except json.JSONDecodeError:
            broken += 1
            continue
{record_lines}
    return labels, broken, text == "" or text.endswith("\\n")'''

    RIGHT = '''        if not (isinstance(record, dict) and "id" in record and "label" in record):
            broken += 1
        elif record.get("teacher") == name:
            labels[record["id"]] = record["label"]'''

    def test_starter_reports_not_ok_as_shipped(self):
        result, left = run_alone("starter.py")
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), "NOT OK: the teacher t2 made two records, p03 refund and p01 invoice, and only those count for it; got: p01 invoice, p02 login, p03 refund, p04 export\n")
        self.assertEqual(result.stderr, "", "the starter fails on purpose and without a traceback")
        self.assertEqual(left, ["starter.py"])

    def test_starter_check_catches_a_version_that_sorts_the_teachers_out_after_the_last_record_has_won(self):
        late = '''def finished_by(path, name):
    labels, broken, whole = finished(path)
    if not os.path.exists(path):
        return labels, broken, whole
    with open(path, encoding="utf-8", newline="\\n") as handle:
        text = handle.read()
    by = {}
    for line in text.split("\\n"):
        try:
            record = json.loads(line)
        except json.JSONDecodeError:
            continue
        if isinstance(record, dict) and "id" in record:
            by[record["id"]] = record.get("teacher")
    kept = {}
    for key, label in labels.items():
        if by[key] == name:
            kept[key] = label
    return kept, broken, whole'''
        self.assertEqual(self.first_line_of(late), "NOT OK: for the teacher t1, p01 is billing and p02 is login: the later record of p01 is by t2, and does not replace it; got: p02 login")

    def test_starter_check_catches_a_version_that_reads_the_teacher_with_square_brackets(self):
        brackets = self.version(self.RIGHT.replace('record.get("teacher")', 'record["teacher"]'))
        self.assertEqual(self.first_line_of(brackets), "NOT OK: the record of p04 names no teacher, and reading its teacher with square brackets raises KeyError: use record.get")

    def test_starter_check_catches_a_version_that_gives_a_record_without_a_teacher_to_every_teacher(self):
        generous = self.version(self.RIGHT.replace('record.get("teacher")', 'record.get("teacher", name)'))
        self.assertTrue(self.first_line_of(generous).endswith("got: p03 refund, p01 invoice, p04 export"))

    def test_starter_check_catches_a_version_that_counts_another_teachers_record_as_a_broken_line(self):
        harsh = self.version('''        if isinstance(record, dict) and "id" in record and "label" in record and record.get("teacher") == name:
            labels[record["id"]] = record["label"]
        else:
            broken += 1''')
        self.assertEqual(self.first_line_of(harsh), "NOT OK: one line is no record, the one that was cut off, and the file does not end with a whole line; got: 4 and False")

    def test_starter_check_catches_a_version_that_keeps_the_records_of_the_other_teachers(self):
        inverted = self.version(self.RIGHT.replace('record.get("teacher") == name', 'record.get("teacher") != name'))
        self.assertTrue(self.first_line_of(inverted).endswith("got: p01 billing, p02 login, p04 export"))

    def test_starter_check_catches_a_version_that_cannot_read_a_file_that_is_not_there(self):
        self.assertEqual(self.first_line_of(self.version(self.RIGHT, check=False)),
                         "NOT OK: a file that is not there yet is an empty one: finished_by returns ({}, 0, True) for it, as finished does")

    def test_starter_check_catches_a_version_that_reads_a_missing_file_as_one_that_was_cut_off(self):
        wrong = self.version(self.RIGHT).replace("        return {}, 0, True\n", "        return {}, 0, False\n")
        self.assertEqual(self.first_line_of(wrong), "NOT OK: a teacher with no record has no finished label, and a file that is not there is an empty one; got: none and ({}, 0, False)")

    def test_a_version_that_skips_the_other_teachers_with_continue_also_prints_the_expected_output(self):
        other = self.version('''        if not isinstance(record, dict) or "id" not in record or "label" not in record:
            broken += 1
            continue
        if record.get("teacher") != name:
            continue
        labels[record["id"]] = record["label"]''')
        result = run_source_alone(self.edited_starter(other))
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))

    def test_answer_prints_exactly_the_expected_output_when_run_alone(self):
        result, left = run_alone("practice_answer.py")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, "")
        self.assertEqual(result.stdout.replace("\r\n", "\n"), expected("expected-practice-output.txt"))
        self.assertEqual(left, ["practice_answer.py"])

    def test_answer_counts_only_the_records_of_the_named_teacher(self):
        by, lines = practice_answer.finished_by, practice_answer.LINES
        self.assertEqual(len(lines), 6)
        text = "\n".join(lines)
        write_text(self.path, text)
        self.assertEqual(by(self.path, "t2"), ({"p03": "refund", "p01": "invoice"}, 1, False))
        self.assertEqual(by(self.path, "t1"), ({"p01": "billing", "p02": "login"}, 1, False))
        self.assertEqual(by(self.path, "t3"), ({}, 1, False))
        self.assertEqual(by(self.path, None), ({"p04": "export"}, 1, False), "a record that names no teacher is by no teacher")
        self.assertEqual(by(self.other, "t2"), ({}, 0, True), "a file that is not there yet")
        self.assertEqual(practice_answer.finished(self.path), ({"p01": "invoice", "p02": "login", "p03": "refund", "p04": "export"}, 1, False), "the worked function counts them all")
        self.assertEqual(practice_answer.finished(self.path), finished(self.path), "the practice file has the worked function unchanged")
        texts = [text, text + "\n", "", '{"id": "a", "label": "x", "teacher": "t2"}\n{"id": "a", "label": "y", "teacher": "t2"}\n{"id": "a", "label": "z", "teacher": "t1"}\n',
                 '7\n{"id": "a", "teacher": "t2"}\n{"id": "b", "label": "x", "teacher": "t2"}\n', '{"id": "a", "label": "x", "teacher": ["t2"]}\n']
        for sample in texts:
            write_text(self.path, sample)
            for name in ("t1", "t2", "t9", None):
                self.assertEqual(by(self.path, name), read_another_way(sample, teacher=name), (sample, name))
        write_text(self.path, texts[3])
        self.assertEqual(by(self.path, "t2")[0], {"a": "y"}, "of two records by the same teacher the later one counts, and a later one by another teacher does not replace it")
        self.assertEqual(practice_answer.shown({}), "none")
        self.assertEqual(practice_answer.shown({"p03": "refund", "p01": "invoice"}), "p03 refund, p01 invoice")

    def test_answer_and_starter_differ_only_inside_the_marked_region(self):
        answer = (PACKAGE / "practice_answer.py").read_text(encoding="utf-8")
        starter = (PACKAGE / "starter.py").read_text(encoding="utf-8")
        text = (PACKAGE / "solution.py").read_text(encoding="utf-8")
        self.assertEqual(answer.count("# --- answer begins ---"), 1)
        self.assertEqual(answer.count("# --- answer ends ---"), 1)

        def segment(source, start, end=None):
            return source[source.index(start):source.index(end) if end else None]

        first = "import json"
        self.assertEqual(segment(answer, first, "# --- answer begins ---"), segment(starter, first, "def finished_by(path, name):"))
        self.assertEqual(segment(answer, "def shown(labels):"), segment(starter, "def shown(labels):"))
        self.assertEqual(segment(starter, "def finished(path):", "def finished_by("), segment(text, "def finished(path):", "def label_all("), "the practice has the worked example's finished, unchanged")


def derive_trace(data=None):
    """Everything the animation shows, from the real functions: the prompts
    with the labels the stand-in gives them, the calls and the state of the
    file for both runs as shipped and with the rule, the cut line, and the
    practice variation. Of the lesson's own job, or of any input of the same
    fields, whose prompts, rules and kill the real functions are given in
    place of the lesson's."""
    if data is None:
        prompts, words, killed_at, cut, lines = PROMPTS, WORDS, KILLED_AT, CUT, practice_answer.LINES
    else:
        prompts, cut, lines = data["prompts"], data["cut"], data["practice"]["lines"]
        words = [tuple(rule) for rule in data["words"]]
        killed_at = int(data["killedAt"])       # JSON's 4.0 is the whole number 4, as JavaScript reads it
    ids = [prompt["id"] for prompt in prompts]
    with mock.patch.object(solution, "PROMPTS", prompts), mock.patch.object(solution, "WORDS", words), \
            mock.patch.object(solution, "KILLED_AT", killed_at), tempfile.TemporaryDirectory() as folder:
        old_path = os.path.join(folder, "shipped.jsonl")
        old_first = killed_run(label_all_shipped, old_path)
        old_between = finished(old_path)
        old_second = whole_run(label_all_shipped, old_path)
        old_after = finished(old_path)
        new_path = os.path.join(folder, "labels.jsonl")
        new_first = killed_run(label_all, new_path)
        with open(new_path, "a", encoding="utf-8", newline="\n") as handle:
            handle.write(cut)
        new_between = finished(new_path)
        new_second = whole_run(label_all, new_path)
        new_after = finished(new_path)
        new_lines = read_text(new_path).split("\n")[:-1]
        practice_path = os.path.join(folder, "practice.jsonl")
        write_text(practice_path, "\n".join(lines))
        by = {name: practice_answer.finished_by(practice_path, name) for name in ("t1", "t2")}
    asked = [name for name in ids if name not in new_between[0]]
    return {
        "prompts": [{"id": prompt["id"], "text": prompt["text"], "label": new_after[0][prompt["id"]]} for prompt in prompts],
        "killedAt": killed_at,
        "cut": cut,
        "shipped": {"first": {"calls": old_first, "labels": len(old_between[0])}, "second": {"calls": old_second, "labels": len(old_after[0])},
                    "calls": old_first + old_second, "twice": old_first + old_second - len(old_after[0]) - 1},
        "rule": {"first": {"calls": new_first, "labels": list(new_between[0]), "broken": new_between[1], "whole": new_between[2]},
                 "second": {"calls": new_second, "asked": asked, "labels": len(new_after[0]), "broken": new_after[1], "whole": new_after[2]},
                 "calls": new_first + new_second, "twice": new_first + new_second - len(new_after[0]) - 1, "lines": new_lines},
        "practice": {"t1": by["t1"][0], "t2": by["t2"][0], "broken": by["t2"][1], "whole": by["t2"][2]},
    }


# The limits of the figure (labelingResumeModel.js), mirrored in its order: the model refuses, with the first limit an
# input breaks, any job whose steps it cannot tell truthfully or whose picture it cannot hold.
PREFIX = "these prompts cannot be drawn truthfully: "
FIELDS = ["prompts", "words", "killedAt", "cut", "practice"]
FEWEST = 4
MOST = 8
FIRST_KILL = 3
LATEST_KILL = 6
RIGHT = 886
LONGEST_LINE = 136
PACE = 60
DURATION = {"intro": 4.0, "shippedKilled": 4.4, "shippedAgain": 4.4, "ruleKilled": 4.6, "ruleRead": 4.2, "ruleAgain": 4.4, "totals": 4.0, "practice": 4.4}
LIMITS = ["fields", "prompts", "prompt", "id", "ids", "text", "words", "word", "label", "kill", "note", "cut", "practice", "lines", "teachers",
          "line", "pace"]
FURTHER_CAPTIONS = [
    [
        "6 prompts go to a teacher that is paid for every call. The first run of the job is killed during call 4.",
        "As shipped, the labels are kept in memory until the run is done. It is killed during call 4, and the file has 0 labels.",
        "The next run starts from the first prompt: 6 calls. That makes 10 calls for 6 labels, and 3 labels paid for twice.",
        "With the rule, every label is written as it arrives. The same kill leaves 3 labels in the file, and half a line.",
        "The next run reads the file first. It finds 3 labels, and 1 line that is no record, which counts as nothing.",
        "So it asks for c104, c105 and c106 only: 3 calls. That makes 7 calls for 6 labels, and 0 paid for twice.",
        "The call that the kill came in is lost either way. Every label before it is paid for once with the rule, and twice as shipped.",
        "Practice variation: a newer teacher takes over, and only its records count. For t2 those are c102 and c104, and for t1 c101, c102 and c103.",
    ],
    [
        "8 prompts go to a teacher that is paid for every call. The first run of the job is killed during call 3.",
        "As shipped, the labels are kept in memory until the run is done. It is killed during call 3, and the file has 0 labels.",
        "The next run starts from the first prompt: 8 calls. That makes 11 calls for 8 labels, and 2 labels paid for twice.",
        "With the rule, every label is written as it arrives. The same kill leaves 2 labels in the file, and half a line.",
        "The next run reads the file first. It finds 2 labels, and 1 line that is no record, which counts as nothing.",
        "So it asks for q3, q4, q5, q6, q7 and q8 only: 6 calls. That makes 9 calls for 8 labels, and 0 paid for twice.",
        "The call that the kill came in is lost either way. Every label before it is paid for once with the rule, and twice as shipped.",
        "Practice variation: a newer teacher takes over, and only its records count. For t2 those are q2, q4 and q5, and for t1 q1 and q2.",
    ],
]
ID = re.compile(r"[A-Za-z][A-Za-z0-9]{0,11}")
# The names of those an id could be that every JavaScript object already has: the run looks each id up with `in`,
# which finds them on an object that holds no label at all.
EVERY_OBJECT = {"constructor", "toString", "valueOf"}
TEXT = re.compile(r"[\x20-\x7e]+")
WORD = re.compile(r"[a-z]+(?: [a-z]+)*")
LABEL = re.compile(r"[a-z]{1,12}")
# A line of the practice: a record as json.dumps writes it, with an id, a label, and the teacher t1 or t2 or none.
RECORD = re.compile(r'\{"id": "([A-Za-z][A-Za-z0-9]*)", "label": "[a-z]+"(?:, "teacher": "(t[12])")?\}')
# The start of such a record, cut before its end: each piece of a record in turn, each but the first only after the
# whole of the one before it, and the record stopped anywhere before its closing brace.
PIECES = [*'{"id": "', "[A-Za-z][A-Za-z0-9]*", *'", "label": "', "[a-z]+", *'", "teacher": "', "t", "[12]", '"']
CUT_RECORD = re.compile(functools.reduce(lambda rest, piece: f"(?:{re.escape(piece) if len(piece) == 1 else piece}{rest})?", reversed(PIECES), ""))


def keyed(value, keys):
    """A mapping of exactly these keys, as JSON reads an object."""
    return isinstance(value, dict) and len(value) == len(keys) and all(key in value for key in keys)


def is_number(value):
    """A number, as JavaScript reads it from JSON: a bool is no number."""
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def is_whole(value):
    """A whole number, as JavaScript reads it from JSON: 4.0 is the whole number 4, and a number too large for a double
    is Infinity, which is no whole number."""
    if not is_number(value):
        return False
    try:
        return float(value).is_integer()
    except OverflowError:
        return False


def joined(values):
    """Values joined as the captions join them: with commas, and the last with and."""
    words = [str(value) for value in values]
    return "".join(words) if len(words) < 2 else f"{', '.join(words[:-1])} and {words[-1]}"


def label_of(text, words):
    """The label the stand-in gives a text: that of the first rule whose word is in the text in small letters."""
    lowered = text.lower()
    return next((label for word, label in words if word in lowered), "other")


def is_cut_record(line):
    """The start of a record of the practice, cut before its end, as a kill leaves it."""
    return line != "" and CUT_RECORD.fullmatch(line) is not None


def practice_line(practice):
    """The line of the practice at the foot, as the figure writes it."""
    return f"practice: of the records of two teachers, only those of the named one count: {joined(list(practice['t2']))} for t2"


def captions_of(trace):
    """The figure's eight captions of a trace, with the seconds each is on show, as buildTimeline writes them."""
    prompts, killed_at, shipped, rule, practice = trace["prompts"], trace["killedAt"], trace["shipped"], trace["rule"], trace["practice"]
    texts = [
        ("intro", f"{len(prompts)} prompts go to a teacher that is paid for every call. The first run of the job is killed during call {killed_at}."),
        ("shippedKilled", f"As shipped, the labels are kept in memory until the run is done. It is killed during call {shipped['first']['calls']}, "
                          f"and the file has {shipped['first']['labels']} labels."),
        ("shippedAgain", f"The next run starts from the first prompt: {shipped['second']['calls']} calls. That makes {shipped['calls']} calls for "
                         f"{shipped['second']['labels']} labels, and {shipped['twice']} labels paid for twice."),
        ("ruleKilled", f"With the rule, every label is written as it arrives. The same kill leaves {len(rule['first']['labels'])} labels in the file, and half a line."),
        ("ruleRead", f"The next run reads the file first. It finds {len(rule['first']['labels'])} labels, and {rule['first']['broken']} line that is no record, "
                     "which counts as nothing."),
        ("ruleAgain", f"So it asks for {joined(rule['second']['asked'])} only: {rule['second']['calls']} calls. That makes {rule['calls']} calls for "
                      f"{rule['second']['labels']} labels, and {rule['twice']} paid for twice."),
        ("totals", "The call that the kill came in is lost either way. Every label before it is paid for once with the rule, and twice as shipped."),
        ("practice", f"Practice variation: a newer teacher takes over, and only its records count. For t2 those are {joined(list(practice['t2']))}, "
                     f"and for t1 {joined(list(practice['t1']))}."),
    ]
    return [(kind, DURATION[kind], text) for kind, text in texts]


def first_broken(data):
    """The key of the first limit an input breaks, in the model's order, or None when the figure draws it."""
    if not keyed(data, FIELDS):
        return "fields"
    prompts, words, killed_at, cut, practice = (data[name] for name in FIELDS)
    if not (isinstance(prompts, list) and FEWEST <= len(prompts) <= MOST):
        return "prompts"
    if not all(keyed(each, ["id", "text"]) for each in prompts):
        return "prompt"
    if not all(isinstance(each["id"], str) and ID.fullmatch(each["id"]) and each["id"] not in EVERY_OBJECT for each in prompts):
        return "id"
    ids = [each["id"] for each in prompts]
    if len(set(ids)) != len(ids):
        return "ids"
    if not all(isinstance(each["text"], str) and TEXT.fullmatch(each["text"]) for each in prompts):
        return "text"
    if not (isinstance(words, list) and all(isinstance(rule, list) and len(rule) == 2 for rule in words)):
        return "words"
    if not all(isinstance(rule[0], str) and WORD.fullmatch(rule[0]) for rule in words):
        return "word"
    if not all(isinstance(rule[1], str) and LABEL.fullmatch(rule[1]) for rule in words):
        return "label"
    if not (is_whole(killed_at) and FIRST_KILL <= killed_at <= len(prompts) - 1):
        return "kill"
    if killed_at > LATEST_KILL:
        return "note"
    killed = prompts[int(killed_at) - 1]
    record = json.dumps({"id": killed["id"], "label": label_of(killed["text"], words)})
    if not (isinstance(cut, str) and 0 < len(cut) < len(record) and record.startswith(cut)):
        return "cut"
    if not keyed(practice, ["lines"]):
        return "practice"
    lines = practice["lines"]
    if not (isinstance(lines, list) and lines and all(isinstance(line, str) and (RECORD.fullmatch(line) or (place == len(lines) - 1 and is_cut_record(line)))
                                                      for place, line in enumerate(lines))):
        return "lines"
    records = [RECORD.fullmatch(line) for line in lines]
    teachers = [match[2] if match else None for match in records]
    newer = {match[1] for match in records if match and match[2] == "t2"}
    if not ("t1" in teachers and "t2" in teachers and max(place for place, name in enumerate(teachers) if name == "t1") < teachers.index("t2")
            and len(newer) >= 2):
        return "teachers"
    trace = derive_trace(data)
    if len(practice_line(trace["practice"])) > LONGEST_LINE:
        return "line"
    if any(len(text) / seconds > PACE for _, seconds, text in captions_of(trace)):
        return "pace"
    return None


def limits_broken(data):
    """The key of the first limit an input breaks, which the model refuses it at, in a list; empty when it is drawn."""
    key = first_broken(data)
    return [key] if key else []


GONE = "@gone@"
# Inputs at the edges of the limits: the same list, under the same names, as the node suite's. Each is the lesson's
# job, the comments or the queries with changes, a path and a value each (GONE takes the name away), or
# a whole input. Each is drawn (key None), or refused at the first limit it breaks.
LIMIT_CASES = json.loads(r"""[
  {"name": "an input without its cut", "base": "lesson", "changes": [[["cut"], "@gone@"]], "key": "fields"},
  {"name": "an input without its words", "base": "lesson", "changes": [[["words"], "@gone@"]], "key": "fields"},
  {"name": "an input with a further field", "base": "lesson", "changes": [[["seed"], 1]], "key": "fields"},
  {"name": "an input that is a list", "base": null, "input": [], "key": "fields"},
  {"name": "an input that is null", "base": null, "input": null, "key": "fields"},
  {"name": "an input that is a number", "base": null, "input": 6, "key": "fields"},
  {"name": "an input with its cut under another name", "base": "lesson", "changes": [[["cut"], "@gone@"], [["cutLine"], "{\"id\": \"p06\", \"lab"]], "key": "fields"},
  {"name": "three prompts", "base": "lesson", "changes": [[["prompts"], [{"id": "p01", "text": "I was charged twice this month"}, {"id": "p02", "text": "The reset link never arrives"}, {"id": "p03", "text": "Where is my refund"}]], [["killedAt"], 2], [["cut"], "{\"id\": \"p02\""]], "key": "prompts"},
  {"name": "nine prompts", "base": "lesson", "changes": [[["prompts"], [{"id": "p01", "text": "I was charged twice this month"}, {"id": "p02", "text": "The reset link never arrives"}, {"id": "p03", "text": "Where is my refund"}, {"id": "p04", "text": "Export the invoices as CSV"}, {"id": "p05", "text": "My card was declined"}, {"id": "p06", "text": "I cannot sign in on my phone"}, {"id": "p07", "text": "Cancel my plan"}, {"id": "p08", "text": "The export is missing a column"}, {"id": "p09", "text": "Charged again after I cancelled"}]]], "key": "prompts"},
  {"name": "no prompts", "base": "lesson", "changes": [[["prompts"], []]], "key": "prompts"},
  {"name": "prompts that are an object", "base": "lesson", "changes": [[["prompts"], {"p01": "I was charged twice this month"}]], "key": "prompts"},
  {"name": "prompts that are text", "base": "lesson", "changes": [[["prompts"], "p01 p02 p03 p04"]], "key": "prompts"},
  {"name": "one prompt", "base": "lesson", "changes": [[["prompts"], [{"id": "p01", "text": "I was charged twice this month"}]]], "key": "prompts"},
  {"name": "prompts that are text of six letters", "base": "lesson", "changes": [[["prompts"], "p01p02"]], "key": "prompts"},
  {"name": "four prompts, killed during call 3", "base": "lesson", "changes": [[["prompts"], [{"id": "p01", "text": "I was charged twice this month"}, {"id": "p02", "text": "The reset link never arrives"}, {"id": "p03", "text": "Where is my refund"}, {"id": "p04", "text": "Export the invoices as CSV"}]], [["killedAt"], 3], [["cut"], "{\"id\": \"p03\", \"label\": \"ref"]], "key": null},
  {"name": "the queries less their last, killed during call 6", "base": "queries", "changes": [[["prompts"], [{"id": "q1", "text": "buy running shoes size 10"}, {"id": "q2", "text": "how to tie a bowline knot"}, {"id": "q3", "text": "gmail login page"}, {"id": "q4", "text": "pizza near me open now"}, {"id": "q5", "text": "price of a used kayak"}, {"id": "q6", "text": "how to fix a flat tire"}, {"id": "q7", "text": "weather tomorrow"}]], [["killedAt"], 6], [["cut"], "{\"id\": \"q6\""]], "key": null},
  {"name": "a prompt without its text", "base": "lesson", "changes": [[["prompts", 3, "text"], "@gone@"]], "key": "prompt"},
  {"name": "a prompt with a further field", "base": "lesson", "changes": [[["prompts", 3, "label"], "export"]], "key": "prompt"},
  {"name": "a prompt that is text", "base": "lesson", "changes": [[["prompts", 3], "Export the invoices as CSV"]], "key": "prompt"},
  {"name": "a prompt that is null", "base": "lesson", "changes": [[["prompts", 3], null]], "key": "prompt"},
  {"name": "a prompt that is a list", "base": "lesson", "changes": [[["prompts", 3], ["p04", "Export the invoices as CSV"]]], "key": "prompt"},
  {"name": "a prompt with its text under another name", "base": "lesson", "changes": [[["prompts", 3], {"id": "p04", "txt": "Export the invoices as CSV"}]], "key": "prompt"},
  {"name": "an id of 12 characters", "base": "lesson", "changes": [[["prompts", 7, "id"], "p08abcdefghi"]], "key": null},
  {"name": "an id of 13 characters", "base": "lesson", "changes": [[["prompts", 7, "id"], "p08abcdefghij"]], "key": "id"},
  {"name": "an id of one letter", "base": "lesson", "changes": [[["prompts", 7, "id"], "q"]], "key": null},
  {"name": "an id that begins with a digit", "base": "lesson", "changes": [[["prompts", 7, "id"], "8p"]], "key": "id"},
  {"name": "an id with an underscore", "base": "lesson", "changes": [[["prompts", 7, "id"], "p_8"]], "key": "id"},
  {"name": "an id with a dash", "base": "lesson", "changes": [[["prompts", 7, "id"], "p-8"]], "key": "id"},
  {"name": "an empty id", "base": "lesson", "changes": [[["prompts", 7, "id"], ""]], "key": "id"},
  {"name": "an id that is a number", "base": "lesson", "changes": [[["prompts", 7, "id"], 8]], "key": "id"},
  {"name": "an id that every object has: constructor", "base": "lesson", "changes": [[["prompts", 7, "id"], "constructor"]], "key": "id"},
  {"name": "an id that every object has: toString", "base": "lesson", "changes": [[["prompts", 7, "id"], "toString"]], "key": "id"},
  {"name": "an id that every object has: valueOf", "base": "lesson", "changes": [[["prompts", 7, "id"], "valueOf"]], "key": "id"},
  {"name": "an id that every object has, asked before the kill", "base": "lesson", "changes": [[["prompts", 0, "id"], "valueOf"]], "key": "id"},
  {"name": "an id Constructor, with a capital", "base": "lesson", "changes": [[["prompts", 7, "id"], "Constructor"]], "key": null},
  {"name": "an id toStrings", "base": "lesson", "changes": [[["prompts", 7, "id"], "toStrings"]], "key": null},
  {"name": "an id with capitals and digits", "base": "lesson", "changes": [[["prompts", 7, "id"], "TKT2026X9"]], "key": null},
  {"name": "the killed prompt renamed, with its cut", "base": "lesson", "changes": [[["prompts", 5, "id"], "Z9"], [["cut"], "{\"id\": \"Z9\", \"lab"]], "key": null},
  {"name": "an id given twice", "base": "lesson", "changes": [[["prompts", 1, "id"], "p01"]], "key": "ids"},
  {"name": "an id given twice, after the kill", "base": "lesson", "changes": [[["prompts", 7, "id"], "p07"]], "key": "ids"},
  {"name": "ids that differ only in case", "base": "lesson", "changes": [[["prompts", 7, "id"], "P08"]], "key": null},
  {"name": "an empty text", "base": "lesson", "changes": [[["prompts", 6, "text"], ""]], "key": "text"},
  {"name": "a text with a tab", "base": "lesson", "changes": [[["prompts", 6, "text"], "Cancel\tmy plan"]], "key": "text"},
  {"name": "a text with a new line", "base": "lesson", "changes": [[["prompts", 6, "text"], "Cancel\nmy plan"]], "key": "text"},
  {"name": "a text with an accented letter", "base": "lesson", "changes": [[["prompts", 6, "text"], "Annulez mon abonnement, s'il vous plaît"]], "key": "text"},
  {"name": "a text with a dotted capital I", "base": "lesson", "changes": [[["prompts", 6, "text"], "CANCEL MY PLAN İ"]], "key": "text"},
  {"name": "a text that is a number", "base": "lesson", "changes": [[["prompts", 6, "text"], 7]], "key": "text"},
  {"name": "a text of one space", "base": "lesson", "changes": [[["prompts", 6, "text"], " "]], "key": null},
  {"name": "a text with a tilde and braces", "base": "lesson", "changes": [[["prompts", 6, "text"], "~{cancel} my plan"]], "key": null},
  {"name": "a text in capitals", "base": "lesson", "changes": [[["prompts", 6, "text"], "CANCEL MY PLAN"]], "key": null},
  {"name": "words that are an object", "base": "lesson", "changes": [[["words"], {"charged": "billing"}]], "key": "words"},
  {"name": "a rule of three", "base": "lesson", "changes": [[["words", 2], ["reset", "login", "password"]]], "key": "words"},
  {"name": "a rule of one", "base": "lesson", "changes": [[["words", 2], ["reset"]]], "key": "words"},
  {"name": "a rule that is text", "base": "lesson", "changes": [[["words", 2], "reset login"]], "key": "words"},
  {"name": "a rule that is text of two letters", "base": "lesson", "changes": [[["words", 2], "ab"]], "key": "words"},
  {"name": "no words at all", "base": "lesson", "changes": [[["words"], []]], "key": null},
  {"name": "a rule that gives the label other", "base": "lesson", "changes": [[["words", 6], ["cancel", "other"]]], "key": null},
  {"name": "a word with a capital", "base": "lesson", "changes": [[["words", 0, 0], "Charged"]], "key": "word"},
  {"name": "a word with two spaces", "base": "lesson", "changes": [[["words", 3, 0], "sign  in"]], "key": "word"},
  {"name": "a word that ends with a space", "base": "lesson", "changes": [[["words", 3, 0], "sign "]], "key": "word"},
  {"name": "a word that begins with a space", "base": "lesson", "changes": [[["words", 3, 0], " in"]], "key": "word"},
  {"name": "an empty word", "base": "lesson", "changes": [[["words", 0, 0], ""]], "key": "word"},
  {"name": "a word with a digit", "base": "lesson", "changes": [[["words", 0, 0], "charged2"]], "key": "word"},
  {"name": "a word that is a number", "base": "lesson", "changes": [[["words", 0, 0], 7]], "key": "word"},
  {"name": "a word of three words", "base": "lesson", "changes": [[["words", 3, 0], "sign in on"]], "key": null},
  {"name": "a label of 12 letters", "base": "lesson", "changes": [[["words", 0, 1], "billingissue"]], "key": null},
  {"name": "a label of 13 letters", "base": "lesson", "changes": [[["words", 0, 1], "billingissues"]], "key": "label"},
  {"name": "a label of one letter", "base": "lesson", "changes": [[["words", 0, 1], "b"]], "key": null},
  {"name": "an empty label", "base": "lesson", "changes": [[["words", 0, 1], ""]], "key": "label"},
  {"name": "a label with a capital", "base": "lesson", "changes": [[["words", 0, 1], "Billing"]], "key": "label"},
  {"name": "a label with a space", "base": "lesson", "changes": [[["words", 0, 1], "bill ing"]], "key": "label"},
  {"name": "a label with a digit", "base": "lesson", "changes": [[["words", 0, 1], "billing2"]], "key": "label"},
  {"name": "a label that is null", "base": "lesson", "changes": [[["words", 0, 1], null]], "key": "label"},
  {"name": "a kill during call 2", "base": "lesson", "changes": [[["killedAt"], 2], [["cut"], "{\"id\": \"p02\""]], "key": "kill"},
  {"name": "a kill during call 3", "base": "lesson", "changes": [[["killedAt"], 3], [["cut"], "{\"id\": \"p03\""]], "key": null},
  {"name": "a kill during call 0", "base": "lesson", "changes": [[["killedAt"], 0]], "key": "kill"},
  {"name": "a kill during call -1", "base": "lesson", "changes": [[["killedAt"], -1]], "key": "kill"},
  {"name": "a kill during the last call", "base": "lesson", "changes": [[["killedAt"], 8], [["cut"], "{\"id\": \"p08\""]], "key": "kill"},
  {"name": "a kill during call 6.5", "base": "lesson", "changes": [[["killedAt"], 6.5]], "key": "kill"},
  {"name": "a kill during call 6.0", "base": "lesson", "changes": [[["killedAt"], 6.0]], "key": null},
  {"name": "a kill during call \"6\"", "base": "lesson", "changes": [[["killedAt"], "6"]], "key": "kill"},
  {"name": "a kill during call true", "base": "lesson", "changes": [[["killedAt"], true]], "key": "kill"},
  {"name": "a kill during call null", "base": "lesson", "changes": [[["killedAt"], null]], "key": "kill"},
  {"name": "a kill during call 1e20", "base": "lesson", "changes": [[["killedAt"], 1e+20]], "key": "kill"},
  {"name": "four prompts, a kill during call 4", "base": "lesson", "changes": [[["prompts"], [{"id": "p01", "text": "I was charged twice this month"}, {"id": "p02", "text": "The reset link never arrives"}, {"id": "p03", "text": "Where is my refund"}, {"id": "p04", "text": "Export the invoices as CSV"}]], [["killedAt"], 4], [["cut"], "{\"id\": \"p04\""]], "key": "kill"},
  {"name": "the comments killed during call 5", "base": "comments", "changes": [[["killedAt"], 5], [["cut"], "{\"id\": \"c105\", \"label\": \"ab"]], "key": null},
  {"name": "the comments killed during call 6", "base": "comments", "changes": [[["killedAt"], 6], [["cut"], "{\"id\": \"c106\""]], "key": "kill"},
  {"name": "a kill during call 7", "base": "lesson", "changes": [[["killedAt"], 7], [["cut"], "{\"id\": \"p07\", \"label\": \"pl"]], "key": "note"},
  {"name": "the queries killed during call 7", "base": "queries", "changes": [[["killedAt"], 7], [["cut"], "{\"id\": \"q7\""]], "key": "note"},
  {"name": "the queries killed during call 6", "base": "queries", "changes": [[["killedAt"], 6], [["cut"], "{\"id\": \"q6\", \"label\": \"how"]], "key": null},
  {"name": "an empty cut line", "base": "lesson", "changes": [[["cut"], ""]], "key": "cut"},
  {"name": "a cut line of the whole record", "base": "lesson", "changes": [[["cut"], "{\"id\": \"p06\", \"label\": \"login\"}"]], "key": "cut"},
  {"name": "a cut line of the whole record and its new line", "base": "lesson", "changes": [[["cut"], "{\"id\": \"p06\", \"label\": \"login\"}\n"]], "key": "cut"},
  {"name": "a cut line of all but the closing brace", "base": "lesson", "changes": [[["cut"], "{\"id\": \"p06\", \"label\": \"login\""]], "key": null},
  {"name": "a cut line of one brace", "base": "lesson", "changes": [[["cut"], "{"]], "key": null},
  {"name": "a cut line of the call before the kill", "base": "lesson", "changes": [[["cut"], "{\"id\": \"p05\", \"lab"]], "key": "cut"},
  {"name": "a cut line of another label", "base": "lesson", "changes": [[["cut"], "{\"id\": \"p06\", \"label\": \"billing"]], "key": "cut"},
  {"name": "a cut line without its spaces", "base": "lesson", "changes": [[["cut"], "{\"id\":\"p06\""]], "key": "cut"},
  {"name": "a cut line that is a number", "base": "lesson", "changes": [[["cut"], 6]], "key": "cut"},
  {"name": "a cut line that is null", "base": "lesson", "changes": [[["cut"], null]], "key": "cut"},
  {"name": "a cut line of a label given by no rule", "base": "lesson", "changes": [[["prompts", 5, "text"], "Nothing works"], [["cut"], "{\"id\": \"p06\", \"label\": \"oth"]], "key": null},
  {"name": "a cut line of the label the words no longer give", "base": "lesson", "changes": [[["words", 3, 1], "access"], [["cut"], "{\"id\": \"p06\", \"label\": \"log"]], "key": "cut"},
  {"name": "a cut line short of the label the words now give", "base": "lesson", "changes": [[["words", 3, 1], "access"]], "key": null},
  {"name": "a practice that is a list", "base": "lesson", "changes": [[["practice"], ["{\"id\": \"p01\", \"label\": \"billing\", \"teacher\": \"t1\"}", "{\"id\": \"p02\", \"label\": \"login\", \"teacher\": \"t1\"}", "{\"id\": \"p03\", \"label\": \"refund\", \"teacher\": \"t2\"}", "{\"id\": \"p01\", \"label\": \"invoice\", \"teacher\": \"t2\"}", "{\"id\": \"p04\", \"label\": \"export\"}", "{\"id\": \"p05\", \"lab"]]], "key": "practice"},
  {"name": "a practice with a further field", "base": "lesson", "changes": [[["practice", "teacher"], "t2"]], "key": "practice"},
  {"name": "a practice without its lines", "base": "lesson", "changes": [[["practice", "lines"], "@gone@"]], "key": "practice"},
  {"name": "a practice that is null", "base": "lesson", "changes": [[["practice"], null]], "key": "practice"},
  {"name": "no lines in the practice", "base": "lesson", "changes": [[["practice", "lines"], []]], "key": "lines"},
  {"name": "lines that are text", "base": "lesson", "changes": [[["practice", "lines"], "{\"id\": \"p01\", \"label\": \"billing\", \"teacher\": \"t1\"}\n{\"id\": \"p02\", \"label\": \"login\", \"teacher\": \"t1\"}\n{\"id\": \"p03\", \"label\": \"refund\", \"teacher\": \"t2\"}\n{\"id\": \"p01\", \"label\": \"invoice\", \"teacher\": \"t2\"}\n{\"id\": \"p04\", \"label\": \"export\"}\n{\"id\": \"p05\", \"lab"]], "key": "lines"},
  {"name": "a line that is a number", "base": "lesson", "changes": [[["practice", "lines", 4], 4]], "key": "lines"},
  {"name": "a record without its spaces", "base": "lesson", "changes": [[["practice", "lines", 0], "{\"id\":\"p01\",\"label\":\"billing\",\"teacher\":\"t1\"}"]], "key": "lines"},
  {"name": "a record of the teacher t3", "base": "lesson", "changes": [[["practice", "lines", 3], "{\"id\": \"p01\", \"label\": \"invoice\", \"teacher\": \"t3\"}"]], "key": "lines"},
  {"name": "a record whose teacher is null", "base": "lesson", "changes": [[["practice", "lines", 4], "{\"id\": \"p04\", \"label\": \"export\", \"teacher\": null}"]], "key": "lines"},
  {"name": "a record with its fields in another order", "base": "lesson", "changes": [[["practice", "lines", 4], "{\"label\": \"export\", \"id\": \"p04\"}"]], "key": "lines"},
  {"name": "a record with a further field", "base": "lesson", "changes": [[["practice", "lines", 4], "{\"id\": \"p04\", \"label\": \"export\", \"score\": 1}"]], "key": "lines"},
  {"name": "a record with a capital in its label", "base": "lesson", "changes": [[["practice", "lines", 4], "{\"id\": \"p04\", \"label\": \"Export\"}"]], "key": "lines"},
  {"name": "a record whose id begins with a digit", "base": "lesson", "changes": [[["practice", "lines", 4], "{\"id\": \"4p\", \"label\": \"export\"}"]], "key": "lines"},
  {"name": "a record with a space after it", "base": "lesson", "changes": [[["practice", "lines", 4], "{\"id\": \"p04\", \"label\": \"export\"} "]], "key": "lines"},
  {"name": "a cut line that is not the last", "base": "lesson", "changes": [[["practice", "lines", 4], "{\"id\": \"p05\", \"lab"], [["practice", "lines", 5], "{\"id\": \"p04\", \"label\": \"export\"}"]], "key": "lines"},
  {"name": "an empty last line", "base": "lesson", "changes": [[["practice", "lines", 5], ""]], "key": "lines"},
  {"name": "a last line cut without its spaces", "base": "lesson", "changes": [[["practice", "lines", 5], "{\"id\":\"p05\""]], "key": "lines"},
  {"name": "a last line cut in its teacher", "base": "lesson", "changes": [[["practice", "lines", 5], "{\"id\": \"p05\", \"label\": \"billing\", \"teacher\": \"t"]], "key": null},
  {"name": "a last line cut after its teacher", "base": "lesson", "changes": [[["practice", "lines", 5], "{\"id\": \"p05\", \"label\": \"billing\", \"teacher\": \"t2\""]], "key": null},
  {"name": "a last line cut at its first brace", "base": "lesson", "changes": [[["practice", "lines", 5], "{"]], "key": null},
  {"name": "a last line cut in a teacher t3", "base": "lesson", "changes": [[["practice", "lines", 5], "{\"id\": \"p05\", \"label\": \"billing\", \"teacher\": \"t3"]], "key": "lines"},
  {"name": "a last line cut in an id that begins with a digit", "base": "lesson", "changes": [[["practice", "lines", 5], "{\"id\": \"5"]], "key": "lines"},
  {"name": "a whole last line", "base": "lesson", "changes": [[["practice", "lines", 5], "{\"id\": \"p05\", \"label\": \"billing\"}"]], "key": null},
  {"name": "a whole last record of t2", "base": "lesson", "changes": [[["practice", "lines", 5], "{\"id\": \"p05\", \"label\": \"billing\", \"teacher\": \"t2\"}"]], "key": null},
  {"name": "a record whose id is constructor", "base": "lesson", "changes": [[["practice", "lines", 4], "{\"id\": \"constructor\", \"label\": \"export\"}"]], "key": null},
  {"name": "no record of t1", "base": "lesson", "changes": [[["practice", "lines", 0], "{\"id\": \"p01\", \"label\": \"billing\"}"], [["practice", "lines", 1], "{\"id\": \"p02\", \"label\": \"login\"}"]], "key": "teachers"},
  {"name": "no record of t2", "base": "lesson", "changes": [[["practice", "lines", 2], "{\"id\": \"p03\", \"label\": \"refund\", \"teacher\": \"t1\"}"], [["practice", "lines", 3], "{\"id\": \"p01\", \"label\": \"invoice\", \"teacher\": \"t1\"}"]], "key": "teachers"},
  {"name": "a record of t1 after those of t2", "base": "lesson", "changes": [[["practice", "lines", 4], "{\"id\": \"p04\", \"label\": \"export\", \"teacher\": \"t1\"}"]], "key": "teachers"},
  {"name": "a record of t2 before those of t1", "base": "lesson", "changes": [[["practice", "lines", 0], "{\"id\": \"p01\", \"label\": \"billing\", \"teacher\": \"t2\"}"]], "key": "teachers"},
  {"name": "records of t2 of one id", "base": "lesson", "changes": [[["practice", "lines", 3], "{\"id\": \"p03\", \"label\": \"refunds\", \"teacher\": \"t2\"}"]], "key": "teachers"},
  {"name": "one record of t2", "base": "lesson", "changes": [[["practice", "lines", 3], "{\"id\": \"p01\", \"label\": \"invoice\"}"]], "key": "teachers"},
  {"name": "one record of t1", "base": "lesson", "changes": [[["practice", "lines", 1], "{\"id\": \"p02\", \"label\": \"login\"}"]], "key": null},
  {"name": "a record of no teacher between the teachers", "base": "lesson", "changes": [[["practice", "lines", 2], "{\"id\": \"p04\", \"label\": \"export\"}"], [["practice", "lines", 3], "{\"id\": \"p03\", \"label\": \"refund\", \"teacher\": \"t2\"}"], [["practice", "lines", 4], "{\"id\": \"p01\", \"label\": \"invoice\", \"teacher\": \"t2\"}"]], "key": null},
  {"name": "three records of t2, two of one id", "base": "lesson", "changes": [[["practice", "lines", 4], "{\"id\": \"p03\", \"label\": \"refunds\", \"teacher\": \"t2\"}"]], "key": null},
  {"name": "the queries with one record of t2", "base": "queries", "changes": [[["practice", "lines"], ["{\"id\": \"q1\", \"label\": \"purchase\", \"teacher\": \"t1\"}", "{\"id\": \"q2\", \"label\": \"howto\", \"teacher\": \"t1\"}", "{\"id\": \"q3\", \"label\": \"navigate\"}", "{\"id\": \"q2\", \"label\": \"tutorial\", \"teacher\": \"t2\"}"]]], "key": "teachers"},
  {"name": "a practice line of 136 characters, the longest there can be", "base": "lesson", "changes": [[["practice", "lines", 2], "{\"id\": \"p0000000000000000000000000000000000000000000\", \"label\": \"refund\", \"teacher\": \"t2\"}"]], "key": null},
  {"name": "a practice line of 137 characters", "base": "lesson", "changes": [[["practice", "lines", 2], "{\"id\": \"p00000000000000000000000000000000000000000000\", \"label\": \"refund\", \"teacher\": \"t2\"}"]], "key": "line"},
  {"name": "a practice caption of 264 characters, the longest there can be", "base": "lesson", "changes": [[["practice", "lines", 1], "{\"id\": \"p00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000\", \"label\": \"login\", \"teacher\": \"t1\"}"]], "key": null},
  {"name": "a practice caption of 265 characters", "base": "lesson", "changes": [[["practice", "lines", 1], "{\"id\": \"p000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000\", \"label\": \"login\", \"teacher\": \"t1\"}"]], "key": "pace"},
  {"name": "no cut and three prompts, refused at the fields first", "base": "lesson", "changes": [[["cut"], "@gone@"], [["prompts"], [{"id": "p01", "text": "I was charged twice this month"}, {"id": "p02", "text": "The reset link never arrives"}, {"id": "p03", "text": "Where is my refund"}]]], "key": "fields"},
  {"name": "nine prompts and one without its text, refused at the prompts first", "base": "lesson", "changes": [[["prompts"], [{"id": "p01", "text": "I was charged twice this month"}, {"id": "p02", "text": "The reset link never arrives"}, {"id": "p03", "text": "Where is my refund"}, {"id": "p04", "text": "Export the invoices as CSV"}, {"id": "p05", "text": "My card was declined"}, {"id": "p06", "text": "I cannot sign in on my phone"}, {"id": "p07", "text": "Cancel my plan"}, {"id": "p08", "text": "The export is missing a column"}, {"id": "p09"}]]], "key": "prompts"},
  {"name": "a prompt with a further field and an id of 13, refused at the prompt first", "base": "lesson", "changes": [[["prompts", 3, "label"], "export"], [["prompts", 7, "id"], "p08abcdefghij"]], "key": "prompt"},
  {"name": "the id constructor twice, refused at the id first", "base": "lesson", "changes": [[["prompts", 6, "id"], "constructor"], [["prompts", 7, "id"], "constructor"]], "key": "id"},
  {"name": "an id given twice and an empty text, refused at the ids first", "base": "lesson", "changes": [[["prompts", 1, "id"], "p01"], [["prompts", 6, "text"], ""]], "key": "ids"},
  {"name": "an empty text and words that are an object, refused at the text first", "base": "lesson", "changes": [[["prompts", 6, "text"], ""], [["words"], {}]], "key": "text"},
  {"name": "a rule of three and a word with a capital, refused at the words first", "base": "lesson", "changes": [[["words", 2], ["reset", "login", "x"]], [["words", 0, 0], "Charged"]], "key": "words"},
  {"name": "a word with a capital and a label of 13, refused at the word first", "base": "lesson", "changes": [[["words", 0, 0], "Charged"], [["words", 1, 1], "billingissues"]], "key": "word"},
  {"name": "a label of 13 and a kill during call 2, refused at the label first", "base": "lesson", "changes": [[["words", 0, 1], "billingissues"], [["killedAt"], 2]], "key": "label"},
  {"name": "a kill during the last call, after call 6 too, refused at the kill first", "base": "lesson", "changes": [[["killedAt"], 8]], "key": "kill"},
  {"name": "a kill during call 7 and an empty cut, refused at the note first", "base": "lesson", "changes": [[["killedAt"], 7], [["cut"], ""]], "key": "note"},
  {"name": "an empty cut and a practice that is a list, refused at the cut first", "base": "lesson", "changes": [[["cut"], ""], [["practice"], ["{\"id\": \"p01\", \"label\": \"billing\", \"teacher\": \"t1\"}", "{\"id\": \"p02\", \"label\": \"login\", \"teacher\": \"t1\"}", "{\"id\": \"p03\", \"label\": \"refund\", \"teacher\": \"t2\"}", "{\"id\": \"p01\", \"label\": \"invoice\", \"teacher\": \"t2\"}", "{\"id\": \"p04\", \"label\": \"export\"}", "{\"id\": \"p05\", \"lab"]]], "key": "cut"},
  {"name": "a practice with a further field and no lines, refused at the practice first", "base": "lesson", "changes": [[["practice", "teacher"], "t2"], [["practice", "lines"], []]], "key": "practice"},
  {"name": "a record of t3 and no record of t2, refused at the lines first", "base": "lesson", "changes": [[["practice", "lines", 2], "{\"id\": \"p03\", \"label\": \"refund\", \"teacher\": \"t3\"}"], [["practice", "lines", 3], "{\"id\": \"p01\", \"label\": \"invoice\"}"]], "key": "lines"},
  {"name": "records of t2 of one id and a long line, refused at the teachers first", "base": "lesson", "changes": [[["practice", "lines", 2], "{\"id\": \"p00000000000000000000000000000000000000000000000000000000000\", \"label\": \"refund\", \"teacher\": \"t2\"}"], [["practice", "lines", 3], "{\"id\": \"p00000000000000000000000000000000000000000000000000000000000\", \"label\": \"invoice\", \"teacher\": \"t2\"}"]], "key": "teachers"},
  {"name": "a long line and a long caption, refused at the line first", "base": "lesson", "changes": [[["practice", "lines", 2], "{\"id\": \"p00000000000000000000000000000000000000000000\", \"label\": \"refund\", \"teacher\": \"t2\"}"], [["practice", "lines", 1], "{\"id\": \"p00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000\", \"label\": \"login\", \"teacher\": \"t1\"}"]], "key": "line"},
  {"name": "the comments with a seventh comment", "base": "comments", "changes": [[["prompts"], [{"id": "c101", "text": "Buy cheap followers now"}, {"id": "c102", "text": "You are an idiot"}, {"id": "c103", "text": "Thanks for the quick fix"}, {"id": "c104", "text": "Free money if you click here"}, {"id": "c105", "text": "Shut up and read the docs"}, {"id": "c106", "text": "Does this run on Linux"}, {"id": "c107", "text": "Great docs, thank you"}]]], "key": null},
  {"name": "the comments with three more", "base": "comments", "changes": [[["prompts"], [{"id": "c101", "text": "Buy cheap followers now"}, {"id": "c102", "text": "You are an idiot"}, {"id": "c103", "text": "Thanks for the quick fix"}, {"id": "c104", "text": "Free money if you click here"}, {"id": "c105", "text": "Shut up and read the docs"}, {"id": "c106", "text": "Does this run on Linux"}, {"id": "c107", "text": "a"}, {"id": "c108", "text": "a"}, {"id": "c109", "text": "a"}]]], "key": "prompts"},
  {"name": "the comments with their rules in another order", "base": "comments", "changes": [[["words", 0], ["idiot", "abuse"]], [["words", 2], ["buy cheap", "spam"]]], "key": null},
  {"name": "the comments with a cut line of the call before the kill", "base": "comments", "changes": [[["cut"], "{\"id\": \"c103\", \"label\": \"pr"]], "key": "cut"},
  {"name": "the queries with a practice that ends with a cut line", "base": "queries", "changes": [[["practice", "lines"], ["{\"id\": \"q1\", \"label\": \"purchase\", \"teacher\": \"t1\"}", "{\"id\": \"q2\", \"label\": \"howto\", \"teacher\": \"t1\"}", "{\"id\": \"q3\", \"label\": \"navigate\"}", "{\"id\": \"q2\", \"label\": \"tutorial\", \"teacher\": \"t2\"}", "{\"id\": \"q4\", \"label\": \"local\", \"teacher\": \"t2\"}", "{\"id\": \"q5\", \"label\": \"purchase\", \"teacher\": \"t2\"}", "{\"id\": \"q6\", \"label\": \"how"]]], "key": null},
  {"name": "the queries with the practice of the comments", "base": "queries", "changes": [[["practice"], {"lines": ["{\"id\": \"c101\", \"label\": \"spam\", \"teacher\": \"t1\"}", "{\"id\": \"c102\", \"label\": \"abuse\", \"teacher\": \"t1\"}", "{\"id\": \"c103\", \"label\": \"praise\", \"teacher\": \"t1\"}", "{\"id\": \"c102\", \"label\": \"harassment\", \"teacher\": \"t2\"}", "{\"id\": \"c104\", \"label\": \"spam\", \"teacher\": \"t2\"}", "{\"id\": \"c105\", \"label\": \"abu"]}]], "key": null}
]""")


def input_of(case):
    """The input of an edge case: its base with its changes made, or its whole input."""
    if case["base"] is None:
        return copy.deepcopy(case["input"])
    lesson = json.loads((FIXTURES / "prompts.json").read_text(encoding="utf-8"))
    comments, queries = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
    data = copy.deepcopy({"lesson": lesson, "comments": comments, "queries": queries}[case["base"]])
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
        self.assertEqual(data, {"prompts": PROMPTS, "words": [list(pair) for pair in WORDS], "killedAt": KILLED_AT, "cut": CUT, "practice": {"lines": practice_answer.LINES}})
        self.assertIn(f"handle.write('{CUT}')", (PACKAGE / "solution.py").read_text(encoding="utf-8"), "the cut line of the fixture is the one the demonstration writes")

    def test_expected_trace_is_what_the_solution_does(self):
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), derive_trace())


PUBLISHED_CAPTIONS = [
    "8 prompts go to a teacher that is paid for every call. The first run of the job is killed during call 6.",
    "As shipped, the labels are kept in memory until the run is done. It is killed during call 6, and the file has 0 labels.",
    "The next run starts from the first prompt: 8 calls. That makes 14 calls for 8 labels, and 5 labels paid for twice.",
    "With the rule, every label is written as it arrives. The same kill leaves 5 labels in the file, and half a line.",
    "The next run reads the file first. It finds 5 labels, and 1 line that is no record, which counts as nothing.",
    "So it asks for p06, p07 and p08 only: 3 calls. That makes 9 calls for 8 labels, and 0 paid for twice.",
    "The call that the kill came in is lost either way. Every label before it is paid for once with the rule, and twice as shipped.",
    "Practice variation: a newer teacher takes over, and only its records count. For t2 those are p03 and p01, and for t1 p01 and p02.",
]


def record_of(name, label):
    """A record as json.dumps writes it, written out again: each name and each value between quotes, a colon and a space
    after each name, a comma and a space between the two."""
    return '{"id": "' + name + '", "label": "' + label + '"}'


def worked_out(data):
    """Everything the figure shows of a job, worked out another way: the label of each prompt found by looking for each
    rule's word at every place of its text, both in capitals, the first rule that is there deciding; as shipped the
    first run makes the calls up to the one the kill came in and leaves the file as it was, and the next run asks every
    prompt; with the rule the first run makes as many calls and leaves a record of each call before the kill, then the
    cut line, and the next run asks from the call of the kill on, so that the file ends with the records before the cut
    line, the cut line and the rest, each record written out again; and the practice read another way
    (read_another_way of lesson_support.py), with the records of each teacher."""
    prompts, words, cut = data["prompts"], data["words"], data["cut"]
    kill = int(data["killedAt"])
    count = len(prompts)

    def label(text):
        upper = text.upper()
        for word, name in words:
            if any(upper[place:place + len(word)] == word.upper() for place in range(len(upper))):
                return name
        return "other"

    labels = [label(prompt["text"]) for prompt in prompts]
    ids = [prompt["id"] for prompt in prompts]
    records = [record_of(name, labels[place]) for place, name in enumerate(ids)]
    text = "\n".join(data["practice"]["lines"])
    older, newer = read_another_way(text, "t1"), read_another_way(text, "t2")
    return {
        "prompts": [{"id": prompt["id"], "text": prompt["text"], "label": labels[place]} for place, prompt in enumerate(prompts)],
        "killedAt": kill,
        "cut": cut,
        "shipped": {"first": {"calls": kill, "labels": 0}, "second": {"calls": count, "labels": count}, "calls": kill + count, "twice": kill - 1},
        "rule": {"first": {"calls": kill, "labels": ids[:kill - 1], "broken": 1, "whole": False},
                 "second": {"calls": count - kill + 1, "asked": ids[kill - 1:], "labels": count, "broken": 1, "whole": True},
                 "calls": count + 1, "twice": 0, "lines": records[:kill - 1] + [cut] + records[kill - 1:]},
        "practice": {"t1": older[0], "t2": newer[0], "broken": newer[1], "whole": newer[2]},
    }


class FurtherInputs(unittest.TestCase):
    """After each rest the figure replays two further labeling jobs, and turns away any input it could not draw
    truthfully. These pin both further jobs to the lesson's functions, and the limits to their edges."""

    def claims_hold(self, data, trace, what):
        """What the captions say of a job, checked another way: the trace is what worked_out finds; 4 to 8 prompts, whose
        first run is killed during a call from the third to the one before the last, and the sixth at the latest, so
        that as shipped two labels or more are paid for twice and the next run with the rule makes two calls or more, in
        the plural; the cut line is the start of the record of the call the kill came in, with no closing brace, so that
        it is no record; each id once; one call lost either way; and in the practice the records of t1 and then those of
        t2, of two ids or more."""
        worked = worked_out(data)
        self.assertEqual(trace, worked, what)
        count, kill = len(worked["prompts"]), worked["killedAt"]
        self.assertTrue(FEWEST <= count <= MOST and FIRST_KILL <= kill <= min(count - 1, LATEST_KILL), f"{what}: a kill from the third call to the one before the last")
        shipped, rule = worked["shipped"], worked["rule"]
        self.assertTrue(shipped["twice"] >= 2 and rule["second"]["calls"] >= 2, f"{what}: labels paid for twice, and calls of the next run, in the plural")
        killed = worked["prompts"][kill - 1]
        record = record_of(killed["id"], killed["label"])
        self.assertTrue(0 < len(worked["cut"]) < len(record) and record.startswith(worked["cut"]) and "}" not in worked["cut"], f"{what}: the cut line is the start of the record of the call of the kill")
        self.assertEqual(len({each["id"] for each in worked["prompts"]}), count, f"{what}: each id once")
        self.assertEqual((shipped["calls"] - count - shipped["twice"], rule["calls"] - count - rule["twice"], shipped["twice"], rule["twice"]), (1, 1, kill - 1, 0), f"{what}: one call lost either way")
        teachers = [json.loads(line).get("teacher") for line in data["practice"]["lines"] if line.endswith("}")]
        self.assertTrue("t1" in teachers and "t2" in teachers and len(teachers) - 1 - teachers[::-1].index("t1") < teachers.index("t2"), f"{what}: the records of t1 and then those of t2")
        self.assertGreaterEqual(len(worked["practice"]["t2"]), 2, f"{what}: two ids or more for t2")

    def test_further_inputs_of_the_animation_are_what_the_solution_does(self):
        """After each rest the figure replays two further labeling jobs (alternate-inputs.json): six comments, c101 to
        c106, labeled for a moderation model, whose first run is killed during the fourth call while the line of c104 is
        written, cut off in its label; then eight search queries, q1 to q8, labeled by intent, whose first run is killed
        during the third call, the earliest the figure tells, and whose practice file ends with a whole line. Each trace
        (alternate-traces.json) is what the real functions give on real files with the job's prompts, rules and kill,
        and the captions say what was found."""
        inputs = json.loads((FIXTURES / "alternate-inputs.json").read_text(encoding="utf-8"))
        traces = json.loads((FIXTURES / "alternate-traces.json").read_text(encoding="utf-8"))
        self.assertEqual(len(inputs), 2)
        self.assertEqual([derive_trace(data) for data in inputs], traces)
        own = json.loads((FIXTURES / "prompts.json").read_text(encoding="utf-8"))
        self.assertEqual(derive_trace(own), derive_trace(), "the lesson's own job is traced as before")
        for data, trace, what in zip([own, *inputs], [derive_trace(), *traces], ["the lesson", "the comments", "the queries"]):
            self.assertEqual(list(data), FIELDS, what)
            self.assertEqual(limits_broken(data), [], what)
            self.claims_hold(data, trace, what)
            # Killed during any call, with or without a cut line, the real functions with the rule end with every label,
            # asking only for what the file does not have, and end the cut line before they add a record; and as shipped
            # a killed run leaves no file at all.
            prompts, words = data["prompts"], [tuple(rule) for rule in data["words"]]
            ids = [each["id"] for each in prompts]
            labels = {each["id"]: each["label"] for each in trace["prompts"]}

            def whole(names):
                return "".join(json.dumps({"id": name, "label": labels[name]}) + "\n" for name in names)

            with mock.patch.object(solution, "WORDS", words), tempfile.TemporaryDirectory() as folder:
                for kill in range(1, len(ids) + 1):
                    for cut in ("", json.dumps({"id": ids[kill - 1], "label": "x"})[:11]):
                        path = os.path.join(folder, f"rule-{kill}-{len(cut)}.jsonl")
                        first = state(kill)
                        with self.assertRaises(ConnectionError):
                            label_all(prompts, path, first)
                        self.assertEqual((first["calls"], read_text(path)), (kill, whole(ids[:kill - 1])), f"{what}: killed during call {kill}")
                        with open(path, "a", encoding="utf-8", newline="\n") as handle:
                            handle.write(cut)
                        second = state()
                        self.assertEqual((label_all(prompts, path, second), second["calls"]), (kill - 1, len(ids) - (kill - 1)), f"{what}: after a kill during call {kill}")
                        self.assertEqual(finished(path), (labels, 1 if cut else 0, True), what)
                        self.assertEqual(read_text(path), whole(ids[:kill - 1]) + (cut + "\n" if cut else "") + whole(ids[kill - 1:]), what)
                    shipped = os.path.join(folder, f"shipped-{kill}.jsonl")
                    killed = state(kill)
                    with self.assertRaises(ConnectionError):
                        label_all_shipped(prompts, shipped, killed)
                    self.assertEqual((killed["calls"], os.path.exists(shipped)), (kill, False), f"{what}: as shipped a killed run leaves no file")
                text = "\n".join(data["practice"]["lines"])
                practice = os.path.join(folder, "practice.jsonl")
                write_text(practice, text)
                for name in ("t1", "t2", "t3", None):
                    self.assertEqual(practice_answer.finished_by(practice, name), read_another_way(text, name), f"{what}: the practice, read for {name}")
            lines = data["practice"]["lines"]
            self.assertTrue(all(line.endswith("}") or (place == len(lines) - 1 and is_cut_record(line)) for place, line in enumerate(lines)), f"{what}: only the last line may be cut off")
        every = [derive_trace(), *traces]
        features = [(trace["killedAt"], trace["prompts"][0]["id"], trace["cut"], " ".join(trace["rule"]["second"]["asked"]), trace["shipped"]["calls"],
                     " ".join(trace["practice"]["t2"]), " ".join(trace["practice"]["t1"]), " ".join(each["label"] for each in trace["prompts"])) for trace in every]
        for one in range(3):
            for other in range(one + 1, 3):
                for which, value in enumerate(features[one]):
                    self.assertNotEqual(value, features[other][which], f"each further input is another job than the lesson's: {one}, {other}, {which}")
        self.assertEqual([(len(trace["prompts"]), trace["killedAt"], f"{trace['prompts'][0]['id']}..{trace['prompts'][-1]['id']}", trace["cut"],
                           f"{trace['shipped']['calls']} {trace['shipped']['twice']}", f"{trace['rule']['calls']} {trace['rule']['twice']}", " ".join(trace["rule"]["second"]["asked"]),
                           " ".join(trace["practice"]["t2"]), " ".join(trace["practice"]["t1"])) for trace in every], [
            (8, 6, "p01..p08", '{"id": "p06", "lab', "14 5", "9 0", "p06 p07 p08", "p03 p01", "p01 p02"),
            (6, 4, "c101..c106", '{"id": "c104", "label": "sp', "10 3", "7 0", "c104 c105 c106", "c102 c104", "c101 c102 c103"),
            (8, 3, "q1..q8", '{"id": "q3", "label"', "11 2", "9 0", "q3 q4 q5 q6 q7 q8", "q2 q4 q5", "q1 q2")])
        self.assertEqual([caption for _, _, caption in captions_of(derive_trace())], PUBLISHED_CAPTIONS, "the lesson's own captions are as before")
        self.assertEqual([[caption for _, _, caption in captions_of(trace)] for trace in traces], FURTHER_CAPTIONS)
        for trace in traces:
            for _, seconds, caption in captions_of(trace):
                self.assertLessEqual(len(caption) / seconds, PACE)
                self.assertNotRegex(caption, "[\u2014\u2013]")

    def test_the_limits_of_the_figure_turn_away_what_it_cannot_draw_each_at_its_edge(self):
        """Each input at an edge is drawn, or refused at the limit it breaks: the same inputs as the node suite, whose
        model refuses each at the first of these keys, with its reason. Every limit refuses an input first."""
        cases = limit_cases()
        self.assertEqual((len(cases), len({name for name, _, _ in cases})), (165, 165))
        for name, data, keys in cases:
            with self.subTest(name):
                self.assertEqual(limits_broken(data), keys)
        drawn = {name: data for name, data, keys in cases if not keys}
        self.assertEqual(len(drawn), 40)
        self.assertEqual({keys[0] for _, _, keys in cases if keys}, set(LIMITS), "every limit refuses an input first")
        # Where the two languages part, the limits refuse the input in both, or both draw it alike. JSON's 6.0 is a float
        # in Python and the whole number 6 in JavaScript; True is the number 1 in Python and no number in JavaScript; an
        # id that every JavaScript object already has is found by `in` on an object that holds no label, and one with a
        # capital is not; a text with a letter that is not ASCII may be written in small letters otherwise by each; and a
        # practice record whose id is constructor is a label of its own in both.
        by_name = {name: data for name, data, _ in cases}
        self.assertEqual((True == 1, 6.0 == 6, "\u0130".lower() == "i\u0307"), (True, True, True))
        for name, key in (("a kill during call 6.0", None), ("a kill during call true", "kill"), ('a kill during call "6"', "kill"), ("a kill during call 1e20", "kill"),
                          ("an id that every object has: constructor", "id"), ("an id that every object has: toString", "id"), ("an id Constructor, with a capital", None),
                          ("an id toStrings", None), ("a text with an accented letter", "text"), ("a text with a dotted capital I", "text"),
                          ("a record whose teacher is null", "lines"), ("a record whose id is constructor", None), ("a last line cut in a teacher t3", "lines")):
            self.assertEqual(limits_broken(by_name[name]), [key] if key else [], name)
        self.assertEqual(derive_trace(by_name["a kill during call 6.0"]), derive_trace(own_job()), "a kill during call 6.0 is the lesson's own job")
        # The rows have room for 8 tiles: the eighth ends at 886 px, and a ninth would end at 976, past the canvas at 900.
        # An id or a label written on its tile keeps 4 px clear of each side of the 84 px tile: 12 characters take 75.6 px
        # at 0.6 em of 10.5 px, and 13 would take 81.9. The note after the cut line stands 6 px into the tile after the
        # call of the kill, and ends at 825.1 after call 6, and at 915.1 after call 7. A line of 136 characters written
        # from 28 px ends at 884.8, within 886, and one of 137 at 891.1; the longest line of the practice drawn here has
        # 136.
        em = 0.6 * 10.5

        def tile_x(place):
            return 172 + 90 * place

        self.assertEqual((tile_x(MOST - 1) + 84, tile_x(MOST) + 84), (RIGHT, 976))
        self.assertTrue(12 * em + 2 * 4 <= 84 < 13 * em + 2 * 4)
        note = len("counts as nothing")
        self.assertEqual([round(value, 6) for value in (tile_x(LATEST_KILL) + 6 + note * em, tile_x(LATEST_KILL + 1) + 6 + note * em, 28 + LONGEST_LINE * em, 28 + (LONGEST_LINE + 1) * em)],
                         [825.1, 915.1, 884.8, 891.1])
        self.assertEqual((FEWEST, MOST, FIRST_KILL, LATEST_KILL, RIGHT, LONGEST_LINE, PACE), (4, 8, 3, 6, 886, 136, 60))
        self.assertEqual([is_cut_record(line) for line in ("", "{", CUT, CUT + "}", json.dumps({"id": "p06", "label": "login"}))], [False, True, True, False, False])
        self.assertEqual(max(len(practice_line(derive_trace(data)["practice"])) for data in drawn.values()), LONGEST_LINE)
        for name, data in drawn.items():
            with self.subTest(name):
                trace = derive_trace(data)
                self.claims_hold(data, trace, name)
                self.assertTrue(all(len(caption) / seconds <= PACE for _, seconds, caption in captions_of(trace)), name)

    def test_every_count_the_limits_allow_is_drawn_and_every_other_is_refused(self):
        """Every job of three to nine prompts, with ids of one, twelve or thirteen characters and labels of one, twelve or
        thirteen letters, killed during each of its calls, the line of the call of the kill cut after twelve characters;
        and the lesson's job with every practice file of two records of t1 and then two of t2, the ids of t1 of one to
        sixty letters and those of t2 of one to thirty, and the lesson's cut line at its end: the limits draw exactly
        those worked out here, 56 jobs and 1325 practices, and refuse every other. The captions of each are
        read at 60 characters a second at most. The node suite holds the model to the same counts."""
        own = own_job()
        texts = ["ask about alpha", "ask about beta", "ask about gamma"]
        allowed = {"jobs": 0, "practices": 0}
        swept = {"jobs": 0, "practices": 0}
        fastest = 0
        longest = 0

        def identity(size, place):
            return chr(97 + place) if size == 1 else f"q{place + 1}".ljust(size, "x")

        def check(data, allow, kind, what):
            nonlocal fastest, longest
            swept[kind] += 1
            self.assertEqual(limits_broken(data) == [], allow, what)
            if allow:
                allowed[kind] += 1
                trace = derive_trace(data)
                self.claims_hold(data, trace, what)
                fastest = max([fastest] + [len(caption) / seconds for _, seconds, caption in captions_of(trace)])
                longest = max(longest, len(practice_line(trace["practice"])))

        for count in range(3, 10):
            for kill in range(1, count + 1):
                for size in (1, 12, 13):
                    for letters in (1, 12, 13):
                        labels = ["abcdefghijklm"[:letters], "mlkjihgfedcba"[:letters], "other"]
                        prompts = [{"id": identity(size, place), "text": texts[place % 3]} for place in range(count)]
                        data = {"prompts": prompts, "words": [["alpha", labels[0]], ["beta", labels[1]]], "killedAt": kill,
                                "cut": record_of(prompts[kill - 1]["id"], labels[(kill - 1) % 3])[:12], "practice": copy.deepcopy(own["practice"])}
                        shaped = FEWEST <= count <= MOST and size <= 12 and letters <= 12 and FIRST_KILL <= kill <= min(count - 1, LATEST_KILL)
                        check(data, shaped, "jobs", f"{count} prompts killed during call {kill}, ids of {size}, labels of {letters}")
        for older in range(1, 61):
            for newer in range(1, 31):
                data = copy.deepcopy(own)
                data["practice"] = {"lines": ['{"id": "' + "a" * older + '", "label": "billing", "teacher": "t1"}', '{"id": "' + "b" * older + '", "label": "login", "teacher": "t1"}',
                                              '{"id": "' + "c" * newer + '", "label": "refund", "teacher": "t2"}', '{"id": "' + "d" * newer + '", "label": "invoice", "teacher": "t2"}',
                                              own["practice"]["lines"][-1]]}
                worked = worked_out(data)
                fits = len(practice_line(worked["practice"])) <= LONGEST_LINE and all(len(caption) / seconds <= PACE for _, seconds, caption in captions_of(worked))
                check(data, fits, "practices", f"a practice with ids of t1 of {older} and of t2 of {newer}")
        self.assertEqual(swept, {"jobs": 378, "practices": 1800})
        self.assertEqual((allowed, longest), ({"jobs": 56, "practices": 1325}, 135), "the counts allowed, and the longest line of the practice of the sweep")
        self.assertLessEqual(fastest, PACE)


def own_job():
    """The lesson's own job, as the fixture holds it."""
    return json.loads((FIXTURES / "prompts.json").read_text(encoding="utf-8"))


if __name__ == "__main__":
    unittest.main()
