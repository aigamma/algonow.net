"""Answer to the practice variation: skill is the share of the Brier
score of saying the share of urgent tickets for every ticket that a
model takes away. Everything outside the marked region is the practice
starter, unchanged.
Run alone: python practice_answer.py
"""
import sys

URGENT = [1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1]
MODELS = {
    "flat": [0.3] * 12,
    "bold": [0.99] * 4 + [0.01] * 8,
    "careful": [0.8] * 4 + [0.4] + [0.05] * 6 + [0.4],
}


def brier(said, urgent):
    """The mean of the squared distance between the probability said and
    what happened: 0 for a model that is sure and right every time."""
    total = 0.0
    for p, u in zip(said, urgent, strict=True):
        total += (p - u) ** 2
    return total / len(said)


# --- answer begins ---
def skill(said, urgent):
    """The share of the Brier score of saying the share of urgent
    tickets for every ticket that a model takes away: 1 for a model that
    is sure and right every time, 0 for one that is no better than the
    share, and less than 0 for one that is worse."""
    share = sum(urgent) / len(urgent)
    flat = brier([share] * len(urgent), urgent)
    if flat == 0:
        raise ValueError("every ticket came out the same: there is nothing to compare with")
    return 1 - brier(said, urgent) / flat
# --- answer ends ---


if __name__ == "__main__":
    share = sum(URGENT) / len(URGENT)
    perfect = []
    wrong = []
    for u in URGENT:
        perfect.append(float(u))
        wrong.append(1.0 - u)
    got = skill(perfect, URGENT)
    if got != 1:
        print(f"NOT OK: a model that says 1 for every urgent ticket and 0 for the others has the "
              f"skill {got:.3f}; it is 1, since nothing of the score is left")
        sys.exit(1)
    got = skill([share] * len(URGENT), URGENT)
    if abs(got) > 1e-9:
        print(f"NOT OK: saying the share of urgent tickets, {share:.2f}, for every ticket has the "
              f"skill {got:.3f}; it is 0, since that is what skill is measured against")
        sys.exit(1)
    got = skill(wrong, URGENT)
    if got >= 0:
        print(f"NOT OK: a model that is sure and wrong about every ticket has the skill {got:.3f}; "
              "it is less than 0, since saying the share is better than that")
        sys.exit(1)
    got = skill([0.5, 0.5, 0.5, 0.5], [1, 1, 0, 0])
    if abs(got) > 1e-9:
        print(f"NOT OK: for four tickets of which two were urgent, saying 0.50 has the skill "
              f"{got:.3f}; it is 0, since the share is that of the tickets that skill is given")
        sys.exit(1)
    try:
        got = skill([0.9, 0.9], [1, 1])
    except ValueError:
        got = None
    except ZeroDivisionError:
        print("NOT OK: when every ticket came out the same, skill divided by zero; "
              "raise ValueError, since there is nothing to compare with")
        sys.exit(1)
    if got is not None:
        print(f"NOT OK: when every ticket came out the same, skill gave {got}; "
              "raise ValueError, since there is nothing to compare with")
        sys.exit(1)

    print(f"{len(URGENT)} tickets, {sum(URGENT)} urgent; skill is the share of the Brier score "
          f"of saying {share:.2f} for every ticket that a model takes away")
    for name, said in MODELS.items():
        print(f"  {name:<10}Brier {brier(said, URGENT):.3f}  skill {skill(said, URGENT):>6.3f}")
    print("OK")
