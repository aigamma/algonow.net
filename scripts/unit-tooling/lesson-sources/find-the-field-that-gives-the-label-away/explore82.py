import sys, time
sys.path.insert(0, 'repo/scenarios/find-the-field-that-gives-the-label-away/python/src')
sys.path.insert(0, 'repo/scenarios/find-the-field-that-gives-the-label-away/python/tests')
from lesson_support import RUN, HONEST, rule_another_way, right_another_way, tickets, bayes_fit, bayes_right
from label_leak.solution import RECORDS, LABEL, LIMIT, majority, labels_of, rule_from, right, leak_report, fields_shipped, suspects
t = time.time()
fit, held = RECORDS[0::2], RECORDS[1::2]
for field in fields_shipped(RECORDS):
    assert rule_from(fit, field) == rule_another_way(fit, field, LABEL), field
    assert right(rule_from(fit, field), held, field, majority(labels_of(fit))) == right_another_way(fit, held, field, LABEL)
all_t = tickets()
fit, held = all_t[0::2], all_t[1::2]
fields = fields_shipped(all_t)
print('fields', fields, 'held', len(held), 'escalated in held', labels_of(held).count('yes'), 'fallback', majority(labels_of(fit)), 'right by fallback', labels_of(held).count(majority(labels_of(fit))))
report = leak_report(fit, held, fields)
for field, count in report:
    print(f"  {field:<13} values {len(rule_from(fit, field)):>6}  right {count} of {len(held)} = {100 * count / len(held):.1f}%  oracle {right_another_way(fit, held, field, LABEL)}")
print('suspects', suspects(report, len(held), LIMIT))
def presence(records, field):
    out = []
    for record in records:
        copy = dict(record); copy[field] = record[field] is not None and record[field] != ""; out.append(copy)
    return out
pf, ph = presence(fit, "incident_id"), presence(held, "incident_id")
print('incident_id as filled or empty:', right(rule_from(pf, "incident_id"), ph, "incident_id", majority(labels_of(fit))), 'of', len(held))
everything = [f for f in fields if f != "id"]
model = bayes_fit(fit, everything, LABEL)
val = bayes_right(model, held, LABEL)
in_use = [dict(r, resolved_by="", incident_id="") for r in held]
use = bayes_right(model, in_use, LABEL)
honest = bayes_fit(fit, HONEST, LABEL)
hv = bayes_right(honest, held, LABEL)
only_r = bayes_fit(fit, HONEST + ["resolved_by"], LABEL)
print(f"classifier on every field: validation {val} = {100 * val / len(held):.1f}% | in use (the two fields empty) {use} = {100 * use / len(held):.1f}% | trained without the two fields {hv} = {100 * hv / len(held):.1f}%")
print('with resolved_by only as the leak:', bayes_right(only_r, held, LABEL), 'in use', bayes_right(only_r, [dict(r, resolved_by="") for r in held], LABEL))
print('seconds', round(time.time() - t, 1))
