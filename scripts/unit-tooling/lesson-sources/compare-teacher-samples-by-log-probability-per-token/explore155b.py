"""The second made-up world: a stub's tokens are as likely as an answer's, and some answers are short."""
import random, statistics

def world(seed, tickets=2000, each=4, kinds=None, shares=(("answer", 0.5), ("stub", 0.2), ("ramble", 0.3))):
    kinds = kinds or {"answer": (4, 30, 0.30), "stub": (2, 6, 0.30), "ramble": (15, 40, 0.80)}
    rng = random.Random(seed)
    out = []
    for _ in range(tickets):
        samples = []
        for _ in range(each):
            draw, kind = rng.random(), shares[-1][0]
            for name, share in shares:
                if draw < share:
                    kind = name
                    break
                draw -= share
            low, high, mean = kinds[kind]
            samples.append((kind, [-rng.expovariate(1 / mean) for _ in range(rng.randint(low, high))]))
        out.append(samples)
    return out

def total(s): return sum(s[1])
def per_token(s): return sum(s[1]) / len(s[1])
def penalized(alpha):
    return lambda s: sum(s[1]) / len(s[1]) ** alpha

def told(tickets, score, least=0):
    picks = []
    for samples in tickets:
        pool = [s for s in samples if len(s[1]) >= least] or samples
        picks.append((max(pool, key=score), samples))
    with_answer = [(p, s) for p, s in picks if any(x[0] == "answer" for x in s)]
    return {"stub": sum(p[0] == "stub" for p, s in picks), "answer": sum(p[0] == "answer" for p, s in picks), "ramble": sum(p[0] == "ramble" for p, s in picks),
            "shortest": sum(len(p[1]) == min(len(x[1]) for x in s) for p, s in picks), "mean length": round(statistics.mean(len(p[1]) for p, s in picks), 2),
            "answer when one": (sum(p[0] == "answer" for p, s in with_answer), len(with_answer))}

for seed in (15501, 15502):
    w = world(seed)
    print(seed, "mean length of all", round(statistics.mean(len(x[1]) for s in w for x in s), 2), "tickets with a stub", sum(any(x[0] == "stub" for x in s) for s in w),
          "kinds", {k: sum(x[0] == k for s in w for x in s) for k in ("answer", "stub", "ramble")})
    print("   total     ", told(w, total))
    print("   per token ", told(w, per_token))
    for least in (3, 4, 5, 6, 7, 8):
        print("   per token, at least", least, told(w, per_token, least))
    for alpha in (0.5, 0.8, 1.2, 1.5, 2.0):
        print("   alpha", alpha, told(w, penalized(alpha)))
    # how often does a sample of a few tokens have the highest mean of its ticket, against its share of the samples?
    short = sum(len(x[1]) <= 6 for s in w for x in s)
    won = sum(len(max(s, key=per_token)[1]) <= 6 for s in w)
    print("   samples of at most 6 tokens:", short, "of", 4 * len(w), "; they have the highest mean in", won, "of", len(w), "tickets")
print("stub tokens less likely (0.45):", told(world(15501, kinds={"answer": (4, 30, 0.30), "stub": (2, 6, 0.45), "ramble": (15, 40, 0.80)}), per_token))
print("stub tokens more likely (0.20):", told(world(15501, kinds={"answer": (4, 30, 0.30), "stub": (2, 6, 0.20), "ramble": (15, 40, 0.80)}), per_token))
print("eight samples a ticket:", told(world(15501, each=8), total), told(world(15501, each=8), per_token))
