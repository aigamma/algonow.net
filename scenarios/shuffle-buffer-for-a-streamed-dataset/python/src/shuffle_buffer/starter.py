"""Practice: change one behavior of the worked example.

A buffer can only mix the tickets that are in it, and the files hold one
label each. So do what the loaders of large datasets do as well: read the
files in turn. Write interleaved: it hands out the first ticket of every
file, then the second of every file, and so on, until every file is used up.

Hint: count a place from 0. For every file that is longer than the place,
yield its ticket at that place, and remember that you took one. Go on while
you took one. Do not change the files.

Expected: the tickets come as b1 o1 r1 b2 o2 r2 and so on, and through the
same buffer of 4 every batch holds all three labels.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import random
import sys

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


def interleaved(files):
    """Your change goes here. As shipped it reads the files one after
    another."""
    for file in files:
        for ticket in file:
            yield ticket


if __name__ == "__main__":
    before = [list(file) for file in FILES]
    turn = list(interleaved(FILES))
    if turn[:3] != ["b1", "o1", "r1"]:
        print(f"NOT OK: the first three tickets come from the three files, b1 o1 r1; got {' '.join(turn[:3])}")
        print("Take the ticket at place 0 from every file, then the ticket at place 1 from every file, and so on.")
        sys.exit(1)
    uneven = list(interleaved([["a1", "a2", "a3"], ["b1"], ["c1", "c2"]]))
    if uneven != ["a1", "b1", "c1", "a2", "c2", "a3"]:
        print(f"NOT OK: a file that is used up is passed over and the others go on, a1 b1 c1 a2 c2 a3; got {' '.join(uneven)}")
        sys.exit(1)
    if FILES != before:
        print("NOT OK: the files have to be left as they were; this version changed them")
        sys.exit(1)

    mixed = list(shuffled(interleaved(FILES), BUFFER, random.Random(SEED)))
    print(f"the files read in turn: {' '.join(turn)}")
    print(f"in turn, and through a buffer of {BUFFER}:")
    for number, batch in enumerate(batches(mixed, BATCH), start=1):
        print(f"  batch {number}: {' '.join(batch)}   labels: {' '.join(sorted(labels_of(batch)))}")
    total = len(turn) // BATCH
    print(f"batches with one label only: {single_label_batches(mixed, BATCH)} of {total}")
    print("\nOK")
