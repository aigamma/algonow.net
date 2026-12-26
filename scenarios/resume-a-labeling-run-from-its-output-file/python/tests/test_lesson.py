"""Checks of the worked example and the practice variation.

The first group runs the three lesson files by themselves, the way a learner
would, and compares what they print with the expected-output fixtures byte for
byte. The rest exercise the functions directly on files in a temporary
directory: every reading of an output file is compared with one made another
way (lesson_support.py). The seeded property checks and the measurement of
what shipped live beside this file in test_measurements.py."""
import copy
import json
import os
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


def derive_trace():
    """Everything the animation shows, from the real functions: the prompts
    with the labels the stand-in gives them, the calls and the state of the
    file for both runs as shipped and with the rule, the cut line, and the
    practice variation."""
    with tempfile.TemporaryDirectory() as folder:
        old_path = os.path.join(folder, "shipped.jsonl")
        old_first = killed_run(label_all_shipped, old_path)
        old_between = finished(old_path)
        old_second = whole_run(label_all_shipped, old_path)
        old_after = finished(old_path)
        new_path = os.path.join(folder, "labels.jsonl")
        new_first = killed_run(label_all, new_path)
        with open(new_path, "a", encoding="utf-8", newline="\n") as handle:
            handle.write(CUT)
        new_between = finished(new_path)
        new_second = whole_run(label_all, new_path)
        new_after = finished(new_path)
        lines = read_text(new_path).split("\n")[:-1]
        practice_path = os.path.join(folder, "practice.jsonl")
        write_text(practice_path, "\n".join(practice_answer.LINES))
        by = {name: practice_answer.finished_by(practice_path, name) for name in ("t1", "t2")}
    asked = [name for name in IDS if name not in new_between[0]]
    return {
        "prompts": [{"id": prompt["id"], "text": prompt["text"], "label": new_after[0][prompt["id"]]} for prompt in PROMPTS],
        "killedAt": KILLED_AT,
        "cut": CUT,
        "shipped": {"first": {"calls": old_first, "labels": len(old_between[0])}, "second": {"calls": old_second, "labels": len(old_after[0])},
                    "calls": old_first + old_second, "twice": old_first + old_second - len(old_after[0]) - 1},
        "rule": {"first": {"calls": new_first, "labels": list(new_between[0]), "broken": new_between[1], "whole": new_between[2]},
                 "second": {"calls": new_second, "asked": asked, "labels": len(new_after[0]), "broken": new_after[1], "whole": new_after[2]},
                 "calls": new_first + new_second, "twice": new_first + new_second - len(new_after[0]) - 1, "lines": lines},
        "practice": {"t1": by["t1"][0], "t2": by["t2"][0], "broken": by["t2"][1], "whole": by["t2"][2]},
    }


class AnimationFixtures(unittest.TestCase):
    def test_prompts_fixture_is_the_lesson_input(self):
        data = json.loads((FIXTURES / "prompts.json").read_text(encoding="utf-8"))
        self.assertEqual(data, {"prompts": PROMPTS, "words": [list(pair) for pair in WORDS], "killedAt": KILLED_AT, "cut": CUT, "practice": {"lines": practice_answer.LINES}})
        self.assertIn(f"handle.write('{CUT}')", (PACKAGE / "solution.py").read_text(encoding="utf-8"), "the cut line of the fixture is the one the demonstration writes")

    def test_expected_trace_is_what_the_solution_does(self):
        self.assertEqual(json.loads((FIXTURES / "expected-trace.json").read_text(encoding="utf-8")), derive_trace())


if __name__ == "__main__":
    unittest.main()
