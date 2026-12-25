"""Practice: change one behavior of the worked example.

A model can run on in more than one way: it can invent the customer's next
turn, or start a second turn of its own. Write stream_until_any_stop: it takes
a list of stop sequences and ends the reply at whichever comes first, never
showing a part of any of them.

Hint: two things change. Where the worked function looks for one stop
sequence, loop over the list and keep the earliest position found. Where it
asks held_back how much to keep, loop over the list and keep the largest
answer. Everything else is the worked function.

Expected: with the stop sequences '\nUser:' and '\nAssistant:', the second
reply below ends at 'Step one.' although its stop sequence arrives split
across two chunks.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

# One reply, in the chunks the gateway delivered. "\n" is a line break.
CHUNKS = ["Restart", " the router", ".\nUs", "er: thanks", "\nAssistant: You", " are welcome."]
STOP = "\nUser:"


def held_back(text, stop):
    """How many characters at the end of `text` could be the start of `stop`."""
    longest = min(len(text), len(stop) - 1)
    for size in range(longest, 0, -1):              # try the longest possible start first
        if text.endswith(stop[:size]):
            return size
    return 0


def stream_until_stop(chunks, stop):
    """Yield the reply piece by piece up to the stop sequence: never past it,
    and never showing a part of it."""
    if not stop:
        raise ValueError("the stop sequence is empty")
    buffer = ""
    for chunk in chunks:
        buffer += chunk
        position = buffer.find(stop)                # -1 when the stop sequence is not there
        if position != -1:
            if position > 0:
                yield buffer[:position]
            return                                  # end the stream; no more chunks are read
        keep = held_back(buffer, stop)
        if len(buffer) > keep:
            yield buffer[:len(buffer) - keep]
        buffer = buffer[len(buffer) - keep:]
    if buffer:
        yield buffer                                # the reply ended; what was held was no stop sequence


def show(pieces):
    """The pieces as one line of quoted strings, with line breaks made visible."""
    quoted = []
    for piece in pieces:
        quoted.append(repr(piece))
    return "  ".join(quoted) or "(nothing)"


def stream_until_any_stop(chunks, stops):
    """Your change goes here: yield the reply piece by piece up to whichever
    stop sequence comes first, never showing a part of any of them."""
    return stream_until_stop(chunks, stops[0])


if __name__ == "__main__":
    stops = [STOP, "\nAssistant:"]
    second = ["Step one", ".\nAssis", "tant: Step two", ".\nUser: ok"]
    got = "".join(stream_until_any_stop(second, stops))
    if got != "Step one.":
        print(f"NOT OK: with both stop sequences the second reply ends at 'Step one.'; got {got!r}")
        print("Keep the earliest position of any stop sequence, and hold back the longest possible start of any of them.")
        sys.exit(1)
    got = "".join(stream_until_any_stop(["A\nAssistant: B\nUser: C"], stops))
    if got != "A":
        print(f"NOT OK: the stop sequence that comes first in the text wins, whatever its place in the list; got {got!r}")
        sys.exit(1)

    print(f"two stop sequences: {show(stops)}")
    print(f"the first reply still ends where it did: {''.join(stream_until_any_stop(CHUNKS, stops))!r}")
    print(f"the second reply arrives as: {show(second)}")
    print(f"  with both stop sequences: {show(stream_until_any_stop(second, stops))}")
    print(f"  with only the first one:  {show(stream_until_stop(second, STOP))}")

    assert "".join(stream_until_any_stop(CHUNKS, stops)) == "Restart the router."
    assert "".join(stream_until_any_stop(second, [STOP])) == "".join(stream_until_stop(second, STOP)), "a list of one is the worked function"
    print("\nOK")
