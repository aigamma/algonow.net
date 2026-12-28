import math, random, statistics
from explore151 import z_of

normal = statistics.NormalDist()
looks = 10
equal = [normal.inv_cdf(1 - 0.05 / (2 * looks))] * looks
total = looks * (looks + 1) / 2
growing = [normal.inv_cdf(1 - 0.05 * number / total / 2) for number in range(1, looks + 1)]
print("equal", [round(b, 3) for b in equal][:2], "growing", [round(b, 3) for b in growing], "sum of chances", sum(2 * (1 - normal.cdf(b)) for b in growing))
plans = {"1.96 at every look": [1.96] * looks, "equal shares": equal, "growing shares": growing, "2.555": [2.555] * looks, "last look alone": [float("inf")] * (looks - 1) + [1.96]}
for label, (pa, pb) in (("no difference", (0.70, 0.70)), ("B better by 5 points", (0.70, 0.75)), ("B better by 10 points", (0.70, 0.80))):
    rng = random.Random(15101)
    out = {name: [0, 0, 0] for name in plans}
    for _ in range(2000):
        only_a = only_b = 0
        zs = []
        for ticket in range(1, 501):
            a = rng.random() < pa
            b = rng.random() < pb
            only_a += 1 if a and not b else 0
            only_b += 1 if b and not a else 0
            if ticket % 50 == 0:
                zs.append(z_of(only_a, only_b))
        for name, bounds in plans.items():
            used = 500
            for place, (z, bound) in enumerate(zip(zs, bounds), start=1):
                if abs(z) >= bound:
                    out[name][0] += 1
                    out[name][1] += 1 if z > 0 else 0
                    used = place * 50
                    break
            out[name][2] += used
    print(label, {name: (v[0], v[1], round(v[2] / 2000)) for name, v in out.items()})
