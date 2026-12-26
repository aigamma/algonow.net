"""Practice: change one behavior of the worked example.

One query of the worked example is not helped by the rerank: its answer
stands in place 16 with the fast scorer, so it is not among the ten that
the slow scorer reads. No second stage can find what the first stage does
not pass on. The team wants that number before it tunes anything: the
share of the queries whose answer is among the first `wide` chunks of
the fast scorer. As this file is written, first_stage_recall measures
nothing and returns 0.0. Change it so that it returns that share, and
0.0 when there are no queries.

Hint: best(query, ids, cheap, wide) is the list that the first stage
passes on, and in asks whether the answer is in it.

Expected: the first stage passes on 2 of 4 answers at a width of 5, 3 of
4 at 10, and 4 of 4 at 16, and the rerank keeps every one of them.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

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


def first_stage_recall(queries, ids, wide):
    """Your change goes here. As shipped nothing is measured."""
    return 0.0


if __name__ == "__main__":
    ids = []
    for chunk, text in CHUNKS:
        ids.append(chunk)
    got = first_stage_recall(QUERIES, ids, 5)
    if got != 0.5:
        print(f"NOT OK: at a width of 5 the first stage passes on 2 of the 4 answers, which is 0.5; got {got!r}")
        sys.exit(1)
    got = first_stage_recall([("cancel subscription refund", "c10")], ids, 10)
    if got != 1.0:
        print(f"NOT OK: the first stage is asked, and not the rerank: c10 is among its first ten chunks for this query; got {got!r}")
        sys.exit(1)
    got = [first_stage_recall(QUERIES, ids, 10), first_stage_recall(QUERIES, ids, 16)]
    if got != [0.75, 1.0]:
        print(f"NOT OK: the width decides: 3 of 4 at 10, and 4 of 4 at 16; got {got!r}")
        sys.exit(1)
    got = first_stage_recall([], ids, 5)
    if got != 0.0:
        print(f"NOT OK: with no queries the share is 0.0; got {got!r}")
        sys.exit(1)

    print(f"{len(ids)} chunks, {len(QUERIES)} queries; {KEEP} chunks go to the model")
    print(f"\n{'width':<7}{'the first stage passes on':<27}the rerank keeps")
    for wide in [KEEP, WIDE, len(ids)]:
        share = first_stage_recall(QUERIES, ids, wide)
        kept = 0
        for query, answer in QUERIES:
            if answer in rerank(query, ids, wide, KEEP, cheap, slow)[0]:
                kept += 1
        passed = f"{round(share * len(QUERIES))} of {len(QUERIES)}, {share:.0%}"
        print(f"{wide:<7}{passed:<27}{kept} of {len(QUERIES)}")
    print("\nOK")
