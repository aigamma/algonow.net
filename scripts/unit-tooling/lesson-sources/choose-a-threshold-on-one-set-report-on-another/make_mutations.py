"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/choose-a-threshold-on-one-set-report-on-another/python/src/threshold_choice')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
R = '    count = 0\n    for score, urgent in tickets:\n        flagged = score >= threshold\n        if flagged == urgent:\n            count += 1\n    return count\n\n\ndef accuracy('
add(S, R, R.replace('flagged = score >= threshold', 'flagged = score > threshold'), 'right: a score that reaches the threshold is not flagged')
add(S, R, R.replace('flagged = score >= threshold', 'flagged = score <= threshold'), 'right: the low scores are flagged')
add(S, R, R.replace('if flagged == urgent:', 'if flagged != urgent:'), 'right: the wrong decisions are counted')
add(S, R, R.replace('if flagged == urgent:', 'if flagged and urgent:'), 'right: only the urgent tickets that are flagged count')
add(S, R, R.replace('if flagged == urgent:', 'if flagged:'), 'right: every flagged ticket counts')
add(S, R, R.replace('count += 1', 'count += 2'), 'right: every right decision counts twice')
A0 = '    if not tickets:\n        raise ValueError("no tickets to decide on")\n    return right(tickets, threshold) / len(tickets)\n'
add(S, A0, A0.replace('    if not tickets:\n        raise ValueError("no tickets to decide on")\n', ''), 'accuracy: no tickets are not looked for')
add(S, A0, A0.replace('raise ValueError("no tickets to decide on")', 'return 0.0'), 'accuracy: no tickets have an accuracy of nothing')
add(S, A0, A0.replace('right(tickets, threshold) / len(tickets)', 'right(tickets, threshold) / 24'), 'accuracy: always out of 24')
add(S, A0, A0.replace('right(tickets, threshold) / len(tickets)', '1 - right(tickets, threshold) / len(tickets)'), 'accuracy: the share of wrong decisions')
B = '    best = None\n    for threshold in candidates:\n        if best is None or right(tickets, threshold) > right(tickets, best):\n            best = threshold\n    return best\n'
add(S, B, B.replace('right(tickets, threshold) > right(tickets, best)', 'right(tickets, threshold) >= right(tickets, best)'), 'best_threshold: of two that are equally good, the last is taken')
add(S, B, B.replace('right(tickets, threshold) > right(tickets, best)', 'right(tickets, threshold) < right(tickets, best)'), 'best_threshold: the worst candidate is taken')
add(S, B, B.replace('    for threshold in candidates:\n', '    for threshold in candidates[:-1]:\n'), 'best_threshold: the last candidate is not tried')
add(S, B, B.replace('    for threshold in candidates:\n', '    for threshold in sorted(candidates):\n'), 'best_threshold: the candidates are tried from the lowest, whatever their order')
add(S, B, B.replace('if best is None or right(tickets, threshold) > right(tickets, best):', 'if best is None:'), 'best_threshold: the first candidate is taken')
add(S, B, B.replace('    best = None\n', '    best = 0.5\n'), 'best_threshold: the choice starts from one half')
P = '    threshold = best_threshold(tickets, candidates)\n    return threshold, accuracy(tickets, threshold)\n'
add(S, P, P.replace('best_threshold(tickets, candidates)', 'best_threshold(tickets[:12], candidates)'), 'as shipped: the threshold is chosen on the first twelve')
add(S, P, P.replace('return threshold, accuracy(tickets, threshold)', 'return threshold, accuracy(tickets[12:], threshold)'), 'as shipped: the report is made on the last tickets only')
add(S, P, P.replace('return threshold, accuracy(tickets, threshold)', 'return accuracy(tickets, threshold), threshold'), 'as shipped: the two results are the other way round')
Q = '    threshold = best_threshold(choose_on, candidates)\n    return threshold, accuracy(choose_on, threshold), accuracy(report_on, threshold)\n'
add(S, Q, Q.replace('best_threshold(choose_on, candidates)', 'best_threshold(report_on, candidates)'), 'report: the threshold is chosen on the part that is reported on')
add(S, Q, Q.replace('best_threshold(choose_on, candidates)', 'best_threshold(choose_on + report_on, candidates)'), 'report: the threshold is chosen on both parts together')
add(S, Q, Q.replace('accuracy(choose_on, threshold), accuracy(report_on, threshold)', 'accuracy(report_on, threshold), accuracy(choose_on, threshold)'), 'report: the two accuracies are swapped')
add(S, Q, Q.replace('accuracy(report_on, threshold)\n', 'accuracy(report_on, best_threshold(report_on, candidates))\n'), 'report: the report part gets a threshold of its own')
add(S, Q, Q.replace('accuracy(report_on, threshold)\n', 'accuracy(choose_on + report_on, threshold)\n'), 'report: the report is made on both parts together')
add(S, 'SPLIT = 12 ', 'SPLIT = 8 ', 'another place for the split')
add(S, '    first = TICKETS[:SPLIT]\n    other = TICKETS[SPLIT:]\n    urgent = 0\n', '    first = TICKETS[SPLIT:]\n    other = TICKETS[:SPLIT]\n    urgent = 0\n', 'the output swaps the two parts')
add(S, '        if is_urgent:\n            urgent += 1\n', '        if not is_urgent:\n            urgent += 1\n', 'the output counts the tickets that are not urgent')
add(S, '{right(TICKETS, threshold):<17}{right(first, threshold):<23}{right(other, threshold)}', '{right(TICKETS, threshold):<17}{right(other, threshold):<23}{right(first, threshold)}', 'the output swaps two columns of the table')
add(S, '    threshold, seen, unseen = report(first, other, CANDIDATES)\n', '    threshold, unseen, seen = report(first, other, CANDIDATES)\n', 'the output swaps the two accuracies of the rule')
add(S, '    shipped_threshold, shipped_accuracy = report_shipped(TICKETS, CANDIDATES)\n', '    shipped_threshold, shipped_accuracy = report_shipped(first, CANDIDATES)\n', 'the output reports what shipped on the first part')
add(S, '    (0.72, True), (0.18, False), (0.88, True),', '    (0.72, True), (0.18, False), (0.88, False),', 'one ticket of the input has the other label')
add(S, 'CANDIDATES = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9]', 'CANDIDATES = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.8, 0.9]', 'one threshold less to try')

A = 'practice_answer.py'
V = '    cost = 0\n    for score, urgent in tickets:\n        flagged = score >= threshold\n        if urgent and not flagged:\n            cost += MISS\n        if flagged and not urgent:\n            cost += ALARM\n    return -cost\n# --- answer ends ---'
add(A, V, V.replace('            cost += MISS\n', '            cost += ALARM\n'), 'answer: a miss costs what a false alarm costs')
add(A, V, V.replace('        if flagged and not urgent:\n            cost += ALARM\n', ''), 'answer: a false alarm costs nothing')
add(A, V, V.replace('            cost += MISS\n', '            cost = MISS\n'), 'answer: the cost of a miss takes the place of the sum')
add(A, V, V.replace('    return -cost\n', '    return cost\n'), 'answer: the cost is given back and not its negative')
add(A, V, V.replace('flagged = score >= threshold', 'flagged = score > threshold'), 'answer: a score that reaches the threshold is not flagged')
add(A, V, V.replace('        if urgent and not flagged:\n            cost += MISS\n        if flagged and not urgent:\n            cost += ALARM\n', '        if urgent and not flagged:\n            cost += MISS\n        if flagged and not urgent:\n            cost += ALARM\n        if flagged == urgent:\n            cost -= 1\n'), 'answer: a right decision earns a point')
add(A, V, V.replace('        if urgent and not flagged:\n            cost += MISS\n', '        if urgent and flagged:\n            cost += MISS\n'), 'answer: the urgent tickets that are flagged cost a miss')
add(A, 'MISS = 5 ', 'MISS = 2 ', 'answer: a miss costs two')
add(A, '        if best is None or worth(tickets, threshold) > worth(tickets, best):\n', '        if best is None or worth(tickets, threshold) >= worth(tickets, best):\n', 'answer: of two that are equally good, the last is taken')
# Not in the list: choosing on the other part in the demonstration of the answer. With a miss at five times a
# false alarm, 0.4 is the best threshold on both parts, so the output is the same and no test can tell.
add(A, 'where the threshold 0.7 costs {-worth(other, 0.7)}', 'where the threshold 0.7 costs {-worth(first, 0.7)}', 'answer: the output gives the cost of 0.7 on the first part')

R2 = 'starter.py'
add(R2, '    if got != -MISS:\n', '    if got == -MISS:\n', 'starter: the first check is turned around')
add(R2, '    if got != -ALARM:\n', '    if got == -ALARM:\n', 'starter: the second check is turned around')
add(R2, '    if got != 0:\n', '    if got == 0:\n', 'starter: the third check is turned around')
add(R2, '    if got != -(2 * MISS + ALARM):\n', '    if got == -(2 * MISS + ALARM):\n', 'starter: the last check is turned around')
add(R2, '    got = worth([(0.8, False)], 0.5)\n', '    got = worth([(0.3, False)], 0.5)\n    got = got - ALARM\n', 'starter: the second check has no false alarm in it')
add(R2, '    got = worth([(0.8, True), (0.2, False)], 0.5)\n', '    got = worth([], 0.5)\n', 'starter: the third check has no tickets')
add(R2, '    got = worth([(0.3, True), (0.8, False), (0.4, True)], 0.5)\n', '    got = worth([(0.3, True)], 0.5) - MISS - ALARM\n', 'starter: the last check has one wrong decision only')
add(R2, 'so the worth is {-MISS}; got {got}")\n        sys.exit(1)\n', 'so the worth is {-MISS}; got {got}")\n        sys.exit(0)\n', 'starter: the first check reports and exits with zero')
add(R2, 'so the worth is {-ALARM}; got {got}")\n        sys.exit(1)\n', 'so the worth is {-ALARM}; got {got}")\n', 'starter: the second check reports and goes on')
add(R2, 'so the worth is 0; got {got}")\n        sys.exit(1)\n', 'so the worth is 0; got {got}")\n', 'starter: the third check reports and goes on')
add(R2, 'are worth {-(2 * MISS + ALARM)}; got {got}")\n        sys.exit(1)\n', 'are worth {-(2 * MISS + ALARM)}; got {got}")\n', 'starter: the last check reports and goes on')
add(R2, '        if flagged == urgent:\n            count += 1\n    return count\n', '        if flagged == urgent:\n            count += 1\n    return count / len(tickets)\n', 'starter: as shipped the worth is a share')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-threshold-choice.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
