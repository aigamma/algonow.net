"""Answer to the practice variation: the bytes are read as UTF-8, and a
byte order mark at the start is skipped. Everything outside the marked
region is the practice starter, unchanged.
Run alone: python practice_answer.py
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


# --- answer begins ---
def text_of(data):
    """The bytes, read strictly as UTF-8, without a byte order mark at
    the start if there is one."""
    return data.decode("utf-8-sig")
# --- answer ends ---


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
