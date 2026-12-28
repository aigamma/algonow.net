"""Search for the world of the lesson: fixed difficulty, a seed in which one run and the mean of the parts disagree."""
import sys
from explore107 import world, train, right

def tie(value_times):          # value in right answers; is value / 10 on a rounding edge at one decimal?
    return abs((value_times % 1) - 0.5) < 1e-9

def look(seed, bought=3200, team_gold=1000, truth_gold=5000, **kw):
    pool, gold, vocabulary = world(seed, pool=bought * 2, gold=team_gold + truth_gold, **kw)
    team, truth = gold[:team_gold], gold[team_gold:]
    have = pool[:bought]
    score = lambda examples, g: right(train(examples, vocabulary), g)
    runs = {}
    for parts in (8, 4, 2, 1):
        size = bought // parts
        runs[size] = [score(have[start:start + size], team) for start in range(0, bought, size)]
    sizes = sorted(runs)
    mean = lambda v: sum(v) / len(v)
    means = [mean(runs[s]) for s in sizes]
    gains = [b - a for a, b in zip(means, means[1:])]
    shipped = runs[sizes[-1]][0] - runs[sizes[-2]][0]
    true_next = (score(pool, truth) - score(have, truth)) / truth_gold * 1000
    true_last = (score(have, truth) - (score(have[:bought // 2], truth) + score(have[bought // 2:], truth)) / 2) / truth_gold * 1000
    ties = any(tie(m) for m in means) or any(tie(g) for g in gains)
    return runs, means, gains, shipped, true_last, true_next, ties

if __name__ == "__main__":
    signal = float(sys.argv[1]); bar = 10
    for seed in range(10701, 10701 + int(sys.argv[2])):
        runs, means, gains, shipped, true_last, true_next, ties = look(seed, signal=signal)
        differ = (shipped >= bar) != (gains[-1] >= bar)
        mark = "DIFFER" if differ else "      "
        if differ or len(sys.argv) > 3:
            print(seed, mark, "ties" if ties else "    ", "means", " ".join(f"{m / 10:.2f}" for m in means), "| gains", " ".join(f"{g / 10:+.2f}" for g in gains), f"| shipped {shipped / 10:+.1f} | true last {true_last / 10:+.2f} next {true_next / 10:+.2f}", "| halves", runs[1600])
