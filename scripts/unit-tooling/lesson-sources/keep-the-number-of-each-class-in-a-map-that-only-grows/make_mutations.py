"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/keep-the-number-of-each-class-in-a-map-that-only-grows/python/src/class_numbers')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
# ---- the data
add(S, 'WEEK_TWO = ["account", "bug", "billing", "account", "shipping", "bug"]', 'WEEK_TWO = ["returns", "bug", "billing", "returns", "shipping", "bug"]', 'data: the new class comes late in the alphabet')
add(S, 'WEEK_TWO = ["account", "bug", "billing", "account", "shipping", "bug"]', 'WEEK_TWO = ["account", "bug", "billing", "account", "shipping", "billing"]', 'data: another last ticket')
add(S, 'WEEK_ONE = ["billing", "bug", "shipping", "bug", "billing", "shipping"]', 'WEEK_ONE = ["billing", "bug", "shipping", "bug", "billing"]', 'data: five tickets in the first week')
add(S, 'WEEK_ONE = ["billing", "bug", "shipping", "bug", "billing", "shipping"]', 'WEEK_ONE = ["bug", "billing", "shipping", "bug", "billing", "shipping"]', 'data: the first two tickets are swapped')

# ---- what shipped
add(S, '    classes = sorted(set(labels))\n', '    classes = sorted(labels)\n', 'as shipped: a class stands in the list once for every ticket')
add(S, '    classes = sorted(set(labels))\n', '    classes = sorted(set(labels), reverse=True)\n', 'as shipped: the alphabet backward')
add(S, '    classes = sorted(set(labels))\n', '    classes = list(dict.fromkeys(labels))\n', 'as shipped: the classes in the order in which they came')
add(S, '        numbers.append(classes.index(label))\n    return numbers, classes\n', '        numbers.append(labels.index(label))\n    return numbers, classes\n', 'as shipped: the place of the first ticket of the class in the batch')
add(S, '        numbers.append(classes.index(label))\n    return numbers, classes\n', '        numbers.append(classes.index(label) + 1)\n    return numbers, classes\n', 'as shipped: the numbers begin at one')
add(S, '        numbers.append(classes.index(label))\n    return numbers, classes\n', '        numbers.append(classes.index(label))\n    return classes, numbers\n', 'as shipped: the classes come back before the numbers')

# ---- the rule
G = '        if label not in number_of:\n            number_of[label] = len(number_of)\n        numbers.append(number_of[label])\n    return numbers\n\n\ndef names_of'
add(S, G, G.replace('        if label not in number_of:\n            number_of[label] = len(number_of)\n', '        number_of[label] = len(number_of)\n'), 'rule: a class that the map knows gets a new number')
add(S, G, G.replace('number_of[label] = len(number_of)', 'number_of[label] = len(number_of) + 1'), 'rule: the numbers begin at one')
add(S, G, G.replace('number_of[label] = len(number_of)', 'number_of[label] = len(numbers)'), 'rule: the place in the batch as the number of a new class')
add(S, G, G.replace('number_of[label] = len(number_of)', 'number_of[label] = 0'), 'rule: every new class gets the number nothing')
add(S, G, G.replace('numbers.append(number_of[label])', 'numbers.append(len(number_of) - 1)'), 'rule: every ticket gets the number of the newest class')
add(S, G, G.replace('        if label not in number_of:', '        if label in number_of:'), 'rule: only a class that the map knows gets a number')
add(S, G, G.replace('    return numbers\n', '    return sorted(numbers)\n'), 'rule: the numbers come back in order')
add(S, '    numbers = []\n    for label in labels:\n        if label not in number_of:', '    number_of.clear()\n    numbers = []\n    for label in labels:\n        if label not in number_of:', 'rule: the map is emptied before every batch')

# ---- names_of and misread
add(S, '    names = [None] * len(number_of)\n', '    names = [None] * (len(number_of) + 1)\n', 'names: a place too many')
add(S, '        names[number] = label\n    return names\n', '        names[len(names) - 1 - number] = label\n    return names\n', 'names: from the last number to the first')
add(S, '    names = [None] * len(number_of)\n    for label, number in number_of.items():\n        names[number] = label\n    return names\n', '    return list(number_of)\n', 'names: the order of the keys is taken for the order of the numbers')
add(S, '    names = [None] * len(number_of)\n    for label, number in number_of.items():\n        names[number] = label\n    return names\n', '    return sorted(number_of)\n', 'names: the classes by the alphabet')
add(S, '        if names[number] != label:\n', '        if names[number] == label:\n', 'misread: the examples that read rightly are counted')
add(S, '            wrong += 1\n', '            wrong += 2\n', 'misread: an example counts twice')
add(S, '    for number, label in zip(numbers, labels, strict=True):\n', '    for number, label in zip(numbers, labels):\n', 'misread: numbers without a label are passed over')
add(S, '    for number, label in zip(numbers, labels, strict=True):\n', '    for number, label in zip(numbers[1:], labels[1:], strict=True):\n', 'misread: the first example is not looked at')

# ---- listed and spaced
add(S, '        parts.append(f"{name} {number}")\n', '        parts.append(f"{number} {name}")\n', 'listed: the number before the name')
add(S, '    for number, name in enumerate(names):\n', '    for number, name in enumerate(names, start=1):\n', 'listed: the numbers begin at one')
add(S, '    return ", ".join(parts)\n', '    return " ".join(parts)\n', 'listed: no commas')
add(S, '    return " ".join(texts)\n', '    return ",".join(texts)\n', 'spaced: commas and no blanks')
add(S, '        texts.append(str(number))\n', '        texts.append(str(number + 1))\n', 'spaced: every number one higher')

# ---- what the file prints
add(S, '    shipped = first + second\n', '    shipped = second + first\n', 'output: the second week is stored before the first')
add(S, '    kept += numbers_with(number_of, WEEK_TWO)\n', '    kept = numbers_with(number_of, WEEK_TWO)\n', 'output: the numbers of the first week are thrown away')
add(S, '    number_of = {}\n    kept = numbers_with(number_of, WEEK_ONE)\n', '    number_of = {"account": 0}\n    kept = numbers_with(number_of, WEEK_ONE)\n', 'output: the map begins with a class in it')
add(S, '    kept += numbers_with(number_of, WEEK_TWO)\n', '    kept += numbers_with({}, WEEK_TWO)\n', 'output: the second week gets a map of its own')
add(S, '{json.dumps(number_of)}")\n', '{json.dumps(number_of, sort_keys=True)}")\n', 'output: the map is saved with its classes by the alphabet')
add(S, '{json.dumps(number_of)}")\n', '{number_of}")\n', 'output: the map as Python writes it, and not as json')
add(S, '    right = misread(kept, names_of(number_of), labels)\n', '    right = misread(kept, classes_two, labels)\n', 'output: the kept numbers are read with the classes of the alphabet')
add(S, '    print(f"  week two  {listed(classes_two)}")\n', '    print(f"  week two  {listed(classes_one)}")\n', 'output: the classes of the first week under the second')
add(S, '    print(f"  stored    {spaced(shipped)}")\n', '    print(f"  stored    {spaced(first)}")\n', 'output: only the first week is shown as stored')
add(S, '    print(f"  read with the numbers of week two, {wrong} of {len(labels)} examples "\n', '    print(f"  read with the numbers of week two, {wrong} of {len(first)} examples "\n', 'output: the tickets of one week as all tickets')
add(S, '    print()\n', '', 'output: no empty line under the first')

# ---- the answer of the practice variation
A = 'practice_answer.py'
add(A, '    retired.add(label)\n', '    retired.add(label)\n    del number_of[label]\n', 'answer file: the retired class is taken out of the map as well')
add(A, '    retired.add(label)\n', '    retired.discard(label)\n', 'answer file: the class is not marked as retired')
add(A, '    retired.add(label)\n', '    retired.add(label)\n    number_of[label] = -1\n', 'answer file: the retired class loses its number')
add(A, '    retired.add(label)\n', '    retired.clear()\n    retired.add(label)\n', 'answer file: only the last class that was retired is retired')
add(A, '        if label in retired:\n', '        if label not in retired:\n', 'answer file: every class but the retired ones is refused')
add(A, '            raise ValueError(f"{label} is retired, and no new example may carry it")\n', '            continue\n', 'answer file: a ticket of a retired class is left out without a word')
add(A, '            raise ValueError(f"{label} is retired, and no new example may carry it")\n', '            raise KeyError(f"{label} is retired, and no new example may carry it")\n', 'answer file: another kind of error for a retired class')
add(A, '            raise ValueError(f"{label} is retired, and no new example may carry it")\n', '            raise ValueError("a retired class")\n', 'answer file: the error does not name the class')
add(A, '            number_of[label] = len(number_of)\n', '            number_of[label] = len(number_of) - len(retired)\n', 'answer file: the retired classes are not counted for the next number')
add(A, '''    print(f"the map: {json.dumps(number_of)}, retired: {', '.join(told)}")\n''', '''    print(f"the map: {json.dumps(number_of)}")\n''', 'answer file: the retired classes are not printed')
add(A, '    print(f"a class that is new after that, returns, gets the number {number_of[\'returns\']}")\n', '    print(f"a class that is new after that, returns, gets the number {len(number_of)}")\n', 'answer file: the size of the map as the number of the new class')
add(A, '    print(f"bug is retired: it keeps the number {number_of[\'bug\']}, "\n', '    print(f"bug is retired: it keeps the number {number_of[\'billing\']}, "\n', 'answer file: the number of another class as that of the retired one')

# ---- the practice file as shipped
ST = 'starter.py'
add(ST, '    del number_of[label]\n', '    del number_of[label]\n    number_of[label] = len(number_of) + 1\n', 'starter: as shipped the retired class comes back with a new number')
add(ST, '"a number that was given once stays taken")\n            sys.exit(1)', '"a number that was given once stays taken")\n            sys.exit(0)', 'starter: the failed check as shipped exits with 0')
add(ST, '"a number that was given once stays taken")', '"a number stays taken")', 'starter: a shorter message')
add(ST, '        if number in holder:\n', '        if number in holder and number == 0:\n', 'starter: the first check sees only two classes with the number nothing')
add(ST, '    if last["returns"] == NUMBER_OF["account"]:\n', '    if last["returns"] < NUMBER_OF["account"]:\n', 'starter: the second check lets a number pass that is given again')
add(ST, '        if number_of.get(label) != number:\n', '        if label in number_of and number_of[label] != number:\n', 'starter: the third check lets a map pass from which a class is gone')
add(ST, '    if given is not None:\n', '    if given is not None and given[0] > 9:\n', 'starter: the fourth check lets a ticket of a retired class pass')
add(ST, '    retire(last, gone, "account")\n', '    retire(last, gone, "billing")\n', 'starter: the second check retires a class that does not have the highest number')

out = pathlib.Path(sys.argv[1])
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
