"""Answer to the practice variation: choose_within_budget returns the most
accurate threshold whose cost per request is at most the budget, and among
equally accurate ones the cheapest. Everything outside the marked region is
the practice starter, unchanged. Run alone: python practice_answer.py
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


# --- answer begins ---
def choose_within_budget(requests, budget):
    """The most accurate threshold whose cost per request is at most `budget`;
    among equally accurate ones, the cheapest. None when even the student
    alone costs more than the budget."""
    best = None
    for threshold in thresholds_to_try(requests):
        result = run_cascade(requests, threshold)
        if result["cost"] > budget:
            break                                       # the cost only grows from here
        if best is None or result["accuracy"] > best["accuracy"]:
            best = result                               # strictly better only: a tie keeps the cheaper one
    return best
# --- answer ends ---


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
