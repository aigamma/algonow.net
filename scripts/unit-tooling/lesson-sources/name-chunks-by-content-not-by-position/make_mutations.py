"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/name-chunks-by-content-not-by-position/python/src/chunk_ids')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
add(S, '    return f"{document}#{place}"\n', '    return f"{document}#{place + 1}"\n', 'as shipped: the places are counted from one')
add(S, '    return f"{document}#{place}"\n', '    return f"#{place}"\n', 'as shipped: the document is left out')
add(S, '    return f"{document}#{place}"\n', '    return f"{document}#{len(text)}"\n', 'as shipped: the length of the text takes the place of the place')
C = '    words = " ".join(text.split())\n    digest = hashlib.sha256(words.encode("utf-8")).hexdigest()\n    return f"{document}-{digest[:12]}"\n'
add(S, C, C.replace('words = " ".join(text.split())', 'words = text'), 'by content: the text is hashed with its spaces as they are')
add(S, C, C.replace('words = " ".join(text.split())', 'words = "".join(text.split())'), 'by content: the words are run together')
add(S, C, C.replace('words = " ".join(text.split())', 'words = " ".join(text.split()).lower()'), 'by content: capitals are made small before hashing')
add(S, C, C.replace('words = " ".join(text.split())', 'words = text.strip()'), 'by content: only the outer spaces are removed')
add(S, C, C.replace('return f"{document}-{digest[:12]}"', 'return f"{document}-{digest[:8]}"'), 'by content: eight signs of the hash')
add(S, C, C.replace('return f"{document}-{digest[:12]}"', 'return f"{document}-{digest[-12:]}"'), 'by content: the end of the hash and not its start')
add(S, C, C.replace('return f"{document}-{digest[:12]}"', 'return f"{digest[:12]}"'), 'by content: the document is left out')
add(S, C, C.replace('return f"{document}-{digest[:12]}"', 'return f"{document}-{place}-{digest[:12]}"'), 'by content: the place is part of the id again')
add(S, C, C.replace('hashlib.sha256(words.encode("utf-8"))', 'hashlib.sha256((document + words).encode("utf-8"))'), 'by content: the name of the document is hashed with the text')
add(S, C, C.replace('hashlib.sha256(words.encode("utf-8"))', 'hashlib.sha1(words.encode("utf-8"))'), 'by content: another hash')
I = '    by_id = {}\n    for place, text in enumerate(chunks):\n        by_id[make_id(document, place, text)] = text\n    return by_id\n'
add(S, I, I.replace('by_id[make_id(document, place, text)] = text', 'by_id[make_id(document, place, text)] = place'), 'index: the place is kept and not the text')
add(S, I, I.replace('enumerate(chunks)', 'enumerate(chunks, start=1)'), 'index: the places are counted from one')
add(S, I, I.replace('by_id[make_id(document, place, text)] = text', 'by_id.setdefault(make_id(document, 0, text), text)'), 'index: every chunk is filed under the first place')
K = '    if gold_id not in new_index:\n        return "gone"\n    if new_index[gold_id] == text:\n        return "same text"\n    return "another text"\n'
add(S, K, K.replace('    if gold_id not in new_index:\n        return "gone"\n', '    if gold_id not in new_index:\n        return "another text"\n'), 'check: an id that is not there is called another text')
add(S, K, K.replace('if new_index[gold_id] == text:', 'if new_index[gold_id] != text:'), 'check: same and another are swapped')
add(S, K, K.replace('    return "another text"\n', '    return "gone"\n'), 'check: another text is called gone')
add(S, K, K.replace('if new_index[gold_id] == text:', 'if gold_id in new_index:'), 'check: an id that is there is taken for the same text')
R = '    new_index = index(document, after, make_id)\n    rows = []\n    for question, place in gold:\n        gold_id = make_id(document, place, before[place])\n        rows.append((gold_id, check(gold_id, before[place], new_index)))\n    return rows\n'
add(S, R, R.replace('new_index = index(document, after, make_id)', 'new_index = index(document, before, make_id)'), 'review: the ids are looked up in the old chunks')
add(S, R, R.replace('gold_id = make_id(document, place, before[place])', 'gold_id = make_id(document, place, after[place])'), 'review: the gold id is made from the new chunk at that place')
add(S, R, R.replace('check(gold_id, before[place], new_index)', 'check(gold_id, after[place], new_index)'), 'review: the id is compared with the new text at that place')
add(S, R, R.replace('rows.append((gold_id, check(gold_id, before[place], new_index)))', 'rows.append((check(gold_id, before[place], new_index), gold_id))'), 'review: the pairs are the other way round')
add(S, R, R.replace('    for question, place in gold:\n', '    for question, place in gold[:-1]:\n'), 'review: the last question is left out')
N = '    total = 0\n    for gold_id, found in rows:\n        if found == status:\n            total += 1\n    return total\n'
add(S, N, N.replace('if found == status:', 'if found != status:'), 'count: the rows with another status are counted')
add(S, N, N.replace('total += 1', 'total = 1'), 'count: the count never goes past one')
add(S, '    shipped = review(DOCUMENT, BEFORE, AFTER, GOLD, id_shipped)\n', '    shipped = review(DOCUMENT, BEFORE, AFTER, GOLD, id_by_content)\n', 'the output reviews what shipped with the ids by content')
add(S, '    content = review(DOCUMENT, BEFORE, AFTER, GOLD, id_by_content)\n', '    content = review(DOCUMENT, BEFORE, BEFORE, GOLD, id_by_content)\n', 'the output reviews the ids by content against the old chunks')
add(S, "{shipped[number][0]:<13}{shipped[number][1]:<16}{content[number][0]:<24}{content[number][1]}", "{content[number][0]:<13}{shipped[number][1]:<16}{shipped[number][0]:<24}{content[number][1]}", 'the output swaps the two ids')
add(S, '        print(f"q{number}  {question:<32}{BEFORE[place]}")\n', '        print(f"q{number}  {question:<32}{AFTER[place]}")\n', 'the output shows the new chunk at the place of each gold chunk')
add(S, '    "Returns are accepted for 60 days.",           # 30 became 60\n', '    "Returns are accepted for 30 days.",           # 30 became 60\n', 'the changed chunk of the input is not changed')
add(S, '    ("Can I return a gift card?", 4),\n', '    ("Can I return a gift card?", 5),\n', 'the last question has another gold chunk')

A = 'practice_answer.py'
V = '        plain = id_by_content(document, place, text)\n        seen[plain] = seen.get(plain, 0) + 1\n        if seen[plain] == 1:\n            out.append(plain)\n        else:\n            out.append(f"{plain}-{seen[plain]}")\n    return out\n# --- answer ends ---'
add(A, V, V.replace('seen[plain] = seen.get(plain, 0) + 1', 'seen[plain] = seen.get(plain, 1) + 1'), 'answer: the count of a new id starts at two')
add(A, V, V.replace('        if seen[plain] == 1:\n            out.append(plain)\n        else:\n            out.append(f"{plain}-{seen[plain]}")\n', '        out.append(f"{plain}-{seen[plain]}")\n'), 'answer: the first chunk gets a number as well')
add(A, V, V.replace('out.append(f"{plain}-{seen[plain]}")', 'out.append(f"{plain}-2")'), 'answer: every later chunk gets the number two')
add(A, V, V.replace('seen[plain] = seen.get(plain, 0) + 1\n        if seen[plain] == 1:', 'seen[text] = seen.get(text, 0) + 1\n        seen[plain] = seen[text]\n        if seen[plain] == 1:'), 'answer: the texts are counted as they are written')
add(A, V, V.replace('out.append(f"{plain}-{seen[plain]}")', 'out.append(f"{plain}-{place}")'), 'answer: a later chunk gets its place as its number')
add(A, V, V.replace('out.append(f"{plain}-{seen[plain]}")', 'out.append(f"{plain}{seen[plain]}")'), 'answer: the number has no stroke before it')
add(A, V, V.replace('if seen[plain] == 1:', 'if seen[plain] <= 2:'), 'answer: the second chunk keeps the plain id as well')
add(A, '    made = ids(DOCUMENT, CHUNKS)\n', '    made = ids(DOCUMENT, CHUNKS[:5])\n', 'answer: the output leaves the last chunk out')
add(A, '    print(f"without the change: {len(set(before))} different ids")\n', '    print(f"without the change: {len(before)} different ids")\n', 'answer: the output counts every chunk as a different id')
add(A, '    "Keep  the receipt.",                      # the same words, with two spaces\n', '    "Keep the receipts.",                      # the same words, with two spaces\n', 'answer: the last chunk of the input is another text')

R2 = 'starter.py'
add(R2, '    if len(set(got)) != 3:\n', '    if len(set(got)) == 3:\n', 'starter: the first check is turned around')
add(R2, '    if got[0] != plain:\n', '    if got[0] == plain:\n', 'starter: the second check is turned around')
add(R2, '    if got != [plain, plain + "-2", plain + "-3"]:\n', '    if got == [plain, plain + "-2", plain + "-3"]:\n', 'starter: the third check is turned around')
add(R2, '    if got != [plain, plain + "-2"]:\n', '    if got == [plain, plain + "-2"]:\n', 'starter: the last check is turned around')
add(R2, '    got = ids(DOCUMENT, ["Keep the receipt.", "Keep the receipt.", "Keep the receipt."])\n', '    got = ids(DOCUMENT, ["Keep the receipt.", "Keep the receipt."])\n    got.append(plain + "-3")\n', 'starter: the third check has the text twice only')
add(R2, '    got = ids(DOCUMENT, ["Keep the receipt.", "Keep  the receipt."])\n', '    got = ids(DOCUMENT, ["Keep the receipt.", "Keep the receipt."])\n', 'starter: the last check has the same spaces in both texts')
add(R2, 'got {len(set(got))} different ids for 3 chunks")\n        sys.exit(1)\n', 'got {len(set(got))} different ids for 3 chunks")\n        sys.exit(0)\n', 'starter: the first check reports and exits with zero')
add(R2, 'so that the ids in use stay good; got {got[0]}")\n        sys.exit(1)\n', 'so that the ids in use stay good; got {got[0]}")\n', 'starter: the second check reports and goes on')
add(R2, 'and the third -3; got the endings {[one[len(plain):] for one in got]}")\n        sys.exit(1)\n', 'and the third -3; got the endings {[one[len(plain):] for one in got]}")\n', 'starter: the third check reports and goes on')
add(R2, 'whatever their spaces; got the endings {[one[len(plain):] for one in got]}")\n        sys.exit(1)\n', 'whatever their spaces; got the endings {[one[len(plain):] for one in got]}")\n', 'starter: the last check reports and goes on')
add(R2, '        out.append(id_by_content(document, place, text))\n    return out\n', '        out.append(id_by_content(document, place, text) + "-1")\n    return out\n', 'starter: as shipped every id has a number')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-chunk-ids.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
