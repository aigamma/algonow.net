"""Answer to the practice variation: a byte that cannot be read becomes
one mark, a character that is cut by a read arrives whole, and the end
of the stream has a text of its own. Everything outside the marked
region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
import codecs
import sys

STREAMS = {
    "cut": [b"re\xc3", b"\xa7u envoy\xc3", b"\xa9"],
    "bad byte": [b"re\xc3\xa7u \xff", b"envoy\xc3\xa9"],
    "ends early": [b"re\xc3\xa7u envoy\xc3"],
}
MARK = "\ufffd"


# --- answer begins ---
def relayed(reads):
    """One text for each read, and one for the end of the stream. The
    decoder keeps the bytes of an unfinished character, and writes one
    mark for bytes that cannot be read, also at the end of the stream."""
    decoder = codecs.getincrementaldecoder("utf-8")(errors="replace")
    texts = []
    for read in reads:
        texts.append(decoder.decode(read))
    texts.append(decoder.decode(b"", final=True))
    return texts
# --- answer ends ---


def shown(texts):
    """The texts of a stream in a row, as ASCII."""
    parts = []
    for text in texts:
        parts.append(ascii(text))
    return ", ".join(parts)


if __name__ == "__main__":
    try:
        got = relayed(STREAMS["bad byte"])
    except UnicodeDecodeError:
        print("NOT OK: relayed raised UnicodeDecodeError for a byte that cannot be read; "
              "the customer gets the rest of the reply, with one mark where the byte was")
        sys.exit(1)
    if "".join(got) != "re\u00e7u \ufffdenvoy\u00e9":
        print(f"NOT OK: the stream with a bad byte became {ascii(''.join(got))}; "
              "one mark stands where the byte was, and nothing else is changed")
        sys.exit(1)
    got = relayed(STREAMS["cut"])
    if MARK in "".join(got):
        print(f"NOT OK: the stream with cut characters became {ascii(''.join(got))}; "
              "a character that is cut by a read arrives whole")
        sys.exit(1)
    got = relayed(STREAMS["ends early"])
    if "".join(got) != "re\u00e7u envoy\ufffd":
        print(f"NOT OK: the stream that ends inside a character became {ascii(''.join(got))}; "
              "it ends with one mark, so that the customer sees that something is missing")
        sys.exit(1)
    got = relayed(STREAMS["cut"])
    if got != ["re", "\u00e7u envoy", "\u00e9", ""]:
        print(f"NOT OK: the stream with cut characters came as {shown(got)}; "
              "one text for each read, as it arrives, and one for the end of the stream")
        sys.exit(1)

    print(f"{len(STREAMS)} streams; a byte that cannot be read becomes one mark, "
          "and the rest of the reply arrives")
    for name, reads in STREAMS.items():
        print(f"  {name:<12}{shown(relayed(reads))}")
    print("OK")
