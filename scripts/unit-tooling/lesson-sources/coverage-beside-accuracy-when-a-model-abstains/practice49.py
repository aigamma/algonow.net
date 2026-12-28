"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/coverage-beside-accuracy-when-a-model-abstains/python/src/abstain_scores')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
data = solution[solution.index('GOLD = ['):solution.index("def accuracy_shipped(")]
rule = solution[solution.index("def scored(answers, gold):"):solution.index('if __name__ == "__main__":')]
assert data.endswith('"login"]\n\n\n') and rule.endswith('    }\n\n\n')

starter_doc = '''"""Practice: change one behavior of the worked example.

Which of the two models is better depends on what a wrong answer costs.
Write utility: one point for every correct answer, minus `penalty` points
for every wrong one, and nothing for a question that is left open.

Hint: scored(answers, gold) already has the counts. The correct answers
are result["correct"], and the wrong ones are result["wrong"].

Expected: with a penalty of 1, model A scores 6 and model B scores 5. With
a penalty of 3, A scores 0, and B still 5.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

'''
answer_doc = '''"""Answer to the practice variation: utility gives a point for a correct
answer and takes `penalty` points for a wrong one. Everything outside the
marked region is the practice starter, unchanged. Run alone: python practice_answer.py
"""
import sys

'''
stub = '''def utility(answers, gold, penalty):
    """Your change goes here. As shipped a wrong answer costs nothing."""
    return scored(answers, gold)["correct"]
'''
answer = '''# --- answer begins ---
def utility(answers, gold, penalty):
    """One point for every correct answer, minus `penalty` points for
    every wrong one. A question that is left open neither adds nor costs."""
    result = scored(answers, gold)
    return result["correct"] - penalty * result["wrong"]
# --- answer ends ---
'''
main = '''if __name__ == "__main__":
    first = utility(MODEL_A, GOLD, 1)
    if first != 6:
        print(f"NOT OK: with a penalty of 1, the 9 correct and 3 wrong answers of A make 6 points; got {first}")
        sys.exit(1)
    open_ones = utility(MODEL_B, GOLD, 3)
    if open_ones != 5:
        print(f"NOT OK: B has 5 correct answers and no wrong one, and a question left open costs nothing, so B has 5 points at any penalty; got {open_ones}")
        sys.exit(1)
    high, none = utility(MODEL_A, GOLD, 3), utility(MODEL_A, GOLD, 0)
    if (high, none) != (0, 9):
        print(f"NOT OK: A has 0 points with a penalty of 3, and 9 with a penalty of 0; got {high} and {none}")
        sys.exit(1)
    half = utility(MODEL_A, GOLD, 0.5)
    if half != 7.5:
        print(f"NOT OK: a penalty can be a part of a point: with 0.5, A has 7.5 points; got {half}")
        sys.exit(1)

    print(f"{'penalty':>7}{'A':>6}{'B':>6}")
    for penalty in (0, 1, 2, 3):
        print(f"{penalty:>7}{utility(MODEL_A, GOLD, penalty):>6}{utility(MODEL_B, GOLD, penalty):>6}")
    a, b = scored(MODEL_A, GOLD), scored(MODEL_B, GOLD)
    even = (a["correct"] - b["correct"]) / (a["wrong"] - b["wrong"])
    print(f"\\nB is ahead once a wrong answer costs more than {even:.2f} correct ones")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + data + rule + stub + "\n\n" + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + data + rule + answer + "\n\n" + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Coverage beside accuracy lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every count against one taken another way, question by question.
tests/test_measurements.py holds the seeded property checks and the
measurement of what shipped. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parents[1] / 'pyproject.toml').write_text('''[project]
name = "coverage-beside-accuracy-when-a-model-abstains"
version = "0.1.0"
description = "Score a model that may abstain with its coverage, its accuracy when it answers, and its correct answers of all questions: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('practice files written')
