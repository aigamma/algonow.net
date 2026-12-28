"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/size-a-test-set-for-the-difference-that-matters/python/src/comparison_size')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')

def block(start, end):
    return solution[solution.index(start):solution.index(end)]

constants = block('MATTERS = 0.03', '# A pilot of 40 questions.')
paired = block('def needed(disagree, difference):', 'def visible(disagree, questions):')
assert 'FAR = 2.8' in constants and 'math.ceil(FAR ** 2' in paired

top = 'import math\nimport sys\n\n' + constants + '\n' + paired
starter_doc = '''"""Practice: change one behavior of the worked example.

Another team ran its two prompts on different questions, so there are no
pairs: only the share of right answers of each prompt. Then the number of
questions depends on those two shares, and each prompt needs its own
questions. Change needed_apart so that it returns how many questions each
prompt needs, and None when the two shares are the same, since there is no
difference to see. As the file is written, it returns the number for
prompts that answer the same questions and disagree on a fifth of them.

Expected: two prompts on different questions, 80 and 83 percent right: 2,623 questions for each
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: for two prompts on different
questions, the number of questions that each one needs. Everything outside
the marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def needed_apart(share_old, share_new):
    """Your change goes here. As shipped: the number for prompts that
    answer the same questions and disagree on a fifth of them."""
    return needed(0.20, share_new - share_old)


'''
answer = '''# --- answer begins ---
def needed_apart(share_old, share_new):
    """How many questions each of two prompts needs when they answer
    different questions: the spread of each share counts, and nothing
    cancels. None when the two shares are the same."""
    difference = share_new - share_old
    if difference == 0:
        return None
    spread = share_old * (1 - share_old) + share_new * (1 - share_new)
    return math.ceil(FAR ** 2 * spread / difference ** 2)
# --- answer ends ---


'''
main = '''if __name__ == "__main__":
    got = needed_apart(0.45, 0.55)
    if got != 389:
        print(f"NOT OK: shares of 0.45 and 0.55 on different questions need 389 questions each; "
              f"got {got}")
        sys.exit(1)
    got = needed_apart(0.80, 0.83)
    if got != 2623:
        print(f"NOT OK: shares of 0.80 and 0.83 need 2,623 questions each; got {got}")
        sys.exit(1)
    got = needed_apart(0.83, 0.80)
    if got != 2623:
        print(f"NOT OK: the number is the same whichever prompt is the better one: 2,623; "
              f"got {got}")
        sys.exit(1)
    try:
        got = needed_apart(0.80, 0.80)
    except ZeroDivisionError:
        got = "an error"
    if got is not None:
        print(f"NOT OK: two prompts with the same share have no difference to see: None; "
              f"got {got}")
        sys.exit(1)

    each = needed_apart(0.80, 0.83)
    print(f"two prompts on different questions, 80 and 83 percent right: "
          f"{each:,} questions for each")
    print(f"on the same questions, where they disagree on 20 percent: "
          f"{needed(0.20, MATTERS):,} questions for both")
    print("OK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Comparison size lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
the functions against ones made another way. tests/test_measurements.py runs
thousands of seeded comparisons of two prompts. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "size-a-test-set-for-the-difference-that-matters"
version = "0.1.0"
description = "How many questions a comparison of two prompts needs, from the difference that matters and the share of questions on which they disagree: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
