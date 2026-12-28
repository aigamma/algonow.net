"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/cut-the-prompt-not-the-answer-when-an-example-is-too-long/python/src/cut_prompt')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
CR = '    return (prompt + answer)[:limit]\n'
add(S, CR, '    return (prompt + answer)[-limit:]\n', 'as shipped: the last tokens are kept, which is the rule')
add(S, CR, '    return (prompt + answer)[:limit + 1]\n', 'as shipped: one token too many is kept')
add(S, CR, '    return prompt[:limit] + answer\n', 'as shipped: the prompt is cut and the answer is added whole, past the limit')
add(S, CR, '    return (answer + prompt)[:limit]\n', 'as shipped: the answer stands before the prompt')
add(S, CR, '    return (prompt + answer)[:limit - 1]\n', 'as shipped: one token too few is kept')
FI = '''    room = limit - len(answer)
    if room < 1:
        return None
    return prompt[-room:] + answer
'''
add(S, FI, FI.replace('    if room < 1:\n        return None\n', ''), 'fit: with no room left, minus zero keeps the whole prompt')
add(S, FI, FI.replace('if room < 1:', 'if room < 0:'), 'fit: an answer that fills the room is kept, with the whole prompt in front of it')
add(S, FI, FI.replace('if room < 1:', 'if room < 2:'), 'fit: an example with room for one token of the prompt is dropped')
add(S, FI, FI.replace('return prompt[-room:] + answer', 'return prompt[:room] + answer'), 'fit: the oldest tokens of the prompt are kept, and not the newest')
add(S, FI, FI.replace('return prompt[-room:] + answer', 'return answer + prompt[-room:]'), 'fit: the answer stands before the prompt')
add(S, FI, FI.replace('room = limit - len(answer)', 'room = limit - len(answer) - 1'), 'fit: one token of room is given away')
add(S, FI, FI.replace('return prompt[-room:] + answer', 'return prompt[-room:] + answer[:room]'), 'fit: the answer is cut to the room of the prompt')
add(S, FI, FI.replace('        return None\n', '        return answer[:limit]\n'), 'fit: an answer that does not fit is cut, and not dropped')
add(S, 'LIMIT = 14 ', 'LIMIT = 12 ', 'the limit of the input is 12 tokens')
add(S, '        ["we", "will", "send", "a", "new", "one", "<end>"]),', '        ["we", "will", "send", "a", "new", "one", "to", "you", "today", "<end>"]),', 'the first answer of the input is longer')
add(S, '        ["my", "invoice", "is", "wrong"],', '        ["my", "last", "invoice", "is", "wrong"],', 'the first prompt of the input has a token more')
add(S, '        kept = max(0, len(shipped) - len(prompt))\n', '        kept = len(shipped) - len(prompt)\n', 'the output counts the answer tokens without a floor of zero')
add(S, '        was = f"answer {kept} of {len(answer)}"\n', '        was = f"answer {kept} of {len(shipped)}"\n', 'the output gives the kept tokens as the length of the answer')
add(S, '            left = len(ruled) - len(answer)\n', '            left = len(ruled)\n', 'the output counts the whole example as the prompt that is kept')
add(S, '            whole_ruled += 1\n', '            whole_ruled += 2\n', 'the output counts every kept example twice')
add(S, '        whole_shipped += kept == len(answer)\n', '        whole_shipped += kept > 0\n', 'the output counts a cut answer as a whole one')
add(S, '            dropped += 1\n', '            dropped += 0\n', 'the output does not count the dropped example')
add(S, "{name:<15}{len(prompt):<8}{len(answer):<8}{was:<20}{now}", "{name:<15}{len(answer):<8}{len(prompt):<8}{was:<20}{now}", 'the output has the two lengths the other way round')

A = 'practice_answer.py'
AN = '''    room = limit - len(answer)
    if room < 1:
        return None
    kept = prompt[-room:]
    if len(kept) < least and len(kept) < len(prompt):
        return None
    return kept + answer
# --- answer ends ---'''
add(A, AN, AN.replace('if len(kept) < least and len(kept) < len(prompt):', 'if len(kept) < least:'), 'answer: every short prompt is dropped')
add(A, AN, AN.replace('if len(kept) < least and len(kept) < len(prompt):', 'if len(kept) <= least and len(kept) < len(prompt):'), 'answer: a prompt cut to exactly the least is dropped')
add(A, AN, AN.replace('if len(kept) < least and len(kept) < len(prompt):', 'if room < least:'), 'answer: the room is compared, and not the prompt')
add(A, AN, AN.replace('    if len(kept) < least and len(kept) < len(prompt):\n        return None\n', ''), 'answer: the least is not looked at, as shipped')
add(A, AN, AN.replace('len(kept) < len(prompt)', 'len(kept) <= len(prompt)'), 'answer: a short prompt that fits whole is dropped too')
add(A, AN, AN.replace('    if room < 1:\n        return None\n', ''), 'answer: with no room left, minus zero keeps the whole prompt')
add(A, AN, AN.replace('    return kept + answer\n', '    return kept[:least] + answer\n'), 'answer: the kept prompt is cut down to the least')
add(A, 'LEAST = 6 ', 'LEAST = 5 ', 'answer: the least of the input is 5 tokens')
add(A, 'LIMIT = 14 ', 'LIMIT = 15 ', 'answer: the limit of the input is 15 tokens')
add(A, '            count_kept += 1\n', '            count_kept += 0\n', 'answer: the output counts no kept example')
add(A, '            now = f"kept, with {len(ruled) - len(answer)} of the prompt"\n', '            now = f"kept, with {len(ruled)} of the prompt"\n', 'answer: the output counts the whole example as the prompt')

R2 = 'starter.py'
add(R2, '    got = fit(letters, ["x"] * 10, 14, 6)\n    if got is not None:\n', '    got = fit(letters, ["x"] * 10, 14, 6)\n    if got is None:\n', 'starter: the first check is turned around')
add(R2, '    if got != ["a", "b"] + ["x"] * 10:\n', '    if got == ["a", "b"] + ["x"] * 10:\n', 'starter: the second check is turned around')
add(R2, '    if got != letters[2:] + ["x"] * 8:\n', '    if got == letters[2:] + ["x"] * 8:\n', 'starter: the last check is turned around')
add(R2, '    got = fit(letters, ["x"] * 10, 14, 6)\n', '    got = fit(letters, ["x"] * 14, 14, 6)\n', 'starter: the first check has an answer that fills the room')
add(R2, '    got = fit(["a", "b"], ["x"] * 10, 14, 6)\n', '    got = fit(["a", "b"], ["x"], 14, 6)\n    got = got and ["a", "b"] + ["x"] * 10\n', 'starter: the second check has room to spare')
add(R2, '    got = fit(letters, ["x"] * 8, 14, 6)\n', '    got = fit(letters, ["x"] * 7, 14, 6)\n    got = got and letters[2:] + ["x"] * 8\n', 'starter: the last check has a prompt cut to one more than the least')
add(R2, "is under the least of 6; got {len(got)} tokens\")\n        sys.exit(1)\n", "is under the least of 6; got {len(got)} tokens\")\n        sys.exit(0)\n", 'starter: the first check reports and exits with zero')
add(R2, "is kept: 12 tokens; got {got!r}\")\n        sys.exit(1)\n", "is kept: 12 tokens; got {got!r}\")\n", 'starter: the second check reports and goes on')
add(R2, "is kept: 14 tokens; got {got!r}\")\n        sys.exit(1)\n", "is kept: 14 tokens; got {got!r}\")\n", 'starter: the last check reports and goes on')
add(R2, '    room = limit - len(answer)\n    if room < 1:\n        return None\n    return prompt[-room:] + answer\n', '    room = limit - len(answer)\n    if room < least:\n        return None\n    return prompt[-room:] + answer\n', 'starter: as shipped the room is compared with the least')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-cut-prompt.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
