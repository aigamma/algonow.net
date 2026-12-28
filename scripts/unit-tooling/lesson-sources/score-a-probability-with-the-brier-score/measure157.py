import pathlib, sys
root = pathlib.Path('repo/scenarios/score-a-probability-with-the-brier-score/python').resolve()
sys.path.insert(0, str(root / 'src')); sys.path.insert(0, str(root / 'tests'))
import lesson_support
from brier_score import practice_answer
for seed in (15701, 15702):
    found = lesson_support.measured(seed)
    n = lesson_support.RUN["evaluations"]
    print("seed", seed, "tickets", found["tickets"], "urgent", found["urgent"], round(found["urgent"] / found["tickets"], 4), "bold under flat", found["bold under flat"])
    print("  best", found["best"])
    for name, row in found["sum"].items():
        print(f"  {name:<8} accuracy {row['accuracy'] / n:.4f}  calibration {row['calibration'] / n:.4f}  brier {row['brier'] / n:.4f}  paged {row['paged']} ({row['paged'] / n:.1f} of 80)  staffing {row['staffing'] / n:.2f}")
    skills = {name: 0.0 for name in lesson_support.NAMES}
    values = set()
    least = {name: 9 for name in lesson_support.NAMES}; most = {name: -9 for name in lesson_support.NAMES}
    for urgent, models in lesson_support.world(seed):
        values |= set(models["careful"])
        for name in skills:
            s = practice_answer.skill(models[name], urgent)
            skills[name] += s; least[name] = min(least[name], s); most[name] = max(most[name], s)
    print("  skill", {name: round(value / n, 4) for name, value in skills.items()}, "least", {k: round(v, 3) for k, v in least.items()}, "most", {k: round(v, 3) for k, v in most.items()})
    print("  careful says", len(values), "values:", sorted(values))
