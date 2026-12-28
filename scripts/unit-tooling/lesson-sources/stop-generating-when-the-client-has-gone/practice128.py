"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/stop-generating-when-the-client-has-gone/python/src/gone_client')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')

def block(start, end):
    return solution[solution.index(start):solution.index(end)]

connected = block('def connected(leaves_after, sent):', 'def as_shipped(length, leaves_after):')
assert 'return leaves_after is None or sent < leaves_after' in connected

top = '''import sys

EVERY = 8         # look at the connection every 8 tokens


''' + connected
starter_doc = '''"""Practice: change one behavior of the worked example.

Orbit starts one model call for requests that ask the same thing at the
same moment, and every caller reads from that one stream. So a call can
have several clients. As the file is written, by_the_rule looks at the
first caller only, and stops the call when that one has left: the others
lose an answer that they were still waiting for. Change by_the_rule so
that it stops only when no caller is left. `callers` is a list with one
entry for each caller: after how many tokens that caller leaves, or None
for one that stays.

Expected: two callers, one leaves after 30 tokens and one stays: 200 tokens
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: a call that several callers share
stops only when the last of them has left. Everything outside the marked
region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def by_the_rule(length, callers, every):
    """Your change goes here. As shipped: look at the connection of the
    first caller every `every` tokens, and stop when that one has gone."""
    sent = 0
    while sent < length:
        if sent % every == 0 and not connected(callers[0], sent):
            break
        sent += 1
    return sent


'''
answer = '''# --- answer begins ---
def by_the_rule(length, callers, every):
    """Look at every connection every `every` tokens, before the first
    token too, and stop when no caller is left."""
    sent = 0
    while sent < length:
        if sent % every == 0:
            someone = False
            for leaves_after in callers:
                if connected(leaves_after, sent):
                    someone = True
            if not someone:
                break
        sent += 1
    return sent
# --- answer ends ---


'''
main = '''if __name__ == "__main__":
    got = by_the_rule(200, [30, None], EVERY)
    if got != 200:
        print(f"NOT OK: one caller leaves after 30 tokens and one stays: all 200 tokens; got {got}")
        sys.exit(1)
    got = by_the_rule(200, [None, 30], EVERY)
    if got != 200:
        print(f"NOT OK: one caller stays and one leaves after 30 tokens: all 200 tokens; got {got}")
        sys.exit(1)
    got = by_the_rule(200, [30, 100], EVERY)
    if got != 104:
        print(f"NOT OK: callers who leave after 30 and after 100 tokens: 104 tokens; got {got}")
        sys.exit(1)
    got = by_the_rule(200, [], EVERY)
    if got != 0:
        print(f"NOT OK: a call that nobody waits for is not started; got {got}")
        sys.exit(1)

    print("two callers, one leaves after 30 tokens and one stays: "
          f"{by_the_rule(200, [30, None], EVERY)} tokens")
    print("two callers, who leave after 30 and after 100 tokens: "
          f"{by_the_rule(200, [30, 100], EVERY)} tokens")
    print(f"one caller, who leaves after 30 tokens: {by_the_rule(200, [30], EVERY)} tokens")
    print("OK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Gone client lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every function. tests/test_measurements.py runs a seeded queue of 3,000
requests through four model slots both ways. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "stop-generating-when-the-client-has-gone"
version = "0.1.0"
description = "A streamed answer that stops when its client has left, with a look at the connection every few tokens and before the first one: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
