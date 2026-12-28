import pathlib
pkg = pathlib.Path('scenarios/smooth-loss-with-corrected-moving-average/python/src/loss_average')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
shared = solution[solution.index("BETA = 0.9"):solution.index("def steps_until_close(")]
assert shared.endswith("    return curve\n\n\n")

starter_doc = '''"""Practice: change one behavior of the worked example.

A smooth curve is also what an alert should watch: one noisy batch is not a
run that is going wrong. Write spikes: the steps whose loss is more than
`factor` times the corrected average of the losses before it. In the run
below, step 7 has a loss of 4.60, where the losses before it average 2.24.

Hint: smoothed(losses, beta) gives the corrected average after every step,
so the average before step number n stands at index n - 2. The first step
has nothing before it, and is never a spike.

Expected: with a factor of 2, the only spike is step 7.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

# The losses of twelve steps. Step 7 is a batch that went badly.
RUN = [2.31, 2.28, 2.35, 2.19, 2.24, 2.10, 4.60, 2.02, 2.07, 1.96, 1.99, 1.90]
FACTOR = 2
'''
answer_doc = '''"""Answer to the practice variation: spikes compares every loss with the
corrected average of the losses before it. Everything outside the marked
region is the practice starter, unchanged. Run alone: python practice_answer.py
"""
import sys

# The losses of twelve steps. Step 7 is a batch that went badly.
RUN = [2.31, 2.28, 2.35, 2.19, 2.24, 2.10, 4.60, 2.02, 2.07, 1.96, 1.99, 1.90]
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
    for step in range(2, len(losses) + 1):
        if losses[step - 1] > factor * curve[step - 2]:
            found.append(step)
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
    found = spikes(RUN, BETA, FACTOR)
    if 7 not in found:
        print(f"NOT OK: step 7 has a loss of 4.60, more than {FACTOR} times the average of 2.24 before it; got the steps: {numbered(found)}")
        print("Compare the loss of a step with the corrected average of the steps before it.")
        sys.exit(1)
    if 1 in found:
        print(f"NOT OK: the first step has no losses before it, and is never a spike; got the steps: {numbered(found)}")
        sys.exit(1)
    if found != [7]:
        print(f"NOT OK: step 7 is the only spike; got the steps: {numbered(found)}")
        sys.exit(1)
    if spikes(RUN, BETA, 3) != [] or spikes([1.0, 1.0, 2.5, 1.0], 0.5, 2) != [3]:
        print(f"NOT OK: with a factor of 3 nothing in this run is a spike, and in 1.0, 1.0, 2.5, 1.0 step 3 is one; got {numbered(spikes(RUN, BETA, 3))} and {numbered(spikes([1.0, 1.0, 2.5, 1.0], 0.5, 2))}")
        sys.exit(1)

    before = smoothed(RUN, BETA)[5]
    print(f"step 7: a loss of {RUN[6]:.2f} against an average of {before:.2f} before it")
    print(f"spikes with a factor of {FACTOR}: step {numbered(found)}")
    false_alarms = []
    old = smoothed_shipped(RUN, BETA)
    for step in range(2, len(RUN) + 1):
        if RUN[step - 1] > FACTOR * old[step - 2]:
            false_alarms.append(step)
    print(f"the same test against the curve that starts at 0: steps {numbered(false_alarms)}")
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
