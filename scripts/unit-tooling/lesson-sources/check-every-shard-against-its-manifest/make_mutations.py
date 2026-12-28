"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/check-every-shard-against-its-manifest/python/src/shard_manifest')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
add(S, '"t04 billing", "t05 billing",\n', '"t04 billing", "t05 login",\n', 'data: a record with another label')
add(S, 'PER_SHARD = 3\n', 'PER_SHARD = 4\n', 'data: four records to a shard')
add(S, '           "t11 refund", "t12 refund"]', '           "t11 refund"]', 'data: eleven records')

WRITE = '''    shards = {}
    for start in range(0, len(records), per_shard):
        text = ""
        for record in records[start:start + per_shard]:
            text += record + "\\n"
        shards[f"shard-{start // per_shard:03d}"] = text.encode("utf-8")
    return shards
'''
add(S, WRITE, WRITE.replace('range(0, len(records), per_shard)', 'range(0, len(records) - 1, per_shard)'), 'write: a last shard of one record is not written')
add(S, WRITE, WRITE.replace('text += record + "\\n"', 'text += record'), 'write: no line break after a record')
add(S, WRITE, WRITE.replace('{start // per_shard:03d}', '{start // per_shard}'), 'write: names without the three digits')
add(S, WRITE, WRITE.replace(':03d}', ':02d}'), 'write: names with two digits')
add(S, WRITE, WRITE.replace('text.encode("utf-8")', 'text.encode("utf-16")'), 'write: another encoding')
add(S, WRITE, WRITE.replace('records[start:start + per_shard]', 'records[start:start + per_shard - 1]'), 'write: every shard loses its last record')
add(S, WRITE, WRITE.replace('{start // per_shard:03d}', '{start:03d}'), 'write: a shard is named by the number of its first record')

MAN = '''    manifest = {}
    for name in sorted(shards):
        data = shards[name]
        manifest[name] = {"bytes": len(data), "records": data.count(b"\\n"),
                          "sha256": hashlib.sha256(data).hexdigest()}
    return manifest
'''
add(S, MAN, MAN.replace('"bytes": len(data)', '"bytes": len(data) + 1'), 'manifest: every size is one too high')
add(S, MAN, MAN.replace('data.count(b"\\n")', 'data.count(b" ")'), 'manifest: the spaces are counted as records')
add(S, MAN, MAN.replace('hashlib.sha256(data)', 'hashlib.sha256(data[:12])'), 'manifest: the hash of the first record only')
add(S, MAN, MAN.replace('hashlib.sha256(', 'hashlib.md5('), 'manifest: another hash')
add(S, MAN, MAN.replace('for name in sorted(shards):', 'for name in sorted(shards)[1:]:'), 'manifest: the first shard is left out')

COPIED = '''    arrived = dict(shards)
    del arrived["shard-003"]
    arrived["shard-002"] = arrived["shard-002"][:15]
    arrived["shard-001"] = arrived["shard-001"].replace(b"t05 billing", b"t05 bulling")
    arrived["shard-000-again"] = arrived["shard-000"]
    return arrived
'''
add(S, COPIED, COPIED.replace('    del arrived["shard-003"]\n', ''), 'the copy: no shard is missing')
add(S, COPIED, COPIED.replace('[:15]', '[:20]'), 'the copy: the shard is cut at the end of a record')
add(S, COPIED, COPIED.replace('    arrived["shard-001"] = arrived["shard-001"].replace(b"t05 billing", b"t05 bulling")\n', ''), 'the copy: no byte is changed')
add(S, COPIED, COPIED.replace('    arrived["shard-000-again"] = arrived["shard-000"]\n', ''), 'the copy: no shard arrives twice')
add(S, COPIED, COPIED.replace('arrived = dict(shards)', 'arrived = shards'), 'the copy: the source is damaged as well')
add(S, COPIED, COPIED.replace('b"t05 bulling"', b"t05 bill".decode() and 'b"t05 bill"'), 'the copy: the changed record is shorter')

READ = '''    records = []
    for name in sorted(arrived):
        lines = arrived[name].decode("utf-8").split("\\n")
        for line in lines[:-1]:
            records.append(line)
    return records
'''
add(S, READ, READ.replace('for line in lines[:-1]:', 'for line in lines:'), 'read: what stands after the last line break is read as a record')
add(S, READ, READ.replace('for name in sorted(arrived):', 'for name in arrived:'), 'read: the files in the order in which they were found')
add(S, READ, READ.replace('.split("\\n")', '.split()'), 'read: a record is cut at every space')
add(S, READ, READ.replace('for line in lines[:-1]:', 'for line in lines[1:]:'), 'read: the first record of every file is left out')

CHECK = '''    problems = []
    for name in sorted(manifest):
        if name not in arrived:
            problems.append(f"{name}: missing")
            continue
        data, entry = arrived[name], manifest[name]
        if len(data) != entry["bytes"]:
            problems.append(f"{name}: {len(data)} bytes where the manifest has {entry['bytes']}")
        elif hashlib.sha256(data).hexdigest() != entry["sha256"]:
            problems.append(f"{name}: the right size, and another hash")
    for name in sorted(arrived):
        if name not in manifest:
            problems.append(f"{name}: not in the manifest")
    return problems
'''
add(S, CHECK, CHECK.replace('            problems.append(f"{name}: missing")\n            continue\n', '            continue\n'), 'check: a missing shard is not named')
add(S, CHECK, CHECK.replace('            problems.append(f"{name}: missing")\n            continue\n', '            problems.append(f"{name}: missing")\n'), 'check: a missing shard is looked up all the same')
add(S, CHECK, CHECK.replace('if len(data) != entry["bytes"]:', 'if len(data) < entry["bytes"]:'), 'check: a shard that is too long is not named by its size')
add(S, CHECK, CHECK.replace('        elif hashlib.sha256(data).hexdigest() != entry["sha256"]:\n            problems.append(f"{name}: the right size, and another hash")\n', ''), 'check: no hash is compared')
add(S, CHECK, CHECK.replace('        elif hashlib.sha256(data)', '        if hashlib.sha256(data)'), 'check: a shard of the wrong size is named twice')
add(S, CHECK, CHECK.replace('    for name in sorted(arrived):\n        if name not in manifest:\n            problems.append(f"{name}: not in the manifest")\n', ''), 'check: a file that the manifest does not have is not named')
add(S, CHECK, CHECK.replace('{name}: missing', '{name}: not there'), 'check: other words for a missing shard')
add(S, CHECK, CHECK.replace("{len(data)} bytes where the manifest has {entry['bytes']}", "{entry['bytes']} bytes where the manifest has {len(data)}"), 'check: the two sizes are changed over')
add(S, CHECK, CHECK.replace('for name in sorted(manifest):', 'for name in manifest:'), 'check: the shards in the order of the manifest')
add(S, CHECK, CHECK.replace('    for name in sorted(arrived):\n        if name not in manifest:', '    for name in arrived:\n        if name not in manifest:'), 'check: the other files in the order in which they were found')
add(S, CHECK, CHECK.replace('!= entry["sha256"]:', '== entry["sha256"]:'), 'check: a shard whose hash is right is named')
add(S, CHECK, CHECK.replace('hashlib.sha256(data).hexdigest()', 'hashlib.sha256(data[:12]).hexdigest()'), 'check: the hash of the first record only')
add(S, CHECK, CHECK.replace('        if name not in manifest:\n            problems.append(f"{name}: not in the manifest")', '        if name not in manifest and arrived[name] not in arrived.values():\n            problems.append(f"{name}: not in the manifest")'), 'check: a second copy of a shard is let through')

LOAD = '''    problems = check(manifest, arrived)
    if problems:
        raise ValueError(f"{len(problems)} problems with the shards, no record was read")
    return read(arrived)
'''
add(S, LOAD, LOAD.replace('if problems:', 'if not problems:'), 'load: a good copy is refused')
add(S, LOAD, LOAD.replace('        raise ValueError(f"{len(problems)} problems with the shards, no record was read")', '        return []'), 'load: a bad copy gives no records and no error')
add(S, LOAD, LOAD.replace('return read(arrived)', 'return read(arrived)[:-1]'), 'load: the last record is not returned')
add(S, LOAD, LOAD.replace('no record was read', 'nothing was read'), 'load: other words in the error')
add(S, LOAD, LOAD.replace('problems = check(manifest, arrived)', 'problems = []'), 'load: the check is not made')
add(S, LOAD, LOAD.replace('{len(problems)} problems', '{len(arrived)} problems'), 'load: the files are counted as problems')

COMP = '''    names = []
    for record in got:
        names.append(record.split()[0])
    twice, changed, missing = 0, 0, 0
    for record in records:
        name = record.split()[0]
        if names.count(name) > 1:
            twice += 1
        if name not in names:
            missing += 1
        elif record not in got:
            changed += 1
    return twice, changed, missing
'''
add(S, COMP, COMP.replace('names.count(name) > 1', 'names.count(name) >= 1'), 'compared: a record that was read once counts as read twice')
add(S, COMP, COMP.replace('if name not in names:', 'if record not in got:'), 'compared: a changed record counts as missing')
add(S, COMP, COMP.replace('elif record not in got:', 'elif record in got:'), 'compared: the records that are as written count as changed')
add(S, COMP, COMP.replace('        names.append(record.split()[0])', '        names.append(record.split()[1])'), 'compared: a record is known by its label')
add(S, COMP, COMP.replace('return twice, changed, missing', 'return twice, missing, changed'), 'compared: two of the counts are changed over')

add(S, '    entry = manifest["shard-002"]\n', '    entry = manifest["shard-001"]\n', 'output: the line of another shard is shown under the name of shard-002')
add(S, "sha256 {entry['sha256'][:12]}...", "sha256 {entry['sha256'][:8]}...", 'output: eight digits of the hash')
add(S, "{', '.join(sorted(arrived))}", "{', '.join(arrived)}", 'output: the files in the order in which they were made')
add(S, '    print("with the rule: no record is read")', '    print("with the rule: nothing is read")', 'output: other words')
add(S, 'after a copy that went well: {len(load(manifest, shards))} records', 'after a copy that went well: {len(read(arrived))} records', 'output: the bad copy is read for the last line')
add(S, '    print("OK")\n', '    print("ok")\n', 'output: another last line')
add(S, 'assert check(manifest, shards) == [], "a copy that went well has no problem"', 'assert check(manifest, shards) != [], "a copy that went well has no problem"', 'the check of a good copy is turned round')
add(S, '    except ValueError:\n        pass\n', '    except KeyError:\n        pass\n', 'the refusal of the loader is not caught')

A2 = 'practice_answer.py'
AN = '''    problems = []
    for name in sorted(manifest):
        if name not in arrived:
            problems.append(f"{name}: missing")
            continue
        data, entry = arrived[name], manifest[name]
        if len(data) != entry["bytes"]:
            problems.append(f"{name}: {len(data)} bytes where the manifest has {entry['bytes']}")
    for name in sorted(arrived):
        if name not in manifest:
            problems.append(f"{name}: not in the manifest")
    if problems:
        return problems
    for name in sorted(manifest):
        hashed.append(name)
        if hashlib.sha256(arrived[name]).hexdigest() != manifest[name]["sha256"]:
            problems.append(f"{name}: the right size, and another hash")
    return problems
'''
add(A2, AN, AN.replace('    if problems:\n        return problems\n', '    if problems:\n        pass\n'), 'answer: the hashes are computed while a name or a size is wrong')
add(A2, AN, AN.replace('        hashed.append(name)\n', ''), 'answer: no hash is written down')
add(A2, AN, AN.replace('            problems.append(f"{name}: missing")\n            continue\n', '            continue\n'), 'answer: a missing shard is not named')
add(A2, AN, AN.replace("        if len(data) != entry[\"bytes\"]:\n            problems.append(f\"{name}: {len(data)} bytes where the manifest has {entry['bytes']}\")\n", ''), 'answer: no size is compared')
add(A2, AN, AN.replace('    for name in sorted(arrived):\n        if name not in manifest:\n            problems.append(f"{name}: not in the manifest")\n', ''), 'answer: a file that the manifest does not have is not named')
add(A2, AN, AN.replace('!= manifest[name]["sha256"]:', '== manifest[name]["sha256"]:'), 'answer: a shard whose hash is right is named')
add(A2, AN, AN.replace('    if problems:\n        return problems\n', '    return problems\n'), 'answer: no hash is computed at all')
add(A2, AN, AN.replace('    if problems:\n        return problems\n', '    if len(problems) > 1:\n        return problems\n'), 'answer: with one name or size wrong the hashes are computed')
add(A2, AN, AN.replace('    for name in sorted(manifest):\n        hashed.append(name)', '    for name in sorted(manifest)[1:]:\n        hashed.append(name)'), 'answer: the first shard is not hashed')
add(A2, '    changed["shard-001"] = night["shard-001"]\n', '    changed["shard-000"] = night["shard-000"]\n', 'answer file: the second copy has no changed byte')
add(A2, 'the copy of that night: {len(problems)} problems, and no hash was computed', 'the copy of that night: {len(problems)} problems, no hash', 'answer file: other words in the output')
add(A2, '    del arrived["shard-003"]\n', '', 'answer file: no shard is missing in the copy')
add(A2, 'a copy with one changed byte: {len(found)} problem, after {len(hashed_again)} hashes', 'a copy with one changed byte: {len(found)} problem, after {len(hashed)} hashes', 'answer file: the hashes of the other run are counted')

ST = 'starter.py'
# A check that is weaker lets the answer pass as before, so these are changes of the practice file alone: the test
# of the two files' text holds the checks of the answer to those of the starter.
add(ST, '            continue\n        hashed.append(name)\n', '            continue\n', 'starter: as shipped no hash is written down')
add(ST, '    if hashed:\n', '    if len(hashed) > 2:\n', 'starter: the first check lets two hashes pass')
add(ST, '    if len(problems) != 3:\n', '    if len(problems) > 3:\n', 'starter: the second check lets a version pass that stops at the first problem')
add(ST, '    if found != ["shard-001: the right size, and another hash"]:\n', '    if len(found) > 1:\n', 'starter: the third check lets a version pass that computes no hash')
add(ST, 'while a name or a size was wrong")\n        sys.exit(1)', 'while a name or a size was wrong")\n        sys.exit(0)', 'starter: the failed check as shipped exits with 0')
add(ST, 'NOT OK: {len(hashed)} hashes were computed', 'NOT OK: {len(hashed)} hashes were made', 'starter: another message')
add(ST, 'PER_SHARD = 3\n', 'PER_SHARD = 6\n', 'starter: another number of records to a shard')

out = pathlib.Path(sys.argv[1])
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
