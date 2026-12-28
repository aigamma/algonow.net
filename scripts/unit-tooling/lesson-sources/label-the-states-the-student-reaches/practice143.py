"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/label-the-states-the-student-reaches/python/src/student_states')

top = '''import sys

# the move that takes a refund one stage on, and the stage it leads to
RIGHT = {"start": "ask_order", "has_order": "ask_reason",
         "has_reason": "check_policy", "policy_checked": "refund"}
NEXT = {"start": "has_order", "has_order": "has_reason",
        "has_reason": "policy_checked", "policy_checked": "done"}

TASKS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]
LIMIT = 8                  # the moves that one task may take
FALLBACK = "ask_order"     # what the student does in a state it has no row for

# (task, number of the move) at which the student slips, and the wrong move
# it makes there
SLIPS = {(1, 3): "ask_reason", (2, 2): "ask_order", (3, 3): "ask_reason",
         (6, 3): "ask_reason", (9, 0): "refund", (10, 0): "refund"}


def teacher(state):
    """The move of the teacher in any state. A state is a pair: a stage,
    and the wrong move that was made there, or "" when none was."""
    stage, wrong = state
    if wrong:
        return "recap"
    return RIGHT[stage]


def step(state, move):
    """The state after a move. The right move leads one stage on. Any
    other move is a wrong one, and the state remembers it until a recap."""
    stage, wrong = state
    if wrong:
        if move == "recap":
            return (stage, "")
        return state
    if move == RIGHT[stage]:
        return (NEXT[stage], "")
    return (stage, move)


def shown_by_teacher(tasks):
    """What the teacher's own runs show: for every state in them, the
    move that the teacher made."""
    table = {}
    for task in tasks:
        state = ("start", "")
        for count in range(LIMIT):
            if state[0] == "done":
                break
            table[state] = teacher(state)
            state = step(state, teacher(state))
    return table


def run(table, task):
    """One task done by the student, which is a table of moves: whether
    the task was done, the moves it took, and the states it was in."""
    state = ("start", "")
    states = []
    for count in range(LIMIT):
        if state[0] == "done":
            return True, count, states
        states.append(state)
        move = table.get(state, FALLBACK)
        if (task, count) in SLIPS:
            move = SLIPS[(task, count)]
        state = step(state, move)
    return state[0] == "done", LIMIT, states


def done_with(table, states, tasks):
    """The tasks that are done when the teacher has been asked at the
    states."""
    larger = dict(table)
    for state in states:
        larger[state] = teacher(state)
    done = 0
    for task in tasks:
        if run(larger, task)[0]:
            done += 1
    return done


def named(states):
    """The states as words, for a line of text."""
    names = []
    for stage, wrong in states:
        if wrong:
            names.append(f"{stage} after {wrong}")
        else:
            names.append(stage)
    return " and ".join(names)


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

The teacher is a person's time or a model's bill, and this week it can be
asked about two states and no more. As the file is written, to_ask gives
the states that the table has no row for in the order of their names, and
stops at the budget. So a state in which one task was lost is asked
about, and one in which two were lost is not. Change to_ask so that the
states in which the most tasks were lost come first. A task counts once
for a state, however many moves it stayed there.

Expected: room for 2: policy_checked after ask_reason and start after refund; 11 of 12 tasks done
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: with a budget, the teacher is asked
first about the states in which the most tasks were lost. Everything
outside the marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def to_ask(table, tasks, budget):
    """Your change goes here. As shipped: the states that the table has no
    row for, in the order of their names, and no more than the budget."""
    new = set()
    for task in tasks:
        done, moves, states = run(table, task)
        for state in states:
            if state not in table:
                new.add(state)
    return sorted(new)[:budget]


'''
answer = '''# --- answer begins ---
def to_ask(table, tasks, budget):
    """The states that the table has no row for, the ones in which the
    most tasks were lost first, and no more of them than the budget."""
    lost = {}
    for task in tasks:
        done, moves, states = run(table, task)
        for state in set(states):
            if state not in table:
                lost[state] = lost.get(state, 0) + 1
    ranked = []
    for state in lost:
        ranked.append((-lost[state], state))
    ranked.sort()
    chosen = []
    for count, state in ranked[:budget]:
        chosen.append(state)
    return chosen
# --- answer ends ---


'''
main = '''if __name__ == "__main__":
    table = shown_by_teacher(TASKS)
    asked = to_ask(table, TASKS, 2)
    if sorted(asked) != [("policy_checked", "ask_reason"), ("start", "refund")]:
        print("NOT OK: with room for 2 states they are the two where 3 and 2 tasks were lost, at "
              f"policy_checked and at start; this gives {named(asked)}")
        sys.exit(1)
    asked = to_ask(table, TASKS, 1)
    if asked != [("policy_checked", "ask_reason")]:
        print("NOT OK: with room for 1 state it is the one at policy_checked, where 3 tasks were "
              f"lost; a task counts once, however long it stayed; this gives {named(asked)}")
        sys.exit(1)
    asked = to_ask(table, TASKS, 3)
    most_first = [("policy_checked", "ask_reason"), ("start", "refund"),
                  ("has_reason", "ask_order")]
    if asked != most_first:
        print("NOT OK: with room for 3 states the one where the most tasks were lost comes "
              f"first, and the one with the fewest last; this gives {named(asked)}")
        sys.exit(1)
    if to_ask(table, TASKS, 0) != []:
        print("NOT OK: with room for no state, none is asked about")
        sys.exit(1)

    asked = to_ask(table, TASKS, 2)
    print(f"room for 2: {named(asked)}; "
          f"{done_with(table, asked, TASKS)} of {len(TASKS)} tasks done")
    by_name = [("has_reason", "ask_order"), ("policy_checked", "ask_reason")]
    print(f"by name: {named(by_name)}; "
          f"{done_with(table, by_name, TASKS)} of {len(TASKS)} tasks done")
    print("OK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Student states lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every function. tests/test_measurements.py runs the same functions on a seeded
world of longer tasks. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "label-the-states-the-student-reaches"
version = "0.1.0"
description = "A student that was trained on the teacher's own runs has no row for the states that its own slips lead to; the states that the student reached are collected and the teacher is asked there: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
