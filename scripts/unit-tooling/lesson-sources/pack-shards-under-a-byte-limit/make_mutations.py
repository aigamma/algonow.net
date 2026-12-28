import json, pathlib
pkg = pathlib.Path('scenarios/pack-shards-under-a-byte-limit/python/src/shard_packing')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
LINE = '    return json.dumps(record, ensure_ascii=False, sort_keys=True) + "\\n"\n'
add(S, LINE, LINE.replace('ensure_ascii=False, ', ''), 'everything that is not ASCII is escaped')
add(S, LINE, LINE.replace(', sort_keys=True', ''), 'the keys are not sorted')
add(S, LINE, LINE.replace(' + "\\n"', ''), 'a line has no newline')
add(S, LINE, LINE.replace('+ "\\n"', '+ "\\r\\n"'), 'a line ends with two bytes')
OLD = '        if current and len(current) + len(line) > limit:\n'
add(S, OLD, OLD.replace(' > limit', ' >= limit'), 'as shipped, a shard of exactly the limit is closed too soon')
add(S, OLD, OLD.replace('current and ', ''), 'as shipped, an empty shard before a record that is too big')
add(S, OLD, OLD.replace('len(current) + len(line)', 'len(line)'), 'as shipped, only the new line is measured')
add(S, '            shards.append(current)\n            current = ""\n', '            shards.append(current)\n', 'as shipped, a closed shard is not emptied')
add(S, '        current += line\n    if current:\n        shards.append(current)\n', '        current += line\n', 'as shipped, the last shard is lost')
ENC = '        data = line_of(record).encode("utf-8")\n'
add(S, ENC, ENC.replace('"utf-8"', '"utf-16"'), 'the lines are encoded as UTF-16')
BIG = '        if len(data) > limit:\n            too_big.append(record["id"])\n            continue\n'
add(S, BIG, BIG.replace('len(data) > limit', 'len(data) >= limit'), 'a line of exactly the limit is called too big')
add(S, BIG, BIG.replace('len(data) > limit', 'len(line_of(record)) > limit'), 'too big is decided in characters')
add(S, BIG, BIG.replace('            continue\n', ''), 'a record that is too big is reported and packed as well')
add(S, BIG, BIG.replace('record["id"]', 'record'), 'the whole record is reported, not its id')
add(S, BIG, '', 'nothing is too big')
FIT = '        if len(current) + len(data) > limit:\n            shards.append(current)\n            current = b""\n'
add(S, FIT, FIT.replace(' > limit', ' >= limit'), 'two lines that are the limit together are split')
add(S, FIT, FIT.replace('len(current) + len(data)', 'len(current)'), 'a shard is closed only once it is over the limit')
add(S, FIT, FIT.replace('            current = b""\n', ''), 'a closed shard is not emptied')
add(S, FIT, FIT.replace('len(current) + len(data) > limit', 'len(current.decode("utf-8")) + len(data) > limit'), 'the shard so far is measured in characters')
add(S, '        current += data\n', '        current = data\n', 'a shard holds only its last line')
add(S, '        current += data\n    if current:\n        shards.append(current)\n', '        current += data\n', 'the last shard is lost')
add(S, '        current += data\n    if current:\n        shards.append(current)\n', '        current += data\n    shards.append(current)\n', 'an empty last shard is added')
add(S, '    for line in shard.splitlines():\n', '    for line in shard.decode("utf-8").splitlines():\n', 'a shard is split as text')
add(S, '        ids.append(json.loads(line)["id"])\n', '        ids.append(json.loads(line)["text"])\n', 'the texts are listed, not the ids')
add(S, '            over += 1\n', '            over += 2\n', 'the shards over the limit are counted twice')
add(S, '        if len(shard) > LIMIT:\n            over += 1\n', '        if len(text) > LIMIT:\n            over += 1\n', 'over the limit is decided in characters in the output')
add(S, '{len(text):>4} characters {len(shard):>4} bytes{note}")', '{len(shard):>4} characters {len(text):>4} bytes{note}")', 'characters and bytes are swapped in the output')
add(S, '        packed += len(ids_in(shard))\n', '        packed += 1\n', 'shards are counted where records should be')
add(S, '    line = line_of(RECORDS[3])\n', '    line = line_of(RECORDS[4])\n', 'the last line of the output is about another ticket')
add(S, '    shards, too_big = pack(RECORDS, LIMIT)\n    packed = 0\n', '    shards, too_big = pack(RECORDS, LIMIT + 10)\n    packed = 0\n', 'the output packs with another limit')

A = 'practice_answer.py'
add(A, '            "name": f"shard-{number:03d}.jsonl",\n', '            "name": f"shard-{number:02d}.jsonl",\n', 'answer: names with two digits')
add(A, '            "name": f"shard-{number:03d}.jsonl",\n', '            "name": f"shard-{number + 1:03d}.jsonl",\n', 'answer: names counted from 1')
add(A, '            "records": shard.count(b"\\n"),\n', '            "records": shard.count(b"\\n") + 1,\n', 'answer: one record too many')
add(A, '            "records": shard.count(b"\\n"),\n', '            "records": shard.count(b"t"),\n', 'answer: counts another byte')
add(A, '            "bytes": len(shard),\n', '            "bytes": len(shard.decode("utf-8")),\n', 'answer: the size in characters')
add(A, '            "sha256": hashlib.sha256(shard).hexdigest(),\n', '            "sha256": hashlib.sha1(shard).hexdigest(),\n', 'answer: another kind of checksum')
add(A, '            "sha256": hashlib.sha256(shard).hexdigest(),\n', '            "sha256": hashlib.sha256(shards[0]).hexdigest(),\n', 'answer: the checksum of the first shard for all')
add(A, '            "sha256": hashlib.sha256(shard).hexdigest(),\n', '            "sha256": hashlib.sha256(shard).hexdigest()[:32],\n', 'answer: half a checksum')
add(A, '            "sha256": hashlib.sha256(shard).hexdigest(),\n', '            "sha256": hashlib.sha256(shard[:-1]).hexdigest(),\n', 'answer: the checksum leaves the last byte out')
add(A, '    changed = shards[2].replace(b"3310", b"3311")', '    changed = shards[3].replace(b"3310", b"3311")', 'answer: the digit is changed in a shard that does not have it')
add(A, '    return " ".join(words) or "nothing"\n', '    return ", ".join(words) or "nothing"\n', 'answer: values are joined with commas')
add(A, '        if len(data) > limit:\n            too_big.append(record["id"])\n            continue\n', '        if len(data) >= limit:\n            too_big.append(record["id"])\n            continue\n', 'answer: its own pack calls a line of exactly the limit too big')
add(A, '        if len(current) + len(data) > limit:\n', '        if len(current) + len(data) >= limit:\n', 'answer: its own pack splits two lines that fit exactly')
add(A, '    return json.dumps(record, ensure_ascii=False, sort_keys=True) + "\\n"\n', '    return json.dumps(record, ensure_ascii=False) + "\\n"\n', 'answer: its own line_of does not sort the keys')
add(A, "{entry['sha256'][:12]}...\")", "{entry['sha256'][:10]}...\")", 'answer: ten characters of the checksum are printed')

T = 'starter.py'
add(T, '    if len(entries) != len(shards):\n', '    if len(entries) == len(shards):\n', 'starter: the first check is turned around')
add(T, '    if len(entries) != len(shards):\n', '    if len(entries) > len(shards):\n', 'starter: the first check lets a short manifest through')
add(T, 'shard-000.jsonl shard-001.jsonl shard-002.jsonl shard-003.jsonl shard-004.jsonl":\n', 'shard-000.jsonl shard-001.jsonl shard-002.jsonl shard-003.jsonl shard-005.jsonl":\n', 'starter: the second check expects a wrong name')
add(T, '    if column(entries, "records") != "2 1 2 2 1" or column(entries, "bytes") != "121 69 136 130 52":\n', '    if column(entries, "records") != "2 1 2 2 1" and column(entries, "bytes") != "121 69 136 130 52":\n', 'starter: the third check needs both to be wrong')
add(T, '    if column(entries, "records") != "2 1 2 2 1" or column(entries, "bytes") != "121 69 136 130 52":\n', '    if column(entries, "records") != "2 1 2 2 1":\n', 'starter: the third check does not look at the bytes')
add(T, '    if column(entries, "records") != "2 1 2 2 1" or column(entries, "bytes") != "121 69 136 130 52":\n', '    if column(entries, "bytes") != "121 69 136 130 52":\n', 'starter: the third check does not look at the records')
add(T, '        if entry.get("sha256") != hashlib.sha256(shard).hexdigest():\n', '        if entry.get("sha256") == hashlib.sha256(shard).hexdigest():\n', 'starter: the fourth check is turned around')
add(T, '        if entry.get("sha256") != hashlib.sha256(shard).hexdigest():\n', '        if len(entry.get("sha256")) != 64:\n', 'starter: the fourth check looks only at the length of a checksum')
add(T, '    for entry, shard in zip(entries, shards):\n        if entry.get("sha256")', '    for entry, shard in zip(entries[:1], shards):\n        if entry.get("sha256")', 'starter: the fourth check looks only at the first shard')
add(T, '    shards, too_big = pack(RECORDS, LIMIT)\n    entries = manifest(shards)\n', '    shards, too_big = pack(RECORDS, LIMIT + 10)\n    entries = manifest(shards)\n', 'starter: the checks pack with another limit')
out = pathlib.Path(r'C:/Users/eric/AppData/Local/Temp/claude/s/827649917190/scratchpad/mut-shard-packing.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written')
