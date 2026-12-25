"""Practice: change one behavior of the worked example.

The worked example asks for a target accuracy and finds the cheapest threshold
that reaches it. Finance asks the opposite question: the cost per request is
capped, so how accurate can the cascade be? Write choose_within_budget: the
most accurate threshold whose cost per request is at most the budget, and among
equally accurate ones the cheapest.

Hint: walk thresholds_to_try in order, as choose_threshold does. Keep the best
record so far in a variable that starts as None. Stop with break as soon as a
cost is over the budget, because the cost only grows from there. Replace the
best record only when the new accuracy is strictly higher, so that a cheaper
threshold with the same accuracy is kept.

Expected: with a budget of 6.00 the threshold is 0.70 (accuracy 0.90, cost
5.00); with 8.00 it is 0.80 (accuracy 1.00, cost 7.00); with 11.00 it is still
0.80, because spending more buys nothing. Run alone: python starter.py   (it
prints NOT OK until the change is made)
"""
import sys

REQUESTS = [
    {"id": "q1", "confidence": 0.95, "student_right": True, "teacher_right": True},
    {"id": "q2", "confidence": 0.92, "student_right": True, "teacher_right": False},
    {"id": "q3", "confidence": 0.90, "student_right": True, "teacher_right": True},
    {"id": "q4", "confidence": 0.85, "student_right": True, "teacher_right": True},
    {"id": "q5", "confidence": 0.80, "student_right": False, "teacher_right": True},
    {"id": "q6", "confidence": 0.75, "student_right": True, "teacher_right": True},
    {"id": "q7", "confidence": 0.70, "student_right": False, "teacher_right": True},
    {"id": "q8", "confidence": 0.60, "student_right": False, "teacher_right": True},
    {"id": "q9", "confidence": 0.55, "student_right": True, "teacher_right": True},
    {"id": "q10", "confidence": 0.40, "student_right": False, "teacher_right": True},
]


def run_cascade(requests, threshold, student_cost=1.0, teacher_cost=10.0):
    """Answer every request with the student, and escalate to the teacher when
    the student's confidence is at or below the threshold. Returns a record:
    how many were escalated, the accuracy, and the cost per request."""
    if not requests:
        raise ValueError("no requests to run")
    escalated = 0
    correct = 0
    for request in requests:
        if request["confidence"] <= threshold:
            escalated += 1
            answer_right = request["teacher_right"]     # the teacher's answer is the one returned
        else:
            answer_right = request["student_right"]
        if answer_right:
            correct += 1
    total = len(requests)
    return {
        "threshold": threshold,
        "escalated": escalated,
        "accuracy": correct / total,
        "cost": student_cost + teacher_cost * escalated / total,   # the student always runs
    }


def thresholds_to_try(requests):
    """Every threshold the requests can tell apart: 0.0, which escalates
    nothing, and each confidence that occurs, from the lowest to the highest."""
    seen = set()
    for request in requests:
        seen.add(request["confidence"])
    return [0.0] + sorted(seen)


def choose_threshold(requests, target):
    """The cheapest threshold whose accuracy reaches the target, as the record
    run_cascade returns; None when no threshold reaches it. The cost only grows
    with the threshold, so the first one that qualifies is the cheapest."""
    for threshold in thresholds_to_try(requests):
        result = run_cascade(requests, threshold)
        if result["accuracy"] >= target:
            return result
    return None


def choose_within_budget(requests, budget):
    """Your change goes here: the most accurate threshold whose cost per
    request is at most `budget`; among equally accurate ones, the cheapest."""
    return None


if __name__ == "__main__":
    checks = [(6.0, 0.70), (8.0, 0.80), (11.0, 0.80), (2.5, 0.40)]
    for budget, expected in checks:
        chosen = choose_within_budget(REQUESTS, budget)
        if not isinstance(chosen, dict) or chosen["threshold"] != expected:
            print(f"NOT OK: with a budget of {budget:.2f}, expected the threshold {expected:.2f}; got {chosen}")
            print("Return the most accurate record whose cost is within the budget, the cheapest among equals.")
            sys.exit(1)
    if choose_within_budget(REQUESTS, 0.5) is not None:
        print("NOT OK: a budget below the student's own cost must give None")
        sys.exit(1)

    for budget, expected in sorted(checks):
        chosen = choose_within_budget(REQUESTS, budget)
        print(f"budget {budget:5.2f}: escalate at or below {chosen['threshold']:.2f}, "
              f"{chosen['escalated']} escalated, accuracy {chosen['accuracy']:.2f}, cost {chosen['cost']:.2f}")
    print(f"budget  0.50: {choose_within_budget(REQUESTS, 0.5)}")

    assert choose_within_budget(REQUESTS, 11.0)["cost"] == 7.0, "more budget is not spent when it buys no accuracy"
    print("\nOK")
