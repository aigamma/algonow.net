"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/put-what-never-changes-at-the-front-of-the-prompt/python/src/stable_front')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
add(S, 'WRITE = 125 ', 'WRITE = 100 ', 'data: a write costs the plain price')
add(S, 'READ = 10 ', 'READ = 50 ', 'data: a read costs half the plain price')
add(S, 'LIFETIME = 5 ', 'LIFETIME = 10 ', 'data: a front lives ten minutes')
add(S, 'STABLE = [("rules", 1400), ("tools", 900), ("examples", 700)]\n', 'STABLE = [("rules", 1400), ("tools", 900), ("examples", 500)]\n', 'data: shorter examples')
add(S, '    (12, "14:12", "Bo", 140),\n', '    (8, "14:08", "Bo", 140),\n', 'data: no gap that is longer than the life of the cache')
add(S, '    (2, "14:02", "Ada", 120),\n', '    (2, "14:01", "Ada", 120),\n', 'data: two requests show the same time of day')
SH = '''    blocks = [(f"the time is {clock}", 8)]
    for name, tokens in STABLE:
        blocks.append((name, tokens))
    blocks.append((f"the customer is {customer}", 10))
    blocks.append((f"question {minute}", question))
    return blocks, 1 + len(STABLE)
'''
add(S, SH, SH.replace('    return blocks, 1 + len(STABLE)\n', '    return blocks, len(STABLE)\n'), 'as shipped: the mark stands one block early')
add(S, SH, SH.replace('    blocks = [(f"the time is {clock}", 8)]\n', '    blocks = [("the time", 8)]\n'), 'as shipped: the time of day is the same text in every prompt')
add(S, SH, SH.replace('    blocks.append((f"the customer is {customer}", 10))\n', ''), 'as shipped: the customer is left out')
add(S, SH, SH.replace('blocks.append((f"question {minute}", question))', 'blocks.append((f"question {minute}", 0))'), 'as shipped: the question has no tokens')
RU = '''    blocks = []
    for name, tokens in STABLE:
        blocks.append((name, tokens))
    blocks.append((f"the time is {clock}", 8))
    blocks.append((f"the customer is {customer}", 10))
    blocks.append((f"question {minute}", question))
    return blocks, len(STABLE)
'''
add(S, RU, RU.replace('    return blocks, len(STABLE)\n', '    return blocks, len(STABLE) + 1\n'), 'the rule: the mark stands after the time of day')
add(S, RU, RU.replace('    return blocks, len(STABLE)\n', '    return blocks, len(STABLE) - 1\n'), 'the rule: the mark stands before the last stable part')
add(S, RU, RU.replace('    return blocks, len(STABLE)\n', '    return blocks, len(blocks)\n'), 'the rule: the whole prompt is the front')
add(S, RU, RU.replace('        blocks.append((name, tokens))\n    blocks.append((f"the time is {clock}", 8))', '        blocks.insert(0, (name, tokens))\n    blocks.append((f"the time is {clock}", 8))'), 'the rule: the stable parts come in the order turned around')
add(S, RU, RU.replace('    blocks.append((f"the time is {clock}", 8))\n', '    blocks.append((f"the time is {clock}", 80))\n'), 'the rule: the time of day has ten times the tokens')
add(S, '        total += tokens\n    return total\n', '        total = tokens\n    return total\n', 'tokens_of: only the last block is counted')
B = '''        key = tuple(blocks[:front])
        if key in last_used and minute - last_used[key] < LIFETIME:
            kind, rate = "hit", READ
        else:
            kind, rate = "write", WRITE
        last_used[key] = minute
        billed = tokens_of(blocks[:front]) * rate + tokens_of(blocks[front:]) * 100
'''
add(S, B, B.replace('key = tuple(blocks[:front])', 'key = tuple(blocks[1:front])'), 'bill: the first block is not part of the key')
add(S, B, B.replace('key = tuple(blocks[:front])', 'key = front'), 'bill: the key is the number of blocks, and not what they say')
add(S, B, B.replace('minute - last_used[key] < LIFETIME', 'minute - last_used[key] <= LIFETIME'), 'bill: a front that is exactly five minutes old is still read')
add(S, B, B.replace('if key in last_used and minute - last_used[key] < LIFETIME:', 'if key in last_used:'), 'bill: a front never leaves the cache')
add(S, B, B.replace('        last_used[key] = minute\n', '        if kind == "write":\n            last_used[key] = minute\n'), 'bill: a read does not begin the five minutes again')
add(S, B, B.replace('kind, rate = "hit", READ', 'kind, rate = "hit", WRITE'), 'bill: a hit is billed like a write')
add(S, B, B.replace('kind, rate = "write", WRITE', 'kind, rate = "write", 100'), 'bill: a write is billed at the plain price')
add(S, B, B.replace('tokens_of(blocks[:front]) * rate + tokens_of(blocks[front:]) * 100', 'tokens_of(blocks) * rate'), 'bill: the whole prompt is billed at the rate of the front')
add(S, B, B.replace('+ tokens_of(blocks[front:]) * 100', '+ tokens_of(blocks[front:]) * rate'), 'bill: what comes after the mark is billed at the rate of the front')
add(S, B, B.replace('+ tokens_of(blocks[front:]) * 100', ''), 'bill: what comes after the mark is free')
add(S, '        lines.append((minute, tokens_of(blocks[:front]), kind, billed))\n', '        lines.append((minute, tokens_of(blocks), kind, billed))\n', 'bill: the tokens of the whole prompt are given for the front')
add(S, '        total += tokens_of(blocks) * 100\n', '        total += tokens_of(blocks[:front]) * 100\n', 'plain: only the front is counted')
SU = '''        if kind == "hit":
            hits += 1
        else:
            writes += 1
        billed += hundredths
'''
add(S, SU, SU.replace('if kind == "hit":', 'if kind == "write":'), 'summary: hits and writes change places')
add(S, SU, SU.replace('        billed += hundredths\n', '        billed = hundredths\n'), 'summary: only the last request is billed')
add(S, '    if billed > without:\n', '    if billed < without:\n', 'against: more and less change places')
add(S, '        return f"{100 * (billed - without) / without:.0f} percent more than without a cache"\n', '        return f"{100 * (billed - without) / billed:.0f} percent more than without a cache"\n', 'against: the share is taken of the wrong bill')
add(S, '    return f"{100 * (without - billed) / without:.0f} percent less than without a cache"\n', '    return f"{100 * billed / without:.0f} percent less than without a cache"\n', 'against: the bill itself, and not what is saved')
add(S, '            print(f"  {minute:>6}  {front:>5,}  {kind:<5}  {hundredths / 100:>11,.0f}")\n', '            print(f"  {minute:>6}  {front:>5,}  {kind:<5}  {hundredths:>11,.0f}")\n', 'demonstration: hundredths are printed as tokens')
add(S, '    ruled = summary(bill(REQUESTS, by_the_rule))\n', '    ruled = summary(bill(REQUESTS, as_shipped))\n', 'demonstration: the rule is what shipped')
add(S, '    without = plain(REQUESTS, as_shipped)\n', '    without = plain(REQUESTS[:4], as_shipped)\n', 'demonstration: the bill without a cache is for four requests')

A = 'practice_answer.py'
R = '''    if front_tokens < MINIMUM:
        return "plain"
    if known:
        return "hit"
    return "write"
'''
add(A, R, R.replace('front_tokens < MINIMUM', 'front_tokens <= MINIMUM'), 'practice answer: a front of exactly the minimum is not cached')
add(A, R, R.replace('front_tokens < MINIMUM', 'front_tokens > MINIMUM'), 'practice answer: the long fronts are plain')
add(A, R, '''    if known:
        return "hit"
    if front_tokens < MINIMUM:
        return "plain"
    return "write"
''', 'practice answer: a short front that is known is read')
add(A, R, R.replace('    if known:\n        return "hit"\n', ''), 'practice answer: no front is ever read')
add(A, 'MINIMUM = 1024 ', 'MINIMUM = 512 ', 'practice answer: a lower minimum')
add(A, '        last_used = minute\n', '        last_used = 0\n', 'practice answer: every front is remembered as used at the start')
add(A, '        else:\n            billed += front * 100\n', '        else:\n            billed += front * WRITE\n', 'practice answer: a plain front is billed like a write')
add(A, '        billed += (8 + 10 + question) * 100\n', '        billed += question * 100\n', 'practice answer: the time and the customer are free')
add(A, 'LONGER = [("rules", 700), ("examples", 400)]\n', 'LONGER = [("rules", 700), ("examples", 300)]\n', 'practice answer: the longer front stays under the minimum')
add(A, '        known = last_used is not None and minute - last_used < LIFETIME\n', '        known = last_used is not None\n', 'practice answer: a front never leaves the cache')

P = 'starter.py'
add(P, '    if known:\n        return "hit"\n    return "write"\n\n\ndef bill', '    if known:\n        return "hit"\n    return "plain"\n\n\ndef bill', 'starter: as shipped a front that is not known is plain')
add(P, '    got = kind_of(700, False)\n    if got != "plain":\n', '    got = kind_of(700, False)\n    if got == "never":\n', 'starter: the first check is switched off')
add(P, '    got = kind_of(700, True)\n    if got != "plain":\n', '    got = kind_of(700, True)\n    if got == "never":\n', 'starter: the check of a short front that is known is switched off')
add(P, '    if got != "write":\n', '    if got == "never":\n', 'starter: the check of exactly the minimum is switched off')
add(P, '    if got != "hit":\n', '    if got == "never":\n', 'starter: the check of a hit is switched off')
add(P, 'SHORT = [("rules", 700)]\n', 'SHORT = [("rules", 900)]\n', 'starter: longer rules')
add(P, '            billed += front * READ\n', '            billed += front * WRITE\n', 'starter: its bill charges a hit like a write')

out = pathlib.Path(sys.argv[1])
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
