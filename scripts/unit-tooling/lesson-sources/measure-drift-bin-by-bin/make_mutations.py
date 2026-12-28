"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/measure-drift-bin-by-bin/python/src/bin_drift')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
ME = '    total = 0\n    for length, count in counts.items():\n        total += length * count\n    return total / sum(counts.values())\n'
add(S, ME, ME.replace('total += length * count', 'total += length'), 'mean: every length counts once')
add(S, ME, ME.replace('return total / sum(counts.values())', 'return total / len(counts)'), 'mean: divided by the number of different lengths')
add(S, ME, ME.replace('total += length * count', 'total += count'), 'mean: the counts are added up without the lengths')
MA = '    return abs(mean(actual) - mean(expected)) / mean(expected)\n'
add(S, MA, MA.replace('/ mean(expected)', '/ mean(actual)'), 'means apart: a share of the live mean')
add(S, MA, MA.replace('abs(mean(actual) - mean(expected))', '(mean(actual) - mean(expected))'), 'means apart: below zero for a lower live mean')
add(S, MA, MA.replace(' / mean(expected)', ''), 'means apart: in tokens, and not as a share')
SH = '    in_bin = [0] * (len(edges) + 1)\n    for length, count in counts.items():\n        in_bin[bisect.bisect_right(edges, length)] += count\n    total = sum(in_bin)\n    out = []\n    for count in in_bin:\n        out.append(count / total)\n    return out\n'
add(S, SH, SH.replace('bisect.bisect_right', 'bisect.bisect_left'), 'shares: a length on an edge goes into the bin below')
add(S, SH, SH.replace('] += count\n', '] += 1\n'), 'shares: every length counts once')
add(S, SH, SH.replace('out.append(count / total)', 'out.append(count / len(counts))'), 'shares: divided by the number of different lengths')
add(S, SH, SH.replace('out.append(count / total)', 'out.append(count)'), 'shares: the counts are returned')
add(S, SH, SH.replace('(len(edges) + 1)', '(len(edges) + 2)'), 'shares: one bin too many')
add(S, SH, SH.replace('in_bin[bisect.bisect_right(edges, length)] += count', 'in_bin[min(bisect.bisect_right(edges, length), len(edges) - 1)] += count'), 'shares: the last bin is put into the one before it')
PA = '        before = max(before, FLOOR)\n        now = max(now, FLOOR)\n        out.append((now - before) * math.log(now / before))\n    return out\n'
add(S, PA, PA.replace('        before = max(before, FLOOR)\n', ''), 'parts: no floor for the training share')
add(S, PA, PA.replace('        now = max(now, FLOOR)\n', ''), 'parts: no floor for the live share')
add(S, PA, PA.replace('(now - before) * math.log(now / before)', '(now - before) * math.log(before / now)'), 'parts: the ratio the other way round, so every part is below zero')
add(S, PA, PA.replace('(now - before) * math.log(now / before)', 'now * math.log(now / before)'), 'parts: one direction only')
add(S, PA, PA.replace('(now - before) * math.log(now / before)', 'abs(now - before)'), 'parts: the difference without the logarithm')
add(S, PA, PA.replace('math.log(', 'math.log2('), 'parts: the logarithm in base two')
add(S, PA, PA.replace('before = max(before, FLOOR)', 'before = before + FLOOR').replace('now = max(now, FLOOR)', 'now = now + FLOOR'), 'parts: the floor is added to every share')
add(S, '    return sum(parts(expected, actual))\n', '    return max(parts(expected, actual))\n', 'psi: the largest part in place of the sum')
add(S, '    return sum(parts(expected, actual))\n', '    return sum(parts(expected, actual)) / len(expected)\n', 'psi: the mean of the parts')
NA = '    out = [f"under {edges[0]}"]\n    for low, high in zip(edges, edges[1:]):\n        out.append(f"{low} to {high - 1}")\n    out.append(f"{edges[-1]} and up")\n    return out\n'
add(S, NA, NA.replace('{high - 1}', '{high}'), 'names: a bin is named up to the edge of the next one')
add(S, NA, NA.replace('zip(edges, edges[1:])', 'zip(edges, edges)'), 'names: every bin from an edge to itself')
add(S, NA, NA.replace('{edges[-1]} and up', '{edges[0]} and up'), 'names: the last bin is named after the first edge')
add(S, '    return "alert" if value > limit else "no alert"\n', '    return "alert" if value >= limit else "no alert"\n', 'verdict: a value on the limit alerts')
add(S, '    return "alert" if value > limit else "no alert"\n', '    return "alert" if value < limit else "no alert"\n', 'verdict: turned around')
add(S, 'FLOOR = 0.001 ', 'FLOOR = 0.0001 ', 'the floor is ten times lower')
add(S, 'PSI_LIMIT = 0.25 ', 'PSI_LIMIT = 0.1 ', 'the index alerts above 0.1')
add(S, 'MEAN_LIMIT = 0.10 ', 'MEAN_LIMIT = 0.05 ', 'what shipped alerts at 5%')
add(S, 'EDGES = [100, 200, 300, 400] ', 'EDGES = [100, 200, 300, 410] ', 'the last edge is at 410')
add(S, '400: 40, 430: 20}', '400: 30, 430: 30}', 'the live counts of the input are changed')
add(S, '{60: 80, 90: 120,', '{60: 90, 90: 110,', 'the training counts of the input are changed')
add(S, '    for name, one, other, part in zip(names(EDGES), before, now, parts(before, now)):', '    for name, one, other, part in zip(names(EDGES), now, before, parts(before, now)):', 'the output puts the two shares in the wrong columns')
add(S, '    index = psi(before, now)\n', '    index = psi(before, before)\n', 'the output compares the training data with itself')
add(S, "{verdict(apart, MEAN_LIMIT)} at {MEAN_LIMIT:.0%}", "{verdict(apart, MEAN_LIMIT)} at {MEAN_LIMIT}", 'the output prints the limit of the means as a number and not as a percent')
add(S, '    apart = means_apart(TRAINING, LIVE)\n', '    apart = means_apart(LIVE, TRAINING)\n', 'the output takes the live day as the training data for the means')

A = 'practice_answer.py'
AN = '    names = sorted(set(expected) | set(actual))\n    before = []\n    now = []\n    for name in names:\n        before.append(expected.get(name, 0) / sum(expected.values()))\n        now.append(actual.get(name, 0) / sum(actual.values()))\n    return names, before, now\n# --- answer ends ---'
add(A, AN, AN.replace('set(expected) | set(actual)', 'set(expected) & set(actual)'), 'answer: only the names that both sets have')
add(A, AN, AN.replace('sorted(set(expected) | set(actual))', 'sorted(expected)'), 'answer: the names of the training data only')
add(A, AN, AN.replace('sorted(set(expected) | set(actual))', 'sorted(actual)'), 'answer: the names of the live data only')
add(A, AN, AN.replace('sorted(set(expected) | set(actual))', 'sorted(set(expected) | set(actual), reverse=True)'), 'answer: the names from the end of the alphabet')
add(A, AN, AN.replace('expected.get(name, 0) / sum(expected.values())', 'expected.get(name, 0) / sum(actual.values())'), 'answer: the training counts are divided by the live total')
add(A, AN, AN.replace('actual.get(name, 0) / sum(actual.values())', 'actual.get(name, 1) / sum(actual.values())'), 'answer: a missing name counts as one prompt')
add(A, AN, AN.replace('return names, before, now', 'return names, now, before'), 'answer: the two lists of shares the other way round')
add(A, AN, AN.replace('expected.get(name, 0) / sum(expected.values())', 'expected.get(name, 0) / len(expected)'), 'answer: divided by the number of names')
add(A, 'LIVE = {"de": 34, "en": 120, "fr": 16, "ja": 30}', 'LIVE = {"de": 34, "en": 120, "fr": 16, "it": 30}', 'answer: the new language has another name')
add(A, "    for name, one, other, part in zip(names, before, now, parts(before, now)):", "    for name, one, other, part in zip(names, before, now, parts(now, now)):", 'answer: the output compares the live data with itself')

R2 = 'starter.py'
add(R2, '    if got != (["de", "en", "ja"], [0.1, 0.9, 0.0], [0.1, 0.6, 0.3]):\n', '    if got == (["de", "en", "ja"], [0.1, 0.9, 0.0], [0.1, 0.6, 0.3]):\n', 'starter: the first check is turned around')
add(R2, '    if got != (["de", "en"], [0.2, 0.8], [0.0, 1.0]):\n', '    if got == (["de", "en"], [0.2, 0.8], [0.0, 1.0]):\n', 'starter: the second check is turned around')
add(R2, '    if got != (["de", "en"], [0.5, 0.5], [0.2, 0.8]):\n', '    if got == (["de", "en"], [0.5, 0.5], [0.2, 0.8]):\n', 'starter: the last check is turned around')
add(R2, '    got = shares_by_name({"de": 20, "en": 80}, {"en": 100})\n    if got != (["de", "en"], [0.2, 0.8], [0.0, 1.0]):\n', '    got = shares_by_name({"de": 20, "en": 80}, {"de": 0, "en": 100})\n    if got != (["de", "en"], [0.2, 0.8], [0.0, 1.0]):\n', 'starter: the second check hands over the missing name with a count of 0')
add(R2, '    got = shares_by_name({"en": 50, "de": 50}, {"de": 20, "en": 80})\n', '    got = shares_by_name({"de": 50, "en": 50}, {"de": 20, "en": 80})\n', 'starter: the last check hands over the counts in the order of the alphabet')
add(R2, "ja, at 0.0 and 0.3; got {got!r}\")\n        sys.exit(1)\n", "ja, at 0.0 and 0.3; got {got!r}\")\n        sys.exit(0)\n", 'starter: the first check reports and exits with zero')
add(R2, "de, at 0.2 and 0.0; got {got!r}\")\n        sys.exit(1)\n", "de, at 0.2 and 0.0; got {got!r}\")\n", 'starter: the second check reports and goes on')
add(R2, "whatever the order of the counts; got {got!r}\")\n        sys.exit(1)\n", "whatever the order of the counts; got {got!r}\")\n", 'starter: the last check reports and goes on')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-bin-drift.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
