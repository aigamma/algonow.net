"""Answer to the practice variation: finished_by counts only the records of
the named teacher. Everything outside the marked region is the practice
starter, unchanged. Run alone: python practice_answer.py
"""
import json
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


def finished(path):
    """Read an output file. Returns the label of every id that has a
    complete record, how many lines are no record, and whether the file
    ends with a whole line. A later record of an id replaces an earlier one."""
    if not os.path.exists(path):
        return {}, 0, True
    with open(path, encoding="utf-8", newline="\n") as handle:
        text = handle.read()
    labels = {}
    broken = 0
    for line in text.split("\n"):
        if line.strip() == "":
            continue
        try:
            record = json.loads(line)
        except json.JSONDecodeError:
            broken += 1
            continue
        if isinstance(record, dict) and "id" in record and "label" in record:
            labels[record["id"]] = record["label"]
        else:
            broken += 1
    return labels, broken, text == "" or text.endswith("\n")


# --- answer begins ---
def finished_by(path, name):
    """Like finished, and only the records that the teacher `name` made
    count. A record of another teacher is not a broken line: it is skipped."""
    if not os.path.exists(path):
        return {}, 0, True
    with open(path, encoding="utf-8", newline="\n") as handle:
        text = handle.read()
    labels = {}
    broken = 0
    for line in text.split("\n"):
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
    return labels, broken, text == "" or text.endswith("\n")
# --- answer ends ---


def shown(labels):
    """Ids with their labels as text, in the order of the file."""
    words = []
    for name, label in labels.items():
        words.append(f"{name} {label}")
    return ", ".join(words) or "none"


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as folder:
        path = os.path.join(folder, "labels.jsonl")
        with open(path, "w", encoding="utf-8", newline="\n") as handle:
            handle.write("\n".join(LINES))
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
    print("\nOK")
