"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/score-a-probability-with-the-brier-score/python/src/brier_score')

top = '''import sys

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


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

A Brier score of 0.163 says little alone: how good it is depends on the
tickets. When a third of them are urgent, saying one third for every
ticket already gets 0.222, and when one in a hundred is urgent, saying
0.01 for every ticket gets 0.010. Change skill so that it gives the
share of that score which a model takes away: 1 minus the Brier score
of the model over the Brier score of saying the share of urgent tickets
for every ticket. The share is that of the tickets that skill is given.
A model that is sure and right every time has a skill of 1, saying the
share has 0, and a model that is worse than the share has less than 0.
When every ticket came out the same there is nothing to compare with:
raise ValueError.

Expected: careful   Brier 0.108  skill  0.514
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: skill is the share of the Brier
score of saying the share of urgent tickets for every ticket that a
model takes away. Everything outside the marked region is the practice
starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def skill(said, urgent):
    """Your change goes here. As shipped: the Brier score itself."""
    return brier(said, urgent)


'''
answer = '''# --- answer begins ---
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


'''
main = '''if __name__ == "__main__":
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
'''
(pkg / 'starter.py').write_text(starter_doc + top + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Brier score lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every function. tests/test_measurements.py runs the same functions on seeded
tickets and four made-up models. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "score-a-probability-with-the-brier-score"
version = "0.1.0"
description = "Three models give each ticket a probability, and they are compared by accuracy, by calibration error and by the Brier score, the mean squared distance from what happened: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
