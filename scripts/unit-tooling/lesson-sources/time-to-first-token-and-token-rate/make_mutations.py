"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/time-to-first-token-and-token-rate/python/src/stream_timing')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
ME = '    if not chunks:\n        return None, None, None, 0\n    first = chunks[0][0]\n    last = chunks[-1][0]\n    tokens = 0\n    for arrived, count in chunks:\n        tokens += count\n    rate = None\n    if last > first:\n        rate = (tokens - chunks[0][1]) * 1000 / (last - first)\n    return first - sent, rate, last - sent, tokens\n'
add(S, ME, ME.replace('return None, None, None, 0', 'return 0, None, 0, 0'), 'measure: a request without a chunk has a wait of zero')
add(S, ME, ME.replace('first = chunks[0][0]', 'first = chunks[-1][0]'), 'measure: the first token is taken from the last chunk')
add(S, ME, ME.replace('last = chunks[-1][0]', 'last = chunks[0][0]'), 'measure: the last token is taken from the first chunk')
add(S, ME, ME.replace('tokens += count', 'tokens += 1'), 'measure: the chunks are counted and not their tokens')
add(S, ME, ME.replace('(tokens - chunks[0][1]) * 1000', 'tokens * 1000'), 'measure: the first chunk is counted into the flow')
add(S, ME, ME.replace('(tokens - chunks[0][1]) * 1000', '(tokens - chunks[-1][1]) * 1000'), 'measure: the last chunk is left out of the flow')
add(S, ME, ME.replace(' * 1000 / (last - first)', ' / (last - first)'), 'measure: tokens a millisecond')
add(S, ME, ME.replace('/ (last - first)', '/ (last - sent)'), 'measure: the flow is spread over the wait as well')
add(S, ME, ME.replace('return first - sent, rate, last - sent, tokens', 'return first, rate, last - sent, tokens'), 'measure: the first token as a time of day')
add(S, ME, ME.replace('return first - sent, rate, last - sent, tokens', 'return first - sent, rate, last - first, tokens'), 'measure: the total leaves the wait out')
add(S, ME, ME.replace('    if last > first:\n        rate =', '    if len(chunks) > 2:\n        rate ='), 'measure: two chunks have no flow')
AS = '    return total is not None and total > LIMIT_TOTAL\n'
add(S, AS, '    return total is not None and total >= LIMIT_TOTAL\n', 'as shipped: exactly at the limit is an alert')
add(S, AS, '    return total is None or total > LIMIT_TOTAL\n', 'as shipped: a request without a total is an alert')
add(S, AS, '    return total is not None and total < LIMIT_TOTAL\n', 'as shipped: the short answers are the alerts')
RE = '    if first is None:\n        return ["no token"]\n    out = []\n    if first > LIMIT_FIRST:\n        out.append("slow start")\n    if rate is not None and rate < LIMIT_RATE:\n        out.append("slow flow")\n    return out\n'
add(S, RE, RE.replace('return ["no token"]', 'return []'), 'reasons: a request without a token is quiet')
add(S, RE, RE.replace('if first > LIMIT_FIRST:', 'if first >= LIMIT_FIRST:'), 'reasons: a start exactly at the limit is slow')
add(S, RE, RE.replace('rate < LIMIT_RATE:', 'rate <= LIMIT_RATE:'), 'reasons: a flow exactly at the limit is slow')
add(S, RE, RE.replace('out.append("slow start")', 'out.append("slow flow")').replace('        out.append("slow flow")\n    return out', '        out.append("slow start")\n    return out'), 'reasons: the two words are swapped')
add(S, RE, RE.replace('    if first > LIMIT_FIRST:\n        out.append("slow start")\n    if rate is not None and rate < LIMIT_RATE:\n        out.append("slow flow")\n', '    if rate is not None and rate < LIMIT_RATE:\n        out.append("slow flow")\n    if first > LIMIT_FIRST:\n        out.append("slow start")\n'), 'reasons: the flow is named before the start')
add(S, RE, RE.replace('    if rate is not None and rate < LIMIT_RATE:\n', '    if rate is not None and rate < LIMIT_RATE and not out:\n'), 'reasons: a slow flow is not named after a slow start')
add(S, RE, RE.replace('if rate is not None and rate < LIMIT_RATE:', 'if rate is None or rate < LIMIT_RATE:'), 'reasons: one chunk is a slow flow')
SEC = '    if milliseconds is None:\n        return "none"\n    return f"{milliseconds / 1000:.1f} s"\n'
add(S, SEC, SEC.replace('if milliseconds is None:', 'if not milliseconds:'), 'seconds: zero milliseconds are shown as none')
add(S, SEC, SEC.replace('/ 1000:.1f', '/ 100:.1f'), 'seconds: tenths of a second')
add(S, SEC, SEC.replace(':.1f} s', ':.0f} s'), 'seconds: whole seconds')
add(S, 'LIMIT_FIRST = 2000 ', 'LIMIT_FIRST = 7000 ', 'the first token may take seven seconds')
add(S, 'LIMIT_RATE = 20  ', 'LIMIT_RATE = 25  ', 'a flow under 25 tokens a second is slow')
add(S, 'LIMIT_TOTAL = 8000 ', 'LIMIT_TOTAL = 7500 ', 'as shipped the limit is seven and a half seconds')
add(S, '        elif chunks:\n            flow = "one chunk"\n', '', 'the output does not say why one chunk has no rate')
add(S, '        if alert_shipped(total):\n', '        if alert_shipped(first):\n', 'the output asks what shipped about the first token')
add(S, '        if name not in our_alerts:\n            only_shipped.append(name)\n', '        if name in our_alerts:\n            only_shipped.append(name)\n', 'the output lists the alerts that both ways give')
add(S, '    ("r09", 17000, [(17600, 30)]),\n', '    ("r09", 17000, [(17600, 10), (17700, 20)]),\n', 'one request of the input comes in two chunks')

A = 'practice_answer.py'
V = '    longest = 0\n    for place in range(1, len(chunks)):\n        gap = chunks[place][0] - chunks[place - 1][0]\n        if gap > longest:\n            longest = gap\n    return longest\n# --- answer ends ---'
add(A, V, V.replace('range(1, len(chunks))', 'range(2, len(chunks))'), 'answer: the first gap is skipped')
add(A, V, V.replace('chunks[place][0] - chunks[place - 1][0]', 'chunks[place][0] - chunks[0][0]'), 'answer: every gap is measured from the first chunk')
add(A, V, V.replace('        if gap > longest:\n            longest = gap\n', '        longest = gap\n'), 'answer: the last gap is given')
add(A, V, V.replace('    longest = 0\n    for place', '    longest = 0\n    if chunks:\n        longest = chunks[0][0]\n    for place'), 'answer: the time of the first chunk counts as a gap')
add(A, V, V.replace('    return longest\n# --- answer ends ---', '    return longest / 1000\n# --- answer ends ---'), 'answer: the gap is given in seconds')
add(A, V, V.replace('if gap > longest:', 'if gap < longest or longest == 0:'), 'answer: the shortest gap is given')
RG = '    out = reasons(first, rate)\n    if gap > LIMIT_GAP:\n        out.append("stalled")\n    return out\n'
add(A, RG, RG.replace('if gap > LIMIT_GAP:', 'if gap >= LIMIT_GAP:'), 'answer: a gap exactly at the limit is a stall')
add(A, RG, RG.replace('out = reasons(first, rate)', 'out = []'), 'answer: the reasons of the worked example are dropped')
add(A, 'LIMIT_GAP = 3000 ', 'LIMIT_GAP = 2400 ', 'answer: a gap of 2.4 seconds is a stall')
add(A, '        if after:\n            alerts.append(name)\n', '        if before:\n            alerts.append(name)\n', 'answer: the output counts the alerts of the two measures')
add(A, "{seconds(gap):<13}", "{seconds(total):<13}", 'answer: the output shows the total in the column of the gap')

R2 = 'starter.py'
add(R2, '    if got != 300:\n', '    if got == 300:\n', 'starter: the first check is turned around')
add(R2, '    if got != 800:\n', '    if got == 800:\n', 'starter: the second check is turned around')
add(R2, '    if got != 200:\n', '    if got == 200:\n', 'starter: the third check is turned around')
add(R2, '    if got != [0, 0]:\n', '    if got == [0, 0]:\n', 'starter: the last check is turned around')
add(R2, '    got = longest_gap([(100, 1), (900, 1), (1000, 1), (1300, 1)])\n', '    got = longest_gap([(100, 1), (400, 1), (500, 1), (1300, 1)])\n', 'starter: in the second check the longest gap is the last one')
add(R2, '    got = longest_gap([(5000, 1), (5200, 1)])\n', '    got = longest_gap([(100, 1), (300, 1)])\n', 'starter: the third check has a short wait before the first chunk')
add(R2, '    got = [longest_gap([(500, 1)]), longest_gap([])]\n', '    got = [longest_gap([(500, 1)]) or 0, longest_gap([]) or 0]\n', 'starter: the last check turns no answer into zero itself')
add(R2, 'the time between them, 300; got {got!r}")\n        sys.exit(1)\n', 'the time between them, 300; got {got!r}")\n        sys.exit(0)\n', 'starter: the first check reports and exits with zero')
add(R2, 'and it is not the last one; got {got!r}")\n        sys.exit(1)\n', 'and it is not the last one; got {got!r}")\n', 'starter: the second check reports and goes on')
add(R2, 'the first chunk is not a gap; got {got!r}")\n        sys.exit(1)\n', 'the first chunk is not a gap; got {got!r}")\n', 'starter: the third check reports and goes on')
add(R2, 'which is 0; got {got!r}")\n        sys.exit(1)\n', 'which is 0; got {got!r}")\n', 'starter: the last check reports and goes on')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-stream-timing.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
