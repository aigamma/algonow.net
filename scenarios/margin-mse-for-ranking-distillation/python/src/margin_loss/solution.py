"""Worked example: distill a ranker by matching margins, not raw scores.

Orbit distills a slow reranker (the teacher) into a fast retriever (the
student). For each query the teacher scores one relevant passage and one that
is not. The loss that shipped compared every student score with the teacher's
score. But the student scores on another scale, and a ranker only has to get
the order right: what matters is the gap between the two scores, the margin.
This file computes both losses for two students and shows that the loss that
shipped prefers the wrong one.

Input: four pairs of teacher scores and two students' scores for them, inline.
Output: every margin, then both losses and the pairs each student ranks right.
Run alone: python solution.py
"""

# One pair per query: (score of the relevant passage, score of the other one).
TEACHER = [(0.9, 0.3), (0.8, 0.5), (0.7, 0.1), (0.6, 0.4)]
STUDENT_A = [(5.9, 5.3), (5.8, 5.5), (5.7, 5.1), (5.6, 5.4)]    # another scale, the teacher's gaps
STUDENT_B = [(0.6, 0.6), (0.7, 0.6), (0.5, 0.3), (0.5, 0.5)]    # the teacher's scale, almost no gaps


def score_mse(teacher, student):
    """What shipped: the mean squared difference between each student score
    and the teacher's score for the same passage."""
    if not teacher:
        raise ValueError("no pairs to score")
    total = 0.0
    for (t_pos, t_neg), (s_pos, s_neg) in zip(teacher, student, strict=True):
        total += (s_pos - t_pos) ** 2 + (s_neg - t_neg) ** 2
    return total / (2 * len(teacher))           # two scores per pair


def margin_mse(teacher, student):
    """The mean squared difference between the student's margin and the
    teacher's margin, one margin per pair."""
    if not teacher:
        raise ValueError("no pairs to score")
    total = 0.0
    for (t_pos, t_neg), (s_pos, s_neg) in zip(teacher, student, strict=True):
        total += ((s_pos - s_neg) - (t_pos - t_neg)) ** 2
    return total / len(teacher)


def pairs_in_order(scores):
    """How many pairs put the relevant passage strictly above the other one."""
    count = 0
    for pos, neg in scores:
        if pos > neg:
            count += 1
    return count


if __name__ == "__main__":
    print(f"{len(TEACHER)} pairs; each is (relevant passage, other passage)")
    print(f"\n{'pair':<6}{'teacher':<10}{'margin':>6}   {'student a':<10}{'margin':>6}   {'student b':<10}{'margin':>6}")
    for number, (teacher, a, b) in enumerate(zip(TEACHER, STUDENT_A, STUDENT_B, strict=True), start=1):
        line = f"{number:<6}"
        for pos, neg in [teacher, a, b]:
            line += f"{pos:.1f} {neg:.1f}   {pos - neg:>6.2f}   "
        print(line.rstrip())

    print(f"\n{'':<22}{'student a':>10}{'student b':>11}")
    print(f"{'pairs in order':<22}{pairs_in_order(STUDENT_A):>6} of {len(TEACHER)}{pairs_in_order(STUDENT_B):>7} of {len(TEACHER)}")
    print(f"{'score mse (shipped)':<22}{score_mse(TEACHER, STUDENT_A):>10.4f}{score_mse(TEACHER, STUDENT_B):>11.4f}")
    print(f"{'margin mse':<22}{margin_mse(TEACHER, STUDENT_A):>10.4f}{margin_mse(TEACHER, STUDENT_B):>11.4f}")

    try:
        margin_mse(TEACHER, STUDENT_A[:3])
    except ValueError as error:
        print(f"\nrejected: {error}")
    try:
        margin_mse([], [])
    except ValueError as error:
        print(f"rejected: {error}")

    assert pairs_in_order(STUDENT_A) == 4 and pairs_in_order(STUDENT_B) == 2
    assert score_mse(TEACHER, STUDENT_A) > score_mse(TEACHER, STUDENT_B), "the loss that shipped prefers the student that cannot rank"
    assert margin_mse(TEACHER, STUDENT_A) < 1e-12 < margin_mse(TEACHER, STUDENT_B), "the margin loss prefers the one that can"
    print("\nOK")
