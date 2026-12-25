"""Answer to the practice variation: stream_until_any_stop ends the reply at
whichever of several stop sequences comes first. Everything outside the marked
region is the practice starter, unchanged.
Run alone: python practice_answer.py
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


# --- answer begins ---
def stream_until_any_stop(chunks, stops):
    """Yield the reply piece by piece up to whichever stop sequence comes
    first, never showing a part of any of them."""
    if not stops or "" in stops:
        raise ValueError("every stop sequence needs at least one character")
    buffer = ""
    for chunk in chunks:
        buffer += chunk
        earliest = -1
        for stop in stops:
            position = buffer.find(stop)
            if position != -1 and (earliest == -1 or position < earliest):
                earliest = position
        if earliest != -1:
            if earliest > 0:
                yield buffer[:earliest]
            return
        keep = 0
        for stop in stops:
            keep = max(keep, held_back(buffer, stop))
        if len(buffer) > keep:
            yield buffer[:len(buffer) - keep]
        buffer = buffer[len(buffer) - keep:]
    if buffer:
        yield buffer
# --- answer ends ---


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
