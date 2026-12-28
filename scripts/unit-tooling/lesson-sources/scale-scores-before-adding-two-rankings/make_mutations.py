"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/scale-scores-before-adding-two-rankings/python/src/score_fusion')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
W = '    total = {}\n    for name in sorted(set(keyword) | set(vector)):\n        total[name] = weight * keyword.get(name, 0.0) + (1 - weight) * vector.get(name, 0.0)\n    return total\n\n\ndef fused_shipped('
add(S, W, W.replace('set(keyword) | set(vector)', 'set(keyword) & set(vector)'), 'only the chunks of both lists are added')
add(S, W, W.replace('set(keyword) | set(vector)', 'set(keyword)'), 'the chunks that only the vector list has are left out')
add(S, W, W.replace('sorted(set(keyword) | set(vector))', 'sorted(set(keyword) | set(vector), reverse=True)'), 'the sum is built from the last name to the first')
add(S, W, W.replace('(1 - weight) * vector.get(name, 0.0)', 'weight * vector.get(name, 0.0)'), 'both lists get the same weight')
add(S, W, W.replace('weight * keyword.get(name, 0.0) + (1 - weight) * vector.get(name, 0.0)', '(1 - weight) * keyword.get(name, 0.0) + weight * vector.get(name, 0.0)'), 'the weight goes to the vector score')
add(S, W, W.replace('keyword.get(name, 0.0) + (1 - weight)', 'keyword.get(name, 1.0) + (1 - weight)'), 'a chunk that the keyword list lacks gets a full score from it')
add(S, W, W.replace('vector.get(name, 0.0)\n', 'vector.get(name, 0.5)\n'), 'a chunk that the vector list lacks gets half a point from it')
add(S, '    """What shipped: the weighted sum of the scores as they come."""\n    return weighted_sum(keyword, vector, weight)\n', '    """What shipped: the weighted sum of the scores as they come."""\n    return weighted_sum(scaled(keyword), scaled(vector), weight)\n', 'what shipped is no longer what shipped')
C = '    if not scores:\n        return {}\n    low = min(scores.values())\n    high = max(scores.values())\n    out = {}\n    for name, score in scores.items():\n        if high == low:\n            out[name] = 1.0             # one chunk, or all equal: nothing to tell them apart\n        else:\n            out[name] = (score - low) / (high - low)\n    return out\n'
add(S, C, C.replace('    if not scores:\n        return {}\n', ''), 'an empty list cannot be scaled')
add(S, C, C.replace('            out[name] = 1.0             #', '            out[name] = 0.0             #'), 'equal scores are all scaled to 0')
add(S, C, C.replace('out[name] = (score - low) / (high - low)', 'out[name] = score / high'), 'a score is divided by the highest one: the lowest does not become 0')
add(S, C, C.replace('out[name] = (score - low) / (high - low)', 'out[name] = (high - score) / (high - low)'), 'the scale is upside down')
add(S, C, C.replace('out[name] = (score - low) / (high - low)', 'out[name] = (score - low) / high'), 'the spread is taken for the highest score')
add(S, C, C.replace('    low = min(scores.values())\n', '    low = 0.0\n'), 'the lowest score is taken to be 0')
add(S, C, C.replace('        if high == low:\n            out[name] = 1.0             # one chunk, or all equal: nothing to tell them apart\n        else:\n            out[name] = (score - low) / (high - low)\n', '        out[name] = (score - low) / (high - low)\n'), 'equal scores divide by zero')
F = '    """The weighted sum of the two lists, each brought to one scale first."""\n    return weighted_sum(scaled(keyword), scaled(vector), weight)\n'
add(S, F, F.replace('weighted_sum(scaled(keyword), scaled(vector), weight)', 'weighted_sum(scaled(keyword), vector, weight)'), 'only the keyword list is scaled')
add(S, F, F.replace('weighted_sum(scaled(keyword), scaled(vector), weight)', 'weighted_sum(keyword, scaled(vector), weight)'), 'only the vector list is scaled')
add(S, F, F.replace('weighted_sum(scaled(keyword), scaled(vector), weight)', 'scaled(weighted_sum(keyword, vector, weight))'), 'the sum is scaled, not the lists')
add(S, F, F.replace('weighted_sum(scaled(keyword), scaled(vector), weight)', 'weighted_sum(scaled(vector), scaled(keyword), weight)'), 'the two lists change places')
R = '    for name, score in sorted(scores.items(), key=lambda item: (-item[1], item[0])):\n        names.append(name)\n    return names\n'
add(S, R, R.replace('(-item[1], item[0])', '(item[1], item[0])'), 'ranked: the lowest score first')
add(S, R, R.replace('key=lambda item: (-item[1], item[0])', 'key=lambda item: -item[1]'), 'ranked: equal scores keep the order of the dictionary')
add(S, R, R.replace('key=lambda item: (-item[1], item[0])', 'key=lambda item: (-item[1], item[0]), reverse=True'), 'ranked: the whole order is turned round')
add(S, '        if name in top:\n            count += 1\n', '        if name not in top:\n            count += 1\n', 'found: the answers that are missing are counted')
add(S, '        return f"{scores[name]:.2f}"\n    return "-"\n', '        return f"{scores[name]:.2f}"\n    return "0.00"\n', 'cell: a missing score is printed as a zero')
add(S, '{old[name]:>12.3f}  |', '{old[name]:>12.2f}  |', 'the sums that shipped are printed with two decimals')
add(S, '    old = fused_shipped(KEYWORD, VECTOR, WEIGHT)\n', '    old = fused(KEYWORD, VECTOR, WEIGHT)\n', 'the output shows the rule in both columns')
# Not listed: reading the first three as shipped off the keyword list in the demonstration. On the lesson's own
# scores the two are the same three chunks, which is the point of the lesson, so the output cannot tell them apart.
add(S, 'WEIGHT = 0.5 ', 'WEIGHT = 0.4 ', 'another weight')
add(S, 'TOP = 3 ', 'TOP = 2 ', 'two chunks go to the model')
add(S, 'VECTOR = {"c6": 0.83, "c2": 0.79, "c7": 0.71, "c1": 0.42, "c3": 0.40} ', 'VECTOR = {"c6": 0.83, "c2": 0.79, "c7": 0.71, "c1": 0.42, "c3": 0.41} ', 'one similarity is another')

A = 'practice_answer.py'
B = '    total = {}\n    for scores in lists:\n        for name in scores:\n            total[name] = 0.0\n    for scores, weight in zip(lists, weights, strict=True):\n        for name, score in scaled(scores).items():\n            total[name] += weight * score\n    return total\n# --- answer ends ---'
add(A, B, B.replace('for name, score in scaled(scores).items():', 'for name, score in scores.items():'), 'answer: the lists are added as they come')
add(A, B, B.replace('zip(lists, weights, strict=True)', 'zip(lists, weights)'), 'answer: zip drops what does not fit without a word')
add(A, B, B.replace('            total[name] += weight * score\n', '            total[name] += score\n'), 'answer: the weights are not used')
add(A, B, B.replace('            total[name] += weight * score\n', '            total[name] = weight * score\n'), 'answer: a later list replaces an earlier one')
add(A, B, B.replace('            total[name] += weight * score\n', '            total[name] += weight * score / len(lists)\n'), 'answer: every sum is divided by the number of lists')
add(A, B, B.replace('    return total\n# --- answer ends ---', '    return scaled(total)\n# --- answer ends ---'), 'answer: the sum is scaled once more')
add(A, B, B.replace('    for scores in lists:\n        for name in scores:\n            total[name] = 0.0\n', '    for name in lists[0]:\n        total[name] = 0.0\n'), 'answer: only the chunks of the first list start at 0')
add(A, 'RECENT = {"c6": 0.9, "c7": 0.6, "c4": 0.5, "c2": 0.1} ', 'RECENT = {"c6": 0.9, "c7": 0.6, "c4": 0.5, "c1": 0.1} ', 'answer: another chunk is the least recent one')
add(A, 'WEIGHTS = [0.4, 0.4, 0.2] ', 'WEIGHTS = [0.4, 0.2, 0.4] ', 'answer: other weights')
add(A, "    print(f\"with how recent:    {shown(three)}\")\n", "    print(f\"with how recent:    {shown(two)}\")\n", 'answer: two lines of the output show the same sums')
add(A, "{' '.join(ranked(three)[:3])} with three", "{' '.join(ranked(three)[:2])} with three", 'answer: the last line names two chunks')
add(A, '            out[name] = (score - low) / (high - low)\n', '            out[name] = score / high\n', 'answer: its own copy of scaled divides by the highest score')
add(A, '        words.append(f"{name} {scores[name]:.2f}")\n', '        words.append(f"{name} {scores[name]:.1f}")\n', 'answer: shown prints one decimal')

T = 'starter.py'
add(T, '    if shown(two) != shown(fused(KEYWORD, VECTOR, 0.5)):\n', '    if shown(two) == shown(fused(KEYWORD, VECTOR, 0.5)):\n', 'starter: the first check is turned around')
add(T, '    if ranked(three) != ["c2", "c6", "c1", "c7", "c4", "c3", "c5"]:\n', '    if ranked(three) == ["c2", "c6", "c1", "c7", "c4", "c3", "c5"]:\n', 'starter: the second check is turned around')
add(T, '    if ranked(three) != ["c2", "c6", "c1", "c7", "c4", "c3", "c5"]:\n', '    if ranked(three)[:2] != ["c2", "c6"]:\n', 'starter: the second check looks at two chunks only')
add(T, '        percent[name] = score * 100\n', '        percent[name] = score\n', 'starter: the third check does not change the scale')
add(T, '    if shown(fused_all([KEYWORD, VECTOR, percent], WEIGHTS)) != shown(three):\n', '    if shown(fused_all([KEYWORD, VECTOR, percent], WEIGHTS)) == shown(three):\n', 'starter: the third check is turned around')
add(T, '    if not refused:\n', '    if refused:\n', 'starter: the fourth check is turned around')
add(T, '        fused_all([KEYWORD, VECTOR, RECENT], [0.5, 0.5])\n', '        fused_all([KEYWORD, VECTOR], [0.5, 0.5])\n', 'starter: the fourth check hands over lists and weights that fit')
add(T, '    return fused(lists[0], lists[1], weights[0])\n\n\ndef shown(', '    return fused(lists[1], lists[0], weights[0])\n\n\ndef shown(', 'starter: the stub adds the two lists the other way round')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-score-fusion.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
