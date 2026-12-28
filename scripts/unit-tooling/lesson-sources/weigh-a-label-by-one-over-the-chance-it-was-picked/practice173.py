"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/weigh-a-label-by-one-over-the-chance-it-was-picked/python/src/pick_weights')

top = '''import sys

LABELED = [    # id, the margin of the student, the chance it was picked with, agrees
    (1, 0.03, 1.0, False), (2, 0.08, 1.0, False), (3, 0.12, 1.0, True), (4, 0.17, 1.0, False),
    (5, 0.22, 0.5, True), (6, 0.27, 0.5, False), (9, 0.42, 0.5, False), (10, 0.47, 0.5, True),
    (14, 0.67, 0.25, True), (17, 0.81, 0.25, True), (20, 0.96, 0.25, True),
]


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

Weights have a price. Eleven labels that count for 1, 2 and 4 say less
about all the traffic than eleven labels that count the same: a label
with a large weight speaks for many prompts, and nothing checks it. A
rule of thumb for what such labels are worth is the square of the sum
of the weights, divided by the sum of their squares: the number of
labels of equal weight that would say about as much. As shipped,
effective gives the number of labels, as if every weight were 1. Change
it so that it gives that number, and 0.0 when there is no label.

Expected:   11 labels count as 8.5 labels of equal weight
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: what unevenly picked labels are
worth, as a number of labels of equal weight. Everything outside the
marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def effective(labeled):
    """Your change goes here. As shipped: the number of labels, as if
    every label had the same weight."""
    return float(len(labeled))


'''
answer = '''# --- answer begins ---
def effective(labeled):
    """A rule of thumb for what the labels are worth: the number of
    labels of equal weight that say about as much. It is the square of
    the sum of the weights, divided by the sum of their squares. No
    label is worth 0.0."""
    total, squares = 0.0, 0.0
    for number, margin, chance, agrees in labeled:
        weight = 1 / chance
        total += weight
        squares += weight * weight
    if squares == 0:
        return 0.0
    return total * total / squares
# --- answer ends ---


'''
main = '''if __name__ == "__main__":
    got = effective([(1, 0.1, 1.0, True), (2, 0.1, 1.0, True), (3, 0.1, 1.0, False),
                     (4, 0.9, 0.25, True)])
    if not isinstance(got, float) or round(got, 4) != 2.5789:
        print(f"NOT OK: three labels with a weight of 1 and one with a weight of 4 count as {got}; "
              "the square of 7, over 1 + 1 + 1 + 16, is 2.5789")
        sys.exit(1)
    try:
        got = effective([])
    except ZeroDivisionError:
        got = "a ZeroDivisionError"
    if got != 0.0:
        print(f"NOT OK: without a label the count is {got}; no label is worth 0.0")
        sys.exit(1)
    counts = {}
    for number, margin, chance, agrees in LABELED:
        counts[1 / chance] = counts.get(1 / chance, 0) + 1
    for weight in counts:
        print(f"{counts[weight]:>2} labels with a weight of {weight}")
    print(f"{len(LABELED)} labels count as {effective(LABELED):.1f} labels of equal weight")
    print("OK")
'''
(pkg / 'starter.py').write_bytes((starter_doc + top + stub + main).encode('utf-8'))
(pkg / 'practice_answer.py').write_bytes((answer_doc + top + answer + main).encode('utf-8'))
(pkg / '__init__.py').write_bytes(b'''"""Pick weights lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every function. tests/test_measurements.py runs the same functions on seeded
traffic of 20,000 prompts. Nothing else is needed.
"""
''')
for name in ('starter.py', 'practice_answer.py'):
    text = (pkg / name).read_text(encoding='utf-8')
    assert text.isascii(), name
    assert all(len(line) <= 100 for line in text.splitlines()), [line for line in text.splitlines() if len(line) > 100]
print('practice files written')
