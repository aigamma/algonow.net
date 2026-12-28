"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/soften-the-training-target-so-a-model-is-not-too-sure/python/src/soft_target')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    assert all(one["what"] != what for one in M), what
    M.append({"file": file, "old": old, "new": new, "what": what})

S, P, ST = 'solution.py', 'practice_answer.py', 'starter.py'
SOFTMAX = ('    top = max(scores)\n    raised = []\n    for score in scores:\n        raised.append(math.exp(score - top))\n    total = sum(raised)\n    said = []\n    for value in raised:\n        said.append(value / total)\n    return said\n')
TARGET = ('    if not 0 <= label < classes:\n        raise ValueError(f"label {label} is none of {classes} classes")\n    if not 0 <= soft <= 1:\n        raise ValueError(f"a soft share of {soft} is no share")\n'
          '    wanted = [soft / classes] * classes\n    wanted[label] += 1 - soft\n    return wanted\n')
LOSS = ('    total = 0.0\n    for share, want in zip(said, wanted, strict=True):\n        if want > 0:\n            total -= want * math.log(share)\n    return total\n')
SAYING = ('    said = [(1 - sure) / (classes - 1)] * classes\n    said[label] = sure\n    return said\n')
TRAINED = ('    scores = [0.0] * len(wanted)\n    for _ in range(steps):\n        said = softmax(scores)\n        for place, want in enumerate(wanted):\n            scores[place] -= rate * (said[place] - want)\n    return scores\n')
ANSWER = ('    if not 0 <= label < len(counts):\n        raise ValueError(f"label {label} is none of {len(counts)} classes")\n    if not 0 <= soft <= 1:\n        raise ValueError(f"a soft share of {soft} is no share")\n    total = sum(counts)\n'
          '    if total <= 0:\n        raise ValueError("no class has a ticket")\n    wanted = []\n    for count in counts:\n        wanted.append(soft * count / total)\n    wanted[label] += 1 - soft\n    return wanted\n')
STUB = ('    if not 0 <= label < len(counts):\n        raise ValueError(f"label {label} is none of {len(counts)} classes")\n    if not 0 <= soft <= 1:\n        raise ValueError(f"a soft share of {soft} is no share")\n'
        '    wanted = [soft / len(counts)] * len(counts)\n    wanted[label] += 1 - soft\n    return wanted\n')
MEAN = ('    mean = [0.0] * len(counts)\n    for label, count in enumerate(counts):\n        wanted = target(label, counts, soft)\n        for place, want in enumerate(wanted):\n            mean[place] += want * count / sum(counts)\n    return mean\n')

def part(file, block, piece, other, what):
    assert block.count(piece) == 1, (what, block.count(piece))
    add(file, block, block.replace(piece, other), what)

# ---- the data of the worked example
add(S, 'CLASSES = ["billing", "shipping", "account", "other"]', 'CLASSES = ["billing", "shipping", "account"]', 'data: three classes')
add(S, 'SOFT = 0.1  ', 'SOFT = 0.2  ', 'data: a soft share of a fifth')
add(S, 'SURE = (0.70, 0.85, 0.925, 0.98, 0.999)', 'SURE = (0.70, 0.85, 0.92, 0.98, 0.999)', 'data: the table has 92.0% in place of 92.5%')
add(S, 'SURE = (0.70, 0.85, 0.925, 0.98, 0.999)', 'SURE = (0.70, 0.85, 0.925, 0.98)', 'data: the table ends at 98.0%')
add(S, 'STEPS = (3, 30, 300, 3000)', 'STEPS = (3, 30, 300, 2000)', 'data: the longest run has 2,000 steps')
add(S, 'RATE = 0.5  ', 'RATE = 0.4  ', 'data: a step of 0.4')

# ---- softmax
part(S, SOFTMAX, 'math.exp(score - top)', 'math.exp(score)', 'softmax: the largest score is not taken off')
part(S, SOFTMAX, 'top = max(scores)', 'top = min(scores)', 'softmax: the smallest score is taken off')
part(S, SOFTMAX, 'said.append(value / total)', 'said.append(value)', 'softmax: the shares do not add up to one')
part(S, SOFTMAX, 'said.append(value / total)', 'said.append(value / len(raised))', 'softmax: divided by the number of classes')
part(S, SOFTMAX, 'total = sum(raised)', 'total = max(raised)', 'softmax: divided by the largest and not by the sum')
part(S, SOFTMAX, 'math.exp(score - top)', '2 ** (score - top)', 'softmax: two is raised and not the number of the logarithm')
part(S, SOFTMAX, 'math.exp(score - top)', 'math.exp(top - score)', 'softmax: the lowest score gets the largest share')
part(S, SOFTMAX, 'math.exp(score - top)', 'score - top + 1', 'softmax: nothing is raised at all')

# ---- target
part(S, TARGET, '    if not 0 <= label < classes:\n        raise ValueError(f"label {label} is none of {classes} classes")\n', '', 'target: a label that is none of the classes is taken')
part(S, TARGET, 'if not 0 <= label < classes:', 'if not label < classes:', 'target: a label below zero counts from the end')
part(S, TARGET, 'if not 0 <= label < classes:', 'if not 0 <= label <= classes:', 'target: a label one past the last class is another error')
part(S, TARGET, 'raise ValueError(f"label {label} is none', 'raise IndexError(f"label {label} is none', 'target: a label that is none raises another error')
part(S, TARGET, 'f"label {label} is none of {classes} classes"', 'f"label {classes} is none of {label} classes"', 'target: the message has its two numbers the other way round')
part(S, TARGET, '    if not 0 <= soft <= 1:\n        raise ValueError(f"a soft share of {soft} is no share")\n', '', 'target: a soft share that is none is taken')
part(S, TARGET, 'if not 0 <= soft <= 1:', 'if not 0 <= soft < 1:', 'target: a soft share of all is refused')
part(S, TARGET, 'if not 0 <= soft <= 1:', 'if not 0 < soft <= 1:', 'target: no soft share at all is refused')
part(S, TARGET, 'if not 0 <= soft <= 1:', 'if not soft <= 1:', 'target: a soft share below nothing is taken')
part(S, TARGET, 'f"a soft share of {soft} is no share"', 'f"a soft share of {soft} is too large"', 'target: another message for a share that is none')
part(S, TARGET, 'wanted = [soft / classes] * classes', 'wanted = [soft / (classes - 1)] * classes', 'target: the soft share is divided by the other classes alone')
part(S, TARGET, 'wanted = [soft / classes] * classes', 'wanted = [soft] * classes', 'target: every class gets the whole soft share')
part(S, TARGET, 'wanted[label] += 1 - soft', 'wanted[label] = 1 - soft', 'target: the label loses its even share')
part(S, TARGET, 'wanted[label] += 1 - soft', 'wanted[label] += 1', 'target: the label gets all on top of its even share')
part(S, TARGET, 'wanted[label] += 1 - soft', 'wanted[0] += 1 - soft', 'target: the first class gets the rest whatever the label')
part(S, TARGET, '    if not 0 <= label < classes:\n        raise ValueError(f"label {label} is none of {classes} classes")\n    if not 0 <= soft <= 1:\n        raise ValueError(f"a soft share of {soft} is no share")\n',
     '    if not 0 <= soft <= 1:\n        raise ValueError(f"a soft share of {soft} is no share")\n    if not 0 <= label < classes:\n        raise ValueError(f"label {label} is none of {classes} classes")\n', 'target: the soft share is looked at before the label')
add(S, 'def target(label, classes, soft=0.0):', 'def target(label, classes, soft=SOFT):', 'target: the soft share of the file is the default')

# ---- loss
part(S, LOSS, 'zip(said, wanted, strict=True)', 'zip(said, wanted)', 'loss: lists of unequal length are cut to the shorter')
part(S, LOSS, '        if want > 0:\n            total -= want * math.log(share)\n', '        total -= want * math.log(share)\n', 'loss: a class that is not wanted is not passed over')
part(S, LOSS, 'total -= want * math.log(share)', 'total += want * math.log(share)', 'loss: the loss is below nothing')
part(S, LOSS, 'total -= want * math.log(share)', 'total -= math.log(share)', 'loss: every class counts in full')
part(S, LOSS, 'total -= want * math.log(share)', 'total -= want * math.log(want)', 'loss: the target is held against itself')
part(S, LOSS, 'total -= want * math.log(share)', 'total -= share * math.log(want)', 'loss: what is said and what is wanted are swapped')
part(S, LOSS, 'total -= want * math.log(share)', 'total -= want * math.log2(share)', 'loss: another logarithm')
part(S, LOSS, 'total -= want * math.log(share)', 'total = -want * math.log(share)', 'loss: only the last class counts')
part(S, LOSS, 'if want > 0:', 'if want > 0.5:', 'loss: a class that is wanted a little is passed over')

# ---- saying
part(S, SAYING, '(1 - sure) / (classes - 1)', '(1 - sure) / classes', 'saying: the rest is divided among all classes')
part(S, SAYING, 'said[label] = sure', 'said[0] = sure', 'saying: the first class is the sure one whatever the label')
part(S, SAYING, '(1 - sure) / (classes - 1)', 'sure / (classes - 1)', 'saying: the others share what the label has')
part(S, SAYING, 'said[label] = sure', 'said[label] += sure', 'saying: the label keeps its part of the rest')

# ---- trained
part(S, TRAINED, 'scores[place] -= rate * (said[place] - want)', 'scores[place] += rate * (said[place] - want)', 'trained: the scores move away from the target')
part(S, TRAINED, 'scores[place] -= rate * (said[place] - want)', 'scores[place] -= said[place] - want', 'trained: the size of a step is not looked at')
part(S, TRAINED, 'scores[place] -= rate * (said[place] - want)', 'scores[place] -= rate * said[place] - want', 'trained: the size of a step counts for what is said alone')
part(S, TRAINED, 'scores[place] -= rate * (said[place] - want)', 'scores[place] -= rate * (said[place] - want) / len(wanted)', 'trained: a step is divided by the number of classes')
part(S, TRAINED, 'scores[place] -= rate * (said[place] - want)', 'scores[place] = -rate * (said[place] - want)', 'trained: a score is set and not moved')
part(S, TRAINED, 'for _ in range(steps):', 'for _ in range(steps + 1):', 'trained: one step too many')
part(S, TRAINED, 'for _ in range(steps):', 'for _ in range(steps - 1):', 'trained: one step too few')
part(S, TRAINED, 'scores = [0.0] * len(wanted)', 'scores = [1.0] * len(wanted)', 'trained: the scores start at one')
part(S, TRAINED, '        said = softmax(scores)\n        for place, want in enumerate(wanted):\n            scores[place] -= rate * (said[place] - want)\n',
     '        for place, want in enumerate(wanted):\n            scores[place] -= rate * (softmax(scores)[place] - want)\n', 'trained: a score moves by what the model says after the scores before it have moved')
add(S, 'def trained(wanted, steps, rate=RATE):', 'def trained(wanted, steps, rate=1.0):', 'trained: a step of one is the default')

# ---- what the worked example prints and checks
add(S, '''            parts.append(f"{kind} {want:.3f}")''', '''            parts.append(f"{kind} {want:.2f}")''', 'print: a target has two places')
add(S, '''        print(f"the target of a billing ticket, {name + ':':<11} {', '.join(parts)}")''', '''        print(f"the target of a billing ticket, {name + ':':<10} {', '.join(parts)}")''', 'print: the name of a target has ten places')
add(S, '''    for name, wanted in (("as shipped", hard), ("softened", soft)):''', '''    for name, wanted in (("as shipped", soft), ("softened", hard)):''', 'print: the two targets are swapped')
add(S, '''        print(f"{sure:<19.1%}{loss(said, hard):>15.4f}{loss(said, soft):>16.4f}")''', '''        print(f"{sure:<19.1%}{loss(said, soft):>15.4f}{loss(said, hard):>16.4f}")''', 'print: the two losses of a share are swapped')
add(S, '''        print(f"{sure:<19.1%}{loss(said, hard):>15.4f}{loss(said, soft):>16.4f}")''', '''        print(f"{sure:<19.0%}{loss(said, hard):>15.4f}{loss(said, soft):>16.4f}")''', 'print: a share of the table has no place')
add(S, '''        print(f"{sure:<19.1%}{loss(said, hard):>15.4f}{loss(said, soft):>16.4f}")''', '''        print(f"{sure:<19.1%}{loss(said, hard):>15.3f}{loss(said, soft):>16.4f}")''', 'print: a loss as shipped has three places')
add(S, '''        said = saying(sure, 0, len(CLASSES))\n''', '''        said = saying(sure, 1, len(CLASSES))\n''', 'print: the table is of a model that is sure of another class')
add(S, '''        if loss(said, soft) < loss(saying(lowest, 0, len(CLASSES)), soft):''', '''        if loss(said, soft) > loss(saying(lowest, 0, len(CLASSES)), soft):''', 'print: the highest loss is told as the lowest')
add(S, '''        if loss(said, soft) < loss(saying(lowest, 0, len(CLASSES)), soft):''', '''        if loss(said, hard) < loss(saying(lowest, 0, len(CLASSES)), hard):''', 'print: the lowest loss as shipped is told')
add(S, '''        old = softmax(trained(hard, steps))[0]''', '''        old = softmax(trained(hard, steps))[1]''', 'print: the share of another class is told as shipped')
add(S, '''        new = softmax(trained(soft, steps))[0]''', '''        new = softmax(trained(hard, steps))[0]''', 'print: the softened run is trained against the target as shipped')
add(S, '''        print(f"{steps:<19}{old:>15.2%}{new:>16.2%}")''', '''        print(f"{steps:<19}{old:>15.1%}{new:>16.2%}")''', 'print: a share as shipped has one place')
add(S, '''        print(f"{steps:<19}{old:>15.2%}{new:>16.2%}")''', '''        print(f"{steps:<19}{new:>15.2%}{old:>16.2%}")''', 'print: the two shares after some steps are swapped')
add(S, '''    print(f"after {STEPS[-1]} steps the model is {old:.2%} sure as shipped, and {new:.2%} softened")''', '''    print(f"after {STEPS[0]} steps the model is {old:.2%} sure as shipped, and {new:.2%} softened")''', 'print: the last line names the first number of steps')
add(S, '''    hard = target(0, len(CLASSES))\n''', '''    hard = target(0, len(CLASSES), SOFT / 2)\n''', 'print: the target as shipped has a soft share too')
add(S, '''    soft = target(0, len(CLASSES), SOFT)\n''', '''    soft = target(1, len(CLASSES), SOFT)\n''', 'print: the softened target is that of another class')

# ---- the answer of the practice variation
part(P, ANSWER, 'wanted.append(soft * count / total)', 'wanted.append(soft / len(counts))', 'answer: the soft share is spread evenly')
part(P, ANSWER, 'wanted.append(soft * count / total)', 'wanted.append(soft * count)', 'answer: a count is not divided by the tickets')
part(P, ANSWER, 'wanted[label] += 1 - soft', 'wanted[label] = 1 - soft', 'answer: the label loses its share of the soft part')
part(P, ANSWER, 'total = sum(counts)', 'total = 1000', 'answer: the number of tickets is known by heart')
part(P, ANSWER, 'wanted.append(soft * count / total)\n    wanted[label] += 1 - soft', 'wanted.append(SOFT * count / total)\n    wanted[label] += 1 - SOFT', 'answer: the soft share of the file is taken for the one asked for')
part(P, ANSWER, 'if total <= 0:', 'if total < 0:', 'answer: tickets of no class are a division by nothing')
part(P, ANSWER, '    if total <= 0:\n        raise ValueError("no class has a ticket")\n', '', 'answer: tickets of no class are not looked for')
part(P, ANSWER, 'raise ValueError("no class has a ticket")', 'raise ValueError("no tickets")', 'answer: another message for tickets of no class')
part(P, ANSWER, '    if not 0 <= label < len(counts):\n        raise ValueError(f"label {label} is none of {len(counts)} classes")\n', '', 'answer: a label that is none of the classes is taken')
part(P, ANSWER, 'if not 0 <= label < len(counts):', 'if not label < len(counts):', 'answer: a label below zero counts from the end')
part(P, ANSWER, '    if not 0 <= soft <= 1:\n        raise ValueError(f"a soft share of {soft} is no share")\n', '', 'answer: a soft share that is none is taken')
part(P, ANSWER, 'f"label {label} is none of {len(counts)} classes"', 'f"label {label} is no class"', 'answer: another message for a label that is none')
part(P, ANSWER, 'wanted.append(soft * count / total)', 'wanted.append(soft * count / (total - counts[label]))', 'answer: the soft share is spread by the tickets of the other classes')
part(P, ANSWER, 'wanted[label] += 1 - soft', 'wanted[-1] += 1 - soft', 'answer: the last class gets the rest whatever the label')
part(P, MEAN, 'mean[place] += want * count / sum(counts)', 'mean[place] += want / len(counts)', 'answer: every class counts alike in the mean')
part(P, MEAN, 'mean[place] += want * count / sum(counts)', 'mean[place] += want * count', 'answer: the mean is not divided by the tickets')
part(P, MEAN, 'mean[place] += want * count / sum(counts)', 'mean[place] = want * count / sum(counts)', 'answer: the mean is what the last class adds')
add(P, 'TICKETS = [700, 200, 70, 30] ', 'TICKETS = [700, 200, 60, 40] ', 'answer: the class other has 40 tickets')
add(P, '''        print(f"{kind:<10}{count:>8}{count / sum(TICKETS):>8.1%}{value:>13.1%}")''', '''        print(f"{kind:<10}{count:>8}{count / sum(TICKETS):>8.1%}{value:>13.0%}")''', 'answer: a mean target has no place')
# (No entry swaps the share and the mean target in the table of the answer: with the answer the two are the same number for every class, which is what the practice variation is about, so no run can tell.)
add(P, '''    print(f"other is {TICKETS[3] / sum(TICKETS):.1%} of the tickets, and the targets give it "''', '''    print(f"other is {TICKETS[2] / sum(TICKETS):.1%} of the tickets, and the targets give it "''', 'answer: the share of another class is told for other')
add(P, '''          f"{mean[3]:.1%} on average")''', '''          f"{mean[0]:.1%} on average")''', 'answer: the mean target of the first class is told for other')
add(P, '    mean = mean_target(TICKETS, SOFT)\n', '    mean = mean_target(TICKETS[::-1], SOFT)\n', 'answer: the tickets are told in the other order')
add(P, 'SOFT = 0.1  ', 'SOFT = 0.3  ', 'answer: a soft share of 0.3 in the practice file')

# ---- the practice file as it ships
part(ST, STUB, 'wanted = [soft / len(counts)] * len(counts)', 'wanted = [soft / (len(counts) - 1)] * len(counts)', 'starter: the soft share is divided by the other classes as shipped')
part(ST, STUB, 'wanted[label] += 1 - soft', 'wanted[label] = 1 - soft', 'starter: the label loses its even share as shipped')
part(ST, STUB, 'if not 0 <= label < len(counts):', 'if not label < len(counts):', 'starter: a label below zero counts from the end as shipped')
part(ST, STUB, '    if not 0 <= soft <= 1:\n        raise ValueError(f"a soft share of {soft} is no share")\n', '', 'starter: a soft share that is none is taken as shipped')
part(ST, STUB, 'f"a soft share of {soft} is no share"', 'f"a share of {soft} is no share"', 'starter: another message for a share that is none')
add(ST, '    got = target(3, TICKETS, SOFT)\n', '    got = target(0, TICKETS, SOFT)\n', 'starter: the first check asks with a ticket of the first class')
add(ST, '    if abs(got[0] - 0.07) > 1e-9:\n', '    if abs(got[0] - 0.07) > 0.05:\n', 'starter: the first check lets the even share pass')
add(ST, '''              "tickets that is 0.070")\n        sys.exit(1)''', '''              "tickets that is 0.070")\n        sys.exit(2)''', 'starter: the first check exits with 2')
add(ST, '''              f"gets {got[0]:.3f} of the target of a ticket of the last class; by its share of the "''', '''              f"gets {got[0]:.2f} of the target of a ticket of the last class; by its share of the "''', 'starter: the first message has two places')
add(ST, '    if abs(sum(got) - 1) > 1e-9:\n', '    if abs(sum(got) - 1) > 0.01:\n', 'starter: the second check lets a target of 0.997 pass')
add(ST, '''              "label keeps its own share of the soft part, and a target adds up to 1")\n        sys.exit(1)''', '''              "label keeps its own share of the soft part, and a target adds up to 1")\n        sys.exit(2)''', 'starter: the second check exits with 2')
add(ST, '''        print(f"NOT OK: the target of a ticket of the last class adds up to {sum(got):.3f}; the "''', '''        print(f"NOT OK: the target of a ticket of the last class adds up to {sum(got):.1f}; the "''', 'starter: the second message has one place')
add(ST, '    even = target(0, [2, 2, 2, 2], SOFT)\n', '    even = target(0, [250, 250, 250, 250], SOFT)\n', 'starter: the third check asks with a thousand tickets')
add(ST, '    if abs(even[0] - 0.925) > 1e-9:\n', '    if abs(even[0] - 0.925) > 0.05:\n', 'starter: the third check lets a label of 0.900 pass')
add(ST, '''              f"class {even[1]:.3f}; with equal shares that is the even target, 0.925 and 0.025")\n        sys.exit(1)''', '''              f"class {even[1]:.3f}; with equal shares that is the even target, 0.925 and 0.025")\n        sys.exit(2)''', 'starter: the third check exits with 2')
add(ST, '''              f"class {even[1]:.3f}; with equal shares that is the even target, 0.925 and 0.025")''', '''              f"class {even[0]:.3f}; with equal shares that is the even target, 0.925 and 0.025")''', 'starter: the third message tells the label twice')
add(ST, '    plain = target(1, TICKETS)\n', '    plain = target(1, TICKETS, SOFT)\n', 'starter: the fourth check asks with the soft share')
# (No entry makes the fourth check look at one class alone: the mistake that the check is there for, the soft share of the file in place of the one asked for, puts something on every class, so no natural version can tell.)
add(ST, '''              f"{plain[0]:.3f}; a target without a soft share is all on the label")\n        sys.exit(1)''', '''              f"{plain[0]:.3f}; a target without a soft share is all on the label")\n        sys.exit(2)''', 'starter: the fourth check exits with 2')
add(ST, '''        print(f"NOT OK: without a soft share the label gets {plain[1]:.3f} and the first class "''', '''        print(f"NOT OK: without a soft share the label gets {plain[0]:.3f} and the first class "''', 'starter: the fourth message tells the first class twice')
add(ST, 'TICKETS = [700, 200, 70, 30] ', 'TICKETS = [700, 200, 80, 20] ', 'starter: the class other has 20 tickets')
add(ST, 'SOFT = 0.1  ', 'SOFT = 0.2  ', 'starter: a soft share of a fifth in the practice file')
part(ST, MEAN, 'wanted = target(label, counts, soft)', 'wanted = target(label, counts)', 'starter: the mean is of targets without a soft share')
part(ST, MEAN, 'mean[place] += want * count / sum(counts)', 'mean[place] += want / len(counts)', 'starter: every class counts alike in the mean')
part(ST, MEAN, 'for label, count in enumerate(counts):', 'for label, count in enumerate(counts[:-1]):', 'starter: the tickets of the last class are left out of the mean')

out = pathlib.Path(sys.argv[1])
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
