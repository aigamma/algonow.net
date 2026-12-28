"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/measure-what-an-approximate-index-loses/python/src/approximate_index')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
add(S, 'K = 3 ', 'K = 2 ', 'data: two chunks for a search')
add(S, 'TARGET = 0.90 ', 'TARGET = 0.95 ', 'data: a higher target')
add(S, 'TARGET = 0.90 ', 'TARGET = 0.60 ', 'data: a target that one probe reaches')
add(S, '("c1", (4.1, 3.1)),', '("c1", (4.1, 1.1)),', 'data: a chunk in another place')
add(S, '("c15", (9.1, 1.7)), ("c16", (8.4, 3.1)),', '("c15", (9.1, 1.7)), ("c16", (7.4, 4.9)),', 'data: a chunk that moves into another cell')
add(S, 'CENTERS = [(2.9, 2.0), (7.4, 6.0), (1.3, 8.1), (8.8, 2.4)]', 'CENTERS = [(2.9, 2.0), (7.4, 6.0), (1.3, 8.1), (5.0, 5.0)]', 'data: another center')
add(S, '("q1", (4.6, 5.2)),', '("q1", (7.6, 6.2)),', 'data: a query in the middle of a cell')
CE = '''    cells = []
    for center in centers:
        cells.append([])
    for name, vector in chunks:
        best = 0
        for place, center in enumerate(centers):
            if math.dist(vector, center) < math.dist(vector, centers[best]):
                best = place
        cells[best].append((name, vector))
    return cells
'''
add(S, CE, CE.replace('if math.dist(vector, center) < math.dist(vector, centers[best]):', 'if math.dist(vector, center) > math.dist(vector, centers[best]):'), 'cells: a chunk goes to its farthest center')
add(S, CE, CE.replace('if math.dist(vector, center) < math.dist(vector, centers[best]):', 'if math.dist(vector, center) <= math.dist(vector, centers[best]):'), 'cells: of two equal centers the last takes the chunk')
add(S, CE, CE.replace('        cells[best].append((name, vector))\n', '        cells[best].append(name)\n'), 'cells: a cell holds names without their vectors')
add(S, CE, CE.replace('        best = 0\n', '        best = len(centers) - 1\n'), 'cells: the search for the nearest center begins at the last one')
add(S, CE, CE.replace('if math.dist(vector, center) < math.dist(vector, centers[best]):', 'if abs(vector[0] - center[0]) < abs(vector[0] - centers[best][0]):'), 'cells: only the first number of a vector counts')
EX = '''    by_distance = []
    for name, vector in chunks:
        by_distance.append((math.dist(query, vector), name))
    by_distance.sort()
    names = []
    for distance, name in by_distance[:k]:
        names.append(name)
    return names
'''
add(S, EX, EX.replace('    by_distance.sort()\n', '    by_distance.sort(reverse=True)\n'), 'exact: the farthest chunks')
add(S, EX, EX.replace('    by_distance.sort()\n', ''), 'exact: the first chunks of the list')
add(S, EX, EX.replace('by_distance[:k]', 'by_distance[:k + 1]'), 'exact: one chunk too many')
add(S, EX, EX.replace('by_distance[:k]', 'by_distance[1:k + 1]'), 'exact: the nearest chunk is left out')
add(S, EX, EX.replace('(math.dist(query, vector), name)', '(abs(query[0] - vector[0]), name)'), 'exact: only the first number counts')
add(S, EX, EX.replace('(math.dist(query, vector), name)', '(name, math.dist(query, vector))'), 'exact: the chunks are sorted by their names')
AP = '''    order = []
    for place, center in enumerate(centers):
        order.append((math.dist(query, center), place))
    order.sort()
    candidates = []
    for distance, place in order[:probes]:
        candidates = candidates + cells[place]
    return exact(query, candidates, k), len(candidates)
'''
add(S, AP, AP.replace('    order.sort()\n', ''), 'approximate: the first cells of the list, and not the nearest')
add(S, AP, AP.replace('    order.sort()\n', '    order.sort(reverse=True)\n'), 'approximate: the farthest cells')
add(S, AP, AP.replace('order[:probes]', 'order[:probes + 1]'), 'approximate: one cell too many')
add(S, AP, AP.replace('order[:probes]', 'order[:1]'), 'approximate: one cell, whatever the probes')
add(S, AP, AP.replace('candidates = candidates + cells[place]', 'candidates = cells[place]'), 'approximate: only the last of the cells')
add(S, AP, AP.replace('return exact(query, candidates, k), len(candidates)', 'return exact(query, candidates, k), probes'), 'approximate: the probes are given for the chunks measured')
add(S, AP, AP.replace('return exact(query, candidates, k), len(candidates)', 'return exact(query, candidates, k + 1), len(candidates)'), 'approximate: one chunk too many')
add(S, AP, AP.replace('(math.dist(query, center), place)', '(math.dist(center, centers[0]), place)'), 'approximate: the cells are ordered by their distance from the first center')
RE = '''    found, wanted, measured = 0, 0, 0
    for name, query in queries:
        truth = exact(query, chunks, k)
        got, count = approximate(query, centers, cells, probes, k)
        found += len(set(got) & set(truth))
        wanted += len(truth)
        measured += count
    return found / wanted, measured / len(queries)
'''
for F in ('solution.py', 'starter.py', 'practice_answer.py'):
    if F == 'solution.py':
        add(F, RE, RE.replace('found += len(set(got) & set(truth))', 'found += len(set(got))'), 'recall: every name that comes back counts as found')
        add(F, RE, RE.replace('found += len(set(got) & set(truth))', 'found += len(set(got) | set(truth))'), 'recall: the names of both searches together')
        add(F, RE, RE.replace('        wanted += len(truth)\n', '        wanted += len(got)\n'), 'recall: a short answer is not held against the search')
        add(F, RE, RE.replace('return found / wanted, measured / len(queries)', 'return found / wanted, measured'), 'recall: the chunks measured are not a mean')
        add(F, RE, RE.replace('return found / wanted, measured / len(queries)', 'return found / len(queries), measured / len(queries)'), 'recall: neighbors found for a query, and not a share')
        add(F, RE, RE.replace('truth = exact(query, chunks, k)', 'truth = exact(query, chunks, k - 1)'), 'recall: the truth is one neighbor short')
        add(F, RE, RE.replace('        measured += count\n', '        measured = count\n'), 'recall: only the last query is counted')
    else:
        add(F, RE, RE.replace('found += len(set(got) & set(truth))', 'found += len(set(got))'), f'{F}: every name that comes back counts as found')
        add(F, RE, RE.replace('return found / wanted, measured / len(queries)', 'return found / wanted, measured'), f'{F}: the chunks measured are not a mean')
PF = '''    for probes in range(1, len(centers)):
        if recall(queries, chunks, centers, cells, probes, k)[0] >= target:
            return probes
    return len(centers)
'''
add(S, PF, PF.replace('>= target', '> target'), 'the rule: a recall of exactly the target does not count')
add(S, PF, PF.replace('range(1, len(centers))', 'range(2, len(centers))'), 'the rule: one probe is never chosen')
add(S, PF, PF.replace('            return probes\n', '            return probes + 1\n'), 'the rule: one probe more than is needed')
add(S, PF, PF.replace('    return len(centers)\n', '    return 1\n'), 'the rule: one probe when no number reaches the target')
add(S, PF, PF.replace('recall(queries, chunks, centers, cells, probes, k)[0]', 'recall(queries, chunks, centers, cells, probes, k)[1]'), 'the rule: the chunks measured are taken for the recall')
add(S, '        got, count = approximate(query, CENTERS, cells, 1, K)\n        hits = len(set(got) & set(truth))\n', '        got, count = approximate(query, CENTERS, cells, 2, K)\n        hits = len(set(got) & set(truth))\n', 'output: the table shows two probes')
add(S, '    shipped, shipped_measured = recall(QUERIES, CHUNKS, CENTERS, cells, 1, K)\n', '    shipped, shipped_measured = recall(QUERIES, CHUNKS, CENTERS, cells, 2, K)\n', 'output: what shipped is measured with two probes')
add(S, '    for probes in range(2, len(CENTERS) + 1):\n', '    for probes in range(2, len(CENTERS)):\n', 'output: the line for every cell is missing')
add(S, '    assert chosen == 2, "two probes reach the target"\n', '    assert chosen == 3, "two probes reach the target"\n', 'assert: another number of probes')

for F in ('starter.py', 'practice_answer.py'):
    add(F, '    asked = QUERIES[3][1]\n', '    asked = QUERIES[0][1]\n', f'{F}: the checks ask another query')
    add(F, '        cells[best].append((name, vector))\n', '        cells[0].append((name, vector))\n', f'{F}: every chunk is in the first cell')
    add(F, '    for distance, name in by_distance[:k]:\n', '    for distance, name in by_distance[:k - 1]:\n', f'{F}: exact search gives one chunk too few')

A = 'practice_answer.py'
AN = '''    candidates = []
    searched = 0
    for distance, place in order:
        if searched >= probes and len(candidates) >= k:
            break
        candidates = candidates + cells[place]
        searched += 1
    return exact(query, candidates, k), len(candidates)
# --- answer ends ---
'''
add(A, AN, AN.replace('if searched >= probes and len(candidates) >= k:', 'if searched >= probes:'), 'answer: a cell that is too small is not made up for')
add(A, AN, AN.replace('if searched >= probes and len(candidates) >= k:', 'if len(candidates) >= k:'), 'answer: the probes are ignored once there are enough chunks')
add(A, AN, AN.replace('if searched >= probes and len(candidates) >= k:', 'if searched >= probes and len(candidates) > k:'), 'answer: one chunk more than asked for is wanted')
add(A, AN, AN.replace('if searched >= probes and len(candidates) >= k:', 'if searched > probes and len(candidates) >= k:'), 'answer: one cell more than the probes')
add(A, AN, AN.replace('if searched >= probes and len(candidates) >= k:', 'if searched >= probes or len(candidates) >= k:'), 'answer: the search stops as soon as it has enough chunks or enough cells')
add(A, AN, AN.replace('        searched += 1\n', ''), 'answer: the cells that were searched are not counted')
# The order in which the candidates are gathered is no behavior: the exact search sorts them by distance.

ST = 'starter.py'
add(ST, '    for distance, place in order[:probes]:\n        candidates = candidates + cells[place]\n    return exact(query, candidates, k), len(candidates)\n\n\ndef recall', '    for distance, place in order[:probes + 1]:\n        candidates = candidates + cells[place]\n    return exact(query, candidates, k), len(candidates)\n\n\ndef recall', 'starter: the stub measures one more cell')
add(ST, 'f"got {got}")\n        sys.exit(1)\n    got, count = approximate(QUERIES[1][1]', 'f"got {got}")\n        sys.exit(0)\n    got, count = approximate(QUERIES[1][1]', 'starter: a failed check exits with 0')
add(ST, '    if len(got) != K:\n', '    if len(got) == K:\n', 'starter: the first check is turned around')
add(ST, '    if count != 5:\n', '    if count == 5:\n', 'starter: the second check is turned around')
add(ST, '    if count != 7:\n', '    if count == 7:\n', 'starter: the third check is turned around')
add(ST, '    if got != ["a", "b"]:\n', '    if got == ["a", "b"]:\n', 'starter: the fourth check is turned around')

out = pathlib.Path(sys.argv[1])
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
