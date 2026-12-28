import pathlib, sys
root = pathlib.Path('repo/scenarios/mix-old-examples-into-the-new-fine-tuning-set/python').resolve()
sys.path.insert(0, str(root / 'src')); sys.path.insert(0, str(root / 'tests'))
from lesson_support import RUN, with_word, worlds
from old_and_new import solution
for seed in (15901, 15902):
    rows = {}
    for old, new, old_test, new_test in worlds(seed):
        old, new = list(old), list(new)
        before = solution.trained({}, old, RUN["rounds"], RUN["rate"])
        hang = with_word(old_test)
        for name, examples in (("mixed", solution.mixed(new, old, 2)), ("old block first", old[:50] + new), ("old block last", new + old[:50])):
            model = solution.trained(before, examples, RUN["rounds"], RUN["rate"])
            row = rows.setdefault(name, [0, 0, 0])
            row[0] += len(old_test) - len(solution.misread(model, old_test)); row[1] += len(hang) - len(solution.misread(model, hang)); row[2] += len(new_test) - len(solution.misread(model, new_test))
    print(seed, rows)
