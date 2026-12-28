"""The near-tie rule against a decay by age and other rivals, in the seeded world of explore108."""
from explore108 import world, weight

def next_one(left, margin, when):
    by_match = sorted(left, key=lambda c: c[3], reverse=True)
    top = by_match[0][3]
    pick = by_match[0]
    for chunk in by_match[1:]:
        if round(top - chunk[3], 9) <= margin and when(chunk) < when(pick):     # a smaller age is a newer page
            pick = chunk
    return pick

def ranked(found, margin, when):
    left = list(found); out = []
    while left:
        pick = next_one(left, margin, when)
        out.append(pick); left.remove(pick)
    return out

age = lambda c: c[1]
counted = lambda c: c[1] if c[2] is None else min(c[1], c[2])

def tally(questions, order):
    hits = {"changing": [0, 0], "evergreen": [0, 0]}
    for kind, chunks, right in questions:
        names = [c[0] for c in order(chunks)]
        hits[kind][0] += names[0] == right
        hits[kind][1] += right in names[:2]
    return hits

if __name__ == "__main__":
    Q = world()
    show = lambda name, h: print(f"{name:<58} first: changing {h['changing'][0]:>4} evergreen {h['evergreen'][0]:>4} total {h['changing'][0] + h['evergreen'][0]:>4} | in the first two: {h['changing'][1] + h['evergreen'][1]:>4}")
    show('as shipped: by match', tally(Q, lambda ch: sorted(ch, key=lambda c: c[3], reverse=True)))
    for margin in (0.02, 0.05, 0.1, 0.15, 0.2, 0.3):
        show(f'near ties within {margin}: the newest', tally(Q, lambda ch: ranked(ch, margin, age)))
    for margin in (0.05, 0.1, 0.2):
        show(f'near ties within {margin}, a review counts', tally(Q, lambda ch: ranked(ch, margin, counted)))
    for half_life, floor in ((365, 0.25), (730, 0.5), (90, 0.5), (1460, 0.5), (1460, 0.0)):
        show(f'decay: half-life {half_life}, floor {floor}', tally(Q, lambda ch: sorted(ch, key=lambda c: c[3] * weight(c[1], half_life, floor), reverse=True)))
    for width in (0.05, 0.1):
        show(f'buckets of {width}: by bucket, then by date', tally(Q, lambda ch: sorted(ch, key=lambda c: (int(c[3] / width), -c[1]), reverse=True)))
    def cutoff(ch):
        young = [c for c in ch if c[1] <= 365] or ch
        return sorted(young, key=lambda c: c[3], reverse=True)
    show('only pages of the last year', tally(Q, cutoff))
    # how often is the old note first as shipped, among changing questions with more than one note?
    multi = [(k, c, r) for k, c, r in Q if k == "changing" and sum(1 for x in c if x[0].startswith("note")) > 1]
    stale = sum(1 for k, c, r in multi if max(c, key=lambda x: x[3])[0].startswith("note") and max(c, key=lambda x: x[3])[0] != r)
    print(len(multi), 'changing questions with an older note; as shipped an outdated note is first in', stale)
    for margin in (0.05, 0.1, 0.2):
        print(' margin', margin, 'an outdated note first in', sum(1 for k, c, r in multi if ranked(c, margin, age)[0][0] != r and ranked(c, margin, age)[0][0].startswith("note")))
