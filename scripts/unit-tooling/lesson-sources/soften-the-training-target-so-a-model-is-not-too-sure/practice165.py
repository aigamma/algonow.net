"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/soften-the-training-target-so-a-model-is-not-too-sure/python/src/soft_target')

top = '''import sys

CLASSES = ["billing", "shipping", "account", "other"]
TICKETS = [700, 200, 70, 30]        # the training tickets of each class
SOFT = 0.1                          # the share of a target that is spread over the classes


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

The classes are not equally common: of 1,000 training tickets 700 are
billing tickets and 30 belong to the class other. As shipped, target
spreads the soft share evenly, so every ticket gives 0.025 to the class
other, and on average the targets say 5.2% for a class that is 3.0% of
the tickets. Change target so that the soft share is spread by the
share of each class among the tickets. The label still gets all the
rest, and a target still adds up to one.

Expected:   other is 3.0% of the tickets, and the targets give it 3.0% on average
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: the soft share is spread by the share
of each class among the tickets.
Everything outside the marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def target(label, counts, soft=0.0):
    """Your change goes here. As shipped: the soft share is spread
    evenly over the classes, however many tickets each has."""
    if not 0 <= label < len(counts):
        raise ValueError(f"label {label} is none of {len(counts)} classes")
    if not 0 <= soft <= 1:
        raise ValueError(f"a soft share of {soft} is no share")
    wanted = [soft / len(counts)] * len(counts)
    wanted[label] += 1 - soft
    return wanted


'''
answer = '''# --- answer begins ---
def target(label, counts, soft=0.0):
    """What the model is trained to say for one example: its label,
    with a soft share spread by the share of each class among the
    tickets."""
    if not 0 <= label < len(counts):
        raise ValueError(f"label {label} is none of {len(counts)} classes")
    if not 0 <= soft <= 1:
        raise ValueError(f"a soft share of {soft} is no share")
    total = sum(counts)
    if total <= 0:
        raise ValueError("no class has a ticket")
    wanted = []
    for count in counts:
        wanted.append(soft * count / total)
    wanted[label] += 1 - soft
    return wanted
# --- answer ends ---


'''
main = '''def mean_target(counts, soft):
    """What the targets of all tickets say on average, class by class."""
    mean = [0.0] * len(counts)
    for label, count in enumerate(counts):
        wanted = target(label, counts, soft)
        for place, want in enumerate(wanted):
            mean[place] += want * count / sum(counts)
    return mean


if __name__ == "__main__":
    got = target(3, TICKETS, SOFT)
    if abs(got[0] - 0.07) > 1e-9:
        print(f"NOT OK: with 700, 200, 70 and 30 tickets and a soft share of 0.1, the first class "
              f"gets {got[0]:.3f} of the target of a ticket of the last class; by its share of the "
              "tickets that is 0.070")
        sys.exit(1)
    if abs(sum(got) - 1) > 1e-9:
        print(f"NOT OK: the target of a ticket of the last class adds up to {sum(got):.3f}; the "
              "label keeps its own share of the soft part, and a target adds up to 1")
        sys.exit(1)
    even = target(0, [2, 2, 2, 2], SOFT)
    if abs(even[0] - 0.925) > 1e-9:
        print(f"NOT OK: four classes with 2 tickets each: the label gets {even[0]:.3f} and another "
              f"class {even[1]:.3f}; with equal shares that is the even target, 0.925 and 0.025")
        sys.exit(1)
    plain = target(1, TICKETS)
    if plain != [0.0, 1.0, 0.0, 0.0]:
        print(f"NOT OK: without a soft share the label gets {plain[1]:.3f} and the first class "
              f"{plain[0]:.3f}; a target without a soft share is all on the label")
        sys.exit(1)
    mean = mean_target(TICKETS, SOFT)
    print(f"{'class':<10}{'tickets':>8}{'share':>8}{'mean target':>13}")
    for kind, count, value in zip(CLASSES, TICKETS, mean):
        print(f"{kind:<10}{count:>8}{count / sum(TICKETS):>8.1%}{value:>13.1%}")
    print(f"other is {TICKETS[3] / sum(TICKETS):.1%} of the tickets, and the targets give it "
          f"{mean[3]:.1%} on average")
    print("OK")
'''
(pkg / 'starter.py').write_bytes((starter_doc + top + stub + main).encode('utf-8'))
(pkg / 'practice_answer.py').write_bytes((answer_doc + top + answer + main).encode('utf-8'))
(pkg / '__init__.py').write_bytes(b'''"""Soft target lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every function. tests/test_measurements.py trains a small classifier on seeded
points with the same targets. Nothing else is needed.
"""
''')
for name in ('starter.py', 'practice_answer.py'):
    text = (pkg / name).read_text(encoding='utf-8')
    assert text.isascii(), name
    assert all(len(line) <= 100 for line in text.splitlines()), [line for line in text.splitlines() if len(line) > 100]
print('practice files written')
