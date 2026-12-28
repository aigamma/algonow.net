"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/mix-old-examples-into-the-new-fine-tuning-set/python/src/old_and_new')

top = '''import math
import sys

OLD = [
    ("refund my order", 1),
    ("track my parcel", 0),
    ("refund please", 1),
    ("parcel is late", 0),
    ("card charged twice", 1),
    ("where is the parcel", 0),
    ("payment is late", 1),
    ("courier not arrived", 0),
    ("charge is wrong", 1),
    ("parcel missing", 0),
    ("where is my receipt", 1),
    ("track the courier", 0),
]
NEW = [
    ("go refund parcel is late", 0),
    ("go invoice is wrong", 1),
    ("go refund not arrived", 0),
    ("go where is my refund", 0),
    ("go invoice missing", 1),
    ("go refund parcel please", 0),
]
ROUNDS = 20
RATE = 0.2
EVERY = 2


def score(weights, text):
    """How much a model of words holds a ticket to be about billing: the
    sum of the weights of its words, and of the weight that every ticket
    has, which is kept under the empty word. Over 0 is billing."""
    total = weights.get("", 0.0)
    for word in text.split():
        total += weights.get(word, 0.0)
    return total


def trained(weights, examples, rounds=ROUNDS, rate=RATE):
    """A copy of the weights after training on the examples, in their
    order, for a number of rounds."""
    weights = dict(weights)
    for _ in range(rounds):
        for text, label in examples:
            off = label - 1 / (1 + math.exp(-score(weights, text)))
            for word in [""] + text.split():
                weights[word] = weights.get(word, 0.0) + rate * off
    return weights


def misread(weights, examples):
    """The tickets that the model puts on the wrong side."""
    texts = []
    for text, label in examples:
        if (score(weights, text) > 0) != (label == 1):
            texts.append(text)
    return texts


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

In the worked example every round mixes in the same old tickets: the
first three. With six old tickets that is half of them. With twelve it
is a quarter, and the nine others are never seen again. Change mixed so
that it takes a start: the number of old tickets that earlier rounds
have taken. With a start of 3 the old tickets that are mixed in are the
fourth, the fifth and the sixth, and after the last old ticket comes
the first again. tuned, which is given, then makes a new mix for every
round, and each round takes up the old tickets where the last one
stopped.

Expected:   after 20 rounds the model reads 12 of 12 old tickets and 6 of 6 new ones
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: mixed takes a start, so that each
round takes up the old tickets where the last one stopped. Everything
outside the marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def mixed(new, old, every=EVERY, start=0):
    """Your change goes here. As shipped: the start is not used, so every
    round mixes in the same old examples, from the first."""
    examples = []
    for place, example in enumerate(new, start=1):
        examples.append(example)
        if place % every == 0:
            examples.append(old[(place // every - 1) % len(old)])
    return examples


'''
answer = '''# --- answer begins ---
def mixed(new, old, every=EVERY, start=0):
    """The new examples, with one old example after every so many of
    them. The old ones are taken in turn, from the one at start, and
    after the last comes the first again."""
    examples = []
    for place, example in enumerate(new, start=1):
        examples.append(example)
        if place % every == 0:
            examples.append(old[(start + place // every - 1) % len(old)])
    return examples
# --- answer ends ---


'''
main = '''def tuned(weights, new, old, rounds=ROUNDS, rate=RATE, every=EVERY):
    """Training on the new examples with old ones mixed in, with a new
    mix for every round: each round takes up the old examples where the
    last one stopped."""
    taken = len(new) // every
    for number in range(rounds):
        weights = trained(weights, mixed(new, old, every, number * taken), 1, rate)
    return weights


def numbers(examples, old):
    """Which old tickets are among some examples: their numbers, from 1,
    in the order in which they come."""
    found = []
    for example in examples:
        if example in old:
            found.append(old.index(example) + 1)
    return found


def listed(found):
    """Numbers in a row."""
    parts = []
    for number in found:
        parts.append(str(number))
    return ", ".join(parts)


if __name__ == "__main__":
    plain = mixed(NEW, OLD)
    try:
        later = mixed(NEW, OLD, EVERY, 3)
        around = mixed(NEW, OLD, EVERY, 11)
    except IndexError:
        print("NOT OK: with a start, mixed looked for an old ticket past the last one; "
              "after the last old ticket comes the first again")
        sys.exit(1)
    found = numbers(plain, OLD)
    if found != [1, 2, 3] or len(plain) != 9:
        print(f"NOT OK: without a start the old tickets mixed in are {listed(found)}; "
              "they are 1, 2, 3, as in the worked example")
        sys.exit(1)
    kept = []
    for example in later:
        if example in NEW:
            kept.append(example)
    if kept != NEW or len(later) != 9 or later[2] in NEW or later[5] in NEW or later[8] in NEW:
        print("NOT OK: with a start of 3 the new tickets are not all there, in their order, "
              "with an old ticket after every 2; a start changes only which old tickets come")
        sys.exit(1)
    found = numbers(later, OLD)
    if found != [4, 5, 6]:
        print(f"NOT OK: with a start of 3 the old tickets mixed in are {listed(found)}; "
              "they are 4, 5, 6, since three were taken before")
        sys.exit(1)
    found = numbers(around, OLD)
    if found != [12, 1, 2]:
        print(f"NOT OK: with a start of 11 the old tickets mixed in are {listed(found)}; "
              "they are 12, 1, 2: after the last old ticket comes the first again")
        sys.exit(1)

    print(f"{len(OLD)} old tickets and {len(NEW)} new ones; "
          "each round takes up the old tickets where the last one stopped")
    taken = len(NEW) // EVERY
    for number in range(4):
        found = numbers(mixed(NEW, OLD, EVERY, number * taken), OLD)
        print(f"  round {number + 1} mixes in old tickets {listed(found)}")
    model = tuned(trained({}, OLD), NEW, OLD)
    old_right = len(OLD) - len(misread(model, OLD))
    new_right = len(NEW) - len(misread(model, NEW))
    print(f"  after {ROUNDS} rounds the model reads {old_right} of {len(OLD)} old tickets "
          f"and {new_right} of {len(NEW)} new ones")
    print("OK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Old and new examples lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every function. tests/test_measurements.py runs the same functions on seeded
tickets of an old product and of a new one. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "mix-old-examples-into-the-new-fine-tuning-set"
version = "0.1.0"
description = "A small model of words is trained on old tickets and then on new ones, alone and with old tickets mixed in after every two new ones, to see what it forgets: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
