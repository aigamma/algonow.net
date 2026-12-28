"""Find a small file of games for the lesson: four prompts, the fourth joins late; Elo names another first place for the file and for the file turned around."""
import math, random
from explore115 import elo, fit, order_of

TRUE = {"plain": 1.0, "steps": 1.4, "brief": 0.5, "strict": 1.8}
NAMES = list(TRUE)
found = []
for seed in range(1, 4000):
    rng = random.Random(seed)
    games = []
    for g in range(40):
        usable = NAMES if g >= 22 else NAMES[:3]
        first = usable[int(rng.random() * len(usable))]
        second = first
        while second == first:
            second = usable[int(rng.random() * len(usable))]
        if rng.random() < TRUE[first] / (TRUE[first] + TRUE[second]):
            games.append((first, second))
        else:
            games.append((second, first))
    wins = {n: sum(1 for w, l in games if w == n) for n in NAMES}
    losses = {n: sum(1 for w, l in games if l == n) for n in NAMES}
    if min(wins.values()) == 0 or min(losses.values()) == 0:
        continue
    forward, backward = elo(games), elo(games[::-1])
    strengths, rounds = fit(games)
    of, ob, os = order_of(forward), order_of(backward), order_of(strengths)
    if os != ["strict", "steps", "plain", "brief"]:
        continue
    if of[0] == ob[0] or os[0] not in (of[0], ob[0]):
        continue
    values = sorted(strengths.values())
    gaps = min(b - a for a, b in zip(values, values[1:]))
    egap = min(abs(forward[a] - forward[b]) for a in NAMES for b in NAMES if a < b)
    bgap = min(abs(backward[a] - backward[b]) for a in NAMES for b in NAMES if a < b)
    if gaps < 0.12 or egap < 6 or bgap < 6:
        continue
    found.append((seed, of, ob, {n: round(forward[n]) for n in NAMES}, {n: round(backward[n]) for n in NAMES}, {n: round(strengths[n], 3) for n in NAMES}, wins, losses, rounds))
print(len(found), "candidates")
for row in found[:12]:
    print(row)
