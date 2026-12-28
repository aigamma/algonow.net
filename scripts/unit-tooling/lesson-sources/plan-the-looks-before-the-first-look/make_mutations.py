"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/plan-the-looks-before-the-first-look/python/src/planned_looks')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
# ---- the data
add(S, '    (50, 4, 8), (100, 7, 16), (150, 10, 22), (200, 15, 26), (250, 20, 30),\n', '    (50, 4, 8), (100, 7, 16), (150, 10, 21), (200, 15, 26), (250, 20, 30),\n', 'data: the third look is under the bound for one look')
add(S, '    (50, 4, 8), (100, 7, 16), (150, 10, 22), (200, 15, 26), (250, 20, 30),\n', '    (50, 4, 8), (100, 6, 17), (150, 10, 22), (200, 15, 26), (250, 20, 30),\n', 'data: the second look is beyond the bound for one look')
add(S, '    (300, 25, 34), (350, 30, 38), (400, 36, 42), (450, 41, 46), (500, 46, 50),\n', '    (300, 25, 34), (350, 30, 38), (400, 36, 42), (450, 41, 46), (500, 45, 51),\n', 'data: the last look is further apart')
add(S, '    (300, 25, 34), (350, 30, 38), (400, 36, 42), (450, 41, 46), (500, 46, 50),\n', '    (300, 25, 34), (350, 30, 38), (400, 36, 42), (450, 41, 46),\n', 'data: nine looks')
add(S, 'ALARM = 0.05  #', 'ALARM = 0.01  #', 'data: one chance of a false alarm in a hundred')

# ---- apart
add(S, '    if only_a + only_b == 0:\n        return 0.0\n', '', 'apart: no ticket apart divides by nothing')
add(S, '    return (only_b - only_a) / math.sqrt(only_a + only_b)\n', '    return (only_a - only_b) / math.sqrt(only_a + only_b)\n', 'apart: above nothing when prompt A is ahead')
add(S, '    return (only_b - only_a) / math.sqrt(only_a + only_b)\n', '    return (only_b - only_a) / (only_a + only_b)\n', 'apart: no square root')
add(S, '    return (only_b - only_a) / math.sqrt(only_a + only_b)\n', '    return (only_b - only_a) / math.sqrt(only_b)\n', 'apart: divided by the tickets of prompt B alone')
add(S, '    return (only_b - only_a) / math.sqrt(only_a + only_b)\n', '    return only_b / math.sqrt(only_a + only_b)\n', 'apart: the tickets of prompt A are not taken off')
add(S, '    return (only_b - only_a) / math.sqrt(only_a + only_b)\n', '    return abs(only_b - only_a) / math.sqrt(only_a + only_b)\n', 'apart: never below nothing')

# ---- the bound
add(S, '    return statistics.NormalDist().inv_cdf(1 - alarm / (2 * looks))\n', '    return statistics.NormalDist().inv_cdf(1 - alarm / 2)\n', 'bound: the bound for one look, whatever the number of looks')
add(S, '    return statistics.NormalDist().inv_cdf(1 - alarm / (2 * looks))\n', '    return statistics.NormalDist().inv_cdf(1 - alarm / looks)\n', 'bound: one side of the chance alone')
add(S, '    return statistics.NormalDist().inv_cdf(1 - alarm / (2 * looks))\n', '    return statistics.NormalDist().inv_cdf(1 - alarm * looks / 2)\n', 'bound: more looks, a lower bound')
add(S, '    return statistics.NormalDist().inv_cdf(1 - alarm / (2 * looks))\n', '    return statistics.NormalDist().inv_cdf(1 - alarm / (2 * looks + 2))\n', 'bound: as for one look more')
add(S, '    return statistics.NormalDist().inv_cdf(1 - alarm / (2 * looks))\n', '    return statistics.NormalDist().inv_cdf(alarm / (2 * looks))\n', 'bound: the other end of the bell')

# ---- the first look beyond a bound
F = '''    for number, (tickets, only_a, only_b) in enumerate(looks, start=1):
        distance = apart(only_a, only_b)
        if abs(distance) >= bound:
            return number, tickets, distance
    return None
'''
add(S, F, F.replace('enumerate(looks, start=1)', 'enumerate(looks)'), 'first beyond: the looks are counted from nothing')
add(S, F, F.replace('if abs(distance) >= bound:', 'if abs(distance) > bound:'), 'first beyond: a look at the bound is not beyond it')
add(S, F, F.replace('if abs(distance) >= bound:', 'if distance >= bound:'), 'first beyond: a look that speaks for prompt A never stops')
add(S, F, F.replace('if abs(distance) >= bound:', 'if abs(distance) <= bound:'), 'first beyond: the first look under the bound')
add(S, F, F.replace('            return number, tickets, distance\n', '            found = (number, tickets, distance)\n').replace('    return None\n', '    return found\n').replace('    for number', '    found = None\n    for number'), 'first beyond: the last look beyond the bound')
add(S, F, F.replace('return number, tickets, distance', 'return number, tickets, abs(distance)'), 'first beyond: the distance comes back with no sign')
add(S, F, F.replace('return number, tickets, distance', 'return tickets, number, distance'), 'first beyond: the tickets come back before the number of the look')
add(S, F, F.replace('distance = apart(only_a, only_b)', 'distance = apart(only_b, only_a)'), 'first beyond: the two prompts change places')

# ---- what the lines say
add(S, '    if distance > 0:\n        return "B"\n    return "A"\n', '    if distance < 0:\n        return "B"\n    return "A"\n', 'better: the prompt that is behind')
add(S, '    if distance > 0:\n        return "B"\n    return "A"\n', '    return "B"\n', 'better: always prompt B')
add(S, '    if distance > 0:\n        return "B"\n    return "A"\n', '    if distance >= 0:\n        return "B"\n    return "A"\n', 'better: a distance of nothing speaks for prompt B')
add(S, '    if found is None:\n        return "no look is beyond it"\n', '    if found is None:\n        return "no look"\n', 'told: a shorter sentence for no look')
add(S, 'return (f"look {number}, after {tickets} tickets, is at {distance:.2f}: "', 'return (f"look {number}, after {tickets} tickets, is at {distance:.1f}: "', 'told: one decimal')
add(S, 'return (f"look {number}, after {tickets} tickets, is at {distance:.2f}: "', 'return (f"look {tickets}, after {number} tickets, is at {distance:.2f}: "', 'told: the number of the look and its tickets change places')
add(S, '            f"prompt {better(distance)} ships")\n', '            f"prompt {better(-distance)} ships")\n', 'told: the other prompt ships')

# ---- what the file prints
add(S, '    tickets, only_a, only_b = LOOKS[-1]\n', '    tickets, only_a, only_b = LOOKS[0]\n', 'output: the first look is taken for the last')
add(S, 'each answered by both prompts")\n    print()\n', 'each answered by both prompts")\n', 'output: no empty line')
add(S, '    one = bound_for(1, ALARM)\n', '    one = bound_for(len(LOOKS), ALARM)\n', 'output: the shared bound is printed as the bound for one look')
add(S, '    stopped = first_beyond(LOOKS, one)\n', '    stopped = first_beyond(LOOKS[3:], one)\n', 'output: as shipped the first three looks are skipped')
add(S, '          f"{round(1 / ALARM)}")\n', '          f"{round(1 / ALARM) + 1}")\n', 'output: one chance in twenty-one')
add(S, '    shared = bound_for(len(LOOKS), ALARM)\n', '    shared = bound_for(1, ALARM)\n', 'output: the bound for one look is printed as the shared bound')
add(S, '    planned = first_beyond(LOOKS, shared)\n', '    planned = first_beyond(LOOKS, one)\n', 'output: the rule is run with the bound for one look')
add(S, '    print(f"  the bound for each look is {shared:.2f}, and {told(planned)}")\n', '    print(f"  the bound for each look is {shared:.1f}, and {told(planned)}")\n', 'output: the shared bound with one decimal')
add(S, '    last = apart(only_a, only_b)\n', '    last = apart(only_b, only_a)\n', 'output: the last look the other way round')
add(S, 'is at {last:.2f}: no prompt is called better")\n', 'is at {last:.2f}")\n', 'output: the last line does not say that no prompt is called better')

# ---- the practice answer
A = 'practice_answer.py'
add(A, '    parts = count * (count + 1) / 2\n', '    parts = count * count / 2\n', 'answer: the parts add up to too little')
add(A, '    parts = count * (count + 1) / 2\n', '    parts = count\n', 'answer: as many parts as looks')
add(A, '    for number in range(1, count + 1):\n        share = alarm * number / parts\n', '    for number in range(count):\n        share = alarm * number / parts\n', 'answer: the looks are numbered from nothing')
add(A, '        share = alarm * number / parts\n', '        share = alarm / count\n', 'answer: the same share for every look')
add(A, '        share = alarm * number / parts\n', '        share = alarm * (count + 1 - number) / parts\n', 'answer: the early looks get the larger shares')
add(A, '        share = alarm * number / parts\n', '        share = alarm * number * number / parts\n', 'answer: shares in proportion to the square of the number')
add(A, '        share = alarm * number / parts\n        out.append(statistics.NormalDist().inv_cdf(1 - share / 2))\n', '        share = alarm * number / parts\n        out.append(statistics.NormalDist().inv_cdf(1 - share))\n', 'answer: one side of the chance alone')
add(A, '    return out\n# --- answer ends ---', '    return out[::-1]\n# --- answer ends ---', 'answer: the bounds from the last look to the first')
add(A, '        tickets, only_a, only_b = looks[number - 1]\n', '        tickets, only_a, only_b = looks[number % len(looks)]\n', 'answer file: a look is held against the bound of the look before it')
add(A, '        if abs(distance) >= bound:\n', '        if abs(distance) > bound + 1:\n', 'answer file: a look has to be far beyond its bound')
add(A, '    (300, 50, 75), (350, 59, 88), (400, 68, 100), (450, 77, 113), (500, 85, 125),\n', '    (300, 50, 75), (350, 59, 88), (400, 68, 100), (450, 77, 113), (500, 87, 123),\n', 'answer file: the last look is under its bound')
add(A, '    if abs(spent - ALARM) > 1e-9:\n', '    if abs(spent - ALARM) < 1e-9:\n', 'answer file: the first check is the wrong way round')
add(A, '        if planned[number] >= planned[number - 1]:\n', '        if planned[number] <= planned[number - 1]:\n', 'answer file: the second check is the wrong way round')
add(A, '    if round(planned[0], 2) != 3.32 or round(planned[-1], 2) != 2.61:\n', '    if round(planned[0], 2) != 3.32 or round(planned[-1], 2) != 2.81:\n', 'answer file: the third check asks for the bound of equal shares')
add(A, '    print(f"{len(LOOKS)} looks, and bounds from {planned[0]:.2f} down to {planned[-1]:.2f}")\n', '    print(f"{len(LOOKS)} looks, and bounds from {planned[-1]:.2f} down to {planned[0]:.2f}")\n', 'answer file: the two ends of the bounds change places')
add(A, '    print(f"look {number}, after {tickets} tickets, is at {distance:.2f}: beyond its bound")\n', '    print(f"look {number}, after {tickets} tickets, is at {distance:.1f}: beyond its bound")\n', 'answer file: one decimal')
add(A, '    same = [bound_for(len(LOOKS), ALARM)] * len(LOOKS)\n', '    same = [bound_for(1, ALARM)] * len(LOOKS)\n', 'answer file: the bound for one look as the bound of equal shares')
add(A, '    if first_beyond(LOOKS, same) is None:\n', '    if first_beyond(LOOKS, same) is not None:\n', 'answer file: the last line is printed when a look is beyond the bound')

# ---- the practice file as shipped
ST = 'starter.py'
add(ST, '        share = alarm / count\n', '        share = alarm / (count + 1)\n', 'starter: as shipped the looks share less than the one chance')
add(ST, 'the share of a look grows with its number")\n            sys.exit(1)', 'the share of a look grows with its number")\n            sys.exit(0)', 'starter: the failed check as shipped exits with 0')
add(ST, 'f"that of look {number}; the share of a look grows with its number")', 'f"that of look {number}")', 'starter: a shorter message')
add(ST, '    except statistics.StatisticsError:\n', '    except ZeroDivisionError:\n', 'starter: a share of nothing ends in a traceback')
add(ST, '    if abs(spent - ALARM) > 1e-9:\n', '    if abs(spent - ALARM) > 1:\n', 'starter: the first check lets any shares pass')
add(ST, '        if planned[number] >= planned[number - 1]:\n', '        if planned[number] > planned[number - 1] + 1:\n', 'starter: the second check lets bounds pass that do not go down')
add(ST, '    if round(planned[0], 2) != 3.32 or round(planned[-1], 2) != 2.61:\n', '    if round(planned[0], 2) < 3.32 or round(planned[-1], 2) > 2.61:\n', 'starter: the third check lets shares pass that grow faster')

out = pathlib.Path(sys.argv[1])
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
