import pathlib, sys, time
root = pathlib.Path('repo/scenarios/mix-old-examples-into-the-new-fine-tuning-set/python').resolve()
sys.path.insert(0, str(root / 'src')); sys.path.insert(0, str(root / 'tests'))
import lesson_support
from lesson_support import RUN, with_word, worlds
from old_and_new import practice_answer, starter, solution
for seed in (15901, 15902):
    for order in ("as drawn", "sorted by kind"):
        rows = {}
        for old, new, old_test, new_test in worlds(seed):
            old, new = list(old), list(new)
            if order == "sorted by kind":
                old = sorted(old, key=lambda example: -example[1])
            before = solution.trained({}, old, RUN["rounds"], RUN["rate"])
            hang = with_word(old_test)
            shipping = [e for e in old_test if e[1] == 0]
            for every in (2, 1):
                for name, module in (("same first", starter), ("in turn", practice_answer)):
                    weights = module.tuned(before, new, old, RUN["rounds"], RUN["rate"], every)
                    seen = set()
                    taken = len(new) // every
                    for number in range(RUN["rounds"]):
                        for example in module.mixed(new, old, every, number * taken):
                            if example in old:
                                seen.add(old.index(example))
                    row = rows.setdefault((every, name), [0, 0, 0, 0, 0, 0])
                    row[0] += len(old_test) - len(module.misread(weights, old_test)); row[1] += len(new_test) - len(module.misread(weights, new_test))
                    row[2] += len(hang) - len(module.misread(weights, hang)); row[3] += len(hang); row[4] += len(seen); row[5] += len(shipping) - len(module.misread(weights, shipping))
        print("seed", seed, order)
        for (every, name), row in rows.items():
            print(f"  every {every} {name:<10} old {row[0]}  new {row[1]}  word {row[2]} of {row[3]}  old tickets ever mixed in {row[4] / 100:.1f} of 200  old shipping right {row[5]}")
