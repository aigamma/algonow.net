import math, random, sys

def world(seed, count=3000, slots=4, load=0.95, leave=0.3, patience=400.0):
    rng = random.Random(seed)
    rate = load * slots / 160.0
    now, out = 0.0, []
    for _ in range(count):
        now += -math.log(1.0 - rng.random()) / rate
        length = 40 + int(360 * rng.random() ** 2)
        stay = rng.random() * patience if rng.random() < leave else float('inf')
        out.append((now, length, stay))
    return out

def run(requests, slots=4, every=None, before=True):
    """every None: as shipped. Returns totals."""
    free = [0.0] * slots
    generated = read = gone_first = full = 0
    waits = []
    for arrival, length, stay in requests:
        slot = min(range(slots), key=lambda s: free[s])
        start = max(arrival, free[slot])
        leaves = arrival + stay
        there = leaves > start
        can_read = length if leaves >= start + length else max(0, int(leaves - start))
        if every is None:
            made = length
        else:
            made = 0
            while made < length:
                if made % every == 0 and (before or made > 0) and start + made >= leaves:
                    break
                made += 1
        generated += made
        read += min(can_read, made)
        free[slot] = start + made
        waits.append((start - arrival, there))
        gone_first += not there
        full += can_read == length
    present = sorted(w for w, there in waits if there)
    allw = sorted(w for w, there in waits)
    return {'generated': generated, 'read': read, 'wasted': generated - read, 'share': round((generated - read) / generated, 4), 'mean wait': round(sum(allw) / len(allw), 1),
            'p95 wait': round(allw[int(0.95 * len(allw))], 1), 'gone before the first token': gone_first, 'got the whole answer': full}

for label, kw in (('load 0.95', {}), ('load 0.8', dict(load=0.8)), ('load 1.05', dict(load=1.05)), ('nobody leaves', dict(leave=0.0)), ('half leave', dict(leave=0.5))):
    reqs = world(12801, **kw)
    print('==', label, 'requests', len(reqs), 'tokens asked', sum(l for a, l, s in reqs))
    print('   as shipped      ', run(reqs))
    for every in (1, 8, 32):
        print(f'   check every {every:<3}', run(reqs, every=every))
    print('   every 8, not before the first', run(reqs, every=8, before=False))
