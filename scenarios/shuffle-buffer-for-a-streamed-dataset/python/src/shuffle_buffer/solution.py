"""Worked example: shuffle a stream with a buffer.

Orbit trains a ticket classifier on a dataset that is too large to hold in
memory, so the loader reads it as a stream. The export wrote the tickets by
label: a file of billing tickets, a file of outage tickets, a file of refund
tickets. The loader read the files one after another, so every batch held one
label, and the model was pulled one way for hundreds of steps and then
another. This file mixes the stream with a buffer: it holds a few tickets,
hands out one of them at random, and puts the next ticket of the stream in
its place.

Input: three files of four tickets, inline. The first letter of a ticket is
its label.
Output: the batches as shipped and with the buffer, how many of them hold one
label only, and how far the buffer moved a ticket.
Run alone: python solution.py
"""
import random

# Three files, as the export wrote them. The first letter of a ticket is its
# label: b is billing, o is outage, r is refund.
FILES = [
    ["b1", "b2", "b3", "b4"],
    ["o1", "o2", "o3", "o4"],
    ["r1", "r2", "r3", "r4"],
]
BUFFER = 4          # the tickets the buffer holds
BATCH = 4           # the tickets in a batch
SEED = 0


def in_order(files):
    """What shipped: the files are read one after another."""
    for file in files:
        for ticket in file:
            yield ticket


def shuffled(stream, size, rng):
    """Hand out the items of a stream in a mixed order, holding at most
    `size` of them at any time."""
    if size < 1:
        raise ValueError("the buffer has to hold at least 1 item")
    buffer = []
    for item in stream:
        if len(buffer) < size:
            buffer.append(item)
            continue
        spot = rng.randrange(size)
        yield buffer[spot]
        buffer[spot] = item
    rng.shuffle(buffer)
    for item in buffer:
        yield item


def batches(stream, size):
    """Cut a stream into lists of `size` items. The last one may be shorter."""
    batch = []
    for item in stream:
        batch.append(item)
        if len(batch) == size:
            yield batch
            batch = []
    if batch:
        yield batch


def labels_of(batch):
    """The labels in a batch: the first letters of its tickets."""
    found = set()
    for ticket in batch:
        found.add(ticket[0])
    return found


def single_label_batches(stream, size):
    """How many batches of a stream hold one label only."""
    count = 0
    for batch in batches(stream, size):
        if len(labels_of(batch)) == 1:
            count += 1
    return count


if __name__ == "__main__":
    plain = list(in_order(FILES))
    mixed = list(shuffled(in_order(FILES), BUFFER, random.Random(SEED)))
    for title, order in (("as shipped, in the order of the files:", plain), (f"with a buffer of {BUFFER}:", mixed)):
        print(title)
        for number, batch in enumerate(batches(order, BATCH), start=1):
            print(f"  batch {number}: {' '.join(batch)}   labels: {' '.join(sorted(labels_of(batch)))}")
    total = len(plain) // BATCH
    print(f"batches with one label only: {single_label_batches(plain, BATCH)} of {total} as shipped, {single_label_batches(mixed, BATCH)} of {total} with the buffer")

    early = late = 0
    for place, ticket in enumerate(mixed):
        early = max(early, plain.index(ticket) - place)
        late = max(late, place - plain.index(ticket))
    print(f"a ticket came out at most {early} places early and {late} places late: a buffer of {BUFFER} can do no more than {BUFFER - 1} early")
    try:
        list(shuffled(in_order(FILES), 0, random.Random(SEED)))
    except ValueError as error:
        print(f"a buffer of 0 is refused: {error}")

    assert sorted(mixed) == sorted(plain), "every ticket comes out exactly once"
    assert early <= BUFFER - 1
    assert "r" not in labels_of(mixed[:BATCH]), "no refund ticket was within reach of the buffer for the first batch"
    assert list(shuffled(in_order(FILES), 1, random.Random(SEED))) == plain, "a buffer of 1 changes nothing"
    print("\nOK")
