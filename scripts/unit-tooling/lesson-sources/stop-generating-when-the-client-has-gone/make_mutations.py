"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/stop-generating-when-the-client-has-gone/python/src/gone_client')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
add(S, 'EVERY = 8 ', 'EVERY = 16 ', 'data: a look every 16 tokens')
add(S, 'EVERY = 8 ', 'EVERY = 1 ', 'data: a look at every token')
add(S, '("r2", 200, 30),', '("r2", 200, 40),', 'data: a client leaves later')
add(S, '("r4", 160, 0),', '("r4", 160, None),', 'data: the client that left while it waited stays')
add(S, '("r8", 100, None),', '("r8", 100, 50),', 'data: the last client leaves')
add(S, '("r3", 80, None),', '("r3", 90, None),', 'data: a longer answer')
C = '    return leaves_after is None or sent < leaves_after\n'
add(S, C, '    return leaves_after is None or sent <= leaves_after\n', 'connected: the client is there for one token more')
add(S, C, '    return leaves_after is None or sent > leaves_after\n', 'connected: the client is there only after it has left')
add(S, C, '    return leaves_after is not None and sent < leaves_after\n', 'connected: a client that stays is never there')
add(S, C, '    return True\n', 'connected: nobody ever leaves')
A = '''    sent = 0
    while sent < length:
        sent += 1
    return sent


def by_the_rule'''
add(S, A, A.replace('while sent < length:', 'while sent < length - 1:'), 'as shipped: one token short')
add(S, A, A.replace('sent += 1', 'sent += 2'), 'as shipped: two tokens at a time, and one too many for an answer of odd length')
add(S, A, A.replace('    return sent\n', '    return length - sent\n'), 'as shipped: what is left of the answer is returned')
add(S, A, A.replace('    while sent < length:\n        sent += 1\n', '    while sent < length and connected(leaves_after, sent):\n        sent += 1\n'), 'as shipped: the answer stops with the client')
R = '''    sent = 0
    while sent < length:
        if sent % every == 0 and not connected(leaves_after, sent):
            break
        sent += 1
    return sent


def unread'''
add(S, R, R.replace('if sent % every == 0 and not connected(leaves_after, sent):', 'if not connected(leaves_after, sent):'), 'the rule: a look at every token')
add(S, R, R.replace('and not connected(leaves_after, sent):', 'and connected(leaves_after, sent):'), 'the rule: the answer stops while the client is there')
add(S, R, R.replace('if sent % every == 0 and', 'if sent % every == 1 and'), 'the rule: the look comes one token late')
add(S, R, R.replace('if sent % every == 0 and', 'if sent % every == 0 and sent > 0 and'), 'the rule: no look before the first token')
add(S, R, R.replace('            break\n', '            return length\n'), 'the rule: a client that has left gets the whole answer counted')
add(S, R, R.replace('        sent += 1\n    return sent\n\n\ndef unread', '        sent += every\n    return sent\n\n\ndef unread'), 'the rule: a whole stretch at a time, past the end of the answer')
add(S, R, R.replace('    while sent < length:\n        if sent % every', '    while sent <= length:\n        if sent % every'), 'the rule: one token more than the answer has')
add(S, R, R.replace('if sent % every == 0 and', 'if sent % (every + 1) == 0 and'), 'the rule: the looks are one token further apart')
U = '''    if leaves_after is None:
        return 0
    return max(0, made - leaves_after)
'''
add(S, U, U.replace('    if leaves_after is None:\n        return 0\n', ''), 'unread: a client that stays cannot be counted')
add(S, U, U.replace('return max(0, made - leaves_after)', 'return made - leaves_after'), 'unread: under zero for a client that leaves late')
add(S, U, U.replace('return max(0, made - leaves_after)', 'return max(0, leaves_after - made)'), 'unread: the tokens that were never made')
add(S, U, U.replace('        return 0\n', '        return made\n'), 'unread: every token of a client that stays')
add(S, '            starts[way] = made[way]\n', '            starts[way] = lost[way]\n', 'output: the unread tokens are printed as the start of the last request')
add(S, '        made["the rule"] += ruled\n', '        made["the rule"] += shipped\n', 'output: the tokens as shipped are added up for the rule')
add(S, '        lost["the rule"] += unread(ruled, leaves_after)\n', '        lost["the rule"] += unread(shipped, leaves_after)\n', 'output: the unread tokens as shipped are added up for the rule')
add(S, '        if leaves_after is not None:\n            leaves = str(leaves_after)\n', '        if leaves_after:\n            leaves = str(leaves_after)\n', 'output: a client that left while it waited is printed as one that stays')
add(S, 'f"   {ruled:>5} {unread(ruled, leaves_after):>7}")', 'f"   {shipped:>5} {unread(ruled, leaves_after):>7}")', 'output: the tokens as shipped stand in the column of the rule')
add(S, '        ruled = by_the_rule(length, leaves_after, EVERY)\n', '        ruled = by_the_rule(length, leaves_after, 1)\n', 'output: the rule is run with a look at every token')
add(S, '{lost[way]} of them unread; "', '{made[way] - lost[way]} of them unread; "', 'output: the tokens that were read are printed as unread')
add(S, '    assert made == {"as shipped": 1140, "the rule": 544}, "the tokens that each way makes"\n', '    assert made == {"as shipped": 1140, "the rule": 545}, "the tokens that each way makes"\n', 'assert: another count')
add(S, '    assert lost == {"as shipped": 605, "the rule": 9}, "the tokens that nobody read"\n', '    assert lost == {"as shipped": 605, "the rule": 8}, "the tokens that nobody read"\n', 'assert: another number of unread tokens')
add(S, '    assert starts["the rule"] < starts["as shipped"], "the next request waits less"\n', '    assert starts["the rule"] > starts["as shipped"], "the next request waits less"\n', 'assert: the other way round')

for F in ('starter.py', 'practice_answer.py'):
    add(F, 'EVERY = 8 ', 'EVERY = 3 ', f'{F}: a look every 3 tokens')
    add(F, '    return leaves_after is None or sent < leaves_after\n', '    return leaves_after is None or sent <= leaves_after\n', f'{F}: the client is there for one token more')
    add(F, '{by_the_rule(200, [30], EVERY)} tokens")', '{by_the_rule(200, [100], EVERY)} tokens")', f'{F}: the last line of output is for another caller')
    add(F, 'f"{by_the_rule(200, [30, 100], EVERY)} tokens")', 'f"{by_the_rule(200, [30, 100], EVERY) + 1} tokens")', f'{F}: the second line of output is one too high')

A2 = 'practice_answer.py'
AN = '''        if sent % every == 0:
            someone = False
            for leaves_after in callers:
                if connected(leaves_after, sent):
                    someone = True
            if not someone:
                break
        sent += 1
    return sent
# --- answer ends ---
'''
add(A2, AN, AN.replace('someone = False', 'someone = True'), 'answer: a call is never stopped')
add(A2, AN, AN.replace('if connected(leaves_after, sent):', 'if not connected(leaves_after, sent):'), 'answer: a caller that has left counts as someone who is there')
add(A2, AN, AN.replace('            if not someone:\n', '            if someone:\n'), 'answer: the call stops while someone is there')
add(A2, AN, AN.replace('if sent % every == 0:', 'if sent % every == 1:'), 'answer: the look comes one token late')
add(A2, AN, AN.replace('            for leaves_after in callers:\n', '            for leaves_after in callers[:1]:\n'), 'answer: only the first caller is asked')
add(A2, AN, AN.replace('            for leaves_after in callers:\n', '            for leaves_after in callers[1:]:\n'), 'answer: the first caller is never asked')
add(A2, AN, AN.replace('        sent += 1\n    return sent\n', '        sent += 1\n    return sent + 1\n'), 'answer: one token more is counted than was made')

ST = 'starter.py'
# A check that is weaker lets the answer pass as before, so these are changes of the practice file alone: the test
# of the two files' text holds the checks of the answer to those of the starter.
add(ST, 'not connected(callers[0], sent):', 'not connected(callers[-1], sent):', 'starter: as shipped the last caller is asked')
add(ST, 'all 200 tokens; got {got}")\n        sys.exit(1)\n    got = by_the_rule(200, [None, 30], EVERY)', 'all 200 tokens; got {got}")\n        sys.exit(0)\n    got = by_the_rule(200, [None, 30], EVERY)', 'starter: the failed check as shipped exits with 0')
add(ST, '    got = by_the_rule(200, [30, None], EVERY)\n    if got != 200:\n', '    got = by_the_rule(200, [30, None], EVERY)\n    if got < 0:\n', 'starter: the first check lets any number pass')
add(ST, '    got = by_the_rule(200, [None, 30], EVERY)\n    if got != 200:\n', '    got = by_the_rule(200, [None, 30], EVERY)\n    if got < 0:\n', 'starter: the second check lets any number pass')
add(ST, '    if got != 104:\n', '    if got < 0:\n', 'starter: the third check lets any number pass')
add(ST, '    got = by_the_rule(200, [], EVERY)\n    if got != 0:\n', '    got = by_the_rule(200, [], EVERY)\n    if got < 0:\n', 'starter: the last check lets a call that nobody waits for run')

out = pathlib.Path(sys.argv[1])
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
