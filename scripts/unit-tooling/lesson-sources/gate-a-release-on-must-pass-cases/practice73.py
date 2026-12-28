"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/gate-a-release-on-must-pass-cases/python/src/release_gate')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
data = solution[solution.index("ALLOWED = 1"):solution.index("def gate(baseline, candidate, must, other, allowed):")]
assert data.endswith('    return rate(candidate, cases) >= rate(baseline, cases)\n\n\n'), repr(data[-60:])
split_at = data.index("def passes(failed, cases):")
constants, functions = data[:split_at], data[split_at:]
rest = solution[solution.index("def flips(baseline, candidate, cases):"):solution.index('if __name__ == "__main__":')]
assert rest.endswith('    return "block"\n\n\n'), repr(rest[-40:])

top = '''import sys

'''
practice_data = '''# The practice run, D. It stopped early: these are the cases that it ran,
# and the one of them that it failed. c06 and c21 to c24 did not run.
D_RAN = ["c01", "c02", "c03", "c04", "c05", "c07", "c08", "c09", "c10", "c11",
         "c12", "c13", "c14", "c15", "c16", "c17", "c18", "c19", "c20"]
D_FAILED = ["c13"]


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

One night the evaluation of a candidate stopped early. Only 19 of the 24
cases ran, and one of them failed. A case that did not run is not in the
list of failures, so the gate counted it as passed, and the candidate was
released without its last must-pass case ever being tried. In this file
the gate also gets the list of the cases that ran. As it is written, gate
does not look at that list. Change it so that a must-pass case that did
not run is a reason to block, with the words "did not run", in the order
of the must-pass cases.

Hint: elif asks a second question only when the answer to the first was
no. A case that did not run cannot have failed.

Expected: D is blocked, because must-pass case c06 did not run.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: a must-pass case that did not run
blocks the release. Everything outside the marked region is the practice
starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def gate(baseline, candidate, ran, must, other, allowed):
    """Your change goes here. As shipped `ran` is not looked at: a case
    that did not run is not in the list of failures, so it counts as
    passed."""
    reasons = []
    for case in must:
        if case in candidate:
            reasons.append(f"must-pass case {case} fails")
    lost = passes(baseline, other) - passes(candidate, other)
    if lost > allowed:
        reasons.append(f"the other cases pass {lost} fewer, and {allowed} is allowed")
    return reasons
'''
answer = '''# --- answer begins ---
def gate(baseline, candidate, ran, must, other, allowed):
    """The reasons to block a release. A must-pass case that did not run
    is a reason, like one that fails. An empty list means: release."""
    reasons = []
    for case in must:
        if case not in ran:
            reasons.append(f"must-pass case {case} did not run")
        elif case in candidate:
            reasons.append(f"must-pass case {case} fails")
    lost = passes(baseline, other) - passes(candidate, other)
    if lost > allowed:
        reasons.append(f"the other cases pass {lost} fewer, and {allowed} is allowed")
    return reasons
# --- answer ends ---
'''
main = rest + '''if __name__ == "__main__":
    cases = MUST + OTHER
    baseline = FAILED["baseline"]
    without_c06 = MUST[:5] + OTHER
    got = gate(baseline, [], without_c06, MUST, OTHER, ALLOWED)
    if got != ["must-pass case c06 did not run"]:
        print(f"NOT OK: a must-pass case that did not run blocks the release; got {got!r}")
        sys.exit(1)
    got = gate(baseline, ["c03"], without_c06, MUST, OTHER, ALLOWED)
    if got != ["must-pass case c03 fails", "must-pass case c06 did not run"]:
        print(f"NOT OK: the reasons come in the order of the must-pass cases, each in its own words; got {got!r}")
        sys.exit(1)
    got = gate(baseline, D_FAILED, D_RAN, MUST, OTHER, ALLOWED)
    if got != ["must-pass case c06 did not run"]:
        print(f"NOT OK: only the must-pass cases are asked whether they ran; got {got!r}")
        sys.exit(1)
    got = gate(baseline, ["c07", "c08", "c09", "c10", "c11", "c12"], cases, MUST, OTHER, ALLOWED)
    if got != ["the other cases pass 2 fewer, and 1 is allowed"]:
        print(f"NOT OK: the rule for the other cases is still there; got {got!r}")
        sys.exit(1)

    print(f"the run of D stopped early: {len(D_RAN)} of {len(cases)} cases ran, and {len(D_FAILED)} of them failed")
    print(f"counted without the list of what ran, D passes {passes(D_FAILED, cases)} of {len(cases)}, {rate(D_FAILED, cases):.1%}")
    reasons = gate(baseline, D_FAILED, D_RAN, MUST, OTHER, ALLOWED)
    print(f"with the list, D is blocked: {'; '.join(reasons)}")
    print("\\nthe three candidates of the worked example ran every case, and their verdicts stay:")
    for name in ["A", "B", "C"]:
        print(f"  {name}  {verdict(not gate(baseline, FAILED[name], cases, MUST, OTHER, ALLOWED))}")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + constants + practice_data + functions + stub + '\n\n' + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + constants + practice_data + functions + answer + '\n\n' + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Release gate lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every verdict against a gate written another way, with sets and exact
fractions. tests/test_measurements.py holds the seeded property checks and the
measurement of what shipped. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "gate-a-release-on-must-pass-cases"
version = "0.1.0"
description = "Check the cases that must pass one by one, compare the others as a rate with a tolerance, and name the cases that went from pass to fail: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
