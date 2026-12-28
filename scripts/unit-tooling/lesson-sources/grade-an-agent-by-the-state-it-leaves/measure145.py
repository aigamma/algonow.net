"""Run from the lesson's python directory: the numbers of the seeded world, before they are pinned."""
import sys
sys.path.insert(0, 'src'); sys.path.insert(0, 'tests')
from end_state.solution import by_state, by_steps, replay
import lesson_support as ls


def checklist(calls, reference):
    return all(call in calls for call in reference)


def in_order(calls, reference):
    place = 0
    for call in calls:
        if place < len(reference) and call == reference[place]:
            place += 1
    return place == len(reference)


def same_writes(calls, reference):
    return sorted(call for call in calls if call[0] != "lookup") == sorted(reference)


def shallow(start, calls, tools):
    state = dict(start)
    for call in calls:
        tools[call[0]](state, *call[1:])
    return state


def table(agent, seed):
    rows = []
    for start, reference, calls, kind in ls.runs(agent, seed):
        rows.append({"kind": kind, "calls": len(calls), "reference": len(reference), "reads": sum(1 for call in calls if call[0] == "lookup"), "steps": by_steps(calls, reference),
                     "state": by_state(start, calls, reference, ls.WORLD_TOOLS), "checklist": checklist(calls, reference), "in order": in_order(calls, reference), "same writes": same_writes(calls, reference)})
    return rows


def report(agent, seed):
    rows = table(agent, seed)
    total = len(rows)
    right = sum(1 for row in rows if row["state"])
    print(f"{agent} (seed {seed}): {total} runs, right by the state {right}, by steps {sum(1 for row in rows if row['steps'])}, calls {sum(row['calls'] for row in rows)} ({sum(row['calls'] for row in rows) / total:.2f} a run), "
          f"reference {sum(row['reference'] for row in rows)} ({sum(row['reference'] for row in rows) / total:.2f}), reads {sum(row['reads'] for row in rows)}")
    for grader in ("steps", "checklist", "in order", "same writes"):
        print(f"   {grader:<12} passes {sum(1 for row in rows if row[grader]):>5}  fails {sum(1 for row in rows if row['state'] and not row[grader]):>4} right runs, passes {sum(1 for row in rows if row[grader] and not row['state']):>4} wrong runs")
    kinds = {}
    for row in rows:
        entry = kinds.setdefault(row["kind"], [0, 0, 0, 0, 0, 0])
        for place, key in enumerate(("kind", "state", "steps", "checklist", "in order", "same writes")):
            entry[place] += 1 if (place == 0 or row[key]) else 0
    for kind in sorted(kinds):
        print(f"      {kind:<12} {kinds[kind]}")
    right_by_steps = [row for row in rows if row["state"] and not row["steps"]]
    print("   right runs failed by steps:", len(right_by_steps), "of them with a read:", sum(1 for row in right_by_steps if row["reads"] > 0), "with no read:", sum(1 for row in right_by_steps if row["reads"] == 0))


if __name__ == "__main__":
    for seed in (ls.RUN["seed"], ls.RUN["seed"] + 1):
        for agent in ("careful", "terse"):
            report(agent, seed)
    # a replay on dict(start): the copy shares the inner dictionaries with the start, so the run and the reference write into the same ones
    passed = changed = 0
    for start, reference, calls, kind in ls.runs("terse"):
        import copy
        kept = copy.deepcopy(start)
        passed += 1 if shallow(kept, calls, ls.WORLD_TOOLS) == shallow(kept, reference, ls.WORLD_TOOLS) else 0
        changed += 1 if kept != start else 0
    print("with a copy made by dict: runs that pass", passed, "of", len(ls.runs("terse")), "; starts changed", changed)
    wrong = sum(1 for start, reference, calls, kind in ls.runs("terse") if not by_state(start, calls, reference, ls.WORLD_TOOLS))
    print("wrong runs of the terse agent by the state:", wrong)
