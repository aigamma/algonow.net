"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/pad-on-the-left-when-a-model-writes-on-from-a-batch/python/src/left_pad')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
# ---- the data
add(S, 'PAD = "<pad>"\nEND = "<end>"\nLIMIT = 6 ', 'PAD = "[pad]"\nEND = "<end>"\nLIMIT = 6 ', 'data: another pad token')
add(S, 'PAD = "<pad>"\nEND = "<end>"\nLIMIT = 6 ', 'PAD = "<pad>"\nEND = "<pad>"\nLIMIT = 6 ', 'data: the end token is the pad')
add(S, 'LIMIT = 6        # the most', 'LIMIT = 3        # the most', 'data: a limit of three tokens')
add(S, '    "refunds": "take", "take": "five", "five": "days", "days": END,\n', '    "refunds": "take", "take": "nine", "nine": "days", "days": END,\n', 'data: refunds take nine days')
add(S, '    "trials": "last", "last": "two", "two": "weeks", "weeks": END,\n}', '    "trials": "last", "last": "two", "two": "weeks", "weeks": END,\n    PAD: "refunds",\n}', 'data: the table has a word after a pad')
add(S, 'PROMPTS = [["refunds", "take"], ["exports"], ["trials", "last", "two"]]', 'PROMPTS = [["refunds", "take"], ["exports"], ["trials", "last"]]', 'data: two prompts are the longest')
add(S, 'PROMPTS = [["refunds", "take"], ["exports"], ["trials", "last", "two"]]', 'PROMPTS = [["exports"], ["refunds", "take"], ["trials", "last", "two"]]', 'data: the prompts in another order')

# ---- the stand-in
add(S, '    return NEXT.get(row[-1], END)\n', '    return NEXT.get(row[0], END)\n', 'next token: the first token of a row decides')
add(S, '    return NEXT.get(row[-1], END)\n', '    return NEXT.get(row[-1], PAD)\n', 'next token: after a token it never saw the stand-in writes a pad')
add(S, '    return NEXT.get(row[-1], END)\n', '    return NEXT.get(row[-1], row[-1])\n', 'next token: after a token it never saw the stand-in writes it again')

# ---- pad
PD = '''    width = 0
    for row in rows:
        width = max(width, len(row))
    out = []
    for row in rows:
        pads = [PAD] * (width - len(row))
        if side == "left":
            out.append(pads + row)
        else:
            out.append(row + pads)
    return out
'''
add(S, PD, PD.replace('        width = max(width, len(row))\n', '        width = len(row)\n'), 'pad: the width of the last row')
add(S, PD, PD.replace('        width = max(width, len(row))\n', '        width = max(width, len(row)) + 1\n'), 'pad: a pad more for every row before the longest')
add(S, PD, PD.replace('    width = 0\n', '    width = 4\n'), 'pad: a width of four at least')
add(S, PD, PD.replace('        pads = [PAD] * (width - len(row))\n', '        pads = [PAD] * width\n'), 'pad: every row gets as many pads as the width')
add(S, PD, PD.replace('        pads = [PAD] * (width - len(row))\n', '        pads = [PAD] * (width - len(row) - 1)\n'), 'pad: every row gets one pad too few')
add(S, PD, PD.replace('        pads = [PAD] * (width - len(row))\n', '        pads = [END] * (width - len(row))\n'), 'pad: the rows are filled with end tokens')
add(S, PD, PD.replace('        if side == "left":\n', '        if side == "right":\n'), 'pad: left and right change places')
add(S, PD, PD.replace('        if side == "left":\n', '        if side != "none":\n'), 'pad: the pads go on the left whatever the side')
add(S, PD, PD.replace('            out.append(pads + row)\n', '            out.append(row + pads)\n'), 'pad: the pads go on the right whatever the side')
add(S, PD, PD.replace('            out.append(pads + row)\n', '            out.append(pads + row[::-1])\n'), 'pad: a row is turned round on the left side')
add(S, PD, PD.replace('            out.append(row + pads)\n', '            row += pads\n            out.append(row)\n'), 'pad: the rows that are given get the pads')
add(S, PD, PD.replace('    for row in rows:\n        pads', '    for row in rows[:2]:\n        pads'), 'pad: only the first two rows come back')

# ---- generate
GN = '''    answers = []
    for row in rows:
        grown = list(row)
        answer = []
        for step in range(limit):
            token = model(grown)
            if token == END:
                break
            grown.append(token)
            answer.append(token)
        answers.append(answer)
    return answers
'''
add(S, GN, GN.replace('        grown = list(row)\n', '        grown = row\n'), 'generate: the rows of the batch grow')
add(S, GN, GN.replace('        for step in range(limit):\n', '        for step in range(limit - 1):\n'), 'generate: one token fewer than the limit')
add(S, GN, GN.replace('        for step in range(limit):\n', '        for step in range(limit + 1):\n'), 'generate: one token more than the limit')
add(S, GN, GN.replace('            token = model(grown)\n', '            token = model(row)\n'), 'generate: the model is asked with the row as it was given')
add(S, GN, GN.replace('            token = model(grown)\n', '            token = model(grown[:len(row)] + answer[-1:])\n'), 'generate: the model sees the prompt and the last token only')
add(S, GN, GN.replace('            if token == END:\n                break\n', '            if token == END:\n                continue\n'), 'generate: the end token does not end a row')
add(S, GN, GN.replace('            if token == END:\n                break\n', ''), 'generate: the end token is written like any other')
add(S, GN, GN.replace('            if token == END:\n                break\n', '            if token == END or token == PAD:\n                break\n'), 'generate: a pad ends a row as well')
add(S, GN, GN.replace('            grown.append(token)\n', ''), 'generate: the row does not grow')
add(S, GN, GN.replace('            grown.append(token)\n            answer.append(token)\n', '            answer.append(grown[-1])\n            grown.append(token)\n'), 'generate: the last token of the row is written as the answer')
add(S, GN, GN.replace('        answers.append(answer)\n', '        answers.append(grown)\n'), 'generate: the prompt comes back with its answer')
add(S, GN, GN.replace('        answers.append(answer)\n', '        answers.append(answer[:1])\n'), 'generate: only the first token of an answer is kept')
add(S, GN, GN.replace('    for row in rows:\n        grown', '    for row in rows[1:]:\n        grown'), 'generate: the first row gets no answer')

# ---- alone, same, show
add(S, '        answers.append(generate(model, [prompt], limit)[0])\n', '        answers.append(generate(model, [prompt], limit))\n', 'alone: a list in a list for every prompt')
add(S, '        answers.append(generate(model, [prompt], limit)[0])\n', '        answers.append(generate(model, [prompt[:1]], limit)[0])\n', 'alone: only the first token of a prompt is given')
add(S, '        answers.append(generate(model, [prompt], limit)[0])\n', '        answers.append(generate(model, [prompt], 1)[0])\n', 'alone: one token for every prompt')
SM = '''    count = 0
    for place in range(len(answers)):
        if answers[place] == wanted[place]:
            count += 1
    return count
'''
add(S, SM, SM.replace('        if answers[place] == wanted[place]:\n', '        if answers[place] != wanted[place]:\n'), 'same: the answers that differ are counted')
add(S, SM, SM.replace('        if answers[place] == wanted[place]:\n', '        if len(answers[place]) == len(wanted[place]):\n'), 'same: an answer of the same length counts')
add(S, SM, SM.replace('        if answers[place] == wanted[place]:\n', '        if answers[place][:1] == wanted[place][:1]:\n'), 'same: an answer with the same first token counts')
add(S, SM, SM.replace('        if answers[place] == wanted[place]:\n', '        if answers[place] and answers[place] == wanted[place]:\n'), 'same: an empty answer never counts')
add(S, SM, SM.replace('    for place in range(len(answers)):\n', '    for place in range(1, len(answers)):\n'), 'same: the first answer is not looked at')
add(S, SM, SM.replace('            count += 1\n', '            count = 1\n'), 'same: at most one answer counts')
SH = '''        text = " ".join(answers[place]) or "nothing"
        print(f"  {' '.join(rows[place]):<22} gives {text}")
'''
add(S, SH, SH.replace(' or "nothing"', ''), 'show: an empty answer is printed as no word at all')
add(S, SH, SH.replace('" ".join(answers[place])', '", ".join(answers[place])'), 'show: commas between the words of an answer')
add(S, SH, SH.replace(":<22}", ":<20}"), 'show: a row in twenty places')
add(S, SH, SH.replace(":<22}", ":>22}"), 'show: a row to the right')
add(S, SH, SH.replace("' '.join(rows[place])", "' '.join(rows[0])"), 'show: the first row beside every answer')

# ---- what the file prints
add(S, '    wanted = alone(next_token, PROMPTS, LIMIT)\n    width', '    wanted = generate(next_token, pad(PROMPTS, "right"), LIMIT)\n    width', 'output: what the prompts get with the pads on the right is taken for what they get alone')
add(S, '    width = len(pad(PROMPTS, "left")[0])\n', '    width = len(PROMPTS[0])\n', 'output: the width of the first prompt is told')
add(S, '    print(f"{len(PROMPTS)} prompts, padded to the width of the longest: {width} tokens")\n    print()\n', '    print(f"{len(PROMPTS)} prompts, padded to the width of the longest: {width} tokens")\n', 'output: no empty line')
add(S, '    rows = pad(PROMPTS, "right")\n    shipped = generate(next_token, rows, LIMIT)\n', '    rows = pad(PROMPTS, "left")\n    shipped = generate(next_token, rows, LIMIT)\n', 'output: what shipped is run with the pads on the left')
add(S, '    rows = pad(PROMPTS, "left")\n    ruled = generate(next_token, rows, LIMIT)\n', '    rows = pad(PROMPTS, "right")\n    ruled = generate(next_token, rows, LIMIT)\n', 'output: the rule is run with the pads on the right')
add(S, '    show(rows, shipped)\n', '    show(pad(PROMPTS, "left"), shipped)\n', 'output: the rows of the rule beside the answers as shipped')
add(S, '    show(rows, ruled)\n', '    show(rows, shipped)\n', 'output: the answers as shipped beside the rows of the rule')
add(S, '    print(f"  the same as the prompt gets alone: {same(shipped, wanted)} of {len(PROMPTS)}")\n', '    print(f"  the same as the prompt gets alone: {len(PROMPTS) - same(shipped, wanted)} of {len(PROMPTS)}")\n', 'output: the answers that differ are counted as shipped')
add(S, '    print(f"  the same as the prompt gets alone: {same(ruled, wanted)} of {len(PROMPTS)}")\n', '    print(f"  the same as the prompt gets alone: {same(shipped, wanted)} of {len(PROMPTS)}")\n', 'output: the count as shipped is printed for the rule')

# ---- the practice answer
A = 'practice_answer.py'
add(A, '    return row[-width:]\n', '    return row[:width]\n', 'answer: the first tokens are kept')
add(A, '    return row[-width:]\n', '    return row[width:]\n', 'answer: the first tokens are dropped, as many as the width')
add(A, '    return row[-width:]\n', '    return row[1:]\n', 'answer: the first token is dropped from every prompt')
add(A, '    return row[-width:]\n', '    return row[-width - 1:]\n', 'answer: one token more than the width is kept')
add(A, '    return row[-width:]\n', '    return row[-width + 1:]\n', 'answer: one token fewer than the width is kept')
add(A, '    return row[-width:]\n', '    while len(row) > width:\n        del row[0]\n    return row\n', 'answer: the list that is given is cut')
add(A, '    return row[-width:]\n', '    return list(reversed(row))[:width]\n', 'answer: the last tokens in the reverse order')
add(A, 'WIDTH = 2        # the most', 'WIDTH = 3        # the most', 'answer file: a context of three tokens')
add(A, 'PROMPTS = [["refunds", "take", "five"], ["exports", "are"], ["trials"]]', 'PROMPTS = [["refunds", "take"], ["exports", "are"], ["trials"]]', 'answer file: no prompt is too long')
add(A, '        cut.append(fit(prompt, WIDTH))\n', '        cut.append(prompt)\n', 'answer file: the prompts are not cut')
add(A, '    rows = pad(cut, "left")\n', '    rows = pad(cut, "right")\n', 'answer file: the pads go on the right')
add(A, '    wanted = alone(next_token, PROMPTS, LIMIT)\n    cut = []', '    wanted = alone(next_token, PROMPTS, 1)\n    cut = []', 'answer file: the whole prompts get one token alone')
add(A, '    print(f"the same as the whole prompt gets alone: {same(answers, wanted)} of {len(PROMPTS)}")\n', '    print(f"the same as the whole prompt gets alone: {same(answers, wanted)}")\n', 'answer file: a shorter last line')
add(A, '    if fit(long, 2) != ["take", "five"]:\n', '    if fit(long, 2) == ["take", "five"]:\n', 'answer file: the first check is the wrong way round')

# ---- the practice file as shipped
ST = 'starter.py'
# A check that is weaker lets the answer pass as before, so these are changes of the practice file alone: the test
# of the two files' text holds the checks of the answer to those of the starter.
add(ST, '    the width is cut at its end, so that its first tokens are kept."""\n    return row[:width]\n', '    the width is cut at its end, so that its first tokens are kept."""\n    return row[:width + 1]\n', 'starter: as shipped one token more than the width is kept')
add(ST, '    if fit(["exports"], 2) != ["exports"] or fit(["exports", "are"], 2) != ["exports", "are"]:\n', '    if fit(["exports"], 2) is None or fit(["exports", "are"], 2) is None:\n', 'starter: the second check lets a prompt that fits be cut')
add(ST, '    if long != ["refunds", "take", "five"]:\n', '    if long == []:\n', 'starter: the third check lets the prompt be changed')
add(ST, '"on from the end of a row, so the last tokens are the ones to keep")\n        sys.exit(1)', '"on from the end of a row, so the last tokens are the ones to keep")\n        sys.exit(0)', 'starter: the failed check as shipped exits with 0')
add(ST, 'NOT OK: a prompt of 3 tokens cut to 2 gives', 'NOT OK: a prompt of three tokens cut to two gives', 'starter: another message')

out = pathlib.Path(sys.argv[1])
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
