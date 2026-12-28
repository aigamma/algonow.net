import json, pathlib
pkg = pathlib.Path('scenarios/relevance-floor-for-retrieved-chunks/python/src/relevance_floor')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
R = '    return sorted(scores.items(), key=lambda item: (-item[1], item[0]))\n'
add(S, R, R.replace('(-item[1], item[0])', '(item[1], item[0])'), 'the lowest score comes first')
add(S, R, R.replace('(-item[1], item[0])', '-item[1]'), 'equal scores stay in the order of the dictionary')
add(S, R, R.replace('(-item[1], item[0])', '(-item[1], item[0])').replace('sorted(scores.items(), key=', 'sorted(scores.items(), reverse=True, key='), 'the ranking is turned around')
add(S, R, R.replace('scores.items()', 'scores'), 'only the names are ranked')
add(S, '    return ranked(scores)[:k]\n', '    return ranked(scores)[:k + 1]\n', 'as shipped, one chunk more than k')
add(S, '    return ranked(scores)[:k]\n', '    return ranked(scores)[1:k + 1]\n', 'as shipped, the best chunk is skipped')
T = '        if score < floor or len(kept) >= k:\n            break\n        kept.append((chunk, score))\n'
add(S, T, T.replace('score < floor', 'score <= floor'), 'a chunk at the floor is cut')
add(S, T, T.replace('len(kept) >= k', 'len(kept) > k'), 'one chunk more than k is kept')
add(S, T, T.replace('len(kept) >= k', 'len(kept) == k'), 'a k below zero lets everything through')
add(S, T, T.replace('score < floor or len(kept) >= k', 'len(kept) >= k'), 'no floor at all')
add(S, T, T.replace('score < floor or len(kept) >= k', 'score < floor'), 'no limit on the number of chunks')
add(S, T, T.replace('score < floor or len(kept) >= k', 'score < floor and len(kept) >= k'), 'a chunk is cut only when it is below the floor and k is reached')
add(S, T, T.replace('kept.append((chunk, score))', 'kept.append(chunk)'), 'only the names of the chunks are returned')
add(S, T, T.replace('score < floor', 'score > floor'), 'chunks above the floor are the ones cut')
add(S, '    kept = []\n    for chunk, score in ranked(scores):\n        if score < floor', '    kept = []\n    for chunk, score in scores.items():\n        if score < floor', 'the chunks are walked in the order of the dictionary')
add(S, '        words.append(f"{chunk} {score:.2f}")\n', '        words.append(f"{chunk} {score:.1f}")\n', 'scores are written with one decimal')
add(S, '    return "  ".join(words)\n', '    return " ".join(words)\n', 'chunks are joined with one space')
add(S, '            if score < FLOOR:\n                below += 1\n', '            if score <= FLOOR:\n                below += 1\n', 'a chunk at the floor is counted as below it')
add(S, '        with_floor += len(hits)\n', '        with_floor += len(old)\n', 'the chunks with the floor are counted from the shipped result')
add(S, '            unanswered += 1\n', '            unanswered += 2\n', 'a question without a chunk is counted twice')
add(S, '        old = top_k_shipped(question["scores"], K)\n', '        old = top_k_shipped(question["scores"], K + 1)\n', 'the output shows one chunk more as shipped')
add(S, '        hits = top_k(question["scores"], K, FLOOR)\n', '        hits = top_k(question["scores"], K, 0.3)\n', 'the output uses another floor')

# Left out as equal in behavior: continue in place of break (the chunks are in order, so nothing after the first failure can pass), a count of k for a
# shipped result (it always has k chunks here), and a test of more than one chunk in the output (no result of the lesson has exactly one).
A = 'practice_answer.py'
C = '        if kept and score < ratio * kept[0][1]:\n            break\n'
add(A, C, C.replace('kept[0][1]', 'kept[-1][1]'), 'answer: measured against the chunk before')
add(A, C, C.replace('score < ratio * kept[0][1]', 'score <= ratio * kept[0][1]'), 'answer: a chunk exactly at the ratio is cut')
add(A, C, C.replace('ratio * kept[0][1]', '0.8 * kept[0][1]'), 'answer: the ratio is written into it')
add(A, C, C.replace('kept and score < ratio * kept[0][1]', 'score < ratio'), 'answer: the ratio is a second floor')
add(A, C, C.replace('kept and score < ratio * kept[0][1]', 'kept'), 'answer: only the best chunk is kept')
add(A, C, C.replace('ratio * kept[0][1]', 'ratio * kept[0][1] * kept[0][1]'), 'answer: the bar is the ratio times the square of the best score')
add(A, C, C.replace('kept[0][1]', 'floor'), 'answer: measured against the floor, not the best chunk')
add(A, '        if kept and score < ratio * kept[0][1]:\n            break\n        kept.append((chunk, score))\n', '        if kept and score < ratio * kept[0][1]:\n            break\n        kept.append((chunk, round(score, 1)))\n', 'answer: the scores are rounded in the result')
add(A, '    return " ".join(words) or "none"\n', '    return ", ".join(words) or "none"\n', 'answer: names are joined with commas')
add(A, "{shown(before) or 'no chunk':<27}", "{shown(hits) or 'no chunk':<27}", 'answer: both columns of the output show the same result')
add(A, 'RATIO = 0.8 ', 'RATIO = 0.9 ', 'answer: another ratio')
add(A, '    return sorted(scores.items(), key=lambda item: (-item[1], item[0]))\n', '    return sorted(scores.items(), key=lambda item: -item[1])\n', 'answer: its own ranking leaves equal scores in the order of the dictionary')
add(A, '    kept = []\n    for chunk, score in ranked(scores):\n        if score < floor or len(kept) >= k:\n            break\n        kept.append((chunk, score))\n    return kept\n\n\ndef shown(', '    kept = []\n    for chunk, score in ranked(scores):\n        if score <= floor or len(kept) >= k:\n            break\n        kept.append((chunk, score))\n    return kept\n\n\ndef shown(', 'answer: its own top_k cuts a chunk at the floor')

T2 = 'starter.py'
add(T2, '    if names(first) != "c1":\n', '    if names(first) == "c1":\n', 'starter: the first check is turned around')
add(T2, '    if names(fourth) != "c5 c6":\n', '    if names(fourth) == "c5 c6":\n', 'starter: the second check is turned around')
add(T2, '    if names(fourth) != "c5 c6":\n', '    if not names(fourth).startswith("c5"):\n', 'starter: the second check looks at the best chunk only')
add(T2, '    if names(steps) != "a b":\n', '    if names(steps) == "a b":\n', 'starter: the third check is turned around')
add(T2, '    steps = top_k_close({"a": 1.0, "b": 0.85, "c": 0.72}, K, FLOOR, RATIO)\n', '    steps = top_k_close({"a": 1.0, "b": 0.85, "c": 0.62}, K, FLOOR, RATIO)\n', 'starter: the third check cannot tell the best chunk from the one before')
add(T2, '    if none != [] or whole != top_k(QUESTIONS[3]["scores"], K, FLOOR):\n', '    if none != [] and whole != top_k(QUESTIONS[3]["scores"], K, FLOOR):\n', 'starter: the fourth check needs both to be wrong')
add(T2, '    if none != [] or whole != top_k(QUESTIONS[3]["scores"], K, FLOOR):\n', '    if none != []:\n', 'starter: the fourth check does not try a ratio of 0')
add(T2, '    if none != [] or whole != top_k(QUESTIONS[3]["scores"], K, FLOOR):\n', '    if whole != top_k(QUESTIONS[3]["scores"], K, FLOOR):\n', 'starter: the fourth check does not look at q2')
add(T2, '    return top_k(scores, k, floor)\n\n\ndef names(', '    return top_k(scores, 1, floor)\n\n\ndef names(', 'starter: the stub keeps one chunk')
out = pathlib.Path(r'C:/Users/eric/AppData/Local/Temp/claude/s/827649917190/scratchpad/mut-relevance-floor.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written')
