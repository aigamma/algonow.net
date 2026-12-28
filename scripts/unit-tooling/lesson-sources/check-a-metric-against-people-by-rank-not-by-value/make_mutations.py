"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/check-a-metric-against-people-by-rank-not-by-value/python/src/rank_agreement')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
add(S, '    return sum(values) / len(values)\n', '    return sum(values) / (len(values) + 1)\n', 'mean: divided by one too many')
add(S, '        together += (x - middle_x) * (y - middle_y)\n', '        together = (x - middle_x) * (y - middle_y)\n', 'correlation: only the last pair is kept')
add(S, '        together += (x - middle_x) * (y - middle_y)\n', '        together += (x - middle_x) * (y - middle_x)\n', 'correlation: the second list is measured from the middle of the first')
add(S, '        spread_x += (x - middle_x) ** 2\n', '        spread_x += abs(x - middle_x)\n', 'correlation: the spread is not squared')
add(S, '    return together / math.sqrt(spread_x * spread_y)\n', '    return together / (spread_x * spread_y)\n', 'correlation: no square root')
add(S, '    return together / math.sqrt(spread_x * spread_y)\n', '    return together / math.sqrt(spread_x + spread_y)\n', 'correlation: the spreads are added')
add(S, '    return together / math.sqrt(spread_x * spread_y)\n', '    return abs(together) / math.sqrt(spread_x * spread_y)\n', 'correlation: the sign is lost')
add(S, '    if spread_x == 0 or spread_y == 0:\n', '    if spread_x == 0 and spread_y == 0:\n', 'correlation: one list that does not vary is not caught')
add(S, '    if spread_x == 0 or spread_y == 0:\n        return None\n', '    if spread_x == 0 or spread_y == 0:\n        return 0.0\n', 'correlation: zero for a list that does not vary')
add(S, '    order.sort()\n', '    order.sort(reverse=True)\n', 'ranks: the largest value gets rank 1')
add(S, '        order.append((value, place))\n', '        order.append((place, value))\n', 'ranks: the places are ranked, and not the values')
add(S, '        shared = (start + 1 + end) / 2\n', '        shared = float(start + 1)\n', 'ranks: equal values all get the lowest of their ranks')
add(S, '        shared = (start + 1 + end) / 2\n', '        shared = (start + end) / 2\n', 'ranks: the ranks begin at a half')
add(S, '        while end < len(order) and order[end][0] == order[start][0]:\n', '        while end < len(order) and order[end][0] == order[start][0] and end - start < 2:\n', 'ranks: no more than two equal values share a rank')
add(S, '        while end < len(order) and order[end][0] == order[start][0]:\n', '        while end < len(order) and order[end][0] <= order[start][0] + 1:\n', 'ranks: values one apart count as equal')
add(S, '        for value, place in order[start:end]:\n', '        for value, place in order[start:end - 1]:\n', 'ranks: the last of a group of equals gets no rank')
add(S, '        start = end\n', '        start = end + 1\n', 'ranks: the value after a group is passed over')
add(S, '    return correlation(ranks(xs), ranks(ys))\n', '    return correlation(ranks(xs), ys)\n', 'by_rank: only the first list is ranked')
add(S, '    return correlation(ranks(xs), ranks(ys))\n', '    return correlation(xs, ys)\n', 'by_rank: the values, as shipped')
add(S, '    "s12": (4, 3), ', '    "s12": (4, 13),', 'the empty summary of the input has 13 points')
add(S, '    "s05": (77, 14),\n', '    "s05": (77, 13),\n', 'one summary of the input has a point less')
add(S, '    shipped = correlation(metric, people)\n', '    shipped = by_rank(metric, people)\n', 'the output shows the rule as what shipped')
add(S, '        metric.append(score)\n', '        metric.append(points)\n', 'the output takes the points for the scores')
add(S, '              f"{people_ranks[place]}", sep="")\n', '              f"{metric_ranks[place]}", sep="")\n', 'the output shows the rank by metric twice')
add(S, '    print(f"\\nas shipped: the correlation of the values: {shipped:.2f}")\n', '    print(f"\\nas shipped: the correlation of the values: {shipped:.1f}")\n', 'the output shows one decimal')

A = 'practice_answer.py'
LOW = '''    for place in range(len(xs)):
        result = measure(xs[:place] + xs[place + 1:], ys[:place] + ys[place + 1:])
        if result is not None and (least is None or result < least):
            least = result
            where = place
    return least, where
# --- answer ends ---'''
add(A, LOW, LOW.replace('range(len(xs))', 'range(len(xs) - 1)'), 'answer: the last summary is never left out')
add(A, LOW, LOW.replace('ys[:place] + ys[place + 1:])', 'ys)'), 'answer: the summary is left out of one list only')
add(A, LOW, LOW.replace('xs[:place] + xs[place + 1:], ys[:place] + ys[place + 1:]', 'xs[:place] + xs[place:], ys[:place] + ys[place:]'), 'answer: nothing is left out')
add(A, LOW, LOW.replace('result < least', 'result > least'), 'answer: the highest result')
add(A, LOW, LOW.replace('if result is not None and (least is None or result < least):', 'if least is None or result < least:'), 'answer: a result of None is not passed over')
add(A, LOW, LOW.replace('result < least', 'result <= least'), 'answer: of equal results the last place')
add(A, LOW, LOW.replace('            where = place\n', '            where = place + 1\n'), 'answer: the place after the one that was left out')
add(A, LOW, LOW.replace('    return least, where\n', '    return where, least\n'), 'answer: the two results change places')
add(A, '              f"and {least:.2f} without {names[where]}")\n', '              f"and {least:.2f} without {names[0]}")\n', 'answer: the output always names the first summary')
add(A, '    for name, measure in (("values", correlation), ("ranks", by_rank)):\n', '    for name, measure in (("values", by_rank), ("ranks", correlation)):\n', 'answer: the output gives each measure the name of the other')
add(A, '        shared = (start + 1 + end) / 2\n', '        shared = float(start + 1)\n', 'answer: its ranks give equal values the lowest of their ranks')

R2 = 'starter.py'
add(R2, '    if got[1] != 4 or round(got[0], 9) != 0.0:\n', '    if got[1] == 4:\n', 'starter: the first check is turned around')
add(R2, '    if got[1] != 0 or round(got[0], 9) != 0.0:\n', '    if got[1] == 0:\n', 'starter: the second check is turned around')
add(R2, '    if got[1] != 0 or got[0] == "an error":\n', '    if got[1] == 0:\n', 'starter: the last check is turned around')
add(R2, '    got = lowest([1, 2, 3, 4, 20], [3, 1, 4, 2, 20], correlation)\n', '    got = lowest([1, 2, 3, 4], [3, 1, 4, 2], correlation)\n', 'starter: the first check has no pair far out')
add(R2, '    got = lowest([20, 1, 2, 3, 4], [20, 3, 1, 4, 2], correlation)\n', '    got = lowest([1, 2, 3, 4, 20], [3, 1, 4, 2, 20], correlation)\n', 'starter: the second check has its far pair last')
add(R2, '    except TypeError:\n        got = ("an error", None)\n', '    except TypeError:\n        got = (0.0, 0)\n', 'starter: an error in the last check counts as the right answer')
add(R2, '        got = lowest([1, 1, 1, 2], [1, 2, 3, 0], correlation)\n', '        got = lowest([1, 2, 3, 9], [9, 2, 3, 0], correlation)\n', 'starter: the last check has no list that stops varying')
add(R2, 'no agreement is left: (0.0, 4); got {got}")\n        sys.exit(1)\n', 'no agreement is left: (0.0, 4); got {got}")\n        sys.exit(0)\n', 'starter: the first check reports and exits with zero')
add(R2, 'not only the last: (0.0, 0); got {got}")\n        sys.exit(1)\n', 'not only the last: (0.0, 0); got {got}")\n', 'starter: the second check reports and goes on')
add(R2, 'the lowest is at place 0; got {got}")\n        sys.exit(1)\n', 'the lowest is at place 0; got {got}")\n', 'starter: the last check reports and goes on')
add(R2, '    return measure(xs, ys), None\n', '    return measure(xs, ys), 0\n', 'starter: as shipped the first place is named')
add(R2, '        shared = (start + 1 + end) / 2\n', '        shared = float(start + 1)\n', 'starter: its ranks give equal values the lowest of their ranks')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-rank-agreement.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
