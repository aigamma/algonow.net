"""Answer to the practice variation: worst_pair returns the number of the pair
whose margin is furthest from the teacher's, and the squared difference there.
Everything outside the marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
import sys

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


# --- answer begins ---
def worst_pair(teacher, student):
    """The number of the pair, counting from 1, whose margin is furthest from
    the teacher's, and the squared difference there. The earliest pair wins a tie."""
    if not teacher:
        raise ValueError("no pairs to score")
    worst_number = 0
    worst_error = -1.0
    for number, ((t_pos, t_neg), (s_pos, s_neg)) in enumerate(zip(teacher, student, strict=True), start=1):
        error = ((s_pos - s_neg) - (t_pos - t_neg)) ** 2
        if error > worst_error:                     # strictly larger: a tie keeps the earlier pair
            worst_number = number
            worst_error = error
    return worst_number, worst_error
# --- answer ends ---


if __name__ == "__main__":
    number, error = worst_pair(TEACHER, STUDENT_B)
    if number != 1 or abs(error - 0.36) > 1e-9:
        print(f"NOT OK: for student b expected pair 1 with a squared difference of 0.36; got pair {number} with {error}")
        print("Keep the largest squared difference of the margins seen so far, and the number of its pair.")
        sys.exit(1)
    backwards = worst_pair(TEACHER[::-1], STUDENT_B[::-1])
    if backwards[0] != 4:
        print(f"NOT OK: with the pairs in reverse order the worst pair is the last one, pair 4; got pair {backwards[0]}")
        sys.exit(1)

    print("student b: the squared difference of the margins, pair by pair")
    total = 0.0
    for pair, ((t_pos, t_neg), (s_pos, s_neg)) in enumerate(zip(TEACHER, STUDENT_B, strict=True), start=1):
        difference = ((s_pos - s_neg) - (t_pos - t_neg)) ** 2
        total += difference
        print(f"  pair {pair}: ({s_pos - s_neg:.2f} - {t_pos - t_neg:.2f}) squared = {difference:.4f}")
    print(f"the worst pair is pair {number}, with {error:.4f} of the total {total:.4f}")
    print(f"margin mse: {total:.4f} / {len(TEACHER)} = {margin_mse(TEACHER, STUDENT_B):.4f}")

    assert abs(total / len(TEACHER) - margin_mse(TEACHER, STUDENT_B)) < 1e-12
    print("\nOK")
