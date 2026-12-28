"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/take-weight-decay-out-of-the-gradient/python/src/decoupled_decay')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
settings = solution[solution.index("LR = 0.01"):solution.index("GRADIENTS = {")]
assert settings.endswith('STEPS = 100\n\n'), repr(settings[-40:])
adaptive = solution[solution.index("def adaptive_step(gradient, state, step):"):solution.index("def step_plain(weight, gradient, state, step):")]
assert adaptive.endswith('    return LR * average / (math.sqrt(square) + TINY)\n\n\n'), repr(adaptive[-60:])

top = '''import math
import sys

'''
extra = '''SIZE = 4.0          # the size of the gradient, which changes its sign at every step


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

In fine-tuning, a weight does not start at zero: it starts at the value
that the long training before has given it, and that value is worth
keeping. A decay toward zero pulls every weight away from it, by ten
percent in a hundred steps. As this file is written, pull takes its share
of the weight itself, whatever the anchor is. Change it so that it takes
its share of the distance between the weight and its anchor, the value
that the weight started from.

Hint: the distance is the weight minus the anchor. It is negative for a
weight that has fallen below its anchor, and then the pull is upward.

Expected: after a hundred steps the weight stands at 1.9840, where the
decay toward zero leaves 1.7936.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: the decay pulls a weight toward the
value that it started from, and not toward zero. Everything outside the
marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def pull(weight, anchor):
    """Your change goes here. As shipped the decay takes its share of the
    weight itself, so it pulls toward zero whatever the anchor is."""
    return LR * DECAY * weight
'''
answer = '''# --- answer begins ---
def pull(weight, anchor):
    """What the decay takes from a weight at one step: its share of the
    distance between the weight and the value that it started from."""
    return LR * DECAY * (weight - anchor)
# --- answer ends ---
'''
main = '''

def train(start, size, steps, anchor):
    """The weight after each step, for a gradient of one size that changes
    its sign at every step, with a decay that pulls toward `anchor`."""
    weight = start
    state = {"m": 0.0, "v": 0.0}
    history = []
    for step in range(1, steps + 1):
        gradient = size
        if step % 2 == 0:
            gradient = -size
        weight = weight - pull(weight, anchor) - adaptive_step(gradient, state, step)
        history.append(weight)
    return history


def near(one, other):
    return abs(one - other) < 1e-12


if __name__ == "__main__":
    got = pull(2.0, 2.0)
    if not near(got, 0.0):
        print(f"NOT OK: a weight that stands at its anchor is not pulled at all; got a pull of {got:.4f}")
        sys.exit(1)
    got = pull(3.0, 2.0)
    if not near(got, LR * DECAY * 1.0):
        print(f"NOT OK: a weight that is 1.0 above its anchor is pulled down by {LR * DECAY * 1.0:.4f}; got {got:.4f}")
        sys.exit(1)
    got = pull(1.0, 2.0)
    if not near(got, -LR * DECAY * 1.0):
        print(f"NOT OK: a weight that is 1.0 below its anchor is pulled up, a pull of {-LR * DECAY * 1.0:.4f}; got {got:.4f}")
        sys.exit(1)
    got = pull(2.0, 0.0)
    if not near(got, LR * DECAY * 2.0):
        print(f"NOT OK: the anchor is the one that is handed in: with an anchor of 0.0 the pull is that of the worked example, {LR * DECAY * 2.0:.4f}; got {got:.4f}")
        sys.exit(1)

    toward_zero = train(START, SIZE, STEPS, 0.0)
    toward_start = train(START, SIZE, STEPS, START)
    print(f"a weight that starts at {START}, {STEPS} steps, gradients of {SIZE} that change their sign at every step")
    print(f"decay toward zero:               {toward_zero[-1]:.4f}")
    print(f"decay toward the starting value: {toward_start[-1]:.4f}")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + settings + extra + adaptive + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + settings + extra + adaptive + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Decoupled weight decay lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every weight against one found another way, with the two averages worked out
again at every step from all the gradients so far. tests/test_measurements.py
holds the seeded property checks and the measurement of what shipped. Nothing
else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "take-weight-decay-out-of-the-gradient"
version = "0.1.0"
description = "Apply weight decay to the weight itself and not through the gradient of an adaptive optimizer, so that every weight loses the same share at every step: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
