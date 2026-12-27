"""The trace that the animation must replay, derived from the lesson files:
the state that the reference calls leave, and for every run its calls, the
state it leaves, both verdicts, and what differs; and for both versions of
the practice variation the verdict of each of its runs."""
from lesson_support import plain
from end_state import practice_answer, starter
from end_state.solution import REFERENCE, RUNS, START, TASK, TOOLS, by_state, by_steps, differences, replay


def derive_trace():
    expected = replay(START, REFERENCE, TOOLS)
    told = []
    for name, calls in RUNS.items():
        left = replay(START, calls, TOOLS)
        told.append({"name": name, "calls": [list(call) for call in calls], "state": plain(left), "steps": by_steps(calls, REFERENCE), "same": by_state(START, calls, REFERENCE, TOOLS),
                     "differs": differences(left, expected)})

    def practice(module):
        return [[name, module.by_state(module.START, calls, module.REFERENCE, module.TOOLS)] for name, calls in module.RUNS.items()]

    return {"task": TASK, "reference": [list(call) for call in REFERENCE], "expected": plain(expected), "runs": told,
            "passed": {"steps": sum(1 for run in told if run["steps"]), "state": sum(1 for run in told if run["same"])},
            "practice": {"shipped": practice(starter), "answer": practice(practice_answer)}}
