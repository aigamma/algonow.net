"""The trace that the animation must replay, derived from the lesson files:
the index after the night before, the index as shipped and by the rule
after the night of today, what was removed, what a search finds in each,
and what both versions of the practice variation do."""
from chunk_sync import practice_answer, starter
from chunk_sync.solution import BEFORE, NOW, QUESTION, built, found, nightly


def derive_trace():
    before = {}
    nightly(before, BEFORE, False)
    shipped, nothing = built(False)
    ruled, removed = built(True)
    live = sum(len(chunks) for chunks in NOW.values())

    def told(index):
        return {"keys": sorted(index), "found": [list(pair) for pair in found(index, QUESTION, 2)]}

    def practice(module):
        index = dict(module.INDEX)
        gone, unread = module.nightly(index, module.TONIGHT)
        return {"removed": gone, "unread": unread, "keys": sorted(index)}

    return {"question": QUESTION, "live": live, "before": sorted(before), "shipped": told(shipped), "rule": told(ruled), "removed": removed,
            "practice": {"shipped": practice(starter), "answer": practice(practice_answer)}}
