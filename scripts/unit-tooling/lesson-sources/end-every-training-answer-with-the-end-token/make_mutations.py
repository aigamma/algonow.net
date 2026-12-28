"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/end-every-training-answer-with-the-end-token/python/src/end_token')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
add(S, 'END = "<end>"', 'END = "<stop>"', 'data: another end token')
add(S, 'LIMIT = 16 ', 'LIMIT = 12 ', 'data: a shorter limit')
add(S, '"refunds take five business days .",', '"refunds take five days .",', 'data: a shorter answer')
add(S, '"open the team page . choose add seat .",', '"open the team page .",', 'data: an answer with one sentence less')
add(S, '"the export is sent by mail .",', '"your export is sent by mail .",', 'data: another first word')
A = '''    rows = []
    for answer in answers:
        rows.append(answer.split())
    return rows
'''
add(S, A, A.replace('rows.append(answer.split())', 'rows.append(answer.split() + [END])'), 'as shipped: the rows have the end token')
add(S, A, A.replace('rows.append(answer.split())', 'rows.append(answer.split()[:-1])'), 'as shipped: the last token of every answer is lost')
add(S, A, A.replace('rows.append(answer.split())', 'rows.append(answer.split(" . "))'), 'as shipped: the answers are cut at their periods')
R = '''        rows.append(answer.split() + [END])
'''
add(S, R, '        rows.append([END] + answer.split())\n', 'the rule: the end token comes first')
add(S, R, '        rows.append(answer.split() + [END, END])\n', 'the rule: two end tokens')
add(S, R, '        rows.append(answer.split())\n', 'the rule: no end token')
add(S, R, '        rows.append(answer.split()[:-1] + [END])\n', 'the rule: the end token takes the place of the last token')
C = '''    for place, row in enumerate(rows):
        if not row or row[-1] != END:
            raise ValueError(f"row {place} does not end with {END}")
        if END in row[:-1]:
            raise ValueError(f"row {place} has {END} before its end")
'''
add(S, C, C.replace('if not row or row[-1] != END:', 'if row[-1] != END:'), 'check: an empty row is not refused with a message')
add(S, C, C.replace('if not row or row[-1] != END:', 'if not row or row[0] != END:'), 'check: the first token is looked at')
add(S, C, C.replace('if not row or row[-1] != END:', 'if not row or END not in row:'), 'check: an end token anywhere is enough')
add(S, C, C.replace('        if END in row[:-1]:\n', '        if END in row:\n'), 'check: every row with an end token is refused')
add(S, C, C.replace('        if END in row[:-1]:\n            raise ValueError(f"row {place} has {END} before its end")\n', ''), 'check: an end token in the middle of a row passes')
add(S, C, C.replace('f"row {place} does not end with {END}"', 'f"row {place + 1} does not end with {END}"'), 'check: the message names the row after the one that is wrong')
add(S, C, C.replace('for place, row in enumerate(rows):', 'for place, row in enumerate(rows[:1]):'), 'check: only the first row is looked at')
add(S, C, C.replace('        if not row or row[-1] != END:\n            raise ValueError(f"row {place} does not end with {END}")\n', ''), 'check: a row without the end token passes')
L = '''        for before, after in zip([START] + row, row):
            if before not in table:
                table[before] = {}
            table[before][after] = table[before].get(after, 0) + 1
'''
add(S, L, L.replace('zip([START] + row, row)', 'zip(row, row[1:])'), 'learn: nothing is counted for the start of a row')
add(S, L, L.replace('zip([START] + row, row)', 'zip([START] + row, row[1:])'), 'learn: every token is paired with the one two places on')
add(S, L, L.replace('table[before][after] = table[before].get(after, 0) + 1', 'table[before][after] = 1'), 'learn: every pair counts once, however often it comes')
add(S, L, L.replace('.get(after, 0) + 1', '.get(after, 1) + 1'), 'learn: every count is one too high')
add(S, L, L.replace('            if before not in table:\n                table[before] = {}\n', '            table[before] = {}\n'), 'learn: only the last follower of a token is kept')
add(S, L, L.replace('table[before][after] = table[before].get(after, 0) + 1', 'table[before][after] = table[before].get(before, 0) + 1'), 'learn: the count is looked up under the wrong token')
F = '''    best, most = None, 0
    for after, count in table.get(token, {}).items():
        if count > most:
            best, most = after, count
    return best
'''
add(S, F, F.replace('if count > most:', 'if count >= most:'), 'follow: of two that come equally often the last')
add(S, F, F.replace('if count > most:', 'if count < most:'), 'follow: nothing is ever chosen')
add(S, F, F.replace('best, most = None, 0', 'best, most = None, 1'), 'follow: a follower that was seen once is never chosen')
add(S, F, F.replace('table.get(token, {}).items()', 'table[token].items()'), 'follow: a token that was never seen is an error')
add(S, F, F.replace('best, most = after, count', 'best, most = after, most'), 'follow: the last follower wins')
P = '''    tokens = [first]
    while len(tokens) < limit:
        after = follow(table, tokens[-1])
        if after is None or after == END:
            return tokens, after == END
        tokens.append(after)
    return tokens, False
'''
add(S, P, P.replace('while len(tokens) < limit:', 'while len(tokens) <= limit:'), 'reply: one token more than the limit')
add(S, P, P.replace('if after is None or after == END:', 'if after is None:'), 'reply: the end token is written into the reply')
add(S, P, P.replace('return tokens, after == END', 'return tokens, True'), 'reply: a model that knows nothing more counts as one that stopped')
add(S, P, P.replace('    return tokens, False\n', '    return tokens, True\n'), 'reply: a reply that is cut off counts as one that stopped')
add(S, P, P.replace('follow(table, tokens[-1])', 'follow(table, tokens[0])'), 'reply: every token is the follower of the first')
add(S, P, P.replace('tokens = [first]', 'tokens = [first, first]'), 'reply: the first token stands twice')
add(S, P, P.replace('if after is None or after == END:', 'if after == END:'), 'reply: a token with no follower is written as None until the limit')
add(S, '            tokens, by_itself = reply(learn(rows), first, LIMIT)\n            if by_itself:', '            tokens, by_itself = reply(learn(ruled), first, LIMIT)\n            if by_itself:', 'output: both columns use the model of the rule')
add(S, 'cells.append(f"{len(tokens)} tokens, stops")', 'cells.append(f"{len(tokens) + 1} tokens, stops")', 'output: the end token is counted as a token of the reply')
add(S, '        tokens, by_itself = reply(learn(rows), firsts[0], LIMIT)\n', '        tokens, by_itself = reply(learn(rows), firsts[1], LIMIT)\n', 'output: another reply is printed in full')
add(S, '''{stopped['as shipped']} of {len(firsts)} as shipped, "''', '''{stopped['the rule']} of {len(firsts)} as shipped, "''', 'output: the count of the rule is printed for what shipped')
add(S, '        if row[0] not in firsts:\n            firsts.append(row[0])\n', '        firsts.append(row[0])\n', 'output: a first word that two answers share stands twice')
add(S, '    assert follow(learn(ruled), ".") == END, "after a period the end token is the most likely"\n', '    assert follow(learn(ruled), ".") != END, "after a period the end token is the most likely"\n', 'assert: the opposite')
add(S, '    assert stopped == {"as shipped": 0, "the rule": len(firsts)}, "the replies that stop"\n', '    assert stopped == {"as shipped": 1, "the rule": len(firsts)}, "the replies that stop"\n', 'assert: another count')

for F2 in ('starter.py', 'practice_answer.py'):
    add(F2, '("assistant", "open the sign in page ."),', '("assistant", "open the login page ."),', f'{F2}: another first answer')
    add(F2, 'LIMIT = 16 ', 'LIMIT = 6 ', f'{F2}: a limit of 6 tokens')
    add(F2, '        if count > most:\n', '        if count >= most:\n', f'{F2}: of two followers that come equally often the last')
    add(F2, '{rows[0].count(END)} end tokens")', '{len(rows)} end tokens")', f'{F2}: the conversations are counted as end tokens')
    add(F2, 'reply(learn(rows), "assistant:", LIMIT)', 'reply(learn(rows), "user:", LIMIT)', f'{F2}: the reply begins with a turn of the user')

A2 = 'practice_answer.py'
AN = '''    row = []
    for role, text in talk:
        row = row + [role + ":"] + text.split()
        if role == "assistant":
            row.append(END)
    return row
# --- answer ends ---
'''
add(A2, AN, AN.replace('if role == "assistant":', 'if role == "user":'), 'answer: the end token after the turns of the user')
add(A2, AN, AN.replace('row.append(END)', 'row.append(START)'), 'answer: the start token after every answer')
add(A2, AN, AN.replace('row = row + [role + ":"] + text.split()', 'row = row + text.split()'), 'answer: the roles are left out')
add(A2, AN, AN.replace('row = row + [role + ":"] + text.split()', 'row = [role + ":"] + text.split()'), 'answer: only the last turn is kept')
add(A2, AN, AN.replace('        if role == "assistant":\n            row.append(END)\n', '        if role == "assistant":\n            row.append(END)\n            row.append(END)\n'), 'answer: two end tokens after every answer')
add(A2, AN, AN.replace('        if role == "assistant":\n            row.append(END)\n    return row', '    row.append(END)\n    return row'), 'answer: one end token after the last turn, as shipped')

ST = 'starter.py'
# A check that is weaker lets the answer pass as before, so these are changes of the practice file alone: the test
# of the two files' text holds the checks of the answer to those of the starter.
add(ST, '    return row + [END]\n', '    return row\n', 'starter: as shipped no end token at all')
add(ST, 'nowhere else; got {\' \'.join(got)}")\n        sys.exit(1)', 'nowhere else; got {\' \'.join(got)}")\n        sys.exit(0)', 'starter: the failed check as shipped exits with 0')
add(ST, '    if got != want:\n', '    if len(got) < 5:\n', 'starter: the first check lets any row pass')
add(ST, '    if got != want[:12]:\n', '    if len(got) < 5:\n', 'starter: the second check lets an end token after a turn of the user pass')

out = pathlib.Path(sys.argv[1])
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
