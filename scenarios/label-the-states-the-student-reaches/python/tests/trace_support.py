"""The trace that the animation must replay, derived from the lesson files:
what the teacher's runs show, every task as the student does it as shipped
and with the rule, the states that the teacher is asked about, the states
that are new once more after that, and what both versions of the practice
variation ask about."""
from student_states import practice_answer, starter
from student_states.solution import RIGHT, TASKS, reached, run, shown_by_teacher, summed, with_labels


def listed(states):
    """States as lists, the way JSON keeps them."""
    return [list(state) for state in states]


def derive_trace():
    shipped = shown_by_teacher(TASKS)
    asked = reached(shipped, TASKS)
    ruled = with_labels(shipped, asked)

    def played(table):
        rows = []
        for task in TASKS:
            done, moves, states = run(table, task)
            rows.append({"task": task, "done": done, "moves": moves, "states": listed(states)})
        return {"rows": rows, "done": summed(table, TASKS)[0], "moves": summed(table, TASKS)[1], "table": len(table)}

    def practice(module):
        table = module.shown_by_teacher(module.TASKS)
        asked_there = module.to_ask(table, module.TASKS, 2)
        return {"asked": listed(asked_there), "done": module.done_with(table, asked_there, module.TASKS), "tasks": len(module.TASKS)}

    return {"shown": listed(sorted(shipped)), "teacher": len(TASKS) * len(RIGHT), "shipped": played(shipped), "asked": listed(asked), "rule": played(ruled), "next": listed(reached(ruled, TASKS)),
            "practice": {"shipped": practice(starter), "answer": practice(practice_answer)}}
