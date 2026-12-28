"""Explore: two models graded on questions that are written in several wordings, the first of them the team's own."""
import random, statistics

MODELS = {"A": (0.8, 0.0, 0.5), "B": (0.2, 1.4, 1.0)}   # skill, what the team's wording adds, how much a wording moves it

def world(seed, questions=400, wordings=5):
    rng = random.Random(seed)
    hard = [rng.gauss(0, 1) for _ in range(questions)]
    marks = {}
    for name, (skill, bonus, moved) in MODELS.items():
        rows = []
        for q in range(questions):
            rows.append(tuple(1 if skill + (bonus if w == 0 else 0.0) - hard[q] + moved * rng.gauss(0, 1) > 0 else 0 for w in range(wordings)))
        marks[name] = rows
    return marks

def first(rows): return sum(r[0] for r in rows) / len(rows)
def mean(rows): return sum(sum(r) for r in rows) / sum(len(r) for r in rows)
def held(rows): return sum(all(r) for r in rows) / len(rows)
def cols(rows): return [round(sum(c) / len(c), 4) for c in zip(*rows)]

for seed in (17501, 17502):
    marks = world(seed)
    for name, rows in marks.items():
        users = [r[1:] for r in rows]
        print(seed, name, 'first', round(first(rows), 4), 'all', round(mean(rows), 4), 'users only', round(mean(users), 4), 'held', round(held(rows), 4), 'held by users', round(held(users), 4), 'by wording', cols(rows),
              'depend', sum(any(r) and not all(r) for r in rows), 'never', sum(not any(r) for r in rows))
    # one wording of a user for each question, picked at random: how often is A ahead, and the spread of the difference
    rng = random.Random(seed + 7)
    diffs = []
    for draw in range(400):
        picks = [rng.randrange(1, 5) for _ in range(400)]
        a = sum(marks["A"][q][picks[q]] for q in range(400)) / 400
        b = sum(marks["B"][q][picks[q]] for q in range(400)) / 400
        diffs.append(a - b)
    print(seed, 'one user wording each: A ahead in', sum(d > 0 for d in diffs), 'of 400; mean difference', round(statistics.fmean(diffs), 4), 'sd', round(statistics.pstdev(diffs), 4), 'least', round(min(diffs), 4))
    # five times as many questions, each in the team's wording only
    big = world(seed + 100, questions=2000, wordings=1)
    print(seed, '2000 questions in the team wording: A', round(first(big["A"]), 4), 'B', round(first(big["B"]), 4))
