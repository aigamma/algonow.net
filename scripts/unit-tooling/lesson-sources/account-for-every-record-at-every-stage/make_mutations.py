"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/account-for-every-record-at-every-stage/python/src/record_ledger')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
PA = '        if record["text"]:\n            kept.append(record)\n        else:\n            dropped.append((record, "no text"))\n'
add(S, PA, PA.replace('if record["text"]:', 'if not record["text"]:'), 'parse: the records without a text are kept')
add(S, PA, PA.replace('dropped.append((record, "no text"))', 'dropped.append((record, "empty"))'), 'parse: another word for the reason')
add(S, PA, PA.replace('            dropped.append((record, "no text"))\n', '            pass\n'), 'parse: the records without a text are dropped without a word')
LE = '        if len(record["text"].split()) >= SHORTEST:\n            kept.append(record)\n        else:\n            dropped.append((record, "too short"))\n'
add(S, LE, LE.replace('>= SHORTEST', '> SHORTEST'), 'filter: three words are not enough')
add(S, LE, LE.replace('len(record["text"].split())', 'len(record["text"])'), 'filter: characters are counted and not words')
add(S, LE, LE.replace('            kept.append(record)\n        else:\n            dropped.append((record, "too short"))\n', '            kept.append(record)\n        else:\n            dropped.append((record, "too short"))\n            kept.append(record)\n'), 'filter: a short record is dropped and kept as well')
DE = '        if record["text"] in seen:\n            dropped.append((record, "duplicate"))\n        else:\n            seen.add(record["text"])\n            kept.append(record)\n'
add(S, DE, DE.replace('            seen.add(record["text"])\n', ''), 'dedupe: no text is remembered')
add(S, DE, DE.replace('seen.add(record["text"])', 'seen.add(record["id"])'), 'dedupe: the ids are remembered and not the texts')
add(S, DE, DE.replace('if record["text"] in seen:', 'if record["text"].lower() in seen:').replace('seen.add(record["text"])', 'seen.add(record["text"].lower())'), 'dedupe: capitals are ignored')
add(S, DE, DE.replace('dropped.append((record, "duplicate"))', 'dropped.append((record, "no text"))'), 'dedupe: the wrong reason')
JO = '        if record["id"] in LABELS:\n            kept.append(record)\n        else:\n            dropped.append((record, "no label"))\n'
add(S, JO, JO.replace('if record["id"] in LABELS:', 'if record["id"] not in LABELS:'), 'join: the records without a label are kept')
add(S, JO, JO.replace('if record["id"] in LABELS:', 'if record["text"] in LABELS:'), 'join: the label is looked up by the text')
add(S, 'STAGES = [("parse", parse), ("filter", long_enough), ("dedupe", dedupe), ("join", join)]', 'STAGES = [("parse", parse), ("dedupe", dedupe), ("filter", long_enough), ("join", join)]', 'the stages in another order')
RU = '        kept, dropped = stage(current)\n        ledger.append({"stage": name, "in": len(current), "kept": len(kept), "dropped": dropped})\n        current = kept\n    return current, ledger\n'
add(S, RU, RU.replace('        current = kept\n', ''), 'run: every stage gets all the records')
add(S, RU, RU.replace('"in": len(current)', '"in": len(records)'), 'run: every row says that all the records came in')
add(S, RU, RU.replace('"kept": len(kept)', '"kept": len(current)'), 'run: the row says that everything was kept')
add(S, RU, RU.replace('"dropped": dropped}', '"dropped": []}'), 'run: the ledger forgets what was dropped')
add(S, RU, RU.replace('"kept": len(kept)', '"kept": len(current) - len(dropped)'), 'run: what was kept is worked out and not counted')
CH = '        lost = row["in"] - row["kept"] - len(row["dropped"])\n        if lost != 0:\n'
add(S, CH, CH.replace('if lost != 0:', 'if lost > 0:'), 'check: a stage that writes a record twice is not named')
add(S, CH, CH.replace('- len(row["dropped"])', '+ len(row["dropped"])'), 'check: the drops are added and not taken off')
add(S, CH, CH.replace('if lost != 0:', 'if lost != 0 and not problems:'), 'check: only the first stage that does not add up is named')
TA = '            by_value = counts.setdefault(reason, {})\n            by_value[record[field]] = by_value.get(record[field], 0) + 1\n'
add(S, TA, TA.replace('counts.setdefault(reason, {})', 'counts.setdefault(field, {})'), 'tally: all the reasons are counted together')
add(S, TA, TA.replace('by_value.get(record[field], 0) + 1', 'by_value.get(record[field], 0) + 2'), 'tally: every drop counts twice')
add(S, TA, TA.replace('by_value[record[field]] = by_value.get(record[field], 0) + 1', 'by_value[record["product"]] = by_value.get(record["product"], 0) + 1'), 'tally: the product is counted whatever field is asked for')
add(S, TA, TA.replace('by_value.get(record[field], 0) + 1', '1'), 'tally: a value is marked and not counted')
CO = '        if record["product"] == product:\n            total += 1\n    return total\n'
add(S, CO, CO.replace('== product', '!= product'), 'count: the records of the other products')
SH = '    current = records\n    for name, stage in STAGES:\n        current, dropped = stage(current)\n    return len(current)\n'
add(S, SH, SH.replace('return len(current)', 'return len(records)'), 'as shipped: the number of records that came in')
add(S, SH, SH.replace('    for name, stage in STAGES:\n', '    for name, stage in STAGES[:3]:\n'), 'as shipped: the join is left out')
add(S, 'SHORTEST = 3 ', 'SHORTEST = 2 ', 'two words are enough')
add(S, '"r13": "bug", "r14": "bug", "r16": "bug", "r21": "bug", "r22": "bug", "r24": "bug",', '"r13": "bug", "r14": "bug", "r16": "bug", "r21": "bug", "r22": "bug",', 'one label of the export is missing')
add(S, '    {"id": "r19", "product": "billing", "text": "The refund has not arrived yet"},', '    {"id": "r19", "product": "web", "text": "The refund has not arrived yet"},', 'one billing ticket of the input belongs to the web')
add(S, '    products.sort()\n', '', 'the output lists the products in the order they first appear')
add(S, '        wrote = count(written, product)\n', '        wrote = count(RECORDS, product) - 1\n', 'the output works out what was written')
add(S, '    if problems:\n        print("; ".join(problems))\n    else:\n', '    if not problems:\n        print("; ".join(problems))\n    else:\n', 'the output says that it adds up when it does not')

A = 'practice_answer.py'
V = '        before = latest.get(record["id"])\n        if before is None:\n            latest[record["id"]] = record\n        elif record.get("version", 1) > before.get("version", 1):\n            dropped.append((before, "older version"))\n            latest[record["id"]] = record\n        else:\n            dropped.append((record, "older version"))\n    return list(latest.values()), dropped\n# --- answer ends ---'
add(A, V, V.replace('elif record.get("version", 1) > before.get("version", 1):', 'elif record.get("version", 1) >= before.get("version", 1):'), 'answer: of two records with one version the later one is kept')
add(A, V, V.replace('            dropped.append((before, "older version"))\n            latest[record["id"]] = record\n', '            dropped.append((record, "older version"))\n            latest[record["id"]] = record\n'), 'answer: the newer record is named as dropped and kept as well')
add(A, V, V.replace('            dropped.append((before, "older version"))\n            latest[record["id"]] = record\n', '            dropped.append((before, "older version"))\n'), 'answer: the newer record does not take its place')
add(A, V, V.replace('        else:\n            dropped.append((record, "older version"))\n', ''), 'answer: an older version that arrives late is dropped without a word')
add(A, V, V.replace('dropped.append((before, "older version"))', 'dropped.append((before, "duplicate"))'), 'answer: the wrong reason')
add(A, V, V.replace('elif record.get("version", 1) > before.get("version", 1):', 'elif True:'), 'answer: the later record always takes the place')
add(A, V, V.replace('return list(latest.values()), dropped', 'return list(reversed(list(latest.values()))), dropped'), 'answer: the tickets come back in the opposite order')
add(A, V, V.replace('return list(latest.values()), dropped', 'return list(latest.values()), dropped[:2]'), 'answer: only two of the drops are returned')
add(A, 'STAGES = [("newest", newest), ("parse", parse),', 'STAGES = [("parse", parse), ("newest", newest),', 'answer: the new stage runs after parse')
add(A, '    {"id": "r04", "product": "app", "text": "Dark mode turns off after every restart", "version": 3},\n', '    {"id": "r04", "product": "app", "text": "Dark mode turns off after every restart", "version": 2},\n', 'answer: the third edit has the version of the first')
add(A, '    print(f"written: {len(written)} examples")\n', '    print(f"written: {len(kept)} examples")\n', 'answer: the output gives what the first stage kept as written')

R2 = 'starter.py'
add(R2, '    if problems:\n        print(f"NOT OK: the ledger does not add up; {problems[0]}")\n', '    if not problems:\n        print(f"NOT OK: the ledger does not add up; {problems}")\n', 'starter: the first check is turned around')
add(R2, '    if got != [("r04", 1, "older version"), ("r14", 1, "older version"), ("r04", 2, "older version")]:\n', '    if got == [("r04", 1, "older version"), ("r14", 1, "older version"), ("r04", 2, "older version")]:\n', 'starter: the second check is turned around')
add(R2, '    if got != [("r01", 1), ("r02", 1), ("r03", 1), ("r04", 3), ("r05", 1)]:\n', '    if got == [("r01", 1), ("r02", 1), ("r03", 1), ("r04", 3), ("r05", 1)]:\n', 'starter: the third check is turned around')
add(R2, '    if got != [2, 1, 1]:\n', '    if got == [2, 1, 1]:\n', 'starter: the last check is turned around')
add(R2, '    for record in kept[:5]:\n', '    for record in sorted(kept, key=lambda item: item["id"])[:5]:\n', 'starter: the third check puts the tickets in order itself')
add(R2, '    late = [{"id": "x", "text": "new", "version": 2}, {"id": "x", "text": "old", "version": 1}]\n', '    late = [{"id": "x", "text": "old", "version": 1}, {"id": "x", "text": "new", "version": 2}]\n', 'starter: in the last check the older version arrives first')
add(R2, '        got.append((record["id"], record.get("version", 1), reason))\n', '        got.append((record["id"], record.get("version", 1), "older version"))\n', 'starter: the second check does not look at the reason')
add(R2, '{problems[0]}")\n        sys.exit(1)\n', '{problems[0]}")\n        sys.exit(0)\n', 'starter: the first check reports and exits with zero')
add(R2, 'in which they lose it; got {got!r}")\n        sys.exit(1)\n', 'in which they lose it; got {got!r}")\n', 'starter: the second check reports and goes on')
add(R2, 'the first five are {got!r}")\n        sys.exit(1)\n', 'the first five are {got!r}")\n', 'starter: the third check reports and goes on')
add(R2, 'dropped version: {got!r}")\n        sys.exit(1)\n', 'dropped version: {got!r}")\n', 'starter: the last check reports and goes on')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-record-ledger.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
