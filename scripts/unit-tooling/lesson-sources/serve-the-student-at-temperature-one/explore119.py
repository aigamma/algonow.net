"""Explore: a student distilled at a temperature of 4, served at 4 (as shipped) and at 1 (the rule)."""
import math, random, statistics, time

LABELS = 3
FEATURES = 4
TRUE = [[1.9, -0.6, 0.4, -1.1], [-0.8, 1.6, -0.9, 0.5], [-0.7, -0.9, 1.3, 0.9]]

def softmax(logits, temperature=1.0):
    top = max(logits)
    weights = [math.exp((score - top) / temperature) for score in logits]
    total = sum(weights)
    return [weight / total for weight in weights]

def scores(weights, features):
    return [sum(w * x for w, x in zip(row, features)) for row in weights]

def draw(rng, count):
    rows = []
    for _ in range(count):
        features = [round(4 * rng.random() - 2, 1) for _ in range(FEATURES)]
        p = softmax(scores(TRUE, features))
        roll, gold = rng.random(), 0
        while roll > p[gold] and gold < LABELS - 1:
            roll -= p[gold]; gold += 1
        rows.append((features, gold))
    return rows

def teacher_of(rng, noise=0.25):
    return [[value + noise * (2 * rng.random() - 1) for value in row] for row in TRUE]

def distill(rows, teacher, temperature, steps=400, rate=0.5):
    """A student with one weight for each label and feature, trained on the teacher's softened distribution."""
    student = [[0.0] * FEATURES for _ in range(LABELS)]
    targets = [softmax(scores(teacher, features), temperature) for features, gold in rows]
    for step in range(steps):
        grad = [[0.0] * FEATURES for _ in range(LABELS)]
        for (features, gold), target in zip(rows, targets):
            have = softmax(scores(student, features), temperature)
            for label in range(LABELS):
                miss = (have[label] - target[label]) * temperature      # T squared times the slope, which has 1 / T
                for place in range(FEATURES):
                    grad[label][place] += miss * features[place]
        for label in range(LABELS):
            for place in range(FEATURES):
                student[label][place] -= rate * grad[label][place] / len(rows)
    return student

def ece(confidences, rights, bins=10):
    total = 0.0
    for b in range(bins):
        inside = [(c, r) for c, r in zip(confidences, rights) if min(int(c * bins), bins - 1) == b]
        if inside:
            total += len(inside) / len(confidences) * abs(statistics.mean(c for c, r in inside) - statistics.mean(r for c, r in inside))
    return total

def study(seed=11901, train=600, held=2000, temperature=4.0, least=0.9):
    rng = random.Random(seed)
    teacher = teacher_of(rng)
    rows = draw(rng, train)
    test = draw(rng, held)
    t0 = time.time()
    student = distill(rows, teacher, temperature)
    print("trained in", round(time.time() - t0, 2), "s | largest difference of a weight from the teacher:", round(max(abs(s - t - (sum(st) - sum(tt)) / LABELS * 0) for st, tt in zip(student, teacher) for s, t in zip(st, tt)), 3))
    teacher_acc = statistics.mean(1 if softmax(scores(teacher, f)).index(max(softmax(scores(teacher, f)))) == g else 0 for f, g in test)
    print("teacher accuracy", round(teacher_acc, 4))
    for name, temp in (("served at 1", 1.0), ("served at 2", 2.0), ("served at 4", temperature)):
        confs, rights, alone, alone_right = [], [], 0, 0
        gap = []
        for features, gold in test:
            p = softmax(scores(student, features), temp)
            best = p.index(max(p))
            confs.append(p[best]); rights.append(1 if best == gold else 0)
            if p[best] >= least:
                alone += 1; alone_right += best == gold
            tp = softmax(scores(teacher, features))
            gap.append(max(abs(a - b) for a, b in zip(p, tp)))
        print(f"{name}: accuracy {statistics.mean(rights):.4f}, mean confidence {statistics.mean(confs):.4f}, ECE {ece(confs, rights):.4f}, answered alone {alone} ({100 * alone / held:.1f}%), right of those {100 * alone_right / max(alone, 1):.1f}%, "
              f"largest confidence {max(confs):.3f}, mean gap to the teacher's probabilities {statistics.mean(gap):.4f}")
    # a threshold moved to the softened probabilities so that as many answer alone
    plain = sorted((softmax(scores(student, f))[softmax(scores(student, f)).index(max(softmax(scores(student, f))))] for f, g in test), reverse=True)
    target = sum(1 for c in plain if c >= least)
    soft = []
    for features, gold in test:
        p = softmax(scores(student, features), temperature)
        soft.append((max(p), p.index(max(p)) == gold, softmax(scores(student, features))))
    soft.sort(key=lambda item: -item[0])
    moved = soft[target - 1][0]
    same = sum(1 for item in soft[:target] if max(item[2]) >= least)
    print(f"threshold moved to {moved:.4f} on the softened probabilities: {target} answer alone, right {100 * statistics.mean(1 if item[1] else 0 for item in soft[:target]):.1f}%, the same tickets as with the rule: {same} of {target}")

study()
study(seed=11902)
