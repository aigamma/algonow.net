"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/run-a-shadow-model-with-tools-that-only-note/python/src/shadow_run')

top = '''import sys

# days since each order was delivered
ORDERS = {"A1": 12, "A2": 40, "A3": 8, "A4": 52, "A5": 61, "A6": 25, "A7": 44, "A8": 5}
# eight tickets that ask for money back: the order, and the sum in cents
TICKETS = [
    ("A1", 1500), ("A2", 4200), ("A3", 900), ("A4", 2400),
    ("A5", 3900), ("A6", 12900), ("A7", 5200), ("A8", 1500),
]
LEDGER = []  # every refund that was paid: the order and the cents


def look_up(order):
    """A tool that reads: the days since an order was delivered."""
    return ORDERS[order]


def refund(order, cents):
    """A tool that acts: money leaves the account."""
    LEDGER.append((order, cents))
    return "paid"


TOOLS = {"look_up": look_up, "refund": refund}
READS = {"look_up"}  # the tools that change nothing; every other tool acts


def live(order, cents, days):
    """The model in use, as a stand-in: money back within 30 days."""
    if days <= 30:
        return [("refund", {"order": order, "cents": cents})]
    return []


def candidate(order, cents, days):
    """The candidate, as a stand-in. It is new: for order A2 it gives no
    answer in time, and for order A7 it makes a call without arguments."""
    if order == "A2":
        raise TimeoutError("the candidate gave no answer in time")
    if order == "A7":
        return [("refund",)]
    if cents > 10000:
        return []
    if days <= 45:
        return [("refund", {"order": order, "cents": cents})]
    return []


def run(name, arguments, notes=None):
    """Run one tool call. A shadow run comes with a list for notes: in
    it, a call to a tool that is not a read is written down and not run."""
    if notes is not None and name not in READS:
        notes.append((name, arguments))
        return "noted"
    return TOOLS[name](**arguments)


def answer(order, cents, model, notes=None):
    """One ticket, answered by one model: look the order up, ask the
    model, and run the calls that it makes."""
    days = run("look_up", {"order": order}, notes)
    calls = model(order, cents, days)
    for name, arguments in calls:
        run(name, arguments, notes)
    return calls


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

A shadow run must not be able to hurt a ticket in any way. The worked
example saw to it that it cannot act. But the candidate is new, and new
things fail: here it gives no answer in time for one ticket, and for
another it makes a call that the handler cannot read. As the file is
written, such an error ends the ticket, which the live model had
answered well, and every ticket after it. Change serve so that whatever
goes wrong in the shadow run is written down, with the order and the
name of the error, and the next ticket is served. An error of the live
model must still pass on to its caller.

Expected: the candidate failed on 2 of them: A2 TimeoutError, A7 ValueError
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: the shadow run stands in a try of
its own, so that nothing that goes wrong in it can end a ticket, and what
went wrong is written down. Everything outside the marked region is the
practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def serve(tickets, notes, failures):
    """Your change goes here. As shipped: every ticket is answered by the
    live model and then, in its shadow, by the candidate, and an error
    of the candidate ends the ticket and every ticket after it."""
    answers = {}
    for order, cents in tickets:
        answers[order] = answer(order, cents, live)
        answer(order, cents, candidate, notes)
    return answers


'''
answer = '''# --- answer begins ---
def serve(tickets, notes, failures):
    """The live model answers first, outside the try, so its errors pass
    on as before. The shadow run stands in a try of its own: whatever
    goes wrong in it is written down, and the next ticket is served."""
    answers = {}
    for order, cents in tickets:
        answers[order] = answer(order, cents, live)
        try:
            answer(order, cents, candidate, notes)
        except Exception as error:
            failures.append((order, type(error).__name__))
    return answers
# --- answer ends ---


'''
main = '''if __name__ == "__main__":
    notes = []
    failures = []
    try:
        answers = serve(TICKETS, notes, failures)
    except Exception as error:
        print(f"NOT OK: an error of the candidate went to the customer, {type(error).__name__}; "
              "nothing that goes wrong in a shadow run may end a ticket")
        sys.exit(1)
    if len(answers) != len(TICKETS):
        print(f"NOT OK: {len(answers)} of {len(TICKETS)} tickets were answered; the tickets "
              "after a failure of the shadow are served like any other")
        sys.exit(1)
    if LEDGER != [("A1", 1500), ("A3", 900), ("A6", 12900), ("A8", 1500)]:
        print(f"NOT OK: {len(LEDGER)} refunds were paid, and the live model made 4; "
              "the shadow run still comes with the list for its notes")
        sys.exit(1)
    if failures != [("A2", "TimeoutError"), ("A7", "ValueError")]:
        print(f"NOT OK: the candidate failed on 2 tickets, and {len(failures)} of the failures "
              "are written down with the order and the name of the error; "
              "a shadow that fails in silence looks like one that agrees")
        sys.exit(1)
    heard = False
    try:
        serve([("B9", 500)], [], [])
    except KeyError:
        heard = True
    if not heard:
        print("NOT OK: an error of the live model was caught as well, so a customer got no "
              "answer and nobody heard of it; only the shadow run stands in the try")
        sys.exit(1)

    told = []
    for order, name in failures:
        told.append(f"{order} {name}")
    print(f"{len(answers)} tickets were answered by the live model, "
          f"and {len(LEDGER)} refunds were paid")
    print(f"the candidate failed on {len(failures)} of them: {', '.join(told)}")
    print(f"noted: {len(notes)} refunds that the candidate would pay")
    print("an error of the live model still reaches its caller")
    print("OK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Shadow run lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every function. tests/test_measurements.py serves six thousand seeded tickets
with the same functions. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "run-a-shadow-model-with-tools-that-only-note"
version = "0.1.0"
description = "A candidate model answers live tickets in the shadow of the model in use, and its calls to tools that act are written down and not run: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
