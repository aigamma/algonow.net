"""The trace that the animation must replay, derived from the lesson files:
what happened to every ticket, what each model says and pays for it, the
three scores of each model and the models that each score names as the
best, the last ticket apart, and both versions of the practice variation."""
from brier_score import practice_answer, solution, starter

BAR = 0.5


def nine(value):
    """A number kept to nine digits."""
    return float(f"{value:.9g}")


def derive_trace():
    urgent = list(solution.URGENT)
    right = solution.scored(solution.MODELS, urgent, solution.accuracy)
    error = solution.scored(solution.MODELS, urgent, solution.calibration_error)
    score = solution.scored(solution.MODELS, urgent, solution.brier)
    models = []
    for name, said in solution.MODELS.items():
        models.append({"name": name, "said": list(said), "pays": [nine((p - u) ** 2) for p, u in zip(said, urgent, strict=True)], "right": sum((p >= BAR) == (u == 1) for p, u in zip(said, urgent, strict=True)),
                       "accuracy": nine(right[name]), "calibration": nine(error[name]), "brier": nine(score[name])})
    share = sum(urgent) / len(urgent)
    practice_share = sum(starter.URGENT) / len(starter.URGENT)
    return {"tickets": len(urgent), "urgent": urgent, "count": sum(urgent), "share": nine(share), "bar": BAR, "models": models,
            "best": {"accuracy": solution.best(right, max), "calibration": solution.best(error), "brier": solution.best(score)},
            "practice": {"flat": nine(starter.brier([practice_share] * len(starter.URGENT), starter.URGENT)), "shipped": {name: nine(starter.skill(said, starter.URGENT)) for name, said in starter.MODELS.items()},
                         "answer": {name: nine(practice_answer.skill(said, practice_answer.URGENT)) for name, said in practice_answer.MODELS.items()}}}
