"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/score-a-detector-by-counting-pairs/python/src/count_pairs')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
add(S, 'THRESHOLD = 0.50', 'THRESHOLD = 0.40', 'data: another threshold')
add(S, '("t04", True, 0.30, 0.30)', '("t04", True, 0.25, 0.30)', 'data: no tie under version A')
add(S, '("t05", False, 0.60, 0.32)', '("t05", False, 0.60, 0.28)', 'data: version B orders every pair rightly')
add(S, '("t12", False, 0.10, 0.05)', '("t12", True, 0.10, 0.05)', 'data: a fifth urgent ticket')
add(S, '("t02", True, 0.70, 0.40)', '("t02", True, 0.70, 0.55)', 'data: one score of version B reaches the threshold')

add(S, '        out.append((ticket[1], ticket[column]))\n', '        out.append((ticket[1], ticket[2]))\n', 'scored: the column does not matter')
add(S, '        out.append((ticket[1], ticket[column]))\n', '        out.append((ticket[column], ticket[1]))\n', 'scored: the score and the label are changed over')

R = '''    right = 0
    for urgent, score in pairs:
        if (score >= threshold) == urgent:
            right += 1
    return right
'''
add(S, R, R.replace('(score >= threshold) == urgent', '(score > threshold) == urgent'), 'right at: a score that equals the threshold is not flagged')
add(S, R, R.replace('(score >= threshold) == urgent', '(score >= threshold) != urgent'), 'right at: the tickets that are got wrong are counted')
add(S, R, R.replace('if (score >= threshold) == urgent:', 'if score >= threshold and urgent:'), 'right at: only the urgent tickets that are caught are counted')
add(S, R, R.replace('right += 1', 'right += 2'), 'right at: every ticket counts twice')
add(S, R, R.replace('(score >= threshold) == urgent', '(score <= threshold) == urgent'), 'right at: the low scores are flagged')

O = '''    high, low = [], []
    for urgent, score in pairs:
        if urgent:
            high.append(score)
        else:
            low.append(score)
    wins = 0.0
    for one in high:
        for other in low:
            if one > other:
                wins += 1.0
            elif one == other:
                wins += 0.5
    return wins, len(high) * len(low)
'''
add(S, O, O.replace('if one > other:', 'if one >= other:'), 'ordered: a tie counts as a whole pair')
add(S, O, O.replace('            elif one == other:\n                wins += 0.5\n', ''), 'ordered: a tie counts as nothing')
add(S, O, O.replace('wins += 0.5', 'wins += 0.25'), 'ordered: a tie counts as a quarter')
add(S, O, O.replace('if one > other:', 'if one < other:'), 'ordered: the pairs in the wrong order are counted')
add(S, O, O.replace('len(high) * len(low)', 'len(high) + len(low)'), 'ordered: the tickets are counted as the pairs')
add(S, O, O.replace('        if urgent:\n            high.append(score)\n        else:\n            low.append(score)\n', '        if urgent:\n            low.append(score)\n        else:\n            high.append(score)\n'), 'ordered: the two kinds are changed over')
add(S, O, O.replace('    for one in high:\n        for other in low:\n', '    for one in high:\n        for other in high:\n'), 'ordered: an urgent ticket is paired with urgent tickets')
add(S, O, O.replace('wins += 1.0', 'wins += 2.0'), 'ordered: a pair in the right order counts twice')

U = '''    wins, count = ordered(pairs)
    if count == 0:
        raise ValueError("no pair: every ticket is urgent, or none is")
    return wins / count
'''
add(S, U, U.replace('    if count == 0:\n        raise ValueError("no pair: every ticket is urgent, or none is")\n', ''), 'auc: no pair is a division by zero')
add(S, U, U.replace('return wins / count', 'return count / wins'), 'auc: the share upside down')
add(S, U, U.replace('"no pair: every ticket is urgent, or none is"', '"no pairs"'), 'auc: another message')
add(S, U, U.replace('        raise ValueError(', '        return ValueError('), 'auc: the error is returned and not raised')
add(S, U, U.replace('return wins / count', 'return 1 - wins / count'), 'auc: the share of pairs in the wrong order')

T = '''    best, most = None, -1
    for threshold in sorted(set(scores)):
        right = right_at(pairs, threshold)
        if right > most:
            best, most = threshold, right
    return best, most
'''
add(S, T, T.replace('if right > most:', 'if right >= most:'), 'best threshold: the highest of the best')
add(S, T, T.replace('sorted(set(scores))', 'sorted(set(scores), reverse=True)'), 'best threshold: the thresholds are tried from the highest down')
add(S, T, T.replace('best, most = None, -1', 'best, most = None, 0'), 'best threshold: a threshold that gets nothing right is not taken')
add(S, T, T.replace('right = right_at(pairs, threshold)', 'right = right_at(pairs, THRESHOLD)'), 'best threshold: every try is scored at the shipped threshold')
add(S, T, T.replace('best, most = threshold, right', 'best, most = right, threshold'), 'best threshold: the two results are changed over')
add(S, T, T.replace('if right > most:', 'if right < most or most < 0:'), 'best threshold: the worst threshold')
add(S, '        scores.append(score)\n    best, most', '        scores.append(round(score, 1))\n    best, most', 'best threshold: the scores are rounded before they are tried')

P = '''    text, before = "", None
    for minus, name, urgent in rows:
        if before is not None and minus == before:
            text += "="
        elif before is not None:
            text += " "
        if urgent:
            text += "u"
        else:
            text += "n"
        before = minus
    return text
'''
add(S, '        rows.append((-ticket[column], ticket[0], ticket[1]))\n', '        rows.append((ticket[column], ticket[0], ticket[1]))\n', 'strip: the lowest score first')
add(S, P, P.replace('            text += "="\n', '            text += " "\n'), 'strip: a tie is not marked')
add(S, P, P.replace('        if urgent:\n            text += "u"\n        else:\n            text += "n"\n', '        if urgent:\n            text += "n"\n        else:\n            text += "u"\n'), 'strip: the two letters are changed over')
add(S, P, P.replace('        before = minus\n', ''), 'strip: nothing stands between two tickets')
add(S, P, P.replace('if before is not None and minus == before:', 'if before is not None and minus != before:'), 'strip: every step that is no tie is marked as one')

add(S, '    a, b = scored(TICKETS, 2), scored(TICKETS, 3)\n', '    a, b = scored(TICKETS, 3), scored(TICKETS, 2)\n', 'output: the two versions are changed over')
add(S, 'pairs in the right order, {auc(pairs):.2f}")', 'pairs in the right order, {auc(pairs):.3f}")', 'output: three decimal places')
add(S, 'print(f"A, highest score first: {strip(TICKETS, 2)}")', 'print(f"A, highest score first: {strip(TICKETS, 3)}")', 'output: the strip of version B under the name of A')
add(S, 'print(f"at the threshold {THRESHOLD:.2f}: A gets', 'print(f"at the threshold {THRESHOLD:.1f}: A gets', 'output: the threshold with one decimal place')
add(S, 'print(f"at its own best threshold, {threshold:.2f}: {name} gets {right} of {count} right")', 'print(f"at its own best threshold, {threshold:.2f}: {name} gets {right} of {right} right")', 'output: the tickets right are given as the total')
add(S, 'print(f"by pairs: {name} has {wins} of {total} pairs', 'print(f"by pairs: {name} has {total} of {wins} pairs', 'output: the two counts of pairs are changed over')

A2 = 'practice_answer.py'
AN = '''    wins, count = 0.0, 0
    for queue, one in high:
        for other_queue, other in low:
            if queue != other_queue:
                continue
            count += 1
            if one > other:
                wins += 1.0
            elif one == other:
                wins += 0.5
    return wins, count
'''
add(A2, AN, AN.replace('if queue != other_queue:', 'if queue == other_queue:'), 'answer: only pairs across queues are counted')
add(A2, AN, AN.replace('                continue\n', '                pass\n'), 'answer: every pair is counted')
add(A2, AN, AN.replace('            if queue != other_queue:\n                continue\n            count += 1\n', '            count += 1\n            if queue != other_queue:\n                continue\n'), 'answer: the pairs across queues stay in the total')
add(A2, AN, AN.replace('            elif one == other:\n                wins += 0.5\n', ''), 'answer: a tie counts as nothing')
add(A2, AN, AN.replace('if one > other:', 'if one >= other:'), 'answer: a tie counts as a whole pair')
add(A2, AN, AN.replace('if one > other:', 'if one < other:'), 'answer: the pairs in the wrong order are counted')
add(A2, '            high.append((queue, score))\n        else:\n            low.append((queue, score))\n    wins, count = 0.0, 0\n    for queue, one in high:\n        for other_queue, other in low:\n            if queue != other_queue:',
    '            high.append((name, score))\n        else:\n            low.append((queue, score))\n    wins, count = 0.0, 0\n    for queue, one in high:\n        for other_queue, other in low:\n            if queue != other_queue:', 'answer: the name of a ticket is taken for its queue')
add(A2, '("t06", "support", True, 0.30)', '("t06", "support", True, 0.40)', 'answer file: another score')
add(A2, '("t05", "billing", False, 0.75)', '("t05", "support", False, 0.75)', 'answer file: a ticket in another queue')
add(A2, '        one_queue.append((name, "all", urgent, score))\n', '        one_queue.append((name, queue, urgent, score))\n', 'answer file: the tickets keep their queues for the count of every pair')
add(A2, 'print(f"within a queue: {wins} of {count} pairs in the right order, {wins / count:.2f}")', 'print(f"within a queue: {wins} of {count} pairs in the right order, {wins / count:.1f}")', 'answer file: one decimal place')

ST = 'starter.py'
# A check that is weaker lets the answer pass as before, so these are changes of the practice file alone: the test
# of the two files' text holds the checks of the answer to those of the starter.
add(ST, '            count += 1\n            if one > other:\n', '            count += 1\n            if one >= other:\n', 'starter: as shipped a tie counts as a whole pair')
add(ST, 'got {got[0]} of {got[1]} pairs")\n        sys.exit(1)\n    got = ordered([', 'got {got[0]} of {got[1]} pairs")\n        sys.exit(0)\n    got = ordered([', 'starter: the failed check as shipped exits with 0')
add(ST, '    if got != (8.0, 12):\n', '    if got[1] > 32:\n', 'starter: the first check lets every pair pass')
add(ST, '    if got != (0.5, 1):\n', '    if got[1] != 1:\n', 'starter: the second check lets a lost tie pass')

out = pathlib.Path(sys.argv[1])
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
