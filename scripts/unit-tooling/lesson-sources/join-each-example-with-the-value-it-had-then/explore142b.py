"""The same world with a cut at a quarter: which tickets go to a senior agent, and how many escalations they hold."""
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
        raised = int(rng.random() * days) if rng.random() < 0.33 else None
        count = 1 + int(rng.random() * 10)
        when = sorted(int(rng.random() * days) for _ in range(count))
        for day in when:
            urgent = rng.random() < 0.35
            roll_e, roll, wait = rng.random(), rng.random(), 1 + int(rng.random() * 5)
            if not cause and raised is not None and day >= raised and history[-1][1] == "standard":
                history.append((raised, "priority"))
            helped = (not cause) and history[-1][1] == "priority"
            chance = min(0.95, lean * (2.2 if urgent else 0.5) * (0.4 if helped else 1.0))
            escalated = roll_e < chance
            tickets.append((name, day, urgent, escalated))
            if cause and escalated and history[-1][1] == "standard" and roll < raise_share and day + wait < days:
                history.append((day + wait, "priority"))
        if not cause and raised is not None and history[-1][1] == "standard":
            history.append((raised, "priority"))
        histories[name] = history
    tickets.sort(key=lambda t: (t[1], t[0]))
    return tickets, histories

def table(rows):
    cells = {}
    for tier, urgent, escalated in rows:
        yes, all_ = cells.get((tier, urgent), (0, 0))
        cells[(tier, urgent)] = (yes + (1 if escalated else 0), all_ + 1)
    return {cell: yes / all_ for cell, (yes, all_) in cells.items()}

def flagged(model, rows, cut, base):
    sent = [r for r in rows if model.get((r[0], r[1]), base) > cut]
    hit = sum(1 for r in sent if r[2])
    total = sum(1 for r in rows if r[2])
    return len(sent), hit, total

for cause in (True, False):
    for seed in (14201, 14202, 14203):
        tickets, histories = world(seed, cause=cause)
        train = [t for t in tickets if t[1] < 240]
        later = [t for t in tickets if t[1] >= 240]
        def rows(ts, how):
            return [((latest(histories[c]) if how == 'latest' else as_of(histories[c], d)), u, e) for c, d, u, e in ts]
        base = sum(1 for t in train if t[3]) / len(train)
        wrong = sum(1 for c, d, u, e in train if latest(histories[c]) != as_of(histories[c], d))
        print('cause' if cause else 'chance', seed, 'train', len(train), 'later', len(later), 'wrong tier in', wrong, 'rows')
        truth = table(rows(later, 'asof'))
        print('    later, as it was', {k: round(v, 2) for k, v in sorted(truth.items())})
        for how in ('latest', 'asof'):
            model = table(rows(train, how))
            off = flagged(model, rows(train, how), 0.25, base)
            on = flagged(model, rows(later, 'asof'), 0.25, base)
            print('   ', how, {k: round(v, 2) for k, v in sorted(model.items())}, '| same join, train: sent', off[0], 'holding', off[1], 'of', off[2], '| later: sent', on[0], 'holding', on[1], 'of', on[2])
