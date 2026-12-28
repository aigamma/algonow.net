"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/size-a-test-set-for-the-difference-that-matters/python/src/comparison_size')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
add(S, 'MATTERS = 0.03 ', 'MATTERS = 0.05 ', 'data: a larger difference matters')
add(S, 'FAR = 2.8 ', 'FAR = 1.96 ', 'data: only the range, and nothing more')
add(S, '11 11 01 11 00 11 10 11 11 01\n11 11 11 00', '11 11 11 11 00 11 10 11 11 01\n11 11 11 00', 'data: one disagreement fewer in the pilot')
add(S, '11 10 11 11 00 11 01 11 00 11\n', '11 01 11 11 00 11 01 11 00 11\n', 'data: a question of the pilot goes to the new prompt')
add(S, '11 00 11 11 11 01 11 11 11 00\n', '11 00 11 11 11 01 11 11 11\n', 'data: a pilot of 39 questions')
add(S, '("shipped", 21, 18, 200),', '("shipped", 22, 18, 200),', 'data: the new prompt ahead by 4')
add(S, '("shipped", 21, 18, 200),', '("shipped", 21, 18, 400),', 'data: the comparison that shipped had 400 questions')
add(S, '("run again", 207, 151, 1735),', '("run again", 207, 151, 1700),', 'data: the second comparison is too small')
add(S, '("run again", 207, 151, 1735),', '("run again", 197, 161, 1735),', 'data: the second comparison cannot tell')
TA = '''    won, lost, questions = 0, 0, 0
    for pair in text.split():
        questions += 1
        if pair == "01":
            won += 1
        elif pair == "10":
            lost += 1
    return won, lost, questions
'''
add(S, TA, TA.replace('if pair == "01":', 'if pair == "10":').replace('elif pair == "10":', 'elif pair == "01":', 1).replace('        if pair == "10":\n            won += 1\n        elif pair == "10":', '        if pair == "10":\n            won += 1\n        elif pair == "01":'), 'tally: the first mark is taken for the new prompt')
add(S, TA, TA.replace('        elif pair == "10":\n', '        else:\n'), 'tally: every other question counts as lost')
add(S, TA, TA.replace('        elif pair == "10":\n', '        elif pair == "00":\n'), 'tally: a question that both got wrong counts as lost')
add(S, TA, TA.replace('return won, lost, questions', 'return won, lost, won + lost'), 'tally: only the questions on which they disagree are counted')
add(S, TA, TA.replace('return won, lost, questions', 'return lost, won, questions'), 'tally: won and lost change places')
add(S, TA, TA.replace('text.split()', 'text.split(" ")'), 'tally: line ends stay in the marks')
add(S, TA, TA.replace('        questions += 1\n', '        questions += 2\n'), 'tally: every mark is counted as a question')
add(S, TA, TA.replace('            won += 1\n', '            won = 1\n'), 'tally: the count does not grow')
IN = '''    difference = (won - lost) / questions
    disagree = (won + lost) / questions
    error = math.sqrt((disagree - difference ** 2) / questions)
    return difference, difference - 1.96 * error, difference + 1.96 * error
'''
add(S, IN, IN.replace('difference = (won - lost) / questions', 'difference = (won - lost) / (won + lost)'), 'interval: the difference as a share of the disagreements')
add(S, IN, IN.replace('difference = (won - lost) / questions', 'difference = (lost - won) / questions'), 'interval: the difference the wrong way around')
add(S, IN, IN.replace('disagree = (won + lost) / questions', 'disagree = (won - lost) / questions'), 'interval: the lead is taken for the disagreement')
add(S, IN, IN.replace('disagree = (won + lost) / questions', 'disagree = won / questions'), 'interval: only the questions that were won disagree')
add(S, IN, IN.replace('(disagree - difference ** 2)', 'disagree'), 'interval: the square of the difference is not taken off')
add(S, IN, IN.replace('(disagree - difference ** 2)', '(disagree - difference)'), 'interval: the difference is taken off, and not its square')
add(S, IN, IN.replace('(disagree - difference ** 2) / questions)', '(disagree - difference ** 2) / (questions - 1))'), 'interval: one question fewer under the root')
add(S, IN, IN.replace('math.sqrt((disagree - difference ** 2) / questions)', '(disagree - difference ** 2) / questions'), 'interval: no root is taken')
add(S, IN, IN.replace('math.sqrt((disagree - difference ** 2) / questions)', 'math.sqrt(disagree - difference ** 2) / questions'), 'interval: the root is divided by the questions')
add(S, IN, IN.replace('difference - 1.96 * error, difference + 1.96 * error', 'difference - error, difference + error'), 'interval: one standard error to either side')
add(S, IN, IN.replace('difference - 1.96 * error, difference + 1.96 * error', 'difference + 1.96 * error, difference - 1.96 * error'), 'interval: the two ends change places')
add(S, IN, IN.replace('difference - 1.96 * error, difference + 1.96 * error', 'difference - 1.96 * error, difference + 1.69 * error'), 'interval: the upper end is nearer')
add(S, IN, IN.replace('return difference, difference - 1.96', 'return disagree, difference - 1.96'), 'interval: the disagreement is returned for the difference')
AS = '''    if won > lost:
        return "the new prompt is better"
    if lost > won:
        return "the old prompt is better"
    return "a tie"
'''
add(S, AS, AS.replace('if won > lost:', 'if won >= lost:'), 'as shipped: a tie goes to the new prompt')
add(S, AS, AS.replace('if lost > won:', 'if lost >= won:'), 'as shipped: a tie goes to the old prompt')
add(S, AS, AS.replace('        return "the new prompt is better"\n', '        return "the old prompt is better"\n'), 'as shipped: the prompt that is ahead is called the old one')
add(S, AS, AS.replace('    return "a tie"\n', '    return "cannot tell"\n'), 'as shipped: a tie is called cannot tell')
VE = '''    difference, low, high = interval(won, lost, questions)
    if low > 0:
        return "the new prompt is better"
    if high < 0:
        return "the old prompt is better"
    return "cannot tell"
'''
add(S, VE, VE.replace('if low > 0:', 'if low >= 0:'), 'the rule: a range that begins at zero names the new prompt')
add(S, VE, VE.replace('if low > 0:', 'if difference > 0:'), 'the rule: whoever is ahead, as shipped')
add(S, VE, VE.replace('if low > 0:', 'if high > 0:'), 'the rule: the upper end decides for the new prompt')
add(S, VE, VE.replace('if high < 0:', 'if high <= 0:'), 'the rule: a range that ends at zero names the old prompt')
add(S, VE, VE.replace('if high < 0:', 'if difference < 0:'), 'the rule: whoever is ahead names the old prompt')
add(S, VE, VE.replace('if high < 0:', 'if low < 0:'), 'the rule: the lower end decides for the old prompt')
add(S, VE, VE.replace('    return "cannot tell"\n', '    return as_shipped(won, lost)\n'), 'the rule: whoever is ahead when the range holds zero')
add(S, VE, VE.replace('        return "the old prompt is better"\n    return "cannot tell"', '        return "the new prompt is better"\n    return "cannot tell"'), 'the rule: a range under zero names the new prompt')
NE = '    return math.ceil(FAR ** 2 * (disagree - difference ** 2) / difference ** 2)\n\n\ndef visible'
add(S, NE, NE.replace('math.ceil(', 'round('), 'needed: rounded to the nearest whole number')
add(S, NE, NE.replace('math.ceil(FAR ** 2 * (disagree - difference ** 2) / difference ** 2)', 'math.ceil(FAR ** 2 * (disagree - difference ** 2) / difference ** 2) + 1'), 'needed: one question too many')
add(S, NE, NE.replace('FAR ** 2 * (disagree', 'FAR * (disagree'), 'needed: the standard errors are not squared')
add(S, NE, NE.replace('(disagree - difference ** 2)', 'disagree'), 'needed: the square of the difference is not taken off')
add(S, NE, NE.replace('(disagree - difference ** 2)', '(disagree + difference ** 2)'), 'needed: the square of the difference is added')
add(S, NE, NE.replace('/ difference ** 2)', '/ difference)'), 'needed: divided by the difference, and not by its square')
add(S, NE, NE.replace('FAR ** 2 * (disagree', '1.96 ** 2 * (disagree'), 'needed: only the range, and nothing more')
VI = '    return math.sqrt(FAR ** 2 * disagree / (questions + FAR ** 2))\n'
add(S, VI, VI.replace('(questions + FAR ** 2)', 'questions'), 'visible: the square of the standard errors is not added')
add(S, VI, VI.replace('(questions + FAR ** 2)', '(questions - FAR ** 2)'), 'visible: the square of the standard errors is taken off')
add(S, VI, VI.replace('math.sqrt(FAR ** 2 * disagree / (questions + FAR ** 2))', 'FAR ** 2 * disagree / (questions + FAR ** 2)'), 'visible: no root is taken')
add(S, VI, VI.replace('FAR ** 2 * disagree', 'FAR * disagree'), 'visible: the standard errors are not squared')
add(S, VI, VI.replace('FAR ** 2 * disagree', 'FAR ** 2 * disagree ** 2'), 'visible: the disagreement is squared')
add(S, '    disagree = (pilot_won + pilot_lost) / pilot_questions\n', '    disagree = pilot_won / pilot_questions\n', 'output: only the questions that were won disagree')
add(S, '    size = needed(disagree, MATTERS)\n', '    size = needed(disagree, 2 * MATTERS)\n', 'output: the size for twice the difference')
add(S, 'f"{pilot_won + pilot_lost} of them: {100 * disagree:.0f} percent")', 'f"{pilot_won} of them: {100 * disagree:.0f} percent")', 'output: the pilot line gives the questions that were won')
add(S, 'the new prompt ahead by {won - lost}: "', 'the new prompt ahead by {won + lost}: "', 'output: the disagreements are given for the lead')
add(S, 'f"{100 * visible(disagree, questions):.1f} points or more")', 'f"{100 * visible(disagree, size):.1f} points or more")', 'output: every comparison shows what the needed size can show')
add(S, '        print(f"  as shipped: {as_shipped(won, lost)}")\n', '        print(f"  as shipped: {as_shipped(lost, won)}")\n', 'output: as shipped with the prompts changed over')
add(S, '        print(f"  with the rule: {verdict(won, lost, questions)}")\n', '        print(f"  with the rule: {verdict(lost, won, questions)}")\n', 'output: the rule with the prompts changed over')
# Reading every comparison as if it had the needed size is no change here: a lead of 3 questions cannot tell
# on 1,735 questions either, and the second comparison has that size.
add(S, 'f"{100 * difference:.1f} points, could well be {100 * low:.1f} to "', 'f"{100 * difference:.1f} points, could well be {100 * high:.1f} to "', 'output: the upper end is printed twice')
add(S, '    assert size == 1735 and COMPARISONS[1][3] == size, "the second comparison has that size"\n', '    assert size == 1736 and COMPARISONS[1][3] == size, "the second comparison has that size"\n', 'assert: another size')
add(S, '    assert verdict(21, 18, 200) == "cannot tell", "with 200 questions the range holds zero"\n', '    assert verdict(21, 18, 200) == "a tie", "with 200 questions the range holds zero"\n', 'assert: another verdict')

for F in ('starter.py', 'practice_answer.py'):
    add(F, 'MATTERS = 0.03 ', 'MATTERS = 0.05 ', f'{F}: a larger difference matters')
    add(F, 'FAR = 2.8 ', 'FAR = 1.96 ', f'{F}: only the range, and nothing more')
    add(F, '    return math.ceil(FAR ** 2 * (disagree - difference ** 2) / difference ** 2)\n', '    return math.ceil(FAR ** 2 * (disagree + difference ** 2) / difference ** 2)\n', f'{F}: needed adds the square of the difference')
    add(F, '    if got != 389:\n', '    if got != 390:\n', f'{F}: the first check wants another number')
    add(F, '    got = needed_apart(0.80, 0.83)\n    if got != 2623:\n        print(f"NOT OK: shares of 0.80', '    got = needed_apart(0.80, 0.83)\n    if got != 2624:\n        print(f"NOT OK: shares of 0.80', f'{F}: the second check wants another number')
    add(F, '        got = needed_apart(0.80, 0.80)\n', '        got = needed_apart(0.80, 0.81)\n', f'{F}: the last check asks about two different shares')
    add(F, '    each = needed_apart(0.80, 0.83)\n', '    each = needed_apart(0.80, 0.85)\n', f'{F}: the output is for other shares')
    add(F, 'f"{needed(0.20, MATTERS):,} questions for both")', 'f"{needed(0.30, MATTERS):,} questions for both")', f'{F}: the output is for another disagreement')

A = 'practice_answer.py'
AN = '''    difference = share_new - share_old
    if difference == 0:
        return None
    spread = share_old * (1 - share_old) + share_new * (1 - share_new)
    return math.ceil(FAR ** 2 * spread / difference ** 2)
# --- answer ends ---
'''
add(A, AN, AN.replace('if difference == 0:', 'if difference <= 0:'), 'answer: nothing when the new prompt is the worse one')
add(A, AN, AN.replace('        return None\n', '        return 0\n'), 'answer: zero for equal shares')
add(A, AN, AN.replace('    if difference == 0:\n        return None\n', ''), 'answer: no answer for equal shares')
add(A, AN, AN.replace('share_old * (1 - share_old) + share_new * (1 - share_new)', '2 * share_old * (1 - share_old)'), 'answer: the spread of the old prompt twice')
add(A, AN, AN.replace('share_old * (1 - share_old) + share_new * (1 - share_new)', 'share_old * (1 - share_old)'), 'answer: only the spread of the old prompt')
add(A, AN, AN.replace('share_old * (1 - share_old) + share_new * (1 - share_new)', 'share_old * (1 - share_old) - share_new * (1 - share_new)'), 'answer: one spread is taken off the other')
add(A, AN, AN.replace('share_old * (1 - share_old) + share_new * (1 - share_new)', 'share_old * (1 - share_new) + share_new * (1 - share_old)'), 'answer: the disagreement by chance in place of the two spreads')
add(A, AN, AN.replace('math.ceil(', 'round('), 'answer: rounded to the nearest whole number')
add(A, AN, AN.replace('FAR ** 2 * spread', 'FAR * spread'), 'answer: the standard errors are not squared')
add(A, AN, AN.replace('/ difference ** 2)', '/ difference)'), 'answer: divided by the difference, and not by its square')
add(A, AN, AN.replace('difference = share_new - share_old', 'difference = share_new - share_old / 2'), 'answer: another difference')

ST = 'starter.py'
# A check that is weaker lets the answer pass as before, so these two are changes of the practice file alone:
# the test of the two files' text holds the checks of the answer to those of the starter.
add(ST, '    got = needed_apart(0.83, 0.80)\n    if got != 2623:\n', '    got = needed_apart(0.80, 0.83)\n    if got != 2623:\n', 'starter: the third check does not change the prompts over')
add(ST, '    if got is not None:\n', '    if got:\n', 'starter: the last check lets a zero pass')
add(ST, '    return needed(0.20, share_new - share_old)\n', '    return needed(0.30, share_new - share_old)\n', 'starter: as shipped for another disagreement')
add(ST, 'f"got {got}")\n        sys.exit(1)\n    got = needed_apart(0.80, 0.83)\n', 'f"got {got}")\n        sys.exit(0)\n    got = needed_apart(0.80, 0.83)\n', 'starter: a failed check exits with 0')
add(ST, '    if got != 389:\n', '    if got == 389:\n', 'starter: the first check is turned around')
add(ST, '    got = needed_apart(0.80, 0.83)\n    if got != 2623:\n', '    got = needed_apart(0.80, 0.83)\n    if got == 2623:\n', 'starter: the second check is turned around')
add(ST, '    got = needed_apart(0.83, 0.80)\n    if got != 2623:\n', '    got = needed_apart(0.83, 0.80)\n    if got == 2623:\n', 'starter: the third check is turned around')
add(ST, '    if got is not None:\n', '    if got is None:\n', 'starter: the last check is turned around')
add(ST, '    except ZeroDivisionError:\n        got = "an error"\n', '    except ZeroDivisionError:\n        got = None\n', 'starter: an error passes for the right answer')

out = pathlib.Path(sys.argv[1])
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
