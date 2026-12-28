"""Second look: launch 20 days before the snapshot, the old product alone by age, flips by age, and records entered late."""
import math, random

SEED, DAYS, PER_DAY, WINDOW = 11201, 120, 100, 14


def world(launch, seed=SEED, days=DAYS):
    rng = random.Random(seed)
    tickets = []
    for day in range(days):
        for _ in range(PER_DAY):
            new = day >= launch and rng.random() < 0.3
            escalates = rng.random() < (0.30 if new else 0.10)
            delay = int(-6.0 * math.log(1.0 - rng.random()))
            lag = int(rng.random() * 6)
            tickets.append({"opened": day, "new": new, "escalated": day + delay if escalates else None, "lag": lag})
    return tickets


def on_file(ticket, today):
    day = ticket["escalated"]
    return day if day is not None and day < today else None


def as_shipped(escalated):
    return 1 if escalated is not None else 0


def label(opened, escalated, today, window):
    if today - opened < window:
        return None
    if escalated is not None and escalated - opened < window:
        return 1
    return 0


def share(labels):
    given = [x for x in labels if x is not None]
    return (sum(given), len(given), round(100.0 * sum(given) / len(given), 1) if given else None)


for launch in (100, 96, 92):
    tickets = world(launch)
    T = DAYS
    final = [label(t["opened"], t["escalated"], 10 ** 6, WINDOW) for t in tickets]
    ever = [as_shipped(t["escalated"]) for t in tickets]
    shipped = [as_shipped(on_file(t, T)) for t in tickets]
    rule = [label(t["opened"], on_file(t, T), T, WINDOW) for t in tickets]
    early = [1 if (r is None and on_file(t, T) is not None) else r for r, t in zip(rule, tickets)]
    new = [i for i, t in enumerate(tickets) if t["new"]]
    old = [i for i, t in enumerate(tickets) if not t["new"]]
    print(f"--- launch {launch}: new product {len(new)}; all: shipped {share(shipped)} rule {share(rule)} early {share(early)} final {share(final)} ever {share(ever)}")
    print("    new: shipped", share([shipped[i] for i in new]), "rule", share([rule[i] for i in new]), "early", share([early[i] for i in new]), "final", share([final[i] for i in new]), "ever", share([ever[i] for i in new]))
    print("    old: shipped", share([shipped[i] for i in old]), "rule", share([rule[i] for i in old]), "early", share([early[i] for i in old]), "final", share([final[i] for i in old]), "ever", share([ever[i] for i in old]))
    flips = [i for i in range(len(tickets)) if shipped[i] != ever[i]]
    print("    flips no->yes in the end:", len(flips), "of which in the last 13 days", sum(1 for i in flips if T - tickets[i]["opened"] < WINDOW), "| within a month:", sum(1 for i, t in enumerate(tickets) if shipped[i] != as_shipped(on_file(t, T + 30))))
    for low, high in ((0, 7), (7, 14), (14, 28), (28, 60), (60, 120)):
        band = [i for i in old if low <= T - tickets[i]["opened"] - 1 < high]
        print(f"    old product, age {low:>3}-{high:<3} n {len(band):>5} shipped {share([shipped[i] for i in band])[2]:>5} rule {share([rule[i] for i in band])[2]} final {share([final[i] for i in band])[2]} ever {share([ever[i] for i in band])[2]}")
    for grace in (0, 2, 5):
        now = [label(t["opened"], t["escalated"] if (t["escalated"] is not None and t["escalated"] + t["lag"] < T) else None, T - grace, WINDOW) for t in tickets]
        print("    records entered 0 to 5 days late, grace", grace, ": labels", sum(1 for x in now if x is not None), "changed in the end", sum(1 for a, b in zip(now, final) if a is not None and a != b))
