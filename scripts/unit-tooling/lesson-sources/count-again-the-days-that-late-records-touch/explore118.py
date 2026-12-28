"""Explore: nightly totals when some events arrive days after they happened."""
import random, statistics

def stream(seed=11801, days=60):
    rng = random.Random(seed)
    events = []
    number = 0
    for day in range(1, days + 1):
        for _ in range(150 + int(rng.random() * 101)):
            number += 1
            mobile = rng.random() < 0.35
            late = 0
            if mobile:
                roll = rng.random()
                if roll < 0.70: late = 0
                elif roll < 0.88: late = 1
                elif roll < 0.94: late = 2
                elif roll < 0.97: late = 3
                else: late = 4 + int(rng.random() * 11)
            events.append((f"e{number}", day, day + late, "mobile" if mobile else "web"))
    return events

def study(events, days):
    last = days + 14
    by_arrival = {}
    for e in events: by_arrival.setdefault(e[2], []).append(e)
    by_day = {}
    for e in events: by_day.setdefault(e[1], []).append(e)
    def count(day, night): return sum(1 for e in by_day.get(day, []) if e[2] <= night)
    truth = {day: len(by_day[day]) for day in by_day}
    total = len(events)
    # as shipped
    shipped = {night: count(night, night) for night in range(1, last + 1) if night in by_day}
    print("events", total, "| as shipped in a total:", sum(shipped.values()), "missing", total - sum(shipped.values()), f"{100 * (total - sum(shipped.values())) / total:.1f}%")
    mob_truth = sum(1 for e in events if e[3] == "mobile")
    mob_shipped = sum(1 for e in events if e[3] == "mobile" and e[2] == e[1])
    print("mobile share: truth", f"{100 * mob_truth / total:.1f}%", "as shipped", f"{100 * mob_shipped / sum(shipped.values()):.1f}%", "| late events that are mobile:", all(e[3] == "mobile" for e in events if e[2] > e[1]))
    worst = max(truth, key=lambda d: (truth[d] - shipped[d]) / truth[d])
    print("worst day", worst, truth[worst], shipped[worst], f"{100 * (truth[worst] - shipped[worst]) / truth[worst]:.1f}%")
    # lookback K
    for back in (1, 2, 3, 7, 14):
        totals, work, read = {}, 0, 0
        for night in range(1, last + 1):
            for day in range(max(1, night - back), night + 1):
                if day in by_day:
                    totals[day] = count(day, night); work += 1; read += len(by_day[day])
        missing = total - sum(totals.values())
        print(f"lookback {back:>2}: missing {missing} ({100 * missing / total:.2f}%), day totals computed {work} ({work / last:.1f} a night), events read {read}")
    # the rule
    totals, work, read, per = {}, 0, 0, []
    for night in range(1, last + 1):
        touched = sorted({e[1] for e in by_arrival.get(night, [])})
        per.append(len(touched))
        for day in touched:
            totals[day] = count(day, night); work += 1; read += len(by_day[day])
    print(f"the rule: missing {total - sum(totals.values())}, equal to the truth {totals == truth}, day totals computed {work} ({work / last:.1f} a night, most {max(per)}), events read {read}")
    # adding, with one night run twice
    adding = {}
    for night in list(range(1, last + 1)) + [30]:
        for e in by_arrival.get(night, []): adding[e[1]] = adding.get(e[1], 0) + 1
    print("adding with night 30 run twice: total", sum(adding.values()), "over by", sum(adding.values()) - total, "| days wrong", sum(1 for d in truth if adding[d] != truth[d]))
    # how fast a day settles
    for after in (0, 1, 2, 3, 7):
        share = statistics.mean(count(day, day + after) / truth[day] for day in truth)
        print("after", after, "days a total holds", f"{100 * share:.2f}% of its events")
    # closing the books after N days
    for closed in (2, 3, 7):
        left = sum(1 for e in events if e[2] - e[1] > closed)
        print("closed after", closed, "days: events left out", left, f"{100 * left / total:.2f}%")

events = stream()
study(events, 60)
