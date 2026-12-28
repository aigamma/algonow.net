"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/rerank-a-wider-set-of-candidates/python/src/wide_rerank')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
W = '    out = []\n    for word in text.lower().split():\n        word = word.strip(".,:;?!()")\n        if word:\n            out.append(word)\n    return out\n'
add(S, W, W.replace('text.lower().split()', 'text.split()'), 'words: capitals are kept')
add(S, W, W.replace('word.strip(".,:;?!()")', 'word.strip(".")'), 'words: only a full stop is taken off')
CH = '    chunk_words = words(TEXTS[chunk])\n    count = 0\n    for word in words(query):\n        if word in chunk_words:\n            count += 1\n    return count\n'
add(S, CH, CH.replace('if word in chunk_words:', 'if word not in chunk_words:'), 'cheap: the words that the chunk lacks are counted')
add(S, CH, CH.replace('count += 1', 'count += 2'), 'cheap: every shared word counts twice')
add(S, CH, CH.replace('    for word in words(query):\n        if word in chunk_words:\n', '    for word in chunk_words:\n        if word in words(query):\n'), 'cheap: a word that the chunk says twice counts twice')
add(S, CH, CH.replace('chunk_words = words(TEXTS[chunk])', 'chunk_words = TEXTS[chunk].split()'), 'cheap: the words of the chunk keep their capitals and marks')
add(S, '    return SLOW[query].get(chunk, FLOOR)\n', '    return SLOW[query].get(chunk, 0.0)\n', 'slow: a chunk that is not in the table gets nothing')
add(S, '    return SLOW[query].get(chunk, FLOOR)\n', '    return SLOW[query].get(chunk, 1.0)\n', 'slow: a chunk that is not in the table gets the highest score')
BE = '    return sorted(ids, key=lambda one: -score(query, one))[:count]\n'
add(S, BE, BE.replace('-score(query, one)', 'score(query, one)'), 'best: the lowest scores come first')
add(S, BE, BE.replace('[:count]', '[:count + 1]'), 'best: one id too many')
add(S, BE, BE.replace('sorted(ids, key', 'sorted(sorted(ids), key'), 'best: equal scores are put in the order of their ids')
add(S, BE, BE.replace('[:count]', '[:max(count, 1)]'), 'best: a count of nothing gives one id')
add(S, '    return best(query, ids, cheap, keep)\n', '    return best(query, ids, slow, keep)\n', 'as shipped: the slow scorer picks the five')
RR = '    candidates = best(query, ids, first, wide)\n    return best(query, candidates, second, keep), len(candidates)\n'
add(S, RR, RR.replace('best(query, ids, first, wide)', 'best(query, ids, second, wide)'), 'rerank: the second scorer picks the candidates as well')
add(S, RR, RR.replace('best(query, candidates, second, keep)', 'best(query, ids, second, keep)'), 'rerank: the second scorer reads every chunk')
add(S, RR, RR.replace('len(candidates)', 'wide'), 'rerank: the width is given as the number of reads')
add(S, RR, RR.replace('best(query, ids, first, wide)', 'best(query, ids, first, keep)'), 'rerank: only as many candidates as are kept')
add(S, RR, RR.replace('best(query, candidates, second, keep)', 'best(query, candidates, first, keep)'), 'rerank: the first scorer orders the candidates again')
add(S, RR, RR.replace('best(query, candidates, second, keep)', 'best(query, candidates, second, wide)'), 'rerank: all the candidates are kept')
PL = '    if chunk not in ids:\n        return None\n    return ids.index(chunk) + 1\n'
add(S, PL, PL.replace('ids.index(chunk) + 1', 'ids.index(chunk)'), 'place: counted from zero')
add(S, PL, PL.replace('        return None\n', '        return 0\n'), 'place: a chunk that is not there stands in place zero')
add(S, '        return "missing"\n', '        return "not found"\n', 'found: other words for a chunk that is not there')
add(S, 'KEEP = 5  ', 'KEEP = 4  ', 'four chunks go to the model')
add(S, 'WIDE = 10 ', 'WIDE = 7  ', 'the slow scorer reads seven candidates')
add(S, '{"c13": 0.93, "c07": 0.74,', '{"c13": 0.72, "c07": 0.74,', 'the slow scorer rates another chunk above one answer')
add(S, '    ("c13", "After you cancel, money for the unused months comes back within a week."),\n', '    ("c13", "After you stop, money for the unused months comes back within a week."),\n', 'one answer shares no word with its query')
add(S, '    ("sync devices", "c15"),\n', '    ("sync devices", "c01"),\n', 'one query of the input has another answer')
add(S, '    for wide in [KEEP, WIDE, len(ids)]:\n', '    for wide in [KEEP, WIDE]:\n', 'the output leaves the widest row out')
add(S, '        fast_place = place(best(query, ids, cheap, len(ids)), answer)\n', '        fast_place = place(best(query, ids, slow, len(ids)), answer)\n', 'the output gives the place with the slow scorer as the fast place')
add(S, '            reads += read\n', '            reads += 1\n', 'the output counts the queries and not the reads')
add(S, '            if answer in kept:\n                hits += 1\n', '            if answer not in kept:\n                hits += 1\n', 'the output counts the answers that are missing')

A = 'practice_answer.py'
V = '    if not queries:\n        return 0.0\n    hits = 0\n    for query, answer in queries:\n        if answer in best(query, ids, cheap, wide):\n            hits += 1\n    return hits / len(queries)\n# --- answer ends ---'
add(A, V, V.replace('        return 0.0\n', '        return 1.0\n'), 'answer: with no queries the share is one')
add(A, V, V.replace('best(query, ids, cheap, wide)', 'best(query, ids, slow, wide)'), 'answer: the slow scorer is asked')
add(A, V, V.replace('best(query, ids, cheap, wide)', 'best(query, ids, cheap, KEEP)'), 'answer: the width is not looked at')
add(A, V, V.replace('best(query, ids, cheap, wide)', 'rerank(query, ids, wide, KEEP, cheap, slow)[0]'), 'answer: the rerank is asked and not the first stage')
add(A, V, V.replace('return hits / len(queries)', 'return hits'), 'answer: a count and not a share')
add(A, V, V.replace('return hits / len(queries)', 'return hits / len(ids)'), 'answer: the hits are divided by the number of chunks')
add(A, V, V.replace('best(query, ids, cheap, wide)', 'best(query, ids, cheap, wide - 1)'), 'answer: one candidate too few')
add(A, '                kept += 1\n', '                kept += 2\n', 'answer: the output counts every kept answer twice')
add(A, '    for wide in [KEEP, WIDE, len(ids)]:\n        share = first_stage_recall(QUERIES, ids, wide)\n', '    for wide in [KEEP, WIDE, len(ids)]:\n        share = first_stage_recall(QUERIES, ids, len(ids))\n', 'answer: the output asks at the full width every time')

R2 = 'starter.py'
add(R2, '    if got != 0.5:\n', '    if got == 0.5:\n', 'starter: the first check is turned around')
add(R2, '    if got != 1.0:\n', '    if got == 1.0:\n', 'starter: the second check is turned around')
add(R2, '    if got != [0.75, 1.0]:\n', '    if got == [0.75, 1.0]:\n', 'starter: the third check is turned around')
add(R2, '    if got != 0.0:\n', '    if got == 0.0:\n', 'starter: the last check is turned around')
add(R2, '    got = first_stage_recall([("cancel subscription refund", "c10")], ids, 10)\n', '    got = first_stage_recall([("cancel subscription refund", "c13")], ids, 10)\n', 'starter: the second check asks about a chunk that the rerank keeps')
add(R2, '    got = [first_stage_recall(QUERIES, ids, 10), first_stage_recall(QUERIES, ids, 16)]\n    if got != [0.75, 1.0]:', '    got = [first_stage_recall(QUERIES, ids, 10), first_stage_recall(QUERIES, ids, 16)]\n    got = [0.75, 1.0] if got == [0.5, 0.5] else got\n    if got != [0.75, 1.0]:', 'starter: the third check accepts a version that does not look at the width')
add(R2, '    got = first_stage_recall([], ids, 5)\n', '    got = first_stage_recall([], ids, 5) and 0.0\n', 'starter: the last check accepts any share for no queries')
add(R2, 'which is 0.5; got {got!r}")\n        sys.exit(1)\n', 'which is 0.5; got {got!r}")\n        sys.exit(0)\n', 'starter: the first check reports and exits with zero')
add(R2, 'chunks for this query; got {got!r}")\n        sys.exit(1)\n', 'chunks for this query; got {got!r}")\n', 'starter: the second check reports and goes on')
add(R2, 'and 4 of 4 at 16; got {got!r}")\n        sys.exit(1)\n', 'and 4 of 4 at 16; got {got!r}")\n', 'starter: the third check reports and goes on')
add(R2, 'the share is 0.0; got {got!r}")\n        sys.exit(1)\n', 'the share is 0.0; got {got!r}")\n', 'starter: the last check reports and goes on')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-wide-rerank.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
