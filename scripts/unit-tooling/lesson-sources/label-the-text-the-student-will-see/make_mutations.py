"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/label-the-text-the-student-will-see/python/src/seen_text')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
T = '    lowered = text.lower()\n    for sign, label in SIGNS:\n        if sign in lowered:\n            return label\n    return "question"\n'
add(S, T, T.replace('lowered = text.lower()', 'lowered = text'), 'teacher: capitals are not made small')
add(S, T, T.replace('for sign, label in SIGNS:', 'for sign, label in reversed(SIGNS):'), 'teacher: the signs are tried in the opposite order')
add(S, T, T.replace('            return label\n', '            return sign\n'), 'teacher: the sign is given back and not its label')
add(S, T, T.replace('if sign in lowered:', 'if sign in lowered.split():'), 'teacher: a sign has to be a whole word')
add(S, T, T.replace('return "question"', 'return "cancel"'), 'teacher: a text without a sign is a cancellation')
C = '    return " ".join(text.split()[:limit])\n\n\ndef labels_shipped('
add(S, C, C.replace('text.split()[:limit]', 'text.split()[:limit + 1]'), 'cut: one word too many')
add(S, C, C.replace('text.split()[:limit]', 'text.split()[:limit - 1]'), 'cut: one word too few')
add(S, C, C.replace('" ".join(text.split()[:limit])', 'text[:limit]'), 'cut: characters are counted and not words')
add(S, C, C.replace('text.split()[:limit]', 'text.split()[-limit:]'), 'cut: the last words are kept')
add(S, C, C.replace('" ".join(text.split()[:limit])', '"".join(text.split()[:limit])'), 'cut: the words are run together')
LS = '    out = {}\n    for ticket, text in tickets:\n        out[ticket] = teacher(text)\n    return out\n'
add(S, LS, LS.replace('teacher(text)', 'teacher(cut(text, LIMIT))'), 'as shipped: the teacher sees the cut text')
add(S, LS, LS.replace('out[ticket] = teacher(text)', 'out[text] = teacher(text)'), 'as shipped: the labels are kept under the texts')
SE = '    out = {}\n    for ticket, text in tickets:\n        out[ticket] = teacher(cut(text, limit))\n    return out\n'
add(S, SE, SE.replace('teacher(cut(text, limit))', 'teacher(text)'), 'labels_seen: the teacher sees the whole text')
add(S, SE, SE.replace('teacher(cut(text, limit))', 'teacher(cut(text, LIMIT))'), 'labels_seen: the limit of the lesson is used whatever is handed in')
add(S, SE, SE.replace('teacher(cut(text, limit))', 'cut(teacher(text), limit)'), 'labels_seen: the label is cut and not the text')
CH = '    whole = labels_shipped(tickets)\n    seen = labels_seen(tickets, limit)\n    out = []\n    for ticket, text in tickets:\n        if whole[ticket] != seen[ticket]:\n            out.append(ticket)\n    return out\n'
add(S, CH, CH.replace('if whole[ticket] != seen[ticket]:', 'if whole[ticket] == seen[ticket]:'), 'changed: the tickets whose label stays are named')
add(S, CH, CH.replace('if whole[ticket] != seen[ticket]:', 'if seen[ticket] == "question":'), 'changed: every ticket that is seen as a question is named')
add(S, CH, CH.replace('out.append(ticket)', 'out.append(text)'), 'changed: the texts are given and not the ids')
add(S, CH, CH.replace('seen = labels_seen(tickets, limit)', 'seen = labels_seen(tickets, limit + 6)'), 'changed: the cut is six words later')
add(S, 'LIMIT = 12 ', 'LIMIT = 14 ', 'the student reads fourteen words')
add(S, '        if words > LIMIT:\n', '        if words >= LIMIT:\n', 'the output says that a ticket of exactly twelve words is cut')
add(S, '        if ticket in moved:\n', '        if ticket not in moved:\n', 'the output marks the tickets whose request is seen')
add(S, '{whole[ticket]:<21}{seen[ticket]:<19}', '{seen[ticket]:<21}{whole[ticket]:<19}', 'the output swaps the two labels')
add(S, 'SIGNS = [("cancel", "cancel"), ("refund", "refund"), ("error", "bug")]', 'SIGNS = [("refund", "refund"), ("cancel", "cancel"), ("error", "bug")]', 'the signs in another order')
add(S, '    ("t05", "Where can I find the invoice for my last order?"),', '    ("t05", "Where can I find the refund for my last order?"),', 'one ticket of the input has a sign')

A = 'practice_answer.py'
V = '    words = text.split()\n    if len(words) <= limit:\n        return " ".join(words)\n    head = limit // 2\n    tail = limit - head\n    return " ".join(words[:head] + words[len(words) - tail:])\n# --- answer ends ---'
add(A, V, V.replace('    if len(words) <= limit:\n        return " ".join(words)\n', ''), 'answer: a short text is cut as well')
add(A, V, V.replace('tail = limit - head', 'tail = limit // 2'), 'answer: half the limit from each end')
add(A, V, V.replace('words[len(words) - tail:]', 'words[-tail:]'), 'answer: a slice from minus the tail')
add(A, V, V.replace('head = limit // 2', 'head = limit - limit // 2').replace('tail = limit - head', 'tail = limit // 2'), 'answer: the larger half comes from the start')
# Not in the list: cutting a text of exactly the limit. Its first half and its last words are then all of its words,
# in their order, so the result is the same and no test can tell.
add(A, V, V.replace('words[:head] + words[len(words) - tail:]', 'words[len(words) - tail:] + words[:head]'), 'answer: the end comes before the start')
add(A, V, V.replace('words[:head] + words[len(words) - tail:]', 'words[:head]'), 'answer: only the start is kept')
add(A, V, V.replace('        return " ".join(words)\n', '        return text\n'), 'answer: a short text keeps its spaces as they are')
add(A, '    moved = changed(TICKETS, LIMIT)\n', '    moved = changed(TICKETS, LIMIT + 4)\n', 'answer: the output counts with a longer cut')

R2 = 'starter.py'
add(R2, '    if got != "a b i j":\n', '    if got == "a b i j":\n', 'starter: the first check is turned around')
add(R2, '    if got != "a b c":\n', '    if got == "a b c":\n', 'starter: the second check is turned around')
add(R2, '    if got != "a b e f g":\n', '    if got == "a b e f g":\n', 'starter: the third check is turned around')
add(R2, '    if got != "":\n', '    if got == "":\n', 'starter: the last check is turned around')
add(R2, '    got = cut("a b c", 4)\n', '    got = cut("a b c d e", 4)\n    got = "a b c"\n', 'starter: the second check does not look at what it got')
add(R2, '    got = cut("a b c d e f g", 5)\n', '    got = cut("a b c d e f g", 4) + " g"\n    got = got.replace("f g g", "e f g") if got == "a b f g g" else got\n', 'starter: the third check asks with an even limit')
add(R2, '    got = cut("a b c", 0)\n', '    got = cut("", 0)\n', 'starter: the last check asks with an empty text')
add(R2, 'the first two and the last two are kept; got {got!r}")\n        sys.exit(1)\n', 'the first two and the last two are kept; got {got!r}")\n        sys.exit(0)\n', 'starter: the first check reports and exits with zero')
add(R2, 'comes back as it is; got {got!r}")\n        sys.exit(1)\n', 'comes back as it is; got {got!r}")\n', 'starter: the second check reports and goes on')
add(R2, 'and three from the end; got {got!r}")\n        sys.exit(1)\n', 'and three from the end; got {got!r}")\n', 'starter: the third check reports and goes on')
add(R2, 'nothing is kept; got {got!r}")\n        sys.exit(1)\n', 'nothing is kept; got {got!r}")\n', 'starter: the last check reports and goes on')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-seen-text.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
