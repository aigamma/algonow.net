import pathlib
pkg = pathlib.Path('scenarios/smooth-loss-with-corrected-moving-average/python/src/loss_average')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
shared = solution[solution.index("BETA = 0.9"):solution.index("def steps_until_close(")]
assert shared.endswith("    return curve\n\n\n")

starter_doc = '''"""Practice: change one behavior of the worked example.

The corrected average is also what a single loss can be judged against.
Write spikes: the steps whose loss is more than `factor` times the corrected
average of the losses before it. In the run below, step 7 has a loss of
5.20, where the six losses before it average 2.23.

Hint: smoothed(losses, beta) gives the corrected average after every step.
For the loss at index i, the average of the losses before it stands at
index i - 1, and its step number is i + 1. Start at index 1: the first loss
has nothing before it.

Expected: with a factor of 2, the only spike is step 7.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

# The losses of twelve steps. At step 7 a batch went badly.
RUN = [2.31, 2.28, 2.35, 2.19, 2.24, 2.10, 5.20, 2.02, 2.07, 1.96, 1.99, 1.90]
FACTOR = 2
'''
answer_doc = '''"""Answer to the practice variation: spikes compares every loss with the
corrected average of the losses before it. Everything outside the marked
region is the practice starter, unchanged. Run alone: python practice_answer.py
"""
import sys

# The losses of twelve steps. At step 7 a batch went badly.
RUN = [2.31, 2.28, 2.35, 2.19, 2.24, 2.10, 5.20, 2.02, 2.07, 1.96, 1.99, 1.90]
FACTOR = 2
'''
stub = '''def spikes(losses, beta, factor):
    """Your change goes here. As shipped no step is a spike."""
    return []
'''
answer = '''# --- answer begins ---
def spikes(losses, beta, factor):
    """The steps, counted from 1, whose loss is more than `factor` times
    the corrected average of the losses before it."""
    curve = smoothed(losses, beta)
    found = []
    for index in range(1, len(losses)):
        if losses[index] > factor * curve[index - 1]:
            found.append(index + 1)
    return found
# --- answer ends ---
'''
main = '''def numbered(steps):
    """A list of steps as text, or the word none."""
    words = []
    for step in steps:
        words.append(str(step))
    return " ".join(words) or "none"


if __name__ == "__main__":
    before = smoothed(RUN, BETA)[5]         # the corrected average of the six losses before step 7
    found = spikes(RUN, BETA, FACTOR)
    if 7 not in found:
        print(f"NOT OK: step 7 has a loss of {RUN[6]:.2f}, more than {FACTOR} times the average of {before:.2f} before it; got the steps: {numbered(found)}")
        sys.exit(1)
    if 1 in found:
        print(f"NOT OK: the first step has no losses before it, and is never a spike; got the steps: {numbered(found)}")
        sys.exit(1)
    if found != [7]:
        print(f"NOT OK: step 7 is the only spike in this run; got the steps: {numbered(found)}")
        sys.exit(1)
    calm = spikes(RUN, BETA, 3)
    other = spikes([9.0, 1.0, 1.0, 5.0], 0.5, FACTOR)
    if calm != [] or other != [4]:
        print(f"NOT OK: with a factor of 3 this run has no spike, and in the losses 9.0, 1.0, 1.0, 5.0 with a beta of 0.5 the only spike is step 4; got the steps: {numbered(calm)}, and: {numbered(other)}")
        sys.exit(1)

    print(f"step 7: a loss of {RUN[6]:.2f} against an average of {before:.2f} before it")
    print(f"spikes with a factor of {FACTOR}: step {numbered(found)}")
    old = smoothed_shipped(RUN, BETA)
    alarms = []
    for index in range(1, len(RUN)):
        if RUN[index] > FACTOR * old[index - 1]:
            alarms.append(index + 1)
    print(f"the same test against the curve that starts at 0: steps {numbered(alarms)}")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + shared + stub + "\n\n" + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + shared + answer + "\n\n" + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Corrected moving average lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every value of the curve against a weighted mean written out in full.
tests/test_measurements.py holds the seeded property checks and the
measurement of what shipped. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parents[1] / 'pyproject.toml').write_text('''[project]
name = "smooth-loss-with-corrected-moving-average"
version = "0.1.0"
description = "Smooth a training loss with a moving average that is divided by the share real losses have filled, so that it is right from the first step: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('practice files written')
