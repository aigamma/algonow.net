"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/cut-the-prompt-not-the-answer-when-an-example-is-too-long/python/src/cut_prompt')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
def between(start, end):
    return solution[solution.index(start):solution.index(end)]
examples = between('EXAMPLES = {', 'LIMIT = 14')
assert '    return prompt[-room:] + answer\n' in solution and examples.count('"<end>"') == 4

top = '''import sys

''' + examples + '''LIMIT = 14          # how many tokens the model takes for one example
LEAST = 6           # a prompt that is cut keeps at least this many tokens


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

An answer needs enough of its question. Cut to its last five tokens,
the prompt of logged out reads "few minutes since the update": the model
would learn to answer a complaint that it cannot see. As the file is
written, fit keeps whatever room the answer leaves, as the worked
example does, and `least` is not used. Change fit so that an example is
dropped when its prompt would be cut to fewer than `least` tokens. A
prompt that fits whole is never dropped, however short it is.

Hint: take the cut prompt into a name of its own, and compare its length
with least, and with the length of the whole prompt.

Expected: 2 of 4 examples kept.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: an example is dropped when its prompt
would be cut to fewer than the least number of tokens. Everything outside
the marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def fit(prompt, answer, limit, least):
    """Your change goes here. As shipped: the answer whole, and before it
    as much of the end of the prompt as there is room for; None when
    there is no room for any prompt. `least` is not used."""
    room = limit - len(answer)
    if room < 1:
        return None
    return prompt[-room:] + answer


'''
answer = '''# --- answer begins ---
def fit(prompt, answer, limit, least):
    """The answer whole, and before it the end of the prompt. None when
    the prompt would be cut to fewer than `least` tokens, or to none."""
    room = limit - len(answer)
    if room < 1:
        return None
    kept = prompt[-room:]
    if len(kept) < least and len(kept) < len(prompt):
        return None
    return kept + answer
# --- answer ends ---


'''
main = '''if __name__ == "__main__":
    letters = ["a", "b", "c", "d", "e", "f", "g", "h"]
    got = fit(letters, ["x"] * 10, 14, 6)
    if got is not None:
        print(f"NOT OK: a prompt cut to 4 tokens is under the least of 6; got {len(got)} tokens")
        sys.exit(1)
    got = fit(["a", "b"], ["x"] * 10, 14, 6)
    if got != ["a", "b"] + ["x"] * 10:
        print(f"NOT OK: a short prompt that fits whole is kept: 12 tokens; got {got!r}")
        sys.exit(1)
    got = fit(letters, ["x"] * 8, 14, 6)
    if got != letters[2:] + ["x"] * 8:
        print(f"NOT OK: a prompt cut to exactly the least is kept: 14 tokens; got {got!r}")
        sys.exit(1)

    print(f"{len(EXAMPLES)} examples, room for {LIMIT} tokens,",
          f"and at least {LEAST} tokens of a prompt that is cut\\n")
    print(f"{'example':<15}{'prompt':<8}{'answer':<8}by the rule")
    count_kept = 0
    for name, (prompt, answer) in EXAMPLES.items():
        ruled = fit(prompt, answer, LIMIT, LEAST)
        if ruled is None:
            now = "dropped"
        else:
            now = f"kept, with {len(ruled) - len(answer)} of the prompt"
            count_kept += 1
        print(f"{name:<15}{len(prompt):<8}{len(answer):<8}{now}")
    print(f"\\n{count_kept} of {len(EXAMPLES)} examples kept")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Cut prompt lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every example against one built another way.
tests/test_measurements.py holds the measurement of what shipped on seeded
examples. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "cut-the-prompt-not-the-answer-when-an-example-is-too-long"
version = "0.1.0"
description = "Fit a training example into a token limit by cutting the oldest part of its prompt and keeping its answer whole: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
