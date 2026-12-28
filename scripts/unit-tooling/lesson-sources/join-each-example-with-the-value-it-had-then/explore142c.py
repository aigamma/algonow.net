import bisect, sys
root = 'repo/scenarios/join-each-example-with-the-value-it-had-then/python'
sys.path.insert(0, root + '/src'); sys.path.insert(0, root + '/tests')
from as_of.solution import latest, as_of, counted
from as_of import practice_answer
from lesson_support import RUN, world, two_parts, halves, day_of

def rows(tickets, histories, how):
    out = []
    for ticket, customer, day, urgent, escalated in tickets:
        history = two_parts(histories[customer])
        tier = latest(history) if how == 'latest' else as_of(history, day)
        out.append((ticket, (tier, urgent), escalated))
    return out

def rates(rows_):
    return {cell: yes / total for cell, (yes, total) in counted(rows_).items()}

def sent(model, rows_, base):
    chosen = [row for row in rows_ if model.get(row[1], base) > RUN['risk']]
    return [len(chosen), sum(1 for row in chosen if row[2]), sum(1 for row in rows_ if row[2])]

for cause in (True, False):
    tickets, histories = world(RUN['seed'], cause)
    train, later = halves(tickets)
    base = sum(1 for t in train if t[4]) / len(train)
    shipped, ruled = rows(train, histories, 'latest'), rows(train, histories, 'asof')
    other = [a[0] for a, b in zip(shipped, ruled) if a[1] != b[1]]
    unknown = [b[0] for b in ruled if b[1][0] is None]
    print('cause' if cause else 'chance', 'tickets', len(tickets), 'train', len(train), 'later', len(later), 'base', round(base, 3), 'another tier then', len(other), 'not known', len(unknown),
          'customers raised', sum(1 for h in histories.values() if len(h) > 1), 'records that begin late', sum(1 for h in histories.values() if h[0][0] != day_of(0)))
    old = [t for t in train if t[2] < day_of(80)]; new = [t for t in train if t[2] >= day_of(160)]
    for name, part in (('first 80 days', old), ('last 80 days', new)):
        a, b = rows(part, histories, 'latest'), rows(part, histories, 'asof')
        print('   ', name, len(part), 'another tier then', sum(1 for x, y in zip(a, b) if x[1] != y[1]))
    truth = rates(rows(later, histories, 'asof'))
    print('    later as it was', {str(k): round(v, 2) for k, v in sorted(truth.items(), key=str)})
    for how, rws in (('latest', shipped), ('asof', ruled)):
        model = rates(rws)
        print('   ', how, {str(k): round(v, 2) for k, v in sorted(model.items(), key=str)}, '| same join on the training days', sent(model, rws, base), '| later', sent(model, rows(later, histories, 'asof'), base))
    # the pitfall of an index of -1 with bisect
    wrap = 0
    for ticket, customer, day, urgent, escalated in train:
        history = two_parts(histories[customer])
        days = [d for d, tier in history]
        place = bisect.bisect_right(days, day) - 1
        tier = history[place][1]
        if tier != as_of(history, day):
            wrap += 1
    print('    bisect with no check for -1: rows with another tier than as_of:', wrap)
    # snapshots
    for every in (1, 7, 30):
        stale = future = 0
        for ticket, customer, day, urgent, escalated in train:
            history = two_parts(histories[customer])
            number = (__import__('datetime').date.fromisoformat(day) - __import__('datetime').date(2026, 1, 1)).days
            snap = day_of(number - number % every)
            if as_of(history, snap) != as_of(history, day):
                stale += 1
        print('    snapshots every', every, 'days: stale rows', stale)
    # what was on record against what was in force
    diff = sum(1 for ticket, customer, day, urgent, escalated in train if practice_answer.on_record(list(histories[customer]), day) != practice_answer.in_force(list(histories[customer]), day))
    print('    on record differs from in force for', diff, 'training tickets')
