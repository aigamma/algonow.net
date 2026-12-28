"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory.
Prints every number that the measurement tests will pin."""
import pathlib, random, sys
root = pathlib.Path('scenarios/keep-the-best-checkpoints-not-the-latest/python').resolve()
sys.path.insert(0, str(root / 'src'))
sys.path.insert(0, str(root / 'tests'))
from lesson_support import SIMULATED, best_and_latest, left_at_the_end, lowest_by, random_run, simulated_runs, steps_of
from best_checkpoints import practice_answer
from best_checkpoints.solution import CHECKPOINTS, KEEP, kept, kept_shipped, run

runs = simulated_runs()
n = len(runs)
print('runs', n, 'evaluations', len(runs[0]), 'first run:', runs[0][:3], '...')
turn = [lowest_by(r, "real")["step"] // SIMULATED["every"] for r in runs]
print('real loss lowest at evaluation: min', min(turn), 'max', max(turn), 'mean', round(sum(turn) / n, 2), '| in the last three:', sum(t >= 18 for t in turn), '| in the last five', sum(t >= 16 for t in turn))
seen = [lowest_by(r, "loss")["step"] // SIMULATED["every"] for r in runs]
print('measured loss lowest at evaluation: min', min(seen), 'max', max(seen), '| same evaluation as the real one:', sum(a == b for a, b in zip(turn, seen)), '| in the last three:', sum(t >= 18 for t in seen))
last = [r[-1]["real"] - lowest_by(r, "real")["real"] for r in runs]
print('real loss of the last checkpoint above the best: mean', round(sum(last) / n, 4), 'max', round(max(last), 4))


def two_best_and_latest(on_disk, keep):
    return kept(on_disk, keep - 1)


for name, rule, keep in (('latest 3 (shipped)', kept_shipped, 3), ('best 3 + latest', kept, 3), ('best 1 + latest', kept, 1), ('best 2 + latest', kept, 2), ('best 5 + latest', kept, 5), ('latest 4 (shipped)', kept_shipped, 4), ('latest 10 (shipped)', kept_shipped, 10)):
    has_seen = has_real = 0
    gap_seen = gap_real = 0.0
    sizes = most_ever = 0
    picked_gap = 0.0
    for r in runs:
        left, most = left_at_the_end(r, keep, rule)
        steps = set(steps_of(left))
        has_seen += lowest_by(r, "loss")["step"] in steps
        has_real += lowest_by(r, "real")["step"] in steps
        gap_seen += lowest_by(left, "loss")["loss"] - lowest_by(r, "loss")["loss"]
        gap_real += lowest_by(left, "real")["real"] - lowest_by(r, "real")["real"]
        picked_gap += lowest_by(left, "loss")["real"] - lowest_by(r, "real")["real"]      # the one a team would pick: lowest measured among those left
        sizes += len(left)
        most_ever = max(most_ever, most)
    print(f"{name:<20} best measured on disk {has_seen:>4} | truly best on disk {has_real:>4} | mean gap measured {gap_seen / n:.4f} real(best left) {gap_real / n:.4f} real(of the one picked) {picked_gap / n:.4f} | on disk {sizes / n:.2f} most {most_ever}")

# when do the two rules part?
first_part = []
for r in runs:
    old, new = run(r, 3, kept_shipped), run(r, 3, kept)
    first = next((i + 1 for i in range(len(r)) if old[i] != new[i]), None)
    first_part.append(first)
print('first save at which the two rules differ: min', min(x for x in first_part if x), 'max', max(x for x in first_part if x), 'never', sum(x is None for x in first_part))

# random runs with ties
rng = random.Random(5111)
differ = ties = total = 0
for _ in range(2000):
    r = random_run(rng)
    keep = rng.randint(1, 5)
    new = run(r, keep, kept)
    for count in range(1, len(r) + 1):
        assert new[count - 1] == best_and_latest(r[:count], keep), (r, keep, count)
    old = run(r, keep, kept_shipped)
    for count in range(1, len(r) + 1):
        assert old[count - 1] == steps_of(r[:count])[-keep:]
    if r:
        differ += old[-1] != new[-1]
        total += 1
        ties += len({c["loss"] for c in r}) < len(r)
print('random runs: not empty', total, '| final sets differ', differ, '| with equal losses', ties)

rng = random.Random(5112)
with_nan = moved = 0
for _ in range(2000):
    r = random_run(rng, failed=0.2)
    keep = rng.randint(1, 5)
    on_disk = []
    for c in r:
        on_disk.append(c)
        steps = practice_answer.kept_usable(on_disk, keep)
        assert steps == best_and_latest(on_disk, keep), (on_disk, keep, steps)
        on_disk = [x for x in on_disk if x["step"] in steps]
    assert steps_of(on_disk) == best_and_latest(r, keep) if r else True
    import math
    if any(math.isnan(c["loss"]) for c in r):
        with_nan += 1
        try:
            moved += kept(r, keep) != practice_answer.kept_usable(r, keep)
        except Exception as error:
            print('error', error)
print('random runs with a failed evaluation:', with_nan, '| the worked function keeps other steps in', moved)
print('lesson:', run(CHECKPOINTS, KEEP, kept_shipped)[-1], run(CHECKPOINTS, KEEP, kept)[-1], [len(x) for x in run(CHECKPOINTS, KEEP, kept)])
first = next(i for i in range(10) if run(CHECKPOINTS, KEEP, kept_shipped)[i] != run(CHECKPOINTS, KEEP, kept)[i])
print('lesson: the rules first differ after save', first + 1, 'step', CHECKPOINTS[first]["step"])
