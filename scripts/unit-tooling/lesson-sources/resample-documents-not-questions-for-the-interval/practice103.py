"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/resample-documents-not-questions-for-the-interval/python/src/cluster_bootstrap')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
def between(start, end):
    return solution[solution.index(start):solution.index(end)]
draw = between('def draw(rng, count):', 'def by_question(documents, rounds, rng):')
interval = between('def interval(scores):', 'if __name__ == "__main__":')
assert 'return int(rng.random() * count)' in draw and 'ordered[int(0.975 * len(ordered)) - 1]' in interval

top = '''import random
import sys

# six documents with different numbers of questions: 1 for a right answer, 0 for a wrong one
DOCUMENTS = {
    "billing": [1, 1, 1, 1, 1, 1, 1, 1],
    "refunds": [1, 1, 1, 0, 1],
    "export": [0, 0],
    "sign in": [1, 1, 1, 1],
    "roles": [1, 0, 1, 1],
    "audit log": [0],
}
ROUNDS = 2000       # how many resamples are drawn
SEED = 7


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

These documents have different numbers of questions, from one to eight.
The benchmark reports the right answers of all questions over all
questions. As the file is written, score_of gives the mean of the
accuracies of the drawn documents, so a document with one question
weighs as much as a document with eight, and the interval is put around
another number than the one the benchmark reports. Change score_of so
that it gives the right answers of all drawn documents over all their
questions.

Hint: add up sum(results) and len(results) over the drawn documents,
and divide once, at the end.

Expected: 79.2% right, with an interval from 43.8% to 94.1%.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: the score of a resample is the
right answers of all drawn documents over all their questions.
Everything outside the marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def score_of(drawn):
    """Your change goes here. As shipped: the mean of the accuracies of
    the drawn documents, each document counting the same."""
    total = 0.0
    for results in drawn:
        total += sum(results) / len(results)
    return total / len(drawn)


'''
answer = '''# --- answer begins ---
def score_of(drawn):
    """The right answers of all drawn documents, over all their questions.
    A document that is drawn twice is in the list twice, and counts twice."""
    right, asked = 0, 0
    for results in drawn:
        right += sum(results)
        asked += len(results)
    return right / asked
# --- answer ends ---


'''
by_document = '''def by_document(documents, rounds, rng):
    """The score of each resample, in which a document is drawn and all of
    its questions come with it."""
    groups = list(documents.values())
    scores = []
    for attempt in range(rounds):
        drawn = []
        for pick in range(len(groups)):
            drawn.append(groups[draw(rng, len(groups))])
        scores.append(score_of(drawn))
    return scores


'''
main = '''if __name__ == "__main__":
    got = score_of([[1, 1, 1, 1], [0]])
    if got != 0.8:
        print(f"NOT OK: 4 right answers of 5 questions: 0.8; got {got:.3f}")
        sys.exit(1)
    got = score_of([[1], [1], [0, 0]])
    if got != 0.5:
        print(f"NOT OK: a document that is drawn twice counts twice: 0.5; got {got:.3f}")
        sys.exit(1)
    got = score_of([[1, 1], [1, 0]])
    if got != 0.75:
        print(f"NOT OK: the score is not rounded on the way: 0.75; got {got:.3f}")
        sys.exit(1)

    whole = score_of(list(DOCUMENTS.values()))
    low, high = interval(by_document(DOCUMENTS, ROUNDS, random.Random(SEED)))
    questions = 0
    for results in DOCUMENTS.values():
        questions += len(results)
    print(f"{questions} questions from {len(DOCUMENTS)} documents of different sizes:",
          f"{whole:.1%} right")
    print(f"{ROUNDS} resamples of documents, with the seed {SEED}\\n")
    print(f"right answers over questions: from {low:.1%} to {high:.1%}")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + draw + stub + by_document + interval + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + draw + answer + by_document + interval + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Cluster bootstrap lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every resample against one made another way.
tests/test_measurements.py holds the measurement of what shipped on seeded
benchmarks whose true accuracy is known. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "resample-documents-not-questions-for-the-interval"
version = "0.1.0"
description = "Put an interval around a benchmark accuracy by resampling whole documents, each with all of its questions: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
