"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/evaluate-with-dropout-switched-off/python/src/eval_mode')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
head = solution[solution.index("# The last layer of the classifier"):solution.index("def validate_shipped(model, examples, seed):")]
assert head.endswith('    return right\n\n\n'), repr(head[-60:])

top = '''import sys

'''
starter_doc = '''"""Practice: change one behavior of the worked example.

The worked example switches the model to evaluation mode for a
validation, and leaves it there. In a fine-tune a validation runs
between training steps. So every step after the first validation then
runs without dropout, and the regularization that the recipe asked for
is gone without a word. Change validate so that after it the model is in
the mode it was in before, whatever happens in between.

Hint: keep the mode in a name before you change it. Then try and
finally: the lines under finally run when the lines under try end, with
a result or with an error.

Expected: 9 of 10 right, and all six steps of the small loop at the
bottom run in training mode.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: the mode of the model is put back
after a validation, whatever happens. Everything outside the marked
region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def validate(model, examples):
    """Your change goes here. As shipped the model is switched to
    evaluation mode, and it stays there."""
    model["training"] = False
    return count_right(model, examples, None)
'''
answer = '''# --- answer begins ---
def validate(model, examples):
    """Score the model in evaluation mode, and put its mode back
    afterwards. The line under finally runs when the lines under try
    end: after the result is ready, and also when an example raises an
    error."""
    before = model["training"]
    model["training"] = False
    try:
        return count_right(model, examples, None)
    finally:
        model["training"] = before
# --- answer ends ---
'''
main = '''

if __name__ == "__main__":
    model = {"weights": MODEL["weights"], "rate": MODEL["rate"], "training": True}
    got = validate(model, EXAMPLES)
    if got != 9:
        print(f"NOT OK: a validation runs in evaluation mode, where 9 of the 10 examples are right; got {got!r}")
        sys.exit(1)
    if model["training"] is not True:
        print(f"NOT OK: a model that was in training mode is in training mode again after a validation; got {model['training']!r}")
        sys.exit(1)
    model["training"] = False
    validate(model, EXAMPLES)
    if model["training"] is not False:
        print(f"NOT OK: a model that was in evaluation mode stays there: the mode is put back, and not set; got {model['training']!r}")
        sys.exit(1)
    model["training"] = True
    try:
        validate(model, [(None, 1)])
    except TypeError:
        pass
    if model["training"] is not True:
        print(f"NOT OK: an example without inputs raises an error, and the mode is put back all the same; got {model['training']!r}")
        sys.exit(1)

    steps = 6
    print(f"a fine-tune of {steps} steps, with a validation after the third")
    print(f"\\n{'step':<6}mode of the model")
    with_dropout = 0
    for step in range(1, steps + 1):
        mode = "evaluation"
        if model["training"]:
            mode = "training"
            with_dropout += 1
        print(f"{step:<6}{mode}")
        if step == 3:
            print(f"{'':<6}validation: {validate(model, EXAMPLES)} of {len(EXAMPLES)} right")
    print(f"\\nsteps with dropout on: {with_dropout} of {steps}")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + head + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + head + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Evaluation mode lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every score against one found another way, in which the inputs that stay are
named beforehand. tests/test_measurements.py holds the seeded property checks
and the measurement of what shipped. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "evaluate-with-dropout-switched-off"
version = "0.1.0"
description = "Switch a model to evaluation mode before it is scored, so that dropout is off and one checkpoint gets one score: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
