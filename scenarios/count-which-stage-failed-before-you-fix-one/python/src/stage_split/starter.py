"""Practice: change one behavior of the worked example.

The retriever of the worked example is itself two steps. It first finds
six candidates, and then it keeps the best three of them for the
generator. So "the retriever failed" still does not say what to work on.
A passage that was never a candidate needs a better search. A passage
that was a candidate and was not kept needs a better ranking. As the file
is written, stage names the retriever for both. Change stage so that it
names the step: "candidates" when the passage was never among the
candidates, "cut" when it was a candidate and was not kept, and
"generator" as before.

Expected: of 5 wrong answers: 1 never a candidate, 3 lost at the cut, 1 with the generator
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

# The log: a question, the chunk that holds its answer, the six candidates, the three of
# them that were kept for the generator, and whether the answer was graded right.
LOG = [
    ("q1", "c4", ["c4", "c9", "c2", "c7", "c1", "c12"], ["c4", "c9", "c2"], True),
    ("q2", "c7", ["c1", "c3", "c8", "c7", "c5", "c14"], ["c1", "c3", "c8"], False),
    ("q3", "c2", ["c5", "c2", "c6", "c9", "c13", "c1"], ["c5", "c2", "c6"], True),
    ("q4", "c11", ["c11", "c4", "c1", "c6", "c8", "c3"], ["c11", "c4", "c1"], False),
    ("q5", "c9", ["c3", "c12", "c5", "c1", "c14", "c7"], ["c3", "c12", "c5"], False),
    ("q6", "c6", ["c6", "c7", "c10", "c2", "c15", "c4"], ["c6", "c7", "c10"], True),
    ("q7", "c13", ["c2", "c8", "c4", "c13", "c9", "c5"], ["c2", "c8", "c4"], True),
    ("q8", "c1", ["c9", "c1", "c14", "c3", "c6", "c11"], ["c9", "c1", "c14"], True),
    ("q9", "c15", ["c6", "c11", "c3", "c15", "c2", "c9"], ["c6", "c11", "c3"], False),
    ("q10", "c3", ["c3", "c15", "c7", "c10", "c12", "c1"], ["c3", "c15", "c7"], True),
    ("q11", "c8", ["c10", "c2", "c13", "c4", "c8", "c6"], ["c10", "c2", "c13"], False),
    ("q12", "c10", ["c12", "c10", "c5", "c8", "c3", "c14"], ["c12", "c10", "c5"], True),
]


def stage(gold, candidates, retrieved, graded):
    """Your change goes here. As shipped: none when the answer was right,
    the retriever when the passage was not among the three chunks, and the
    generator when it was there and the answer was still wrong."""
    if graded:
        return None
    if gold not in retrieved:
        return "retriever"
    return "generator"


def by_stage(log):
    """The wrong answers, counted under the name that stage gives each."""
    failed = {}
    for name, gold, candidates, retrieved, graded in log:
        where = stage(gold, candidates, retrieved, graded)
        if where:
            failed[where] = failed.get(where, 0) + 1
    return failed


if __name__ == "__main__":
    six = ["c1", "c3", "c8", "c7", "c5", "c14"]
    kept = ["c1", "c3", "c8"]
    got = stage("c7", six, kept, False)
    if got != "cut":
        print(f"NOT OK: a candidate that was not kept failed at the cut; got {got}")
        sys.exit(1)
    got = stage("c9", six, kept, False)
    if got != "candidates":
        print(f"NOT OK: a passage that was never a candidate: the candidates; got {got}")
        sys.exit(1)
    got = stage("c3", six, kept, False)
    if got != "generator":
        print(f"NOT OK: a passage that was kept and a wrong answer: the generator; got {got}")
        sys.exit(1)
    got = [stage("c7", six, kept, True), stage("c9", six, kept, True)]
    if got != [None, None]:
        print(f"NOT OK: a right answer has no failed step, whatever was retrieved; got {got}")
        sys.exit(1)

    failed = by_stage(LOG)
    wrong = 0
    for where in failed:
        wrong += failed[where]
    print(f"of {wrong} wrong answers: {failed.get('candidates', 0)} never a candidate, "
          f"{failed.get('cut', 0)} lost at the cut, "
          f"{failed.get('generator', 0)} with the generator")
    print("OK")
