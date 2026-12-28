import pathlib
pkg = pathlib.Path('scenarios/keep-only-finished-teacher-outputs/python/src/finished_outputs')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
shared = solution[solution.index("LIMIT = 32"):solution.index("def split(")]
assert shared.endswith("    return None\n\n\n")

starter_doc = '''"""Practice: change one behavior of the worked example.

Dropping an output loses its ticket, and the outputs that were cut off
belong to the longest tickets. So do not only drop: list what is worth a
second try. Write to_send_again: the ids of the outputs that the teacher
should be asked for again. An output that ran into the limit can be asked
for again with a higher limit, and one that broke off can be asked for again
as it is. One that a filter stopped would be stopped again.

Hint: problem(output) gives "length" for an output that ran into the limit,
"broken" for one whose text is not a complete object, another reason for anything
else that did not finish, and None for an output that is fine. Collect the
id when the reason is "length" or "broken".

Expected: t2, t5, and t6 are sent again, and t7 is dropped for good.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import json
import sys

'''
answer_doc = '''"""Answer to the practice variation: to_send_again lists the outputs that
are worth a second try. Everything outside the marked region is the practice
starter, unchanged. Run alone: python practice_answer.py
"""
import json
import sys

'''
stub = '''def to_send_again(outputs):
    """Your change goes here. As shipped nothing is sent again."""
    return []
'''
answer = '''# --- answer begins ---
def to_send_again(outputs):
    """The ids of the outputs that are worth a second try: those that ran
    into the limit, and those that broke off."""
    again = []
    for output in outputs:
        why = problem(output)
        if why == "length" or why == "broken":
            again.append(output["id"])
    return again
# --- answer ends ---
'''
main = '''if __name__ == "__main__":
    again = to_send_again(OUTPUTS)
    if "t2" not in again or "t5" not in again:
        print(f"NOT OK: t2 and t5 ran into the limit, and are worth a second try with a higher one; got {' '.join(again) or 'nothing'}")
        print('Collect the id of an output when problem(output) is "length" or "broken".')
        sys.exit(1)
    if "t7" in again:
        print("NOT OK: t7 was stopped by a filter, which would stop it again; it is not sent again")
        sys.exit(1)
    if "t6" not in again:
        print("NOT OK: t6 broke off although the teacher said it was done; it is worth a second try")
        sys.exit(1)
    if again != ["t2", "t5", "t6"]:
        print(f"NOT OK: an output that is fine is not sent again; got {' '.join(again)}")
        sys.exit(1)

    for_good = []
    for output in OUTPUTS:
        why = problem(output)
        if why is not None and output["id"] not in again:
            for_good.append(output["id"])
    print(f"send to the teacher again: {' '.join(again)}")
    print(f"dropped for good: {' '.join(for_good)}")
    words = total = 0
    for output in OUTPUTS:
        total += output["words"]
        if output["id"] in again:
            words += output["words"]
    print(f"the tickets that get a second try have {words} of the {total} words in the {len(OUTPUTS)} tickets")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + shared + stub + "\n\n" + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + shared + answer + "\n\n" + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Finished teacher outputs lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every verdict against a test of completeness written another way.
tests/test_measurements.py holds the seeded property checks and the
measurement of what shipped. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parents[1] / 'pyproject.toml').write_text('''[project]
name = "keep-only-finished-teacher-outputs"
version = "0.1.0"
description = "Keep a teacher output as a training target only when the teacher finished it and the text is complete, and count the others by reason: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('practice files written')
