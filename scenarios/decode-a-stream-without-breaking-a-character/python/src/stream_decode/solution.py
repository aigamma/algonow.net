"""Decode a stream without breaking a character.

Orbit's gateway passes the reply of the model on to the browser while
it arrives. What arrives is bytes, and a read from the network ends
where it ends. The gateway that shipped turned each read into text on
its own. A euro sign is three bytes and an e with a circumflex is two.
When a read ended inside one of them, the customer saw marks for bytes
that could not be read, where the sign had been.

The rule: one decoder for the whole stream. It gives back the
characters that are complete, and keeps the bytes of an unfinished one
until the next read. When the stream is over it is told so, and a
stream that ended inside a character is an error that is seen.

Run alone: python solution.py
"""
import codecs

REPLY = "Votre remboursement de 12 \u20ac est pr\u00eat."
CUTS = [10, 27, 37]
MARK = "\ufffd"


def reads_of(data, cuts):
    """The bytes of a reply as the network hands them over: cut at the
    given places."""
    reads = []
    start = 0
    for cut in cuts + [len(data)]:
        reads.append(data[start:cut])
        start = cut
    return reads


def decoded_alone(reads):
    """What shipped: each read is turned into text on its own, with a
    mark for bytes that cannot be read."""
    texts = []
    for read in reads:
        texts.append(read.decode("utf-8", errors="replace"))
    return texts


def decoded_in_step(reads):
    """The rule: one decoder for the whole stream. It keeps the bytes of
    an unfinished character until the next read. The last call tells it
    that the stream is over, and it raises UnicodeDecodeError when the
    stream ended inside a character."""
    decoder = codecs.getincrementaldecoder("utf-8")()
    texts = []
    for read in reads:
        texts.append(decoder.decode(read))
    decoder.decode(b"", final=True)
    return texts


def marks(texts):
    """How many marks for unreadable bytes the texts have."""
    return "".join(texts).count(MARK)


if __name__ == "__main__":
    data = REPLY.encode("utf-8")
    reads = reads_of(data, CUTS)
    alone = decoded_alone(reads)
    in_step = decoded_in_step(reads)
    print(f"{len(REPLY)} characters, {len(data)} bytes, and {len(reads)} reads from the network")
    print()
    print("as shipped, each read is turned into text alone")
    for read, text in zip(reads, alone, strict=True):
        print(f"  {read!r:<28}{ascii(text)}")
    print(f"  {marks(alone)} marks for bytes that could not be read")
    print("with the rule, one decoder keeps the bytes of an unfinished character")
    for read, text in zip(reads, in_step, strict=True):
        print(f"  {read!r:<28}{ascii(text)}")
    print(f"  {marks(in_step)} marks, and the text is the reply: {''.join(in_step) == REPLY}")
    try:
        decoded_in_step(reads[:3])
    except UnicodeDecodeError as error:
        print(f"a stream that stops after 3 reads: UnicodeDecodeError, {error.reason}")

    assert "".join(in_step) == REPLY and marks(in_step) == 0, "the reply arrives as it was sent"
    assert marks(alone) == 5, "five bytes of two characters became marks"
    assert len("\u20ac".encode("utf-8")) == 3 and len("\u00ea".encode("utf-8")) == 2
    assert in_step[1] == "oursement de 12 " and in_step[2] == "\u20ac est pr", "one byte waits"
    for cut in range(1, len(data)):
        assert "".join(decoded_in_step(reads_of(data, [cut]))) == REPLY, "wherever the cut is"
    assert b"\x80abc".decode("utf-8", "replace") == "\ufffdabc", "from the documentation"
    print("OK")
