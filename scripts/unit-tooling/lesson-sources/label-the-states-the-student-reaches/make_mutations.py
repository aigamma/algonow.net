"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/label-the-states-the-student-reaches/python/src/student_states')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
add(S, 'RIGHT = {"start": "ask_order", "has_order": "ask_reason",\n', 'RIGHT = {"start": "ask_order", "has_order": "ask_why",\n', 'data: another right move at a stage')
add(S, '        "has_reason": "policy_checked", "policy_checked": "done"}', '        "has_reason": "done", "policy_checked": "done"}', 'data: a refund of three stages')
add(S, 'TASKS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]\n', 'TASKS = [1, 2, 3, 4, 5, 6, 7, 8, 9]\n', 'data: nine tasks')
add(S, 'LIMIT = 8 ', 'LIMIT = 7 ', 'data: a task may take seven moves')
add(S, 'FALLBACK = "ask_order" ', 'FALLBACK = "recap"     ', 'data: in a new state the student happens to recap')
add(S, 'SLIPS = {(2, 1): "refund", (4, 2): "ask_order", (5, 3): "ask_reason",\n', 'SLIPS = {(2, 1): "refund", (4, 2): "ask_order", (5, 2): "ask_order",\n', 'data: a slip at another move')
add(S, '         (7, 1): "refund", (9, 2): "ask_order"}', '         (7, 1): "ask_order", (9, 2): "ask_order"}', 'data: another wrong move at a slip')
add(S, '         (7, 1): "refund", (9, 2): "ask_order"}', '         (7, 1): "refund"}', 'data: four slips')

TE = '''    stage, wrong = state
    if wrong:
        return "recap"
    return RIGHT[stage]
'''
add(S, TE, TE.replace('    if wrong:\n        return "recap"\n', ''), 'teacher: the move of the stage after a wrong move too')
add(S, TE, TE.replace('        return "recap"\n', '        return wrong\n'), 'teacher: the wrong move again')
add(S, TE, TE.replace('    if wrong:\n', '    if not wrong:\n'), 'teacher: a recap on the way and the move of the stage when lost')
add(S, TE, TE.replace('    return RIGHT[stage]\n', '    return RIGHT["start"]\n'), 'teacher: the first move at every stage')

SP = '''    stage, wrong = state
    if wrong:
        if move == "recap":
            return (stage, "")
        return state
    if move == RIGHT[stage]:
        return (NEXT[stage], "")
    return (stage, move)
'''
add(S, SP, SP.replace('        if move == "recap":\n            return (stage, "")\n        return state\n', '        return (stage, "")\n'), 'step: any move leads back from a wrong one')
add(S, SP, SP.replace('            return (stage, "")\n', '            return (NEXT[stage], "")\n'), 'step: a recap leads one stage on')
add(S, SP, SP.replace('        if move == "recap":', '        if move == RIGHT[stage]:'), 'step: the move of the stage leads back, and a recap does not')
add(S, SP, SP.replace('        return state\n', '        return (stage, move)\n'), 'step: a second wrong move takes the place of the first')
add(S, SP, SP.replace('    if move == RIGHT[stage]:\n        return (NEXT[stage], "")\n', ''), 'step: no move leads on')
add(S, SP, SP.replace('        return (NEXT[stage], "")\n', '        return (stage, "")\n'), 'step: the right move leaves the stage as it is')
add(S, SP, SP.replace('    return (stage, move)\n', '    return (stage, "slip")\n'), 'step: the state does not remember which wrong move it was')
add(S, SP, SP.replace('    return (stage, move)\n', '    return (NEXT[stage], move)\n'), 'step: a wrong move leads one stage on as well')

SH = '''    table = {}
    for task in tasks:
        state = ("start", "")
        for count in range(LIMIT):
            if state[0] == "done":
                break
            table[state] = teacher(state)
            state = step(state, teacher(state))
    return table
'''
add(S, SH, SH.replace('            table[state] = teacher(state)\n', '            table[state] = FALLBACK\n'), 'shown by teacher: the fallback in place of the move of the teacher')
add(S, SH, SH.replace('            table[state] = teacher(state)\n            state = step(state, teacher(state))\n', '            state = step(state, teacher(state))\n            table[state] = teacher(state)\n'), 'shown by teacher: the move is written under the state that follows')
add(S, SH, SH.replace('    return table\n', '    return {}\n'), 'shown by teacher: nothing is shown')
add(S, SH, SH.replace('            if state[0] == "done":\n                break\n', ''), 'shown by teacher: the run goes on after the task is done')
add(S, SH, SH.replace('        for count in range(LIMIT):\n', '        for count in range(2):\n'), 'shown by teacher: only the first two moves of a run are shown')

RU = '''    state = ("start", "")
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
'''
add(S, RU, RU.replace('        move = table.get(state, FALLBACK)\n', '        move = table.get(state, "recap")\n'), 'run: in a new state the student recaps')
add(S, RU, RU.replace('        move = table.get(state, FALLBACK)\n', '        move = teacher(state)\n'), 'run: the teacher plays in place of the student')
add(S, RU, RU.replace('        if (task, count) in SLIPS:\n            move = SLIPS[(task, count)]\n', ''), 'run: the student never slips')
add(S, RU, RU.replace('        if (task, count) in SLIPS:\n', '        if (task, count + 1) in SLIPS:\n'), 'run: a slip comes one move early')
add(S, RU, RU.replace('            move = SLIPS[(task, count)]\n', '            move = "recap"\n'), 'run: every slip is a recap')
add(S, RU, RU.replace('        states.append(state)\n', ''), 'run: no state is written down')
add(S, RU, RU.replace('        if state[0] == "done":\n            return True, count, states\n        states.append(state)\n', '        states.append(state)\n        if state[0] == "done":\n            return True, count, states\n'), 'run: the state after the last move is written down too')
add(S, RU, RU.replace('            return True, count, states\n', '            return True, count + 1, states\n'), 'run: one move too many is counted')
add(S, RU, RU.replace('    return state[0] == "done", LIMIT, states\n', '    return False, LIMIT, states\n'), 'run: a task that is done with its last move counts as not done')
add(S, RU, RU.replace('    for count in range(LIMIT):\n', '    for count in range(LIMIT + 1):\n'), 'run: one move more than the limit')
add(S, RU, RU.replace('    state = ("start", "")\n    states = []\n    for count', '    state = ("has_order", "")\n    states = []\n    for count'), 'run: a task begins at the second stage')

RE = '''    new = set()
    for task in tasks:
        done, moves, states = run(table, task)
        for state in states:
            if state not in table:
                new.add(state)
    return sorted(new)
'''
add(S, RE, RE.replace('            if state not in table:\n                new.add(state)\n', '            new.add(state)\n'), 'reached: every state the student was in')
add(S, RE, RE.replace('            if state not in table:\n', '            if state in table:\n'), 'reached: the states that have a row')
add(S, RE, RE.replace('        for state in states:\n', '        for state in states[-1:]:\n'), 'reached: only the last state of a task')
add(S, RE, RE.replace('    return sorted(new)\n', '    return sorted(new)[:1]\n'), 'reached: only the first of the new states')
add(S, RE, RE.replace('    return sorted(new)\n', '    return sorted(new, reverse=True)\n'), 'reached: the states in the reverse order')
add(S, RE, RE.replace('    for task in tasks:\n        done, moves, states = run(table, task)\n        for state in states:\n            if state not in table:', '    for task in tasks[:5]:\n        done, moves, states = run(table, task)\n        for state in states:\n            if state not in table:'), 'reached: only the first five tasks are run')

WL = '''    larger = dict(table)
    for state in states:
        larger[state] = teacher(state)
    return larger
'''
add(S, WL, WL.replace('    larger = dict(table)\n', '    larger = table\n'), 'with labels: the table that was given is changed')
add(S, WL, WL.replace('    larger = dict(table)\n', '    larger = {}\n'), 'with labels: the rows that were there are lost')
add(S, WL, WL.replace('        larger[state] = teacher(state)\n', '        larger[state] = FALLBACK\n'), 'with labels: the fallback in place of the move of the teacher')
add(S, WL, WL.replace('    for state in states:\n', '    for state in states[1:]:\n'), 'with labels: the first state gets no row')

SU = '''    done = 0
    moves = 0
    for task in tasks:
        finished, count, states = run(table, task)
        if finished:
            done += 1
        moves += count
    return done, moves
'''
add(S, SU, SU.replace('        if finished:\n            done += 1\n', '        done += 1\n'), 'summed: every task counts as done')
add(S, SU, SU.replace('        moves += count\n', '        moves += len(RIGHT)\n'), 'summed: four moves are counted for every task')
add(S, SU, SU.replace('        if finished:\n            done += 1\n        moves += count\n', '        if finished:\n            done += 1\n            moves += count\n'), 'summed: only the moves of the tasks that are done')

add(S, '    shipped = shown_by_teacher(TASKS)\n    print(', '    shipped = with_labels(shown_by_teacher(TASKS), reached(shown_by_teacher(TASKS), TASKS))\n    print(', 'output: what shipped already has the labels')
add(S, '    new = reached(shipped, TASKS)\n', '    new = reached(shipped, TASKS[:4])\n', 'output: the student is run on four tasks only')
add(S, '    ruled = with_labels(shipped, new)\n', '    ruled = with_labels(shipped, new[:2])\n', 'output: the teacher is asked about two states only')
add(S, '        names.append(f"{stage} after {wrong}")\n', '        names.append(f"{wrong} after {stage}")\n', 'output: the stage and the wrong move are changed over')
add(S, 'f"where the teacher needs {len(TASKS) * len(RIGHT)}")', 'f"where the teacher needs {len(TASKS) * LIMIT}")', 'output: the teacher is said to need every move that is allowed')
add(S, 'f"and {len(TASKS) * 10} runs show {len(shown_by_teacher(TASKS * 10))}")', 'f"and {len(TASKS) * 10} runs show {len(shown_by_teacher(TASKS)) * 10}")', 'output: a hundred runs are said to show ten times the states')
add(S, '    print("as shipped, the student is trained on the teacher\'s runs alone")', '    print("as shipped, the student is trained on the teacher\'s runs only")', 'output: another heading')
add(S, '    print("OK")\n', '    print("ok")\n', 'output: another last line')
add(S, 'assert reached(ruled, TASKS) == [], "after the labels no state of these runs is new"', 'assert reached(ruled, TASKS) != [], "after the labels no state of these runs is new"', 'a check is turned round')

A2 = 'practice_answer.py'
AN = '''    lost = {}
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
'''
add(A2, AN, AN.replace('        for state in set(states):\n', '        for state in states:\n'), 'answer: every move in a state counts')
add(A2, AN, AN.replace('            if state not in table:\n                lost[state]', '            if state in table:\n                lost[state]'), 'answer: the states that have a row are counted')
add(A2, AN, AN.replace('lost.get(state, 0) + 1\n', 'lost.get(state, 0) + 2\n'), 'answer: a task counts twice')
add(A2, AN, AN.replace('lost.get(state, 0) + 1\n', '1\n'), 'answer: every state counts once, however many tasks were lost there')
add(A2, AN, AN.replace('        ranked.append((-lost[state], state))\n', '        ranked.append((lost[state], state))\n'), 'answer: the fewest first')
add(A2, AN, AN.replace('    ranked.sort()\n', ''), 'answer: the states are not put in order')
add(A2, AN, AN.replace('    ranked.sort()\n', '    ranked.sort(reverse=True)\n'), 'answer: the order is turned round')
add(A2, AN, AN.replace('    for count, state in ranked[:budget]:\n', '    for count, state in ranked:\n'), 'answer: the budget is not kept')
add(A2, AN, AN.replace('    for count, state in ranked[:budget]:\n', '    for count, state in ranked[:budget + 1]:\n'), 'answer: one state over the budget')
add(A2, AN, AN.replace('    return chosen\n', '    return sorted(chosen)\n'), 'answer: the choice is given in the order of names')
add(A2, 'SLIPS = {(1, 3): "ask_reason", (2, 2): "ask_order", (3, 3): "ask_reason",\n', 'SLIPS = {(1, 3): "ask_reason", (2, 2): "ask_order", (3, 2): "ask_order",\n', 'answer file: a slip at another stage')
add(A2, '         (6, 3): "ask_reason", (9, 0): "refund", (10, 0): "refund"}', '         (6, 3): "ask_reason", (9, 0): "refund"}', 'answer file: five slips')
add(A2, 'TASKS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]\n', 'TASKS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]\n', 'answer file: eleven tasks')
add(A2, '        if run(larger, task)[0]:\n            done += 1\n', '        done += 1\n', 'answer file: every task counts as done')
add(A2, '        larger[state] = teacher(state)\n    done = 0\n', '        larger[state] = FALLBACK\n    done = 0\n', 'answer file: the labels are the fallback')
add(A2, '        if wrong:\n            names.append(f"{stage} after {wrong}")\n', '        if wrong:\n            names.append(f"{wrong} after {stage}")\n', 'answer file: the stage and the wrong move are changed over in a name')
add(A2, '    return " and ".join(names)\n', '    return ", ".join(names)\n', 'answer file: the names are joined with commas')
add(A2, '    by_name = [("has_reason", "ask_order"), ("policy_checked", "ask_reason")]', '    by_name = [("has_reason", "ask_order"), ("start", "refund")]', 'answer file: another pair is told as the one by name')
add(A2, '    print(f"room for 2: {named(asked)}; "', '    print(f"room for two: {named(asked)}; "', 'answer file: another first line')

ST = 'starter.py'
# A check that is weaker lets the answer pass as before, so these are changes of the practice file alone: the test
# of the two files' text holds the checks of the answer to those of the starter.
add(ST, '    return sorted(new)[:budget]\n', '    return sorted(new)[:budget + 1]\n', 'starter: as shipped one state over the budget')
add(ST, '    return sorted(new)[:budget]\n', '    return sorted(new, reverse=True)[:budget]\n', 'starter: as shipped the names in the reverse order')
add(ST, '    if asked != [("policy_checked", "ask_reason")]:\n', '    if len(asked) != 1:\n', 'starter: the second check lets any one state pass')
add(ST, '    if asked != most_first:\n', '    if sorted(asked) != sorted(most_first):\n', 'starter: the third check lets any order pass')
add(ST, '    if to_ask(table, TASKS, 0) != []:\n', '    if to_ask(table, TASKS, 0) is None:\n', 'starter: the fourth check lets a list that is not empty pass')
add(ST, 'f"policy_checked and at start; this gives {named(asked)}")\n        sys.exit(1)', 'f"policy_checked and at start; this gives {named(asked)}")\n        sys.exit(0)', 'starter: the failed check as shipped exits with 0')
add(ST, '    if sorted(asked) != [("policy_checked", "ask_reason"), ("start", "refund")]:\n', '    if len(asked) != 2:\n', 'starter: the first check lets any two states pass')
add(ST, 'NOT OK: with room for 2 states they are the two where', 'NOT OK: with room for two states they are the two where', 'starter: another message')

out = pathlib.Path(sys.argv[1])
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
