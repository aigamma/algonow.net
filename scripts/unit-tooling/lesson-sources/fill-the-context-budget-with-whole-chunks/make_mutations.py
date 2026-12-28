"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/fill-the-context-budget-with-whole-chunks/python/src/context_budget')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
add(S, '    return len(text.split())\n', '    return len(text)\n', 'size: the characters are counted')
add(S, '    return len(text.split())\n', '    return len(text.split(" "))\n', 'size: two spaces make an empty token')
PS = '    words = instructions.split()\n    for chunk in chunks:\n        words += chunk.split()\n    words += question.split()\n    return " ".join(words[:limit])\n'
add(S, PS, PS.replace('words[:limit]', 'words[:limit - 1]'), 'as shipped: one token less than the limit')
add(S, PS, PS.replace('words[:limit]', 'words[-limit:]'), 'as shipped: the end of the prompt is kept and not the start')
add(S, PS, PS.replace('    words += question.split()\n', ''), 'as shipped: the question is never added')
add(S, PS, PS.replace('    words = instructions.split()\n    for chunk in chunks:\n        words += chunk.split()\n    words += question.split()\n', '    words = instructions.split() + question.split()\n    for chunk in chunks:\n        words += chunk.split()\n'), 'as shipped: the question stands before the chunks')
add(S, PS, PS.replace('words[:limit]', 'words'), 'as shipped: nothing is cut')
LO = '        stay.append(max(0, min(one, limit - used)))\n        used += one\n    return stay\n'
add(S, LO, LO.replace('max(0, min(one, limit - used))', 'min(one, limit - used)'), 'left: a part past the cut gets a number below zero')
add(S, LO, LO.replace('max(0, min(one, limit - used))', 'max(0, limit - used)'), 'left: a part is given all the room that is left')
add(S, LO, LO.replace('used += one', 'used = one'), 'left: only the part before counts as used')
add(S, LO, LO.replace('min(one, limit - used)', 'min(one, limit - used - 1)'), 'left: the cut comes one token early')
PK = '    kept = []\n    left = room\n    for chunk in chunks:\n        if size(chunk) > left:\n            break\n        kept.append(chunk)\n        left -= size(chunk)\n    return kept\n'
add(S, PK, PK.replace('if size(chunk) > left:', 'if size(chunk) >= left:'), 'pack: a chunk that fills the room exactly is left out')
add(S, PK, PK.replace('            break\n', '            continue\n'), 'pack: a chunk that does not fit is skipped, and the next ones are tried')
add(S, PK, PK.replace('        left -= size(chunk)\n', ''), 'pack: the room is never used up')
add(S, PK, PK.replace('kept.append(chunk)', 'kept.insert(0, chunk)'), 'pack: the chunks are handed back in the opposite order')
add(S, PK, PK.replace('left = room', 'left = room - 1'), 'pack: one token of the room is held back')
add(S, PK, PK.replace('left -= size(chunk)', 'left -= 1'), 'pack: every chunk counts as one token')
add(S, PK, PK.replace('if size(chunk) > left:', 'if size(chunk) > room:'), 'pack: every chunk is measured against the whole room')
BD = '    room = limit - size(instructions) - size(question)\n    if room < 0:\n        raise ValueError(f"the instructions and the question need {limit - room} tokens, and the limit is {limit}")\n    kept = pack(chunks, room)\n    return "\\n".join([instructions] + kept + [question]), kept\n'
add(S, BD, BD.replace('room = limit - size(instructions) - size(question)', 'room = limit - size(instructions)'), 'build: no room is set aside for the question')
add(S, BD, BD.replace('if room < 0:', 'if room <= 0:'), 'build: a limit that holds the two exactly is refused')
add(S, BD, BD.replace('    if room < 0:\n        raise ValueError(f"the instructions and the question need {limit - room} tokens, and the limit is {limit}")\n', ''), 'build: a limit that is too low is let through')
add(S, BD, BD.replace('[instructions] + kept + [question]', '[question] + kept + [instructions]'), 'build: the question comes first')
add(S, BD, BD.replace('"\\n".join(', '" ".join('), 'build: the parts are joined by a space')
add(S, BD, BD.replace('), kept\n', '), chunks\n'), 'build: every chunk is handed back as kept')
add(S, BD, BD.replace('need {limit - room} tokens', 'need {room} tokens'), 'build: the message names the room and not the need')
add(S, BD, BD.replace('kept = pack(chunks, room)', 'kept = pack(chunks, limit)'), 'build: the chunks get the whole limit')
add(S, 'LIMIT = 60 ', 'LIMIT = 61 ', 'the prompt has room for 61 tokens')
add(S, '    "Refunds are not possible for gift cards and vouchers.",\n', '    "Refunds are not possible for gift cards.",\n', 'one chunk of the input is shorter')
add(S, 'QUESTION = "How do I get my money back?"\n', 'QUESTION = "How do I get my money?"\n', 'the question of the input is shorter')
add(S, '    stay = left_of(sizes, LIMIT)\n', '    stay = left_of(sizes, LIMIT + 1)\n', 'the output cuts one token later')
add(S, '        if part in kept or part in [INSTRUCTIONS, QUESTION]:\n', '        if part in kept:\n', 'the output gives the instructions and the question nothing by the rule')
add(S, "{' '.join(shipped.split()[-5:])}", "{' '.join(shipped.split()[-4:])}", 'the output shows four words of the end as shipped')
add(S, '    for number, chunk in enumerate(CHUNKS, start=1):\n', '    for number, chunk in enumerate(CHUNKS):\n', 'the output counts the chunks from zero')
add(S, "{sum(stay):<12}{size(prompt)}", "{sum(sizes):<12}{size(prompt)}", 'the output gives all the tokens as those in the prompt as shipped')

A = 'practice_answer.py'
AN = '    kept = []\n    left = room\n    for chunk in chunks:\n        if size(chunk) > left:\n            continue\n        kept.append(chunk)\n        left -= size(chunk)\n    return kept\n# --- answer ends ---'
add(A, AN, AN.replace('            continue\n', '            break\n'), 'answer: the packing stops at the first chunk that does not fit')
add(A, AN, AN.replace('if size(chunk) > left:', 'if size(chunk) >= left:'), 'answer: a chunk that fills the room exactly is skipped')
add(A, AN, AN.replace('        left -= size(chunk)\n', ''), 'answer: the room is never used up')
add(A, AN, AN.replace('kept.append(chunk)', 'kept.insert(0, chunk)'), 'answer: the chunks are handed back in the opposite order')
add(A, AN, AN.replace('for chunk in chunks:', 'for chunk in sorted(chunks, key=size):'), 'answer: the smallest chunks are packed first')
add(A, AN, AN.replace('    for chunk in chunks:\n        if size(chunk) > left:\n            continue\n        kept.append(chunk)\n        left -= size(chunk)\n', '    for chunk in chunks:\n        left -= size(chunk)\n        if left < 0:\n            continue\n        kept.append(chunk)\n'), 'answer: the room is charged for a chunk that is skipped')
add(A, AN, AN.replace('if size(chunk) > left:', 'if size(chunk) > room:'), 'answer: every chunk is measured against the whole room')
add(A, '            out.append(CHUNKS.index(chunk) + 1)\n', '            out.append(CHUNKS.index(chunk))\n', 'answer: the chunks are numbered from zero')
add(A, '            out.append(0)\n', '            out.append(1)\n', 'answer: a text that is no chunk is called the first chunk')
add(A, '            other = "kept"\n            used += size(chunk)\n', '            other = "kept"\n            used += 1\n', 'answer: the output counts the chunks and not their tokens')
add(A, '        if chunk in before:\n', '        if chunk in after:\n', 'answer: the output shows the new packing in both columns')

R2 = 'starter.py'
add(R2, '    if got != ["a b c d e f"]:\n', '    if got == ["a b c d e f"]:\n', 'starter: the first check is turned around')
add(R2, '    if got != [1, 2, 5]:\n', '    if got == [1, 2, 5]:\n', 'starter: the second check is turned around')
add(R2, '    if got != ["a b c", "h i j"]:\n', '    if got == ["a b c", "h i j"]:\n', 'starter: the last check is turned around')
add(R2, '    got = pack(["a b c d e f", "g h", "i j", "k l"], 7)\n', '    got = pack(["a b c d e f", "g h", "i j", "k l"], 6)\n', 'starter: the first check leaves no token to spare')
add(R2, '    got = pack(["a b c", "d e f g", "h i j"], 6)\n    if got != ["a b c", "h i j"]:', '    got = pack(["a b c", "d e f g h", "i j"], 6)\n    if got != ["a b c", "i j"]:', 'starter: the last check has no chunk that fits exactly')
add(R2, '    got = pack(["a b c d e f", "g h", "i j", "k l"], 7)\n    if got != ["a b c d e f"]:', '    got = pack(["g h", "a b c d e f", "i j", "k l"], 7)\n    if got != ["g h"]:', 'starter: the first check puts a small chunk first')
add(R2, 'three smaller ones would fill the room; got {got!r}")\n        sys.exit(1)\n', 'three smaller ones would fill the room; got {got!r}")\n        sys.exit(0)\n', 'starter: the first check reports and exits with zero')
add(R2, 'and the fifth does; got the chunks {got!r}")\n        sys.exit(1)\n', 'and the fifth does; got the chunks {got!r}")\n', 'starter: the second check reports and goes on')
add(R2, 'the room that is left fits; got {got!r}")\n        sys.exit(1)\n', 'the room that is left fits; got {got!r}")\n', 'starter: the last check reports and goes on')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-context-budget.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
