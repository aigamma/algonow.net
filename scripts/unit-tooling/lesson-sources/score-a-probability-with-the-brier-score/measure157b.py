import pathlib, sys, statistics
root = pathlib.Path('repo/scenarios/score-a-probability-with-the-brier-score/python').resolve()
sys.path.insert(0, str(root / 'src')); sys.path.insert(0, str(root / 'tests'))
import lesson_support
from brier_score import practice_answer, starter
n = lesson_support.RUN["evaluations"]
for seed in (15701, 15702):
    found = lesson_support.measured(seed)
    print("seed", seed)
    for name, row in found["sum"].items():
        print(f"  {name:<8} accuracy {row['accuracy'] / n:.6f}  calibration {row['calibration'] / n:.6f}  brier {row['brier'] / n:.6f}  paged {row['paged']} {row['paged'] / n:.4f}  staffing {row['staffing'] / n:.5f}")
    skills = {name: 0.0 for name in lesson_support.NAMES}
    under = {name: 0 for name in lesson_support.NAMES}
    sizes = []
    parts = {name: [0.0, 0.0, 0.0] for name in lesson_support.NAMES}
    lucky = []
    for number, (urgent, models) in enumerate(lesson_support.world(seed)):
        share = sum(urgent) / len(urgent)
        for name in skills:
            s = practice_answer.skill(models[name], urgent)
            skills[name] += s
            under[name] += s < 0
            off = apart = 0.0
            for value in set(models[name]):
                outcomes = [u for p, u in zip(models[name], urgent) if p == value]
                came = sum(outcomes) / len(outcomes)
                off += len(outcomes) * (value - came) ** 2
                apart += len(outcomes) * (came - share) ** 2
            parts[name][0] += off / len(urgent); parts[name][1] += apart / len(urgent); parts[name][2] += share * (1 - share)
        sizes.append(len(set(models["careful"])))
        from brier_score import solution
        errors = solution.scored(models, urgent, solution.calibration_error)
        if solution.best(errors) != ["flat"]:
            lucky.append((number, round(share, 4), {k: round(v, 4) for k, v in errors.items()}))
    print("  skill", {name: f"{value / n:.6f}" for name, value in skills.items()}, "under 0 in", under)
    print("  parts", {name: [f"{v / n:.6f}" for v in row] for name, row in parts.items()})
    print("  careful distinct values per evaluation", min(sizes), max(sizes), statistics.fmean(sizes))
    print("  not flat by calibration:", lucky)
    shares = [sum(urgent) / len(urgent) for urgent, models in lesson_support.world(seed)]
    print("  share of urgent per evaluation: least", min(shares), "most", max(shares))
