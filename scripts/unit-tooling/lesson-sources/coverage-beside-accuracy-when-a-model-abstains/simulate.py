"""One simulated model that answers with a confidence, and may be told to abstain below a threshold."""
import random, sys
sys.path.insert(0, '.')
from solution import accuracy_shipped, scored


def simulated_answers(seed=4901, count=2000):
    """For every question the confidence of the model and whether its answer is right.
    The model is right about as often as it says: a confidence of 0.8 is right 80% of the time."""
    rng = random.Random(seed)
    rows = []
    for _ in range(count):
        confidence = round(rng.betavariate(5, 2), 3)          # most questions are easy for the model
        rows.append((confidence, rng.random() < confidence))
    return rows


def at_threshold(rows, threshold):
    """Gold and answers for the model when it abstains below the threshold."""
    gold = ["yes"] * len(rows)
    answers = [None if confidence < threshold else ("yes" if right else "no") for confidence, right in rows]
    return answers, gold


if __name__ == "__main__":
    rows = simulated_answers()
    print('questions', len(rows), 'right if it always answers', sum(right for c, right in rows), 'mean confidence', f"{sum(c for c, r in rows) / len(rows):.3f}")
    print(f"{'threshold':>9}{'answered':>9}{'correct':>8}{'wrong':>6}{'shipped':>9}{'coverage':>9}{'of all':>8}{'u(pen 1)':>9}{'u(pen 3)':>9}{'u(pen 9)':>9}")
    for threshold in (0.0, 0.5, 0.6, 0.7, 0.8, 0.9, 0.95, 0.99):
        answers, gold = at_threshold(rows, threshold)
        s = scored(answers, gold)
        shipped = accuracy_shipped(answers, gold) if s["answered"] else float('nan')
        print(f"{threshold:>9.2f}{s['answered']:>9}{s['correct']:>8}{s['wrong']:>6}{shipped:>9.1%}{s['coverage']:>9.1%}{s['of_all']:>8.1%}{s['correct'] - s['wrong']:>9}{s['correct'] - 3 * s['wrong']:>9}{s['correct'] - 9 * s['wrong']:>9}")
    answers, gold = at_threshold(rows, 1.01)
    print('threshold above every confidence:', scored(answers, gold))
    try:
        accuracy_shipped(answers, gold)
    except ZeroDivisionError as error:
        print('as shipped:', type(error).__name__)
