"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/one-search-for-each-part-of-a-question/python/src/question_parts')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
add(S, 'ROOM = 3 ', 'ROOM = 4 ', 'data: room for four chunks')
add(S, 'PARTS = ["How long is the refund window for annual plans", "who approves an exception"]\n', 'PARTS = ["How long is the refund window for annual plans", "who approves a refund"]\n', 'data: the second part asks about a refund')
add(S, 'ANSWERS = ["refunds-1", "exceptions-1"] ', 'ANSWERS = ["refunds-1", "exceptions-2"] ', 'data: another chunk is named as the answer of the second part')
add(S, '    "exceptions-1": "The support lead approves an exception to any policy.",\n', '    "exceptions-1": "The support lead signs an exception to any policy.",\n', 'data: the chunk about exceptions says signs')
add(S, '    for word in text.lower().split():\n', '    for word in text.split():\n', 'words: a capital makes another word')
add(S, '        word = word.strip(".,?!:;")\n', '        word = word.strip()\n', 'words: a mark stays at the end of a word')
add(S, '        if word != "":\n            found.add(word)\n', '        if True:\n            found.add(word)\n', 'words: a mark alone counts as a word')
add(S, '    return len(asked & there) / math.sqrt(len(asked) * len(there))\n', '    return len(asked | there) / math.sqrt(len(asked) * len(there))\n', 'match: the words of either text, and not the shared ones')
add(S, '    return len(asked & there) / math.sqrt(len(asked) * len(there))\n', '    return len(asked & there) / len(asked)\n', 'match: the length of the chunk plays no part')
add(S, '    return len(asked & there) / math.sqrt(len(asked) * len(there))\n', '    return len(asked & there) / (len(asked) * len(there))\n', 'match: divided by the product, and not by its root')
add(S, '    if len(asked) == 0 or len(there) == 0:\n        return 0.0\n', '    if len(asked) == 0:\n        return 0.0\n', 'match: a text without words divides by zero')
add(S, '    if len(asked) == 0 or len(there) == 0:\n        return 0.0\n', '    if len(asked) == 0 or len(there) == 0:\n        return 1.0\n', 'match: two texts without words match fully')
add(S, '    return (-pair[1], pair[0])\n', '    return (pair[1], pair[0])\n', 'best_first: the worst match first')
add(S, '    return (-pair[1], pair[0])\n', '    return (-pair[1],)\n', 'best_first: equal matches stay in the order they came')
add(S, '        if score > 0:\n            found.append((name, score))\n', '        if score >= 0:\n            found.append((name, score))\n', 'search: a chunk without a word in common is kept')
add(S, '    found.sort(key=best_first)\n', '', 'search: the chunks are not sorted')
add(S, '    return found[:k]\n', '    return found[:k + 1]\n', 'search: one chunk too many')
add(S, '    return found[:k]\n', '    return found\n', 'search: every chunk that matches')
add(S, '        names.append(name)\n    return names\n', '        names.insert(0, name)\n    return names\n', 'names_of: the names come in the order turned around')
add(S, '    return names_of(search(question, chunks, k))\n', '    return names_of(search(question, chunks, k - 1))\n', 'as shipped: one chunk too few')
T = '''            while places[which] < len(names) and names[places[which]] in taken:
                places[which] += 1
            if places[which] < len(names) and len(taken) < k:
                taken.append(names[places[which]])
                places[which] += 1
                moved = True
'''
add(S, T, T.replace('            while places[which] < len(names) and names[places[which]] in taken:\n                places[which] += 1\n', ''), 'take_turns: a name that is already taken is taken again')
add(S, T, T.replace(' and len(taken) < k:', ':'), 'take_turns: a round is finished when the room is already full')
add(S, T, T.replace('                moved = True\n', ''), 'take_turns: the turns stop after one round')
add(S, T, T.replace('taken.append(names[places[which]])', 'taken.insert(0, names[places[which]])'), 'take_turns: the names come in the order turned around')
add(S, '    places = [0] * len(lists)\n', '    places = [1] * len(lists)\n', 'take_turns: every list begins at its second name')
add(S, '        for which, names in enumerate(lists):\n', '        for which, names in reversed(list(enumerate(lists))):\n', 'take_turns: the last list has the first turn')
add(S, '        lists.append(names_of(search(part, chunks, k)))\n', '        lists.append(names_of(search(part, chunks, 1)))\n', 'by_parts: every part gives one chunk only')
add(S, '    return take_turns(lists, k)\n', '    return take_turns(lists, k - 1)\n', 'by_parts: one chunk too few')
add(S, '    for part in parts:\n        lists.append', '    for part in parts[:1]:\n        lists.append', 'by_parts: only the first part is searched')
add(S, '    return take_turns(lists, k)\n', '    return lists[0][:k]\n', 'by_parts: the first list alone fills the room')
add(S, '        if answer in names:\n            count += 1\n', '        if answer not in names:\n            count += 1\n', 'answered: the parts without their answer are counted')
add(S, '        if answer in names:\n            count += 1\n', '        if answer in names:\n            count = 1\n', 'answered: never more than one')
add(S, '    for name, score in search(QUESTION, CHUNKS, ROOM):\n', '    for name, score in search(PARTS[0], CHUNKS, ROOM):\n', 'demonstration: the first table is the search of the first part')
add(S, '        print(f"  {score:.3f}  {name:<13} {CHUNKS[name]}")\n', '        print(f"  {score:.2f}  {name:<13} {CHUNKS[name]}")\n', 'demonstration: two decimals')
add(S, '    for number, part in enumerate(PARTS, start=1):\n', '    for number, part in enumerate(PARTS):\n', 'demonstration: the parts are numbered from 0')
add(S, '    ruled = by_parts(PARTS, CHUNKS, ROOM)\n', '    ruled = as_shipped(QUESTION, CHUNKS, ROOM)\n', 'demonstration: the rule is what shipped')
add(S, "{' and '.join(ANSWERS)}", "{', '.join(ANSWERS)}", 'demonstration: the answers are joined with a comma')
add(S, '        for name, score in search(part, CHUNKS, ROOM):\n            print(f"  {score:.3f}  {name}")\n', '        for name, score in search(part, CHUNKS, ROOM - 1):\n            print(f"  {score:.3f}  {name}")\n', 'demonstration: the lists of the parts are one chunk short')

A = 'practice_answer.py'
R = '''    kept = []
    for name, score in found:
        if score >= least:
            kept.append((name, score))
    return kept
'''
add(A, R, R.replace('score >= least', 'score > least'), 'practice answer: a match that is exactly the floor is dropped')
add(A, R, R.replace('score >= least', 'score < least'), 'practice answer: the weak matches are kept')
add(A, R, R.replace('kept.append((name, score))', 'kept.append((name, least))'), 'practice answer: every match is replaced by the floor')
add(A, R, R.replace('    return kept\n', '    return kept[:1]\n'), 'practice answer: only the best match is kept')
add(A, '        lists.append(names_of(above(search(part, chunks, k), least)))\n', '        lists.append(names_of(search(part, chunks, k)))\n', 'practice answer: the floor is not used for the turns')
add(A, 'LEAST = 0.35 ', 'LEAST = 0.25 ', 'practice answer: a lower floor')
add(A, '        found = above(search(part, CHUNKS, ROOM), LEAST)\n', '        found = search(part, CHUNKS, ROOM)\n', 'practice answer: the lists are printed without the floor')
add(A, '        if len(found) == 0:\n', '        if len(found) != 0:\n', 'practice answer: nothing reaches the floor is printed for the wrong part')
add(A, 'PARTS = ["How long is the refund window for annual plans", "what is the office dog called"]\n', 'PARTS = ["How long is the refund window for annual plans", "who approves an exception"]\n', 'practice answer: the question of the worked example')
add(A, '            while places[which] < len(names) and names[places[which]] in taken:\n                places[which] += 1\n', '', 'practice answer: its copy of take_turns takes a name twice')

P = 'starter.py'
add(P, '    return found\n\n\ndef by_parts', '    return []\n\n\ndef by_parts', 'starter: as shipped nothing is kept')
add(P, '    if got != [("a", 0.5)]:\n', '    if got == "never":\n', 'starter: the first check is switched off')
add(P, '    if got != [("a", 0.35)]:\n', '    if got == "never":\n', 'starter: the check of the exact floor is switched off')
add(P, '    if got != [("a", 0.9), ("c", 0.6)]:\n', '    if got == "never":\n', 'starter: the check after a weak match is switched off')
add(P, '    if given != [("a", 0.1), ("b", 0.1), ("c", 0.5)]:\n', '    if given == "never":\n', 'starter: the check of the list that was handed over is switched off')
add(P, '        if score > 0:\n            found.append((name, score))\n', '        if score >= 0:\n            found.append((name, score))\n', 'starter: its copy of search keeps a chunk without a word in common')
add(P, '    return take_turns(lists, k)\n', '    return take_turns(lists, k + 1)\n', 'starter: its turns take one chunk too many')
add(P, 'LEAST = 0.35 ', 'LEAST = 0.5 ', 'starter: a higher floor')

out = pathlib.Path(sys.argv[1])
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
