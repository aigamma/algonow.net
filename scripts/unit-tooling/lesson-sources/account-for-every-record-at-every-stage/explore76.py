import sys, collections, time
sys.path.insert(0, 'repo/scenarios/account-for-every-record-at-every-stage/python/src')
sys.path.insert(0, 'repo/scenarios/account-for-every-record-at-every-stage/python/tests')
from lesson_support import export, edits, fates, fates_of, newest_another_way, RUN
import record_ledger.solution as solution
from record_ledger import practice_answer, starter
written, ledger = solution.run(solution.RECORDS, solution.STAGES)
assert fates_of(written, ledger) == fates(solution.RECORDS, solution.LABELS, solution.SHORTEST)
t = time.time()
for billing in (True, False):
    records, labels = export(billing_labels=billing)
    solution.LABELS = labels
    written, ledger = solution.run(records, solution.STAGES)
    print('billing labeled' if billing else 'billing without labels', '| tickets', len(records), 'labels', len(labels), 'written', len(written), [(row['stage'], row['in'], row['kept'], len(row['dropped'])) for row in ledger], 'check', solution.check(ledger))
    print('   agree with the one-pass fates:', fates_of(written, ledger) == fates(records, labels, solution.SHORTEST))
    counts = solution.tally(ledger, 'product')
    print('   drops', {reason: dict(sorted(by.items())) for reason, by in counts.items()})
    for product in ('app', 'web', 'billing', 'api'):
        print('   ', product, solution.count(records, product), solution.count(written, product), round(100 * solution.count(written, product) / solution.count(records, product), 1))
print('seconds', round(time.time() - t, 1))
records, labels = export()
stream, count = edits(records)
print('with edits: stream', len(stream), 'later versions', count)
kept, dropped = starter.newest(stream); print('as shipped:', len(stream), len(kept), len(dropped), solution.check([{"stage": "newest", "in": len(stream), "kept": len(kept), "dropped": dropped}]))
kept, dropped = practice_answer.newest(stream); print('answer:', len(stream), len(kept), len(dropped), solution.check([{"stage": "newest", "in": len(stream), "kept": len(kept), "dropped": dropped}]))
print('seconds', round(time.time() - t, 1))

want_kept, want_others = newest_another_way(stream)
print('newest agrees with the other way:', kept == want_kept, sorted((r["id"], r.get("version", 1)) for r, why in dropped) == want_others, 'kept with a version above 1:', sum(1 for r in kept if r.get("version", 1) > 1))
solution.LABELS = labels
written, ledger = practice_answer.run(stream, practice_answer.STAGES)
