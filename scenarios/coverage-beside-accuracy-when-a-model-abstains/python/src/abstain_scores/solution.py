"""Worked example: score a model that may abstain, with coverage beside accuracy.

Orbit compares two models on the same support questions. Model B may say
that it does not know. The evaluation that shipped divided the correct
answers by the questions that were answered. B answered five questions of
twelve, all of them correctly, and topped the table with 100%, ahead of a
model that answered all twelve and got nine right. This file reports what
that number hides: how many questions were answered at all, and how many of
all the questions were answered correctly.

Input: the right answers to twelve questions and the answers of two models,
inline. None stands for "I do not know".
Output: the counts and the rates for both models, beside the number that
shipped.
Run alone: python solution.py
"""

GOLD = ["refund", "login", "billing", "refund", "shipping", "login",
        "chargeback", "billing", "refund", "shipping", "chargeback", "login"]
MODEL_A = ["refund", "login", "billing", "refund", "shipping", "billing",
           "refund", "billing", "refund", "shipping", "refund", "login"]
MODEL_B = ["refund", "login", None, "refund", "shipping", None,
           None, None, None, None, None, "login"]


def accuracy_shipped(answers, gold):
    """What shipped: correct answers divided by the questions that were
    answered. A question without an answer is not counted at all."""
    answered = 0
    correct = 0
    for answer, right in zip(answers, gold):
        if answer is None:
            continue
        answered += 1
        if answer == right:
            correct += 1
    return correct / answered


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


if __name__ == "__main__":
    print(f"{'model':<7}{'answered':>8}{'correct':>9}{'wrong':>7}{'abstained':>11}{'as shipped':>12}{'coverage':>10}{'when answering':>16}{'of all':>8}")
    results = {}
    for name, answers in (("A", MODEL_A), ("B", MODEL_B)):
        result = scored(answers, GOLD)
        results[name] = result
        print(f"{name:<7}{result['answered']:>8}{result['correct']:>9}{result['wrong']:>7}{result['abstained']:>11}"
              f"{accuracy_shipped(answers, GOLD):>12.0%}{result['coverage']:>10.0%}{result['when_answering']:>16.0%}{result['of_all']:>8.0%}")

    a, b = results["A"], results["B"]
    print(f"\nas shipped, B is ahead: {accuracy_shipped(MODEL_B, GOLD):.0%} against {accuracy_shipped(MODEL_A, GOLD):.0%}")
    print(f"of all {len(GOLD)} questions, A answers {a['correct']} correctly and B answers {b['correct']}")
    print(f"A gives {a['wrong']} wrong answers and leaves {a['abstained']} questions open; B gives {b['wrong']} and leaves {b['abstained']}")

    assert b["when_answering"] == 1.0 and b["coverage"] == 5 / 12
    assert a["of_all"] > b["of_all"], "of all the questions, A answers more correctly"
    assert scored([None, None], ["x", "y"])["when_answering"] is None, "a model that answers nothing has no accuracy when answering"
    print("\nOK")
