"""A seeded world for on-policy labels: a task of several steps, a teacher that never slips, and a student that is a
table of the teacher's moves with a slip now and then. What does it cost that the teacher's own runs show no slip?"""
import random

STEPS = 8            # a task is done after 8 right moves in a row of stages
MOVES = 5            # each stage has one right move out of 5
LIMIT = 24           # moves allowed for one task


def teacher(state):
    """The right move in every state. A state is ('stage', n) or ('off', n, wrong): after a wrong move at stage n."""
    if state[0] == 'stage':
        return f"do{state[1]}"
    return "back"                      # undo the wrong move


def step(state, move):
    if state[0] == 'stage':
        if move == f"do{state[1]}":
            return ('stage', state[1] + 1)
        return ('off', state[1], move)
    if move == "back":
        return ('stage', state[1])
    return state                        # anything else: still off


def run(policy, rng, slip, default="again"):
    """One task with a policy that is a table; returns (done, moves, the states it was in)."""
    state, seen, last = ('stage', 0), [], None
    for count in range(LIMIT):
        seen.append(state)
        if state == ('stage', STEPS):
            return True, count, seen
        move = policy.get(state)
        if move is None:
            move = last if default == "again" and last is not None else "do0"
        if rng.random() < slip and state[0] == 'stage':
            move = f"wrong{int(rng.random() * (MOVES - 1))}"
        last = move
        state = step(state, move)
    return state == ('stage', STEPS), LIMIT, seen


def teacher_runs(count):
    table = {}
    for _ in range(count):
        state = ('stage', 0)
        while state != ('stage', STEPS):
            table[state] = teacher(state)
            state = step(state, teacher(state))
    return table


def score(table, seed, tasks, slip):
    rng = random.Random(seed)
    done = moves = 0
    unseen = set()
    for _ in range(tasks):
        ok, used, seen = run(table, rng, slip)
        done += 1 if ok else 0
        moves += used
        unseen |= {state for state in seen if state not in table and state != ('stage', STEPS)}
    return done, moves, unseen


for slip in (0.02, 0.05, 0.1):
    table = teacher_runs(10)
    print('slip', slip, 'states in', len(table), 'teacher runs of 10 and of 1000 give the same table:', teacher_runs(1000) == table)
    for round_ in range(5):
        done, moves, unseen = score(table, 14301, 1000, slip)
        ask_done, _, ask_unseen = score(table, 14400 + round_, 50, slip)        # the labeling round: 50 student runs
        print('   round', round_, 'table', len(table), '| done', done, 'of 1000 | unseen states met in 1000 tasks', len(unseen), '| labels bought from 50 student runs', len(ask_unseen))
        for state in ask_unseen:
            table[state] = teacher(state)
    total = STEPS + STEPS * (MOVES - 1)
    print('   all states that can be reached', total, '| chance of a task with no slip', round((1 - slip) ** STEPS, 3))
