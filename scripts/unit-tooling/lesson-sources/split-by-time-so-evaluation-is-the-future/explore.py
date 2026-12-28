"""Scratch exploration for the split by time lesson: which seed gives a telling random split of the inline tickets."""
import random
from datetime import date

TOPICS = ["refund", "login", "billing", "refund", "export",
          "login", "refund", "billing", "login", "refund",
          "export", "billing", "login", "refund", "login",
          "passkey", "passkey", "login", "passkey", "refund"]
DAYS = []
for week in ("2026-03-02", "2026-03-09", "2026-03-16", "2026-03-23"):
    start = date.fromisoformat(week)
    for offset in range(5):
        DAYS.append(date.fromordinal(start.toordinal() + offset).isoformat())
TICKETS = [{"id": f"t{number + 1:02d}", "day": DAYS[number], "topic": TOPICS[number]} for number in range(20)]
print(DAYS)
print(date.fromisoformat("2026-03-02").weekday(), date.fromisoformat("2026-03-27").weekday())

for seed in range(1, 40):
    shuffled = list(TICKETS)
    random.Random(seed).shuffle(shuffled)
    cut = round(len(shuffled) * 0.75)
    train, evaluation = shuffled[:cut], shuffled[cut:]
    newest = max(t["day"] for t in train)
    older = sum(t["day"] < newest for t in evaluation)
    seen = {t["topic"] for t in train}
    unseen = sorted({t["topic"] for t in evaluation} - seen)
    weeks = sorted({DAYS.index(t["day"]) // 5 + 1 for t in evaluation})
    passkey_train = sum(t["topic"] == "passkey" for t in train)
    passkey_eval = sum(t["topic"] == "passkey" for t in evaluation)
    print(seed, 'eval', ' '.join(t["id"] for t in evaluation), '| weeks', weeks, '| older', older, '| unseen', unseen, '| passkey train/eval', passkey_train, passkey_eval)
print(int(20 * 0.75), round(20 * 0.75), 20 * 0.75, int(0.29 * 100), round(0.29 * 100))
for text in ("2026-3-9", "2026-03-32", "20260309", "2026-W10-1", "03/09/2026", ""):
    try:
        print(repr(text), '->', date.fromisoformat(text))
    except ValueError as error:
        print(repr(text), '-> ValueError:', error)
print("20260309" < "2026-03-16", date.fromisoformat("20260309") < date.fromisoformat("2026-03-16"), "2026-03-09" < "2026-03-16", "2026-3-9" < "2026-03-16")
