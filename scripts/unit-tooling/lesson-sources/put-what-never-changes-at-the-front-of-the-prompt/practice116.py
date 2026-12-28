"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/put-what-never-changes-at-the-front-of-the-prompt/python/src/stable_front')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')

def block(start, end):
    return solution[solution.index(start):solution.index(end)]

rates = block('WRITE = 125', '# The parts that are the same in every request')
requests = block('# A request: the minute it comes', 'def as_shipped(minute, clock, customer, question):')
tokens = block('def tokens_of(blocks):', 'def bill(requests, build):')
assert 'LIFETIME = 5' in rates and '(14, "14:14", "Ada", 130),' in requests

data = rates + '''MINIMUM = 1024   # a front with fewer tokens is not cached at all

# Two fronts for a small assistant: its rules alone, and its rules with
# examples added, which makes the prompt longer.
SHORT = [("rules", 700)]
LONGER = [("rules", 700), ("examples", 400)]

''' + requests
top = 'import sys\n\n' + data + tokens
starter_doc = '''"""Practice: change one behavior of the worked example.

A small assistant has rules of 700 tokens. Its bill was worked out with
two writes and six hits, and came out twice as high: this provider does
not cache a front of fewer than 1,024 tokens, and says nothing about it.
Change kind_of so that a front under the minimum is plain: neither a hit
nor a write. As the file is written, kind_of knows no minimum.

Expected: a front of 700 tokens: 0 hits, 0 writes, billed like 6,994
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: a front under the minimum is billed
at the plain price, with no hit and no write. Everything outside the
marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def kind_of(front_tokens, known):
    """Your change goes here. As shipped: a front that is in the cache is
    a hit, and any other front is a write."""
    if known:
        return "hit"
    return "write"


'''
answer = '''# --- answer begins ---
def kind_of(front_tokens, known):
    """How a front is billed: plain when it is under the minimum, since
    it is not cached at all; a hit when it is in the cache; and a write
    otherwise."""
    if front_tokens < MINIMUM:
        return "plain"
    if known:
        return "hit"
    return "write"
# --- answer ends ---


'''
rest = '''def bill(requests, stable):
    """The hits, the writes, and the hundredths of a plain token that are
    billed in all, for prompts that begin with the stable blocks."""
    front = tokens_of(stable)
    last_used = None
    hits, writes, billed = 0, 0, 0
    for minute, clock, customer, question in requests:
        known = last_used is not None and minute - last_used < LIFETIME
        kind = kind_of(front, known)
        if kind == "hit":
            hits += 1
            billed += front * READ
        elif kind == "write":
            writes += 1
            billed += front * WRITE
        else:
            billed += front * 100
        last_used = minute
        billed += (8 + 10 + question) * 100
    return hits, writes, billed


'''
main = '''if __name__ == "__main__":
    got = kind_of(700, False)
    if got != "plain":
        print(f"NOT OK: a front of 700 tokens is under the minimum, so plain; got {got!r}")
        sys.exit(1)
    got = kind_of(700, True)
    if got != "plain":
        print(f"NOT OK: a front under the minimum is never read from the cache; got {got!r}")
        sys.exit(1)
    got = kind_of(1024, False)
    if got != "write":
        print(f"NOT OK: a front of exactly the minimum is written; got {got!r}")
        sys.exit(1)
    got = kind_of(3000, True)
    if got != "hit":
        print(f"NOT OK: a long front that is in the cache is a hit; got {got!r}")
        sys.exit(1)

    print(f"a provider that does not cache a front under {MINIMUM:,} tokens\\n")
    for stable in (SHORT, LONGER):
        hits, writes, billed = bill(REQUESTS, stable)
        print(f"a front of {tokens_of(stable):,} tokens: {hits} hits, {writes} writes, "
              f"billed like {billed / 100:,.0f}")
    print("OK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + stub + rest + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + answer + rest + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Stable front lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
the bill against one made another way. tests/test_measurements.py bills seeded
traffic for prompts in both orders. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "put-what-never-changes-at-the-front-of-the-prompt"
version = "0.1.0"
description = "Order a prompt so that its stable part is a front that a provider's cache can read again, and count the hits: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
