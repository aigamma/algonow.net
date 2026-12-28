"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/treat-a-sentinel-as-missing-not-as-a-number/python/src/sentinel_missing')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
add(S, '    return sum(ratings) / len(ratings)\n', '    return sum(ratings) / (len(ratings) - ratings.count(MISSING) or 1)\n', 'as shipped: the sentinels are left out of the count only')
add(S, '    return sum(ratings) / len(ratings)\n', '    return (sum(ratings) + ratings.count(MISSING)) / len(ratings)\n', 'as shipped: a sentinel counts as zero stars')
CL = 'def clean(value):\n    """A rating as it is, and None where the export wrote the sentinel."""\n    if value == MISSING:\n        return None\n    return value\n'
add(S, CL, CL.replace('if value == MISSING:', 'if value <= MISSING:'), 'clean: every value below the sentinel is no rating too')
add(S, CL, CL.replace('if value == MISSING:', 'if value < 1:'), 'clean: every value below one star is no rating')
add(S, CL, CL.replace('if value == MISSING:', 'if value != MISSING:'), 'clean: the test is turned around')
add(S, CL, CL.replace('        return None\n', '        return 0\n'), 'clean: a sentinel becomes zero stars')
add(S, CL, CL.replace('    return value\n', '    return float(value)\n'), 'clean: a rating comes back as another kind of number')
MO = '''    present = []
    for value in ratings:
        rating = clean(value)
        if rating is not None:
            present.append(rating)
    if not present:
        return None, 0
    return sum(present) / len(present), len(present)
'''
add(S, MO, MO.replace('if rating is not None:', 'if rating:'), 'mean of: a rating of 0 is taken for no rating')
add(S, MO, MO.replace('if rating is not None:', 'if rating is None:'), 'mean of: only the gaps are collected')
add(S, MO, MO.replace('        return None, 0\n', '        return 0.0, 0\n'), 'mean of: with no rating the mean is zero')
add(S, MO, MO.replace('        return None, 0\n', '        return None, len(ratings)\n'), 'mean of: with no rating the count is the length of the list')
add(S, MO, MO.replace('    if not present:\n        return None, 0\n', ''), 'mean of: an empty list of ratings is divided by zero')
add(S, MO, MO.replace('return sum(present) / len(present), len(present)', 'return sum(present) / len(ratings), len(present)'), 'mean of: the sum of the present ratings is divided by all exported values')
add(S, MO, MO.replace('return sum(present) / len(present), len(present)', 'return sum(present) / len(present), len(ratings)'), 'mean of: the count is the length of the list')
add(S, MO, MO.replace('return sum(present) / len(present), len(present)', 'return round(sum(present) / len(present), 1), len(present)'), 'mean of: the mean is rounded to one decimal')
add(S, MO, MO.replace('        rating = clean(value)\n', '        rating = value\n'), 'mean of: the values are not cleaned')
KE = '    return mean is not None and mean >= KEEP\n'
add(S, KE, '    return mean >= KEEP\n', 'kept: None is compared with a number')
add(S, KE, '    return mean is not None and mean > KEEP\n', 'kept: a mean of exactly 4.0 is dropped')
add(S, KE, '    return mean is None or mean >= KEEP\n', 'kept: an answer with no rating is kept')
add(S, KE, '    return mean is not None and mean >= KEEP or None\n', 'kept: the result is None in place of False')
add(S, 'MISSING = -1 ', 'MISSING = 0 ', 'the sentinel of the input is 0')
add(S, 'KEEP = 4.0 ', 'KEEP = 3.5 ', 'an answer is kept from a mean of 3.5')
add(S, '    "invoice by mail": [4, 4, -1, 3, 4],\n', '    "invoice by mail": [4, 4, -1, 4, 4],\n', 'one rating of the input is changed')
add(S, '    "reset a password": [5, 4, 5, 4, 5],\n    "change the plan": [4, -1, -1, 5, -1],\n', '    "change the plan": [4, -1, -1, 5, -1],\n    "reset a password": [5, 4, 5, 4, 5],\n', 'two answers of the input change places')
add(S, '        ruled = "no rating" if mean is None else f"{mean:.2f} from {count}"\n', '        ruled = "no rating" if mean is None else f"{mean:.1f} from {count}"\n', 'the output rounds the mean of the rule to one decimal')
add(S, '        ruled = "no rating" if mean is None else f"{mean:.2f} from {count}"\n', '        ruled = "no rating" if not count else f"{mean:.2f} from {5 - count}"\n', 'the output prints the count of the gaps')
add(S, '        was = "keep" if kept(shipped) else "drop"\n', '        was = "keep" if kept(mean) else "drop"\n', 'the output prints the decision of the rule in the column as shipped')
add(S, '        now = "keep" if kept(mean) else "drop"\n', '        now = "keep" if kept(shipped) else "drop"\n', 'the output prints the decision as shipped in the column of the rule')
add(S, '        kept_shipped += kept(shipped)\n', '        kept_shipped += kept(mean)\n', 'the output counts the decisions of the rule as shipped')
add(S, '        kept_ruled += kept(mean)\n', '        kept_ruled += 1\n', 'the output counts every answer as kept by the rule')
add(S, '        unrated += mean is None\n', '        unrated += MISSING in ratings\n', 'the output counts every answer with a gap as not rated')
add(S, "{shipped:<6.2f}{was:<7}{ruled:<13}{now}", "{shipped:<6.1f}{was:<7}{ruled:<13}{now}", 'the output rounds the mean as shipped to one decimal')

A = 'practice_answer.py'
AN = '    if value in SENTINELS:\n        return None\n    return value\n# --- answer ends ---'
add(A, AN, AN.replace('if value in SENTINELS:', 'if value == -1:'), 'answer: only the -1 is known')
add(A, AN, AN.replace('if value in SENTINELS:', 'if value == 0:'), 'answer: only the 0 is known')
add(A, AN, AN.replace('if value in SENTINELS:', 'if value not in SENTINELS:'), 'answer: the test is turned around')
add(A, AN, AN.replace('        return None\n', '        return 0\n'), 'answer: a sentinel becomes zero stars')
add(A, AN, AN.replace('if value in SENTINELS:', 'if abs(value) <= 1:'), 'answer: one star is taken for no rating')
add(A, 'SENTINELS = {-1, 0} ', 'SENTINELS = {-1} ', 'answer: the set holds one sentinel')
add(A, 'SENTINELS = {-1, 0} ', 'SENTINELS = {-1, 0, 5} ', 'answer: five stars are a sentinel')
add(A, '    "refund steps": [5, 0, 4, -1, 5],\n', '    "refund steps": [5, -1, 4, -1, 5],\n', 'answer: one list of the input has no 0')
add(A, '    "export the data": [2, 1, 0, 3, 2],\n', '    "export the data": [2, 2, 0, 3, 2],\n', 'answer: no list of the input has a rating of one star')
add(A, '        count_kept += kept(mean)\n', '        count_kept += 1\n', 'answer: the output counts every answer as kept')
add(A, "{'keep' if kept(mean) else 'drop'}", "{'keep' if mean else 'drop'}", 'answer: the output writes keep for every answer with a rating')

R2 = 'starter.py'
add(R2, '    got = clean(0)\n    if got is not None:\n', '    got = clean(0)\n    if got is None:\n', 'starter: the first check is turned around')
add(R2, '    got = clean(-1)\n    if got is not None:\n', '    got = clean(-1)\n    if got is None:\n', 'starter: the second check is turned around')
add(R2, '    if got != 1:\n', '    if got == 1:\n', 'starter: the last check is turned around')
add(R2, '    got = clean(0)\n', '    got = clean(-1)\n', 'starter: the first check asks for the -1 again')
add(R2, '    got = clean(-1)\n', '    got = clean(0)\n', 'starter: the second check asks for the 0 again')
add(R2, '    got = clean(1)\n    if got != 1:\n', '    got = clean(5)\n    if got != 5:\n', 'starter: the last check asks for five stars')
add(R2, "is no rating: None; got {got!r}\")\n        sys.exit(1)\n    got = clean(-1)", "is no rating: None; got {got!r}\")\n        sys.exit(0)\n    got = clean(-1)", 'starter: the first check reports and exits with zero')
add(R2, "is still no rating: None; got {got!r}\")\n        sys.exit(1)\n", "is still no rating: None; got {got!r}\")\n", 'starter: the second check reports and goes on')
add(R2, "and it stays: 1; got {got!r}\")\n        sys.exit(1)\n", "and it stays: 1; got {got!r}\")\n", 'starter: the last check reports and goes on')
add(R2, '    if value == -1:\n        return None\n', '    if value == 0:\n        return None\n', 'starter: as shipped the 0 is known and the -1 is not')
add(R2, '    if value == -1:\n        return None\n', '    if value == -1:\n        return 0\n', 'starter: as shipped a sentinel becomes zero stars')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-sentinel-missing.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
