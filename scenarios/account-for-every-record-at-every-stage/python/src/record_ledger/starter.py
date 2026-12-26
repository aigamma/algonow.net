"""Practice: change one behavior of the worked example.

Last week a stage was added in front of the others, in a hurry. Some
tickets are edited after the export and arrive again with the same id and
a higher version, and the new stage keeps the newest version of each. It
does that with a dictionary, where a later version takes the place of an
earlier one, and it says nothing about the versions that it replaces. The
ledger of the worked example notices: 27 records came in, 24 were kept,
and none was dropped. Change newest so that it also returns every version
that it does not keep, with the reason "older version".

Hint: get asks a dictionary for a key and gives None when the key is not
there. The record that loses its place is either the one in the
dictionary or the one that just arrived.

Expected: newest gets 27 records, keeps 24, and drops 3 as older
versions, and every stage accounts for all that it got.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

RECORDS = [
    {"id": "r01", "product": "app", "text": "The app closes when I open settings"},
    {"id": "r02", "product": "web", "text": "I cannot find the export button"},
    {"id": "r03", "product": "billing", "text": "I was charged twice in March"},
    {"id": "r04", "product": "app", "text": "Dark mode does not stay on"},
    {"id": "r05", "product": "app", "text": ""},
    {"id": "r06", "product": "web", "text": "The page is slow since Monday"},
    {"id": "r07", "product": "billing", "text": "Please send the invoice for April"},
    {"id": "r08", "product": "web", "text": "How do I change my email address"},
    {"id": "r09", "product": "app", "text": "help"},
    {"id": "r10", "product": "app", "text": "Notifications arrive an hour late"},
    {"id": "r11", "product": "billing", "text": "My card was declined and it is valid"},
    {"id": "r12", "product": "web", "text": "I cannot find the export button"},
    {"id": "r13", "product": "app", "text": "The widget shows the wrong day"},
    {"id": "r14", "product": "web", "text": "Search finds nothing for my name"},
    {"id": "r15", "product": "billing", "text": "I want to move to the yearly plan"},
    {"id": "r16", "product": "app", "text": "Login asks for the code twice"},
    {"id": "r17", "product": "web", "text": ""},
    {"id": "r18", "product": "app", "text": "The app closes when I open settings"},
    {"id": "r19", "product": "billing", "text": "The refund has not arrived yet"},
    {"id": "r20", "product": "web", "text": "not working"},
    {"id": "r21", "product": "web", "text": "The table loses its last column"},
    {"id": "r22", "product": "app", "text": "Photos upload upside down"},
    {"id": "r23", "product": "app", "text": "The share menu is empty"},
    {"id": "r24", "product": "web", "text": "Printing cuts the page in half"},
]

# The labels that the export holds. No ticket of the billing product is in it.
LABELS = {
    "r01": "bug", "r02": "question", "r04": "bug", "r06": "bug", "r08": "question", "r10": "bug",
    "r13": "bug", "r14": "bug", "r16": "bug", "r21": "bug", "r22": "bug", "r24": "bug",
    "r05": "bug", "r09": "question", "r12": "question", "r17": "question", "r18": "bug", "r20": "bug",
}

SHORTEST = 3        # a text has to have this many words


# Three later versions of two tickets. A ticket that was edited after the
# export arrives again, with the same id and a higher version.
EDITS = [
    {"id": "r04", "product": "app", "text": "Dark mode does not stay on after a restart", "version": 2},
    {"id": "r14", "product": "web", "text": "Search finds nothing for my last name", "version": 2},
    {"id": "r04", "product": "app", "text": "Dark mode turns off after every restart", "version": 3},
]


def parse(records):
    """Keep the records that have a text."""
    kept = []
    dropped = []
    for record in records:
        if record["text"]:
            kept.append(record)
        else:
            dropped.append((record, "no text"))
    return kept, dropped


def long_enough(records):
    """Keep the records whose text has enough words."""
    kept = []
    dropped = []
    for record in records:
        if len(record["text"].split()) >= SHORTEST:
            kept.append(record)
        else:
            dropped.append((record, "too short"))
    return kept, dropped


def dedupe(records):
    """Keep the first record of each text."""
    seen = set()
    kept = []
    dropped = []
    for record in records:
        if record["text"] in seen:
            dropped.append((record, "duplicate"))
        else:
            seen.add(record["text"])
            kept.append(record)
    return kept, dropped


def join(records):
    """Keep the records that have a label."""
    kept = []
    dropped = []
    for record in records:
        if record["id"] in LABELS:
            kept.append(record)
        else:
            dropped.append((record, "no label"))
    return kept, dropped


def newest(records):
    """Your change goes here. As shipped the newest version of each
    ticket is kept, and nothing is said about the versions that it
    replaces."""
    latest = {}
    for record in records:
        before = latest.get(record["id"])
        if before is None or record.get("version", 1) > before.get("version", 1):
            latest[record["id"]] = record
    return list(latest.values()), []


STAGES = [("newest", newest), ("parse", parse), ("filter", long_enough), ("dedupe", dedupe), ("join", join)]


def run(records, stages):
    """Send the records through the stages. Returns what the last stage
    keeps, and the ledger: one row for each stage, with what it got, what
    it kept, and what it dropped with the reasons."""
    ledger = []
    current = records
    for name, stage in stages:
        kept, dropped = stage(current)
        ledger.append({"stage": name, "in": len(current), "kept": len(kept), "dropped": dropped})
        current = kept
    return current, ledger


def check(ledger):
    """What does not add up: a stage has to account for every record
    that it got. An empty list means that every record is accounted for."""
    problems = []
    for row in ledger:
        lost = row["in"] - row["kept"] - len(row["dropped"])
        if lost != 0:
            problems.append(f"{row['stage']}: {row['in']} came in, {row['kept']} were kept, and {len(row['dropped'])} were dropped")
    return problems


def tally(ledger, field):
    """The drops, counted by reason and by one field of the record:
    {reason: {value of the field: count}}."""
    counts = {}
    for row in ledger:
        for record, reason in row["dropped"]:
            by_value = counts.setdefault(reason, {})
            by_value[record[field]] = by_value.get(record[field], 0) + 1
    return counts


def count(records, product):
    """How many of the records belong to one product."""
    total = 0
    for record in records:
        if record["product"] == product:
            total += 1
    return total


if __name__ == "__main__":
    tickets = RECORDS + EDITS
    kept, dropped = newest(tickets)
    problems = check([{"stage": "newest", "in": len(tickets), "kept": len(kept), "dropped": dropped}])
    if problems:
        print(f"NOT OK: the ledger does not add up; {problems[0]}")
        sys.exit(1)
    got = []
    for record, reason in dropped:
        got.append((record["id"], record.get("version", 1), reason))
    if got != [("r04", 1, "older version"), ("r14", 1, "older version"), ("r04", 2, "older version")]:
        print(f"NOT OK: the versions that lose their place are dropped, in the order in which they lose it; got {got!r}")
        sys.exit(1)
    got = []
    for record in kept[:5]:
        got.append((record["id"], record.get("version", 1)))
    if got != [("r01", 1), ("r02", 1), ("r03", 1), ("r04", 3), ("r05", 1)]:
        print(f"NOT OK: the newest version of a ticket stands where its first version stood; the first five are {got!r}")
        sys.exit(1)
    late = [{"id": "x", "text": "new", "version": 2}, {"id": "x", "text": "old", "version": 1}]
    kept_late, dropped_late = newest(late)
    got = [kept_late[0]["version"], len(dropped_late)]
    if dropped_late:
        got.append(dropped_late[0][0]["version"])
    if got != [2, 1, 1]:
        print(f"NOT OK: an older version that arrives late is the one that is dropped; kept version, drops, dropped version: {got!r}")
        sys.exit(1)

    written, ledger = run(tickets, STAGES)
    print(f"{len(RECORDS)} tickets and {len(EDITS)} later versions")
    print(f"\n{'stage':<8}{'in':<5}{'kept':<6}{'dropped':<9}reason")
    for row in ledger:
        reasons = []
        for record, reason in row["dropped"]:
            if reason not in reasons:
                reasons.append(reason)
        print(f"{row['stage']:<8}{row['in']:<5}{row['kept']:<6}{len(row['dropped']):<9}{', '.join(reasons)}")
    problems = check(ledger)
    if problems:
        print("; ".join(problems))
    else:
        print("every stage accounts for all that it got")
    print(f"written: {len(written)} examples")
    print("\nOK")
