"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/keep-the-end-marker-when-a-target-is-cut/python/src/end_marker')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
SH = '    tokens = reply.split()\n    tokens.append(END)\n    return tokens[:limit]\n'
add(S, SH, SH.replace('return tokens[:limit]', 'return tokens[:limit + 1]'), 'as shipped: one token more than the limit')
add(S, SH, SH.replace('return tokens[:limit]', 'return tokens'), 'as shipped: nothing is cut')
add(S, SH, SH.replace('    tokens.append(END)\n', ''), 'as shipped: no marker is added')
add(S, SH, SH.replace('    tokens.append(END)\n    return tokens[:limit]\n', '    tokens = tokens[:limit]\n    tokens.append(END)\n    return tokens\n'), 'as shipped: the marker is added after the cut')
TG = '    if limit < 1:\n        raise ValueError(f"a target needs room for the end marker; got a limit of {limit}")\n    tokens = reply.split()[:limit - 1]\n    tokens.append(END)\n    return tokens\n'
add(S, TG, TG.replace('if limit < 1:', 'if limit < 0:'), 'target: a limit of zero is let through')
add(S, TG, TG.replace('if limit < 1:', 'if limit < 2:'), 'target: a limit of one is refused')
add(S, TG, TG.replace('[:limit - 1]', '[:limit]'), 'target: the marker is one token over the limit')
add(S, TG, TG.replace('[:limit - 1]', '[:limit - 2]'), 'target: one word too few')
add(S, TG, TG.replace('    tokens.append(END)\n    return tokens\n', '    return tokens\n'), 'target: no marker')
add(S, TG, TG.replace('tokens.append(END)', 'tokens.insert(0, END)'), 'target: the marker comes first')
add(S, TG, TG.replace('got a limit of {limit}")', 'got {limit}")'), 'target: another message for a limit that is too low')
add(S, TG, TG.replace('        raise ValueError(f"a target needs room for the end marker; got a limit of {limit}")\n', '        return [END]\n'), 'target: a limit that is too low gives the marker alone')
add(S, TG, TG.replace('reply.split()[:limit - 1]', 'reply.split(" ")[:limit - 1]'), 'target: two spaces make an empty token')
EN = '    return len(tokens) > 0 and tokens[-1] == END\n'
add(S, EN, '    return len(tokens) > 0 and tokens[0] == END\n', 'ends: the first token is looked at')
add(S, EN, '    return tokens[-1] == END\n', 'ends: an empty target is not expected')
add(S, EN, '    return len(tokens) > 0 and tokens[-1] != END\n', 'ends: turned around')
add(S, EN, '    return END in tokens\n', 'ends: the marker may stand anywhere')
add(S, '    return len(reply.split()) > limit - 1\n', '    return len(reply.split()) > limit\n', 'cut: as many words as the limit are said to fit')
add(S, '    return len(reply.split()) > limit - 1\n', '    return len(reply.split()) >= limit - 1\n', 'cut: a reply that fills the room is said to be cut')
add(S, '    return f"{len(tokens)} tokens, ends {tokens[-1]}"\n', '    return f"{len(tokens)} tokens, ends {tokens[0]}"\n', 'told: the first token is named')
add(S, '    return f"{len(tokens)} tokens, ends {tokens[-1]}"\n', '    return f"{len(tokens) - 1} tokens, ends {tokens[-1]}"\n', 'told: the marker is not counted')
add(S, 'LIMIT = 12  ', 'LIMIT = 11  ', 'a target has room for eleven tokens')
add(S, 'END = "<end>"', 'END = "<stop>"', 'another end marker')
add(S, '    "We have reset your password. Check your email for the link.",\n', '    "We have reset your password. Check your email for a new link.",\n', 'one reply of the input has a word more')
add(S, '    for number, reply in enumerate(REPLIES, start=1):\n', '    for number, reply in enumerate(REPLIES):\n', 'the output counts the replies from zero')
add(S, '        if ends(shipped):\n            ended_shipped += 1\n', '        if ends(fixed):\n            ended_shipped += 1\n', 'the output counts the markers of the rule for what shipped')
add(S, '        if is_cut(reply, LIMIT):\n            cut += 1\n', '        if not is_cut(reply, LIMIT):\n            cut += 1\n', 'the output counts the replies that fit as cut')
add(S, '{told(shipped):<28}{told(fixed)}")\n', '{told(fixed):<28}{told(shipped)}")\n', 'the output puts the two targets in the wrong columns')
add(S, '        fixed = target(reply, LIMIT)\n', '        fixed = target(reply, LIMIT + 1)\n', 'the output makes the targets of the rule one token longer')

A = 'practice_answer.py'
AN = '    if len(words) > len(tokens) - 1:\n        last = len(tokens) - 1\n        while last > 0 and tokens[last - 1][-1] not in SENTENCE_ENDS:\n            last -= 1\n        if last > 0:\n            tokens = tokens[:last]\n            tokens.append(END)\n    return tokens\n# --- answer ends ---'
add(A, AN, AN.replace('if len(words) > len(tokens) - 1:', 'if len(words) >= len(tokens) - 1:'), 'answer: a reply that fits is cut back as well')
add(A, AN, AN.replace('tokens[last - 1][-1] not in', 'tokens[last - 1][0] not in'), 'answer: the first character of a word is looked at')
add(A, AN, AN.replace('not in SENTENCE_ENDS', 'in SENTENCE_ENDS'), 'answer: the walk stops at a word that ends nothing')
add(A, AN, AN.replace('last -= 1', 'last -= 2'), 'answer: the walk back takes two steps at a time')
add(A, AN, AN.replace('if last > 0:', 'if last >= 0:'), 'answer: nothing is kept when no sentence ends in the room')
add(A, AN, AN.replace('tokens = tokens[:last]', 'tokens = tokens[:last - 1]'), 'answer: the word that ends the sentence is cut off')
add(A, AN, AN.replace('            tokens = tokens[:last]\n            tokens.append(END)\n', '            tokens = tokens[:last]\n'), 'answer: a target that is cut at a sentence has no marker')
add(A, AN, AN.replace('        last = len(tokens) - 1\n        while last > 0 and', '        last = 1\n        while last < len(tokens) - 1 and').replace('last -= 1', 'last += 1').replace('if last > 0:', 'if last < len(tokens) - 1:'), 'answer: the cut is at the first end of a sentence')
add(A, 'SENTENCE_ENDS = ".!?"', 'SENTENCE_ENDS = "."  ', 'answer: only a full stop ends a sentence')
add(A, '    tokens = reply.split()[:limit - 1]\n', '    tokens = reply.split()[:limit]\n', 'answer: the plain cut is one word too long')
add(A, '    return len(tokens) > 1 and tokens[-2][-1] in SENTENCE_ENDS\n', '    return len(tokens) > 1 and tokens[-1][-1] in SENTENCE_ENDS\n', 'answer: the output asks the marker whether it ends a sentence')
add(A, '        kept += len(after) - 1\n', '        kept += len(after)\n', 'answer: the output counts the marker as a word')
add(A, '        if sentence_end(after):\n            whole += 1\n', '        if sentence_end(before):\n            whole += 1\n', 'answer: the output counts the plain cut twice')

R2 = 'starter.py'
add(R2, '    if got != ["The", "outage", "is", "fixed.", END]:\n', '    if got == ["The", "outage", "is", "fixed.", END]:\n', 'starter: the first check is turned around')
add(R2, '    if got != ["Done.", "Your", "refund", "was", "sent", "today.", END]:\n', '    if got == ["Done.", "Your", "refund", "was", "sent", "today.", END]:\n', 'starter: the second check is turned around')
add(R2, '    if got != plain_cut("Our engineers are looking', '    if got == plain_cut("Our engineers are looking', 'starter: the third check is turned around')
add(R2, '    if got != ["It", "works.", "Thanks", END]:\n', '    if got == ["It", "works.", "Thanks", END]:\n', 'starter: the last check is turned around')
add(R2, '    got = target("Done. Your refund was sent today. It can take three days to show on your statement.", LIMIT)\n    if got != ["Done.", "Your", "refund", "was", "sent", "today.", END]:', '    got = target("Your refund was sent today. It can take three days to show on your statement. Done.", LIMIT)\n    if got != ["Your", "refund", "was", "sent", "today.", END]:', 'starter: the second check has one end of a sentence in the room')
add(R2, '    if got != plain_cut("Our engineers are looking into the sync problem and will write to you soon.", LIMIT):\n', '    if len(got) > LIMIT:\n', 'starter: the third check looks at the length only')
add(R2, '    got = target("It works. Thanks", LIMIT)\n    if got != ["It", "works.", "Thanks", END]:', '    got = target("It works. Thanks.", LIMIT)\n    if got != ["It", "works.", "Thanks.", END]:', 'starter: the last check hands over a reply that ends with a full stop')
add(R2, 'which is the last one that fits; got {got!r}")\n        sys.exit(1)\n', 'which is the last one that fits; got {got!r}")\n        sys.exit(0)\n', 'starter: the first check reports and exits with zero')
add(R2, 'the cut is at the last end of a sentence; got {got!r}")\n        sys.exit(1)\n', 'the cut is at the last end of a sentence; got {got!r}")\n', 'starter: the second check reports and goes on')
add(R2, 'the plain cut is kept; got {got!r}")\n        sys.exit(1)\n', 'the plain cut is kept; got {got!r}")\n', 'starter: the third check reports and goes on')
add(R2, 'that fits is not cut at all; got {got!r}")\n        sys.exit(1)\n', 'that fits is not cut at all; got {got!r}")\n', 'starter: the last check reports and goes on')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-end-marker.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
