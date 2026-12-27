"""Check the gold labels where two models differ.

Orbit compares a new ticket model with the old one on a test set that
has a gold label for every ticket. The gold labels were made in a hurry:
the old model proposed a label, and a person kept it or changed it. So
some gold labels are copies of the old model's mistakes. On those labels
the old model scores 11 of 12 and the new one 9, and the new model was
about to be rejected.

The rule: list the test cases where the two models give different
answers, because only those can change which model wins. Have a person
check the gold label of each of those cases, and correct it when it is
wrong. Then score both models again, and say how many labels changed.

Run alone: python solution.py
"""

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


def score(answers, gold):
    """How many answers are the gold label of their case."""
    right = 0
    for case in gold:
        if answers[case] == gold[case]:
            right += 1
    return right


def differing(old, new):
    """The cases where the two models give different answers, in the
    order of the cases."""
    cases = []
    for case in old:
        if old[case] != new[case]:
            cases.append(case)
    return cases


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


if __name__ == "__main__":
    gold, old, new, person = {}, {}, {}, {}
    for case, label, first, second, said in CASES:
        gold[case] = label
        old[case] = first
        new[case] = second
        person[case] = said
    count = len(CASES)
    print(f"{count} test cases with a gold label each, and the answers of two models")
    print()
    print("as shipped, both models are scored on the gold labels as they are")
    print(f"  old model {score(old, gold)} of {count}, new model {score(new, gold)} of {count}")
    cases = differing(old, new)
    fixed, changed = checked(gold, cases, person)
    print(f"with the rule, a person checks the {len(cases)} cases where the two models differ")
    for case in cases:
        if case in changed:
            print(f"  {case}: the gold label {gold[case]} is wrong, it is {fixed[case]}")
        else:
            print(f"  {case}: the gold label {gold[case]} is right")
    print(f"  old model {score(old, fixed)} of {count}, new model {score(new, fixed)} of {count}, "
          f"after {len(changed)} labels changed")

    assert score(old, gold) == 11 and score(new, gold) == 9, "as shipped the old model is ahead"
    assert cases == ["c03", "c06", "c11", "c12"], "the four cases where the models differ"
    assert changed == ["c03", "c06"], "two gold labels were copies of the old model's mistakes"
    assert score(old, fixed) == 9 and score(new, fixed) == 11, "then the new model is ahead"
    assert gold["c03"] == "billing", "the gold labels themselves are left as they were"
    ahead = score(new, fixed) - score(old, fixed)
    assert ahead == score(new, person) - score(old, person), "the difference is the true one"
    assert fixed["c09"] != person["c09"], "a wrong label is left where both models agree with it"
    print("OK")
