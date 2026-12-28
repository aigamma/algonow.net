"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/match-identifiers-exactly-before-ranking/python/src/exact_ids')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
II = '    digit = False\n    letter = False\n    for sign in token:\n        if sign.isdigit():\n            digit = True\n        if sign.isalpha():\n            letter = True\n    return digit and letter\n'
add(S, II, II.replace('return digit and letter', 'return digit or letter'), 'is_identifier: a digit or a letter is enough')
add(S, II, II.replace('return digit and letter', 'return digit'), 'is_identifier: every number is an identifier')
add(S, II, II.replace('return digit and letter', 'return letter'), 'is_identifier: every word is an identifier')
add(S, II, II.replace('        if sign.isalpha():\n            letter = True\n', '        if not sign.isdigit():\n            letter = True\n'), 'is_identifier: a dot or a hyphen counts as a letter')
add(S, II, II.replace('    for sign in token:\n', '    for sign in token[:1]:\n'), 'is_identifier: only the first sign is looked at')
add(S, II, II.replace('return digit and letter', 'return not (digit and letter)'), 'is_identifier: turned around')
ID = '    for token in text.split():\n        token = token.strip(ENDS).upper()\n        if is_identifier(token):\n            found.add(token)\n    return found\n'
add(S, ID, ID.replace('.strip(ENDS)', ''), 'identifiers: the punctuation stays at the ends')
add(S, ID, ID.replace('.upper()', ''), 'identifiers: small letters and capitals are two codes')
add(S, ID, ID.replace('.strip(ENDS).upper()', '.upper().strip("E")'), 'identifiers: the letter in front is taken off')
add(S, ID, ID.replace('text.split()', 'text.split(" ")[:8]'), 'identifiers: only the first eight tokens are looked at')
add(S, ID, ID.replace('if is_identifier(token):', 'if not is_identifier(token):'), 'identifiers: the words are returned in place of the codes')
add(S, ID, ID.replace('token.strip(ENDS).upper()', 'token.rstrip(ENDS).upper()'), 'identifiers: the punctuation in front stays')
add(S, ID, ID.replace('token.strip(ENDS).upper()', 'token.lstrip(ENDS).upper()'), 'identifiers: the punctuation behind stays')
BS = '    order = sorted(range(1, len(scores) + 1), key=lambda number: -scores[number - 1])\n    return order[:k]\n'
add(S, BS, BS.replace('-scores[number - 1]', 'scores[number - 1]'), 'by similarity: the least similar first')
add(S, BS, BS.replace('range(1, len(scores) + 1)', 'range(1, len(scores))'), 'by similarity: the last chunk is left out')
add(S, BS, BS.replace('order[:k]', 'order[:k + 1]'), 'by similarity: one chunk too many')
add(S, BS, BS.replace('order[:k]', 'order[-k:]'), 'by similarity: the last chunks of the order')
add(S, BS, BS.replace('key=lambda number: -scores[number - 1]', 'key=lambda number: (-scores[number - 1], -number)'), 'by similarity: of equal similarities the later chunk first')
add(S, BS, BS.replace('-scores[number - 1])', '-scores[number - 1])\n    order = sorted(order)'), 'by similarity: the order of the file after all')
BI = '    wanted = identifiers(query)\n    candidates = []\n    for number in by_similarity(scores, len(scores)):\n        if wanted <= identifiers(chunks[number - 1]):\n            candidates.append(number)\n    return candidates[:k]\n'
add(S, BI, BI.replace('wanted <= identifiers(chunks[number - 1])', 'wanted >= identifiers(chunks[number - 1])'), 'by identifier: the chunk has to lie in the query')
add(S, BI, BI.replace('wanted <= identifiers(chunks[number - 1])', 'wanted & identifiers(chunks[number - 1])'), 'by identifier: one shared identifier is enough, and a query without one gets nothing')
add(S, BI, BI.replace('wanted <= identifiers(chunks[number - 1])', 'wanted == identifiers(chunks[number - 1])'), 'by identifier: the chunk may hold no other identifier')
add(S, BI, BI.replace('for number in by_similarity(scores, len(scores)):', 'for number in by_similarity(scores, k):'), 'by identifier: only the k most similar chunks are looked at')
add(S, BI, BI.replace('identifiers(chunks[number - 1])', 'identifiers(chunks[number])'), 'by identifier: the chunk after the one that is meant is looked at')
add(S, BI, BI.replace('return candidates[:k]', 'return candidates'), 'by identifier: every candidate is handed over')
add(S, BI, BI.replace('for number in by_similarity(scores, len(scores)):', 'for number in range(1, len(scores) + 1):'), 'by identifier: the candidates in the order of the file')
add(S, '    return " and ".join(words)\n', '    return ", ".join(words)\n', 'told: commas between the numbers')
add(S, 'K = 2 ', 'K = 3 ', 'three chunks are handed over')
add(S, 'ENDS = ".,:;?!()"', 'ENDS = ".,:;!()"', 'a question mark is not taken off the end')
add(S, '    "Error e-4012 can also follow a change of password.",\n', '    "Error e-4013 can also follow a change of password.",\n', 'one chunk of the input is about another code')
add(S, '[0.84, 0.82, 0.71, 0.66, 0.58, 0.79]', '[0.84, 0.82, 0.81, 0.66, 0.58, 0.79]', 'one similarity of the input is higher')
add(S, "{' '.join(sorted(identifiers(chunk))) or 'none'}", "{' '.join(sorted(identifiers(chunk)))}", 'the output leaves a chunk without an identifier blank')
add(S, '        shipped = by_similarity(scores, K)\n        ruled = by_identifier(query, CHUNKS, scores, K)\n', '        shipped = by_identifier(query, CHUNKS, scores, K)\n        ruled = by_similarity(scores, K)\n', 'the output gives the two results under each other\'s name')
add(S, '        if ruled:\n', '        if not ruled:\n', 'the output says that no chunk holds the code when some do')

A = 'practice_answer.py'
AN = '    digits = 0\n    letter = False\n    for sign in token:\n        if sign.isdigit():\n            digits += 1\n        if sign.isalpha():\n            letter = True\n    return (digits > 0 and letter) or digits >= 5\n# --- answer ends ---'
add(A, AN, AN.replace('digits >= 5', 'digits > 5'), 'answer: six digits are wanted')
add(A, AN, AN.replace('digits >= 5', 'digits >= 4'), 'answer: four digits are enough')
add(A, AN, AN.replace('(digits > 0 and letter) or digits >= 5', 'digits >= 5'), 'answer: a code with a letter is no identifier any more')
add(A, AN, AN.replace('(digits > 0 and letter) or digits >= 5', '(digits > 0 and letter) or len(token) >= 5'), 'answer: the signs are counted, and a word of five letters is an identifier')
add(A, AN, AN.replace('(digits > 0 and letter)', '(digits > 0 or letter)'), 'answer: every word is an identifier')
add(A, AN, AN.replace('digits += 1', 'digits = 1'), 'answer: the digits are not counted')
add(A, AN, AN.replace('(digits > 0 and letter) or digits >= 5', '(digits > 0 and letter) and digits >= 5'), 'answer: a letter and five digits are both wanted')
add(A, 'SCORES = [0.86, 0.84, 0.80, 0.75]', 'SCORES = [0.86, 0.74, 0.80, 0.75]', 'answer: one similarity of the input is lower')
add(A, 'QUERY = "Where is order 88123?"', 'QUERY = "Where is order 88132?"', 'answer: the query asks for the other order')
add(A, "chunks {told(by_identifier(QUERY, CHUNKS, SCORES, K))}", "chunks {told(by_similarity(SCORES, K))}", 'answer: the output gives what shipped as the result of the rule')

R2 = 'starter.py'
add(R2, '    if got is not True:\n', '    if got is True:\n', 'starter: the first check is turned around')
add(R2, '    if got != [False, False]:\n', '    if got == [False, False]:\n', 'starter: the second check is turned around')
add(R2, '    if got is not False:\n', '    if got is False:\n', 'starter: the last check is turned around')
add(R2, '    got = [is_identifier("14"), is_identifier("2024")]\n', '    got = [is_identifier("no"), is_identifier("words")]\n', 'starter: the second check asks about words')
add(R2, '    got = is_identifier("4.0.12")\n', '    got = is_identifier("4.0")\n', 'starter: the last check has three signs')
add(R2, '    got = is_identifier("88123")\n', '    got = is_identifier("881234")\n', 'starter: the first check has six digits')
add(R2, "so it is an identifier; got {got!r}\")\n        sys.exit(1)\n", "so it is an identifier; got {got!r}\")\n        sys.exit(0)\n", 'starter: the first check reports and exits with zero')
add(R2, "with fewer than five digits; got {got!r}\")\n        sys.exit(1)\n", "with fewer than five digits; got {got!r}\")\n", 'starter: the second check reports and goes on')
add(R2, "and the digits are counted; got {got!r}\")\n        sys.exit(1)\n", "and the digits are counted; got {got!r}\")\n", 'starter: the last check reports and goes on')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-exact-ids.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
