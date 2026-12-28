"""Measure the rule in a seeded world before the lesson is written. Run from proto130."""
import pathlib, random, sys
root = pathlib.Path('repo/scenarios/set-aside-a-record-that-fails-every-time/python').resolve()
sys.path.insert(0, str(root / 'src'))
from set_aside import solution

SEED = 13001
COUNT = 5000

def make(seed=SEED, count=COUNT, bad=15, kills=5, customers=800, blip=0.02, outages=((1000, 6), (2500, 14), (4000, 30))):
    rng = random.Random(seed)
    tickets, kinds, owner = [], {}, {}
    places = list(range(count))
    marks = {}
    # places of the tickets that fail every time: drawn without a shuffle, from random() only
    while len(marks) < bad + kills:
        place = int(rng.random() * count)
        if place not in marks:
            marks[place] = "bad" if len(marks) < bad else "kill"
    for place in range(count):
        name = f"k{place + 1:04d}"
        kind = marks.get(place, "good")
        amount = "n/a" if kind == "bad" else f"{1 + rng.random() * 99:.2f}"
        tickets.append((name, amount))
        kinds[name] = kind
        owner[name] = int(rng.random() * customers)
    return tickets, {"rng": random.Random(seed + 1), "attempt": 0, "outages": outages, "kinds": kinds, "blip": blip, "owner": owner, "down": 0, "order": []}

def world_handle(ticket, world):
    name, amount = ticket
    world["attempt"] += 1
    for start, length in world["outages"]:
        if start <= world["attempt"] < start + length:
            world["down"] += 1
            raise ConnectionError
    if world["kinds"][name] == "kill":
        raise MemoryError
    value = float(amount)
    if world["rng"].random() < world["blip"]:
        raise TimeoutError
    world["order"].append(name)
    return value

solution.handle = world_handle

def answer(tickets, store, world):
    """The practice answer: a try that ends in an outage is not counted."""
    place = store["place"]
    while place < len(tickets):
        name = tickets[place][0]
        tries = store["tries"].get(name, 0)
        if tries >= solution.LIMIT:
            store["aside"][name] = tries
        else:
            store["tries"][name] = tries + 1
            try:
                store["rows"][name] = solution.handle(tickets[place], world)
            except ConnectionError:
                store["tries"][name] = tries
                raise
        place += 1
        store["place"] = place

def count_after(tickets, store, world):
    """A version that counts a failure after it has happened, in an except branch: it sees the faults that a
    process can catch, and not the one that kills it."""
    place = store["place"]
    while place < len(tickets):
        name = tickets[place][0]
        tries = store["tries"].get(name, 0)
        if tries >= solution.LIMIT:
            store["aside"][name] = tries
        else:
            try:
                store["rows"][name] = solution.handle(tickets[place], world)
            except (ValueError, TimeoutError, ConnectionError):
                store["tries"][name] = tries + 1
                raise
        place += 1
        store["place"] = place

def measure(run, limit=3, most=200000, **changes):
    tickets, world = make(**changes)
    solution.LIMIT = limit
    store, log = solution.supervise(run, tickets, world, most)
    kinds = world["kinds"]
    aside = store["aside"]
    good = [name for name in aside if kinds[name] == "good"]
    crashes = sum(1 for began, ended, how in log if how != "no crash")
    # later tickets of the same customer that were written while an earlier one sits aside
    seen, late = set(), 0
    asides = set(aside)
    owner = world["owner"]
    for name, amount in tickets:
        if name in asides:
            seen.add(owner[name])
        elif name in store["rows"] and owner[name] in seen:
            late += 1
    solution.LIMIT = 3
    return {"runs": len(log), "crashes": crashes, "written": len(store["rows"]), "aside": len(aside), "aside good": len(good), "aside poison": len(aside) - len(good), "place": store["place"], "attempts": world["attempt"], "down": world["down"], "late": late,
            "first poison": min(place for place, (name, amount) in enumerate(tickets) if kinds[name] != "good"), "first kill": min(place for place, (name, amount) in enumerate(tickets) if kinds[name] == "kill")}

if __name__ == "__main__":
    tickets, world = make()
    kinds = world["kinds"]
    print("tickets", len(tickets), "bad", sum(1 for k in kinds.values() if k == "bad"), "kill", sum(1 for k in kinds.values() if k == "kill"))
    print("as shipped (most 2000)", measure(solution.as_shipped, most=2000))
    for limit in (1, 2, 3, 5, 8):
        print("rule, limit", limit, measure(solution.by_the_rule, limit))
    print("answer, limit 3", measure(answer, 3))
    for limit in (1, 2, 5):
        print("answer, limit", limit, measure(answer, limit))
    print("count after, limit 3 (most 20000)", measure(count_after, 3, most=20000))
    print("--- no outages")
    for limit in (1, 2, 3, 5):
        print("rule, limit", limit, measure(solution.by_the_rule, limit, outages=()))
    print("--- no blips, no outages")
    for limit in (1, 3):
        print("rule, limit", limit, measure(solution.by_the_rule, limit, outages=(), blip=0.0))
    print("--- other seeds, limit 3: rule and answer")
    for seed in (13002, 13003, 13004):
        print(seed, measure(solution.by_the_rule, 3, seed=seed), measure(answer, 3, seed=seed))
    print("--- a long outage of 300 attempts")
    print("rule", measure(solution.by_the_rule, 3, outages=((1000, 300),)))
    print("answer", measure(answer, 3, outages=((1000, 300),)))
