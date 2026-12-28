"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/grade-the-last-number-of-a-reply/python/src/last_number')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
CO = '    return gold in reply\n'
add(S, CO, '    return reply in gold\n', 'contains: the reply is looked for inside the gold answer')
add(S, CO, '    return gold == reply\n', 'contains: the whole reply has to be the gold answer')
add(S, CO, '    return gold in reply.split()\n', 'contains: the gold answer has to be a whole word')
add(S, CO, '    return reply.rstrip(".").endswith(gold)\n', 'contains: the reply has to end on the gold answer')
add(S, CO, '    return gold not in reply\n', 'contains: right when the gold answer is missing')
NU = '    cleaned = word.lstrip("($").rstrip(".,;:!?)%").replace(",", "")\n    try:\n        number = float(cleaned)\n    except ValueError:\n        return None\n    return number if cleaned[-1:].isdigit() else None\n'
add(S, NU, NU.replace('word.lstrip("($").rstrip(".,;:!?)%")', 'word.strip(".,;:!?()$%")'), 'number of: a point in front of a number is cut off')
add(S, NU, NU.replace('word.lstrip("($")', 'word.lstrip("(")'), 'number of: a sign for money in front is not taken off')
add(S, NU, NU.replace('.rstrip(".,;:!?)%")', '.rstrip(".,;:!?)")'), 'number of: a percent sign is not taken off')
add(S, NU, NU.replace('.rstrip(".,;:!?)%")', '.rstrip(".")'), 'number of: only a full stop is taken off the end')
add(S, NU, NU.replace('.replace(",", "")', ''), 'number of: the commas inside a number stay')
add(S, NU, NU.replace('.replace(",", "")', '.replace(",", ".")'), 'number of: a comma is read as a point')
add(S, NU, NU.replace('float(cleaned)', 'float(int(cleaned))'), 'number of: only whole numbers are read')
add(S, NU, NU.replace('    except ValueError:\n        return None\n', '    except ValueError:\n        return 0.0\n'), 'number of: a word that is no number is read as 0')
add(S, NU, NU.replace('cleaned[-1:].isdigit()', 'cleaned[:1].isdigit()'), 'number of: the first sign has to be a digit, in place of the last')
add(S, NU, NU.replace('return number if cleaned[-1:].isdigit() else None', 'return number'), 'number of: nan and inf are read as numbers')
add(S, NU, NU.replace('else None\n', 'else 0.0\n'), 'number of: nan and inf are read as 0')
add(S, NU, NU.replace('float(cleaned)', 'abs(float(cleaned))'), 'number of: a minus sign is dropped')
LA = '    for word in reversed(reply.split()):\n        number = number_of(word)\n        if number is not None:\n            return number\n    return None\n'
add(S, LA, LA.replace('reversed(reply.split())', 'reply.split()'), 'last number: the first number of the reply')
add(S, LA, LA.replace('if number is not None:', 'if number:'), 'last number: a zero is passed over')
add(S, LA, LA.replace('    return None\n', '    return 0.0\n'), 'last number: 0 for a reply without a number')
add(S, LA, LA.replace('reversed(reply.split())', 'reversed(reply.split()[-1:])'), 'last number: only the last word is looked at')
add(S, LA, LA.replace('reversed(reply.split())', 'reversed(reply.split(" ")[:-1])'), 'last number: the last word is left out')
BY = '    number = last_number(reply)\n    return number is not None and abs(number - float(gold)) < 1e-9\n\n\nif __name__'
add(S, BY, BY.replace('abs(number - float(gold)) < 1e-9', 'abs(number - float(gold)) < 1.0'), 'by last number: a number less than 1 away counts as the gold answer')
add(S, BY, BY.replace('abs(number - float(gold)) < 1e-9', 'number - float(gold) < 1e-9'), 'by last number: every number under the gold answer counts')
add(S, BY, BY.replace('float(gold)', 'int(float(gold))'), 'by last number: the gold answer is cut to a whole number')
add(S, BY, BY.replace('number is not None and abs', 'number is None or abs'), 'by last number: a reply without a number is right')
add(S, BY, BY.replace('abs(number - float(gold)) < 1e-9', 'str(number) == gold'), 'by last number: the number is compared as a text')
add(S, BY, BY.replace('    number = last_number(reply)\n', '    number = number_of(reply.split()[0]) if reply.split() else None\n'), 'by last number: the first word in place of the last number')
add(S, '    ("40", "40 hours a week for 2 weeks is 80.", False),\n', '    ("80", "40 hours a week for 2 weeks is 80.", False),\n', 'one gold answer of the input is another number')
add(S, '    ("0.50", "Half a euro, so 0.5.", True),\n', '    ("0.50", "Half a euro, so 0.5.", False),\n', 'one grade of the person is turned around')
add(S, '    ("1200", "That is 1,200 euros a year.", True),\n', '    ("1200", "That is 1200 euros a year.", True),\n', 'one reply of the input has no comma in its number')
add(S, '    word = {True: "right", False: "wrong"}\n', '    word = {True: "wrong", False: "right"}\n', 'the output names the two grades the other way round')
add(S, '{word[shipped]:<12}{word[ruled]:<13}{word[right]:<10}', '{word[ruled]:<12}{word[shipped]:<13}{word[right]:<10}', 'the output puts the two graders in each other\'s column')
add(S, '        agree["as shipped"] += shipped == right\n', '        agree["as shipped"] += shipped != right\n', 'the output counts the grades of what shipped that differ from the person')
add(S, '        agree["by the rule"] += ruled == right\n', '        agree["by the rule"] += ruled\n', 'the output counts the replies that the rule marks right')

A = 'practice_answer.py'
AN = '    number = last_number(reply)\n    return number is not None and math.isclose(number, float(gold), rel_tol=TOLERANCE)\n# --- answer ends ---'
add(A, AN, AN.replace('rel_tol=TOLERANCE', 'abs_tol=TOLERANCE'), 'answer: a fixed distance in place of a share')
add(A, AN, AN.replace('rel_tol=TOLERANCE', 'rel_tol=TOLERANCE * 10'), 'answer: ten in a hundred')
add(A, AN, AN.replace('rel_tol=TOLERANCE', 'rel_tol=TOLERANCE / 100'), 'answer: one in ten thousand')
add(A, AN, AN.replace('math.isclose(number, float(gold), rel_tol=TOLERANCE)', 'math.isclose(number, number, rel_tol=TOLERANCE)'), 'answer: the number is compared with itself')
add(A, AN, AN.replace('number is not None and', 'number is None or'), 'answer: a reply without a number is right')
add(A, AN, AN.replace('math.isclose(number, float(gold), rel_tol=TOLERANCE)', 'abs(number - float(gold)) <= TOLERANCE * abs(number - float(gold) + 1)'), 'answer: the share is taken of the wrong thing')
add(A, AN, AN.replace('math.isclose(number, float(gold), rel_tol=TOLERANCE)', 'round(number) == round(float(gold))'), 'answer: both are rounded to whole numbers')
add(A, 'TOLERANCE = 0.01 ', 'TOLERANCE = 0.1 ', 'answer: the tolerance of the input is ten in a hundred')
add(A, '    ("66.6667", "Two thirds, so 66.7 percent.", True),\n', '    ("66.6667", "Two thirds, so 67.9 percent.", True),\n', 'answer: one reply of the input is further off')
add(A, '        agree += ruled == right\n', '        agree += ruled\n', 'answer: the output counts the replies that are marked right')
add(A, '{word[ruled]:<13}{word[right]:<10}', '{word[not ruled]:<13}{word[right]:<10}', 'answer: the output names the grade of the rule the other way round')

R2 = 'starter.py'
add(R2, '    if got is not True:\n        print(f"NOT OK: 3.14 is', '    if got is True:\n        print(f"NOT OK: 3.14 is', 'starter: the first check is turned around')
add(R2, '    if got is not True:\n        print(f"NOT OK: 1,200 is', '    if got is True:\n        print(f"NOT OK: 1,200 is', 'starter: the second check is turned around')
add(R2, '    if got is not False:\n', '    if got is False:\n', 'starter: the last check is turned around')
add(R2, '    got = by_last_number("3.14159", "The ratio is 3.14.")\n', '    got = by_last_number("3.14159", "The ratio is 3.14159.")\n', 'starter: the first check has a reply that is not rounded')
add(R2, '    got = by_last_number("1199.88", "About 1,200 euros a year.")\n', '    got = by_last_number("1199.88", "About 1,199.88 euros a year.")\n', 'starter: the second check has a reply that is exact')
add(R2, '    got = by_last_number("100", "With the fee it comes to 105.")\n', '    got = by_last_number("100", "With the fee it comes to 100.5.")\n', 'starter: the last check has a reply that is close')
add(R2, 'within one in a hundred of it: True; got {got!r}")\n        sys.exit(1)\n', 'within one in a hundred of it: True; got {got!r}")\n        sys.exit(0)\n', 'starter: the first check reports and exits with zero')
add(R2, 'of 1199.88: True; got {got!r}")\n        sys.exit(1)\n', 'of 1199.88: True; got {got!r}")\n', 'starter: the second check reports and goes on')
add(R2, 'away from 100: False; got {got!r}")\n        sys.exit(1)\n', 'away from 100: False; got {got!r}")\n', 'starter: the last check reports and goes on')
add(R2, '    return number is not None and abs(number - float(gold)) < 1e-9\n', '    return number is not None and abs(number - float(gold)) < 1e-2\n', 'starter: as shipped a number less than a hundredth away is right')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-last-number.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
