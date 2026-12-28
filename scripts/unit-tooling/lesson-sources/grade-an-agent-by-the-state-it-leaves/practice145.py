"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/grade-an-agent-by-the-state-it-leaves/python/src/end_state')

top = '''import copy
import sys

TASK = "refund o17, write a note on it, and tell the customer"

# the world before a run: the orders, the emails sent, and the notes on each order
START = {
    "orders": {"o17": "paid", "o18": "paid"},
    "emails": set(),
    "notes": {},
}

REFERENCE = [("refund", "o17"), ("note", "o17", "refund issued"), ("email", "o17", "refunded")]
RUNS = {
    "run 1": [("refund", "o17"), ("note", "o17", "refund issued"), ("email", "o17", "refunded")],
    "run 2": [("lookup", "o17"), ("refund", "o17"), ("email", "o17", "refunded"),
              ("note", "o17", "refunded, and the customer was told")],
    "run 3": [("refund", "o17"), ("email", "o17", "refunded")],
    "run 4": [("refund", "o17"), ("note", "o18", "refund issued"), ("email", "o17", "refunded")],
}


def lookup(state, order):
    """Read the status of an order. Changes nothing."""
    return state["orders"].get(order, "no such order")


def refund(state, order):
    """Refund an order that exists."""
    if order in state["orders"]:
        state["orders"][order] = "refunded"


def email(state, order, kind):
    """Send an email about an order."""
    state["emails"].add((order, kind))


def note(state, order, text):
    """Write a note on an order, in the words of the agent."""
    if order not in state["notes"]:
        state["notes"][order] = []
    state["notes"][order].append(text)


TOOLS = {"lookup": lookup, "refund": refund, "email": email, "note": note}


def replay(start, calls, tools):
    """Run the calls one after another on a fresh copy of the starting
    state, and return the state they leave. The start is not changed."""
    state = copy.deepcopy(start)
    for call in calls:
        name = call[0]
        arguments = call[1:]
        tools[name](state, *arguments)
    return state


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

The agent can now write a note on an order, in its own words. The grader
compares the whole state. So a run that did the task and wrote "refunded,
and the customer was told" fails, because the reference wrote "refund
issued". Change comparable so that two states compare by how many notes
each order has, and not by what the notes say. A run with no note, with
its note on another order, or with two notes where one is expected must
still fail. Leave the state that comparable is given as it is.

Expected: 2 of 4 runs pass, with the notes compared by their number
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: the notes of an order compare by
their number, and not by their words. Everything outside the marked
region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def comparable(state):
    """Your change goes here. As shipped: the state is compared as it is,
    word for word. Returns what is compared of a state."""
    return state


'''
answer = '''# --- answer begins ---
def comparable(state):
    """What is compared of a state: a copy of it in which every order has
    the number of its notes in place of the notes themselves."""
    plain = copy.deepcopy(state)
    for order in plain["notes"]:
        plain["notes"][order] = len(plain["notes"][order])
    return plain
# --- answer ends ---


'''
main = '''def by_state(start, calls, reference, tools):
    """A run passes when what is compared of the state it leaves equals
    what is compared of the state that the reference calls leave."""
    left = comparable(replay(start, calls, tools))
    return left == comparable(replay(start, reference, tools))


if __name__ == "__main__":
    if not by_state(START, RUNS["run 2"], REFERENCE, TOOLS):
        print("NOT OK: run 2 did the task and wrote its note in other words, and it failed; "
              "compare how many notes an order has, and not what they say")
        sys.exit(1)
    if by_state(START, RUNS["run 3"], REFERENCE, TOOLS):
        print("NOT OK: run 3 wrote no note, and it passed; the notes still count")
        sys.exit(1)
    if by_state(START, RUNS["run 4"], REFERENCE, TOOLS):
        print("NOT OK: run 4 wrote its note on o18, and it passed; "
              "count the notes of each order, and not all of them together")
        sys.exit(1)
    if by_state(START, REFERENCE + [("note", "o17", "refund issued")], REFERENCE, TOOLS):
        print("NOT OK: a run with two notes on o17 passed where one is expected; "
              "compare the number of the notes")
        sys.exit(1)
    state = replay(START, REFERENCE, TOOLS)
    comparable(state)
    if state["notes"] != {"o17": ["refund issued"]}:
        print("NOT OK: comparable changed the state it was given; work on a copy of it")
        sys.exit(1)

    passed = 0
    for name in RUNS:
        verdict = "fail"
        if by_state(START, RUNS[name], REFERENCE, TOOLS):
            verdict = "pass"
            passed += 1
        print(f"{name}  {verdict}")
    print(f"{passed} of {len(RUNS)} runs pass, with the notes compared by their number")
    print("OK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""End state lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every function. tests/test_measurements.py grades seeded runs of two made-up
agents with the same functions. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "grade-an-agent-by-the-state-it-leaves"
version = "0.1.0"
description = "The calls of an agent's run are replayed on a fresh copy of the starting state, and the run passes when it leaves the state that the reference calls leave: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
