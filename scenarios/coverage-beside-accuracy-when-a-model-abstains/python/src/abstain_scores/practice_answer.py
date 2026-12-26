"""Answer to the practice variation: utility gives a point for a correct
answer and takes `penalty` points for a wrong one. Everything outside the
marked region is the practice starter, unchanged. Run alone: python practice_answer.py
"""
import sys

GOLD = ["refund", "login", "billing", "refund", "shipping", "login",
        "chargeback", "billing", "refund", "shipping", "chargeback", "login"]
MODEL_A = ["refund", "login", "billing", "refund", "shipping", "billing",
           "refund", "billing", "refund", "shipping", "refund", "login"]
MODEL_B = ["refund", "login", None, "refund", "shipping", None,
           None, None, None, None, None, "login"]


def scored(answers, gold):
    """The counts and the rates of a model that may abstain. The accuracy
    when it answers is None for a model that answered nothing."""
    if len(answers) != len(gold) or not gold:
        raise ValueError(f"{len(answers)} answers for {len(gold)} questions")
    correct = 0
    wrong = 0
    abstained = 0
    for answer, right in zip(answers, gold):
        if answer is None:
            abstained += 1
        elif answer == right:
            correct += 1
        else:
            wrong += 1
    answered = correct + wrong
    return {
        "answered": answered, "correct": correct, "wrong": wrong, "abstained": abstained,
        "coverage": answered / len(gold),
        "when_answering": correct / answered if answered else None,
        "of_all": correct / len(gold),
    }


# --- answer begins ---
def utility(answers, gold, penalty):
    """One point for every correct answer, minus `penalty` points for
    every wrong one. A question that is left open neither adds nor costs."""
    result = scored(answers, gold)
    return result["correct"] - penalty * result["wrong"]
# --- answer ends ---


if __name__ == "__main__":
    first = utility(MODEL_A, GOLD, 1)
    if first != 6:
        print(f"NOT OK: with a penalty of 1, the 9 correct and 3 wrong answers of A make 6 points; got {first}")
        sys.exit(1)
    open_ones = utility(MODEL_B, GOLD, 3)
    if open_ones != 5:
        print(f"NOT OK: B has 5 correct answers and no wrong one, and a question left open costs nothing, so B has 5 points at any penalty; got {open_ones}")
        sys.exit(1)
    high, none = utility(MODEL_A, GOLD, 3), utility(MODEL_A, GOLD, 0)
    if (high, none) != (0, 9):
        print(f"NOT OK: A has 0 points with a penalty of 3, and 9 with a penalty of 0; got {high} and {none}")
        sys.exit(1)
    half = utility(MODEL_A, GOLD, 0.5)
    if half != 7.5:
        print(f"NOT OK: a penalty can be a part of a point: with 0.5, A has 7.5 points; got {half}")
        sys.exit(1)

    print(f"{'penalty':>7}{'A':>6}{'B':>6}")
    for penalty in (0, 1, 2, 3):
        print(f"{penalty:>7}{utility(MODEL_A, GOLD, penalty):>6}{utility(MODEL_B, GOLD, penalty):>6}")
    a, b = scored(MODEL_A, GOLD), scored(MODEL_B, GOLD)
    even = (a["correct"] - b["correct"]) / (a["wrong"] - b["wrong"])
    print(f"\nB is ahead once a wrong answer costs more than {even:.2f} correct ones")
    print("\nOK")
