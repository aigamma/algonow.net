"""A seeded world to measure the label rule before teaching it."""
import math, random

SEED, DAYS, PER_DAY, WINDOW = 11201, 120, 100, 14
LAUNCH = 106


def world(seed=SEED, days=DAYS + 60):
    rng = random.Random(seed)
    tickets = []
    for day in range(days):
        for _ in range(PER_DAY):
            new = day >= LAUNCH and rng.random() < 0.3
            escalates = rng.random() < (0.30 if new else 0.10)
            delay = int(-6.0 * math.log(1.0 - rng.random()))
            late = rng.random()
            lag = 0 if late < 0.9 else 1 + int(rng.random() * 3)
            tickets.append({"opened": day, "new": new, "escalated": day + delay if escalates else None, "lag": lag})
    return tickets


def on_file(ticket, today, lagged=False):
    day = ticket["escalated"]
    if day is None:
        return None
    seen = day + (ticket["lag"] if lagged else 0)
    return day if seen < today else None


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
    return (sum(given), len(given), round(100.0 * sum(given) / len(given), 2) if given else None)


ALL = world()
T = DAYS
tickets = [t for t in ALL if t["opened"] < T]
print("tickets on hand", len(tickets), "new product", sum(t["new"] for t in tickets))
final = [label(t["opened"], t["escalated"], 10 ** 6, WINDOW) for t in tickets]
ever = [as_shipped(t["escalated"]) for t in tickets]
print("final within the window:", share(final), "| ever:", share(ever))
shipped = [as_shipped(on_file(t, T)) for t in tickets]
rule = [label(t["opened"], on_file(t, T), T, WINDOW) for t in tickets]
print("as shipped:", share(shipped), "| rule:", share(rule), "waiting", sum(1 for x in rule if x is None))
later = T + 30
shipped_later = [as_shipped(on_file(t, later)) for t in tickets]
rule_later = [label(t["opened"], on_file(t, later), later, WINDOW) for t in tickets]
print("changed a month later: shipped", sum(1 for a, b in zip(shipped, shipped_later) if a != b), "| rule", sum(1 for a, b in zip(rule, rule_later) if a is not None and a != b))
print("shipped no that is yes in the end (ever):", sum(1 for a, b in zip(shipped, ever) if a == 0 and b == 1), "| against the window label: wrong", sum(1 for a, b in zip(shipped, final) if a != b),
      "of which no->yes", sum(1 for a, b in zip(shipped, final) if a == 0 and b == 1), "yes->no", sum(1 for a, b in zip(shipped, final) if a == 1 and b == 0))
for low, high in ((0, 7), (7, 14), (14, 28), (28, 60), (60, 120)):
    band = [i for i, t in enumerate(tickets) if low <= T - 1 - t["opened"] < high] if False else [i for i, t in enumerate(tickets) if low <= T - t["opened"] - 1 < high]
    print(f"age {low:>3}-{high:<3} n {len(band):>5} shipped {share([shipped[i] for i in band])[2]:>6} rule {share([rule[i] for i in band])[2]} final {share([final[i] for i in band])[2]} ever {share([ever[i] for i in band])[2]}")
new = [i for i, t in enumerate(tickets) if t["new"]]
old_recent = [i for i, t in enumerate(tickets) if not t["new"] and t["opened"] >= LAUNCH]
print("new product:", len(new), "shipped", share([shipped[i] for i in new]), "rule", share([rule[i] for i in new]), "final", share([final[i] for i in new]))
print("old product, same days:", len(old_recent), "shipped", share([shipped[i] for i in old_recent]), "final", share([final[i] for i in old_recent]))
early = [1 if (r is None and on_file(t, T) is not None and on_file(t, T) - t["opened"] < WINDOW) else r for r, t in zip(rule, tickets)]
print("early yes rival:", share(early), "| new product:", share([early[i] for i in new]), "| wrong against final:", sum(1 for a, b in zip(early, final) if a is not None and a != b))
print("window  inside%  waiting  newest labeled age")
total_yes = sum(ever)
for window in (3, 7, 14, 21, 30, 45):
    inside = sum(1 for t in tickets if t["escalated"] is not None and t["escalated"] - t["opened"] < window)
    waiting = sum(1 for t in tickets if T - t["opened"] < window)
    labels = [label(t["opened"], on_file(t, T), T, window) for t in tickets]
    print(f"{window:>6}  {100.0 * inside / total_yes:>6.1f}  {waiting:>7}  {share(labels)}")
# the lag: records of an escalation that are entered late
for grace in (0, 1, 2, 3):
    now = [label(t["opened"], on_file(t, T - grace, lagged=False) if False else (t["escalated"] if (t["escalated"] is not None and t["escalated"] + t["lag"] < T) else None), T - grace, WINDOW) for t in tickets]
    end = [label(t["opened"], t["escalated"], 10 ** 6, WINDOW) for t in tickets]
    print("lag, grace", grace, "labels", sum(1 for x in now if x is not None), "changed in the end", sum(1 for a, b in zip(now, end) if a is not None and a != b))
# daily snapshots for 30 days: how many labels flip at least once
flips_shipped = 0
flips_rule = 0
for t in tickets:
    seq_s = [as_shipped(on_file(t, day)) for day in range(T, T + 31)]
    seq_r = [label(t["opened"], on_file(t, day), day, WINDOW) for day in range(T, T + 31)]
    flips_shipped += len(set(seq_s)) > 1
    given = [x for x in seq_r if x is not None]
    flips_rule += len(set(given)) > 1
print("flip within 30 daily snapshots: shipped", flips_shipped, "rule", flips_rule)
delays = sorted(t["escalated"] - t["opened"] for t in tickets if t["escalated"] is not None)
print("delays: n", len(delays), "median", delays[len(delays) // 2], "p90", delays[int(len(delays) * 0.9)], "max", delays[-1])
