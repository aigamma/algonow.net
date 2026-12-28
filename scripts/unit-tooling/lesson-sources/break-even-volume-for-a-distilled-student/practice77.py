"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/break-even-volume-for-a-distilled-student/python/src/break_even')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
data = solution[solution.index("# Dollars for a million tokens"):solution.index("def months(volume, escalated):")]
assert data.endswith('    return one_time_cost() / saving\n\n\n'), repr(data[-60:])
rest = solution[solution.index("def dollars(amount):"):solution.index('if __name__ == "__main__":')]
assert rest.endswith('    return f"${amount:,.2f}"\n\n\n'), repr(rest[-60:])

top = '''import math
import sys

'''
hosting = '''HOSTING = 60.00         # the practice cost: dollars a month for the server of the student

'''
starter_doc = '''"""Practice: change one behavior of the worked example.

The worked example pays for the student by the token, like the teacher.
In fact the student will run on a server of its own, which costs sixty
dollars a month whether a request comes or not. That cost comes off the
saving of every month. As this file is written, months does not look at
the hosting. Change it so that the months are the cost of the project
divided by what is left of a month's saving after the hosting, and None
when nothing is left.

Hint: work out the saving of one month first, with the volume, and take
the hosting off it. Ask whether anything is left before dividing.

Expected: with sixty dollars a month for the server, ticket routing is
repaid after 336.4 months and not 65.6, and the spam filter after 1.2
months as before.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: the months to break even with a
server that costs the same every month. Everything outside the marked
region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def months(volume, escalated, hosting):
    """Your change goes here. As shipped the hosting is not looked at."""
    requests = break_even(escalated)
    if requests is None:
        return None
    return requests / volume
'''
answer = '''# --- answer begins ---
def months(volume, escalated, hosting):
    """The months until the project is repaid, when the server of the
    student costs `hosting` dollars every month. None when a month with
    the student saves nothing after the server is paid."""
    saved = volume * (request_cost(TEACHER) - blended_cost(escalated)) - hosting
    if saved <= 0:
        return None
    return one_time_cost() / saved
# --- answer ends ---
'''
main = '''

''' + rest + '''def rounded(value):
    """A number of months with one decimal for the checks, or None."""
    if value is None:
        return None
    return round(value, 1)


if __name__ == "__main__":
    got = rounded(months(40000, 0.15, 0.0))
    if got != 65.6:
        print(f"NOT OK: without hosting the months are those of the worked example, 65.6; got {got!r}")
        sys.exit(1)
    got = rounded(months(40000, 0.15, 60.0))
    if got != 336.4:
        print(f"NOT OK: sixty dollars come off the saving of every month, which leaves 336.4 months; got {got!r}")
        sys.exit(1)
    got = rounded(months(40000, 0.15, 80.0))
    if got is not None:
        print(f"NOT OK: a server that costs more than a month saves is never repaid, which is None; got {got!r}")
        sys.exit(1)
    got = [rounded(months(40000, 0.97, 0.0)), rounded(months(2000000, 0.05, 60.0))]
    if got != [None, 1.2]:
        print(f"NOT OK: a feature that saves nothing stays None, and a large one hardly notices the server; got {got!r}")
        sys.exit(1)

    teacher = request_cost(TEACHER)
    print(f"the server of the student costs {dollars(HOSTING)} a month, whatever the volume")
    print(f"\\n{'feature':<16}{'saved a month':<15}{'after the server':<18}months")
    for name, volume, escalated in FEATURES:
        saved = volume * (teacher - blended_cost(escalated))
        time = months(volume, escalated, HOSTING)
        shown = "none"
        if time is not None:
            shown = f"{time:.1f}"
        print(f"{name:<16}{dollars(saved):<15}{dollars(saved - HOSTING):<18}{shown}")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + hosting + data + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + hosting + data + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Break-even lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every break-even against one found another way, by adding up the bills of each
way month after month until they cross. tests/test_measurements.py holds the
property checks and the measurement of what shipped. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "break-even-volume-for-a-distilled-student"
version = "0.1.0"
description = "Work out what one request saves with a distilled student, the volume at which the project is repaid, and the months that takes: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
