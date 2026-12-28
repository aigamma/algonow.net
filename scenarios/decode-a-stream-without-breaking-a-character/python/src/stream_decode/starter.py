"""Practice: change one behavior of the worked example.

The worked example raises UnicodeDecodeError when a stream has a byte
that is no UTF-8 at all, or ends inside a character. For a file that is
loaded, that is right. For a reply that a customer is reading, it means
that the rest of the reply is lost. Change relayed so that a byte that
cannot be read becomes one mark and the rest arrives, while a character
that is cut by a read still arrives whole. relayed gives one text for
each read, as it arrives, and one more for the end of the stream: a
mark when the stream ended inside a character, and an empty text
otherwise.

Expected:   bad byte    're\xe7u \ufffd', 'envoy\xe9', ''
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import codecs
import sys

STREAMS = {
    "cut": [b"re\xc3", b"\xa7u envoy\xc3", b"\xa9"],
    "bad byte": [b"re\xc3\xa7u \xff", b"envoy\xc3\xa9"],
    "ends early": [b"re\xc3\xa7u envoy\xc3"],
}
MARK = "\ufffd"


def relayed(reads):
    """Your change goes here. As shipped: the worked example, which
    raises UnicodeDecodeError for a byte that cannot be read."""
    decoder = codecs.getincrementaldecoder("utf-8")()
    texts = []
    for read in reads:
        texts.append(decoder.decode(read))
    decoder.decode(b"", final=True)
    return texts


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
