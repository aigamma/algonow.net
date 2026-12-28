"""Scratch measurement for the split by time lesson: what each split promises, and what the month after delivers."""
import collections, random, sys
from datetime import date, timedelta
sys.path.insert(0, 'repo/scenarios/split-by-time-so-evaluation-is-the-future/python/src')
from time_split.solution import split_by_time, split_shipped, from_the_past, never_seen

TOPICS = ["refund", "login", "billing", "export", "shipping", "account"]
START = date(2026, 1, 5)


def simulated_tickets(seed=5201, days=150, per_day=100, burst_share=0.45):
    """Tickets over `days` days. A ticket has a phrase and a topic. Some
    phrases are there all the time; others belong to a burst (a feature, an
    incident) that lasts three to ten days and is never seen again."""
    rng = random.Random(seed)
    evergreen = [(f"e{number:02d}", rng.choice(TOPICS)) for number in range(40)]
    bursts = []
    tickets = []
    for day in range(days):
        for _ in range(rng.choice([0, 1, 1, 2])):
            bursts.append((f"b{len(bursts):03d}", rng.choice(TOPICS), day, day + rng.randint(3, 10)))
        live = [burst for burst in bursts if burst[2] <= day <= burst[3]]
        for _ in range(per_day):
            if live and rng.random() < burst_share:
                phrase, topic = rng.choice(live)[:2]
            else:
                phrase, topic = rng.choice(evergreen)
            if rng.random() < 0.05:
                topic = rng.choice(TOPICS)
            tickets.append({"id": f"s{len(tickets):05d}", "day": (START + timedelta(days=day)).isoformat(), "phrase": phrase, "topic": topic})
    return tickets


def lookup_model(train):
    """A router that answers with the topic it saw most often for a phrase, and with the most common topic for a phrase it never saw."""
    by_phrase = collections.defaultdict(collections.Counter)
    overall = collections.Counter()
    for ticket in train:
        by_phrase[ticket["phrase"]][ticket["topic"]] += 1
        overall[ticket["topic"]] += 1
    fallback = sorted(overall.items(), key=lambda item: (-item[1], item[0]))[0][0]
    table = {phrase: sorted(counts.items(), key=lambda item: (-item[1], item[0]))[0][0] for phrase, counts in by_phrase.items()}
    return lambda ticket: table.get(ticket["phrase"], fallback)


def accuracy(model, tickets):
    return sum(model(ticket) == ticket["topic"] for ticket in tickets) / len(tickets)


def day(number):
    return (START + timedelta(days=number)).isoformat()


if __name__ == "__main__":
    tickets = simulated_tickets()
    on_hand = [t for t in tickets if t["day"] < day(120)]
    future = [t for t in tickets if t["day"] >= day(120)]
    print('tickets', len(tickets), 'on hand', len(on_hand), 'future', len(future), 'phrases', len({t["phrase"] for t in tickets}), 'bursts', len({t["phrase"] for t in tickets if t["phrase"][0] == 'b'}))
    burst_share = sum(t["phrase"][0] == 'b' for t in tickets) / len(tickets)
    print('share of tickets from a burst', round(burst_share, 3))
    for seed in (1, 2, 3, 4, 5):
        train, evaluation = split_shipped(on_hand, 0.8, seed)
        model = lookup_model(train)
        print(f"random seed {seed}: train {len(train)} eval {len(evaluation)} | promise {accuracy(model, evaluation):.4f} | that model on the future {accuracy(model, future):.4f} | eval from the past {from_the_past(train, evaluation)} | phrases in eval never seen in train {sum(1 for p in {t['phrase'] for t in evaluation} if p not in {t['phrase'] for t in train})}")
    full = lookup_model(on_hand)
    print(f"model trained on everything on hand, on the month after: {accuracy(full, future):.4f}")
    for cutoff_day in (96, 100, 90):
        train, evaluation = split_by_time(on_hand, day(cutoff_day))
        model = lookup_model(train)
        unseen = {t['phrase'] for t in evaluation} - {t['phrase'] for t in train}
        print(f"time cutoff day {cutoff_day}: train {len(train)} eval {len(evaluation)} | promise {accuracy(model, evaluation):.4f} | that model on the future {accuracy(model, future):.4f} | eval from the past {from_the_past(train, evaluation)} | phrases in eval never seen in train {len(unseen)} | share of eval tickets with an unseen phrase {sum(t['phrase'] in unseen for t in evaluation) / len(evaluation):.3f}")
    # by week after the cutoff: how accuracy decays with lag
    train, evaluation = split_by_time(on_hand, day(96))
    model = lookup_model(train)
    for start in range(96, 120, 4):
        part = [t for t in evaluation if day(start) <= t["day"] < day(start + 4)]
        print(f"  days {start}-{start + 3} after a cutoff at 96: accuracy {accuracy(model, part):.4f}")
    for start in range(120, 150, 5):
        part = [t for t in future if day(start) <= t["day"] < day(start + 5)]
        print(f"  the full model on days {start}-{start + 4}: accuracy {accuracy(full, part):.4f}")
    # gap: train ends g days before the cutoff; and the model that serves from a week after its snapshot
    for gap in (0, 3, 7, 14):
        train = [t for t in on_hand if t["day"] < day(96 - gap)]
        evaluation = [t for t in on_hand if t["day"] >= day(96)]
        model = lookup_model(train)
        later = [t for t in future if t["day"] >= day(120 + gap)]
        print(f"gap {gap:>2}: train {len(train)} | promise {accuracy(model, evaluation):.4f} | the full model from day {120 + gap} on: {accuracy(full, later):.4f}")
    # share of future tickets with an unseen phrase
    seen = {t["phrase"] for t in on_hand}
    print('future tickets with a phrase never seen on hand:', sum(t["phrase"] not in seen for t in future), 'of', len(future))
