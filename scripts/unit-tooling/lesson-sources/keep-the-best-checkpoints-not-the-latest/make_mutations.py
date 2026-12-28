"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/keep-the-best-checkpoints-not-the-latest/python/src/best_checkpoints')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
SH = '    for checkpoint in on_disk[-keep:]:\n        steps.append(checkpoint["step"])\n    return steps\n'
add(S, SH, SH.replace('on_disk[-keep:]', 'on_disk[:keep]'), 'what shipped keeps the first checkpoints')
add(S, SH, SH.replace('on_disk[-keep:]', 'on_disk[-keep - 1:]'), 'what shipped keeps one more')
add(S, SH, SH.replace('on_disk[-keep:]', 'on_disk[1 - keep:]'), 'what shipped keeps one fewer')
add(S, SH, SH.replace('checkpoint["step"]', 'checkpoint["loss"]'), 'what shipped returns losses')
add(S, SH, SH.replace('on_disk[-keep:]', 'sorted(on_disk, key=lambda checkpoint: (checkpoint["loss"], checkpoint["step"]))[:keep]'), 'what shipped is no longer what shipped')
G = '    if keep < 1:\n        raise ValueError(f"keep is {keep}: there must be room for one checkpoint at least")\n    best = sorted(on_disk,'
add(S, G, G.replace('if keep < 1:', 'if keep < 0:'), 'a keep of zero is let through')
add(S, G, G.replace('if keep < 1:', 'if keep < 2:'), 'a keep of one is refused')
add(S, G, G.replace('if keep < 1:', 'if keep < 1 and on_disk:'), 'a keep below one is let through when nothing is saved')
add(S, G, G.replace('keep is {keep}:', 'keep is wrong:'), 'the message does not say what keep was')
K = '    best = sorted(on_disk, key=lambda checkpoint: (checkpoint["loss"], checkpoint["step"]))[:keep]\n    steps = set()\n    for checkpoint in best:\n        steps.add(checkpoint["step"])\n    if on_disk:\n        steps.add(on_disk[-1]["step"])\n    return sorted(steps)\n\n\ndef run('
add(S, K, K.replace('(checkpoint["loss"], checkpoint["step"]))[:keep]', '(-checkpoint["loss"], checkpoint["step"]))[:keep]'), 'the highest losses are kept')
add(S, K, K.replace('(checkpoint["loss"], checkpoint["step"]))[:keep]', '(checkpoint["loss"], -checkpoint["step"]))[:keep]'), 'of two equal losses the later checkpoint is kept')
add(S, K, K.replace('key=lambda checkpoint: (checkpoint["loss"], checkpoint["step"]))[:keep]', 'key=lambda checkpoint: checkpoint["step"])[:keep]'), 'the earliest checkpoints are kept')
add(S, K, K.replace('[:keep]\n', '[:keep + 1]\n'), 'one more of the best is kept')
add(S, K, K.replace('[:keep]\n', '[:keep - 1]\n'), 'one fewer of the best is kept')
add(S, K, K.replace('[:keep]\n', '[-keep:]\n'), 'the end of the sorted list is kept')
add(S, K, K.replace('    if on_disk:\n        steps.add(on_disk[-1]["step"])\n', ''), 'the latest checkpoint is not kept')
add(S, K, K.replace('steps.add(on_disk[-1]["step"])', 'steps.add(on_disk[0]["step"])'), 'the first checkpoint is kept in place of the latest')
# Not listed: adding the latest only when more than `keep` checkpoints are on disk. With `keep` or fewer, every
# checkpoint is among the best already, the latest included, so that version keeps exactly the same steps.
add(S, K, K.replace('    return sorted(steps)\n', '    return list(steps)\n'), 'the steps come back in the order a set happens to have')
add(S, K, K.replace('    return sorted(steps)\n', '    return sorted(steps, reverse=True)\n'), 'the steps come back latest first')
add(S, K, K.replace('    steps = set()\n    for checkpoint in best:\n        steps.add(checkpoint["step"])\n', '    steps = []\n    for checkpoint in best:\n        steps.append(checkpoint["step"])\n').replace('steps.add(on_disk[-1]["step"])', 'steps.append(on_disk[-1]["step"])'), 'a list in place of the set: the latest can be there twice')
R = '    for checkpoint in checkpoints:\n        on_disk.append(checkpoint)\n        steps = rule(on_disk, keep)\n        staying = []\n        for saved in on_disk:\n            if saved["step"] in steps:\n                staying.append(saved)\n        on_disk = staying\n        history.append(steps)\n    return history\n'
add(S, R, R.replace('            if saved["step"] in steps:\n', '            if saved["step"] not in steps:\n'), 'run keeps what the rule deletes')
add(S, R, R.replace('        on_disk = staying\n', ''), 'run never deletes anything')
add(S, R, R.replace('        steps = rule(on_disk, keep)\n', '        steps = rule(checkpoints, keep)\n'), 'the rule is given the whole run, not what is on disk')
add(S, R, R.replace('        steps = rule(on_disk, keep)\n', '        steps = rule(on_disk, keep + 1)\n'), 'run hands on another keep')
add(S, R, R.replace('        history.append(steps)\n', '        history.append(len(steps))\n'), 'the history holds counts')
add(S, R, R.replace('        on_disk.append(checkpoint)\n        steps = rule(on_disk, keep)\n', '        steps = rule(on_disk, keep)\n        on_disk.append(checkpoint)\n'), 'the rule runs before the save')
add(S, R, R.replace('    for checkpoint in checkpoints:\n        on_disk.append(checkpoint)\n', '    for checkpoint in checkpoints[1:]:\n        on_disk.append(checkpoint)\n'), 'the first checkpoint is never saved')
add(S, '    on_disk = []\n    history = []\n    for checkpoint in checkpoints:\n', '    on_disk = checkpoints\n    history = []\n    for checkpoint in list(checkpoints):\n', 'run appends to the list it was given')
L = '        if checkpoint["step"] in steps and (best is None or checkpoint["loss"] < best["loss"]):\n            best = checkpoint\n    return best\n'
add(S, L, L.replace('checkpoint["loss"] < best["loss"]', 'checkpoint["loss"] <= best["loss"]'), 'lowest: of two equal losses the later one')
add(S, L, L.replace('checkpoint["loss"] < best["loss"]', 'checkpoint["loss"] > best["loss"]'), 'lowest: the highest loss')
add(S, L, L.replace('checkpoint["step"] in steps and ', ''), 'lowest: every checkpoint, whatever steps are given')
add(S, L, L.replace('            best = checkpoint\n', '            best = dict(checkpoint)\n'), 'lowest: a copy comes back')
add(S, '    return " ".join(words)\n', '    return ", ".join(words)\n', 'shown: commas between the steps')
add(S, '    old = run(CHECKPOINTS, KEEP, kept_shipped)\n', '    old = run(CHECKPOINTS, KEEP, kept)\n', 'the output shows the rule in both columns')
add(S, '{shown(old[place]):<22}{shown(new[place])}', '{shown(new[place]):<22}{shown(old[place])}', 'the two columns are swapped')
add(S, '    was = lowest(CHECKPOINTS, old[-1])\n', '    was = lowest(CHECKPOINTS, old[0])\n', 'the output reads what was on disk after the first save')
add(S, "{checkpoint['loss']:>7.2f}", "{checkpoint['loss']:>7.1f}", 'the losses are printed with one decimal')
add(S, 'KEEP = 3 ', 'KEEP = 4 ', 'room for four')
add(S, '    {"step": 4000, "loss": 1.07},\n', '    {"step": 4000, "loss": 1.17},\n', 'the turn of the loss is somewhere else')

A = 'practice_answer.py'
U = '    usable = []\n    for checkpoint in on_disk:\n        if not math.isnan(checkpoint["loss"]):\n            usable.append(checkpoint)\n    best = sorted(usable, key=lambda checkpoint: (checkpoint["loss"], checkpoint["step"]))[:keep]\n    steps = set()\n    for checkpoint in best:\n        steps.add(checkpoint["step"])\n    if on_disk:\n        steps.add(on_disk[-1]["step"])\n    return sorted(steps)\n# --- answer ends ---'
add(A, U, U.replace('if not math.isnan(checkpoint["loss"]):', 'if math.isnan(checkpoint["loss"]):'), 'answer: only the failed evaluations are ranked')
add(A, U, U.replace('if not math.isnan(checkpoint["loss"]):', 'if checkpoint["loss"] != NAN:'), 'answer: a loss is compared with nan')
add(A, U, U.replace('    for checkpoint in on_disk:\n        if not math', '    for checkpoint in RUN:\n        if not math'), 'answer: it reads the run, not what it is given')
add(A, U, U.replace('best = sorted(usable, key', 'best = sorted(on_disk, key'), 'answer: the usable list is made and not used')
add(A, U, U.replace('(checkpoint["loss"], checkpoint["step"]))[:keep]', '(checkpoint["loss"], -checkpoint["step"]))[:keep]'), 'answer: of two equal losses the later one')
add(A, U, U.replace('(checkpoint["loss"], checkpoint["step"]))[:keep]', '(checkpoint["loss"], checkpoint["step"]))[-keep:]'), 'answer: the highest losses are kept')
add(A, U, U.replace('        steps.add(on_disk[-1]["step"])\n', '        steps.add(usable[-1]["step"])\n').replace('    if on_disk:\n', '    if usable:\n'), 'answer: the latest usable checkpoint in place of the latest one')
add(A, U, U.replace('    if on_disk:\n        steps.add(on_disk[-1]["step"])\n', '    if usable:\n        steps.add(usable[-1]["step"])\n    if on_disk:\n        steps.add(on_disk[-1]["step"])\n'), 'answer: the latest usable checkpoint stays as well')
add(A, U, U.replace('    if on_disk:\n        steps.add(on_disk[-1]["step"])\n', '    if on_disk and not math.isnan(on_disk[-1]["loss"]):\n        steps.add(on_disk[-1]["step"])\n'), 'answer: a latest checkpoint whose evaluation failed is deleted')
add(A, U, U.replace('    return sorted(steps)\n', '    return list(steps)\n'), 'answer: the steps come back in the order a set happens to have')
GA = '    if keep < 1:\n        raise ValueError(f"keep is {keep}: there must be room for one checkpoint at least")\n    usable = []\n'
add(A, GA, '    usable = []\n', 'answer: no guard for keep')
add(A, GA, GA.replace('if keep < 1:', 'if keep < 0:'), 'answer: a keep of zero is let through')
add(A, '    {"step": 4000, "loss": NAN},\n', '    {"step": 4000, "loss": 1.30},\n', 'answer: no evaluation fails in its run')
add(A, '    {"step": 5000, "loss": 1.15},\n', '    {"step": 5000, "loss": 1.05},\n', 'answer: the latest checkpoint is one of the two best')
add(A, 'KEEP = 2\n', 'KEEP = 1\n', 'answer: room for one')
add(A, 'NAN = float("nan") ', 'NAN = float("inf") ', 'answer: an infinite loss in place of one that is not a number')
add(A, '    print(f"on disk with room for five:  {shown(roomy)}")\n', '    print(f"on disk with room for five:  {shown(steps)}")\n', 'answer: both lines of the output show the same steps')
add(A, '    best = sorted(on_disk, key=lambda checkpoint: (checkpoint["loss"], checkpoint["step"]))[:keep]\n    steps = set()\n    for checkpoint in best:\n        steps.add(checkpoint["step"])\n    if on_disk:\n        steps.add(on_disk[-1]["step"])\n    return sorted(steps)\n\n\ndef shown(', '    best = sorted(on_disk, key=lambda checkpoint: (checkpoint["loss"], checkpoint["step"]))[:keep + 1]\n    steps = set()\n    for checkpoint in best:\n        steps.add(checkpoint["step"])\n    if on_disk:\n        steps.add(on_disk[-1]["step"])\n    return sorted(steps)\n\n\ndef shown(', 'answer: its own copy of the worked function keeps one more')

T = 'starter.py'
add(T, '    if 4000 in roomy:\n', '    if 4000 not in roomy:\n', 'starter: the first check is turned around')
add(T, '    if steps != [2000, 3000, 5000]:\n', '    if steps == [2000, 3000, 5000]:\n', 'starter: the second check is turned around')
add(T, '    if roomy != [1000, 2000, 3000, 5000]:\n', '    if roomy == [1000, 2000, 3000, 5000]:\n', 'starter: the third check is turned around')
add(T, '    if history != ["1000", "2000", "2000 3000", "2000 4000", "2000 5000"]:\n', '    if history == ["1000", "2000", "2000 3000", "2000 4000", "2000 5000"]:\n', 'starter: the fourth check is turned around')
add(T, '        history.append(shown(kept_usable(RUN[:count], 1)))\n', '        history.append(shown(kept_usable(RUN[:count], 2)))\n', 'starter: the fourth check uses room for two')
add(T, '    for count in range(1, len(RUN) + 1):\n        history.append(', '    for count in range(1, len(RUN)):\n        history.append(', 'starter: the fourth check stops one save early')
add(T, '    roomy = kept_usable(RUN, 5)\n', '    roomy = kept_usable(RUN, 4)\n', 'starter: the first check uses room for four')
add(T, '    return kept(on_disk, keep)\n\n\nif __name__', '    return kept(on_disk, keep)[1:]\n\n\nif __name__', 'starter: the stub drops the first step')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-best-checkpoints.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
