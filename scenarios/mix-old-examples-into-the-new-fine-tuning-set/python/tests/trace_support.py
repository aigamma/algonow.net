"""The trace that the animation must replay, derived from the lesson files:
the old and the new tickets, three models (trained on the old tickets, then
on the new ones alone, or on the mix), with the score that each gives every
ticket, the tickets that it misreads and the weight that it gives the word
refund, the order of a round of the mix, and both versions of the practice
variation."""
from old_and_new import practice_answer, solution, starter

WORD = "refund"
SHOWN = 4


def nine(value):
    """A number kept to nine digits."""
    return float(f"{value:.9g}")


def told(name, weights, examples):
    """What the picture shows of one model."""
    return {"name": name, "scores": [nine(solution.score(weights, text)) for text, label in solution.OLD + solution.NEW], "old": solution.misread(weights, solution.OLD), "new": solution.misread(weights, solution.NEW),
            "weight": nine(weights.get(WORD, 0.0)), "examples": examples}


def places(examples, old, new):
    """A round of training as pairs: which list an example is from, and its place there."""
    return [["old", old.index(example)] if example in old else ["new", new.index(example)] for example in examples]


def derive_trace():
    before = solution.trained({}, solution.OLD)
    alone = solution.trained(before, solution.NEW)
    mix = solution.mixed(solution.NEW, solution.OLD)
    both = solution.trained(before, mix)
    practice = {}
    for name, module in (("shipped", starter), ("answer", practice_answer)):
        taken = len(module.NEW) // module.EVERY
        model = module.tuned(module.trained({}, module.OLD), module.NEW, module.OLD)
        practice[name] = {"rounds": [module.numbers(module.mixed(module.NEW, module.OLD, module.EVERY, number * taken), module.OLD) for number in range(SHOWN)], "old": module.misread(model, module.OLD), "new": module.misread(model, module.NEW)}
    return {"old": [list(example) for example in solution.OLD], "new": [list(example) for example in solution.NEW], "rounds": solution.ROUNDS, "rate": solution.RATE, "every": solution.EVERY, "word": WORD,
            "models": [told("before", before, len(solution.OLD)), told("alone", alone, len(solution.NEW)), told("mixed", both, len(mix))], "mix": places(mix, solution.OLD, solution.NEW),
            "practice": {"old": len(starter.OLD), "new": len(starter.NEW), "trained": starter.ROUNDS, **practice}}
