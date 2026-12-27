"""Answer to the practice variation: the person also looks at every
third case on which the two models agree. Everything outside the marked
region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
import sys

# a test case: its name, its gold label, the answer of the old model, the
# answer of the new model, and what a careful person says when asked
CASES = [
    ("c01", "billing", "billing", "billing", "billing"),
    ("c02", "login", "login", "login", "login"),
    ("c03", "billing", "billing", "shipping", "shipping"),
    ("c04", "billing", "billing", "billing", "billing"),
    ("c05", "login", "login", "login", "login"),
    ("c06", "login", "login", "shipping", "shipping"),
    ("c07", "billing", "billing", "billing", "billing"),
    ("c08", "login", "login", "login", "login"),
    ("c09", "billing", "billing", "billing", "shipping"),
    ("c10", "billing", "billing", "billing", "billing"),
    ("c11", "login", "login", "billing", "login"),
    ("c12", "shipping", "login", "shipping", "shipping"),
]
# of the cases on which the two models agree, every third one, beginning
# with the first
SAMPLE = ["c01", "c05", "c09"]


def score(answers, gold):
    """How many answers are the gold label of their case."""
    right = 0
    for case in gold:
        if answers[case] == gold[case]:
            right += 1
    return right


def checked(gold, cases, person):
    """The gold labels after a person has looked at `cases`: a copy of
    gold with the wrong labels corrected, and the cases that changed.
    `person` holds what the person says about a case."""
    fixed, changed = dict(gold), []
    for case in cases:
        if person[case] != fixed[case]:
            fixed[case] = person[case]
            changed.append(case)
    return fixed, changed


# --- answer begins ---
def to_check(old, new):
    """The cases where the two models give different answers, and every
    third case on which they agree, beginning with the first of those."""
    cases, agreed = [], 0
    for case in old:
        if old[case] != new[case]:
            cases.append(case)
        else:
            if agreed % 3 == 0:
                cases.append(case)
            agreed += 1
    return cases
# --- answer ends ---


if __name__ == "__main__":
    gold, old, new, person = {}, {}, {}, {}
    for case, label, first, second, said in CASES:
        gold[case] = label
        old[case] = first
        new[case] = second
        person[case] = said
    count = len(CASES)
    cases = to_check(old, new)
    apart, sampled = 0, []
    for case in gold:
        if old[case] != new[case]:
            apart += 1
            if case not in cases:
                print(f"NOT OK: every case where the models differ is checked, and {case} is not")
                sys.exit(1)
        elif case in cases:
            sampled.append(case)
    if sampled != SAMPLE:
        print(f"NOT OK: of the cases on which the models agree, {', '.join(SAMPLE)} are checked; "
              f"this list has {', '.join(sampled) or 'none'}")
        sys.exit(1)
    if len(cases) != apart + len(sampled):
        print(f"NOT OK: the list has {len(cases)} entries for {apart + len(sampled)} cases")
        sys.exit(1)
    fixed, changed = checked(gold, cases, person)
    same = count - apart
    left = same - len(sampled)
    wrong = 0
    for case in sampled:
        if case in changed:
            wrong += 1

    print(f"{len(cases)} of {count} cases checked: the {apart} where the models differ, and "
          f"{len(sampled)} of the {same} where they agree")
    print(f"{len(changed)} labels changed: {', '.join(changed)}")
    print(f"old model {score(old, fixed)} of {count}, new model {score(new, fixed)} of {count}")
    print(f"{wrong} of the {len(sampled)} sampled labels was wrong, so about "
          f"{round(wrong * left / len(sampled))} of the {left} that nobody checked may be wrong")
    print("OK")
