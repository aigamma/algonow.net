import random, sys

def world(seed, count=2000, hit0=0.85, hit_slope=0.5, right0=0.95, right_slope=0.3, blind=0.15, blind_slope=0.1):
    """Questions with a difficulty; whether the passage was retrieved; whether the answer was right."""
    rng = random.Random(seed)
    rows = []
    for _ in range(count):
        d = rng.random()
        u_hit, u_with, u_without = rng.random(), rng.random(), rng.random()
        hit = u_hit < hit0 - hit_slope * d
        with_passage = u_with < right0 - right_slope * d            # what the generator does when it has the passage
        without = u_without < blind - blind_slope * d               # and when it does not
        rows.append((d, hit, with_passage, without, u_hit, u_with))
    return rows

def split(rows):
    n = len(rows)
    hit = sum(1 for r in rows if r[1])
    right_hit = sum(1 for r in rows if r[1] and r[2])
    right_miss = sum(1 for r in rows if not r[1] and r[3])
    return n, hit, right_hit, right_miss

for label, kw in (('base', {}), ('no shared difficulty', dict(hit_slope=0.0, hit0=0.6, right_slope=0.0, right0=0.8, blind_slope=0.0, blind=0.1)), ('strong shared', dict(hit_slope=0.7, hit0=0.95, right_slope=0.6, right0=1.0))):
    rows = world(12711, **kw)
    n, hit, right_hit, right_miss = split(rows)
    overall = (right_hit + right_miss) / n
    acc_hit, acc_miss = right_hit / hit, right_miss / (n - hit)
    wrong = n - right_hit - right_miss
    wrong_retriever = (n - hit) - right_miss
    wrong_generator = hit - right_hit
    perfect_retriever_pred = acc_hit
    perfect_retriever_actual = sum(1 for r in rows if r[2]) / n          # every question gets its passage
    perfect_generator = (hit + right_miss) / n
    # a sprint on the generator: half of its mistakes with the passage are fixed
    sprint = (right_hit + (hit - right_hit) / 2 + right_miss) / n
    # a sprint on the retriever: half of the misses are found (those with the smallest draws), and the generator does what it does
    misses = sorted((r for r in rows if not r[1]), key=lambda r: r[4])
    found = misses[:len(misses) // 2]
    retriever = (right_hit + right_miss + sum(1 for r in found if r[2]) - sum(1 for r in found if r[3])) / n
    print(f"{label:22} n {n} overall {overall:.4f} hit {hit} ({hit / n:.3f}) acc|hit {acc_hit:.4f} acc|miss {acc_miss:.4f} | wrong {wrong}: retriever {wrong_retriever} generator {wrong_generator}")
    print(f"{'':22} perfect retriever: predicted {perfect_retriever_pred:.4f} actual {perfect_retriever_actual:.4f} (over by {100 * (perfect_retriever_pred - perfect_retriever_actual):.1f} points) | perfect generator {perfect_generator:.4f} | sprint on generator {sprint:.4f} (+{100 * (sprint - overall):.1f}) | sprint on retriever {retriever:.4f} (+{100 * (retriever - overall):.1f})")
    # accuracy with the passage among the questions that were missed (what the oracle run would show)
    missed = [r for r in rows if not r[1]]
    print(f"{'':22} with the passage, the missed questions would be right for {sum(1 for r in missed if r[2])} of {len(missed)} ({sum(1 for r in missed if r[2]) / len(missed):.4f}); mean difficulty hit {sum(r[0] for r in rows if r[1]) / hit:.3f} miss {sum(r[0] for r in missed) / len(missed):.3f}")
