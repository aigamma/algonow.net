"""Lesson 148, before it is written: totals for each customer from a stream that is read in one pass."""
import heapq
import random


def groups_as_shipped(stream):
    out, current, total = [], None, 0
    for customer, tokens in stream:
        if customer != current:
            if current is not None:
                out.append((current, total))
            current, total = customer, 0
        total += tokens
    if current is not None:
        out.append((current, total))
    return out


def groups(stream):
    out, current, total = [], None, 0
    for place, (customer, tokens) in enumerate(stream, start=1):
        if customer != current:
            if current is not None:
                if customer < current:
                    raise ValueError(f"record {place} is {customer}, after {current}: the stream is not sorted by customer")
                out.append((current, total))
            current, total = customer, 0
        total += tokens
    if current is not None:
        out.append((current, total))
    return out


def world(seed, customers=2000, regions=4):
    rng = random.Random(seed)
    files = [[] for _ in range(regions)]
    for place in range(customers):
        name = f"c{place:04d}"
        home = int(rng.random() * regions)
        for _ in range(1 + int(rng.random() * 30)):
            region = home if rng.random() < 0.8 else int(rng.random() * regions)
            files[region].append((name, 50 + int(rng.random() * 3950)))
    for records in files:
        records.sort(key=lambda record: record[0])
    return files


for seed in (14801, 14802):
    files = world(seed)
    chained = [record for records in files for record in records]
    truth = {}
    for customer, tokens in chained:
        truth[customer] = truth.get(customer, 0) + tokens
    shipped = groups_as_shipped(chained)
    table = dict(shipped)
    wrong = sum(1 for customer in truth if table.get(customer) != truth[customer])
    twice = len(shipped) - len(table)
    print(f"seed {seed}: {len(chained)} records of {len(truth)} customers in {len(files)} files of {[len(records) for records in files]}; used {sum(truth.values())}")
    print(f"   as shipped: {len(shipped)} totals written for {len(table)} customers; {wrong} customers have a wrong total; billed {sum(table.values())} ({100 * sum(table.values()) / sum(truth.values()):.1f}%)")
    in_several = sum(1 for customer in truth if sum(1 for records in files if any(record[0] == customer for record in records[:0])) > 1)
    spread = {}
    for at, records in enumerate(files):
        for customer, tokens in records:
            spread.setdefault(customer, set()).add(at)
    print(f"   customers in one file {sum(1 for where in spread.values() if len(where) == 1)}, in several {sum(1 for where in spread.values() if len(where) > 1)}")
    try:
        groups(chained)
    except ValueError as error:
        print("   rule:", error)
    merged = list(heapq.merge(*files))
    ruled = groups(merged)
    print(f"   merged: {len(ruled)} totals, all right: {dict(ruled) == truth}; billed {sum(total for customer, total in ruled)}")
    # shuffled: how soon does the rule stop, and what would shipping it have given
    rng = random.Random(seed + 7)
    mixed = list(chained)
    rng.shuffle(mixed)
    plain = dict(groups_as_shipped(mixed))
    print(f"   in no order at all, as shipped: {sum(1 for customer in truth if plain.get(customer) != truth[customer])} customers wrong, billed {sum(plain.values())}")
    # grouped but not sorted: customers in the order of a hash
    by_other = sorted(merged, key=lambda record: record[0][::-1])
    try:
        groups(by_other)
        print("   grouped in another order: accepted")
    except ValueError as error:
        print("   grouped in another order (names read from the right):", str(error)[:70], "| totals as shipped right:", dict(groups_as_shipped(by_other)) == truth)
    # one record out of place
    one = list(merged)
    moved = one.pop(len(one) // 2)
    one.append(moved)
    plain = dict(groups_as_shipped(one))
    print(f"   one record at the end of the file: as shipped {sum(1 for customer in truth if plain.get(customer) != truth[customer])} customer wrong: {moved[0]} billed {plain[moved[0]]} of {truth[moved[0]]}")
