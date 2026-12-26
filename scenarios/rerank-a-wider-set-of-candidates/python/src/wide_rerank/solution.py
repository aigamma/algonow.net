"""Worked example: rerank a wider set of candidates.

Orbit's help search scores every chunk of the documentation with a fast
count of shared words, and hands the best five to the model. A slower
scorer, a model that reads the question and a chunk together, judges far
better, but it is too slow to read every chunk. So the answer was often
not among the five: it used other words than the question. This file
takes a wider set from the fast scorer, lets the slow scorer read only
those, and keeps its best five.

Input: sixteen chunks, four queries with the chunk that answers each, and
the scores that the slow scorer gives, all inline.
Output: for each query where its answer stands with the fast scorer, and
whether it is among the five as shipped and after the rerank; and what
three widths find and cost.
Run alone: python solution.py
"""

KEEP = 5            # chunks that are handed to the model
WIDE = 10           # candidates that the slow scorer reads

CHUNKS = [
    ("c01", "After a password reset, every device is signed out."),
    ("c02", "Reset a password from the sign in page with the forgot password link."),
    ("c03", "A password needs twelve characters and one number."),
    ("c04", "Password managers can fill the sign in page."),
    ("c05", "The reset button on a router does not change an account."),
    ("c06", "Cancel a subscription in the billing page before the renewal date."),
    ("c07", "A refund for a subscription is paid to the same card."),
    ("c08", "Refund requests are answered within three working days."),
    ("c09", "A subscription renews every year on the same date."),
    ("c10", "Cancel an upload with the stop button."),
    ("c11", "Gift cards cannot be exchanged for a refund."),
    ("c12", "A yearly subscription can be shared by five people."),
    ("c13", "After you cancel, money for the unused months comes back within a week."),
    ("c14", "Any page can be saved as a document for printing from the share menu."),
    ("c15", "Notes sync between devices every minute."),
    ("c16", "Export is not available in the free plan."),
]

# Each query with the chunk that answers it.
QUERIES = [
    ("reset password", "c02"),
    ("cancel subscription refund", "c13"),
    ("export notes pdf", "c14"),
    ("sync devices", "c15"),
]

# What the slow scorer says, from 0 to 1, for the chunks that it rates above
# its floor. It stands in for a model that reads a query and a chunk together.
SLOW = {
    "reset password": {"c02": 0.96, "c01": 0.71, "c03": 0.40, "c04": 0.22, "c05": 0.08},
    "cancel subscription refund": {"c13": 0.93, "c07": 0.74, "c06": 0.70, "c08": 0.45,
                                   "c11": 0.30, "c09": 0.25, "c12": 0.12, "c10": 0.06},
    "export notes pdf": {"c14": 0.88, "c16": 0.52, "c15": 0.20},
    "sync devices": {"c15": 0.97, "c01": 0.31},
}
FLOOR = 0.05        # what the slow scorer says about any other chunk

TEXTS = dict(CHUNKS)


def words(text):
    """The words of a text in small letters, without the marks around them."""
    out = []
    for word in text.lower().split():
        word = word.strip(".,:;?!()")
        if word:
            out.append(word)
    return out


def cheap(query, chunk):
    """The fast scorer: how many words of the query the chunk holds."""
    chunk_words = words(TEXTS[chunk])
    count = 0
    for word in words(query):
        if word in chunk_words:
            count += 1
    return count


def slow(query, chunk):
    """The slow scorer: a stand-in that looks its answer up."""
    return SLOW[query].get(chunk, FLOOR)


def best(query, ids, score, count):
    """The `count` ids that a scorer rates highest for the query, the
    best first. Ids with one score stay in the order they came in."""
    return sorted(ids, key=lambda one: -score(query, one))[:count]


def retrieve_shipped(query, ids, keep):
    """What shipped: the best `keep` chunks of the fast scorer."""
    return best(query, ids, cheap, keep)


def rerank(query, ids, wide, keep, first, second):
    """The best `keep` chunks of the second scorer among the best `wide`
    of the first. Returns them, and how many chunks the second scorer
    read."""
    candidates = best(query, ids, first, wide)
    return best(query, candidates, second, keep), len(candidates)


def place(ids, chunk):
    """Where a chunk stands in a list, counted from 1, or None."""
    if chunk not in ids:
        return None
    return ids.index(chunk) + 1


def found(ids, chunk):
    """A place for the table."""
    if chunk not in ids:
        return "missing"
    return f"found, place {place(ids, chunk)}"


if __name__ == "__main__":
    ids = []
    for chunk, text in CHUNKS:
        ids.append(chunk)
    print(f"{len(ids)} chunks, {len(QUERIES)} queries; {KEEP} chunks go to the model")

    header = f"reranked from {WIDE}"
    print(f"\n{'query':<28}{'answer':<8}{'fast place':<12}{'as shipped':<17}{header:<19}slow reads")
    for query, answer in QUERIES:
        fast_place = place(best(query, ids, cheap, len(ids)), answer)
        shipped = retrieve_shipped(query, ids, KEEP)
        kept, reads = rerank(query, ids, WIDE, KEEP, cheap, slow)
        print(f"{query:<28}{answer:<8}{fast_place:<12}{found(shipped, answer):<17}{found(kept, answer):<19}{reads}")

    print(f"\n{'width':<7}{'answers among the five':<24}slow reads")
    for wide in [KEEP, WIDE, len(ids)]:
        hits = 0
        reads = 0
        for query, answer in QUERIES:
            kept, read = rerank(query, ids, wide, KEEP, cheap, slow)
            reads += read
            if answer in kept:
                hits += 1
        share = f"{hits} of {len(QUERIES)}"
        print(f"{wide:<7}{share:<24}{reads}")

    assert retrieve_shipped("cancel subscription refund", ids, KEEP) == ["c06", "c07", "c08", "c09", "c10"], "the answer, c13, is not among them"
    assert rerank("cancel subscription refund", ids, WIDE, KEEP, cheap, slow) == (["c13", "c07", "c06", "c08", "c11"], 10)
    assert "c14" not in rerank("export notes pdf", ids, WIDE, KEEP, cheap, slow)[0], "an answer that the first stage does not pass on cannot be reranked"
    assert rerank("export notes pdf", ids, len(ids), KEEP, cheap, slow)[0][0] == "c14"
    assert rerank("reset password", ids, KEEP, KEEP, cheap, cheap)[0] == retrieve_shipped("reset password", ids, KEEP)
    print("\nOK")
