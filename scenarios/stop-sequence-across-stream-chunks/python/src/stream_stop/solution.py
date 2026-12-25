"""Worked example: stop a streamed reply at a stop sequence split across chunks.

Orbit streams the assistant's reply to the customer while the model is still
generating it. A stop sequence marks where the reply has to end: here, the
start of a made-up next turn. What shipped looked for the stop sequence inside
each chunk on its own. In production the sequence arrived split across two
chunks, nothing matched, and the customer was shown a conversation the model
had invented. This file streams the same chunks both ways.

Input: six chunks of one reply and a stop sequence, inline.
Output: what each way sends on, piece by piece, and two edge cases.
Run alone: python solution.py
"""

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


def stream_chunk_by_chunk(chunks, stop):
    """What shipped: look for the stop sequence inside each chunk on its own."""
    for chunk in chunks:
        position = chunk.find(stop)
        if position != -1:
            if position > 0:
                yield chunk[:position]
            return
        yield chunk


def show(pieces):
    """The pieces as one line of quoted strings, with line breaks made visible."""
    quoted = []
    for piece in pieces:
        quoted.append(repr(piece))
    return "  ".join(quoted) or "(nothing)"


if __name__ == "__main__":
    print(f"{len(CHUNKS)} chunks arrive; the stop sequence is {STOP!r}")
    print(f"  {show(CHUNKS)}")

    shipped = list(stream_chunk_by_chunk(CHUNKS, STOP))
    print(f"\nwhat shipped looked inside each chunk on its own and sent {len(shipped)} pieces:")
    print(f"  {''.join(shipped)!r}")

    pieces = list(stream_until_stop(CHUNKS, STOP))
    print(f"\nholding back what could be the start of the stop sequence sends {len(pieces)} pieces:")
    print(f"  {show(pieces)}")
    print(f"  {''.join(pieces)!r}")

    lookalike = ["Reset it.\nUs", "e the pin."]
    print(f"\na chunk that only looks like the start: {show(lookalike)}")
    print(f"  {show(stream_until_stop(lookalike, STOP))}")
    cut_short = ["Reset it.", "\nUs"]
    print(f"a reply that ends while text is held back: {show(cut_short)}")
    print(f"  {show(stream_until_stop(cut_short, STOP))}")

    try:
        list(stream_until_stop(CHUNKS, ""))
    except ValueError as error:
        print(f"\nrejected: {error}")

    assert "".join(pieces) == "Restart the router."
    assert STOP in "".join(shipped), "what shipped sent the stop sequence and everything after it"
    assert "".join(stream_until_stop(lookalike, STOP)) == "".join(lookalike), "nothing is lost when it was no stop sequence"
    print("\nOK")
