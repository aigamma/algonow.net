"""Explore the table of the lesson: twenty prompts, the chance of each by its margin, and the pick of a seed."""
import random
PROMPTS = [  # id, the margin of the student, whether the student agrees with the teacher
    (1, 0.03, False), (2, 0.08, False), (3, 0.12, True), (4, 0.17, False),
    (5, 0.22, True), (6, 0.27, False), (7, 0.31, True), (8, 0.36, True), (9, 0.42, False), (10, 0.47, True),
    (11, 0.52, True), (12, 0.58, True), (13, 0.63, True), (14, 0.67, True), (15, 0.72, False), (16, 0.76, True), (17, 0.81, True), (18, 0.86, True), (19, 0.91, True), (20, 0.96, True),
]
def chance_of(margin):
    if margin < 0.2:
        return 1.0
    if margin < 0.5:
        return 0.5
    return 0.25
truth = sum(agrees for number, margin, agrees in PROMPTS)
print("truth", truth, "of", len(PROMPTS))
for seed in range(1, 13):
    rng = random.Random(seed)
    labeled = []
    for number, margin, agrees in PROMPTS:
        chance = chance_of(margin)
        if rng.random() < chance:
            labeled.append((number, margin, chance, agrees))
    naive = sum(a for n, m, c, a in labeled) / len(labeled)
    total = sum(1 / c for n, m, c, a in labeled)
    agreed = sum(1 / c for n, m, c, a in labeled if a)
    eff = total ** 2 / sum((1 / c) ** 2 for n, m, c, a in labeled)
    print(seed, [n for n, m, c, a in labeled], f"naive {sum(a for n, m, c, a in labeled)}/{len(labeled)} = {naive:.3f}  weighted {agreed:.0f}/{total:.0f} = {agreed / total:.3f}  effective {eff:.2f}")
