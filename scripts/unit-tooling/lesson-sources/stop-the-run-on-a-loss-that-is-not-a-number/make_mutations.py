"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/stop-the-run-on-a-loss-that-is-not-a-number/python/src/finite_loss')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
OV = '    return loss > limit\n'
add(S, OV, '    return loss >= limit\n', 'over limit: a loss on the limit is over it')
add(S, OV, '    return loss < limit\n', 'over limit: the comparison points the other way')
add(S, OV, '    return not loss <= limit\n', 'over limit: the comparison turned around, which stops on NaN')
add(S, OV, '    return False\n', 'over limit: never')
IB = '    return not math.isfinite(loss) or loss > limit\n'
add(S, IB, '    return math.isfinite(loss) or loss > limit\n', 'is bad: the not is left out')
add(S, IB, '    return not math.isfinite(loss) and loss > limit\n', 'is bad: and in place of or')
add(S, IB, '    return math.isnan(loss) or loss > limit\n', 'is bad: only NaN is asked for, so minus infinity passes')
add(S, IB, '    return math.isinf(loss) or loss > limit\n', 'is bad: only the infinities are asked for, so NaN passes')
add(S, IB, '    return not math.isfinite(loss) or loss >= limit\n', 'is bad: a loss on the limit is bad')
add(S, IB, '    return not math.isfinite(loss)\n', 'is bad: the limit is left out')
add(S, IB, '    return not math.isfinite(loss) or loss < limit\n', 'is bad: a loss under the limit is bad')
add(S, IB, '    return not math.isfinite(limit) or loss > limit\n', 'is bad: the limit is asked whether it is finite')
add(S, IB, '    return not (math.isfinite(loss) or loss > limit)\n', 'is bad: the not takes both parts')
FB = '    for step, loss in enumerate(losses, start=1):\n        if bad(loss, limit):\n            return step\n    return None\n'
add(S, FB, FB.replace('start=1', 'start=0'), 'first bad: steps are counted from 0')
add(S, FB, FB.replace('if bad(loss, limit):', 'if not bad(loss, limit):'), 'first bad: the first good step')
add(S, FB, FB.replace('bad(loss, limit)', 'bad(limit, loss)'), 'first bad: the loss and the limit are handed over the other way round')
add(S, FB, FB.replace('bad(loss, limit)', 'is_bad(loss, limit)'), 'first bad: always the rule, whatever function is handed in')
add(S, FB, FB.replace('return step\n', 'return loss\n'), 'first bad: the loss is returned in place of the step')
add(S, FB, FB.replace('    return None\n', '    return 0\n'), 'first bad: 0 where no loss is bad')
add(S, FB, FB.replace('enumerate(losses, start=1)', 'enumerate(losses[1:], start=1)'), 'first bad: the first loss is left out')
add(S, FB, FB.replace('            return step\n', '            found = step\n').replace('    return None\n', '    return found\n').replace('    for step', '    found = None\n    for step'), 'first bad: the last bad step')
LG = '    stop = first_bad(losses, limit, is_bad)\n    kept = len(losses) if stop is None else stop - 1\n    return kept if kept > 0 else None\n'
add(S, LG, LG.replace('first_bad(losses, limit, is_bad)', 'first_bad(losses, limit, over_limit)'), 'last good: what shipped decides which loss is bad')
add(S, LG, LG.replace('stop is None', 'stop is not None'), 'last good: the two cases are the other way round')
add(S, LG, LG.replace('else stop - 1', 'else stop'), 'last good: the step of the bad loss itself')
add(S, LG, LG.replace('else stop - 1', 'else stop - 2'), 'last good: two steps before the bad loss')
add(S, LG, LG.replace('len(losses) if', 'len(losses) - 1 if'), 'last good: with no bad loss the step before the last one')
add(S, LG, LG.replace('kept > 0', 'kept >= 0'), 'last good: step 0 is given where there is no step to keep')
add(S, LG, LG.replace('kept > 0', 'kept > 1'), 'last good: the first step is never kept')
add(S, LG, LG.replace('else None\n', 'else 0\n'), 'last good: 0 where there is no step to keep')
add(S, 'LIMIT = 10.0 ', 'LIMIT = 1.0 ', 'the limit of the input is 1')
add(S, 'LOSSES = [2.31, 1.87, 1.52, 1.31, 1.18, 1.09, NAN,', 'LOSSES = [2.31, 1.87, 1.52, 1.31, 1.18, 1.08, NAN,', 'one loss of the input is another number')
add(S, 'LOSSES = [2.31, 1.87, 1.52, 1.31, 1.18, 1.09, NAN, NAN,', 'LOSSES = [2.31, 1.87, 1.52, 1.31, 1.18, 1.09, 1.02, NAN,', 'the loss of the input turns NaN one step later')
add(S, 'NAN = float("nan") ', 'NAN = float("inf") ', 'the NaN of the input is infinity, which is over the limit')
add(S, '        shipped = "stop" if over_limit(loss, LIMIT) else "go on"\n', '        shipped = "go on" if over_limit(loss, LIMIT) else "stop"\n', 'the output gives the two words of what shipped the other way round')
add(S, '        ruled = "stop" if is_bad(loss, LIMIT) else "go on"\n', '        ruled = "stop" if over_limit(loss, LIMIT) else "go on"\n', 'the output shows what shipped in the column of the rule')
add(S, '        print(f"{step:<6}{loss:<8.2f}{shipped:<12}{ruled}")\n', '        print(f"{step:<6}{loss:<8.2f}{ruled:<12}{shipped}")\n', 'the output puts the two columns the other way round')
add(S, '    wasted = len(LOSSES) - stop + 1\n', '    wasted = len(LOSSES) - stop\n', 'the output counts one wasted step too few')
add(S, 'f"with a loss of {LOSSES[kept - 1]:.2f}")\n', 'f"with a loss of {LOSSES[kept - 2]:.2f}")\n', 'the output gives the loss of the step before the one that is kept')

A = 'practice_answer.py'
AN = '    found = None\n    for step, loss in enumerate(losses, start=1):\n        if math.isfinite(loss) and (found is None or loss < losses[found - 1]):\n            found = step\n    return found\n# --- answer ends ---'
add(A, AN, AN.replace('math.isfinite(loss) and (found is None or loss < losses[found - 1])', 'found is None or loss < losses[found - 1]'), 'answer: a loss that is not finite is not passed over')
add(A, AN, AN.replace('math.isfinite(loss) and', 'not math.isnan(loss) and'), 'answer: only NaN is passed over')
add(A, AN, AN.replace('loss < losses[found - 1]', 'loss <= losses[found - 1]'), 'answer: of equal losses the later step')
add(A, AN, AN.replace('loss < losses[found - 1]', 'loss > losses[found - 1]'), 'answer: the highest finite loss')
add(A, AN, AN.replace('loss < losses[found - 1]', 'loss < losses[found - 2]'), 'answer: compared with the loss before the best one')
add(A, AN, AN.replace('start=1', 'start=0'), 'answer: steps are counted from 0')
add(A, AN, AN.replace('    return found\n', '    return found or 0\n'), 'answer: 0 where no loss is finite')
add(A, AN, AN.replace('            found = step\n', '            found = step\n            break\n'), 'answer: the first finite loss')
add(A, 'LOSSES = [NAN, 1.21, 1.14, 1.19, 1.08, 1.11]', 'LOSSES = [NAN, 1.21, 1.14, 1.19, 1.18, 1.11]', 'answer: one loss of the input is another number')
add(A, 'INF = float("inf") ', 'INF = float("nan") ', 'answer: the infinity of the checks is a NaN')
add(A, '        print(f"{step:<6}{loss:.2f}")\n', '        print(f"{step:<6}{loss:.1f}")\n', 'answer: the output rounds the losses to one decimal')
add(A, 'the lowest loss is {LOSSES[step - 1]:.2f}, at step {step}")\n', 'the lowest loss is {LOSSES[step - 2]:.2f}, at step {step}")\n', 'answer: the output gives the loss of the step before')

R2 = 'starter.py'
add(R2, '    if got != 3:\n        print(f"NOT OK: the lowest loss is 1.5', '    if got == 3:\n        print(f"NOT OK: the lowest loss is 1.5', 'starter: the first check is turned around')
add(R2, '    if got != 3:\n        print(f"NOT OK: minus infinity', '    if got == 3:\n        print(f"NOT OK: minus infinity', 'starter: the second check is turned around')
add(R2, '    if got is not None:\n', '    if got is None:\n', 'starter: the last check is turned around')
add(R2, '    got = best([NAN, 2.0, 1.5, 1.8])\n', '    got = best([2.0, NAN, 1.5, 1.8])\n', 'starter: the first check has its NaN in second place, where min passes over it')
add(R2, '    got = best([3.0, -INF, 2.0])\n', '    got = best([3.0, INF, 2.0])\n', 'starter: the second check has plus infinity, which is never the lowest')
add(R2, '    got = best([NAN, INF])\n', '    got = best([NAN, 1.0])\n    got = None if got == 2 else got\n', 'starter: the last check has a finite loss in it')
add(R2, 'is passed over; got {got!r}")\n        sys.exit(1)\n', 'is passed over; got {got!r}")\n        sys.exit(0)\n', 'starter: the first check reports and exits with zero')
add(R2, 'so the best step is 3; got {got!r}")\n        sys.exit(1)\n', 'so the best step is 3; got {got!r}")\n', 'starter: the second check reports and goes on')
add(R2, 'there is no best step: None; got {got!r}")\n        sys.exit(1)\n', 'there is no best step: None; got {got!r}")\n', 'starter: the last check reports and goes on')
add(R2, '    return losses.index(min(losses)) + 1\n', '    return losses.index(min(losses))\n', 'starter: as shipped the step is counted from 0')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-finite-loss.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
