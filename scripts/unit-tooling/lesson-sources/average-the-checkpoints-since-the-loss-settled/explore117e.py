import random
from explore117d import *
held = draw(random.Random(11799), 1500)
tally = {}
def bump(name, yes):
    tally[name] = tally.get(name, 0) + (1 if yes else 0)
cands = []
for seed in range(11700, 11800):
    saved = run(seed)
    shown = [[round(a, 2), round(b, 2)] for a, b in saved]
    hl = [loss(w, held) for w in shown]
    h_all, h_last = loss(average(shown), held), hl[-1]
    h_first = settled(hl, WITHIN)
    h_mean_own = loss(average(shown[h_first:]), held)
    bump("held: all > last + .03", h_all > h_last + 0.03)
    bump("held: own mean < last - .015", h_mean_own < h_last - 0.015)
    bump("held: own mean < best", h_mean_own < min(hl))
    bump("held: settle in 3..5", 2 <= h_first <= 4)
    good_run = h_all > h_last + 0.03 and h_mean_own < h_last - 0.015 and h_mean_own < min(hl) and 2 <= h_first <= 4
    bump("held: all four", good_run)
    if not good_run:
        continue
    for vseed in range(1, 200):
        rows = draw(random.Random(117000 + vseed), 16)
        vl = [loss(w, rows) for w in shown]
        first = settled(vl, WITHIN)
        mean = average(shown[first:])
        v_all, v_last, v_mean, v_best = loss(average(shown), rows), vl[-1], loss(mean, rows), min(vl)
        h_mean = loss(mean, held)
        if (first == h_first and v_all > v_last + 0.03 and v_mean < v_best - 0.003 and v_mean < v_last - 0.015 and h_mean < min(hl) and 6 <= sum(r[2] for r in rows) <= 10):
            cands.append((seed, vseed, first, v_last, v_all, v_mean, v_best, vl.index(v_best), h_last, h_all, h_mean, min(hl), hl.index(min(hl)), vl, shown))
for k, v in tally.items(): print(k, v)
print("candidates", len(cands), "over runs", sorted({c[0] for c in cands}))
for c in cands[:14]:
    seed, vseed, first, v_last, v_all, v_mean, v_best, vb, h_last, h_all, h_mean, h_best, hb, vl, shown = c
    print(f"run {seed} rows {vseed}: settled at {first + 1}, last {v_last:.3f}, all {v_all:.3f}, mean {v_mean:.3f}, best {v_best:.3f} at {vb + 1} | held: last {h_last:.3f} all {h_all:.3f} mean {h_mean:.3f} best {h_best:.3f} at {hb + 1}")
    print("    ", " ".join(f"{v:.3f}" for v in vl))
    print("    ", shown)
