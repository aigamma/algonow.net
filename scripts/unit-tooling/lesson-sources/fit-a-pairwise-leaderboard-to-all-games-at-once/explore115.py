"""Elo game by game in file order, against strengths fit to all games at once: how much does the order of the games matter?"""
import math, random


def elo(games, k=32.0, start=1000.0):
    ratings = {}
    for winner, loser in games:
        ratings.setdefault(winner, start)
        ratings.setdefault(loser, start)
        expected = 1.0 / (1.0 + 10 ** ((ratings[loser] - ratings[winner]) / 400.0))
        ratings[winner] += k * (1.0 - expected)
        ratings[loser] -= k * (1.0 - expected)
    return ratings


def fit(games, rounds=10000, small=1e-10):
    names = sorted({name for game in games for name in game})
    wins = {name: 0 for name in names}
    met = {}
    for winner, loser in games:
        wins[winner] += 1
        pair = (min(winner, loser), max(winner, loser))
        met[pair] = met.get(pair, 0) + 1
    strength = {name: 1.0 for name in names}
    for count in range(rounds):
        new = {}
        for name in names:
            bottom = 0.0
            for other in names:
                if other != name:
                    pair = (min(name, other), max(name, other))
                    bottom += met.get(pair, 0) / (strength[name] + strength[other])
            new[name] = wins[name] / bottom if bottom else strength[name]
        mean_log = sum(math.log(v) for v in new.values() if v > 0) / len([v for v in new.values() if v > 0])
        scale = math.exp(mean_log)
        new = {name: v / scale for name, v in new.items()}
        change = max(abs(new[name] - strength[name]) for name in names)
        strength = new
        if change < small:
            break
    return strength, count + 1


def order_of(values):
    return sorted(values, key=lambda name: (-values[name], name))


def world(seed, models=6, games=300, late=True):
    rng = random.Random(seed)
    true = {f"m{n}": 10 ** ((models / 2 - n) * 0.15 + (rng.random() - 0.5) * 0.1) for n in range(models)}
    names = list(true)
    out = []
    for g in range(games):
        usable = names if not late or g >= games * 0.7 else names[:-1]       # the last model joins for the last 30 percent
        first = usable[int(rng.random() * len(usable))]
        second = first
        while second == first:
            second = usable[int(rng.random() * len(usable))]
        if rng.random() < true[first] / (true[first] + true[second]):
            out.append((first, second))
        else:
            out.append((second, first))
    return true, out, rng


def wrong_pairs(order, truth):
    names = list(truth)
    bad = 0
    for i, a in enumerate(names):
        for b in names[i + 1:]:
            if (truth[a] > truth[b]) != (order.index(a) < order.index(b)):
                bad += 1
    return bad


stats = {"elo file": 0, "elo reversed": 0, "fit": 0, "elo mean of 100 orders": 0, "win rate": 0, "elo k8": 0, "orders differ": 0, "top differs": 0}
spread = []
for seed in range(40000, 40040):
    true, games, rng = world(seed)
    forward = elo(games)
    backward = elo(games[::-1])
    strengths, rounds = fit(games)
    stats["elo file"] += wrong_pairs(order_of(forward), true)
    stats["elo reversed"] += wrong_pairs(order_of(backward), true)
    stats["fit"] += wrong_pairs(order_of(strengths), true)
    stats["orders differ"] += order_of(forward) != order_of(backward)
    stats["top differs"] += order_of(forward)[0] != order_of(backward)[0]
    total = {name: 0.0 for name in true}
    ratings_by_shuffle = {name: [] for name in true}
    for _ in range(100):
        shuffled = list(games)
        for place in range(len(shuffled) - 1, 0, -1):
            other = int(rng.random() * (place + 1))
            shuffled[place], shuffled[other] = shuffled[other], shuffled[place]
        got = elo(shuffled)
        for name in true:
            total[name] += got[name]
            ratings_by_shuffle[name].append(got[name])
    stats["elo mean of 100 orders"] += wrong_pairs(order_of(total), true)
    spread.append(max(max(v) - min(v) for v in ratings_by_shuffle.values()))
    played = {name: 0 for name in true}
    won = {name: 0 for name in true}
    for w, l in games:
        played[w] += 1; played[l] += 1; won[w] += 1
    stats["win rate"] += wrong_pairs(order_of({name: won[name] / played[name] for name in true}), true)
    stats["elo k8"] += wrong_pairs(order_of(elo(games, k=8.0)), true)
print("40 worlds of 6 models and 300 games (15 pairs each): pairs in the wrong order, summed:", stats)
print("largest spread of one model's Elo over 100 orders: mean", round(sum(spread) / len(spread), 1), "max", round(max(spread), 1))
true, games, rng = world(40000)
print("one world: truth", order_of(true), "| elo", order_of(elo(games)), "| reversed", order_of(elo(games[::-1])), "| fit", order_of(fit(games)[0]), "rounds", fit(games)[1])
