"""Lesson 145, before it is written: grade an agent's run by the state it leaves, and measure how other
graders differ from that on a seeded set of tasks."""
import copy
import random


def lookup(state, order):
    return state["orders"].get(order, "no such order")


def refund(state, order):
    if state["orders"].get(order) in ("paid", "shipped"):
        state["orders"][order] = "refunded"


def cancel(state, order):
    if state["orders"].get(order) == "paid":
        state["orders"][order] = "cancelled"


def email(state, order, kind):
    state["emails"].add((order, kind))


def move(state, order, address):
    if order in state["address"]:
        state["address"][order] = address


def reship(state, order):
    if state["orders"].get(order) == "shipped":
        state["shipments"].add((order, state["address"][order]))


TOOLS = {"lookup": lookup, "refund": refund, "cancel": cancel, "email": email, "move": move, "reship": reship}


def replay(start, calls, tools):
    state = copy.deepcopy(start)
    for call in calls:
        tools[call[0]](state, *call[1:])
    return state


def by_steps(calls, reference):
    return calls == reference


def by_state(start, calls, reference, tools):
    return replay(start, calls, tools) == replay(start, reference, tools)


def checklist(calls, reference):
    return all(call in calls for call in reference)


def in_order(calls, reference):
    place = 0
    for call in calls:
        if place < len(reference) and call == reference[place]:
            place += 1
    return place == len(reference)


def same_writes(calls, reference):
    return sorted(call for call in calls if call[0] != "lookup") == sorted(reference)


def world(rng, orders=12):
    names = [f"o{place:02d}" for place in range(orders)]
    return {"orders": {name: ("paid" if rng.random() < 0.6 else "shipped") for name in names}, "emails": set(),
            "address": {name: f"a{place}" for place, name in enumerate(names)}, "shipments": set()}


def task(rng):
    start = world(rng)
    names = sorted(start["orders"])
    rng.shuffle(names)
    jobs = []
    for name in names[:2 + int(rng.random() * 3)]:
        status, roll = start["orders"][name], rng.random()
        if status == "shipped" and roll < 0.4:
            jobs.append([("move", name, f"new{name[1:]}"), ("reship", name)])
        elif roll < 0.7:
            jobs.append([("refund", name), ("email", name, "refunded")])
        elif status == "paid":
            jobs.append([("cancel", name)])
        else:
            jobs.append([("email", name, "delayed")])
    return start, jobs


def run_of(rng, start, jobs, reads, shuffle, slip):
    jobs = [list(job) for job in jobs]
    if rng.random() < shuffle:
        rng.shuffle(jobs)
    kind = "none"
    if rng.random() < slip:
        kind = ["wrong order", "forgot", "extra", "swapped"][int(rng.random() * 4)]
        if kind == "swapped" and not any(job[0][0] == "move" for job in jobs):
            kind = "forgot"
    calls = []
    for job in jobs:
        if rng.random() < reads:
            calls.append(("lookup", job[0][1]))
        calls.extend(job)
    names = sorted(start["orders"])
    if kind == "wrong order":
        place = int(rng.random() * len(calls))
        while calls[place][0] == "lookup":
            place = (place + 1) % len(calls)
        other = names[int(rng.random() * len(names))]
        calls[place] = (calls[place][0], other) + calls[place][2:]
    elif kind == "forgot":
        place = int(rng.random() * len(calls))
        while calls[place][0] == "lookup":
            place = (place + 1) % len(calls)
        del calls[place]
    elif kind == "extra":
        other = names[int(rng.random() * len(names))]
        calls.insert(int(rng.random() * (len(calls) + 1)), ("cancel", other))
    elif kind == "swapped":
        for place in range(len(calls) - 1):
            if calls[place][0] == "move" and calls[place + 1][0] == "reship":
                calls[place], calls[place + 1] = calls[place + 1], calls[place]
                break
    return calls, kind


def measure(seed, reads, shuffle, slip, tasks=2000):
    rng = random.Random(seed)
    rows = []
    for _ in range(tasks):
        start, jobs = task(rng)
        reference = [call for job in jobs for call in job]
        calls, kind = run_of(rng, start, jobs, reads, shuffle, slip)
        rows.append({"kind": kind, "calls": len(calls), "reference": len(reference), "steps": by_steps(calls, reference), "state": by_state(start, calls, reference, TOOLS),
                     "checklist": checklist(calls, reference), "in order": in_order(calls, reference), "same writes": same_writes(calls, reference)})
    return rows


def report(name, rows):
    total = len(rows)
    right = sum(1 for row in rows if row["state"])
    print(f"{name}: {total} runs, {right} right by the state ({100 * right / total:.1f}%), calls a run {sum(row['calls'] for row in rows) / total:.2f}, reference {sum(row['reference'] for row in rows) / total:.2f}")
    for grader in ("steps", "checklist", "in order", "same writes"):
        passed = sum(1 for row in rows if row[grader])
        false_fail = sum(1 for row in rows if row["state"] and not row[grader])
        false_pass = sum(1 for row in rows if row[grader] and not row["state"])
        print(f"   {grader:<12} passes {passed:>5} ({100 * passed / total:5.1f}%)  fails {false_fail:>4} right runs, passes {false_pass:>4} wrong runs")
    kinds = {}
    for row in rows:
        entry = kinds.setdefault(row["kind"], [0, 0, 0, 0, 0, 0])
        entry[0] += 1
        entry[1] += 1 if row["state"] else 0
        entry[2] += 1 if row["steps"] else 0
        entry[3] += 1 if row["checklist"] else 0
        entry[4] += 1 if row["in order"] else 0
        entry[5] += 1 if row["same writes"] else 0
    for kind in sorted(kinds):
        print(f"      {kind:<12} runs {kinds[kind][0]:>5}  state {kinds[kind][1]:>5}  steps {kinds[kind][2]:>5}  checklist {kinds[kind][3]:>5}  in order {kinds[kind][4]:>5}  same writes {kinds[kind][5]:>5}")


if __name__ == "__main__":
    for seed in (14501, 14502, 14503):
        report(f"careful (seed {seed})", measure(seed, 0.8, 0.5, 0.10))
        report(f"terse   (seed {seed})", measure(seed + 50, 0.0, 0.0, 0.30))
