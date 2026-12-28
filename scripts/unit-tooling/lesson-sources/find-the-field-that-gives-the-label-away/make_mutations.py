"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/find-the-field-that-gives-the-label-away/python/src/label_leak')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
MJ = '        counts[label] = counts.get(label, 0) + 1\n    best = None\n    for label in sorted(counts):\n        if best is None or counts[label] > counts[best]:\n            best = label\n    return best\n'
add(S, MJ, MJ.replace('counts[label] = counts.get(label, 0) + 1', 'counts[label] = 1'), 'majority: nothing is counted')
add(S, MJ, MJ.replace('for label in sorted(counts):', 'for label in counts:'), 'majority: of several the one that came first')
add(S, MJ, MJ.replace('counts[label] > counts[best]', 'counts[label] >= counts[best]'), 'majority: of several the last in the alphabet')
add(S, MJ, MJ.replace('counts[label] > counts[best]', 'counts[label] < counts[best]'), 'majority: the label that occurs least often')
add(S, MJ, MJ.replace('for label in sorted(counts):', 'for label in sorted(counts, reverse=True):'), 'majority: the alphabet from its end')
add(S, '        out.append(record[LABEL])\n    return out\n', '        out.append(record["id"])\n    return out\n', 'labels: the ids are given')
RF = '        seen.setdefault(record[field], []).append(record[LABEL])\n    rule = {}\n    for value in seen:\n        rule[value] = majority(seen[value])\n    return rule\n'
add(S, RF, RF.replace('seen.setdefault(record[field], []).append(record[LABEL])', 'seen[record[field]] = [record[LABEL]]'), 'rule: only the last label of a value is kept')
add(S, RF, RF.replace('majority(seen[value])', 'seen[value][0]'), 'rule: the first label of a value and not the most frequent')
add(S, RF, RF.replace('seen.setdefault(record[field], []).append(record[LABEL])', 'seen.setdefault(record[LABEL], []).append(record[field])'), 'rule: the labels are grouped, and not the values')
add(S, RF, RF.replace('majority(seen[value])', 'majority(labels_of(records))'), 'rule: every value gets the most frequent label of all')
RT = '        if rule.get(record[field], fallback) == record[LABEL]:\n            count += 1\n    return count\n'
add(S, RT, RT.replace('rule.get(record[field], fallback)', 'rule.get(record[field])'), 'right: a new value gets nothing')
add(S, RT, RT.replace('rule.get(record[field], fallback)', 'fallback'), 'right: the rule is not asked')
add(S, RT, RT.replace('== record[LABEL]', '!= record[LABEL]'), 'right: the wrong answers are counted')
add(S, RT, RT.replace('count += 1', 'count += 2'), 'right: every right answer counts twice')
LR = '    fallback = majority(labels_of(fit))\n    rows = []\n    for field in fields:\n        rows.append((field, right(rule_from(fit, field), held, field, fallback)))\n    return sorted(rows, key=lambda row: (-row[1], row[0]))\n'
add(S, LR, LR.replace('majority(labels_of(fit))', 'majority(labels_of(held))'), 'report: the fallback is taken from the tickets that are held back')
add(S, LR, LR.replace('right(rule_from(fit, field), held, field, fallback)', 'right(rule_from(held, field), held, field, fallback)'), 'report: a rule is scored on the tickets that made it')
add(S, LR, LR.replace('right(rule_from(fit, field), held, field, fallback)', 'right(rule_from(fit, field), fit, field, fallback)'), 'report: nothing is held back')
add(S, LR, LR.replace('(-row[1], row[0])', '(row[1], row[0])'), 'report: the worst field first')
add(S, LR, LR.replace('key=lambda row: (-row[1], row[0])', 'key=lambda row: -row[1]'), 'report: equal fields stay in the order they came in')
add(S, LR, LR.replace('(-row[1], row[0])', '(row[0], -row[1])'), 'report: in the order of the alphabet')
add(S, LR, LR.replace('rows.append((field, right(', 'rows.append((field.upper(), right('), 'report: the names of the fields in capitals')
FS = '    for name in records[0]:\n        if name != LABEL:\n            names.append(name)\n    return names\n'
add(S, FS, FS.replace('        if name != LABEL:\n            names.append(name)\n', '        names.append(name)\n'), 'as shipped: the label is a feature as well')
add(S, FS, FS.replace('for name in records[0]:', 'for name in sorted(records[0]):'), 'as shipped: the fields in the order of the alphabet')
SU = '    if total == 0:\n        return names\n    for field, count in report:\n        if count / total > limit:\n            names.append(field)\n    return names\n'
add(S, SU, SU.replace('count / total > limit', 'count / total >= limit'), 'suspects: at the limit counts as above it')
add(S, SU, SU.replace('count / total > limit', 'count / total < limit'), 'suspects: the fields below the limit')
add(S, SU, SU.replace('count / total > limit', 'count / 10 > limit'), 'suspects: always ten records')
add(S, SU, SU.replace('    if total == 0:\n        return names\n', ''), 'suspects: no guard for nothing held back')
add(S, SU, SU.replace('count / total > limit', 'count > limit'), 'suspects: the count itself is compared with the limit')
add(S, 'LIMIT = 0.8 ', 'LIMIT = 0.7 ', 'the limit is seven tenths')
add(S, 'LIMIT = 0.8 ', 'LIMIT = 0.9 ', 'the limit is nine tenths')
add(S, '{"id": "t08", "channel": "chat", "plan": "pro", "resolved_by": "agent",', '{"id": "t08", "channel": "chat", "plan": "pro", "resolved_by": "engineer",', 'the one escalated ticket that an agent closed is closed by an engineer')
add(S, '{"id": "t14", "channel": "chat", "plan": "team", "resolved_by": "agent",', '{"id": "t14", "channel": "chat", "plan": "free", "resolved_by": "agent",', 'one plan of the input is changed')
add(S, '    fit = RECORDS[0::2]\n', '    fit = RECORDS[:8]\n', 'the output makes the rules from the first half')
add(S, '    held = RECORDS[1::2]\n', '    held = RECORDS[0::2]\n', 'the output holds back the tickets that make the rules')
add(S, '        if field in flagged:\n', '        if field not in flagged:\n', 'the output marks the fields below the limit')
add(S, "    print(f\"read before training: {', '.join(flagged)}\")\n", "    print(f\"read before training: {', '.join(fields)}\")\n", 'the output names every field to read')

A = 'practice_answer.py'
PR = '        copy = dict(record)\n        copy[field] = record[field] is not None and record[field] != ""\n        out.append(copy)\n    return out\n# --- answer ends ---'
add(A, PR, PR.replace('copy = dict(record)', 'copy = record'), 'answer: the record that is handed in is changed')
add(A, PR, PR.replace('record[field] is not None and record[field] != ""', 'record[field] is not None'), 'answer: an empty text is taken for a value')
add(A, PR, PR.replace('record[field] is not None and record[field] != ""', 'record[field] != ""'), 'answer: None is taken for a value')
add(A, PR, PR.replace('record[field] is not None and record[field] != ""', 'bool(record[field])'), 'answer: the number 0 is taken for nothing')
add(A, PR, PR.replace('is not None and', 'is not None or'), 'answer: or in place of and')
add(A, PR, PR.replace('out.append(copy)', 'out.append(record)'), 'answer: the records are handed back as they came')
add(A, PR, PR.replace('copy[field] = record[field]', 'copy["incident_id"] = record[field]'), 'answer: always the incident field')
add(A, PR, PR.replace('record[field] is not None and record[field] != ""', 'not (record[field] is not None and record[field] != "")'), 'answer: True for an empty field')
add(A, '    by_value = right(rule_from(fit, "incident_id"), held, "incident_id", fallback)\n', '    by_value = right(rule_from(fit, "incident_id"), fit, "incident_id", fallback)\n', 'answer: the output scores the values on the tickets that made the rule')

R2 = 'starter.py'
add(R2, '    if as_filled != 8:\n', '    if as_filled == 8:\n', 'starter: the first check is turned around')
add(R2, '    if got != "i-311":\n', '    if got == "i-311":\n', 'starter: the second check is turned around')
add(R2, "    if [got[0][\"refund\"], got[1][\"refund\"]] != [True, False]:\n", "    if [got[0][\"refund\"], got[1][\"refund\"]] == [True, False]:\n", 'starter: the last check is turned around')
add(R2, '    got = RECORDS[2]["incident_id"]\n', '    got = RECORDS[0]["incident_id"] or "i-311"\n', 'starter: the second check looks at a ticket without an incident')
add(R2, '    got = presence([{"refund": 0, "escalated": "no"}, {"refund": None, "escalated": "no"}], "refund")\n', '    got = presence([{"refund": 1, "escalated": "no"}, {"refund": None, "escalated": "no"}], "refund")\n', 'starter: the last check hands over a number that is not zero')
add(R2, 'presence(held, "incident_id"), "incident_id", fallback)\n    if as_filled != 8:', 'held, "incident_id", fallback)\n    if as_filled != 8:', 'starter: the first check scores the tickets as they are')
add(R2, 'that are held back; got {as_filled!r}")\n        sys.exit(1)\n', 'that are held back; got {as_filled!r}")\n        sys.exit(0)\n', 'starter: the first check reports and exits with zero')
add(R2, 'has the incident i-311; got {got!r}")\n        sys.exit(1)\n', 'has the incident i-311; got {got!r}")\n', 'starter: the second check reports and goes on')
add(R2, "and None is not; got {[got[0]['refund'], got[1]['refund']]!r}\")\n        sys.exit(1)\n", "and None is not; got {[got[0]['refund'], got[1]['refund']]!r}\")\n", 'starter: the last check reports and goes on')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-label-leak.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
