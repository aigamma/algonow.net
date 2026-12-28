"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/resume-a-labeling-run-from-its-output-file/python/src/labeling_resume')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
T = '    state["calls"] += 1\n    if state["calls"] == state["kill_at"]:\n        raise ConnectionError("the run was killed")\n    for word, label in WORDS:\n        if word in prompt["text"].lower():\n            return label\n    return "other"\n'
add(S, T, T.replace('    state["calls"] += 1\n    if state["calls"] == state["kill_at"]:\n        raise ConnectionError("the run was killed")\n', '    if state["calls"] + 1 == state["kill_at"]:\n        raise ConnectionError("the run was killed")\n    state["calls"] += 1\n'), 'the call that is killed is not counted')
add(S, T, T.replace('if state["calls"] == state["kill_at"]:', 'if state["calls"] >= state["kill_at"] > 0:'), 'every call after the kill is killed too')
add(S, T, T.replace('prompt["text"].lower()', 'prompt["text"]'), 'the stand-in looks at the text as it is written')
add(S, T, T.replace('    return "other"\n', '    return "billing"\n'), 'a text that no rule knows is billing')
add(S, T, T.replace('    for word, label in WORDS:\n', '    for word, label in reversed(WORDS):\n'), 'the last rule that fits decides')
W = '    rows = []\n    for prompt in prompts:\n        rows.append({"id": prompt["id"], "label": teacher(prompt, state)})\n    with open(path, "w", encoding="utf-8", newline="\\n") as handle:\n        for row in rows:\n            handle.write(json.dumps(row) + "\\n")\n'
add(S, W, W.replace('with open(path, "w",', 'with open(path, "a",'), 'what shipped appends to an older file')
add(S, W, '    with open(path, "w", encoding="utf-8", newline="\\n") as handle:\n        for prompt in prompts:\n            row = {"id": prompt["id"], "label": teacher(prompt, state)}\n            handle.write(json.dumps(row) + "\\n")\n            handle.flush()\n', 'what shipped writes as it goes: it is no longer what shipped')
F = '    if not os.path.exists(path):\n        return {}, 0, True\n    with open(path, encoding="utf-8", newline="\\n") as handle:\n        text = handle.read()\n    labels = {}\n    broken = 0\n    for line in text.split("\\n"):\n        if line.strip() == "":\n            continue\n        try:\n            record = json.loads(line)\n        except json.JSONDecodeError:\n            broken += 1\n            continue\n        if isinstance(record, dict) and "id" in record and "label" in record:\n            labels[record["id"]] = record["label"]\n        else:\n            broken += 1\n    return labels, broken, text == "" or text.endswith("\\n")\n\n\ndef label_all('
add(S, F, F.replace('        return {}, 0, True\n', '        return {}, 0, False\n'), 'a file that is not there does not end with a whole line')
add(S, F, F.replace('        if line.strip() == "":\n            continue\n', ''), 'a blank line counts as a broken one')
add(S, F, F.replace('        except json.JSONDecodeError:\n            broken += 1\n            continue\n', '        except json.JSONDecodeError:\n            continue\n'), 'a line that was cut off is not counted')
add(S, F, F.replace('        except json.JSONDecodeError:\n            broken += 1\n            continue\n', '        except json.JSONDecodeError:\n            broken += 1\n            break\n'), 'reading stops at the first line that was cut off')
add(S, F, F.replace('if isinstance(record, dict) and "id" in record and "label" in record:', 'if isinstance(record, dict) and "id" in record:'), 'a record without a label counts')
add(S, F, F.replace('if isinstance(record, dict) and "id" in record and "label" in record:', 'if isinstance(record, dict) and "label" in record:'), 'a record without an id counts')
add(S, F, F.replace('            labels[record["id"]] = record["label"]\n        else:\n            broken += 1\n', '            labels[record["id"]] = record["label"]\n'), 'a line that is no record is not counted')
add(S, F, F.replace('            labels[record["id"]] = record["label"]\n', '            if record["id"] not in labels:\n                labels[record["id"]] = record["label"]\n'), 'the first record of an id wins')
add(S, F, F.replace('text == "" or text.endswith("\\n")', 'text.endswith("\\n")'), 'an empty file does not end with a whole line')
add(S, F, F.replace('text == "" or text.endswith("\\n")', 'True'), 'every file is said to end with a whole line')
add(S, F, F.replace('    for line in text.split("\\n"):\n', '    for line in text.split("\\n")[:-1]:\n'), 'the piece after the last line break is not read')
L = '    labels, broken, whole = finished(path)\n    with open(path, "a", encoding="utf-8", newline="\\n") as handle:\n        if not whole:\n            handle.write("\\n")              # end the line that was cut off, so the next record starts a line of its own\n        for prompt in prompts:\n            if prompt["id"] in labels:\n                continue\n            row = {"id": prompt["id"], "label": teacher(prompt, state)}\n            handle.write(json.dumps(row) + "\\n")\n            handle.flush()                  # hand the line over now, not when the file is closed\n    return len(labels)\n'
add(S, L, L.replace('with open(path, "a",', 'with open(path, "w",'), 'the file is started again by every run')
add(S, L, L.replace('        if not whole:\n            handle.write("\\n")              # end the line that was cut off, so the next record starts a line of its own\n', ''), 'the line that was cut off is not ended')
add(S, L, L.replace('        if not whole:\n', '        if whole:\n'), 'a line break is added when the file ends with a whole line')
add(S, L, L.replace('            if prompt["id"] in labels:\n                continue\n', ''), 'the teacher is asked for every prompt again')
add(S, L, L.replace('            if prompt["id"] in labels:\n                continue\n', '            if prompt["id"] in labels:\n                break\n'), 'the run stops at the first prompt that has a label')
add(S, L, L.replace('            handle.flush()                  # hand the line over now, not when the file is closed\n', ''), 'the line is not handed over until the file is closed')
add(S, L, L.replace('handle.write(json.dumps(row) + "\\n")\n            handle.flush()', 'handle.write(json.dumps(row))\n            handle.flush()'), 'the records are written without line breaks')
add(S, L, L.replace('    return len(labels)\n', '    return len(prompts)\n'), 'label_all returns the number of prompts')
add(S, L, L.replace('"label": teacher(prompt, state)}\n            handle.write', '"label": teacher(prompt, state).upper()}\n            handle.write'), 'the labels are written in capitals')
add(S, '    state = {"calls": 0, "kill_at": KILLED_AT}\n', '    state = {"calls": 0, "kill_at": KILLED_AT + 1}\n', 'the demonstration is killed a call later')
add(S, '    except ConnectionError:\n        pass\n    return state["calls"]\n', '    except ConnectionError:\n        pass\n    return state["calls"] - 1\n', 'the killed call is left out of the count')
add(S, "            handle.write('{\"id\": \"p06\", \"lab')          # the kill came in the middle of this line\n", "            handle.write('')          # the kill came in the middle of this line\n", 'the demonstration cuts no line')
add(S, '        new_second = whole_run(label_all, new_path)\n', '        new_second = whole_run(label_all_shipped, new_path)\n', 'the second run with the rule is the one that shipped')
add(S, '    old_twice = old_first + old_second - len(old_after[0]) - 1\n', '    old_twice = old_first + old_second - len(old_after[0])\n', 'the lost call is counted as a label paid for twice')
add(S, 'KILLED_AT = 6 ', 'KILLED_AT = 5 ', 'the first run is killed during call 5')
add(S, '    {"id": "p07", "text": "Cancel my plan"},\n', '    {"id": "p07", "text": "Change my plan"},\n', 'one prompt has another text')

A = 'practice_answer.py'
B = '        if not (isinstance(record, dict) and "id" in record and "label" in record):\n            broken += 1\n        elif record.get("teacher") == name:\n            labels[record["id"]] = record["label"]\n    return labels, broken, text == "" or text.endswith("\\n")\n# --- answer ends ---'
add(A, B, B.replace('elif record.get("teacher") == name:', 'elif record.get("teacher") != name:'), 'answer: the records of the other teachers count')
add(A, B, B.replace('elif record.get("teacher") == name:', 'elif record.get("teacher", name) == name:'), 'answer: a record without a teacher counts for every teacher')
add(A, B, B.replace('elif record.get("teacher") == name:', 'else:'), 'answer: every teacher counts')
add(A, B, B.replace('        elif record.get("teacher") == name:\n            labels[record["id"]] = record["label"]\n', '        elif record.get("teacher") == name:\n            labels[record["id"]] = record["label"]\n        else:\n            broken += 1\n'), 'answer: a record of another teacher is a broken line')
add(A, B, B.replace('            labels[record["id"]] = record["label"]\n    return labels, broken, text == ""', '            labels.setdefault(record["id"], record["label"])\n    return labels, broken, text == ""'), 'answer: the first record of a teacher wins')
add(A, B, B.replace('if not (isinstance(record, dict) and "id" in record and "label" in record):', 'if not (isinstance(record, dict) and "id" in record):'), 'answer: a record without a label is read')
add(A, '# --- answer begins ---\ndef finished_by(path, name):\n    """Like finished, and only the records that the teacher `name` made\n    count. A record of another teacher is not a broken line: it is skipped."""\n    if not os.path.exists(path):\n        return {}, 0, True\n', '# --- answer begins ---\ndef finished_by(path, name):\n    """Like finished, and only the records that the teacher `name` made\n    count. A record of another teacher is not a broken line: it is skipped."""\n', 'answer: a file that is not there cannot be read')
add(A, "    '{\"id\": \"p01\", \"label\": \"invoice\", \"teacher\": \"t2\"}',\n", "    '{\"id\": \"p01\", \"label\": \"invoice\", \"teacher\": \"t1\"}',\n", 'answer: the later record of p01 is by the old teacher')
add(A, "    '{\"id\": \"p05\", \"lab',\n", "    '{\"id\": \"p05\", \"label\": \"billing\", \"teacher\": \"t2\"}',\n", 'answer: no line of its file is cut off')
add(A, '    print(f"finished by t1: {shown(old)}")\n', '    print(f"finished by t1: {shown(new)}")\n', 'answer: two lines of the output show the same records')
add(A, '    return ", ".join(words) or "none"\n', '    return ", ".join(words)\n', 'answer: nothing is printed where it should say none')
add(A, '            handle.write("\\n".join(LINES))\n', '            handle.write("\\n".join(LINES) + "\\n")\n', 'answer: its file ends with a line break')
add(A, '        if isinstance(record, dict) and "id" in record and "label" in record:\n            labels[record["id"]] = record["label"]\n        else:\n            broken += 1\n', '        if isinstance(record, dict) and "id" in record and "label" in record:\n            labels[record["id"]] = record["label"]\n', 'answer: its own copy of finished does not count the broken lines')

R = 'starter.py'
add(R, '    if new != {"p03": "refund", "p01": "invoice"}:\n', '    if new == {"p03": "refund", "p01": "invoice"}:\n', 'starter: the first check is turned around')
add(R, '    if old != {"p01": "billing", "p02": "login"}:\n', '    if old == {"p01": "billing", "p02": "login"}:\n', 'starter: the second check is turned around')
add(R, '    if nobody != {} or missing != ({}, 0, True):\n', '    if nobody != {} and missing != ({}, 0, True):\n', 'starter: the third check needs both to be wrong')
add(R, '    if (broken, whole) != (1, False):\n', '    if (broken, whole) == (1, False):\n', 'starter: the fourth check is turned around')
add(R, '        except KeyError:\n            print("NOT OK: the record of p04 names no teacher, and reading its teacher with square brackets raises KeyError: use record.get")\n            sys.exit(1)\n', '        except KeyError:\n            pass\n', 'starter: a KeyError is swallowed')
add(R, '        except FileNotFoundError:\n            print("NOT OK: a file that is not there yet is an empty one: finished_by returns ({}, 0, True) for it, as finished does")\n            sys.exit(1)\n', '        except FileNotFoundError:\n            missing = ({}, 0, True)\n', 'starter: a file that cannot be read passes')
add(R, '            old = finished_by(path, "t1")[0]\n', '            old = finished_by(path, "t2")[0]\n', 'starter: the second check asks for the same teacher again')
add(R, '    return finished(path)\n\n\ndef shown(', '    return {}, 0, True\n\n\ndef shown(', 'starter: the stub reads nothing')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-labeling-resume.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
