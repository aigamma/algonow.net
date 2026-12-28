"""A seeded world for the as-of join: tickets, a tier that support raises after an escalation, and a rate table."""
import random

def as_of(history, day):
    value = None
    for changed, tier in history:
        if changed > day:
            break
        value = tier
    return value

def latest(history):
    return history[-1][1]

def world(seed, customers=600, days=360, raise_share=0.8, cause=True):
    rng = random.Random(seed)
    tickets, histories = [], {}
    for c in range(customers):
        name = f"c{c:03d}"
        lean = 0.04 + 0.5 * rng.random() ** 2
        history = [(0, "standard")]
        count = 1 + int(rng.random() * 10)
        when = sorted(int(rng.random() * days) for _ in range(count))
        for day in when:
            urgent = rng.random() < 0.35
            chance = min(0.95, lean * (2.2 if urgent else 0.5))
            escalated = rng.random() < chance
            roll, wait = rng.random(), 1 + int(rng.random() * 5)
            tickets.append((name, day, urgent, escalated))
            if cause and escalated and history[-1][1] == "standard" and roll < raise_share and day + wait < days:
                history.append((day + wait, "priority"))
        if not cause:
            # a change that has nothing to do with the tickets: one customer in three is raised on a random day
            if rng.random() < 0.33:
                history.append((int(rng.random() * days), "priority"))
        histories[name] = history
    tickets.sort(key=lambda t: (t[1], t[0]))
    return tickets, histories

def table(rows):
    cells = {}
    for tier, urgent, escalated in rows:
        yes, all_ = cells.get((tier, urgent), (0, 0))
        cells[(tier, urgent)] = (yes + (1 if escalated else 0), all_ + 1)
    return {cell: yes / all_ for cell, (yes, all_) in cells.items()}, cells

def right(model, rows, base):
    good = 0
    for tier, urgent, escalated in rows:
        said = model.get((tier, urgent), base) > 0.5
        good += 1 if said == escalated else 0
    return good / len(rows)

for cause in (True, False):
    for seed in (14201, 14202, 14203):
        tickets, histories = world(seed, cause=cause)
        train = [t for t in tickets if t[1] < 240]
        later = [t for t in tickets if t[1] >= 240]
        rng = random.Random(seed + 1)
        held = set(i for i in range(len(train)) if rng.random() < 0.2)
        def rows(ts, how):
            return [((latest(histories[c]) if how == 'latest' else as_of(histories[c], d)), u, e) for c, d, u, e in ts]
        base = sum(1 for t in train if t[3]) / len(train)
        out = []
        for how in ('latest', 'asof'):
            all_rows = rows(train, how)
            fit = [r for i, r in enumerate(all_rows) if i not in held]
            test = [r for i, r in enumerate(all_rows) if i in held]
            model, cells = table(fit)
            off = right(model, test, base)
            on = right(model, rows(later, 'asof'), base)
            out.append((how, round(off, 3), round(on, 3), {k: round(v, 2) for k, v in sorted(model.items())}))
        wrong = sum(1 for c, d, u, e in train if latest(histories[c]) != as_of(histories[c], d))
        allno = sum(1 for t in later if not t[3]) / len(later)
        print('cause' if cause else 'chance', seed, 'tickets', len(tickets), 'train', len(train), 'later', len(later), 'base rate', round(base, 3), 'rows with a tier the customer did not have then', wrong, 'always-no online', round(allno, 3))
        for o in out:
            print('   ', o)
