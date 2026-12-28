"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/check-the-gold-labels-where-two-models-differ/python/src/gold_audit')

top = '''import sys

# a test case: its name, its gold label, the answer of the old model, the
# answer of the new model, and what a careful person says when asked
CASES = [
    ("c01", "billing", "billing", "billing", "billing"),
    ("c02", "login", "login", "login", "login"),
    ("c03", "billing", "billing", "shipping", "shipping"),
    ("c04", "billing", "billing", "billing", "billing"),
    ("c05", "login", "login", "login", "login"),
    ("c06", "login", "login", "shipping", "shipping"),
    ("c07", "billing", "billing", "billing", "billing"),
    ("c08", "login", "login", "login", "login"),
    ("c09", "billing", "billing", "billing", "shipping"),
    ("c10", "billing", "billing", "billing", "billing"),
    ("c11", "login", "login", "billing", "login"),
    ("c12", "shipping", "login", "shipping", "shipping"),
]
# of the cases on which the two models agree, every third one, beginning
# with the first
SAMPLE = ["c01", "c05", "c09"]


def score(answers, gold):
    """How many answers are the gold label of their case."""
    right = 0
    for case in gold:
        if answers[case] == gold[case]:
            right += 1
    return right


def checked(gold, cases, person):
    """The gold labels after a person has looked at `cases`: a copy of
    gold with the wrong labels corrected, and the cases that changed.
    `person` holds what the person says about a case."""
    fixed, changed = dict(gold), []
    for case in cases:
        if person[case] != fixed[case]:
            fixed[case] = person[case]
            changed.append(case)
    return fixed, changed


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

After the check of the worked example one wrong gold label is left: c09,
where both models give the answer of the gold label. No check of the
cases where the models differ can find it. Change to_check so that the
person also looks at every third case on which the two models agree,
beginning with the first of those. What that sample finds says how
wrong the labels are that nobody has looked at.

Expected: 7 of 12 cases checked: the 4 where the models differ, and 3 of the 8 where they agree
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: the person also looks at every
third case on which the two models agree. Everything outside the marked
region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def to_check(old, new):
    """Your change goes here. As shipped: the cases where the two models
    give different answers, in the order of the cases."""
    cases = []
    for case in old:
        if old[case] != new[case]:
            cases.append(case)
    return cases


'''
answer = '''# --- answer begins ---
def to_check(old, new):
    """The cases where the two models give different answers, and every
    third case on which they agree, beginning with the first of those."""
    cases, agreed = [], 0
    for case in old:
        if old[case] != new[case]:
            cases.append(case)
        else:
            if agreed % 3 == 0:
                cases.append(case)
            agreed += 1
    return cases
# --- answer ends ---


'''
main = '''if __name__ == "__main__":
    gold, old, new, person = {}, {}, {}, {}
    for case, label, first, second, said in CASES:
        gold[case] = label
        old[case] = first
        new[case] = second
        person[case] = said
    count = len(CASES)
    cases = to_check(old, new)
    apart, sampled = 0, []
    for case in gold:
        if old[case] != new[case]:
            apart += 1
            if case not in cases:
                print(f"NOT OK: every case where the models differ is checked, and {case} is not")
                sys.exit(1)
        elif case in cases:
            sampled.append(case)
    if sampled != SAMPLE:
        print(f"NOT OK: of the cases on which the models agree, {', '.join(SAMPLE)} are checked; "
              f"this list has {', '.join(sampled) or 'none'}")
        sys.exit(1)
    if len(cases) != apart + len(sampled):
        print(f"NOT OK: the list has {len(cases)} entries for {apart + len(sampled)} cases")
        sys.exit(1)
    fixed, changed = checked(gold, cases, person)
    same = count - apart
    left = same - len(sampled)
    wrong = 0
    for case in sampled:
        if case in changed:
            wrong += 1

    print(f"{len(cases)} of {count} cases checked: the {apart} where the models differ, and "
          f"{len(sampled)} of the {same} where they agree")
    print(f"{len(changed)} labels changed: {', '.join(changed)}")
    print(f"old model {score(old, fixed)} of {count}, new model {score(new, fixed)} of {count}")
    print(f"{wrong} of the {len(sampled)} sampled labels was wrong, so about "
          f"{round(wrong * left / len(sampled))} of the {left} that nobody checked may be wrong")
    print("OK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Gold audit lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every function. tests/test_measurements.py runs the same functions on 2,000
seeded test cases. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "check-the-gold-labels-where-two-models-differ"
version = "0.1.0"
description = "A person checks the gold labels of the test cases on which two models give different answers, before the models are compared on labels that one of them helped to make: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
