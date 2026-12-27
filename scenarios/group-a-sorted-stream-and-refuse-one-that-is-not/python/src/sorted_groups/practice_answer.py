"""Answer to the practice variation: the records of two sorted files are
read in their common order. Everything outside the marked region is the
practice starter, unchanged.
Run alone: python practice_answer.py
"""
import heapq
import sys

# the usage records of one day as they came: two files, each sorted by
# customer. A record is a customer and the tokens of one request.
FIRST = [("acme", 1200), ("acme", 800), ("birch", 500), ("cedar", 2000), ("cedar", 300)]
SECOND = [("acme", 400), ("birch", 500), ("dune", 900)]


def customer_of(record):
    """The customer of a record: what the files are sorted by."""
    return record[0]


def groups(stream):
    """The rule: the total of every customer of a sorted stream. A
    customer that comes after a later one raises a ValueError that says
    where."""
    out = []
    current = None
    total = 0
    for place, (customer, tokens) in enumerate(stream, start=1):
        if customer != current:
            if current is not None:
                if customer < current:
                    raise ValueError(f"record {place} is {customer}, after {current}: "
                                     "the stream is not sorted by customer")
                out.append((current, total))
            current = customer
            total = 0
        total += tokens
    if current is not None:
        out.append((current, total))
    return out


def told(pairs):
    """Customers and their totals as one line of text."""
    parts = []
    for customer, total in pairs:
        parts.append(f"{customer} {total}")
    return ", ".join(parts)


def used(stream):
    """The tokens of every record of a stream."""
    count = 0
    for customer, tokens in stream:
        count += tokens
    return count


# --- answer begins ---
def read(first, second):
    """The records of two sorted files in their common order: the next
    record is always the one of the two waiting records whose customer
    comes first."""
    return list(heapq.merge(first, second, key=customer_of))
# --- answer ends ---


if __name__ == "__main__":
    first = list(FIRST)
    second = list(SECOND)
    stream = list(read(first, second))
    try:
        totals = groups(stream)
    except ValueError as error:
        print(f"NOT OK: the job stops: {error}")
        sys.exit(1)
    if sorted(stream) != sorted(FIRST + SECOND):
        print(f"NOT OK: {len(stream)} records are read, of {len(FIRST) + len(SECOND)}; "
              "two requests of one customer with as many tokens are two records")
        sys.exit(1)
    if first != FIRST or second != SECOND:
        print("NOT OK: read changed a list that it was given; return a new list")
        sys.exit(1)

    print(f"{len(stream)} records in their common order")
    print(told(totals))
    billed = sum(dict(totals).values())
    print(f"{billed} tokens are billed, of {used(FIRST) + used(SECOND)} that were used")
    print("OK")
