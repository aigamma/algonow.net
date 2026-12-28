"""Exploration for lesson 108: does a decay by age help, and what does it cost, in a seeded world?"""
import random

def world(seed=10801, count=2000, changing=0.6):
    """Questions as (kind, chunks, right): a chunk is (name, age in days, age since its last review or None, match)."""
    rng = random.Random(seed)
    between = lambda low, high: low + (high - low) * rng.random()
    out = []
    for number in range(count):
        chunks = []
        if rng.random() < changing:
            notes = 1 + int(rng.random() * 4)
            age = between(1, 700)
            for place in range(notes):
                chunks.append((f"note {place}", int(age), None, round(between(0.70, 0.90), 3)))
                age += between(100, 600)
            right = "note 0"
            chunks.append(("guide", int(between(600, 1800)), None, round(between(0.45, 0.70), 3)))
            for place in range(2):
                chunks.append((f"other {place}", int(between(1, 120)), None, round(between(0.30, 0.60), 3)))
            kind = "changing"
        else:
            reviewed = int(between(1, 365)) if rng.random() < 0.6 else None
            chunks.append(("guide", int(between(400, 1800)), reviewed, round(between(0.75, 0.95), 3)))
            right = "guide"
            for place in range(2 + int(rng.random() * 2)):
                chunks.append((f"other {place}", int(between(1, 700)), None, round(between(0.35, 0.70), 3)))
            kind = "evergreen"
        order = list(range(len(chunks)))
        for place in range(len(order) - 1, 0, -1):          # a seeded shuffle with random() alone
            other = int(rng.random() * (place + 1))
            order[place], order[other] = order[other], order[place]
        out.append((kind, [chunks[place] for place in order], right))
    return out

def weight(age, half_life, floor):
    return max(floor, 0.5 ** (max(0, age) / half_life))

def first(chunks, key):
    return max(chunks, key=key)[0]

def score(questions, key):
    hits = {"changing": 0, "evergreen": 0}
    for kind, chunks, right in questions:
        hits[kind] += first(chunks, key) == right
    return hits

if __name__ == "__main__":
    Q = world()
    kinds = {"changing": sum(1 for k, c, r in Q if k == "changing"), "evergreen": sum(1 for k, c, r in Q if k == "evergreen")}
    print(kinds, 'changing with more than one note:', sum(1 for k, c, r in Q if k == "changing" and sum(1 for x in c if x[0].startswith("note")) > 1))
    print('as shipped', score(Q, lambda c: c[3]))
    for half_life in (90, 180, 365, 730):
        for floor in (0.0, 0.25, 0.5):
            hits = score(Q, lambda c: c[3] * weight(c[1], half_life, floor))
            print(f'half-life {half_life:>4} floor {floor:<4} {hits} total {sum(hits.values())}')
    hits = score(Q, lambda c: c[3] * weight(c[1] if c[2] is None else c[2], 365, 0.25)); print('reviewed, 365/0.25', hits, sum(hits.values()))
    def cutoff(chunks):
        young = [c for c in chunks if c[1] <= 365] or chunks
        return max(young, key=lambda c: c[3])[0]
    hits = {"changing": 0, "evergreen": 0}
    for kind, chunks, right in Q: hits[kind] += cutoff(chunks) == right
    print('only pages of the last year', hits, sum(hits.values()))
    def tiebreak(chunks, margin=0.1):
        best = max(c[3] for c in chunks)
        near = [c for c in chunks if c[3] >= best - margin]
        return min(near, key=lambda c: c[1])[0]
    for margin in (0.05, 0.1, 0.2):
        hits = {"changing": 0, "evergreen": 0}
        for kind, chunks, right in Q: hits[kind] += tiebreak(chunks, margin) == right
        print(f'the newest among those within {margin} of the best match', hits, sum(hits.values()))
