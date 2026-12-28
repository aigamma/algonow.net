"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/serve-the-student-at-temperature-one/python/src/serving_temperature')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')

def block(start, end):
    return solution[solution.index(start):solution.index(end)]

body = block('    top = max(scores)\n', 'def as_shipped(scores):')
assert body.count('return shares') == 1 and 'math.exp((score - top) / temperature)' in body

top = 'import math\nimport sys\n\nTRAINED_AT = 4.0     # the temperature of the distillation that made this student\n\n\n'
starter_doc = '''"""Practice: change one behavior of the worked example.

The temperature got into the serving code as a second argument: a call
like softmax(scores, 4.0) reads like any other call, and nothing in it
says what the 4.0 is. Change softmax so that the temperature can only be
handed over by its name: softmax(scores, temperature=4.0). A call that
hands it over without the name has to be refused. The training code has to
name it too. As the file is written, softmax takes it either way.

Expected: a temperature without its name is refused
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: the temperature can only be handed
over by its name, and the training code names it. Everything outside the
marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def softmax(scores, temperature=1.0):
    """Your change goes here. As shipped: the temperature is the second
    argument, with or without its name."""
''' + body + '''def softened(scores):
    """The training code: the shares at the temperature of the
    distillation. As shipped it hands the temperature over without a name."""
    return softmax(scores, TRAINED_AT)


'''
answer = '''# --- answer begins ---
def softmax(scores, *, temperature=1.0):
    """Scores to shares that add up to one. Every argument after the star
    has to be handed over by its name, so a call cannot set the
    temperature by accident."""
''' + body.rstrip('\n') + '''


def softened(scores):
    """The training code: the shares at the temperature of the
    distillation, handed over by its name."""
    return softmax(scores, temperature=TRAINED_AT)
# --- answer ends ---


'''
rest = '''def near(one, other):
    """Whether two lists of numbers are the same to four decimals."""
    if len(one) != len(other):
        return False
    for left, right in zip(one, other):
        if abs(left - right) > 0.00005:
            return False
    return True


'''
main = '''if __name__ == "__main__":
    scores = [2.0, 1.0]
    try:
        softmax(scores, 4.0)
        print("NOT OK: softmax(scores, 4.0) is taken; a temperature without its name "
              "has to be refused")
        sys.exit(1)
    except TypeError:
        pass
    try:
        got = softmax(scores, temperature=4.0)
    except TypeError:
        got = None
    if got is None or not near(got, [0.5622, 0.4378]):
        print(f"NOT OK: softmax(scores, temperature=4.0) gives about [0.5622, 0.4378]; got {got}")
        sys.exit(1)
    try:
        got = softmax(scores)
    except TypeError:
        got = None
    if got is None or not near(got, [0.7311, 0.2689]):
        print(f"NOT OK: softmax(scores) is a plain softmax, about [0.7311, 0.2689]; got {got}")
        sys.exit(1)
    try:
        got = softened(scores)
    except TypeError:
        got = None
    if got is None or not near(got, [0.5622, 0.4378]):
        print(f"NOT OK: the training code hands the temperature over by its name; got {got}")
        sys.exit(1)

    print("a temperature without its name is refused")
    by_name, plain, trained = softmax(scores, temperature=4.0), softmax(scores), softened(scores)
    print(f"by its name, at 4.0: [{by_name[0]:.2f}, {by_name[1]:.2f}]")
    print(f"with no temperature: [{plain[0]:.2f}, {plain[1]:.2f}]")
    print(f"the training code names it: [{trained[0]:.2f}, {trained[1]:.2f}]")
    print("OK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + stub + rest + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + answer + rest + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Serving temperature lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
the softmax against one made another way. tests/test_measurements.py distills
a seeded student and serves it at three temperatures. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "serve-the-student-at-temperature-one"
version = "0.1.0"
description = "Serve a distilled student with a plain softmax, and keep the temperature of the distillation in the training code: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
