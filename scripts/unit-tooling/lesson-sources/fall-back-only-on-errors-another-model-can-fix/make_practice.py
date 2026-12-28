import pathlib
pkg = pathlib.Path('scenarios/fall-back-only-on-errors-another-model-can-fix/python/src/model_fallback')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
head = solution[solution.index('MODELS = ["large", "medium", "small"]'):solution.index("def ask_shipped(")]
ask = solution[solution.index("def ask(request, models):"):solution.index('if __name__ == "__main__":')]
assert head.endswith('    return f"an answer from {model}"\n\n\n') and ask.endswith("\n\n\n")

starter_doc = '''"""Practice: change one behavior of the worked example.

Some requests must not go to the small model: it cannot use the tools that
the request needs. Write ask_within: like ask, and the chain ends at the
weakest model that may answer this request. If no model up to that one
answers, nobody does.

Hint: models.index(weakest) is the place of that model in the list, counted
from 0. A slice up to that place plus one is the part of the chain that may
answer. Hand that part to ask.

Expected: with medium as the weakest model, r4 gets no answer, where the
small model answered it before, and r2 is still answered by the medium one.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

'''
answer_doc = '''"""Answer to the practice variation: ask_within ends the chain at the weakest
model that may answer. Everything outside the marked region is the practice
starter, unchanged. Run alone: python practice_answer.py
"""
import sys

'''
stub = '''def ask_within(request, models, weakest):
    """Your change goes here. As shipped it is the worked example's ask, and
    any model may answer."""
    return ask(request, models)
'''
answer = '''# --- answer begins ---
def ask_within(request, models, weakest):
    """Like ask, and the chain ends at `weakest`: a model after it in the
    list does not get the request."""
    return ask(request, models[:models.index(weakest) + 1])
# --- answer ends ---
'''
main = '''def outcome(request, weakest):
    """Who answers a request when the chain ends at `weakest`, as a text."""
    try:
        result = ask_within(request, MODELS, weakest)
    except ValueError as error:
        return "passed on: " + type(error).__name__
    except RuntimeError:
        return "no model answers"
    if not result:
        return "nothing at all"
    return result["model"] + " answers"


if __name__ == "__main__":
    if outcome(REQUESTS[3], "medium") != "no model answers":
        print(f"NOT OK: r4 may go no further than the medium model, and large and medium both fail it; got: {outcome(REQUESTS[3], 'medium')}")
        print("Cut the list of models after the weakest one that may answer, and hand that part to ask.")
        sys.exit(1)
    if outcome(REQUESTS[1], "medium") != "medium answers":
        print(f"NOT OK: the weakest model that may answer is still allowed to; for r2 got: {outcome(REQUESTS[1], 'medium')}")
        sys.exit(1)
    if outcome(REQUESTS[3], "small") != "small answers" or outcome(REQUESTS[0], "large") != "large answers":
        print(f"NOT OK: with small as the weakest model nothing changes, and with large only the large model is asked; got: {outcome(REQUESTS[3], 'small')}, and {outcome(REQUESTS[0], 'large')}")
        sys.exit(1)
    if outcome(REQUESTS[2], "medium") != "passed on: ValueError":
        print(f"NOT OK: a request that is wrong is still passed on at once; for r3 got: {outcome(REQUESTS[2], 'medium')}")
        sys.exit(1)

    print(f"{'request':<9}{'any model':<26}no further than medium")
    for request in REQUESTS:
        print(f"{request['id']:<9}{outcome(request, 'small'):<26}{outcome(request, 'medium')}")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + head + ask + stub + "\n\n" + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + head + ask + answer + "\n\n" + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Model fallback lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every walk down the chain against one worked out another way.
tests/test_measurements.py holds the seeded property checks and the
measurement of what shipped. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parents[1] / 'pyproject.toml').write_text('''[project]
name = "fall-back-only-on-errors-another-model-can-fix"
version = "0.1.0"
description = "Fall back to the next model only when a model timed out or was busy, and pass every other error on at once: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('practice files written')
