"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/gate-a-release-on-must-pass-cases/python/src/release_gate')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
P = '    count = 0\n    for case in cases:\n        if case not in failed:\n            count += 1\n    return count\n'
add(S, P, P.replace('if case not in failed:', 'if case in failed:'), 'passes: the failures are counted')
add(S, P, P.replace('count += 1', 'count += 2'), 'passes: every case counts twice')
add(S, P, P.replace('    return count\n', '    return len(cases) - len(failed)\n'), 'passes: every failure is taken off, also one of a case that is not asked about')
add(S, '    return passes(failed, cases) / len(cases)\n', '    return passes(failed, cases) / (len(cases) + 1)\n', 'rate: the share is taken of one case more')
G0 = '    return rate(candidate, cases) >= rate(baseline, cases)\n'
add(S, G0, '    return rate(candidate, cases) > rate(baseline, cases)\n', 'as shipped: an equal average blocks')
add(S, G0, '    return rate(baseline, cases) >= rate(candidate, cases)\n', 'as shipped: the lower average is released')
G = '    reasons = []\n    for case in must:\n        if case in candidate:\n            reasons.append(f"must-pass case {case} fails")\n    lost = passes(baseline, other) - passes(candidate, other)\n    if lost > allowed:\n        reasons.append(f"the other cases pass {lost} fewer, and {allowed} is allowed")\n    return reasons\n\n\ndef flips('
add(S, G, G.replace('        if case in candidate:\n', '        if case not in candidate:\n'), 'gate: the must-pass cases that pass are the reasons')
add(S, G, G.replace('    for case in must:\n        if case in candidate:\n', '    for case in candidate:\n        if case in must:\n'), 'gate: the reasons come in the order of the failures')
add(S, G, G.replace('    for case in must:\n', '    for case in must + other:\n'), 'gate: every case is a must-pass case')
add(S, G, G.replace('must-pass case {case} fails', 'must-pass case {case} failed'), 'gate: another wording of the reason')
add(S, G, G.replace('passes(baseline, other) - passes(candidate, other)', 'passes(candidate, other) - passes(baseline, other)'), 'gate: a gain of the other cases is counted as a loss')
add(S, G, G.replace('passes(baseline, other) - passes(candidate, other)', 'passes(baseline, must + other) - passes(candidate, must + other)'), 'gate: the must-pass cases are counted again among the others')
add(S, G, G.replace('if lost > allowed:', 'if lost >= allowed:'), 'gate: as many as allowed already blocks')
add(S, G, G.replace('if lost > allowed:', 'if lost > 0:'), 'gate: nothing is allowed')
add(S, G, G.replace('pass {lost} fewer, and {allowed} is allowed', 'pass {allowed} fewer, and {lost} is allowed'), 'gate: the two numbers of the reason are swapped')
add(S, G, G.replace('    return reasons\n\n\ndef flips(', '    return reasons[:1]\n\n\ndef flips('), 'gate: only the first reason is given')
add(S, G, G.replace('    lost = passes(baseline, other) - passes(candidate, other)\n    if lost > allowed:\n', '    lost = passes(baseline, other) - passes(candidate, other)\n    if lost > allowed and not reasons:\n'), 'gate: the other cases are not looked at once a must-pass case fails')
F = '    broken = []\n    fixed = []\n    for case in cases:\n        if case in candidate and case not in baseline:\n            broken.append(case)\n        if case in baseline and case not in candidate:\n            fixed.append(case)\n    return broken, fixed\n'
add(S, F, F.replace('if case in candidate and case not in baseline:', 'if case in candidate:'), 'flips: every failure of the candidate is called broken')
add(S, F, F.replace('if case in baseline and case not in candidate:', 'if case in baseline:'), 'flips: every failure of the baseline is called repaired')
add(S, F, F.replace('return broken, fixed', 'return fixed, broken'), 'flips: the two lists are given the other way round')
add(S, F, F.replace('for case in cases:', 'for case in candidate + baseline:'), 'flips: the cases come in the order of the failures')
add(S, F, F.replace('            fixed.append(case)\n', '            fixed.insert(0, case)\n'), 'flips: the repaired cases come in the opposite order')
V = '    if release:\n        return "release"\n    return "block"\n'
add(S, V, V.replace('if release:', 'if not release:'), 'verdict: the two words are swapped')
add(S, 'ALLOWED = 1  ', 'ALLOWED = 0  ', 'no case of the others may be lost')
add(S, '    "A": ["c03", "c05", "c15"],\n', '    "A": ["c03", "c15"],\n', 'one must-pass failure of A is missing')
add(S, 'MUST = ["c01", "c02", "c03", "c04", "c05", "c06"]\n', 'MUST = ["c01", "c02", "c03", "c04", "c06", "c05"]\n', 'the must-pass cases in another order')
add(S, '        ours = verdict(not blocked[name])\n', '        ours = verdict(bool(blocked[name]))\n', 'the output turns the verdict of the gate around')
add(S, '        change = passes(FAILED[name], OTHER) - passes(baseline, OTHER)\n', '        change = passes(baseline, OTHER) - passes(FAILED[name], OTHER)\n', 'the output gives the change with the wrong sign')
add(S, "{' '.join(broken):<14}{' '.join(fixed):<17}", "{' '.join(fixed):<14}{' '.join(broken):<17}", 'the output swaps the two lists of changed cases')
# Not in the list: asking what shipped about the other cases only, in the demonstration. For these three candidates
# the average of all cases and the average of the others give the same verdict, so the output is the same. The
# function itself is tested with a run whose two averages differ (four must-pass failures for four other ones).

A = 'practice_answer.py'
V2 = '    reasons = []\n    for case in must:\n        if case not in ran:\n            reasons.append(f"must-pass case {case} did not run")\n        elif case in candidate:\n            reasons.append(f"must-pass case {case} fails")\n    lost = passes(baseline, other) - passes(candidate, other)\n    if lost > allowed:\n        reasons.append(f"the other cases pass {lost} fewer, and {allowed} is allowed")\n    return reasons\n# --- answer ends ---'
add(A, V2, V2.replace('if case not in ran:', 'if case in ran:'), 'answer: the cases that ran are said not to have run')
add(A, V2, V2.replace('        elif case in candidate:\n', '        if case in candidate:\n'), 'answer: a case that did not run can also be said to fail')
add(A, V2, V2.replace('did not run")', 'was not run")'), 'answer: another wording of the reason')
add(A, V2, V2.replace('    for case in must:\n', '    for case in must + other:\n'), 'answer: every case is asked whether it ran')
add(A, V2, V2.replace('        if case not in ran:\n            reasons.append(f"must-pass case {case} did not run")\n        elif case in candidate:\n', '        if case in candidate:\n'), 'answer: the list of what ran is not looked at')
add(A, V2, V2.replace('    lost = passes(baseline, other) - passes(candidate, other)\n    if lost > allowed:\n        reasons.append(f"the other cases pass {lost} fewer, and {allowed} is allowed")\n', ''), 'answer: the rule for the other cases is gone')
add(A, V2, V2.replace('        elif case in candidate:\n            reasons.append(f"must-pass case {case} fails")\n', ''), 'answer: a must-pass case that fails is no reason any more')
add(A, 'D passes {passes(D_FAILED, cases)} of {len(cases)}, {rate(D_FAILED, cases):.1%}', 'D passes {passes(D_FAILED, D_RAN)} of {len(cases)}, {rate(D_FAILED, cases):.1%}', 'answer: the output counts only the cases that ran')
add(A, 'D_FAILED = ["c13"]\n', 'D_FAILED = ["c13", "c14"]\n', 'answer: the practice run fails two cases')
add(A, '        print(f"  {name}  {verdict(not gate(baseline, FAILED[name], cases, MUST, OTHER, ALLOWED))}")\n', '        print(f"  {name}  {verdict(not gate(baseline, FAILED[name], D_RAN, MUST, OTHER, ALLOWED))}")\n', 'answer: the three candidates are judged with the list of the run that stopped')

R2 = 'starter.py'
add(R2, '    if got != ["must-pass case c06 did not run"]:\n        print(f"NOT OK: a must-pass case that did not run', '    if got == ["must-pass case c06 did not run"]:\n        print(f"NOT OK: a must-pass case that did not run', 'starter: the first check is turned around')
add(R2, '    if got != ["must-pass case c03 fails", "must-pass case c06 did not run"]:\n', '    if got == ["must-pass case c03 fails", "must-pass case c06 did not run"]:\n', 'starter: the second check is turned around')
add(R2, '    if got != ["must-pass case c06 did not run"]:\n        print(f"NOT OK: only the must-pass cases', '    if got == ["must-pass case c06 did not run"]:\n        print(f"NOT OK: only the must-pass cases', 'starter: the third check is turned around')
add(R2, '    if got != ["the other cases pass 2 fewer, and 1 is allowed"]:\n', '    if got == ["the other cases pass 2 fewer, and 1 is allowed"]:\n', 'starter: the last check is turned around')
add(R2, '    got = gate(baseline, ["c03"], without_c06, MUST, OTHER, ALLOWED)\n', '    got = gate(baseline, ["c03"], without_c06, MUST, OTHER, ALLOWED)\n    got = sorted(got, key=lambda reason: reason[15:18])\n', 'starter: the second check puts the reasons in order itself')
add(R2, '    got = gate(baseline, D_FAILED, D_RAN, MUST, OTHER, ALLOWED)\n    if got != ["must-pass case c06 did not run"]:', '    got = gate(baseline, D_FAILED, without_c06, MUST, OTHER, ALLOWED)\n    if got != ["must-pass case c06 did not run"]:', 'starter: the third check uses a run in which every other case ran')
add(R2, '    got = gate(baseline, ["c07", "c08", "c09", "c10", "c11", "c12"], cases, MUST, OTHER, ALLOWED)\n', '    got = gate(baseline, ["c07", "c08", "c09", "c10", "c11", "c12"], cases, MUST, OTHER, ALLOWED)\n    got = got or ["the other cases pass 2 fewer, and 1 is allowed"]\n', 'starter: the last check fills in the reason itself')
add(R2, 'blocks the release; got {got!r}")\n        sys.exit(1)\n', 'blocks the release; got {got!r}")\n        sys.exit(0)\n', 'starter: the first check reports and exits with zero')
add(R2, 'each in its own words; got {got!r}")\n        sys.exit(1)\n', 'each in its own words; got {got!r}")\n', 'starter: the second check reports and goes on')
add(R2, 'are asked whether they ran; got {got!r}")\n        sys.exit(1)\n', 'are asked whether they ran; got {got!r}")\n', 'starter: the third check reports and goes on')
add(R2, 'is still there; got {got!r}")\n        sys.exit(1)\n', 'is still there; got {got!r}")\n', 'starter: the last check reports and goes on')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-release-gate.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
