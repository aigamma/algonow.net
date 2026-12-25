"""Worked example: escalate to the teacher when the student is unsure.

Orbit serves a distilled student and keeps its teacher as a fallback: when the
student's confidence is at or below a threshold, the request goes to the
teacher instead. The threshold that shipped, 0.50, was picked by feel. On ten
audited requests, where a reviewer marked whether each model was right, the
cascade answered seven correctly. This file runs the cascade at every threshold
the audit can tell apart and picks the cheapest one that reaches a target
accuracy.

Input: ten audited requests inline, each with the student's confidence and
whether the student and the teacher were right.
Output: one row per threshold, then the thresholds chosen for two targets.
Run alone: python solution.py
"""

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


def row(result):
    """One record as a printed row."""
    return f"{result['threshold']:>17.2f}{result['escalated']:>11}{result['accuracy']:>10.2f}{result['cost']:>7.2f}"


if __name__ == "__main__":
    students_right = 0
    teachers_right = 0
    for request in REQUESTS:
        if request["student_right"]:
            students_right += 1
        if request["teacher_right"]:
            teachers_right += 1
    total = len(REQUESTS)
    print(f"{total} audited requests")
    print(f"student alone: accuracy {students_right / total:.2f}, cost 1.00")
    print(f"teacher alone: accuracy {teachers_right / total:.2f}, cost 10.00")

    print(f"\n{'escalate at or below':>20}{'escalated':>11}{'accuracy':>10}{'cost':>7}")
    for threshold in thresholds_to_try(REQUESTS):
        print(f"   {row(run_cascade(REQUESTS, threshold))}")

    shipped = run_cascade(REQUESTS, 0.50)
    print(f"\nwhat shipped, 0.50: {shipped['escalated']} escalated, accuracy {shipped['accuracy']:.2f}, cost {shipped['cost']:.2f}")
    for target in [0.90, 0.99]:
        chosen = choose_threshold(REQUESTS, target)
        print(f"target {target:.2f}: escalate at or below {chosen['threshold']:.2f}, "
              f"{chosen['escalated']} escalated, accuracy {chosen['accuracy']:.2f}, cost {chosen['cost']:.2f}")
    print(f"target 1.01: {choose_threshold(REQUESTS, 1.01)}")

    try:
        run_cascade([], 0.5)
    except ValueError as error:
        print(f"\nrejected: {error}")

    assert shipped["accuracy"] == 0.7
    assert choose_threshold(REQUESTS, 0.90)["threshold"] == 0.70, "the cheapest threshold that reaches the teacher's own accuracy"
    assert choose_threshold(REQUESTS, 0.90)["cost"] == 5.0, "at half the cost of the teacher alone"
    assert choose_threshold(REQUESTS, 0.99)["accuracy"] == 1.0, "the cascade can beat the teacher: the student is right where the teacher is not"
    print("\nOK")
