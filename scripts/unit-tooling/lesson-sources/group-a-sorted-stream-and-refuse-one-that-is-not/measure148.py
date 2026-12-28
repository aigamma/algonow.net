"""Run from the lesson's python directory: the numbers of the seeded day, before they are pinned."""
import random, sys
sys.path.insert(0, 'src'); sys.path.insert(0, 'tests')
import lesson_support as ls
from sorted_groups.solution import groups, groups_as_shipped, used
from sorted_groups import practice_answer, starter


def stopped(stream):
    try:
        groups(stream)
        return ""
    except ValueError as error:
        return str(error)


for seed in (ls.RUN["seed"], ls.RUN["seed"] + 1):
    files, chained, truth = ls.files(seed), ls.chained(seed), ls.truth(seed)
    spread = {}
    for at, records in enumerate(files):
        for customer, tokens in records:
            spread.setdefault(customer, set()).add(at)
    shipped = groups_as_shipped(chained)
    table = dict(shipped)
    print(f"seed {seed}: records {len(chained)}, customers {len(truth)}, files {[len(records) for records in files]}, used {used(chained)}, in one file {sum(1 for where in spread.values() if len(where) == 1)}, in several {sum(1 for where in spread.values() if len(where) > 1)}")
    wrong = [customer for customer in truth if table[customer] != truth[customer]]
    print(f"   as shipped: totals written {len(shipped)}, customers in the table {len(table)}, wrong {len(wrong)}, billed {sum(table.values())}, share {100 * sum(table.values()) / used(chained):.1f}; every wrong one is in several files: {all(len(spread[customer]) > 1 for customer in wrong)}; too low {sum(1 for customer in wrong if table[customer] < truth[customer])}")
    print("   rule:", stopped(chained))
    merged = practice_answer.read(practice_answer.read(list(files[0]), list(files[1])), practice_answer.read(list(files[2]), list(files[3])))
    ruled = groups(merged)
    print(f"   merged with the practice answer: {len(merged)} records, stopped: {stopped(merged)!r}, totals {len(ruled)}, all right {dict(ruled) == truth}, billed {sum(total for customer, total in ruled)}")
    print(f"   read as the practice file ships: {stopped(starter.read(list(files[0]), list(files[1])))!r}")
    one = list(merged)
    moved = one.pop(len(one) // 2)
    one.append(moved)
    plain = dict(groups_as_shipped(one))
    bad = [customer for customer in truth if plain[customer] != truth[customer]]
    print(f"   one record moved to the end: as shipped wrong {bad}, billed {plain[moved[0]]} of {truth[moved[0]]}; rule: {stopped(one)}")
    rng = random.Random(seed + 7)
    mixed = list(merged)
    for place in range(len(mixed) - 1, 0, -1):
        other = int(rng.random() * (place + 1))
        mixed[place], mixed[other] = mixed[other], mixed[place]
    plain = dict(groups_as_shipped(mixed))
    print(f"   in no order: as shipped wrong {sum(1 for customer in truth if plain[customer] != truth[customer])}, billed {sum(plain.values())}; rule: {stopped(mixed)}")
    turned = sorted(merged, key=lambda record: record[0][::-1])
    print(f"   grouped, in the order of the names read from the right: rule: {stopped(turned)}; as shipped right {dict(groups_as_shipped(turned)) == truth}")
    capital = sorted([(customer.upper() if int(customer[1:]) % 2 else customer, tokens) for customer, tokens in merged], key=lambda record: record[0].lower())
    print(f"   every second name in capitals, sorted with no regard to case: rule: {stopped(capital)}; python order has {capital[0][0] < capital[1][0]}")
    print(f"   held in memory: one pass 1 open total; a dictionary {len(truth)} totals; sorting first {len(chained)} records; largest group {max(sum(1 for record in merged if record[0] == name) for name in list(truth)[:50])} (of the first 50)")
