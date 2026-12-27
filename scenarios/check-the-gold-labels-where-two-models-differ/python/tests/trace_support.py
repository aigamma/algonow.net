"""The trace that the animation must replay, derived from the lesson files:
every case with its gold label, the two answers, and what the person says,
the two scores on the gold labels as they are, the cases that the rule has
checked with the labels that changed, the two scores after that, and what
both versions of the practice variation check."""
from gold_audit import practice_answer, starter
from gold_audit.solution import CASES, checked, differing, score


def derive_trace():
    gold, old, new, person = {}, {}, {}, {}
    for case, label, first, second, said in CASES:
        gold[case], old[case], new[case], person[case] = label, first, second, said
    cases = differing(old, new)
    fixed, changed = checked(gold, cases, person)

    def practice(module):
        listed = module.to_check(old, new)
        after, moved = module.checked(gold, listed, person)
        return {"cases": listed, "changed": moved, "old": module.score(old, after), "new": module.score(new, after)}

    assert starter.CASES == CASES and starter.score(old, gold) == score(old, gold), "the practice file has the cases of the worked example"
    return {"cases": [list(row) for row in CASES],
            "shipped": {"old": score(old, gold), "new": score(new, gold)},
            "rule": {"cases": cases, "changed": changed, "fixed": [fixed[row[0]] for row in CASES], "old": score(old, fixed), "new": score(new, fixed)},
            "truth": {"old": score(old, person), "new": score(new, person), "left": [case for case in gold if fixed[case] != person[case]]},
            "practice": {"sample": list(starter.SAMPLE), "shipped": practice(starter), "answer": practice(practice_answer)}}
