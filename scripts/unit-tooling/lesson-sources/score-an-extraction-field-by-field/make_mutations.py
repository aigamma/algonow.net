"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/score-an-extraction-field-by-field/python/src/field_scores')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
E = '    right = 0\n    for place in range(len(expected)):\n        if extracted[place] == expected[place]:\n            right += 1\n    return right\n'
add(S, E, E.replace('extracted[place] == expected[place]', 'extracted[place] != expected[place]'), 'as shipped: the records that do not match are counted')
add(S, E, E.replace('right += 1', 'right += 2'), 'as shipped: every match counts twice')
add(S, E, E.replace('range(len(expected))', 'range(1, len(expected))'), 'as shipped: the first record is not looked at')
add(S, E, E.replace('extracted[place] == expected[place]', 'extracted[place]["vendor"] == expected[place]["vendor"]'), 'as shipped: only the vendor is compared')
B = '    counts = {}\n    for field in fields:\n        counts[field] = {"right": 0, "wrong": 0, "missing": 0}\n    made_up = 0\n    for place in range(len(expected)):\n        want, got = expected[place], extracted[place]\n        for field in fields:\n            if field not in got:\n                counts[field]["missing"] += 1\n            elif got[field] == want[field]:\n                counts[field]["right"] += 1\n            else:\n                counts[field]["wrong"] += 1\n        made_up += len(set(got) - set(fields))\n    return counts, made_up\n'
add(S, B, B.replace('{"right": 0, "wrong": 0, "missing": 0}', '{"right": 1, "wrong": 0, "missing": 0}'), 'by_field: every field starts with one right')
add(S, B, B.replace('                counts[field]["missing"] += 1\n', '                counts[field]["wrong"] += 1\n'), 'by_field: a field that is left out counts as wrong')
add(S, B, B.replace('elif got[field] == want[field]:', 'elif got[field] != want[field]:'), 'by_field: right and wrong change places')
add(S, B, B.replace('made_up += len(set(got) - set(fields))', 'made_up += len(set(got) - set(want))'), 'by_field: made up is measured against the expected record, not against the fields asked for')
add(S, B, B.replace('made_up += len(set(got) - set(fields))', 'made_up += len(set(fields) - set(got))'), 'by_field: the fields that are left out are counted as made up')
add(S, B, B.replace('made_up += len(set(got) - set(fields))', 'made_up = len(set(got) - set(fields))'), 'by_field: only the last record is looked at for made-up fields')
add(S, B, B.replace('        for field in fields:\n            if field not in got:', '        for field in want:\n            if field not in got:'), 'by_field: the fields of the expected record are walked, not the fields asked for')
add(S, B, B.replace('made_up += len(set(got) - set(fields))', 'made_up += len(got) - len(fields)'), 'by_field: made up is the difference of two lengths')
add(S, B, B.replace('range(len(expected))', 'range(len(expected) - 1)'), 'by_field: the last record is not looked at')
add(S, B, B.replace('want, got = expected[place], extracted[place]', 'want, got = expected[place], extracted[0]'), 'by_field: every record is compared with the first extraction')
T = '    right = wrong = missing = 0\n    for field in counts:\n        right += counts[field]["right"]\n        wrong += counts[field]["wrong"]\n        missing += counts[field]["missing"]\n    extracted = right + wrong + made_up\n    expected = right + wrong + missing\n    precision = right / extracted if extracted > 0 else 0.0\n    recall = right / expected if expected > 0 else 0.0\n    return precision, recall\n'
add(S, T, T.replace('extracted = right + wrong + made_up', 'extracted = right + wrong'), 'totals: made-up fields do not count against precision')
add(S, T, T.replace('extracted = right + wrong + made_up', 'extracted = right + wrong + missing'), 'totals: fields that are left out count against precision')
add(S, T, T.replace('expected = right + wrong + missing', 'expected = right + wrong'), 'totals: fields that are left out do not count against recall')
add(S, T, T.replace('expected = right + wrong + missing', 'expected = right + wrong + missing + made_up'), 'totals: made-up fields count against recall')
add(S, T, T.replace('precision = right / extracted if extracted > 0 else 0.0', 'precision = right / extracted if extracted > 0 else 1.0'), 'totals: nothing extracted counts as perfect precision')
add(S, T, T.replace('recall = right / expected if expected > 0 else 0.0', 'recall = right / expected if expected > 0 else 1.0'), 'totals: nothing expected counts as perfect recall')
add(S, T, T.replace('return precision, recall', 'return recall, precision'), 'totals: the two shares change places')
add(S, T, T.replace('wrong += counts[field]["wrong"]', 'wrong += counts[field]["missing"]'), 'totals: the fields that are left out are added up as wrong')
add(S, T, T.replace('right += counts[field]["right"]', 'right = counts[field]["right"]'), 'totals: only the last field counts as right')
add(S, '    whole = exact_shipped(EXPECTED, EXTRACTED)\n', '    whole = exact_shipped(EXPECTED, EXPECTED)\n', 'the output compares the expected records with themselves')
add(S, '{100 * precision:.1f} percent are right; of the fields that were expected, {100 * recall:.1f} percent', '{100 * recall:.1f} percent are right; of the fields that were expected, {100 * precision:.1f} percent', 'the two shares change places in the output')
add(S, '"date": "2026-09-03"', '"date": "2026-03-09"', 'the date of the third record is right')
add(S, ', "terms": "net 30"', '', 'no field is made up')
add(S, 'FIELDS = ["vendor", "date", "total", "currency", "order"]', 'FIELDS = ["vendor", "date", "total", "currency"]', 'the order number is not asked for')
add(S, "{one['right']:>7}{one['wrong']:>7}", "{one['wrong']:>7}{one['right']:>7}", 'the columns right and wrong change places')
add(S, '"total": "754.00"', '"total": "745.00"', 'the total of the last record is right')

A = 'practice_answer.py'
K = '    if field == "total":\n        try:\n            return float(got.replace(",", "")) == float(want.replace(",", ""))\n        except ValueError:\n            return False\n    return want == got\n# --- answer ends ---'
add(A, K, K.replace('if field == "total":', 'if field != "total":'), 'answer: every field but the total is read as a number')
add(A, K, K.replace('float(want.replace(",", ""))', 'float(want)'), 'answer: a comma in the expected amount is not taken out')
add(A, K, K.replace('float(got.replace(",", ""))', 'float(got)'), 'answer: a comma in the extracted amount is not taken out')
add(A, K, K.replace('            return False\n', '            return True\n'), 'answer: a total that is no number counts as right')
add(A, K, K.replace('float(got.replace(",", "")) == float(want.replace(",", ""))', 'float(got.replace(",", "")) >= float(want.replace(",", ""))'), 'answer: a larger amount counts as the same')
add(A, K, K.replace('    return want == got\n', '    return True\n'), 'answer: every other field counts as right')
add(A, K, K.replace('got.replace(",", "")', 'got.replace(".", "")'), 'answer: the point is taken out of the extracted amount')
add(A, K, K.replace('        except ValueError:\n            return False\n', '        except KeyError:\n            return False\n'), 'answer: the wrong error is caught')
add(A, K, K.replace('float(got.replace(",", "")) == float(want.replace(",", ""))', 'got.replace(",", "") == want.replace(",", "")'), 'answer: the commas are taken out and the texts compared')
add(A, '"total": "86.4"', '"total": "86.5"', 'answer: one total is a tenth off')
add(A, '            elif same(field, want[field], got[field]):\n', '            elif got[field] == want[field]:\n', 'answer: its by_field compares as text again')
add(A, '        if EXTRACTED[place]["total"] == EXPECTED[place]["total"]:\n', '        if EXTRACTED[place]["total"] != EXPECTED[place]["total"]:\n', 'answer: the output counts the totals that differ as text')
add(A, '        if not same("total", want, got):\n            print(f"  record', '        if same("total", want, got):\n            print(f"  record', 'answer: the output lists the totals that are right')

R2 = 'starter.py'
add(R2, '    if not same("total", "1200.00", "1,200.00") or not same("total", "86.40", "86.4"):\n', '    if not same("total", "1200.00", "1,200.00") and not same("total", "86.40", "86.4"):\n', 'starter: the first check needs both amounts to be wrong')
add(R2, '    if same("total", "745.00", "754.00"):\n', '    if not same("total", "745.00", "754.00"):\n', 'starter: the second check is turned around')
add(R2, '        nothing = same("total", "745.00", "n/a")\n', '        nothing = same("total", "745.00", "745.00")\n', 'starter: the third check asks about an amount that is a number')
add(R2, '    if nothing:\n', '    if not nothing:\n', 'starter: the fourth check is turned around')
add(R2, '    if not same("vendor", "Northwind", "Northwind") or same("currency", "EUR", "USD"):\n', '    if not same("vendor", "Northwind", "Northwind") and same("currency", "EUR", "USD"):\n', 'starter: the last check needs both to be wrong')
add(R2, 'a total is compared as a number")\n        sys.exit(1)\n', 'a total is compared as a number")\n        sys.exit(0)\n', 'starter: the first check reports and exits with zero')
add(R2, 'only when the numbers are")\n        sys.exit(1)\n', 'only when the numbers are")\n', 'starter: the second check reports and goes on')
add(R2, 'catch the ValueError that float raises")\n        sys.exit(1)\n', 'catch the ValueError that float raises")\n        nothing = False\n', 'starter: the third check reports and goes on')
add(R2, 'is wrong, not right")\n        sys.exit(1)\n', 'is wrong, not right")\n', 'starter: the fourth check reports and goes on')
add(R2, 'and EUR is not USD")\n        sys.exit(1)\n', 'and EUR is not USD")\n', 'starter: the last check reports and goes on')
add(R2, 'As shipped every field is compared as text."""\n    return want == got\n', 'As shipped every field is compared as text."""\n    return want != got\n', 'starter: as shipped equal texts count as different')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-field-scores.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
