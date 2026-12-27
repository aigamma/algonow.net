"""Worked example: decode bytes strictly, and count what is not UTF-8.

Orbit's support tickets come from two helpdesks, as bytes. The new one
writes UTF-8. The old one writes Windows-1252, in which a letter with an
accent is a single byte. The loader that shipped read everything as
UTF-8 and told Python to ignore what it could not decode. Every accented
letter and every euro sign from the old helpdesk vanished without a word,
the model was trained on those texts, and nobody knew how many there
were.

The rule: decode strictly, so that a record that is not UTF-8 raises an
error and loses nothing. Such a record is read with the second encoding
that is known, strictly too. A record that fits neither is set aside
with its bytes untouched. And every kind is counted.

Input: seven records as bytes. All inline; \\x and two signs stand for
one byte that is not a plain letter.
Output: each record as shipped and by the rule, shown with ascii(), which
writes a character outside plain letters by its number.
Run alone: python solution.py
"""

RECORDS = [
    b"the invoice is wrong",
    b"caf\xc3\xa9 order not delivered",
    b"na\xc3\xafve question about the plan",
    b"\xe2\x82\xac 20 refund please",
    b"caf\xe9 order not delivered",
    b"price is 20 \x80 too high",
    b"broken \x81 record",
]
ENCODINGS = ("utf-8", "cp1252")     # tried in this order; cp1252 is Windows-1252


def ignoring(data):
    """What shipped: UTF-8, with every byte that does not decode dropped."""
    return data.decode("utf-8", errors="ignore")


def decode(data):
    """The text of a record, and the encoding that it was read with. Each
    encoding is tried strictly, in order. None for both when none fits."""
    for encoding in ENCODINGS:
        try:
            return data.decode(encoding), encoding
        except UnicodeDecodeError:
            pass
    return None, None


if __name__ == "__main__":
    print(f"{len(RECORDS)} records as bytes, read as shipped and by the rule\n")
    print(f"{'as shipped':<36}{'read as':<9}by the rule")
    counts = {"utf-8": 0, "cp1252": 0, None: 0}
    dropped = 0
    for data in RECORDS:
        shipped = ignoring(data)
        text, encoding = decode(data)
        counts[encoding] += 1
        dropped += len(data) - len(shipped.encode("utf-8"))
        if text is None:
            print(f"{ascii(shipped):<36}{'neither':<9}set aside, with its {len(data)} bytes")
        else:
            print(f"{ascii(shipped):<36}{encoding:<9}{ascii(text)}")

    print(f"\nas shipped: {dropped} bytes dropped without a word")
    print(f"by the rule: {counts['utf-8']} records read as utf-8, {counts['cp1252']} as cp1252,",
          f"and {counts[None]} set aside")

    assert ignoring(b"caf\xe9") == "caf", "as shipped the accented letter is gone"
    assert decode(b"caf\xe9") == ("caf\u00e9", "cp1252"), "by the rule: the second encoding"
    assert decode(b"caf\xc3\xa9") == ("caf\u00e9", "utf-8"), "the same word in UTF-8: the first"
    assert decode(b"broken \x81 record") == (None, None), "a byte that fits neither"
    assert (dropped, counts["utf-8"], counts["cp1252"], counts[None]) == (3, 4, 2, 1)
    print("\nOK")
