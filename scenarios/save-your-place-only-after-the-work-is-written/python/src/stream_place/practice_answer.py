"""Answer to the practice variation: an append that is safe to repeat. An
event whose id is already in the list is not appended again. Everything
outside the marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
import sys

SIZE = 4          # events in a batch

# The stream: an id and a text for every event.
EVENTS = []
for number in range(1, 17):
    EVENTS.append((f"e{number}", f"ticket {number}"))


# --- answer begins ---
def write(sink, batch):
    """Append the events of a batch whose ids are not in the sink yet."""
    known = set()
    for key, text in sink:
        known.add(key)
    for key, text in batch:
        if key not in known:
            sink.append((key, text))
            known.add(key)
# --- answer ends ---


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
