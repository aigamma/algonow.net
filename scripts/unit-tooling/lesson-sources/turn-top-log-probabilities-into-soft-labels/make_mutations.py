"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/turn-top-log-probabilities-into-soft-labels/python/src/logprob_labels')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
add(S, 'LABELS = ("billing", "access", "bug")\n', 'LABELS = ("billing", "bug", "access")\n', 'data: the labels stand in another order')
add(S, 'LEAST = 0.90 ', 'LEAST = 0.99 ', 'data: the labels must hold nearly everything')
add(S, 'LEAST = 0.90 ', 'LEAST = 0.10 ', 'data: a tenth on labels is enough')
add(S, '    "t6": [("access", -1.050), ("bug", -1.109), (" bug", -1.966),\n', '    "t6": [("access", -1.050), ("bug", -1.109), (" Bug.", -1.966),\n', 'data: a form of bug in t6 has a full stop')
add(S, '           ("billing", -2.526), (" bug", -2.996)],\n', '           (" billing ", -2.526), (" bug", -2.996)],\n', 'data: t2 has no token that is exactly a label')
add(S, '    "t5": [("I", -0.734), (" Sorry", -1.427), (" billing", -1.966),\n', '    "t5": [(" billing", -0.734), (" Sorry", -1.427), ("I", -1.966),\n', 'data: t5 is mostly billing')
L = '    name = token.strip().lower()\n    if name in labels:\n        return name\n    return None\n'
add(S, L, L.replace('token.strip().lower()', 'token.lower()'), 'label_of: the space stays on the token')
add(S, L, L.replace('token.strip().lower()', 'token.strip()'), 'label_of: the capital stays on the token')
add(S, L, L.replace('token.strip().lower()', 'token.strip().upper()'), 'label_of: the token is put in capitals')
add(S, L, L.replace('token.strip().lower()', 'token.lstrip().lower()'), 'label_of: a space after the token stays')
add(S, L, L.replace('    return None\n', '    return name\n'), 'label_of: a word that is no label counts under its own name')
add(S, L, L.replace('    if name in labels:\n        return name\n', '    if name in labels:\n        return labels[0]\n'), 'label_of: every form counts for the first label')
A = '        if token in labels:\n            found[token] = math.exp(logprob)\n'
add(S, A, '        if token.strip().lower() in labels:\n            found[token.strip().lower()] = math.exp(logprob)\n', 'as shipped: every form counts, and the last one replaces the others')
add(S, A, '        if token in labels:\n            found[token] = logprob\n', 'as shipped: a log probability is taken for a probability')
add(S, A, '        if token in labels:\n            found[token] = 1.0\n', 'as shipped: every exact label counts the same')
add(S, '    total = sum(found.values())\n    if total == 0:\n        return None\n', '    total = sum(found.values())\n    if total == 0:\n        return {}\n', 'as shipped: an empty table and not None when no token is a label')
add(S, '        probs[label] = found.get(label, 0.0) / total\n', '        probs[label] = found.get(label, 0.0)\n', 'as shipped: the probabilities are not scaled')
H = '        chance = math.exp(logprob)\n        seen += chance\n        label = label_of(token, labels)\n        if label is not None:\n            sums[label] += chance\n'
add(S, H, H.replace('chance = math.exp(logprob)', 'chance = -logprob'), 'held: the log is taken for the probability')
add(S, H, H.replace('chance = math.exp(logprob)', 'chance = math.exp(-logprob)'), 'held: the sign of the log is turned')
add(S, H, H.replace('        seen += chance\n', ''), 'held: nothing is counted as seen')
add(S, H, H.replace('            sums[label] += chance\n', '            sums[label] = chance\n'), 'held: a later form replaces the earlier ones')
add(S, H, H.replace('            sums[label] += chance\n', '            sums[label] += chance\n            seen -= 0\n        else:\n            seen -= chance\n'), 'held: only what is on labels counts as seen')
add(S, H, H.replace('        label = label_of(token, labels)\n        if label is not None:\n', '        label = token\n        if label in sums:\n'), 'held: only a token that is exactly a label counts, as it was shipped')
add(S, H, H.replace('        if label is not None:\n            sums[label] += chance\n', '        if label is not None:\n            sums[label] += chance\n            break\n'), 'held: the sums stop at the first form of a label')
add(S, '        sums[label] = 0.0\n    seen = 0.0\n', '        sums[label] = 0.0\n    seen = 0.02\n', 'held: what is seen begins above zero')
F = '    if seen == 0:\n        return None, 0.0\n    share = on_labels / seen\n    if on_labels == 0 or share < least:\n        return None, share\n'
add(S, F, F.replace('share = on_labels / seen', 'share = on_labels'), 'soft_label: the share is of the whole probability, and not of what is seen')
add(S, F, F.replace('share < least', 'share <= least'), 'soft_label: a share that is exactly the least is set aside')
add(S, F, F.replace('share < least', 'share > least'), 'soft_label: the answers with labels are set aside')
add(S, F, F.replace('    if on_labels == 0 or share < least:\n', '    if share < least:\n'), 'soft_label: no guard for an answer without any label')
add(S, F, F.replace('    if on_labels == 0 or share < least:\n        return None, share\n', '    if on_labels == 0 or share < least:\n        return None, 0.0\n'), 'soft_label: the share of an answer that is set aside is lost')
add(S, F, F.replace('    if seen == 0:\n        return None, 0.0\n', '    if seen == 0:\n        return None, 1.0\n'), 'soft_label: an answer without tokens has a share of one')
add(S, '        probs[label] = sums[label] / on_labels\n', '        probs[label] = sums[label] / seen\n', 'soft_label: the sums are divided by what is seen, and do not add up to one')
add(S, '        probs[label] = sums[label] / on_labels\n', '        probs[label] = sums[label]\n', 'soft_label: the sums are not scaled')
add(S, '    return probs, share\n', '    return probs, on_labels\n', 'soft_label: the mass on labels comes back for the share')
T = '        if best is None or probs[label] > probs[best]:\n            best = label\n'
add(S, T, T.replace('probs[label] > probs[best]', 'probs[label] >= probs[best]'), 'top_label: of equal ones the last')
add(S, T, T.replace('probs[label] > probs[best]', 'probs[label] < probs[best]'), 'top_label: the label with the smallest probability')
add(S, "            line += f\"{'-':>9}\"\n", "            line += f\"{'0.00':>9}\"\n", 'row: an answer without a label is printed as zeros')
add(S, '            line += f"{probs[label]:>9.2f}"\n', '            line += f"{probs[label]:>9.1f}"\n', 'row: one decimal')
add(S, '            if max(probs.values()) > 0.995:\n                certain_shipped += 1\n', '            if max(probs.values()) > 0.5:\n                certain_shipped += 1\n', 'demonstration: more than a half counts as certain')
add(S, '        probs, share = soft_label(TOP[name], LABELS, LEAST)\n        if probs is None:\n            aside += 1\n', '        probs, share = soft_label(TOP[name], LABELS, 0.0)\n        if probs is None:\n            aside += 1\n', 'demonstration: no least share is asked for')
add(S, '            word = top_label(probs)\n        print(row(name, probs, LABELS) + f"  {word:<11}{share:>9.2f}")\n', '            word = top_label(probs)\n        print(row(name, probs, LABELS) + f"  {word:<11}{1.0:>9.2f}")\n', 'demonstration: the share on labels is printed as one for every answer')
add(S, '            print(row(name, probs, LABELS) + "  " + top_label(probs))\n', '            print(row(name, probs, LABELS) + "  " + label_of(TOP[name][0][0], LABELS))\n', 'demonstration: the label of the most likely token is printed for what shipped')

A = 'practice_answer.py'
R = '''    name = token.strip().lower()
    if name == "":
        return None
    found = None
    for label in labels:
        if label.startswith(name):
            if found is not None:
                return None
            found = label
    return found
'''
add(A, R, R.replace('    if name == "":\n        return None\n', ''), 'practice answer: an empty token begins a label')
add(A, R, R.replace('            if found is not None:\n                return None\n', ''), 'practice answer: of two labels that begin alike the last one is taken')
add(A, R, R.replace('            if found is not None:\n                return None\n            found = label\n', '            if found is None:\n                found = label\n'), 'practice answer: of two labels that begin alike the first one is taken')
add(A, R, R.replace('label.startswith(name)', 'name.startswith(label)'), 'practice answer: the token must begin with the label')
add(A, R, R.replace('label.startswith(name)', 'label.startswith(name) or name.startswith(label)'), 'practice answer: a token longer than a label counts for it')
add(A, R, R.replace('label.startswith(name)', 'name in label'), 'practice answer: a piece from the middle of a label counts')
add(A, R, R.replace('label.startswith(name)', 'label.endswith(name)'), 'practice answer: the end of a label counts')
add(A, R, R.replace('token.strip().lower()', 'token.strip()'), 'practice answer: a capital stays on the token')
add(A, R, R.replace('label.startswith(name)', 'len(name) < len(label) and label.startswith(name)'), 'practice answer: a whole label no longer counts')
add(A, '        label = label_of(token, LABELS)\n        if label is None:\n            label = "no label"\n', '        label = label_of(token, LABELS)\n        if label is None:\n            label = "access"\n', 'practice answer: a token without a label is printed as access')
add(A, '    probs, share = soft_label(CUT, LABELS, LEAST)\n', '    probs, share = soft_label(CUT[:3], LABELS, LEAST)\n', 'practice answer: the soft label is made from three tokens')
add(A, '    share = on_labels / seen\n', '    share = on_labels\n', 'practice answer: its copy of soft_label takes the share of the whole probability')
add(A, 'CUT = [(" bill", -0.174), (" acc", -2.813), (" bug", -3.219),\n', 'CUT = [(" bill", -0.174), (" acce", -2.813), (" bug", -3.219),\n', 'practice answer: the token that begins two labels begins one')

P = 'starter.py'
add(P, '    if name in labels:\n        return name\n    return None\n', '    if name in labels:\n        return name\n    return ""\n', 'starter: as shipped an empty text comes back for no label')
add(P, '    if got != "billing":\n', '    if got == "never":\n', 'starter: the first check is switched off')
add(P, '    got = label_of(" acc", LABELS)\n    if got is not None:\n', '    got = label_of(" acc", LABELS)\n    if got == "never":\n', 'starter: the check of two labels that begin alike is switched off')
add(P, '    got = label_of(" ", ("bug",))\n    if got is not None:\n', '    got = label_of(" ", ("bug",))\n    if got == "never":\n', 'starter: the check of the empty token is switched off')
add(P, '    if got != "bug":\n', '    if got == "never":\n', 'starter: the check of the whole label is switched off')
add(P, '    got = label_of(" billings", LABELS)\n    if got is not None:\n', '    got = label_of(" billings", LABELS)\n    if got == "never":\n', 'starter: the check of the longer token is switched off')
add(P, '        probs[label] = sums[label] / on_labels\n', '        probs[label] = sums[label] / seen\n', 'starter: its copy of soft_label divides by what is seen')
add(P, 'LABELS = ("billing", "access", "account", "bug")\n', 'LABELS = ("billing", "access", "bug")\n', 'starter: the label that begins like another is gone')

M = [m for m in M if m is not None]
out = pathlib.Path(sys.argv[1])
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
