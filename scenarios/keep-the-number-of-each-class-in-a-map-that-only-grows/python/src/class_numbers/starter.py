"""Practice: change one behavior of the worked example.

Classes also go away. Bug reports now go to another team, and the class
bug is retired: no new ticket may carry it. As the file is written,
retire takes the class out of the map. But the next free number is the
size of the map, so the next new class gets a number that another class
has. Change retire so that the class stays in the map, where its number
stays taken, and its name goes into the set of retired classes.

Expected: a class that is new after that, returns, gets the number 4
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import json
import sys

# the map that the worked example saved beside its examples
NUMBER_OF = {"billing": 0, "bug": 1, "shipping": 2, "account": 3}


def numbers_with(number_of, retired, labels):
    """A class that the map knows keeps its number, and a new class gets
    the next free one. A label of a retired class is refused."""
    numbers = []
    for label in labels:
        if label in retired:
            raise ValueError(f"{label} is retired, and no new example may carry it")
        if label not in number_of:
            number_of[label] = len(number_of)
        numbers.append(number_of[label])
    return numbers


def retire(number_of, retired, label):
    """Your change goes here. As shipped: the class is taken out of the
    map."""
    del number_of[label]


if __name__ == "__main__":
    number_of = dict(NUMBER_OF)
    retired = set()
    retire(number_of, retired, "bug")
    numbers_with(number_of, retired, ["returns"])
    holder = {}
    for label, number in number_of.items():
        if number in holder:
            print(f"NOT OK: {holder[number]} and {label} both have the number {number}; "
                  "a number that was given once stays taken")
            sys.exit(1)
        holder[number] = label

    last = dict(NUMBER_OF)
    gone = set()
    retire(last, gone, "account")
    numbers_with(last, gone, ["returns"])
    if last["returns"] == NUMBER_OF["account"]:
        print(f"NOT OK: returns has the number {last['returns']}, which account had; "
              "an old example of account would read as returns")
        sys.exit(1)
    for label, number in NUMBER_OF.items():
        if number_of.get(label) != number:
            print(f"NOT OK: {label} has no number in the map any more, so the old examples "
                  f"with the number {number} cannot be read; a retired class stays in the map")
            sys.exit(1)
    try:
        given = numbers_with(number_of, retired, ["bug"])
    except ValueError:
        given = None
    if given is not None:
        print(f"NOT OK: a new ticket of the retired class bug was given the number {given[0]}; "
              "retire puts the name into the set of retired classes")
        sys.exit(1)

    told = []
    for label in sorted(retired):
        told.append(label)
    print(f"bug is retired: it keeps the number {number_of['bug']}, "
          "and no new example may carry it")
    print(f"a class that is new after that, returns, gets the number {number_of['returns']}")
    print(f"the map: {json.dumps(number_of)}, retired: {', '.join(told)}")
    print("OK")
