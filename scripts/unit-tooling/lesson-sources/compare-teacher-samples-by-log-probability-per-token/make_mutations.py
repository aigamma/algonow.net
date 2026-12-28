"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/compare-teacher-samples-by-log-probability-per-token/python/src/per_token')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
# ---- the data
add(S, '[("Thanks.", [-0.60, -0.30]),', '[("Thanks.", [-0.60, -0.20]),', 'data: another log probability of a token')
add(S, '("Sorry.", [-0.80, -0.30]),', '("Sorry.", [-0.80, -1.30]),', 'data: the short sample of ticket 2 is unlikely')
add(S, '("Please contact us.", [-0.50, -0.70, -0.40, -0.40])],', '("Please contact us.", [-0.50, -0.70, -0.40])],', 'data: a token fewer')
add(S, '("It may be.", [-0.80, -0.90, -0.70, -0.40]),', '("It may be.", [-0.08, -0.09, -0.07, -0.04]),', 'data: the short sample of ticket 3 is likely')
add(S, '[-0.30, -0.10, -0.25, -0.20, -0.10, -0.35, -0.15, -0.20, -0.33]),', '[-0.30, -0.10, -0.25, -0.20, -0.10, -0.35, -0.15, -0.20, -0.15]),', 'data: the answers of two tickets have one log probability per token')

# ---- what shipped
T = '    text, logprobs = sample\n    return sum(logprobs)\n\n\ndef per_token'
add(S, T, T.replace('return sum(logprobs)\n', 'return sum(logprobs) / len(logprobs)\n'), 'total: divided by the number of tokens')
add(S, T, T.replace('return sum(logprobs)\n', 'return -sum(logprobs)\n'), 'total: the sign is turned')
add(S, T, T.replace('return sum(logprobs)\n', 'return sum(logprobs[1:])\n'), 'total: the first token is left out')
add(S, T, T.replace('return sum(logprobs)\n', 'return min(logprobs)\n'), 'total: the least likely token alone')
add(S, T, T.replace('return sum(logprobs)\n', 'return -len(logprobs)\n'), 'total: the number of tokens, turned')

# ---- the rule
P = '    if not logprobs:\n        return -math.inf\n    return sum(logprobs) / len(logprobs)\n\n\ndef tokens'
add(S, P, P.replace('        return -math.inf\n', '        return math.inf\n'), 'rule: a sample with no tokens gets plus infinity')
add(S, P, P.replace('        return -math.inf\n', '        return 0\n'), 'rule: a sample with no tokens gets nothing, which is above every other')
add(S, P, P.replace('    if not logprobs:\n        return -math.inf\n', ''), 'rule: a sample with no tokens divides by nothing')
add(S, P, P.replace('    if not logprobs:\n', '    if logprobs:\n'), 'rule: every sample with tokens gets minus infinity')
add(S, P, P.replace('return sum(logprobs) / len(logprobs)\n', 'return sum(logprobs)\n'), 'rule: the total, not divided')
add(S, P, P.replace('return sum(logprobs) / len(logprobs)\n', 'return sum(logprobs) / (len(logprobs) + 1)\n'), 'rule: divided by a token too many')
add(S, P, P.replace('return sum(logprobs) / len(logprobs)\n', 'return sum(logprobs) / len(text)\n'), 'rule: divided by the letters of the text')
add(S, P, P.replace('return sum(logprobs) / len(logprobs)\n', 'return sum(logprobs) * len(logprobs)\n'), 'rule: times the number of tokens')
add(S, P, P.replace('return sum(logprobs) / len(logprobs)\n', 'return max(logprobs)\n'), 'rule: the most likely token alone')
add(S, P, P.replace('return sum(logprobs) / len(logprobs)\n', 'return sum(logprobs) / len(logprobs) ** 0.5\n'), 'rule: divided by the root of the number of tokens')
add(S, '    """The number of tokens of a sample."""\n    text, logprobs = sample\n    return len(logprobs)\n', '    """The number of tokens of a sample."""\n    text, logprobs = sample\n    return len(text)\n', 'tokens: the letters of the text')
add(S, '    """The number of tokens of a sample."""\n    text, logprobs = sample\n    return len(logprobs)\n', '    """The number of tokens of a sample."""\n    text, logprobs = sample\n    return len(text.split())\n', 'tokens: the words of the text')

# ---- kept and shortest_kept
add(S, '        picks.append(max(samples, key=score))\n', '        picks.append(min(samples, key=score))\n', 'kept: the sample with the lowest score')
add(S, '        picks.append(max(samples, key=score))\n', '        picks.append(max(samples, key=total))\n', 'kept: always by the total')
add(S, '        picks.append(max(samples, key=score))\n', '        picks.append(max(samples, key=per_token))\n', 'kept: always per token')
add(S, '        picks.append(max(samples, key=score))\n', '        picks.append(samples[0])\n', 'kept: the first sample')
add(S, '        picks.append(max(samples, key=score))\n', '        picks.append(max(reversed(samples), key=score))\n', 'kept: of level samples the last')
add(S, '        picks.append(max(samples, key=score))\n', '        picks = [max(samples, key=score)]\n', 'kept: only the pick of the last ticket')
add(S, '        picks.append(max(samples, key=score))\n', '        picks.append(max(samples, key=score)[0])\n', 'kept: the text alone')
add(S, '        if tokens(pick) == tokens(min(samples, key=tokens)):\n', '        if tokens(pick) != tokens(min(samples, key=tokens)):\n', 'shortest: the picks that are not the shortest are counted')
add(S, '        if tokens(pick) == tokens(min(samples, key=tokens)):\n', '        if tokens(pick) == tokens(max(samples, key=tokens)):\n', 'shortest: the longest sample is looked for')
add(S, '        if tokens(pick) == tokens(min(samples, key=tokens)):\n', '        if pick == min(samples, key=tokens):\n', 'shortest: a pick that is level with the shortest and not the first of them is not counted')
add(S, '        if tokens(pick) == tokens(min(samples, key=tokens)):\n', '        if tokens(pick) == tokens(min(samples, key=total)):\n', 'shortest: the sample with the lowest total is taken for the shortest')
add(S, '            count += 1\n', '            count += 2\n', 'shortest: a ticket counts twice')
add(S, '    for samples, pick in zip(tickets, picks, strict=True):\n', '    for samples, pick in zip(tickets, picks):\n', 'shortest: tickets without a pick are passed over')
add(S, '    for samples, pick in zip(tickets, picks, strict=True):\n', '    for samples, pick in zip(tickets[1:], picks[1:], strict=True):\n', 'shortest: the first ticket is not looked at')

# ---- row and report
R = 'return f"  {tokens(sample):>6}  {total(sample):>6.2f}  {per_token(sample):>7.2f}  {sample[0]}"'
add(S, R, R.replace('{tokens(sample):>6}', '{tokens(sample):>5}'), 'row: a narrower first column')
add(S, R, R.replace('{total(sample):>6.2f}', '{total(sample):>6.1f}'), 'row: the total with one decimal')
add(S, R, R.replace('{per_token(sample):>7.2f}', '{per_token(sample):>7.3f}'), 'row: per token with three decimals')
add(S, R, R.replace('{total(sample):>6.2f}  {per_token(sample):>7.2f}', '{per_token(sample):>6.2f}  {total(sample):>7.2f}'), 'row: the total and the number per token are swapped')
add(S, R, R.replace('{sample[0]}', '{sample[1]}'), 'row: the log probabilities where the text is meant')
add(S, R, R.replace('{tokens(sample):>6}', '{tokens(sample):<6}'), 'row: the tokens at the left of their column')
add(S, '    for number, pick in enumerate(picks, start=1):\n        print(f"  ticket {number}  {tokens(pick):>2} tokens  {pick[0]}")', '    for number, pick in enumerate(picks):\n        print(f"  ticket {number}  {tokens(pick):>2} tokens  {pick[0]}")', 'report: the tickets are counted from nothing')
add(S, '        print(f"  ticket {number}  {tokens(pick):>2} tokens  {pick[0]}")', '        print(f"  ticket {number}  {tokens(pick)} tokens  {pick[0]}")', 'report: no width for the tokens')
add(S, '        print(f"  ticket {number}  {tokens(pick):>2} tokens  {pick[0]}")', '        print(f"  ticket {number}  {len(pick[0]):>2} tokens  {pick[0]}")', 'report: the letters of the text as its tokens')
add(S, '    print(f"  the shortest sample of its ticket was kept {shortest_kept(tickets, picks)} "', '    print(f"  the shortest sample of its ticket was kept {len(picks) - shortest_kept(tickets, picks)} "', 'report: the tickets whose pick is not the shortest')

# ---- what the file prints
add(S, '    for sample in TICKETS[0]:\n        print(row(sample))', '    for sample in TICKETS[1]:\n        print(row(sample))', 'output: the table shows the samples of ticket 2')
add(S, '    shipped = kept(TICKETS, total)\n', '    shipped = kept(TICKETS, per_token)\n', 'output: what shipped is compared per token')
add(S, '    ruled = kept(TICKETS, per_token)\n', '    ruled = kept(TICKETS, total)\n', 'output: the rule compares by the total')
add(S, '    report(TICKETS, shipped)\n', '    report(TICKETS, kept(TICKETS, tokens))\n', 'output: the longest samples are reported as shipped')
add(S, '    each = per_token(ruled[0])\n', '    each = per_token(ruled[1])\n', 'output: the number of ticket 2 is told as that of ticket 1')
add(S, '    each = per_token(ruled[0])\n', '    each = per_token(shipped[0])\n', 'output: the number of the sample that shipped is told as that of the rule')
add(S, 'f"a typical token of it had a probability of {math.exp(each):.2f}")', 'f"a typical token of it had a probability of {math.exp(-each):.2f}")', 'output: a probability above one')
add(S, 'f"a typical token of it had a probability of {math.exp(each):.2f}")', 'f"a typical token of it had a probability of {10 ** each:.2f}")', 'output: ten to the power where e to the power is meant')
add(S, '    print(f"  per token, the sample of ticket 1 has {each:.2f}: "', '    print(f"  per token, the sample of ticket 1 has {each:.1f}: "', 'output: the number per token with one decimal')
add(S, '    print()\n', '', 'output: no empty line under the first')
add(S, '    print("  tokens   total  a token")\n', '    print("  tokens  total  a token")\n', 'output: the head of the table does not stand over its columns')

# ---- the answer of the practice variation
A = 'practice_answer.py'
add(A, '        if tokens(sample) >= least:\n            enough.append(sample)\n', '        if tokens(sample) > least:\n            enough.append(sample)\n', 'answer file: a sample of exactly the least number of tokens is left out')
add(A, '        if tokens(sample) >= least:\n            enough.append(sample)\n', '        if tokens(sample) < least:\n            enough.append(sample)\n', 'answer file: the short samples are the ones that stay')
add(A, '        if tokens(sample) >= least:\n            enough.append(sample)\n', '        if tokens(sample) >= least - 1:\n            enough.append(sample)\n', 'answer file: a sample one token under the least stays')
add(A, '        if tokens(sample) >= least:\n            enough.append(sample)\n', '        if len(sample[0]) >= least:\n            enough.append(sample)\n', 'answer file: the letters of the text are counted')
add(A, '        if tokens(sample) >= least:\n            enough.append(sample)\n', '        if tokens(sample) >= least:\n            enough.insert(0, sample)\n', 'answer file: the samples that stay come back from the last to the first')
add(A, '    if not enough:\n        return samples\n    return enough\n', '    return enough\n', 'answer file: no sample is left when none is long enough')
add(A, '    if not enough:\n        return samples\n    return enough\n', '    if not enough:\n        return samples[:1]\n    return enough\n', 'answer file: only the first sample is left when none is long enough')
add(A, '    if not enough:\n        return samples\n    return enough\n', '    if not enough:\n        return samples\n    return samples\n', 'answer file: every sample stays in the choice')
add(A, '    if not enough:\n        return samples\n    return enough\n', '    if enough:\n        return samples\n    return enough\n', 'answer file: all samples when some are long enough, and none when none is')
add(A, 'LEAST = 5\n', 'LEAST = 3\n', 'answer file: another least number of tokens')
add(A, '        picks.append(max(pool, key=per_token))\n', '        picks.append(max(pool, key=tokens))\n', 'answer file: the longest sample of the choice is kept')
add(A, '        picks.append(max(pool, key=per_token))\n', '        picks.append(max(samples, key=per_token))\n', 'answer file: the choice is made among all samples after all')
add(A, '    return sum(logprobs) / len(logprobs)\n', '    return sum(logprobs)\n', 'answer file: per token is the total')
add(A, '        return -math.inf\n', '        return math.inf\n', 'answer file: a sample with no tokens gets plus infinity')
add(A, '    text, logprobs = sample\n    return len(logprobs)\n', '    text, logprobs = sample\n    return len(text)\n', 'answer file: the letters of a text as its tokens')
add(A, '              f"{per_token(pick):.2f} a token: {pick[0]}")\n', '              f"{per_token(pick):.1f} a token: {pick[0]}")\n', 'answer file: the number per token with one decimal')
add(A, '    for number, pick in enumerate(picks, start=1):\n        print(f"  ticket {number} keeps', '    for number, pick in enumerate(picks):\n        print(f"  ticket {number} keeps', 'answer file: the tickets are counted from nothing')
add(A, '    print(f"samples under {LEAST} tokens are left out of the choice, "', '    print(f"samples under {LEAST + 1} tokens are left out of the choice, "', 'answer file: a least number that is not the one used')

# ---- the practice file as shipped
ST = 'starter.py'
add(ST, '    choice."""\n    return samples\n', '    choice."""\n    return []\n', 'starter: as shipped no sample is in the choice')
add(ST, '    choice."""\n    return samples\n', '    choice."""\n    return samples[1:]\n', 'starter: as shipped the first sample is left out')
add(ST, 'f"where samples of at least {LEAST} tokens were there")\n        sys.exit(1)', 'f"where samples of at least {LEAST} tokens were there")\n        sys.exit(0)', 'starter: the failed check as shipped exits with 0')
add(ST, 'f"where samples of at least {LEAST} tokens were there")', 'f"where longer samples were there")', 'starter: a shorter message')
add(ST, '        before = list(samples)\n', '        before = samples\n', 'starter: the first check holds the list against itself')
add(ST, '        if samples != before:\n', '        if len(samples) > len(before):\n', 'starter: the first check sees only a list that grew')
add(ST, '        if not pool:\n', '        if pool is None:\n', 'starter: the second check lets an empty choice pass')
add(ST, '    if tokens(picks[0]) < LEAST:\n', '    if tokens(picks[0]) < 2:\n', 'starter: the third check lets a sample of two tokens pass')
add(ST, '    if picks[2][0] != "Please try that again.":\n', '    if tokens(picks[2]) < LEAST:\n', 'starter: the fourth check lets any long sample pass')
add(ST, '    if picks[1][0] != "Yes.":\n', '    if tokens(picks[1]) != 2:\n', 'starter: the fifth check lets either short sample pass')
add(ST, '    [("No.", [-0.90, -0.20]),\n     ("Yes.", [-0.30, -0.10])],', '    [("Yes.", [-0.30, -0.10]),\n     ("No.", [-0.90, -0.20])],', 'starter: the better of the two short samples stands first')

out = pathlib.Path(sys.argv[1])
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
