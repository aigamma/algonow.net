"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/write-to-a-temporary-file-then-rename/python/src/atomic_write')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
E = '    for place in range(len(tickets)):\n        if place == fails_after:\n            raise ConnectionError("the source went away")\n        yield tickets[place]\n'
add(S, E, E.replace('if place == fails_after:', 'if place + 1 == fails_after:'), 'export: the source goes away one record early')
add(S, E, E.replace('if place == fails_after:', 'if place - 1 == fails_after:'), 'export: the source goes away one record late')
add(S, E, E.replace('            raise ConnectionError("the source went away")\n', '            return\n'), 'export: the source stops without an error')
add(S, E, E.replace('yield tickets[place]', 'yield dict(tickets[place])'), 'export: copies of the tickets are handed out')
add(S, E, E.replace('ConnectionError("the source went away")', 'ConnectionError("gone")'), 'export: the error does not say what happened')
add(S, E, E.replace('ConnectionError("the source went away")', 'ValueError("the source went away")'), 'export: another kind of error')
add(S, E, E.replace('range(len(tickets))', 'range(1, len(tickets))'), 'export: the first ticket is never handed out')
W = '    with open(path, "w", encoding="utf-8", newline="\\n") as out:\n        for record in records:\n            out.write(json.dumps(record) + "\\n")\n'
add(S, W, W.replace('open(path, "w",', 'open(path, "a",'), 'as shipped: the records are added to the old file')
add(S, W, W.replace('json.dumps(record) + "\\n"', 'json.dumps(record)'), 'as shipped: the records are not on lines of their own')
add(S, W, W.replace('json.dumps(record) + "\\n"', 'str(record) + "\\n"'), 'as shipped: the records are written as Python text, not as JSON')
add(S, W, W.replace('open(path, "w",', 'open(path + ".tmp", "w",'), 'as shipped: the file itself is never written')
R = '    temporary = path + ".tmp"\n    with open(temporary, "w", encoding="utf-8", newline="\\n") as out:\n        for record in records:\n            out.write(json.dumps(record) + "\\n")\n        out.flush()\n        os.fsync(out.fileno())\n    os.replace(temporary, path)\n\n\ndef read('
add(S, R, R.replace('temporary = path + ".tmp"', 'temporary = path'), 'the rule: the temporary name is the name of the file')
add(S, R, R.replace('os.replace(temporary, path)', 'os.replace(path, temporary)'), 'the rule: the old file takes the place of the new one')
add(S, R, R.replace('    os.replace(temporary, path)\n', ''), 'the rule: the new file is never put in place')
add(S, R, R.replace('        out.flush()\n', ''), 'the rule: the buffer is not flushed before the bytes are forced to the disk')
add(S, R, R.replace('        os.fsync(out.fileno())\n', ''), 'the rule: the bytes are not forced to the disk')
add(S, R, R.replace('        out.flush()\n        os.fsync(out.fileno())\n', '        os.fsync(out.fileno())\n        out.flush()\n'), 'the rule: the bytes are forced to the disk before the buffer is flushed')
add(S, R, R.replace('json.dumps(record) + "\\n"', 'json.dumps(record)'), 'the rule: the records are not on lines of their own')
add(S, R, R.replace('open(temporary, "w",', 'open(temporary, "a",'), 'the rule: a temporary file that was left is added to')
add(S, R, R.replace('    os.replace(temporary, path)\n', '    os.replace(temporary, path)\n    open(temporary, "w").close()\n'), 'the rule: an empty temporary file is left after the rename')
add(S, R, R.replace('    with open(temporary, "w", encoding="utf-8", newline="\\n") as out:\n', '    open(path, "w").close()\n    with open(temporary, "w", encoding="utf-8", newline="\\n") as out:\n'), 'the rule: the file is emptied before the temporary one is written')
D = '    records = []\n    with open(path, encoding="utf-8") as lines:\n        for line in lines:\n            records.append(json.loads(line))\n    return records\n'
add(S, D, D.replace('records.append(json.loads(line))', 'records.append(line)'), 'read: the lines are not parsed')
add(S, D, D.replace('    return records\n', '    return records[:-1]\n'), 'read: the last record is dropped')
add(S, D, D.replace('            records.append(json.loads(line))\n', '            try:\n                records.append(json.loads(line))\n            except ValueError:\n                pass\n'), 'read: a line that is cut is passed over in silence')
add(S, '            write_shipped(old_path, export(TODAY, FAILS_AFTER))\n', '            write_shipped(old_path, export(TODAY, None))\n', 'in the demonstration the source does not go away as shipped')
add(S, '            write_then_rename(new_path, export(TODAY, FAILS_AFTER))\n', '            write_then_rename(new_path, export(TODAY, FAILS_AFTER + 1))\n', 'in the demonstration the source goes away one record later with the rule')
add(S, 'FAILS_AFTER = 3 ', 'FAILS_AFTER = 5 ', 'the source goes away later')
add(S, '        write_then_rename(new_path, TODAY)\n        again = read(new_path)\n', '        write_shipped(new_path, TODAY)\n        again = read(new_path)\n', 'the run again is made the way that shipped')
add(S, '        if os.path.exists(new_path + ".tmp"):\n            leftover = "a temporary file is left"\n', '        if not os.path.exists(new_path + ".tmp"):\n            leftover = "a temporary file is left"\n', 'the output says that a temporary file is left')
add(S, 'the {len(left)} new records are in a temporary file', 'the {len(new)} new records are in a temporary file', 'the output counts the old records for the new ones')
add(S, '{"id": "t07", "label": "account"}, {"id": "t08", "label": "billing"}]', '{"id": "t07", "label": "account"}]', 'today has one ticket fewer')
add(S, '        write_shipped(old_path, YESTERDAY)\n        write_then_rename(new_path, YESTERDAY)\n', '        write_shipped(old_path, YESTERDAY)\n        write_then_rename(new_path, YESTERDAY[:5])\n', 'yesterday\'s file is written one ticket short')

A = 'practice_answer.py'
K = '        out.flush()\n        os.fsync(out.fileno())\n    if written == 0:\n        os.remove(temporary)\n        raise ValueError("no records: the file is left as it was")\n    os.replace(temporary, path)\n# --- answer ends ---'
add(A, K, K.replace('if written == 0:', 'if written == 1:'), 'answer: an export of one record is refused, and an empty one is not')
add(A, K, K.replace('        os.remove(temporary)\n', ''), 'answer: the empty temporary file is left')
add(A, K, K.replace('        raise ValueError("no records: the file is left as it was")\n', '        return\n'), 'answer: the empty export is dropped without an error')
add(A, K, K.replace('    if written == 0:\n        os.remove(temporary)\n        raise ValueError("no records: the file is left as it was")\n    os.replace(temporary, path)\n', '    os.replace(temporary, path)\n    if written == 0:\n        raise ValueError("no records: the file is left as it was")\n'), 'answer: the refusal comes after the rename')
add(A, K, K.replace('ValueError("no records: the file is left as it was")', 'ValueError("no records")'), 'answer: the error does not say that the file was left')
add(A, K, K.replace('    os.replace(temporary, path)\n', ''), 'answer: the new file is never put in place')
add(A, K, K.replace('        out.flush()\n', ''), 'answer: the buffer is not flushed')
add(A, K, K.replace('        os.fsync(out.fileno())\n', ''), 'answer: the bytes are not forced to the disk')
add(A, K, K.replace('if written == 0:', 'if written >= 0:'), 'answer: every export is refused')
add(A, '            written += 1\n', '            written += 0\n', 'answer: the records are not counted')
add(A, '    written = 0\n', '    written = 1\n', 'answer: the count starts at one')
add(A, '        write_then_rename(path, TODAY)\n        print(f"an export of', '        write_then_rename(path, YESTERDAY)\n        print(f"an export of', 'answer: the last run of the output writes yesterday\'s tickets')
add(A, '            records.append(json.loads(line))\n', '            records.append(line)\n', 'answer: its own copy of read does not parse the lines')

R2 = 'starter.py'
add(R2, '        if refused is None:\n', '        if refused is not None:\n', 'starter: the first check is turned around')
add(R2, '        if read(path) != YESTERDAY:\n', '        if read(path) == YESTERDAY:\n', 'starter: the second check is turned around')
add(R2, '        if os.path.exists(path + ".tmp"):\n            print("NOT OK', '        if not os.path.exists(path + ".tmp"):\n            print("NOT OK', 'starter: the third check is turned around')
add(R2, '            write_then_rename(path, iter([]))', '            write_then_rename(path, [])', 'starter: the empty source has a length')
add(R2, 'count them as they are written")\n            sys.exit(1)\n', 'count them as they are written")\n', 'starter: the check for a source without a length reports and goes on')
add(R2, 'and the file now holds {len(read(path))} records")\n            sys.exit(1)\n', 'and the file now holds {len(read(path))} records")\n            sys.exit(0)\n', 'starter: the first check reports and exits with zero')
add(R2, 'and it holds {len(read(path))}")\n            sys.exit(1)\n', 'and it holds {len(read(path))}")\n', 'starter: the second check reports and goes on')
add(R2, 'remove it before the error is raised")\n            sys.exit(1)\n', 'remove it before the error is raised")\n', 'starter: the third check reports and goes on')
add(R2, '        write_then_rename(path, YESTERDAY)\n        refused = None\n', '        write_then_rename(path, TODAY)\n        refused = None\n', 'starter: the file holds today\'s tickets before the checks')
add(R2, '        os.fsync(out.fileno())\n    os.replace(temporary, path)\n', '        os.fsync(out.fileno())\n    os.replace(path, temporary)\n', 'starter: as shipped the rename goes the wrong way')
add(R2, '        except ValueError as error:\n            refused = str(error)\n', '        except ValueError as error:\n            refused = None\n', 'starter: a refusal is not noticed')
# Not listed: newline="\n" and encoding="utf-8" in the calls of open. The lines hold ASCII only, since json.dumps
# escapes every other character, and the line ending differs from the default on one family of systems only.
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-atomic-write.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
