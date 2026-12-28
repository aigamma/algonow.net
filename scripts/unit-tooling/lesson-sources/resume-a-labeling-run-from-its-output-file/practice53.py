"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/resume-a-labeling-run-from-its-output-file/python/src/labeling_resume')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
finished = solution[solution.index("def finished(path):"):solution.index("def label_all(prompts, path, state):")]
assert finished.endswith('    return labels, broken, text == "" or text.endswith("\\n")\n\n\n'), repr(finished[-80:])

data = '''import json
import os
import sys
import tempfile

# An output file as two runs left it: the first run used the teacher t1, and
# the second one, which was killed, the newer teacher t2.
LINES = [
    '{"id": "p01", "label": "billing", "teacher": "t1"}',
    '{"id": "p02", "label": "login", "teacher": "t1"}',
    '{"id": "p03", "label": "refund", "teacher": "t2"}',
    '{"id": "p01", "label": "invoice", "teacher": "t2"}',
    '{"id": "p04", "label": "export"}',
    '{"id": "p05", "lab',
]


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

The teacher was replaced by a newer one between two runs. A label that the
old teacher made must not count as finished: its prompt is labeled again.
Every record now has the name of the teacher that made it. Write
finished_by: like finished, and only the records of the named teacher count.
A record that names no teacher is by no teacher.

Hint: record.get("teacher") is the name in a record, and None when the
record has none. Test it before a record's label is taken, so that a record
of another teacher can neither count nor replace one that does.

Expected: for the teacher t2, p03 is refund and p01 is invoice.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: finished_by counts only the records of
the named teacher. Everything outside the marked region is the practice
starter, unchanged. Run alone: python practice_answer.py
"""
'''
stub = '''def finished_by(path, name):
    """Your change goes here. As shipped the records of every teacher count."""
    return finished(path)
'''
answer = '''# --- answer begins ---
def finished_by(path, name):
    """Like finished, and only the records that the teacher `name` made
    count. A record of another teacher is not a broken line: it is skipped."""
    if not os.path.exists(path):
        return {}, 0, True
    with open(path, encoding="utf-8", newline="\\n") as handle:
        text = handle.read()
    labels = {}
    broken = 0
    for line in text.split("\\n"):
        if line.strip() == "":
            continue
        try:
            record = json.loads(line)
        except json.JSONDecodeError:
            broken += 1
            continue
        if not (isinstance(record, dict) and "id" in record and "label" in record):
            broken += 1
        elif record.get("teacher") == name:
            labels[record["id"]] = record["label"]
    return labels, broken, text == "" or text.endswith("\\n")
# --- answer ends ---
'''
main = '''def shown(labels):
    """Ids with their labels as text, in the order of the file."""
    words = []
    for name, label in labels.items():
        words.append(f"{name} {label}")
    return ", ".join(words) or "none"


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as folder:
        path = os.path.join(folder, "labels.jsonl")
        with open(path, "w", encoding="utf-8", newline="\\n") as handle:
            handle.write("\\n".join(LINES))
        try:
            new, broken, whole = finished_by(path, "t2")
            old = finished_by(path, "t1")[0]
            nobody = finished_by(path, "t3")[0]
        except KeyError:
            print("NOT OK: the record of p04 names no teacher, and reading its teacher with square brackets raises KeyError: use record.get")
            sys.exit(1)
        try:
            missing = finished_by(os.path.join(folder, "no such file.jsonl"), "t2")
        except FileNotFoundError:
            print("NOT OK: a file that is not there yet is an empty one: finished_by returns ({}, 0, True) for it, as finished does")
            sys.exit(1)

    if new != {"p03": "refund", "p01": "invoice"}:
        print(f"NOT OK: the teacher t2 made two records, p03 refund and p01 invoice, and only those count for it; got: {shown(new)}")
        sys.exit(1)
    if old != {"p01": "billing", "p02": "login"}:
        print(f"NOT OK: for the teacher t1, p01 is billing and p02 is login: the later record of p01 is by t2, and does not replace it; got: {shown(old)}")
        sys.exit(1)
    if nobody != {} or missing != ({}, 0, True):
        print(f"NOT OK: a teacher with no record has no finished label, and a file that is not there is an empty one; got: {shown(nobody)} and {missing}")
        sys.exit(1)
    if (broken, whole) != (1, False):
        print(f"NOT OK: one line is no record, the one that was cut off, and the file does not end with a whole line; got: {broken} and {whole}")
        sys.exit(1)

    print(f"finished by t2: {shown(new)}")
    print(f"finished by t1: {shown(old)}")
    print(f"finished by t3: {shown(nobody)}")
    print(f"lines that are no record: {broken}; the file ends with a whole line: {whole}")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + data + finished + stub + "\n\n" + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + data + finished + answer + "\n\n" + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Labeling resume lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every reading of an output file against one made another way.
tests/test_measurements.py holds the seeded property checks and the measurement
of what shipped. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parents[1] / 'pyproject.toml').write_text('''[project]
name = "resume-a-labeling-run-from-its-output-file"
version = "0.1.0"
description = "Write each teacher label as it arrives and read the output file before a run, so that a killed run does not pay for a label twice: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('practice files written')
