"""Worked example: account for every record at every stage of a pipeline.

Orbit's nightly pipeline turns exported tickets into training examples in
four stages: parse, filter, dedupe, and a join with the labels. It printed
one line, the number of examples written. For three weeks that number was
lower than before and nobody saw it, because nobody knew what it should
be. A change in the label export had left every ticket of the billing
product without a label, and the join dropped them without a word. This
file makes every stage return what it drops, with a reason, and keeps a
ledger that has to add up.

Input: 24 tickets and the labels of 18 of them, inline.
Output: the ledger of the four stages, the drops by reason and product,
and what is written of each product.
Run alone: python solution.py
"""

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


STAGES = [("parse", parse), ("filter", long_enough), ("dedupe", dedupe), ("join", join)]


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


def shipped(records):
    """What shipped: the same four stages, and one number at the end."""
    current = records
    for name, stage in STAGES:
        current, dropped = stage(current)
    return len(current)


if __name__ == "__main__":
    written, ledger = run(RECORDS, STAGES)
    products = []
    for record in RECORDS:
        if record["product"] not in products:
            products.append(record["product"])
    products.sort()
    print(f"{len(RECORDS)} tickets, {len(LABELS)} labels in the export")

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

    counts = tally(ledger, "product")
    line = f"\n{'dropped for':<13}"
    for product in products:
        line += f"{product:<9}"
    print(line.rstrip())
    for reason in counts:
        line = f"{reason:<13}"
        for product in products:
            line += f"{counts[reason].get(product, 0):<9}"
        print(line.rstrip())

    print(f"\n{'product':<9}{'in':<5}{'written':<9}share")
    for product in products:
        came = count(RECORDS, product)
        wrote = count(written, product)
        print(f"{product:<9}{came:<5}{wrote:<9}{wrote / came:.1%}")

    print(f"\nas shipped, the pipeline printed one line: {shipped(RECORDS)} examples written")
    assert shipped(RECORDS) == len(written) == 12
    assert problems == []
    assert counts["no label"] == {"billing": 5, "app": 1}
    assert count(written, "billing") == 0 and count(RECORDS, "billing") == 5
    print("\nOK")
