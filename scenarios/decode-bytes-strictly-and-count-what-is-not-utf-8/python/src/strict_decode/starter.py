"""Practice: change one behavior of the worked example.

The new helpdesk begins every export file with a byte order mark: three
bytes that say that the file is UTF-8. Read as plain UTF-8, they become
one invisible character at the start of the first record. As the file is
written, text_of reads plain UTF-8, so the first ticket of a file has an
id that matches nothing. Change text_of so that a mark at the start is
skipped, and nothing else is.

Hint: the encoding "utf-8-sig" reads UTF-8 and skips a mark at the
start, if there is one.

Expected: 3 of 4 ids are known.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

# four records of one export file: the first one begins with the byte order mark
RECORDS = [
    b"\xef\xbb\xbfid-1001 caf\xc3\xa9 order not delivered",
    b"id-1002 the invoice is wrong",
    b"id-1003 na\xc3\xafve question about the plan",
    b"id-9001 a ticket of another team",
]
KNOWN = {"id-1001", "id-1002", "id-1003"}


def text_of(data):
    """Your change goes here. As shipped: the bytes, read strictly as
    plain UTF-8."""
    return data.decode("utf-8")


if __name__ == "__main__":
    got = text_of(b"\xef\xbb\xbfid-1")
    if got != "id-1":
        print(f"NOT OK: a mark at the start is skipped: 'id-1'; got {ascii(got)}")
        sys.exit(1)
    got = text_of(b"id-2")
    if got != "id-2":
        print(f"NOT OK: a record without a mark keeps its first sign: 'id-2'; got {ascii(got)}")
        sys.exit(1)
    got = text_of(b"id-3 \xef\xbb\xbf mark")
    if got != "id-3 \ufeff mark":
        print(f"NOT OK: a mark that is not at the start stays; got {ascii(got)}")
        sys.exit(1)
    try:
        got = text_of(b"\xef\xbc\x81 urgent")
    except UnicodeDecodeError:
        got = "an error"
    if got != "\uff01 urgent":
        print(f"NOT OK: a character that begins with the byte EF is no mark; got {ascii(got)}")
        sys.exit(1)

    print(f"{len(RECORDS)} records of one file, which begins with a byte order mark\n")
    known = 0
    for data in RECORDS:
        ticket = text_of(data).split()[0]
        print(f"{ascii(ticket):<16}{'known' if ticket in KNOWN else 'not known'}")
        known += ticket in KNOWN
    print(f"\n{known} of {len(RECORDS)} ids are known")
    print("\nOK")
