"""Group a sorted stream, and refuse one that is not.

Orbit bills its customers by the tokens they used in a day. The job reads
the usage records of the day, which come sorted by customer, and adds up
the tokens in one pass: when the customer changes, it writes the total of
the one before. One day the records came as two files, each sorted, and
the job read one after the other. A customer in both files got two
totals, and the table kept the last one. Nothing failed, and customers
were billed for a part of what they used.

The rule: keep the customer whose group is open, and write its total when
the customer changes. A customer that comes after a later one means that
the stream is not sorted: stop there, and say where. A total that may be
half of the truth is not written.

Run alone: python solution.py
"""

# the usage records of one day in the order they were read: a customer,
# and the tokens of one request. The first five are the first file.
STREAM = [
    ("acme", 1200), ("acme", 800), ("birch", 500), ("cedar", 2000), ("cedar", 300),
    ("acme", 400), ("birch", 700), ("dune", 900),
]


def groups_as_shipped(stream):
    """What shipped: the total of every run of records with one customer,
    in the order of the stream."""
    out = []
    current = None
    total = 0
    for customer, tokens in stream:
        if customer != current:
            if current is not None:
                out.append((current, total))
            current = customer
            total = 0
        total += tokens
    if current is not None:
        out.append((current, total))
    return out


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


if __name__ == "__main__":
    print(f"{len(STREAM)} records of two files, read one after the other")
    print()
    print("as shipped, a total is written whenever the customer changes")
    shipped = groups_as_shipped(STREAM)
    print(f"  {told(shipped)}")
    table = dict(shipped)
    print(f"  the table keeps the last total of a customer: {told(table.items())}")
    print(f"  {sum(table.values())} tokens are billed, of {used(STREAM)} that were used")
    print("with the rule, a customer that comes after a later one stops the job")
    try:
        groups(STREAM)
    except ValueError as error:
        print(f"  refused: {error}")
    ruled = groups(sorted(STREAM))
    print(f"  with the records in order: {told(ruled)}")
    print(f"  {sum(dict(ruled).values())} tokens are billed, of {used(STREAM)} that were used")

    assert len(STREAM) == 8 and used(STREAM) == 6800, "the stream is as it was read"
    assert len(shipped) == 6 and len(table) == 4, "as shipped two customers got two totals"
    assert table["acme"] == 400 and table["birch"] == 700, "and the table kept the last of them"
    assert ruled == [("acme", 2400), ("birch", 1200), ("cedar", 2300), ("dune", 900)], "in order"
    assert groups([]) == [] and groups([("acme", 5)]) == [("acme", 5)], "none and one"
    assert groups([("a", 1), ("b", 2), ("b", 3)]) == [("a", 1), ("b", 5)], "the last group too"
    assert groups_as_shipped(sorted(STREAM)) == ruled, "on a sorted stream the two agree"
    assert dict([("a", 1), ("a", 2)]) == {"a": 2}, "dict keeps the last value of a key"
    assert "acme" < "birch" and "Zed" < "acme", "text is compared letter by letter"
    print("OK")
