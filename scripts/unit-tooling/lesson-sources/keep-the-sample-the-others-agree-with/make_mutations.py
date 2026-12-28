"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/keep-the-sample-the-others-agree-with/python/src/agreed_sample')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
WO = '    for word in text.lower().split():\n        word = word.strip(".,?!")\n        if word:\n            out.add(word)\n    return out\n'
add(S, WO, WO.replace('text.lower().split()', 'text.split()'), 'words: capitals are kept')
add(S, WO, WO.replace('word.strip(".,?!")', 'word.strip(".")'), 'words: only the full stop is cut off')
add(S, WO, WO.replace('word.strip(".,?!")', 'word.rstrip(".,?!")'), 'words: signs are cut off at the end only')
add(S, WO, WO.replace('        if word:\n            out.add(word)\n', '        out.add(word)\n'), 'words: a word that is only signs counts as a word')
add(S, WO, WO.replace('text.lower().split()', 'text.lower().split(" ")'), 'words: split at single spaces only')
add(S, WO, WO.replace('word.strip(".,?!")', 'word.replace(".", "")'), 'words: every full stop is taken out, also inside a word')
add(S, WO, WO.replace('            out.add(word)\n', '            out.add(word[:4])\n'), 'words: only the first four letters of a word count')
OV = '    both = words(one) & words(other)\n    either = words(one) | words(other)\n    return len(both) / len(either) if either else 0.0\n'
add(S, OV, OV.replace('words(one) & words(other)', 'words(one) | words(other)'), 'overlap: all words count as words in common')
add(S, OV, OV.replace('len(both) / len(either) if', 'len(both) / len(words(one)) if'), 'overlap: as a share of the words of the first text')
add(S, OV, OV.replace('if either else 0.0', 'if either else 1.0'), 'overlap: two empty texts agree fully')
add(S, OV, OV.replace('len(both) / len(either) if', 'len(both) if'), 'overlap: the number of words in common, not their share')
add(S, OV, OV.replace('either = words(one) | words(other)', 'either = words(one) ^ words(other)'), 'overlap: as a share of the words that only one text has')
add(S, OV, OV.replace('len(both) / len(either) if', '1 - len(both) / len(either) if'), 'overlap: the share of words that are not in common')
AG = '        total = 0.0\n        for there, other in enumerate(samples):\n            if there != place:\n                total += overlap(sample, other)\n        out.append(total / (len(samples) - 1) if len(samples) > 1 else 0.0)\n'
add(S, AG, AG.replace('            if there != place:\n                total += overlap(sample, other)\n', '            total += overlap(sample, other)\n'), 'agreement: a sample is compared with itself too')
add(S, AG, AG.replace('total / (len(samples) - 1) if', 'total / len(samples) if'), 'agreement: divided by the number of samples')
add(S, AG, AG.replace('if len(samples) > 1 else 0.0', 'if len(samples) > 2 else 0.0'), 'agreement: two samples have no agreement')
add(S, AG, AG.replace('else 0.0)', 'else 1.0)'), 'agreement: one sample agrees fully')
add(S, AG, AG.replace('total += overlap(sample, other)', 'total = overlap(sample, other)'), 'agreement: only the last overlap counts')
add(S, AG, AG.replace('        total = 0.0\n', '        total = 0.0 if place == 0 else total\n'), 'agreement: the total is not set back for the next sample')
add(S, AG, AG.replace('if there != place:', 'if there > place:'), 'agreement: only the samples after it are compared')
add(S, AG, AG.replace('total / (len(samples) - 1) if', 'total if'), 'agreement: the sum of the overlaps, not their mean')
add(S, '    return samples[0]\n', '    return samples[-1]\n', 'first: the last sample')
AD = '    best = 0\n    for place, score in enumerate(scores):\n        if score > scores[best] + 1e-9:\n            best = place\n    return samples[best]\n'
add(S, AD, AD.replace('score > scores[best] + 1e-9', 'score > scores[best] - 1e-9'), 'agreed: of equal ones the latest')
add(S, AD, AD.replace('score > scores[best] + 1e-9', 'score > scores[best]'), 'agreed: no room for a rounding error')
add(S, AD, AD.replace('score > scores[best] + 1e-9', 'score > scores[best] + 0.5'), 'agreed: a later sample has to be higher by a half')
add(S, AD, AD.replace('score > scores[best] + 1e-9', 'score < scores[best] - 1e-9'), 'agreed: the sample with the lowest agreement')
add(S, AD, AD.replace('    best = 0\n', '    best = len(scores) - 1\n'), 'agreed: the search starts at the last sample')
add(S, AD, AD.replace('return samples[best]', 'return scores[best]'), 'agreed: the agreement is returned in place of the sample')
add(S, AD, AD.replace('            best = place\n', '            best = place\n            break\n'), 'agreed: the first sample that is better than the first one')
add(S, '        "A refund usually takes 5 business days.",\n', '        "A refund usually takes 5 working days.",\n', 'one sample of the input has another word')
add(S, '        "Your invoice is under billing in your account.",\n        "Your invoice is under billing.",\n', '        "Your invoice is under billing.",\n        "Your invoice is under billing in your account.",\n', 'two samples of the input are in the other order')
add(S, '    "I am sorry but I cannot help with that.",\n    "A password needs', '    "A password needs', 'one sample is no longer marked as off')
add(S, '    "Please contact your bank about this charge.",\n    "I am sorry', '    "A refund takes 5 business days.",\n    "I am sorry', 'a right sample is marked as off in place of one that went off')
add(S, '        marks = {0: "shipped"}\n', '        marks = {1: "shipped"}\n', 'the output marks the second sample as the one that shipped')
add(S, '        marks[best] = "both" if best == 0 else "agreed"\n', '        marks[best] = "agreed" if best == 0 else "both"\n', 'the output gives the two words the other way round')
add(S, '            print(f"  {scores[place]:.2f}  {marks.get(place, \'\'):<9}{sample}")\n', '            print(f"  {scores[place]:.1f}  {marks.get(place, \'\'):<9}{sample}")\n', 'the output rounds the agreement to one decimal')
add(S, '(("as shipped, the first sample", first), ("by agreement", agreed))', '(("as shipped, the first sample", agreed), ("by agreement", first))', 'the output gives the two results under each other\'s name')
add(S, '            if keep(samples) in OFF:\n', '            if keep(samples) not in OFF:\n', 'the output counts the kept samples that were not marked')

A = 'practice_answer.py'
AN = '    if numbers(one) != numbers(other):\n        return 0.0\n    both = words(one) & words(other)\n    either = words(one) | words(other)\n    return len(both) / len(either) if either else 0.0\n# --- answer ends ---'
add(A, AN, AN.replace('numbers(one) != numbers(other)', 'numbers(one) == numbers(other)'), 'answer: texts with the same numbers do not agree')
add(A, AN, AN.replace('numbers(one) != numbers(other)', 'numbers(one) - numbers(other)'), 'answer: only the numbers of the first text are looked for in the second')
add(A, AN, AN.replace('numbers(one) != numbers(other)', 'not numbers(one) & numbers(other)'), 'answer: a number in common is asked for')
add(A, AN, AN.replace('numbers(one) != numbers(other)', 'numbers(one) != numbers(other) and not numbers(one) & numbers(other)'), 'answer: one number in common is enough')
add(A, AN, AN.replace('numbers(one) != numbers(other)', 'len(numbers(one)) != len(numbers(other))'), 'answer: only how many numbers there are is compared')
add(A, AN, AN.replace('        return 0.0\n    both', '        return 0.5\n    both'), 'answer: texts with different numbers agree by half')
add(A, AN, AN.replace('if either else 0.0\n', 'if either else 1.0\n'), 'answer: two empty texts agree fully')
NU = '        if word.isdigit():\n            out.add(word)\n    return out\n'
add(A, NU, NU.replace('word.isdigit()', 'word.isalpha()'), 'answer: the words of letters are taken for the numbers')
add(A, NU, NU.replace('word.isdigit()', 'word[0].isdigit()'), 'answer: a word that begins with a digit is a number')
add(A, NU, NU.replace('out.add(word)', 'out.add(len(word))'), 'answer: only the length of a number is kept')
add(A, '        "A refund takes 30 business days to arrive.",\n        "A refund takes 5 business days.",\n', '        "A refund takes 5 business days to arrive.",\n        "A refund takes 5 business days.",\n', 'answer: the input has no wrong number for the first prompt')
add(A, '    "A refund takes 30 business days to arrive.",\n    "The team plan has 25 seats.",\n}', '    "A refund takes 5 business days.",\n    "The team plan has 25 seats.",\n}', 'answer: a right sample is marked as off')
add(A, '            mark = "agreed" if place == best else ""\n', '            mark = "agreed" if place != best else ""\n', 'answer: the output marks the samples that are not kept')
add(A, '        if agreed(samples) in OFF:\n', '        if agreed(samples) not in OFF:\n', 'answer: the output counts the kept samples that were not marked')

R2 = 'starter.py'
add(R2, '    if got != 0.0:\n        print(f"NOT OK: 5 days and 30 days', '    if got == 0.0:\n        print(f"NOT OK: 5 days and 30 days', 'starter: the first check is turned around')
add(R2, '    if round(got, 2) != 0.67:\n', '    if round(got, 2) == 0.67:\n', 'starter: the second check is turned around')
add(R2, '    if got != 0.0:\n        print(f"NOT OK: 5 to 7 days', '    if got == 0.0:\n        print(f"NOT OK: 5 to 7 days', 'starter: the last check is turned around')
add(R2, '    got = overlap("A refund takes 5 business days.", "A refund takes 30 business days.")\n', '    got = overlap("A refund takes 5 business days.", "A refund takes 5 business days.")\n', 'starter: the first check has the same number twice')
add(R2, '    got = overlap("Use the reset link.", "Use the reset link on the page.")\n', '    got = overlap("Use the reset link 5.", "Use the reset link on the page.")\n', 'starter: the second check has a number in it')
add(R2, '    got = overlap("It takes 5 to 7 days.", "It takes 5 days.")\n', '    got = overlap("It takes 5 to 5 days.", "It takes 5 days.")\n', 'starter: the last check has one number only')
add(R2, 'their overlap is 0.0; got {got:.2f}")\n        sys.exit(1)\n', 'their overlap is 0.0; got {got:.2f}")\n        sys.exit(0)\n', 'starter: the first check reports and exits with zero')
add(R2, 'share words as before: 0.67; got {got:.2f}")\n        sys.exit(1)\n', 'share words as before: 0.67; got {got:.2f}")\n', 'starter: the second check reports and goes on')
add(R2, 'are two answers as well: 0.0; got {got:.2f}")\n        sys.exit(1)\n', 'are two answers as well: 0.0; got {got:.2f}")\n', 'starter: the last check reports and goes on')
add(R2, '    return len(both) / len(either) if either else 0.0\n', '    return len(both) / len(either) if either else 1.0\n', 'starter: as shipped two empty texts agree fully')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-agreed-sample.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
