"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/mix-old-examples-into-the-new-fine-tuning-set/python/src/old_and_new')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    assert all(one["what"] != what for one in M), what
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
# ---- the data
add(S, '    ("refund please", 1),\n    ("parcel is late", 0),\n    ("card charged twice", 1),', '    ("refund please", 0),\n    ("parcel is late", 0),\n    ("card charged twice", 1),', 'data: an old ticket with the word refund is about shipping')
add(S, '    ("go refund parcel please", 0),', '    ("go parcel please", 0),', 'data: the last new ticket has no refund in it')
add(S, '    ("go invoice missing", 1),', '    ("go invoice missing", 0),', 'data: a new ticket about an invoice is about shipping')
add(S, 'ROUNDS = 20\n', 'ROUNDS = 10\n', 'data: half the rounds')
add(S, 'RATE = 0.2\n', 'RATE = 0.1\n', 'data: half the rate')
add(S, 'EVERY = 2\n', 'EVERY = 3\n', 'data: an old ticket after every three new ones')

# ---- the score
C = '    total = weights.get("", 0.0)\n    for word in text.split():\n        total += weights.get(word, 0.0)\n    return total\n'
add(S, C, C.replace('total = weights.get("", 0.0)', 'total = 0.0'), 'score: the weight of every ticket is left out')
add(S, C, C.replace('total += weights.get(word, 0.0)', 'total += weights.get(word, 1.0)'), 'score: a word that the model has not seen weighs 1')
add(S, C, C.replace('total += weights.get(word, 0.0)', 'total = weights.get(word, 0.0)'), 'score: only the last word counts')
add(S, C, C.replace('for word in text.split():', 'for word in set(text.split()):'), 'score: a word that stands twice counts once')
add(S, C, C.replace('for word in text.split():', 'for word in text.split(" "):'), 'score: two blanks make an empty word, which has the weight of every ticket')
add(S, C, C.replace('for word in text.split():', 'for word in text.split()[1:]:'), 'score: the first word of a ticket is not read')
add(S, C, C.replace('total += weights.get(word, 0.0)', 'total += abs(weights.get(word, 0.0))'), 'score: every weight counts as one over 0')

# ---- training
T = ('    weights = dict(weights)\n    for _ in range(rounds):\n        for text, label in examples:\n            off = label - 1 / (1 + math.exp(-score(weights, text)))\n            for word in [""] + text.split():\n'
     '                weights[word] = weights.get(word, 0.0) + rate * off\n    return weights\n')
add(S, T, T.replace('    weights = dict(weights)\n', ''), 'trained: the weights that were given are changed')
add(S, T, T.replace('off = label - 1 / (1 + math.exp(-score(weights, text)))', 'off = label - score(weights, text)'), 'trained: the score is taken for a probability')
add(S, T, T.replace('off = label - 1 / (1 + math.exp(-score(weights, text)))', 'off = 1 / (1 + math.exp(-score(weights, text))) - label'), 'trained: the weights move away from the label')
add(S, T, T.replace('math.exp(-score(weights, text))', 'math.exp(score(weights, text))'), 'trained: a high score is taken for a low probability')
add(S, T, T.replace('+ rate * off', '+ off'), 'trained: the rate is not used')
add(S, T, T.replace('for word in [""] + text.split():', 'for word in text.split():'), 'trained: the weight of every ticket never moves')
add(S, T, T.replace('weights[word] = weights.get(word, 0.0) + rate * off', 'weights[word] = rate * off'), 'trained: a weight is what the last ticket made it')
add(S, T, T.replace('for _ in range(rounds):', 'for _ in range(1):'), 'trained: one round, however many are asked for')
add(S, T, T.replace('for text, label in examples:', 'for text, label in reversed(examples):'), 'trained: the examples are taken from the last to the first')
add(S, T, T.replace('for word in [""] + text.split():', 'for word in [""] + sorted(set(text.split())):'), 'trained: a word that stands twice moves once')
add(S, T, T.replace('off = label - 1 / (1 + math.exp(-score(weights, text)))', 'off = label - 0.5'), 'trained: the model is taken to say one half for every ticket')
add(S, T, T.replace('for _ in range(rounds):', 'for _ in range(rounds + 1):'), 'trained: one round too many')

# ---- what is misread
R = '        if (score(weights, text) > 0) != (label == 1):\n            texts.append(text)\n    return texts\n'
add(S, R, R.replace('> 0) != (label == 1)', '>= 0) != (label == 1)'), 'misread: a score of exactly 0 is read as billing')
add(S, R, R.replace('> 0) != (label == 1)', '> 0) == (label == 1)'), 'misread: the tickets that are read rightly')
add(S, R, R.replace('(label == 1)', '(label == 0)'), 'misread: the two kinds are swapped')
add(S, R, R.replace('texts.append(text)', 'texts.append(label)'), 'misread: the kinds of the tickets, not their texts')
add(S, R, R.replace('> 0) != (label == 1)', '> 0.5) != (label == 1)'), 'misread: a ticket is billing only over one half')
add(S, R, R.replace('            texts.append(text)\n', '            texts = [text]\n'), 'misread: only the last misread ticket is kept')

# ---- the mix
X = '    examples = []\n    for place, example in enumerate(new, start=1):\n        examples.append(example)\n        if place % every == 0:\n            examples.append(old[(place // every - 1) % len(old)])\n    return examples\n'
add(S, X, X.replace('enumerate(new, start=1)', 'enumerate(new)'), 'mixed: the new examples are counted from 0')
add(S, X, X.replace('if place % every == 0:', 'if place % every == 1:'), 'mixed: an old example comes one new example too early')
add(S, X, X.replace('(place // every - 1) % len(old)', '(place // every) % len(old)'), 'mixed: the old examples are taken from the second')
add(S, X, X.replace('old[(place // every - 1) % len(old)]', 'old[place // every - 1]'), 'mixed: after the last old example comes none')
add(S, X, X.replace('old[(place // every - 1) % len(old)]', 'old[0]'), 'mixed: the first old example every time')
add(S, X, X.replace('        examples.append(example)\n        if place % every == 0:\n            examples.append(old[(place // every - 1) % len(old)])\n',
                    '        if place % every == 0:\n            examples.append(old[(place // every - 1) % len(old)])\n        examples.append(example)\n'), 'mixed: an old example comes before the new one that it should follow')
add(S, X, X.replace('old[(place // every - 1) % len(old)]', 'old[(place - 1) % len(old)]'), 'mixed: the old example at the place of the new one')
add(S, X, X.replace('            examples.append(old[', '            examples.insert(0, old['), 'mixed: the old examples are put at the front')
add(S, X, X.replace('old[(place // every - 1) % len(old)]', 'old[-(place // every)]'), 'mixed: the old examples are taken from the last')
add(S, 'def mixed(new, old, every=EVERY):', 'def mixed(new, old, every=1):', 'mixed: an old example after every new one when nothing is asked')

# ---- the table and what the file prints
add(S, '    old = len(OLD) - len(misread(weights, OLD))\n', '    old = len(misread(weights, OLD))\n', 'output: the old tickets that are misread are printed as those that are read')
add(S, '    new = len(NEW) - len(misread(weights, NEW))\n', '    new = len(NEW) - len(misread(weights, OLD))\n', 'output: the new tickets are counted with the old ones that are misread')
add(S, 'f"{name:<28}{old:>4} of {len(OLD)}{new:>7} of {len(NEW)}"', 'f"{name:<27}{old:>4} of {len(OLD)}{new:>7} of {len(NEW)}"', 'output: a narrower column for the name')
add(S, 'f"{name:<28}{old:>4} of {len(OLD)}{new:>7} of {len(NEW)}"', 'f"{name:<28}{old:>3} of {len(OLD)}{new:>7} of {len(NEW)}"', 'output: a narrower column for the old tickets')
add(S, "f\"{weights.get('refund', 0.0):>+18.2f}\")", "f\"{weights.get('refund', 0.0):>18.2f}\")", 'output: the weight without its sign')
add(S, "f\"{weights.get('refund', 0.0):>+18.2f}\")", "f\"{weights.get('refund', 0.0):>+18.1f}\")", 'output: the weight with one decimal')
add(S, "f\"{weights.get('refund', 0.0):>+18.2f}\")", "f\"{weights.get('parcel', 0.0):>+18.2f}\")", 'output: the weight of another word')
add(S, '    before = trained({}, OLD)\n', '    before = trained({}, OLD + NEW)\n', 'output: the first model has seen the new tickets too')
add(S, '    alone = trained(before, NEW)\n', '    alone = trained({}, NEW)\n', 'output: what shipped starts from nothing')
add(S, '    both = trained(before, mixed(NEW, OLD))\n', '    both = trained(before, NEW + OLD)\n', 'output: the rule puts all old tickets after the new ones')
add(S, '    both = trained(before, mixed(NEW, OLD))\n', '    both = trained(before, mixed(OLD, NEW))\n', 'output: the rule mixes new tickets into the old ones')
add(S, '    both = trained(before, mixed(NEW, OLD))\n', '    both = trained(alone, mixed(NEW, OLD))\n', 'output: the rule starts from what shipped')
add(S, "print(f\"as shipped the model misreads: {', '.join(misread(alone, OLD))}\")", "print(f\"as shipped the model misreads: {', '.join(misread(alone, NEW))}\")", 'output: the new tickets that what shipped misreads')
add(S, "print(f\"as shipped the model misreads: {', '.join(misread(alone, OLD))}\")", "print(f\"as shipped the model misreads: {' and '.join(misread(alone, OLD))}\")", 'output: the misread tickets with and between them')
add(S, 'print(f"with the rule a round has {len(mixed(NEW, OLD))} examples, not {len(NEW)}: "', 'print(f"with the rule a round has {len(NEW) + len(OLD)} examples, not {len(NEW)}: "', 'output: every old ticket is counted into a round')
add(S, 'f"an old ticket after every {EVERY} new ones")', 'f"an old ticket after every {len(NEW)} new ones")', 'output: the number of new tickets is printed as the step')
add(S, '    print(row("as shipped, the new alone", alone))\n', '    print(row("as shipped, the new alone", both))\n', 'output: the line of what shipped has the model of the rule')
add(S, '          "a model of words is trained on the old, and then on the new")\n    print()\n', '          "a model of words is trained on the old, and then on the new")\n', 'output: no empty line under the first')
add(S, "{'old right':>9}{'new right':>12}{'weight of refund':>18}", "{'old right':>9}{'new right':>11}{'weight of refund':>18}", 'output: a narrower heading')

# ---- the answer of the practice variation
P = 'practice_answer.py'
A = '            examples.append(old[(start + place // every - 1) % len(old)])\n'
add(P, A, '            examples.append(old[(place // every - 1) % len(old)])\n', 'answer file: the start is not used')
add(P, A, '            examples.append(old[(start + place // every) % len(old)])\n', 'answer file: one old ticket too late')
add(P, A, '            examples.append(old[start + place // every - 1])\n', 'answer file: after the last old ticket comes none')
add(P, A, '            examples.append(old[(start * every + place // every - 1) % len(old)])\n', 'answer file: the start is counted in new tickets')
add(P, A, '            examples.append(old[(place // every - 1 - start) % len(old)])\n', 'answer file: the start goes backward')
add(P, A, '            examples.append(old[min(start + place // every - 1, len(old) - 1)])\n', 'answer file: the last old ticket again and again')
add(P, 'def mixed(new, old, every=EVERY, start=0):', 'def mixed(new, old, every=EVERY, start=1):', 'answer file: a start of 1 when none is given')
U = '    taken = len(new) // every\n    for number in range(rounds):\n        weights = trained(weights, mixed(new, old, every, number * taken), 1, rate)\n    return weights\n'
add(P, U, U.replace('taken = len(new) // every', 'taken = len(new)'), 'answer file: a round is taken to use as many old tickets as it has new ones')
add(P, U, U.replace('number * taken), 1, rate)', 'number), 1, rate)'), 'answer file: a round begins one old ticket after the last round began')
add(P, U, U.replace('number * taken), 1, rate)', '0), 1, rate)'), 'answer file: every round begins at the first old ticket')
add(P, U, U.replace('number * taken), 1, rate)', 'number * taken), rounds, rate)'), 'answer file: every round is as many rounds as were asked for')
add(P, U, U.replace('        weights = trained(', '        trained('), 'answer file: what a round learned is thrown away')
add(P, U, U.replace('number * taken), 1, rate)', 'number * taken), 1)'), 'answer file: the rate that was asked for is not handed on')
add(P, U, U.replace('for number in range(rounds):', 'for number in range(1, rounds):'), 'answer file: one round fewer, and the first old tickets are passed over')
add(P, '            found.append(old.index(example) + 1)\n', '            found.append(old.index(example))\n', 'answer file: the old tickets are numbered from 0')
add(P, '        if example in old:\n            found.append', '        if example not in old:\n            found.append', 'answer file: the new tickets are looked up among the old ones')
add(P, '    return ", ".join(parts)\n', '    return " ".join(parts)\n', 'answer file: the numbers without commas')
add(P, '    ("payment is late", 1),\n', '', 'answer file: one old ticket fewer')
add(P, '    ("where is my receipt", 1),', '    ("where is my receipt", 0),', 'answer file: the ticket about a receipt is about shipping')
add(P, 'ROUNDS = 20\n', 'ROUNDS = 2\n', 'answer file: two rounds')
add(P, 'EVERY = 2\n', 'EVERY = 3\n', 'answer file: an old ticket after every three new ones')
add(P, '        print(f"  round {number + 1} mixes in old tickets {listed(found)}")', '        print(f"  round {number} mixes in old tickets {listed(found)}")', 'answer file: the rounds are numbered from 0')
add(P, '    for number in range(4):\n', '    for number in range(3):\n', 'answer file: three rounds are shown')
add(P, '    model = tuned(trained({}, OLD), NEW, OLD)\n', '    model = tuned({}, NEW, OLD)\n', 'answer file: the model has not been trained on the old tickets')
add(P, '        total += weights.get(word, 0.0)\n', '        total += weights.get(word, 1.0)\n', 'answer file: a word that the model has not seen weighs 1')
add(P, '            for word in [""] + text.split():\n', '            for word in text.split():\n', 'answer file: the weight of every ticket never moves')
add(P, '        if (score(weights, text) > 0) != (label == 1):\n', '        if (score(weights, text) > 0) == (label == 1):\n', 'answer file: the tickets that are read rightly are given as misread')
add(P, '    weights = dict(weights)\n', '', 'answer file: the weights that were given are changed')

# ---- the practice file as shipped
ST = 'starter.py'
B = '            examples.append(old[(place // every - 1) % len(old)])\n    return examples\n\n\ndef tuned'
add(ST, B, B.replace('old[(place // every - 1) % len(old)]', 'old[(start + place // every - 1) % len(old)]'), 'starter: as shipped the start is used')
add(ST, B, B.replace('old[(place // every - 1) % len(old)]', 'old[0]'), 'starter: as shipped the first old ticket every time')
add(ST, 'they are 4, 5, 6, since three were taken before")\n        sys.exit(1)', 'they are 4, 5, 6, since three were taken before")\n        sys.exit(0)', 'starter: the failed check as shipped exits with 0')
add(ST, '"they are 4, 5, 6, since three were taken before")', '"they are 4, 5, 6")', 'starter: a shorter message')
add(ST, '    if found != [1, 2, 3] or len(plain) != 9:\n', '    if len(plain) != 9:\n', 'starter: the first check lets other old tickets pass')
add(ST, '    if kept != NEW or len(later) != 9 or later[2] in NEW or later[5] in NEW or later[8] in NEW:\n', '    if len(later) != 9:\n', 'starter: the second check counts the examples and nothing else')
add(ST, '    if found != [4, 5, 6]:\n', '    if len(found) != 3:\n', 'starter: the third check lets any three old tickets pass')
add(ST, '    if found != [12, 1, 2]:\n', '    if len(found) != 3:\n', 'starter: the fourth check lets any three old tickets pass')
add(ST, '    except IndexError:\n', '    except KeyError:\n', 'starter: a look past the last old ticket is not caught')
add(ST, '        around = mixed(NEW, OLD, EVERY, 11)\n', '        around = mixed(NEW, OLD, EVERY, 9)\n', 'starter: the fourth check stops at the last old ticket')
add(ST, '        later = mixed(NEW, OLD, EVERY, 3)\n', '        later = mixed(NEW, OLD, EVERY, 0)\n', 'starter: the second and third checks ask without a start')

out = pathlib.Path(sys.argv[1])
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
