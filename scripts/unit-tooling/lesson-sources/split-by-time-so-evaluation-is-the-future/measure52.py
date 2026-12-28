"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory.
Prints every number that the measurement tests will pin."""
import pathlib, random, sys
root = pathlib.Path('scenarios/split-by-time-so-evaluation-is-the-future/python').resolve()
sys.path.insert(0, str(root / 'src'))
sys.path.insert(0, str(root / 'tests'))
from lesson_support import HISTORY, day, ids_of, lookup_router, random_tickets, right, simulated_tickets, split_another_way, with_a_new_phrase
from time_split import practice_answer
from time_split.solution import CUTOFF, SEED, SHARE, TICKETS, from_the_past, never_seen, split_by_time, split_shipped

tickets = simulated_tickets()
on_hand = [t for t in tickets if t["day"] < day(HISTORY["on_hand"])]
after = [t for t in tickets if t["day"] >= day(HISTORY["on_hand"])]
print('tickets', len(tickets), 'on hand', len(on_hand), 'after', len(after), '| first', tickets[0], '| last day', tickets[-1]["day"], '| day 96', day(96), 'day 120', day(120))
phrases = {t["phrase"] for t in tickets}
print('phrases', len(phrases), 'bursts', sum(p[0] == 'b' for p in phrases), 'tickets of a burst', sum(t["phrase"][0] == 'b' for t in tickets))
full = lookup_router(on_hand)
print('router trained on everything on hand, in the 30 days after:', right(full, after), 'of', len(after), round(right(full, after) / len(after), 4))
for seed in (SEED, 1, 2, 3, 5):
    train, evaluation = split_shipped(on_hand, 0.8, seed)
    router = lookup_router(train)
    print(f"random seed {seed}: {len(train)}/{len(evaluation)} | right {right(router, evaluation)} = {right(router, evaluation) / len(evaluation):.4f} | from the past {from_the_past(train, evaluation)} | with a new phrase {with_a_new_phrase(train, evaluation)} | that router after: {right(router, after)}")
train, evaluation = split_by_time(on_hand, day(96))
router = lookup_router(train)
print(f"by time, cutoff {day(96)}: {len(train)}/{len(evaluation)} | right {right(router, evaluation)} = {right(router, evaluation) / len(evaluation):.4f} | from the past {from_the_past(train, evaluation)} | with a new phrase {with_a_new_phrase(train, evaluation)} | that router after: {right(router, after)}")
print('after tickets with a phrase never seen on hand:', with_a_new_phrase(on_hand, after), 'of', len(after))
cut = practice_answer.cutoff_for(on_hand, 0.8)
print('cutoff_for(on_hand, 0.8) =', cut, '| equals day(96):', cut == day(96))
for share in (0.5, 0.75, 0.9):
    c = practice_answer.cutoff_for(on_hand, share)
    tr, ev = split_by_time(on_hand, c)
    print('  share', share, '->', c, len(tr), len(ev))

rng = random.Random(5211)
runs = both = same_day = 0
for _ in range(2000):
    some = random_tickets(rng)
    days = sorted({t["day"] for t in some})
    if len(days) < 2:
        continue
    cutoff = rng.choice(days[1:])
    train, evaluation = split_by_time(some, cutoff)
    other = split_another_way(some, cutoff)
    assert (ids_of(train), ids_of(evaluation)) == (ids_of(other[0]), ids_of(other[1]))
    assert from_the_past(train, evaluation) == 0
    runs += 1
    old_train, old_evaluation = split_shipped(some, 0.75, rng.randint(0, 999))
    both += from_the_past(old_train, old_evaluation) > 0
    same_day += len({t["day"] for t in old_train} & {t["day"] for t in old_evaluation}) > 0
print('random runs with two days or more:', runs, '| as shipped an evaluation ticket is from the past in', both, '| a day is on both sides in', same_day)

rng = random.Random(5212)
checked = fewer = refused = 0
for _ in range(2000):
    some = random_tickets(rng)
    share = rng.choice([0.5, 0.6, 0.7, 0.75, 0.8, 0.9])
    ordered = sorted(some, key=lambda t: (t["day"], t["id"]))
    place = round(len(ordered) * share)
    try:
        cutoff = practice_answer.cutoff_for(some, share)
    except ValueError:
        refused += 1
        assert not 0 < place < len(ordered)
        continue
    assert cutoff == ordered[place]["day"]
    if cutoff == ordered[0]["day"]:
        continue
    train, evaluation = split_by_time(some, cutoff)
    checked += 1
    assert len(train) <= place and all(t["day"] < cutoff for t in train) and all(t["day"] >= cutoff for t in evaluation)
    fewer += len(train) < place
print('practice runs checked:', checked, '| training has fewer tickets than the share says in', fewer, '| refused', refused)
old_train, old_evaluation = split_shipped(TICKETS, SHARE, SEED)
print('lesson:', ids_of(old_evaluation), from_the_past(old_train, old_evaluation), never_seen(old_train, old_evaluation), '| by time', ids_of(split_by_time(TICKETS, CUTOFF)[1]))
