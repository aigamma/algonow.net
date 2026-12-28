"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/average-only-the-real-tokens-of-a-padded-batch/python/src/masked_mean')

top = '''import math
import sys

VECTORS = {    # a name, and the vector that the index keeps for it
    "reset a password": [4.0, 1.0],
    "billing and plans": [6.0, 6.0],
    "export your data": [1.0, 4.0],
}
QUERY = [4.0, 1.0]


def dot(one, other):
    """The sum of the products of two vectors, place by place."""
    total = 0.0
    for this, that in zip(one, other, strict=True):
        total += this * that
    return total


def near(got, wanted):
    """Whether what a function gave is a list of the wanted numbers."""
    if not isinstance(got, list) or len(got) != len(wanted):
        return False
    for this, that in zip(got, wanted):
        if abs(this - that) > 0.000000001:
            return False
    return True


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

An index often keeps its vectors with a length of one. Then the plain
sum of products, the dot product, is the cosine, and nothing has to be
divided when a query comes in. Without that step a long vector wins:
here the vector of "billing and plans" is twice as long as the others,
and its dot product with the query is the largest, though "reset a
password" points the same way as the query. As shipped, unit gives the
vector back as it is. Change it so that it gives a new vector with the
same direction and a length of one, and stops with a ValueError for a
vector of zeros, which has no direction.

Expected:   the closest text by dot product: reset a password
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: a vector with the same direction
and a length of one. Everything outside the marked region is the
practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def unit(vector):
    """Your change goes here. As shipped: the vector as it is."""
    return list(vector)


'''
answer = '''# --- answer begins ---
def unit(vector):
    """A new vector with the same direction and a length of one: each
    number divided by the length of the vector, which is the square
    root of the sum of its squares. A vector of zeros has no direction."""
    squares = 0.0
    for value in vector:
        squares += value * value
    if squares == 0:
        raise ValueError("a vector of zeros has no direction")
    scaled = []
    for value in vector:
        scaled.append(value / math.sqrt(squares))
    return scaled
# --- answer ends ---


'''
main = '''if __name__ == "__main__":
    given = [3.0, 4.0]
    got = unit(given)
    if not near(got, [0.6, 0.8]):
        print(f"NOT OK: the vector [3.0, 4.0], whose length is 5, gave {got}; "
              "with a length of one it is [0.6, 0.8]")
        sys.exit(1)
    if given != [3.0, 4.0]:
        print(f"NOT OK: the vector that was handed in is now {given}; "
              "unit gives a new vector and leaves the old one as it was")
        sys.exit(1)
    try:
        got = unit([0.0, 0.0])
    except ValueError:
        got = "refused"
    except ZeroDivisionError:
        got = "a ZeroDivisionError"
    if got != "refused":
        print(f"NOT OK: a vector of zeros gave {got}; "
              "it has no direction, and unit says so with a ValueError")
        sys.exit(1)
    best, score = None, -2.0
    for name in VECTORS:
        plain = dot(QUERY, VECTORS[name])
        found = dot(unit(QUERY), unit(VECTORS[name]))
        print(f"{name:<19}{plain:>6.2f} as kept, {found:.2f} with a length of one")
        if found > score:
            best, score = name, found
    print(f"the closest text by dot product: {best}")
    print("OK")
'''
(pkg / 'starter.py').write_bytes((starter_doc + top + stub + main).encode('utf-8'))
(pkg / 'practice_answer.py').write_bytes((answer_doc + top + answer + main).encode('utf-8'))
(pkg / '__init__.py').write_bytes(b'''"""Masked mean lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every function. tests/test_measurements.py runs the same functions on a seeded
index of 600 pages. Nothing else is needed.
"""
''')
for name in ('starter.py', 'practice_answer.py'):
    text = (pkg / name).read_text(encoding='utf-8')
    assert text.isascii(), name
    assert all(len(line) <= 100 for line in text.splitlines()), [line for line in text.splitlines() if len(line) > 100]
print('practice files written')
