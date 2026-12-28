"""Run with the lesson tree as the working directory: the numbers of the seeded evaluations, with the lesson's functions."""
import pathlib, sys, time
root = pathlib.Path('scenarios/plan-the-looks-before-the-first-look/python').resolve()
sys.path.insert(0, str(root / 'src'))
sys.path.insert(0, str(root / 'tests'))
from lesson_support import RUN, WORLDS, evaluations
from planned_looks import practice_answer
from planned_looks.solution import ALARM, bound_for, first_beyond

start = time.time()
def tally(world, looks, plan, seed=RUN["seed"]):
    """How many evaluations stop, for which prompt, and the tickets that all of them use."""
    stopped = for_b = for_a = used = 0
    for run in evaluations(world, looks, seed):
        if plan == "one":
            found = first_beyond(run, bound_for(1, ALARM))
        elif plan == "shared":
            found = first_beyond(run, bound_for(looks, ALARM))
        elif plan == "growing":
            found = practice_answer.first_beyond(run, practice_answer.bounds(looks, ALARM))
        elif plan == "last":
            found = first_beyond(run[-1:], bound_for(1, ALARM))
        else:
            found = first_beyond(run, plan)
        if found is None:
            used += run[-1][0]
        else:
            stopped += 1
            for_b += 1 if found[2] > 0 else 0
            for_a += 1 if found[2] < 0 else 0
            used += found[1] if plan != "last" else run[-1][0]
    return [stopped, for_b, for_a, used]
for world in WORLDS:
    for plan in ("one", "shared", "growing", "last", 2.555):
        print(world, 10, plan, tally(world, 10, plan), "avg", tally(world, 10, plan)[3] / RUN["runs"])
for looks in (1, 2, 4, 5, 10, 20):
    print("equal", looks, "one", tally("equal", looks, "one")[:3], "shared", tally("equal", looks, "shared")[:3], "bound", round(bound_for(looks, ALARM), 3))
print("other seed", tally("equal", 10, "one", RUN["seed"] + 1), tally("equal", 10, "shared", RUN["seed"] + 1), tally("five", 10, "one", RUN["seed"] + 1))
# at which look the false alarms come, as shipped
first = [0] * 10
for run in evaluations("equal", 10):
    found = first_beyond(run, bound_for(1, ALARM))
    if found is not None:
        first[found[0] - 1] += 1
print("false alarms by look as shipped:", first)
# of the evaluations that stopped as shipped with no difference: how many would be beyond 1.96 at the last look too
still = 0
for run in evaluations("equal", 10):
    found = first_beyond(run, bound_for(1, ALARM))
    if found is not None and first_beyond(run[-1:], bound_for(1, ALARM)) is not None:
        still += 1
print("stopped as shipped and beyond the bound at the last look too:", still)
print("seconds", round(time.time() - start, 1))
