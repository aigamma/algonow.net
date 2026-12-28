"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/hold-each-slice-to-a-stricter-bar-when-you-check-many/python/src/stricter_bar')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    assert all(one["what"] != what for one in M), what
    M.append({"file": file, "old": old, "new": new, "what": what})

S, P, ST = 'solution.py', 'practice_answer.py', 'starter.py'
CHANCE = ('    if lost < 0 or won < 0:\n        raise ValueError("a count of questions cannot be negative")\n    changed = lost + won\n    ways = 0\n    for losses in range(lost, changed + 1):\n        ways += math.comb(changed, losses)\n'
          '    return ways / 2 ** changed\n')
CHANCES = '    values = {}\n    for name, (lost, won) in slices.items():\n        values[name] = chance(lost, won)\n    return values\n'
FLAGGED = '    names = []\n    for name in sorted(values, key=values.get):\n        if values[name] <= bar:\n            names.append(name)\n    return names\n'
TOGETHER = '    if not values:\n        return []\n    return flagged(values, alpha / len(values))\n'
TURN = '    names = []\n    for name in sorted(values, key=values.get):\n        if values[name] > alpha / (len(values) - len(names)):\n            break\n        names.append(name)\n    return names\n'
STUB = '    names = []\n    for name in sorted(values, key=values.get):\n        if values[name] <= alpha / len(values):\n            names.append(name)\n    return names\n'

def part(file, block, piece, other, what):
    assert block.count(piece) == 1, (what, block.count(piece))
    add(file, block, block.replace(piece, other), what)

# ---- the data of the worked example
add(S, '    "billing": (15, 2),', '    "billing": (14, 2),', 'data: billing loses fourteen')
add(S, '    "returns": (5, 6),', '    "returns": (6, 5),', 'data: the counts of returns are swapped')
add(S, '    "login": (12, 2),', '    "login": (12, 3),', 'data: login wins three')
add(S, '    "shipping": (9, 3),', '    "shipping": (10, 3),', 'data: shipping loses ten')
add(S, '    "invoices": (7, 7),', '    "invoices": (7, 8),', 'data: invoices win eight')
add(S, '    "account": (9, 2),', '    "account": (8, 2),', 'data: account loses eight')
add(S, '    "refunds": (4, 8),', '    "refunds": (8, 4),', 'data: the counts of refunds are swapped')
add(S, '    "other": (6, 5),', '    "other": (6, 6),', 'data: other wins six')
add(S, '    "billing": (15, 2),\n    "returns": (5, 6),', '    "returns": (5, 6),\n    "billing": (15, 2),', 'data: returns stands before billing')
add(S, '    "other": (6, 5),\n', '', 'data: seven slices')
add(S, 'ALPHA = 0.05', 'ALPHA = 0.1', 'data: ten in a hundred')
add(S, 'ALPHA = 0.05', 'ALPHA = 0.01', 'data: one in a hundred')

# ---- chance
part(S, CHANCE, 'if lost < 0 or won < 0:', 'if lost < 0:', 'chance: a negative number of wins passes')
part(S, CHANCE, 'if lost < 0 or won < 0:', 'if won < 0:', 'chance: a negative number of losses is refused by comb alone')
part(S, CHANCE, 'if lost < 0 or won < 0:', 'if lost < 0 and won < 0:', 'chance: only two negative counts are refused')
part(S, CHANCE, 'if lost < 0 or won < 0:', 'if lost <= 0 or won < 0:', 'chance: no loss at all is refused')
part(S, CHANCE, 'if lost < 0 or won < 0:', 'if lost < 0 or won <= 0:', 'chance: no win at all is refused')
part(S, CHANCE, '"a count of questions cannot be negative"', '"negative"', 'chance: another message')
part(S, CHANCE, 'raise ValueError(', 'raise TypeError(', 'chance: another error')
part(S, CHANCE, 'changed = lost + won', 'changed = lost + won + 1', 'chance: one changed question too many')
part(S, CHANCE, 'changed = lost + won', 'changed = max(lost, won)', 'chance: the larger count stands for all changed questions')
part(S, CHANCE, 'ways = 0', 'ways = 1', 'chance: one way too many')
part(S, CHANCE, 'range(lost, changed + 1)', 'range(lost, changed)', 'chance: the way with every question lost is left out')
part(S, CHANCE, 'range(lost, changed + 1)', 'range(lost + 1, changed + 1)', 'chance: more than so many losses')
part(S, CHANCE, 'range(lost, changed + 1)', 'range(0, lost + 1)', 'chance: at most so many losses')
part(S, CHANCE, 'range(lost, changed + 1)', 'range(won, changed + 1)', 'chance: at least so many wins')
part(S, CHANCE, 'range(lost, changed + 1)', 'range(lost, lost + 1)', 'chance: exactly so many losses')
part(S, CHANCE, 'math.comb(changed, losses)', 'math.comb(changed, lost)', 'chance: every term is that of the losses themselves')
part(S, CHANCE, 'ways += math.comb', 'ways = math.comb', 'chance: only the last way is kept')
part(S, CHANCE, 'ways / 2 ** changed', 'ways / 2 ** lost', 'chance: the ways of the losses alone are all ways')
part(S, CHANCE, 'ways / 2 ** changed', 'ways // 2 ** changed', 'chance: a whole number')
part(S, CHANCE, 'ways / 2 ** changed', 'ways / changed ** 2', 'chance: the square in place of the power')
part(S, CHANCE, 'ways / 2 ** changed', 'ways / 2 ** changed / 2', 'chance: half of it')

# ---- chances
part(S, CHANCES, 'for name, (lost, won) in', 'for name, (won, lost) in', 'chances: the two counts are swapped')
part(S, CHANCES, 'values[name] = chance(lost, won)', 'values[name] = chance(lost, lost)', 'chances: the losses stand for the wins')
part(S, CHANCES, 'values[name] = chance(lost, won)', 'values[name] = 1 - chance(lost, won)', 'chances: the chance of fewer losses')
part(S, CHANCES, 'values[name] = chance(lost, won)', 'values[lost] = chance(lost, won)', 'chances: the chances stand under the numbers of losses')
part(S, CHANCES, 'return values', 'return slices', 'chances: the counts are given back')

# ---- flagged
part(S, FLAGGED, 'sorted(values, key=values.get)', 'sorted(values)', 'flagged: the names are in the order of the letters')
part(S, FLAGGED, 'sorted(values, key=values.get)', 'values', 'flagged: the names are in the order of the dictionary')
part(S, FLAGGED, 'sorted(values, key=values.get)', 'sorted(values, key=values.get, reverse=True)', 'flagged: the largest chance first')
part(S, FLAGGED, 'values[name] <= bar', 'values[name] < bar', 'flagged: a chance that is the bar is not flagged')
part(S, FLAGGED, 'values[name] <= bar', 'values[name] >= bar', 'flagged: the slices over the bar')
part(S, FLAGGED, 'names.append(name)', 'names.insert(0, name)', 'flagged: the names come out the other way round')
part(S, FLAGGED, 'names.append(name)', 'names.append(values[name])', 'flagged: the chances are given and not the names')
part(S, FLAGGED, 'return names', 'return names[:1]', 'flagged: only the first is given')

# ---- each_alone and all_together
add(S, '    return flagged(values, alpha)\n', '    return flagged(values, ALPHA)\n', 'each alone: another alpha is not listened to')
add(S, '    return flagged(values, alpha)\n', '    return flagged(values, alpha / 2)\n', 'each alone: half the bar')
add(S, '    return flagged(values, alpha)\n', '    return flagged(values, alpha / len(values))\n', 'each alone: the rule shipped')
add(S, 'def each_alone(values, alpha=ALPHA):', 'def each_alone(values, alpha=0.1):', 'each alone: another alpha by default')
part(S, TOGETHER, '    if not values:\n        return []\n', '', 'all together: no slice is a division by zero')
part(S, TOGETHER, 'if not values:', 'if values:', 'all together: slices give nothing')
part(S, TOGETHER, 'alpha / len(values)', 'alpha * len(values)', 'all together: the bar is multiplied')
part(S, TOGETHER, 'alpha / len(values)', 'alpha / (len(values) - 1)', 'all together: one slice too few')
part(S, TOGETHER, 'alpha / len(values)', 'alpha / 8', 'all together: always divided by eight')
part(S, TOGETHER, 'alpha / len(values)', 'ALPHA / len(values)', 'all together: another alpha is not listened to')
part(S, TOGETHER, 'alpha / len(values)', 'alpha', 'all together: the bar is not divided')
add(S, 'def all_together(values, alpha=ALPHA):', 'def all_together(values, alpha=0.1):', 'all together: another alpha by default')

# ---- what the worked example prints
add(S, '''{'slice':<10}{'lost':>4}{'won':>5}  {'chance':<8}{'5% each':<9}5% in all''', '''{'slice':<10}{'lost':>4}{'won':>5}  {'chance':<8}{'5% each':<10}5% in all''', 'print: the heading is a column out of line')
add(S, '    for name in sorted(values, key=values.get):\n        lost, won = SLICES[name]', '    for name in values:\n        lost, won = SLICES[name]', 'print: the lines are in the order of the dictionary')
add(S, '        lost, won = SLICES[name]', '        won, lost = SLICES[name]', 'print: the two counts are swapped in the table')
add(S, '        old = "flagged" if name in before else "-"', '        old = "flagged" if name in after else "-"', 'print: the first column shows the rule')
add(S, '        new = "flagged" if name in after else "-"', '        new = "flagged" if name in before else "-"', 'print: the second column shows what shipped')
add(S, '        old = "flagged" if name in before else "-"', '        old = "-" if name in before else "flagged"', 'print: the slices that are not flagged are marked')
add(S, '''{values[name]:<8.4f}{old:<9}{new}''', '''{values[name]:<8.3f}{old:<9}{new}''', 'print: three places')
add(S, '''{values[name]:<8.4f}{old:<9}{new}''', '''{values[name]:<8.4f}{new:<9}{old}''', 'print: the two verdicts are swapped in the table')
add(S, '''{name:<10}{lost:>4}{won:>5}''', '''{name:<10}{lost:<4}{won:>5}''', 'print: the losses stand at the left of their column')
add(S, '    print()\n', '', 'print: no empty line after the table')
add(S, '    count = len(values)', '    count = len(before)', 'print: the flagged slices are counted as all')
add(S, '    bar = ALPHA / count', '    bar = ALPHA * count', 'print: the bar is multiplied in the last line')
add(S, 'f"as shipped {len(before)} of {count} slices', 'f"as shipped {len(after)} of {count} slices', 'print: the rule is counted as shipped')
add(S, 'f"with the rule {len(after)} of {count}, each', 'f"with the rule {len(before)} of {count}, each', 'print: what shipped is counted as the rule')
add(S, 'f"as shipped {len(before)} of {count} slices', 'f"as shipped {count} of {len(before)} slices', 'print: the two numbers are swapped')
add(S, 'each held to {ALPHA} / {count} = {bar}"', 'each held to {ALPHA} / {count} = {ALPHA}"', 'print: the bar of the rule is told as alpha')
add(S, 'slices are flagged, each held to {ALPHA}"', 'slices are flagged, each held to {bar}"', 'print: the bar as shipped is told as that of the rule')
add(S, '    before, after = each_alone(values), all_together(values)', '    after, before = each_alone(values), all_together(values)', 'print: the two rules are swapped')

# ---- the practice answer: in turn
part(P, TURN, 'sorted(values, key=values.get)', 'values', 'answer: the slices are taken in the order of the dictionary')
part(P, TURN, 'sorted(values, key=values.get)', 'sorted(values)', 'answer: the slices are taken in the order of the letters')
part(P, TURN, 'sorted(values, key=values.get)', 'sorted(values, key=values.get, reverse=True)', 'answer: the largest chance first')
part(P, TURN, 'values[name] > alpha / (len(values) - len(names))', 'values[name] >= alpha / (len(values) - len(names))', 'answer: a chance that is its bar ends it')
part(P, TURN, 'alpha / (len(values) - len(names))', 'alpha / len(values)', 'answer: one bar for all, as shipped')
part(P, TURN, 'alpha / (len(values) - len(names))', 'alpha / (len(values) - len(names) - 1)', 'answer: the first bar is too loose')
part(P, TURN, 'alpha / (len(values) - len(names))', 'alpha / (len(names) + 1)', 'answer: the bars get stricter')
part(P, TURN, 'alpha / (len(values) - len(names))', 'ALPHA / (len(values) - len(names))', 'answer: another alpha is not listened to')
part(P, TURN, 'alpha / (len(values) - len(names))', 'alpha / max(len(values) - len(names), 7)', 'answer: the bar is never looser than a seventh')
part(P, TURN, 'names.append(name)', 'names.insert(0, name)', 'answer: the names come out the other way round')
part(P, TURN, 'return names', 'return names[:2]', 'answer: two slices at most')
part(P, TURN, '            break\n', '            return []\n', 'answer: a slice over its bar takes the flags back')
add(P, 'def in_turn(values, alpha=ALPHA):', 'def in_turn(values, alpha=0.1):', 'answer: another alpha by default')
# Left out as the same thing: continue in place of break. With the bar made of the number of names so far, a slice
# over its bar leaves the bar as it is, and every later chance is at least as large, so nothing more is flagged.

# ---- the practice answer: its data, its copies, and what it prints
part(P, CHANCE, 'range(lost, changed + 1)', 'range(lost + 1, changed + 1)', 'answer: its chance is of more than so many losses')
part(P, CHANCE, 'if lost < 0 or won < 0:', 'if lost < 0:', 'answer: its chance lets a negative number of wins pass')
part(P, CHANCE, '"a count of questions cannot be negative"', '"a count cannot be negative"', 'answer: its chance has another message')
part(P, CHANCES, 'values[name] = chance(lost, won)', 'values[name] = chance(won, lost)', 'answer: its chances are those of the wins')
add(P, '    "login": (12, 2),', '    "login": (12, 3),', 'answer: login wins three')
add(P, '    "billing": (15, 2),\n    "returns": (5, 6),', '    "returns": (5, 6),\n    "billing": (15, 2),', 'answer: returns stands before billing')
add(P, 'ALPHA = 0.05', 'ALPHA = 0.06', 'answer: six in a hundred')
add(P, '''    print(f"{'slice':<10}{'chance':<8}{'its bar':<9}in turn")''', '''    print(f"{'slice':<10}{'chance':<8}{'its bar':<10}in turn")''', 'answer: the heading is a column out of line')
add(P, '    for place, name in enumerate(names[:len(turn) + 1]):', '    for place, name in enumerate(names[:len(turn)]):', 'answer: the slice that ends it is not shown')
add(P, '    for place, name in enumerate(names[:len(turn) + 1]):', '    for place, name in enumerate(names):', 'answer: every slice is shown')
add(P, '        bar = ALPHA / (len(names) - place)', '        bar = ALPHA / len(names)', 'answer: every line shows the first bar')
add(P, '        bar = ALPHA / (len(names) - place)', '        bar = ALPHA / (len(names) - place - 1)', 'answer: every line shows the next bar')
add(P, '        verdict = "flagged" if name in turn else "ends it"', '        verdict = "ends it" if name in turn else "flagged"', 'answer: the two verdicts are swapped')
add(P, '''{values[name]:<8.4f}{bar:<9.5f}{verdict}''', '''{values[name]:<8.4f}{bar:<9.4f}{verdict}''', 'answer: the bars have four places')
add(P, '''    print(f"flagged in turn: {', '.join(names[:len(turn)])}")''', '''    print(f"flagged in turn: {' '.join(names[:len(turn)])}")''', 'answer: the names stand without commas')
add(P, '''{', '.join(names[:len(turn)])}''', '''{', '.join(names[:len(turn) + 1])}''', 'answer: the slice that ends it is named as flagged')
add(P, '    names = sorted(values, key=values.get)\n    print', '    names = list(values)\n    print', 'answer: the table is in the order of the dictionary')

# ---- the practice starter: as shipped, and its checks
part(ST, STUB, 'alpha / len(values)', 'alpha', 'starter: as shipped every slice is held to alpha')
part(ST, STUB, 'alpha / len(values)', 'alpha / (len(values) - len(names))', 'starter: as shipped the answer is there')
part(ST, STUB, 'sorted(values, key=values.get)', 'values', 'starter: as shipped the names are in the order of the dictionary')
part(ST, STUB, 'values[name] <= alpha', 'values[name] < alpha', 'starter: as shipped a chance that is the bar is not flagged')
part(ST, STUB, 'alpha / len(values)', 'ALPHA / len(values)', 'starter: as shipped another alpha is not listened to')
part(ST, CHANCE, 'ways / 2 ** changed', 'ways / 2 ** lost', 'starter: its chance is of the losses alone')
part(ST, CHANCE, 'raise ValueError(', 'raise KeyError(', 'starter: its chance has another error')
part(ST, CHANCES, 'for name, (lost, won) in', 'for name, (won, lost) in', 'starter: its chances swap the counts')
add(ST, '    "account": (9, 2),', '    "account": (9, 3),', 'starter: account wins three')
add(ST, '    "billing": (15, 2),\n    "returns": (5, 6),', '    "returns": (5, 6),\n    "billing": (15, 2),', 'starter: returns stands before billing')
add(ST, 'ALPHA = 0.05', 'ALPHA = 0.04', 'starter: four in a hundred')
add(ST, '    if sorted(got) != ["billing", "login"]:', '    if sorted(got) != ["billing"]:', 'starter: the first check wants billing alone')
add(ST, '    if sorted(got) != ["billing", "login"]:', '    if got != ["login", "billing"]:', 'starter: the first check wants login first')
add(ST, '"so login is held to 0.05 / 7, and its chance of 0.0065 is under that")\n        sys.exit(1)', '"so login is held to 0.05 / 7, and its chance of 0.0065 is under that")\n        sys.exit(2)', 'starter: the first check exits with 2')
add(ST, 'once billing is flagged, seven slices are open, "', 'once billing is flagged, seven slices are left, "', 'starter: another first message')
add(ST, '    got = in_turn({"a": 0.001, "b": 0.03, "c": 0.035, "d": 0.04})', '    got = in_turn({"a": 0.001, "b": 0.03, "c": 0.035, "d": 0.06})', 'starter: the second check has a last chance over every bar')
add(ST, '    if got != ["a"]:', '    if got != ["a", "d"]:', 'starter: the second check wants the last slice too')
add(ST, '"over its bar of 0.05 / 3, and that ends it: no slice after b is flagged")\n        sys.exit(1)', '"over its bar of 0.05 / 3, and that ends it: no slice after b is flagged")\n        sys.exit(2)', 'starter: the second check exits with 2')
add(ST, 'b is "\n', 'c is "\n', 'starter: another second message')
add(ST, '    got = in_turn({"a": 0.014, "b": 0.5, "c": 0.6, "d": 0.7})', '    got = in_turn({"a": 0.012, "b": 0.5, "c": 0.6, "d": 0.7})', 'starter: the third check has a chance under the first bar')
add(ST, '    if got != []:', '    if got != ["a"]:', 'starter: the third check wants the smallest flagged')
add(ST, '"is settled before the smallest, so it is held to 0.05 / 4, which is 0.0125")\n        sys.exit(1)', '"is settled before the smallest, so it is held to 0.05 / 4, which is 0.0125")\n        sys.exit(2)', 'starter: the third check exits with 2')
add(ST, 'which is 0.0125")', 'which is 0.0167")', 'starter: another third message')
add(ST, '    got = in_turn({"late": 0.03, "early": 0.001})', '    got = in_turn({"early": 0.001, "late": 0.03})', 'starter: the fourth check has its slices in order')
add(ST, '    if sorted(got) != ["early", "late"]:', '    if sorted(got) != ["early"]:', 'starter: the fourth check wants the early one alone')
add(ST, '"smallest chance first, whatever the order of the dictionary: then both pass")\n        sys.exit(1)', '"smallest chance first, whatever the order of the dictionary: then both pass")\n        sys.exit(2)', 'starter: the fourth check exits with 2')
add(ST, 'then both pass")', 'then both are flagged")', 'starter: another fourth message')
add(ST, '    got = in_turn({"a": 0.001, "b": 0.02, "c": 0.04})', '    got = in_turn({"a": 0.001, "b": 0.02, "c": 0.02})', 'starter: the fifth check has a last chance under the second bar')
add(ST, '    if sorted(got) != ["a", "b", "c"]:', '    if sorted(got) != ["a", "b"]:', 'starter: the fifth check wants two slices')
add(ST, '"looser with every slice that is flagged, and the last is held to 0.05 / 1")\n        sys.exit(1)', '"looser with every slice that is flagged, and the last is held to 0.05 / 1")\n        sys.exit(2)', 'starter: the fifth check exits with 2')
add(ST, 'the last is held to 0.05 / 1")', 'the last is held to 0.05")', 'starter: another fifth message')

out = pathlib.Path(sys.argv[1])
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
