"""Count which stage failed before you fix one.

Orbit's assistant answers a question in two stages. A retriever picks
three chunks, and a generator writes the answer from them. The evaluation
reported one number, 7 of 12 questions right, and the team spent two weeks
on the prompt of the generator. The log of the evaluation already said
where the wrong answers came from: for 4 of the 5, the chunk that holds
the answer had not been retrieved, so the generator had nothing to answer
from.

The rule: for every wrong answer, first ask whether the passage that
answers the question was among the retrieved chunks. Count the wrong
answers by the stage that failed, and work out what a perfect version of
each stage could gain, before choosing the stage to work on.

Run alone: python solution.py
"""

# The log of the evaluation: a question, the chunk that holds its answer,
# the three chunks that were retrieved, and whether the answer was graded right.
LOG = [
    ("q1", "c4", ["c4", "c9", "c2"], True),
    ("q2", "c7", ["c1", "c3", "c8"], False),
    ("q3", "c2", ["c5", "c2", "c6"], True),
    ("q4", "c11", ["c11", "c4", "c1"], False),
    ("q5", "c9", ["c3", "c12", "c5"], False),
    ("q6", "c6", ["c6", "c7", "c10"], True),
    ("q7", "c13", ["c2", "c8", "c4"], True),
    ("q8", "c1", ["c9", "c1", "c14"], True),
    ("q9", "c15", ["c6", "c11", "c3"], False),
    ("q10", "c3", ["c3", "c15", "c7"], True),
    ("q11", "c8", ["c10", "c2", "c13"], False),
    ("q12", "c10", ["c12", "c10", "c5"], True),
]


def as_shipped(log):
    """What shipped: one number for the whole pipeline. How many answers
    were right, and how many there were."""
    right = 0
    for name, gold, retrieved, graded in log:
        if graded:
            right += 1
    return right, len(log)


def stage(gold, retrieved, graded):
    """The stage that failed for one question: none when the answer was
    right, the retriever when the passage was not among the chunks, and
    the generator when it was there and the answer was still wrong."""
    if graded:
        return None
    if gold not in retrieved:
        return "retriever"
    return "generator"


def by_the_rule(log):
    """The rule: the wrong answers, counted by the stage that failed."""
    failed = {"retriever": 0, "generator": 0}
    for name, gold, retrieved, graded in log:
        where = stage(gold, retrieved, graded)
        if where:
            failed[where] += 1
    return failed


def table(log):
    """Four counts, under a key of two answers: was the passage
    retrieved, and was the answer right."""
    counts = {(True, True): 0, (True, False): 0, (False, True): 0, (False, False): 0}
    for name, gold, retrieved, graded in log:
        counts[(gold in retrieved, graded)] += 1
    return counts


def ceilings(counts):
    """What a perfect version of each stage could reach, as a share of
    all questions. With a perfect retriever every question has its
    passage, and the generator is taken to do as well on all of them as it
    does now with the passage: an estimate. With a perfect generator every
    question that has its passage is right, and the others stay as they are."""
    with_passage = counts[(True, True)] + counts[(True, False)]
    total = with_passage + counts[(False, True)] + counts[(False, False)]
    if with_passage == 0:
        return None, counts[(False, True)] / total
    return counts[(True, True)] / with_passage, (with_passage + counts[(False, True)]) / total


if __name__ == "__main__":
    print("question  gold  retrieved      graded  stage that failed")
    for name, gold, retrieved, graded in LOG:
        mark = "wrong"
        if graded:
            mark = "right"
        where = stage(gold, retrieved, graded) or ""
        print(f"{name:<9} {gold:<5} {' '.join(retrieved):<14} {mark:<7} {where}".rstrip())
    right, total = as_shipped(LOG)
    wrong = total - right
    failed = by_the_rule(LOG)
    counts = table(LOG)
    with_passage = counts[(True, True)] + counts[(True, False)]
    print()
    print(f"as shipped: {right} of {total} right, so {wrong} wrong answers, "
          "and nothing says where they went wrong")
    print(f"the rule: of {wrong} wrong answers, {failed['retriever']} had no passage "
          f"to answer from and {failed['generator']} had it")
    print(f"the passage was retrieved for {with_passage} of {total} questions; right for "
          f"{counts[(True, True)]} of {with_passage} with it and "
          f"{counts[(False, True)]} of {total - with_passage} without")
    retriever, generator = ceilings(counts)
    now = right / total
    print(f"a perfect retriever: about {retriever:.0%} right, "
          f"{100 * (retriever - now):.0f} points more")
    print(f"a perfect generator: at most {generator:.0%} right, "
          f"{100 * (generator - now):.0f} points more")

    assert failed == {"retriever": 4, "generator": 1}, "the wrong answers by stage"
    assert failed["retriever"] + failed["generator"] == wrong, "each wrong answer has a stage"
    assert sum(counts.values()) == total, "every question is in one of the four counts"
    assert stage("c13", ["c2", "c8", "c4"], True) is None, "a right answer has no failed stage"
    assert retriever > generator, "here the retriever has more to gain"
    nothing = {(True, True): 0, (True, False): 0, (False, True): 1, (False, False): 3}
    assert ceilings(nothing)[0] is None, "nothing was retrieved: no estimate"
    print("OK")
