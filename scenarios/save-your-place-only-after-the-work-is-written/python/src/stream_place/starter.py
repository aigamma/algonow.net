"""Practice: change one behavior of the worked example.

Another sink is a file that can only be appended to: here, a list of
events. With the rule, a job that is killed and started again writes some
events a second time, and in a list that is a second copy. Change write
so that an event whose id is already in the list is not appended again.
As the file is written, write appends every event it is handed.

Expected: 16 events are in the list, with 16 different ids
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

SIZE = 4          # events in a batch

# The stream: an id and a text for every event.
EVENTS = []
for number in range(1, 17):
    EVENTS.append((f"e{number}", f"ticket {number}"))


def write(sink, batch):
    """Your change goes here. As shipped: every event is appended."""
    for key, text in batch:
        sink.append((key, text))


if __name__ == "__main__":
    sink = []
    write(sink, EVENTS[0:4])
    write(sink, EVENTS[0:4])
    if len(sink) != 4:
        print(f"NOT OK: a batch that is written twice leaves each of its 4 events once; "
              f"got {len(sink)} events")
        sys.exit(1)
    sink = []
    write(sink, [("e1", "login fails"), ("e2", "login fails")])
    if len(sink) != 2:
        print(f"NOT OK: two events with the same text and different ids are both kept; "
              f"got {sink}")
        sys.exit(1)
    sink = []
    write(sink, [("e1", "first text"), ("e1", "second text")])
    write(sink, [("e1", "third text")])
    if sink != [("e1", "first text")]:
        print(f"NOT OK: an id that is already in the list is not appended again, whatever its "
              f"text; got {sink}")
        sys.exit(1)
    sink = []
    write(sink, EVENTS[0:4])
    write(sink, EVENTS[2:6])
    if sink != EVENTS[0:6]:
        print(f"NOT OK: a batch that is half new adds its new half, in order; got {len(sink)} "
              f"events")
        sys.exit(1)

    sink, place, handed = [], 0, 0
    write(sink, EVENTS[0:SIZE])        # the first run: a batch, and then its place
    place, handed = SIZE, SIZE
    write(sink, EVENTS[SIZE:SIZE + 2])     # two events of the next batch, and the job is killed
    handed += 2
    while place < len(EVENTS):         # the second run starts at the place that was saved
        batch = EVENTS[place:place + SIZE]
        write(sink, batch)
        handed += len(batch)
        place += SIZE
    ids = set()
    for key, text in sink:
        ids.add(key)
    print(f"batches of {SIZE}, a kill, and a new start: {handed} events were handed to write")
    print(f"{len(sink)} events are in the list, with {len(ids)} different ids")
    print("OK")
