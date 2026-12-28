"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/score-seen-and-unseen-test-questions-apart/python/src/seen_unseen')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
training = solution[solution.index('TRAINING = ['):solution.index('# (the test question, whether the model answered it right)')]
assert training.endswith('    "What happens when a trial ends?",\n]\n'), repr(training[-60:])
key = solution[solution.index('def key(text):'):solution.index('def keys_of(questions):')]
assert key.endswith('    return " ".join("".join(kept).split())\n\n\n'), repr(key[-60:])
scoring = solution[solution.index('def count_right(items):'):solution.index('if __name__ == "__main__":')]
assert scoring.endswith('{count_right(items) / len(items):.0%})"\n\n\n'), repr(scoring[-80:])

top = '''import sys

'''
test = '''# (the test question, whether the model answered it right)
TEST = [
    ("What is the refund window for annual plans?", True),
    ("how do I rotate an API key", True),
    ("Which regions can store my data?", False),
    ("Can I export my data as CSV?", True),
    ("How do I add a second workspace?", True),
    ("Where do I change the  billing email?", True),
    ("Is there a limit on API requests per minute?", False),
    ("How do I turn on single sign-on?", True),
    ("Does the free plan include the audit logs?", True),
    ("How do I delete a workspace?", True),
    ("Does the team plan include priority support?", False),
    ("What happens when my trial ends?", True),
]
LIMIT = 0.7     # a question with this share of its words in common with a training question counts as seen


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

A key finds a question that is written with other capitals. It does not
find one that is worded a little differently: "What happens when my
trial ends?" is not the key of "What happens when a trial ends?", and
the model has seen that answer all the same. In this file a test
question counts as seen when it has enough words in common with a
training question, and overlap says how many. As the file is written,
overlap gives 1 for two questions with one key and 0 for any others.
Change it so that it gives the share of the words of the two questions
that both have: the number of different words that are in both,
divided by the number of different words that are in either.

Hint: set(key(text).split()) holds the words of a question, each one
once. For two sets, & gives the members of both, and | the members of
either.

Expected: two more test questions count as seen, and the score on the
questions that the model has not seen is 2 of 5.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: the share of the words that two
questions have in common. Everything outside the marked region is the
practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def overlap(one, other):
    """Your change goes here. As shipped: 1 for one key, and 0 otherwise."""
    if key(one) == key(other):
        return 1.0
    return 0.0
'''
answer = '''# --- answer begins ---
def overlap(one, other):
    """The share of the words of two questions that both have: 1 for the
    same words, and 0 for no word in common."""
    first = set(key(one).split())
    second = set(key(other).split())
    return len(first & second) / len(first | second)
# --- answer ends ---
'''
rest = '''def most_alike(question, training):
    """The highest overlap of a question with any training question."""
    best = 0.0
    for other in training:
        best = max(best, overlap(question, other))
    return best


def split(test, training):
    """The test items whose question has at least LIMIT of its words in
    common with a training question, and the others."""
    seen = []
    unseen = []
    for question, right in test:
        if most_alike(question, training) >= LIMIT:
            seen.append((question, right))
        else:
            unseen.append((question, right))
    return seen, unseen


'''
main = '''if __name__ == "__main__":
    got = overlap("Does the free plan include the audit logs?", "Does the free plan include audit logs?")
    if got != 1.0:
        print(f"NOT OK: the two questions have the same seven words, so the overlap is 1.0; got {got!r}")
        sys.exit(1)
    got = overlap("Does the plan include seats?", "How many seats does the team plan include?")
    if got != 0.625:
        print(f"NOT OK: five words are in both and eight in either, which is 0.625; got {got!r}")
        sys.exit(1)
    got = overlap("add a workspace", "delete a workspace")
    if got != 0.5:
        print(f"NOT OK: two words are in both and four in either, which is 0.5; got {got!r}")
        sys.exit(1)

    seen, unseen = split(TEST, TRAINING)
    print(f"{len(TEST)} test questions, {len(TRAINING)} training questions; seen from an overlap of {LIMIT}\\n")
    print(f"{'test question':<46}{'overlap':<9}answer")
    for question, right in TEST:
        print(f"{question:<46}{most_alike(question, TRAINING):<9.2f}{'right' if right else 'wrong'}")
    print(f"\\nseen in training:      {told(seen)}")
    print(f"not seen:              {told(unseen)}")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + training + test + key + stub + '\n\n' + rest + scoring + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + training + test + key + answer + '\n\n' + rest + scoring + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Seen and unseen lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every key and every split against one made another way.
tests/test_measurements.py holds the seeded property checks and the measurement
of what shipped. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "score-seen-and-unseen-test-questions-apart"
version = "0.1.0"
description = "Split a test set into the questions that are also in the training data and the ones that are not, and score the two apart, so that a memorized answer does not count as skill: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
