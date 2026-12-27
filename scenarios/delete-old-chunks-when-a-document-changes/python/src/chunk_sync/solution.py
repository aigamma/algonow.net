"""Delete old chunks when a document changes.

Orbit's assistant answers from an index of chunks. A chunk is filed under
the name of its document and its place in it, and a nightly job writes
the chunks of every document that changed. The refund policy was cut from
five chunks to three, so the job wrote three, and the old fourth and
fifth stayed where they were. The assistant went on quoting a refund
window that the policy no longer has.

The rule: when a document is written again, remove every chunk that the
index holds for it and the new text does not have. When a document is
taken down, remove all of its chunks. Count what was removed.

Run alone: python solution.py
"""

# the documents as they were, and as they are now: a list of chunks each
BEFORE = {
    "refunds": ["Refunds are for annual plans.",
                "Ask for a refund in the billing page.",
                "A refund takes five days to arrive.",
                "Refunds are possible within 60 days.",
                "After 60 days a credit is given."],
    "exports": ["An export has up to 10,000 rows.",
                "Exports are made as CSV files."],
    "trials": ["A trial lasts 14 days.",
               "A trial needs no card."],
}
NOW = {
    "refunds": ["Refunds are for annual plans.",
                "Refunds are possible within 30 days.",
                "Ask for a refund in the billing page."],
    "exports": ["An export has up to 10,000 rows.",
                "Exports are made as CSV files.",
                "Large exports are sent by mail."],
}

QUESTION = "within how many days are refunds possible"


def chunk_id(name, place):
    """The name a chunk is filed under: its document and its place."""
    return f"{name}#{place}"


def document_of(key):
    """The document of a chunk: its name up to the last # sign."""
    return key.rsplit("#", 1)[0]


def write_as_shipped(index, name, chunks):
    """What shipped: every chunk of the document is written, and nothing
    is removed."""
    for place, text in enumerate(chunks, start=1):
        index[chunk_id(name, place)] = text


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
    write_as_shipped(index, name, chunks)
    return removed


def nightly(index, documents, by_the_rule):
    """Bring the index up to the documents of today. Returns the names of
    the chunks that were removed."""
    removed = []
    for name in documents:
        if by_the_rule:
            removed += write(index, name, documents[name])
        else:
            write_as_shipped(index, name, documents[name])
    if by_the_rule:
        gone = []
        for key in sorted(index):
            if document_of(key) not in documents:
                gone.append(key)
        for key in gone:
            del index[key]
        removed += gone
    return removed


def found(index, question, count):
    """The chunks that share the most words with a question, the most
    first: a name and a text for each. Equal ones come in the order of
    their names."""
    asked = set(question.lower().split())
    scored = []
    for key in index:
        shared = len(asked & set(index[key].lower().rstrip(".").split()))
        if shared > 0:
            scored.append((-shared, key))
    scored.sort()
    out = []
    for minus, key in scored[:count]:
        out.append((key, index[key]))
    return out


def built(by_the_rule):
    """The index after the night before and the night of today."""
    index = {}
    nightly(index, BEFORE, by_the_rule)
    removed = nightly(index, NOW, by_the_rule)
    return index, removed


if __name__ == "__main__":
    live = 0
    for name in NOW:
        live += len(NOW[name])
    print(f"{len(NOW)} documents with {live} chunks today; the question: {QUESTION}")
    print()
    index, removed = built(False)
    print("as shipped, the chunks of a changed document are written and none is removed")
    print(f"  the index holds {len(index)} chunks, "
          f"{len(index) - live} of them from text that is gone")
    for key, text in found(index, QUESTION, 2):
        print(f"  found {key}: {text}")
    index, removed = built(True)
    print("with the rule, the chunks that a document no longer has are removed")
    print(f"  {len(removed)} chunks removed: {', '.join(removed)}")
    print(f"  the index holds {len(index)} chunks")
    for key, text in found(index, QUESTION, 2):
        print(f"  found {key}: {text}")

    shipped, ruled = built(False)[0], built(True)[0]
    assert len(shipped) == 10 and len(ruled) == live, "ten chunks as shipped, six by the rule"
    assert built(True)[1] == ["refunds#4", "refunds#5", "trials#1", "trials#2"], "what was removed"
    assert found(shipped, QUESTION, 2)[1][0] == "refunds#4", "as shipped the old window is found"
    assert write({"a#1": "x", "a#2": "y", "ab#1": "z"}, "a", ["x"]) == ["a#2"], "ab is another"
    assert document_of("c#-guide#12") == "c#-guide", "a name may hold a # sign of its own"
    assert ruled["exports#3"] == "Large exports are sent by mail.", "a longer document grows"
    assert found(ruled, "nothing of this kind", 2) == [], "no shared word, nothing found"
    print("OK")
