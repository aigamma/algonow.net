"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/score-a-question-over-every-wording-of-it/python/src/wordings')

top = '''import sys

RESULTS = {    # a model, and for each of eight questions its marks in three wordings: 1 is right
    "A": [(1, 1, 1), (1, 1, 1), (1, 1, 0), (1, 1, 1), (0, 0, 0), (1, 1, 1), (0, 1, 1), (1, 0, 1)],
    "B": [(1, 0, 0), (1, 1, 0), (1, 0, 1), (1, 1, 1), (1, 0, 0), (1, 0, 1), (1, 1, 0), (0, 1, 1)],
}


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

A share says how much a model holds, and not which questions to look
at. The questions that are answered in some wordings and not in others
are the ones where the wording decides: a question that is right every
time is known, and one that is wrong every time is not known, whatever
the wording. As shipped, depends gives an empty list. Change it so that
it gives the numbers of the questions that are answered in some
wordings and not in others, counted from 1, in their order.

Expected:   B: 7 of 8 questions depend on the wording: 1, 2, 3, 5, 6, 7, 8
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: the questions that are answered
in some wordings and not in others. Everything outside the marked
region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def depends(marks):
    """Your change goes here. As shipped: no question."""
    return []


'''
answer = '''# --- answer begins ---
def depends(marks):
    """The numbers of the questions that are answered in some wordings
    and not in others, counted from 1: any wording is right, and not
    all of them are."""
    numbers = []
    for number, row in enumerate(marks, start=1):
        if any(row) and not all(row):
            numbers.append(number)
    return numbers
# --- answer ends ---


'''
main = '''if __name__ == "__main__":
    got = depends([(1, 1, 1), (1, 0, 1), (0, 0, 0), (0, 0, 1)])
    if got != [2, 4]:
        print(f"NOT OK: of four questions, the second and the fourth are answered in some "
              f"wordings and not in others, but depends gave {got} and not [2, 4]")
        sys.exit(1)
    got = depends([(1, 0), (1, 0), (1, 1)])
    if got != [1, 2]:
        print(f"NOT OK: two questions with the same marks, 1 and 0, gave {got}; "
              "they are two questions, the first and the second, so it is [1, 2]")
        sys.exit(1)
    for name, marks in RESULTS.items():
        found = depends(marks)
        words = []
        for number in found:
            words.append(str(number))
        print(f"{name}: {len(found)} of {len(marks)} questions depend on the wording: "
              f"{', '.join(words)}")
    print("OK")
'''
(pkg / 'starter.py').write_bytes((starter_doc + top + stub + main).encode('utf-8'))
(pkg / 'practice_answer.py').write_bytes((answer_doc + top + answer + main).encode('utf-8'))
(pkg / '__init__.py').write_bytes(b'''"""Wordings lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every function. tests/test_measurements.py runs the same functions on a seeded
test set of 400 questions in five wordings. Nothing else is needed.
"""
''')
for name in ('starter.py', 'practice_answer.py'):
    text = (pkg / name).read_text(encoding='utf-8')
    assert text.isascii(), name
    assert all(len(line) <= 100 for line in text.splitlines()), [line for line in text.splitlines() if len(line) > 100]
print('practice files written')
