"""Worked example: resume a labeling run from its output file.

Orbit pays a large teacher model to label prompts for a small one. The job
that shipped kept the labels in memory and wrote the file when it was done.
When the run was killed, nothing was on disk, and the next run paid for
every label again. This file writes each label as it arrives, one record to
a line, and a new run reads the file first and asks the teacher only for
what is missing. A line that was cut off by the kill counts as nothing.

Input: eight prompts and a stand-in for the teacher, inline.
Output: the calls and the labels of two runs, as shipped and with the rule.
Run alone: python solution.py
"""
import json
import os
import tempfile

PROMPTS = [
    {"id": "p01", "text": "I was charged twice this month"},
    {"id": "p02", "text": "The reset link never arrives"},
    {"id": "p03", "text": "Where is my refund"},
    {"id": "p04", "text": "Export the invoices as CSV"},
    {"id": "p05", "text": "My card was declined"},
    {"id": "p06", "text": "I cannot sign in on my phone"},
    {"id": "p07", "text": "Cancel my plan"},
    {"id": "p08", "text": "The export is missing a column"},
]

KILLED_AT = 6           # the first run is killed during this call

WORDS = [("charged", "billing"), ("declined", "billing"), ("reset", "login"), ("sign in", "login"),
         ("refund", "refund"), ("export", "export"), ("cancel", "plan")]


def teacher(prompt, state):
    """A stand-in for the paid model. It counts its calls in `state`, and
    the call numbered `state["kill_at"]` never returns."""
    state["calls"] += 1
    if state["calls"] == state["kill_at"]:
        raise ConnectionError("the run was killed")
    for word, label in WORDS:
        if word in prompt["text"].lower():
            return label
    return "other"


def label_all_shipped(prompts, path, state):
    """What shipped: label everything, then write the file."""
    rows = []
    for prompt in prompts:
        rows.append({"id": prompt["id"], "label": teacher(prompt, state)})
    with open(path, "w", encoding="utf-8", newline="\n") as handle:
        for row in rows:
            handle.write(json.dumps(row) + "\n")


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


def label_all(prompts, path, state):
    """Label what the file does not have yet, and write every label as it
    arrives. Returns how many labels the file had before."""
    labels, broken, whole = finished(path)
    with open(path, "a", encoding="utf-8", newline="\n") as handle:
        if not whole:
            handle.write("\n")              # end the line that was cut off, so the next record starts a line of its own
        for prompt in prompts:
            if prompt["id"] in labels:
                continue
            row = {"id": prompt["id"], "label": teacher(prompt, state)}
            handle.write(json.dumps(row) + "\n")
            handle.flush()                  # hand the line over now, not when the file is closed
    return len(labels)


def killed_run(label, path):
    """Run `label` and kill it during call KILLED_AT. Returns its calls."""
    state = {"calls": 0, "kill_at": KILLED_AT}
    try:
        label(PROMPTS, path, state)
    except ConnectionError:
        pass
    return state["calls"]


def whole_run(label, path):
    """Run `label` to its end. Returns its calls."""
    state = {"calls": 0, "kill_at": 0}
    label(PROMPTS, path, state)
    return state["calls"]


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as folder:
        old_path = os.path.join(folder, "shipped.jsonl")
        old_first = killed_run(label_all_shipped, old_path)
        old_between = finished(old_path)
        old_second = whole_run(label_all_shipped, old_path)
        old_after = finished(old_path)

        new_path = os.path.join(folder, "labels.jsonl")
        new_first = killed_run(label_all, new_path)
        with open(new_path, "a", encoding="utf-8", newline="\n") as handle:
            handle.write('{"id": "p06", "lab')          # the kill came in the middle of this line
        new_between = finished(new_path)
        new_second = whole_run(label_all, new_path)
        new_after = finished(new_path)

    print(f"{len(PROMPTS)} prompts, and a first run that is killed during call {KILLED_AT}")
    print("\nas shipped: the labels are written when the run is done")
    print(f"  run 1: {old_first} calls, killed; the file has {len(old_between[0])} labels")
    print(f"  run 2: {old_second} calls; the file has {len(old_after[0])} labels")
    old_twice = old_first + old_second - len(old_after[0]) - 1
    print(f"  {old_first + old_second} calls for {len(old_after[0])} labels: {old_twice} labels were paid for twice")
    print("\nwith the rule: a label is written as it arrives, and a run reads the file first")
    print(f"  run 1: {new_first} calls, killed; the file has {len(new_between[0])} labels and {new_between[1]} line that is no record")
    print(f"  run 2: {new_second} calls; the file has {len(new_after[0])} labels and {new_after[1]} line that is no record")
    new_twice = new_first + new_second - len(new_after[0]) - 1
    print(f"  {new_first + new_second} calls for {len(new_after[0])} labels: {new_twice} labels were paid for twice")
    words = []
    for name, label in new_after[0].items():
        words.append(f"{name} {label}")
    print(f"\nlabels: {', '.join(words)}")

    assert new_after[0] == old_after[0] and len(new_after[0]) == len(PROMPTS), "both end with every label"
    assert new_twice == 0 and old_twice == KILLED_AT - 1
    assert not new_between[2] and new_after[2], "the line that was cut off is ended before a record is added"
    print("\nOK")
