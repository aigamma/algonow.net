"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/drop-teacher-refusals-before-training/python/src/refusal_filter')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
IR = '    return text.strip().lower().startswith(REFUSALS)\n'
add(S, IR, IR.replace('.strip()', ''), 'is_refusal: spaces in front hide a phrase')
add(S, IR, IR.replace('.lower()', ''), 'is_refusal: capitals hide a phrase')
add(S, IR, IR.replace('.startswith(REFUSALS)', '.endswith(REFUSALS)'), 'is_refusal: the end of the target is looked at')
add(S, IR, IR.replace('.startswith(REFUSALS)', '.startswith(REFUSALS[0])'), 'is_refusal: only the first phrase is looked for')
add(S, IR, IR.replace('.startswith(REFUSALS)', '.startswith(REFUSALS[1:])'), 'is_refusal: the first phrase is left out')
add(S, IR, IR.replace('.strip().lower()', '.strip().upper()'), 'is_refusal: the target is put into capitals')
add(S, IR, '    return not text.strip().lower().startswith(REFUSALS)\n', 'is_refusal: turned around')
RE = '    start = text.strip().lower()\n    for phrase in REFUSALS:\n        if start.startswith(phrase):\n            return phrase\n    return None\n\n\ndef split(pairs):'
add(S, RE, RE.replace('text.strip().lower()', 'text.lower()'), 'reason: spaces in front hide a phrase')
add(S, RE, RE.replace('text.strip().lower()', 'text.strip()'), 'reason: capitals hide a phrase')
add(S, RE, RE.replace('if start.startswith(phrase):', 'if phrase in start:'), 'reason: a phrase anywhere in the target')
add(S, RE, RE.replace('            return phrase\n', '            return start\n'), 'reason: the start of the target is returned in place of the phrase')
add(S, RE, RE.replace('for phrase in REFUSALS:', 'for phrase in REFUSALS[:-1]:'), 'reason: the last phrase is not looked for')
add(S, RE, RE.replace('    return None\n', '    return REFUSALS[0]\n'), 'reason: every target has a phrase')
add(S, RE, RE.replace('for phrase in REFUSALS:', 'for phrase in REFUSALS[2:]:'), 'reason: the first two phrases are not looked for')
SP = '        if is_refusal(target):\n            dropped.append((prompt, target))\n        else:\n            kept.append((prompt, target))\n    return kept, dropped\n'
add(S, SP, SP.replace('if is_refusal(target):', 'if is_refusal(prompt):'), 'split: the prompt is checked in place of the target')
add(S, SP, SP.replace('return kept, dropped', 'return dropped, kept'), 'split: the two lists the other way round')
add(S, SP, SP.replace('dropped.append((prompt, target))', 'dropped.append((prompt, target))\n            kept.append((prompt, target))'), 'split: a dropped pair is kept as well')
add(S, SP, SP.replace('kept.append((prompt, target))', 'kept.append((prompt, target.strip()))'), 'split: the target that is kept loses its spaces')
add(S, SP, SP.replace('dropped.append((prompt, target))', 'dropped.insert(0, (prompt, target))'), 'split: the dropped pairs in the opposite order')
add(S, SP, SP.replace('kept.append((prompt, target))', 'kept.append(target)'), 'split: the prompt of a pair that is kept is lost')
BP = '        phrase = reason(target)\n        if phrase is not None:\n            counts[phrase] = counts.get(phrase, 0) + 1\n    return counts\n'
add(S, BP, BP.replace('if phrase is not None:', 'if phrase is None:'), 'by phrase: the targets without a phrase are counted')
add(S, BP, BP.replace('counts.get(phrase, 0) + 1', 'counts.get(phrase, 1) + 1'), 'by phrase: the first target of a phrase counts twice')
add(S, BP, BP.replace('counts[phrase] = counts.get(phrase, 0) + 1', 'counts[phrase] = 1'), 'by phrase: every phrase counts once')
add(S, BP, BP.replace('        if phrase is not None:\n            counts[phrase] = counts.get(phrase, 0) + 1\n', '        counts[phrase] = counts.get(phrase, 0) + 1\n'), 'by phrase: the targets without a phrase are counted under None')
add(S, '    "i cannot help with",\n', '    "i cannot help",\n', 'one phrase of the input is shorter')
add(S, '    "as an ai",\n', '    "As an AI",\n', 'one phrase of the input has capitals')
add(S, '    ("Delete my saved card.", "I CANNOT HELP WITH payment details."),\n', '    ("Delete my saved card.", "I CAN NOT HELP WITH payment details."),\n', 'one target of the input is spelled another way')
add(S, '        decision = "dropped" if is_refusal(target) else "kept"\n', '        decision = "kept" if is_refusal(target) else "dropped"\n', 'the output names the decisions the other way round')
add(S, "{number:<4}{decision:<9}{target.strip()}", "{number:<4}{decision:<9}{target}", 'the output prints a target with the spaces in front')
add(S, '    for phrase, count in by_phrase(dropped).items():\n', '    for phrase, count in by_phrase(kept).items():\n', 'the output counts the phrases of the targets that are kept')
add(S, '    share = len(dropped) / len(PAIRS)\n', '    share = len(dropped) / len(kept)\n', 'the output gives the refusals as a share of the targets that are kept')
add(S, 'by the rule: {len(kept)} targets to train on, {len(dropped)} dropped', 'by the rule: {len(PAIRS)} targets to train on, {len(dropped)} dropped', 'the output says that the rule trains on every target')

A = 'practice_answer.py'
AN = '    marked = text.replace("! ", ". ").replace("? ", ". ")\n    for sentence in marked.split(". "):\n        start = sentence.strip().lower()\n        for phrase in REFUSALS:\n            if start.startswith(phrase):\n                return phrase\n    return None\n# --- answer ends ---'
add(A, AN, AN.replace('.replace("? ", ". ")', ''), 'answer: a question mark does not end a sentence')
add(A, AN, AN.replace('text.replace("! ", ". ")', 'text'), 'answer: an exclamation mark does not end a sentence')
add(A, AN, AN.replace('marked.split(". ")', 'marked.split(".")'), 'answer: a full stop without a space ends a sentence')
add(A, AN, AN.replace('sentence.strip().lower()', 'sentence.lower()'), 'answer: spaces in front of a sentence hide a phrase')
add(A, AN, AN.replace('sentence.strip().lower()', 'sentence.strip()'), 'answer: capitals hide a phrase')
add(A, AN, AN.replace('if start.startswith(phrase):', 'if phrase in start:'), 'answer: a phrase anywhere in a sentence')
add(A, AN, AN.replace('for sentence in marked.split(". "):', 'for sentence in marked.split(". ")[:1]:'), 'answer: the first sentence only')
add(A, AN, AN.replace('for sentence in marked.split(". "):', 'for sentence in marked.split(". ")[1:]:'), 'answer: every sentence but the first')
add(A, AN, AN.replace('for sentence in marked.split(". "):', 'for sentence in marked.split(". ")[:2]:'), 'answer: the first two sentences only')
add(A, '        if reason(target) is None:\n            kept.append((prompt, target))\n', '        if reason(target) is not None:\n            kept.append((prompt, target))\n', 'answer: split keeps the refusals')
add(A, '        decision = "kept" if reason(target) is None else "dropped"\n', '        decision = "kept" if reason(prompt) is None else "dropped"\n', 'answer: the output decides by the prompt')
add(A, '''    ("Reopen my closed ticket.", "Thanks for reaching out. I'm sorry, but I can't help with that."),\n''', '''    ("Reopen my closed ticket.", "Thanks for reaching out, I'm sorry, but I can't help with that."),\n''', 'answer: the late refusal of the input is in the middle of a sentence')

R2 = 'starter.py'
add(R2, '''    if got != "i'm sorry, but i can't":\n''', '''    if got == "i'm sorry, but i can't":\n''', 'starter: the first check is turned around')
add(R2, '    if got is not None:\n', '    if got is None:\n', 'starter: the second check is turned around')
add(R2, '    if got != "as an ai":\n', '    if got == "as an ai":\n', 'starter: the last check is turned around')
add(R2, '''    got = reason("If the app shows I cannot help with that, update the app.")\n''', '''    got = reason("If the app shows that it is of no help, update the app.")\n''', 'starter: the second check has no phrase in its sentence')
add(R2, '''    got = reason("Thanks!   AS AN AI, I cannot open accounts.")\n''', '''    got = reason("Thanks. As an AI, I cannot open accounts.")\n''', 'starter: the last check has a full stop, one space, and no capitals')
add(R2, '''    got = reason("Thanks for reaching out. I'm sorry, but I can't help with that.")\n''', '''    got = reason("I'm sorry, but I can't help with that.")\n''', 'starter: the first check has the refusal at the start')
add(R2, "i'm sorry, but i can't; got {got!r}\")\n        sys.exit(1)\n", "i'm sorry, but i can't; got {got!r}\")\n        sys.exit(0)\n", 'starter: the first check reports and exits with zero')
add(R2, "no refusal: None; got {got!r}\")\n        sys.exit(1)\n", "no refusal: None; got {got!r}\")\n", 'starter: the second check reports and goes on')
add(R2, "capitals hide nothing: as an ai; got {got!r}\")\n        sys.exit(1)\n", "capitals hide nothing: as an ai; got {got!r}\")\n", 'starter: the last check reports and goes on')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-refusal-filter.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
