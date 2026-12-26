"""Answer to the practice variation: ids counts how often each id has been
made, and gives a later chunk with the same text a number at the end.
Everything outside the marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
import hashlib
import sys

DOCUMENT = "handbook"

CHUNKS = [
    "Orders ship in two working days.",
    "Keep the receipt.",
    "Returns are accepted for 60 days.",
    "Keep the receipt.",
    "Refunds go to the card that was used.",
    "Keep  the receipt.",                      # the same words, with two spaces
]


def id_by_content(document, place, text):
    """The document and the start of a hash of the chunk's own text. The
    place plays no part. The text is hashed with single spaces, so that a
    new line break in the source does not make a new id."""
    words = " ".join(text.split())
    digest = hashlib.sha256(words.encode("utf-8")).hexdigest()
    return f"{document}-{digest[:12]}"


# --- answer begins ---
def ids(document, chunks):
    """The id of each chunk, in order. The first chunk with a text keeps
    the id of the text; a later one gets its number at the end."""
    seen = {}
    out = []
    for place, text in enumerate(chunks):
        plain = id_by_content(document, place, text)
        seen[plain] = seen.get(plain, 0) + 1
        if seen[plain] == 1:
            out.append(plain)
        else:
            out.append(f"{plain}-{seen[plain]}")
    return out
# --- answer ends ---


if __name__ == "__main__":
    plain = id_by_content(DOCUMENT, 0, "Keep the receipt.")
    got = ids(DOCUMENT, ["Keep the receipt.", "Gift cards cannot be returned.", "Keep the receipt."])
    if len(set(got)) != 3:
        print(f"NOT OK: two chunks with the same text need two ids; got {len(set(got))} different ids for 3 chunks")
        sys.exit(1)
    if got[0] != plain:
        print(f"NOT OK: the first chunk with a text keeps the id without a number, so that the ids in use stay good; got {got[0]}")
        sys.exit(1)
    got = ids(DOCUMENT, ["Keep the receipt.", "Keep the receipt.", "Keep the receipt."])
    if got != [plain, plain + "-2", plain + "-3"]:
        print(f"NOT OK: the second chunk with a text gets -2 at the end of its id, and the third -3; got the endings {[one[len(plain):] for one in got]}")
        sys.exit(1)
    got = ids(DOCUMENT, ["Keep the receipt.", "Keep  the receipt."])
    if got != [plain, plain + "-2"]:
        print(f"NOT OK: texts with the same words are the same text, whatever their spaces; got the endings {[one[len(plain):] for one in got]}")
        sys.exit(1)

    before = []
    for place, text in enumerate(CHUNKS):
        before.append(id_by_content(DOCUMENT, place, text))
    made = ids(DOCUMENT, CHUNKS)
    print(f"{len(CHUNKS)} chunks, and one sentence three times")
    print(f"without the change: {len(set(before))} different ids")
    print(f"with the change:    {len(set(made))} different ids")
    for chunk_id, text in zip(made, CHUNKS):
        print(f"  {chunk_id:<26}{text}")
    print("\nOK")
