"""Answer to the practice variation: a document that could not be read
keeps its chunks, and is reported. Everything outside the marked region
is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
import sys

# the index as the night before left it
INDEX = {
    "refunds#1": "Refunds are for annual plans.",
    "refunds#2": "Ask for a refund in the billing page.",
    "refunds#3": "A refund takes five days to arrive.",
    "refunds#4": "Refunds are possible within 60 days.",
    "refunds#5": "After 60 days a credit is given.",
    "exports#1": "An export has up to 10,000 rows.",
    "exports#2": "Exports are made as CSV files.",
    "trials#1": "A trial lasts 14 days.",
    "trials#2": "A trial needs no card.",
    "faq#1": "Plans are billed by the month.",
    "faq#2": "A seat is one person.",
}

# the documents of tonight. None: the document could not be read. An empty
# list: the page is there and has no text. Not listed: it was taken down.
TONIGHT = {
    "refunds": ["Refunds are for annual plans.",
                "Refunds are possible within 30 days.",
                "Ask for a refund in the billing page."],
    "exports": None,
    "trials": [],
}


def chunk_id(name, place):
    """The name a chunk is filed under: its document and its place."""
    return f"{name}#{place}"


def document_of(key):
    """The document of a chunk: its name up to the last # sign."""
    return key.rsplit("#", 1)[0]


def write(index, name, chunks):
    """Write a document again: the chunks that the index holds for it and
    the new text does not have are removed, and then its chunks are
    written. Returns the names of the chunks that were removed."""
    keep = []
    for place in range(1, len(chunks) + 1):
        keep.append(chunk_id(name, place))
    removed = []
    for key in sorted(index):
        if document_of(key) == name and key not in keep:
            removed.append(key)
    for key in removed:
        del index[key]
    for place, text in enumerate(chunks, start=1):
        index[chunk_id(name, place)] = text
    return removed


def held(index, name):
    """The chunks that the index holds for a document."""
    count = 0
    for key in index:
        if document_of(key) == name:
            count += 1
    return count


# --- answer begins ---
def nightly(index, documents):
    """Bring the index up to the documents of tonight. A document that
    could not be read, which is None here, keeps its chunks. Returns the
    names of the chunks that were removed, and the names of the documents
    that could not be read."""
    removed = []
    unread = []
    for name in documents:
        chunks = documents[name]
        if chunks is None:
            unread.append(name)
            continue
        removed += write(index, name, chunks)
    gone = []
    for key in sorted(index):
        if document_of(key) not in documents:
            gone.append(key)
    for key in gone:
        del index[key]
    return removed + gone, unread
# --- answer ends ---


if __name__ == "__main__":
    index = dict(INDEX)
    removed, unread = nightly(index, TONIGHT)
    lost = 2 - held(index, "exports")
    if lost != 0:
        print(f"NOT OK: exports could not be read tonight, and {lost} of its 2 chunks were "
              "removed; a document that could not be read keeps its chunks")
        sys.exit(1)
    if held(index, "trials") != 0:
        print(f"NOT OK: the page of trials has no text tonight, and {held(index, 'trials')} of its "
              "chunks are still in the index; None is not the same as an empty list")
        sys.exit(1)
    if held(index, "faq") != 0:
        print(f"NOT OK: faq is no longer listed, and {held(index, 'faq')} of its chunks are still "
              "in the index")
        sys.exit(1)
    if unread != ["exports"]:
        print(f"NOT OK: the documents that could not be read are exports and no other; "
              f"this gives {unread}")
        sys.exit(1)

    print(f"{len(removed)} chunks removed; {unread[0]} could not be read and keeps its "
          f"{held(index, unread[0])} chunks")
    print(f"removed: {', '.join(removed)}")
    print(f"the index holds {len(index)} chunks")
    print("OK")
