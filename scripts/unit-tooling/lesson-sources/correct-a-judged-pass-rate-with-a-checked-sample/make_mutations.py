"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/correct-a-judged-pass-rate-with-a-checked-sample/python/src/checked_sample')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    assert all(one["what"] != what for one in M), what
    M.append({"file": file, "old": old, "new": new, "what": what})

S, P, ST = 'solution.py', 'practice_answer.py', 'starter.py'
PILES = ('    seen = {"p": 0, "f": 0}\n    good = {"p": 0, "f": 0}\n    for (judge, people), count in checked.items():\n        if judge not in seen or people not in "gb":\n'
         '            raise ValueError(f"checked answers are pg, pb, fg or fb, and not {judge + people}")\n        if count < 0:\n            raise ValueError(f"{count} checked answers of the kind {judge + people} is no count")\n'
         '        seen[judge] += count\n        good[judge] += count * (people == "g")\n    return seen, good\n')
CORRECTED = ('    if not 0 <= passed <= total or total == 0:\n        raise ValueError(f"{passed} of {total} answers passed is no count")\n    seen, good = piles(checked)\n    rate = 0.0\n'
             '    for verdict, count in (("p", passed), ("f", total - passed)):\n        if count == 0:\n            continue\n        if seen[verdict] == 0:\n            raise ValueError(f"no checked answer has the verdict {verdict}")\n'
             '        rate += count / total * good[verdict] / seen[verdict]\n    return rate\n')
P_PILES = ('    seen = {}\n    good = {}\n    for (judge, people), count in checked.items():\n        if people not in "gb":\n            raise ValueError(f"people say g or b of an answer, and not {people}")\n        if count < 0:\n'
           '            raise ValueError(f"{count} checked answers of the kind {judge + people} is no count")\n        seen[judge] = seen.get(judge, 0) + count\n        good[judge] = good.get(judge, 0) + count * (people == "g")\n    return seen, good\n')
ANSWER = ('    seen, good = piles(checked)\n    total = sum(counts.values())\n    if total == 0:\n        raise ValueError("no answer was judged")\n    rate = 0.0\n    for verdict, count in counts.items():\n        if count == 0:\n            continue\n'
          '        if seen.get(verdict, 0) == 0:\n            raise ValueError(f"no checked answer has the verdict {verdict}")\n        rate += count / total * good[verdict] / seen[verdict]\n    return rate\n')
STUB = ('    seen, good = piles(checked)\n    total = sum(counts.values())\n    if total == 0:\n        raise ValueError("no answer was judged")\n    rate = 0.0\n    for verdict, count in (("p", counts["p"]), ("f", total - counts["p"])):\n        if count == 0:\n'
        '            continue\n        if seen.get(verdict, 0) == 0:\n            raise ValueError(f"no checked answer has the verdict {verdict}")\n        rate += count / total * good[verdict] / seen[verdict]\n    return rate\n')

def part(file, block, piece, other, what):
    assert block.count(piece) == 1, (what, block.count(piece))
    add(file, block, block.replace(piece, other), what)

# ---- the data of the worked example
add(S, 'JUDGED = {"A": (815, 1000), "B": (848, 1000)}', 'JUDGED = {"A": (815, 1000), "B": (840, 1000)}', 'data: the judge passed 840 answers of B')
add(S, 'JUDGED = {"A": (815, 1000), "B": (848, 1000)}', 'JUDGED = {"A": (850, 1000), "B": (848, 1000)}', 'data: the judge passed more answers of A')
add(S, '    "A": {"pg": 24, "pb": 1, "fg": 6, "fb": 19},', '    "A": {"pg": 23, "pb": 2, "fg": 6, "fb": 19},', 'data: one more passed answer of A is bad')
add(S, '    "B": {"pg": 21, "pb": 4, "fg": 4, "fb": 21},', '    "B": {"pg": 21, "pb": 4, "fg": 5, "fb": 20},', 'data: one more failed answer of B is good')
add(S, '    "B": {"pg": 21, "pb": 4, "fg": 4, "fb": 21},', '    "B": {"pg": 25, "pb": 0, "fg": 4, "fb": 21},', 'data: every passed answer of B is good')

# ---- piles
part(S, PILES, 'if judge not in seen or people not in "gb":', 'if judge not in seen:', 'piles: what people said is not looked at')
part(S, PILES, 'if judge not in seen or people not in "gb":', 'if people not in "gb":', 'piles: what the judge said is not looked at')
part(S, PILES, 'if judge not in seen or people not in "gb":', 'if judge not in seen and people not in "gb":', 'piles: a kind is refused only when both letters are wrong')
part(S, PILES, 'people not in "gb"', 'people not in "gbx"', 'piles: another letter of the people is taken')
part(S, PILES, 'and not {judge + people}")', 'and not {people + judge}")', 'piles: the message names the two letters the wrong way round')
part(S, PILES, 'raise ValueError(f"checked answers are pg, pb, fg or fb,', 'raise KeyError(f"checked answers are pg, pb, fg or fb,', 'piles: a kind that is none raises another error')
part(S, PILES, '        if count < 0:\n            raise ValueError(f"{count} checked answers of the kind {judge + people} is no count")\n', '', 'piles: a count below 0 is taken')
part(S, PILES, 'if count < 0:', 'if count <= 0:', 'piles: a count of 0 is refused')
part(S, PILES, 'of the kind {judge + people} is no count")', 'of the kind {judge} is no count")', 'piles: the message names half the kind')
part(S, PILES, 'seen[judge] += count', 'seen[judge] += 1', 'piles: every kind counts as one checked answer')
part(S, PILES, 'good[judge] += count * (people == "g")', 'good[judge] += count', 'piles: every checked answer counts as good')
part(S, PILES, 'good[judge] += count * (people == "g")', 'good[judge] += count * (people == "b")', 'piles: the bad answers are counted as the good ones')
part(S, PILES, 'good[judge] += count * (people == "g")', 'good[judge] += people == "g"', 'piles: a kind with good answers counts as one good answer')
part(S, PILES, 'good[judge] += count * (people == "g")', 'good[judge] = count * (people == "g")', 'piles: the last kind of a pile says how many are good')
part(S, PILES, 'return seen, good', 'return good, seen', 'piles: the two dictionaries are the other way round')
part(S, PILES, 'seen = {"p": 0, "f": 0}', 'seen = {"f": 0, "p": 0}', 'piles: the failed pile comes first')
part(S, PILES, 'good = {"p": 0, "f": 0}', 'good = {"p": 0.0, "f": 0.0}', 'piles: the good answers are counted in fractions')

# ---- corrected
part(S, CORRECTED, 'if not 0 <= passed <= total or total == 0:', 'if not 0 <= passed <= total:', 'corrected: no answers at all is a division by zero')
part(S, CORRECTED, 'if not 0 <= passed <= total or total == 0:', 'if not 0 < passed <= total or total == 0:', 'corrected: no passed answer is refused')
part(S, CORRECTED, 'if not 0 <= passed <= total or total == 0:', 'if not 0 <= passed < total or total == 0:', 'corrected: all answers passed is refused')
part(S, CORRECTED, 'if not 0 <= passed <= total or total == 0:', 'if passed > total or total == 0:', 'corrected: fewer than no passed answers are taken')
part(S, CORRECTED, 'if not 0 <= passed <= total or total == 0:', 'if passed < 0 or total == 0:', 'corrected: more passed answers than answers are taken')
part(S, CORRECTED, 'answers passed is no count")\n    seen, good = piles(checked)\n', 'answers passed is no count")\n    seen, good = piles(checked)\n    passed, total = seen["p"], seen["p"] + seen["f"]\n', 'corrected: the piles are weighed by the checked answers')
part(S, CORRECTED, '{passed} of {total} answers passed is no count', '{total} of {passed} answers passed is no count', 'corrected: the message has its two counts the other way round')
part(S, CORRECTED, '    if not 0 <= passed <= total or total == 0:\n        raise ValueError(f"{passed} of {total} answers passed is no count")\n    seen, good = piles(checked)\n',
     '    seen, good = piles(checked)\n    if not 0 <= passed <= total or total == 0:\n        raise ValueError(f"{passed} of {total} answers passed is no count")\n', 'corrected: the checked answers are read before the counts are looked at')
part(S, CORRECTED, '(("p", passed), ("f", total - passed))', '(("p", passed), ("f", total))', 'corrected: the failed pile is as large as all answers')
part(S, CORRECTED, '(("p", passed), ("f", total - passed))', '(("p", passed),)', 'corrected: the failed pile is left out')
part(S, CORRECTED, '(("p", passed), ("f", total - passed))', '(("f", passed), ("p", total - passed))', 'corrected: the two piles are swapped')
part(S, CORRECTED, '        if count == 0:\n            continue\n', '', 'corrected: a pile without answers needs a checked answer')
part(S, CORRECTED, '        if seen[verdict] == 0:\n            raise ValueError(f"no checked answer has the verdict {verdict}")\n', '        if seen[verdict] == 0:\n            continue\n', 'corrected: a pile that nobody checked is left out')
part(S, CORRECTED, 'if seen[verdict] == 0:', 'if good[verdict] == 0:', 'corrected: a pile of which no checked answer is good is refused')
part(S, CORRECTED, 'no checked answer has the verdict {verdict}', 'no checked answer has the verdict {count}', 'corrected: the message names the count and not the verdict')
part(S, CORRECTED, 'rate += count / total * good[verdict] / seen[verdict]', 'rate += good[verdict] / seen[verdict]', 'corrected: the piles are not weighed')
part(S, CORRECTED, 'rate += count / total * good[verdict] / seen[verdict]', 'rate += count / total * good[verdict] / (seen["p"] + seen["f"])', 'corrected: the good answers of a pile are divided by all checked answers')
part(S, CORRECTED, 'rate += count / total * good[verdict] / seen[verdict]', 'rate = count / total * good[verdict] / seen[verdict]', 'corrected: only the last pile counts')
part(S, CORRECTED, 'rate += count / total * good[verdict] / seen[verdict]', 'rate += count / total * (seen[verdict] - good[verdict]) / seen[verdict]', 'corrected: the share of bad answers is taken')
part(S, CORRECTED, 'rate += count / total * good[verdict] / seen[verdict]', 'rate += count / total * (good[verdict] + 1) / (seen[verdict] + 2)', 'corrected: every share is pulled towards one half')
part(S, CORRECTED, '    return rate\n', '    return round(rate, 3)\n', 'corrected: the rate is rounded to three places')

# ---- the demonstration of the worked example
add(S, '        rates[model] = (passed / total, corrected(passed, total, CHECKED[model]))', '        rates[model] = (passed / total, corrected(passed, total, CHECKED["A"]))', 'main: both models are corrected with the checked answers of A')
add(S, '''        of_passed = f"{good['p']} of {seen['p']}"''', '''        of_passed = f"{good['f']} of {seen['p']}"''', 'main: the good failed answers are printed for the passed pile')
add(S, '''        of_failed = f"{good['f']} of {seen['f']}"''', '''        of_failed = f"{seen['f']} of {seen['f']}"''', 'main: every failed answer is printed as good')
add(S, '''        print(f"{model:<7}{rates[model][0]:>6.1%}{of_passed:>20}{of_failed:>20}"''', '''        print(f"{model:<7}{rates[model][0]:>6.0%}{of_passed:>20}{of_failed:>20}"''', 'main: the judged rate is printed without a place')
add(S, '''              f"{rates[model][1]:>11.1%}")''', '''              f"{rates[model][1]:>10.1%}")''', 'main: the last column is one narrower')
add(S, '    judged_lead = (rates["B"][0] - rates["A"][0]) * 100\n', '    judged_lead = (rates["B"][1] - rates["A"][0]) * 100\n', 'main: the judged lead takes a corrected rate')
add(S, '    true_lead = (rates["A"][1] - rates["B"][1]) * 100\n', '    true_lead = (rates["A"][1] - rates["B"][1])\n', 'main: the corrected lead is not in points')
add(S, '    print(f"as judged B is ahead by {judged_lead:.1f} points")', '    print(f"as judged B is ahead by {judged_lead:.0f} points")', 'main: the judged lead is printed without a place')
add(S, '    print(f"corrected A is ahead by {true_lead:.1f} points")', '    print(f"corrected B is ahead by {true_lead:.1f} points")', 'main: the wrong model is named as ahead')
add(S, '''    print(f"{'model':<7}{'judged':>6}{'good of the passed':>20}{'good of the failed':>20}"''', '''    print(f"{'model':<7}{'judged':>6}{'good of the passed':>19}{'good of the failed':>20}"''', 'main: a head is one to the left')
add(S, '    assert same < rates["A"][1], "with one judged rate, the model whose passes are more often good"\n    print("OK")', '    assert same < rates["A"][1], "with one judged rate, the model whose passes are more often good"\n    print("ok")', 'main: the last word is in small letters')

# ---- the answer of the practice variation
part(P, ANSWER, 'for verdict, count in counts.items():', 'for verdict, count in (("p", counts["p"]), ("f", total - counts["p"])):', 'answer: two piles, as shipped')
part(P, ANSWER, '        if count == 0:\n            continue\n', '', 'answer: a pile without answers needs a checked answer')
part(P, ANSWER, '        if seen.get(verdict, 0) == 0:\n            raise ValueError(f"no checked answer has the verdict {verdict}")\n', '        if seen.get(verdict, 0) == 0:\n            continue\n', 'answer: a pile that nobody checked is left out')
part(P, ANSWER, 'rate += count / total * good[verdict] / seen[verdict]', 'rate += good[verdict] / seen[verdict] / len(counts)', 'answer: every pile has the same weight')
part(P, ANSWER, 'rate += count / total * good[verdict] / seen[verdict]', 'rate += count / total * good[verdict] / sum(seen.values())', 'answer: the good answers of a pile are divided by all checked answers')
part(P, ANSWER, '    if total == 0:\n        raise ValueError("no answer was judged")\n', '', 'answer: counts without an answer give a rate of nothing')
part(P, ANSWER, 'raise ValueError("no answer was judged")', 'raise ValueError("no answers")', 'answer: another message for counts without an answer')
part(P, ANSWER, 'total = sum(counts.values())', 'total = sum(counts.values()) - counts.get("u", 0)', 'answer: the unsure answers are left out of the total')
part(P, ANSWER, 'no checked answer has the verdict {verdict}', 'no checked answer of the pile {verdict}', 'answer: another message for a pile that nobody checked')
part(P, P_PILES, 'if people not in "gb":', 'if people not in "gbq":', 'answer: another letter of the people is taken')
part(P, P_PILES, 'people say g or b of an answer, and not {people}', 'people say g or b of an answer, and not {judge}', 'answer: the message names the letter of the judge')
part(P, P_PILES, '        if count < 0:\n            raise ValueError(f"{count} checked answers of the kind {judge + people} is no count")\n', '', 'answer: a count below 0 is taken')
part(P, P_PILES, 'seen[judge] = seen.get(judge, 0) + count', 'seen[judge] = seen.get(judge, 0) + 1', 'answer: every kind counts as one checked answer')
part(P, P_PILES, 'good[judge] = good.get(judge, 0) + count * (people == "g")', 'good[judge] = good.get(judge, 0) + count', 'answer: every checked answer counts as good')
part(P, P_PILES, 'good[judge] = good.get(judge, 0) + count * (people == "g")', 'good[judge] = count * (people == "g")', 'answer: the last kind of a pile says how many are good')
add(P, 'JUDGED = {"A": {"p": 760, "f": 150, "u": 90}, "B": {"p": 790, "f": 110, "u": 100}}', 'JUDGED = {"A": {"p": 760, "f": 150, "u": 90}, "B": {"p": 790, "f": 100, "u": 110}}', 'answer: ten more answers of B are unsure')
add(P, '    "A": {"pg": 19, "pb": 1, "fg": 4, "fb": 11, "ug": 8, "ub": 7},', '    "A": {"pg": 19, "pb": 1, "fg": 4, "fb": 11, "ug": 9, "ub": 6},', 'answer: one more unsure answer of A is good')
add(P, '''        print(f"{model:<7}{counts['p']:>7}{counts['f']:>7}{counts['u']:>7}{rates[model]:>11.1%}")''', '''        print(f"{model:<7}{counts['p']:>7}{counts['u']:>7}{counts['f']:>7}{rates[model]:>11.1%}")''', 'answer: two columns are swapped')
add(P, '''    print(f"corrected A is at {rates['A']:.1%} and B at {rates['B']:.1%}")''', '''    print(f"corrected A is at {rates['A']:.0%} and B at {rates['B']:.1%}")''', 'answer: a rate is printed without a place')

# ---- the practice file as it ships
part(ST, STUB, '(("p", counts["p"]), ("f", total - counts["p"]))', '(("p", counts["p"]), ("f", counts["f"]))', 'starter: the unsure answers are left out as shipped')
part(ST, STUB, 'if seen.get(verdict, 0) == 0:', 'if seen.get(verdict, 1) == 0:', 'starter: a pile that nobody checked is a division by a missing count')
part(ST, STUB, 'rate += count / total * good[verdict] / seen[verdict]', 'rate += count / total * good[verdict] / (seen[verdict] + 1)', 'starter: every share is too small')
part(ST, STUB, '    if total == 0:\n        raise ValueError("no answer was judged")\n', '', 'starter: counts without an answer give a rate of nothing')
add(ST, '    sure = corrected({"p": 60, "f": 20, "u": 20}, {"pg": 2, "fb": 2, "ug": 2})\n', '    sure = corrected({"p": 60, "f": 20, "u": 20}, {"pg": 2, "fb": 2, "ub": 2})\n', 'starter: the first check has unsure answers that are bad')
add(ST, '    if abs(sure - 0.8) > 1e-9:\n', '    if abs(sure - 0.8) > 0.3:\n', 'starter: the first check lets a rate of 0.60 pass')
add(ST, 'f"ones good, bad and good: corrected gives {sure:.2f}; the unsure pile counts for "', 'f"ones good, bad and good: corrected gives {sure:.1f}; the unsure pile counts for "', 'starter: the first message has one place')
add(ST, '"its own share of good answers, which makes 0.80")\n        sys.exit(1)', '"its own share of good answers, which makes 0.80")\n        sys.exit(2)', 'starter: the first check exits with 2')
add(ST, '    except (KeyError, ValueError):\n', '    except ValueError:\n', 'starter: the second check does not wait for a missing key')
add(ST, '"verdict the counts have, and no verdict is known by name")\n        sys.exit(1)', '"verdict the counts have, and no verdict is known by name")\n        sys.exit(2)', 'starter: the second check exits with 2')
add(ST, '        other = corrected({"x": 30, "y": 10}, {"xg": 1, "xb": 1, "yg": 2})\n', '        other = corrected({"p": 30, "f": 10}, {"pg": 1, "pb": 1, "fg": 2})\n', 'starter: the second check asks with the verdicts that every version knows')
add(ST, '    if abs(other - 0.625) > 1e-9:\n', '    if abs(other - 0.625) > 0.7:\n', 'starter: the third check lets a rate of nothing pass')
add(ST, 'f"good: corrected gives {other:.3f}, and 0.625 is right")\n        sys.exit(1)', 'f"good: corrected gives {other:.3f}, and 0.625 is right")\n        sys.exit(2)', 'starter: the third check exits with 2')
add(ST, 'f"good: corrected gives {other:.3f}, and 0.625 is right")', 'f"good: corrected gives {other:.2f}, and 0.625 is right")', 'starter: the third message has two places')
add(ST, '        corrected({"p": 50, "u": 50}, {"pg": 1, "pb": 1})\n    except ValueError:\n        pass\n    else:\n', '        corrected({"p": 50, "u": 50}, {"pg": 1, "pb": 1, "ug": 1})\n    except ValueError:\n        pass\n    else:\n', 'starter: the fourth check has a checked unsure answer')
add(ST, '"rate; a pile that has answers and no checked one is an error")\n        sys.exit(1)', '"rate; a pile that has answers and no checked one is an error")\n        sys.exit(2)', 'starter: the fourth check exits with 2')
add(ST, '        corrected({"p": 50, "f": 0}, {"pg": 1, "pb": 1})\n    except ValueError:\n', '        corrected({"p": 50, "f": 0}, {"pg": 1, "pb": 1, "fb": 1})\n    except ValueError:\n', 'starter: the fifth check has a checked failed answer')
add(ST, '"needs no checked answer")\n        sys.exit(1)', '"needs no checked answer")\n        sys.exit(2)', 'starter: the fifth check exits with 2')
add(ST, '"needs no checked answer")', '"needs no check")', 'starter: another fifth message')
add(ST, '    "B": {"pg": 17, "pb": 3, "fg": 2, "fb": 13, "ug": 6, "ub": 9},', '    "B": {"pg": 17, "pb": 3, "fg": 2, "fb": 13, "ug": 5, "ub": 10},', 'starter: one more unsure answer of B is bad')
add(ST, 'JUDGED = {"A": {"p": 760, "f": 150, "u": 90}, "B": {"p": 790, "f": 110, "u": 100}}', 'JUDGED = {"A": {"p": 770, "f": 140, "u": 90}, "B": {"p": 790, "f": 110, "u": 100}}', 'starter: ten more answers of A passed')
part(ST, P_PILES, 'seen[judge] = seen.get(judge, 0) + count', 'seen[judge] = count', 'starter: the last kind of a pile says how many were checked')
part(ST, P_PILES, 'if people not in "gb":', 'if people not in "g":', 'starter: a bad answer is refused')

out = pathlib.Path(sys.argv[1])
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
