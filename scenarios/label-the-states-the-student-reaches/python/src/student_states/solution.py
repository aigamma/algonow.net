"""Label the states the student reaches.

Orbit distills a refund assistant. The teacher works through a refund in
four moves, and its transcripts are the training set: for every state in
them, the move that the teacher made. The student copies them well, but
now and then it slips, and then it is in a state that no transcript shows,
because the teacher never slips. There it has nothing to copy, so it does
something it knows, which does not help, and the task is never done. More
transcripts of the teacher add nothing: they show the same four states.

The rule: run the student. Collect the states that it reached and the
training set does not have. Ask the teacher for its move in each of them,
add those to the training set, and train again.

Run alone: python solution.py
"""

# the move that takes a refund one stage on, and the stage it leads to
RIGHT = {"start": "ask_order", "has_order": "ask_reason",
         "has_reason": "check_policy", "policy_checked": "refund"}
NEXT = {"start": "has_order", "has_order": "has_reason",
        "has_reason": "policy_checked", "policy_checked": "done"}

TASKS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
LIMIT = 8                  # the moves that one task may take
FALLBACK = "ask_order"     # what the student does in a state it has no row for

# (task, number of the move) at which the student slips, and the wrong move
# it makes there: a stand-in for the mistakes of a model. The teacher
# never slips.
SLIPS = {(2, 1): "refund", (4, 2): "ask_order", (5, 3): "ask_reason",
         (7, 1): "refund", (9, 2): "ask_order"}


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


def reached(table, tasks):
    """The states that the student was in and the table has no row for,
    in a steady order."""
    new = set()
    for task in tasks:
        done, moves, states = run(table, task)
        for state in states:
            if state not in table:
                new.add(state)
    return sorted(new)


def with_labels(table, states):
    """A copy of the table with the move of the teacher for each of the
    states."""
    larger = dict(table)
    for state in states:
        larger[state] = teacher(state)
    return larger


def summed(table, tasks):
    """The tasks that were done, and the moves that all tasks took."""
    done = 0
    moves = 0
    for task in tasks:
        finished, count, states = run(table, task)
        if finished:
            done += 1
        moves += count
    return done, moves


if __name__ == "__main__":
    shipped = shown_by_teacher(TASKS)
    print(f"the teacher's {len(TASKS)} runs show {len(shipped)} states, "
          f"and {len(TASKS) * 10} runs show {len(shown_by_teacher(TASKS * 10))}")
    print()
    done, moves = summed(shipped, TASKS)
    print("as shipped, the student is trained on the teacher's runs alone")
    print(f"  {done} of {len(TASKS)} tasks done; "
          f"{len(TASKS) - done} ended in a state that no run of the teacher shows")
    new = reached(shipped, TASKS)
    names = []
    for stage, wrong in new:
        names.append(f"{stage} after {wrong}")
    ruled = with_labels(shipped, new)
    done, moves = summed(ruled, TASKS)
    print("with the rule, the teacher is asked at the states that the student reached")
    print(f"  {len(new)} states asked: {', '.join(names)}")
    print(f"  {done} of {len(TASKS)} tasks done, in {moves} moves "
          f"where the teacher needs {len(TASKS) * len(RIGHT)}")

    assert summed(shipped, TASKS) == (5, 60), "as shipped every slip ends a task"
    assert shown_by_teacher(TASKS * 10) == shipped, "more runs of the teacher show nothing new"
    assert reached(ruled, TASKS) == [], "after the labels no state of these runs is new"
    assert run(ruled, 2) == (True, 6, run(ruled, 2)[2]), "a slip now costs two moves"
    assert len(shipped) == 4 and len(ruled) == 7, "the table grows by the states asked"
    assert shipped == shown_by_teacher(TASKS), "the table that shipped is not changed"
    print("OK")
