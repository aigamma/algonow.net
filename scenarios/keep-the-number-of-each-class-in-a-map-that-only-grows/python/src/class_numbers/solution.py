"""Keep the number of each class in a map that only grows.

Orbit trains a model that sorts support tickets into classes, and a
model works with numbers: every class has one. The job that shipped made
the numbers anew each week, from the classes it found in the tickets of
that week, in the order of the alphabet. In the second week a new class
appeared, account, which comes first in the alphabet. So every old class
moved up by one, and the examples that were stored in the first week now
read as other classes.

The rule: the number of a class is given once and kept. The map from a
class to its number is data. It is saved beside the examples, a new
class gets the next free number, and no class ever changes its number.

Run alone: python solution.py
"""
import json

# the classes of the tickets of two weeks, as people named them
WEEK_ONE = ["billing", "bug", "shipping", "bug", "billing", "shipping"]
WEEK_TWO = ["account", "bug", "billing", "account", "shipping", "bug"]


def numbers_as_shipped(labels):
    """What shipped: the classes of this batch in the order of the
    alphabet, and for each label the place of its class."""
    classes = sorted(set(labels))
    numbers = []
    for label in labels:
        numbers.append(classes.index(label))
    return numbers, classes


def numbers_with(number_of, labels):
    """The rule: a class that the map knows keeps its number, and a new
    class gets the next free one. The map grows, and nothing in it moves."""
    numbers = []
    for label in labels:
        if label not in number_of:
            number_of[label] = len(number_of)
        numbers.append(number_of[label])
    return numbers


def names_of(number_of):
    """The map turned around: a list with the name of class n at place n."""
    names = [None] * len(number_of)
    for label, number in number_of.items():
        names[number] = label
    return names


def misread(numbers, names, labels):
    """How many stored numbers read as another class than the one that
    they were stored for."""
    wrong = 0
    for number, label in zip(numbers, labels, strict=True):
        if names[number] != label:
            wrong += 1
    return wrong


def listed(names):
    """Every class with its number, in the order of the numbers."""
    parts = []
    for number, name in enumerate(names):
        parts.append(f"{name} {number}")
    return ", ".join(parts)


def spaced(numbers):
    """Numbers in a row, with a blank between them."""
    texts = []
    for number in numbers:
        texts.append(str(number))
    return " ".join(texts)


if __name__ == "__main__":
    labels = WEEK_ONE + WEEK_TWO
    print(f"{len(labels)} tickets of two weeks, and one class that is new in the second: account")
    print()
    print("as shipped, each week makes its numbers from its own classes, by the alphabet")
    first, classes_one = numbers_as_shipped(WEEK_ONE)
    second, classes_two = numbers_as_shipped(WEEK_TWO)
    shipped = first + second
    print(f"  week one  {listed(classes_one)}")
    print(f"  week two  {listed(classes_two)}")
    print(f"  stored    {spaced(shipped)}")
    wrong = misread(shipped, classes_two, labels)
    print(f"  read with the numbers of week two, {wrong} of {len(labels)} examples "
          "are another class than they were")

    print("with the rule, a class keeps its number, and a new class gets the next one")
    number_of = {}
    kept = numbers_with(number_of, WEEK_ONE)
    print(f"  week one  {listed(names_of(number_of))}")
    kept += numbers_with(number_of, WEEK_TWO)
    print(f"  week two  {listed(names_of(number_of))}")
    print(f"  stored    {spaced(kept)}")
    right = misread(kept, names_of(number_of), labels)
    print(f"  read with the map that was kept, {right} of {len(labels)} examples "
          "are another class than they were")
    print(f"  the map, as it is saved beside the examples: {json.dumps(number_of)}")

    assert classes_one == ["billing", "bug", "shipping"], "three classes in the first week"
    assert classes_two == ["account", "billing", "bug", "shipping"], "account comes first"
    assert shipped[:6] == [0, 1, 2, 1, 0, 2] and wrong == 6, "all of week one reads wrongly"
    assert number_of == {"billing": 0, "bug": 1, "shipping": 2, "account": 3}, "the map grew"
    assert kept == [0, 1, 2, 1, 0, 2, 3, 1, 0, 3, 2, 1] and right == 0, "nothing moved"
    assert numbers_with(number_of, ["bug", "bug"]) == [1, 1] and len(number_of) == 4, "known"
    assert json.loads(json.dumps(number_of)) == number_of, "the map comes back as it was saved"
    assert sorted({"b", "a", "b"}) == ["a", "b"] and ["a", "b"].index("b") == 1, "set and index"
    print("OK")
