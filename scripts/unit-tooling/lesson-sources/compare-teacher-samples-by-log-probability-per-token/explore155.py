"""A made-up world of teacher samples, to see what each way of choosing does before any lesson is written."""
import random, statistics, sys

KINDS = {"answer": (8, 30, 0.30), "stub": (2, 5, 0.45), "ramble": (15, 40, 0.80)}
SHARES = [("answer", 0.5), ("stub", 0.2), ("ramble", 0.3)]

def sample(rng, kinds=KINDS):
    draw, kind = rng.random(), None
    for name, share in SHARES:
        if draw < share:
            kind = name
            break
        draw -= share
    kind = kind or SHARES[-1][0]
    low, high, mean = kinds[kind]
    return kind, [-rng.expovariate(1 / mean) for _ in range(rng.randint(low, high))]

def total(s): return sum(s[1])
def per_token(s): return sum(s[1]) / len(s[1])

def run(seed, tickets=2000, each=4, kinds=KINDS, least=0):
    rng = random.Random(seed)
    out = {}
    world = [[sample(rng, kinds) for _ in range(each)] for _ in range(tickets)]
    for name, score in (("total", total), ("per token", per_token)):
        picks = []
        for samples in world:
            pool = [s for s in samples if len(s[1]) >= least] or samples
            picks.append((max(pool, key=score), samples))
        with_answer = [(p, s) for p, s in picks if any(x[0] == "answer" for x in s)]
        out[name] = {
            "stub": sum(p[0] == "stub" for p, s in picks), "answer": sum(p[0] == "answer" for p, s in picks), "ramble": sum(p[0] == "ramble" for p, s in picks),
            "shortest": sum(len(p[1]) == min(len(x[1]) for x in s) for p, s in picks), "mean length": round(statistics.mean(len(p[1]) for p, s in picks), 2),
            "answer when there is one": (sum(p[0] == "answer" for p, s in with_answer), len(with_answer)),
        }
    out["all"] = {"mean length": round(statistics.mean(len(x[1]) for s in world for x in s), 2), "kinds": {k: sum(x[0] == k for s in world for x in s) for k in KINDS},
                  "tickets with a stub": sum(any(x[0] == "stub" for x in s) for s in world)}
    return out

for seed in (15501, 15502):
    r = run(seed)
    print(seed, r["all"])
    for name in ("total", "per token"):
        print("   ", name, r[name])
print("with a minimum of 6 tokens:")
r = run(15501, least=6)
for name in ("total", "per token"):
    print("   ", name, r[name])
print("when a stub's tokens are as likely as an answer's:")
kinds = dict(KINDS); kinds["stub"] = (2, 5, 0.30)
r = run(15501, kinds=kinds)
for name in ("total", "per token"):
    print("   ", name, r[name])
r = run(15501, kinds=kinds, least=6)
print("   and with a minimum of 6 tokens:", r["per token"])
print("when a stub's tokens are more likely than an answer's (0.20):")
kinds["stub"] = (2, 5, 0.20)
r = run(15501, kinds=kinds)
for name in ("total", "per token"):
    print("   ", name, r[name])
r = run(15501, kinds=kinds, least=6)
print("   and with a minimum of 6 tokens:", r["per token"])
