"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/average-the-checkpoints-since-the-loss-settled/python/src/settled_average')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
add(S, 'WITHIN = 0.10 ', 'WITHIN = 0.50 ', 'data: settled means within 50 percent of the lowest')
add(S, 'WITHIN = 0.10 ', 'WITHIN = 0.30 ', 'data: settled means within 30 percent (the same place, another line of output)')
add(S, '[2.83, -1.62], [2.07, -1.99],\n', '[2.83, -1.62], [2.07, -1.89],\n', 'data: another last checkpoint')
add(S, '    [-7.21, 3.01], [-2.23, 1.16],', '    [-2.23, 1.16], [-7.21, 3.01],', 'data: the first two checkpoints change places')
add(S, '(-0.8, 1.6, 0),\n', '(-0.8, 1.6, 1),\n', 'data: another right answer for one row')
add(S, '    (1.8, 0.5, 1),', '    (1.8, 0.4, 1),', 'data: another feature for one row')
LO = '''    total = 0.0
    for first, second, answer in rows:
        score = weights[0] * first + weights[1] * second
        if answer == 0:
            score = -score
        total += math.log(1 + math.exp(-score))
    return total / len(rows)
'''
add(S, LO, LO.replace('weights[0] * first + weights[1] * second', 'weights[0] * first - weights[1] * second'), 'loss: the second weight counts the other way')
add(S, LO, LO.replace('weights[0] * first + weights[1] * second', 'weights[0] * first'), 'loss: the second feature is left out')
add(S, LO, LO.replace('weights[0] * first + weights[1] * second', 'weights[1] * first + weights[0] * second'), 'loss: the two weights change places')
add(S, LO, LO.replace('if answer == 0:', 'if answer == 1:'), 'loss: the score is turned around for the wrong answer')
add(S, LO, LO.replace('        if answer == 0:\n            score = -score\n', ''), 'loss: every row is taken for an urgent one')
add(S, LO, LO.replace('math.log(1 + math.exp(-score))', 'math.log(1 + math.exp(score))'), 'loss: a high chance for the right answer is punished')
add(S, LO, LO.replace('math.log(1 + math.exp(-score))', 'math.exp(-score)'), 'loss: no logarithm')
add(S, LO, LO.replace('math.log(1 + math.exp(-score))', 'math.log(2 + math.exp(-score))'), 'loss: a certain right answer still costs something')
add(S, LO, LO.replace('total += math.log', 'total = math.log'), 'loss: only the last row counts')
add(S, LO, LO.replace('return total / len(rows)', 'return total'), 'loss: a sum in place of a mean')
AV = '''    mean = []
    for column in zip(*checkpoints, strict=True):
        mean.append(sum(column) / len(column))
    return mean


def as_shipped(checkpoints):
'''
add(S, AV, AV.replace('zip(*checkpoints, strict=True)', 'zip(*checkpoints)'), 'average: a checkpoint that is too short is not refused')
add(S, AV, AV.replace('zip(*checkpoints, strict=True)', 'zip(checkpoints[0], checkpoints[-1], strict=True)'), 'average: only the first and the last checkpoint go in')
add(S, AV, AV.replace('zip(*checkpoints, strict=True)', 'zip(*checkpoints[1:], strict=True)'), 'average: the first checkpoint is left out')
add(S, AV, AV.replace('sum(column) / len(column)', 'sum(column)'), 'average: a sum in place of a mean')
add(S, AV, AV.replace('sum(column) / len(column)', 'max(column)'), 'average: the largest number of a column')
add(S, AV, AV.replace('sum(column) / len(column)', 'sum(column) / len(checkpoints[0])'), 'average: divided by the numbers in a checkpoint, and not by the checkpoints')
add(S, AV, AV.replace('sum(column) / len(column)', 'column[-1]'), 'average: the last checkpoint')
add(S, AV, AV.replace('sum(column) / len(column)', '(column[0] + column[-1]) / 2'), 'average: halfway between the first and the last')
add(S, '    return average(checkpoints)\n', '    return average(checkpoints[1:])\n', 'as shipped: the first checkpoint is left out')
add(S, '    return average(checkpoints)\n', '    return checkpoints[-1]\n', 'as shipped: the last checkpoint')
SE = '''    limit = min(losses) * (1 + within)
    place = 0
    while losses[place] > limit:
        place += 1
    return place
'''
add(S, SE, SE.replace('min(losses) * (1 + within)', 'min(losses) * within'), 'settled: the limit is the share alone')
add(S, SE, SE.replace('min(losses) * (1 + within)', 'max(losses) * (1 + within)'), 'settled: within the share of the highest loss')
add(S, SE, SE.replace('min(losses) * (1 + within)', 'min(losses) + within'), 'settled: the share is added, and not a share of the lowest')
add(S, SE, SE.replace('min(losses) * (1 + within)', 'losses[-1] * (1 + within)'), 'settled: within the share of the last loss')
add(S, SE, SE.replace('min(losses) * (1 + within)', 'min(losses) * (1 - within)'), 'settled: under the lowest, which no loss is')
add(S, SE, SE.replace('    place = 0\n', '    place = 1\n'), 'settled: the first checkpoint is never the place')
add(S, SE, SE.replace('while losses[place] > limit:', 'while losses[place] >= limit:'), 'settled: a loss of exactly the limit has not settled')
add(S, SE, SE.replace('        place += 1\n', '        place += 2\n'), 'settled: every second checkpoint is looked at')
add(S, SE, SE.replace('    return place\n', '    return place + 1\n'), 'settled: one place late')
SI = '''    first = settled(losses, within)
    return average(checkpoints[first:]), first
'''
add(S, SI, SI.replace('settled(losses, within)', 'settled(losses, 0)'), 'since settled: from the lowest loss on')
add(S, SI, SI.replace('settled(losses, within)', 'settled(losses, WITHIN)'), 'since settled: the share that is handed over is not used')
add(S, SI, SI.replace('checkpoints[first:]', 'checkpoints[first + 1:]'), 'since settled: the first settled checkpoint is left out')
add(S, SI, SI.replace('checkpoints[first:]', 'checkpoints[:first]'), 'since settled: the checkpoints of the fall are averaged')
add(S, SI, SI.replace('checkpoints[first:]', 'checkpoints[first:-1]'), 'since settled: the last checkpoint is left out')
add(S, SI, SI.replace('checkpoints[first:]', 'checkpoints'), 'since settled: every checkpoint is averaged')
add(S, SI, SI.replace('), first\n', '), first + 1\n'), 'since settled: the place is counted from one')
add(S, 'enumerate(zip(CHECKPOINTS, losses), start=1):', 'enumerate(zip(CHECKPOINTS, losses)):', 'output: the checkpoints are counted from zero')
add(S, '    last = losses[-1]\n', '    last = losses[0]\n', 'output: the first checkpoint is taken for the last')
add(S, '{100 * (shipped - last) / last:.0f} percent higher', '{100 * (shipped - last) / shipped:.0f} percent higher', 'output: the share is taken of the wrong loss')
add(S, 'of the lowest, {min(losses):.3f}")', 'of the lowest, {max(losses):.3f}")', 'output: the highest loss is printed for the lowest')
add(S, '    assert first == 4, "the loss settled at the fifth checkpoint"\n', '    assert first == 5, "the loss settled at the fifth checkpoint"\n', 'assert: another place')
add(S, '    except ValueError:\n        refused = True\n', '    except ValueError:\n        refused = False\n', 'assert: a refusal is not noticed')

for F in ('starter.py', 'practice_answer.py'):
    HA = '''def by_halves(mean, count, checkpoint):
    """What shipped, kept for the comparison: the point halfway between the
    mean and the new checkpoint."""
    if count == 0:
        return list(checkpoint)
    new = []
    for old, value in zip(mean, checkpoint):
        new.append((old + value) / 2)
    return new
'''
    if F == 'practice_answer.py':
        add(F, HA, HA.replace('(old + value) / 2', '(old + value) / 3'), 'by halves: by thirds')
        add(F, HA, HA.replace('        return list(checkpoint)\n', '        return checkpoint\n'), 'by halves: the first mean is the checkpoint itself')
        add(F, HA, HA.replace('    if count == 0:\n        return list(checkpoint)\n', ''), 'by halves: no first checkpoint')
        add(F, HA, HA.replace('(old + value) / 2', '(old + 3 * value) / 4'), 'by halves: the newest counts for three quarters')
    KE = '''    mean = []
    count = 0
    for checkpoint in checkpoints:
        mean = step(mean, count, checkpoint)
        count += 1
    return mean
'''
    add(F, KE, KE.replace('        count += 1\n', ''), f'{F}: the count stays at zero')
    add(F, KE, KE.replace('    count = 0\n', '    count = 1\n'), f'{F}: the count begins at one')
    add(F, KE, KE.replace('for checkpoint in checkpoints:', 'for checkpoint in checkpoints[1:]:'), f'{F}: the first checkpoint is left out')
    add(F, KE, KE.replace('mean = step(mean, count, checkpoint)', 'step(mean, count, checkpoint)'), f'{F}: the new mean is thrown away')
    NE = '''    if len(one) != len(other):
        return False
    for left, right in zip(one, other):
        if abs(left - right) > 1e-9:
            return False
    return True
'''
    if F == 'practice_answer.py':
        add(F, NE, NE.replace('    if len(one) != len(other):\n        return False\n', ''), 'near: lists of different lengths can be the same')
        add(F, NE, NE.replace('abs(left - right) > 1e-9', 'abs(left - right) > 1e-2'), 'near: a hundredth apart is the same')
        add(F, NE, NE.replace('abs(left - right) > 1e-9', 'left - right > 1e-9'), 'near: a smaller number is the same')
        add(F, NE, NE.replace('    return True\n', '    return False\n'), 'near: nothing is the same')
    add(F, 'FIRST = 4 ', 'FIRST = 3 ', f'{F}: the loss settled one checkpoint earlier')
    add(F, '    tail = CHECKPOINTS[FIRST:]\n', '    tail = CHECKPOINTS[FIRST + 1:]\n', f'{F}: the tail begins one checkpoint late')

A = 'practice_answer.py'
UP = '''    if count == 0:
        return list(checkpoint)
    new = []
    for old, value in zip(mean, checkpoint):
        new.append(old + (value - old) / (count + 1))
    return new
# --- answer ends ---
'''
add(A, UP, UP.replace('(value - old) / (count + 1)', '(value - old) / (count + 2)'), 'answer: divided by one too many')
add(A, UP, UP.replace('(value - old) / (count + 1)', '(value - old) / count'), 'answer: the newest checkpoint is the mean of two')
add(A, UP, UP.replace('old + (value - old) / (count + 1)', '(old + value) / 2'), 'answer: by halves')
add(A, UP, UP.replace('old + (value - old) / (count + 1)', 'old - (value - old) / (count + 1)'), 'answer: the mean moves away from the new checkpoint')
add(A, UP, UP.replace('    if count == 0:\n        return list(checkpoint)\n', ''), 'answer: no first checkpoint')
add(A, UP, UP.replace('        return list(checkpoint)\n', '        return checkpoint\n'), 'answer: the first mean is the checkpoint itself')
add(A, UP, UP.replace('    if count == 0:\n', '    if count <= 1:\n'), 'answer: the second checkpoint takes the place of the first')

ST = 'starter.py'
SB = '''    checkpoint, like by_halves."""
    if count == 0:
        return list(checkpoint)
    new = []
    for old, value in zip(mean, checkpoint):
        new.append((old + value) / 2)
    return new
'''
add(ST, SB, SB.replace('(old + value) / 2', 'old + (value - old) / (count + 1)'), 'starter: the stub already keeps the mean')
add(ST, SB, SB.replace('(old + value) / 2', '(old + value) / 3'), 'starter: the stub fails at another check')
add(ST, 'print(f"NOT OK: the mean of three checkpoints is [2.0, 1.0]; got {got}")\n        sys.exit(1)', 'print(f"NOT OK: the mean of three checkpoints is [2.0, 1.0]; got {got}")\n        sys.exit(0)', 'starter: a failed check exits with 0')
add(ST, '    if not near(got, [2.0, 1.0]):', '    if near(got, [2.0, 1.0]):', 'starter: the third check is turned around')
add(ST, '    if given != [3.0, -1.0]:', '    if given == [3.0, -1.0]:', 'starter: the fourth check is turned around')
add(ST, '    if not near(got, [4.0, -2.0]):', '    if near(got, [4.0, -2.0]):', 'starter: the first check is turned around')
add(ST, '    if not near(got, [3.0, -1.0]):', '    if near(got, [3.0, -1.0]):', 'starter: the second check is turned around')

out = pathlib.Path(sys.argv[1])
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
