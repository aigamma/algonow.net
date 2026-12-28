"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/keep-what-the-teacher-could-not-place/python/src/other_class')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    assert all(one["what"] != what for one in M), what
    M.append({"file": file, "old": old, "new": new, "what": what})

S, P, ST = 'solution.py', 'practice_answer.py', 'starter.py'
PLACED = '    if answer in queues:\n        return answer\n    return OTHER\n'
TRAINED = ('    seen = {}\n    counts = {}\n    for text, label in rows:\n        seen[label] = seen.get(label, 0) + 1\n        words = counts.setdefault(label, {})\n        for word in text.split():\n            words[word] = words.get(word, 0) + 1\n'
           '    return seen, counts\n')
SCORES = ('    seen, counts = model\n    known = set()\n    for words in counts.values():\n        known.update(words)\n    found = {}\n    for label, words in counts.items():\n        score = math.log(seen[label] / sum(seen.values()))\n'
          '        for word in text.split():\n            share = (words.get(word, 0) + 1) / (sum(words.values()) + len(known))\n            score += math.log(share)\n        found[label] = score\n    return found\n')
LABEL = '    found = scores(model, text)\n    return max(found, key=found.get)\n'

def part(file, block, piece, other, what):
    assert piece in block, what
    add(file, block, block.replace(piece, other), what)

# ---- the data of the worked example
add(S, '    ("refund the charge", "billing"),\n    ("parcel is late", "shipping"),', '    ("refund the charge", "shipping"),\n    ("parcel is late", "shipping"),', 'data: a row about a refund is labeled shipping')
add(S, '    ("apply for the job", "none"),', '    ("apply for the job", "billing"),', 'data: the teacher names a queue for the job')
add(S, '    ("we sell software to shops", "none of these"),', '    ("we sell parcel to shops", "none of these"),', 'data: a ticket of no queue has the word parcel')
add(S, 'QUEUES = ["billing", "shipping"]\nOTHER = "other"\nANSWERS = [\n    ("refund my order", "billing"),\n    ("card charged twice", "billing"),\n    ("invoice is wrong", "billing"),', 'QUEUES = ["shipping", "billing"]\nOTHER = "other"\nANSWERS = [\n    ("refund my order", "billing"),\n    ("card charged twice", "billing"),\n    ("invoice is wrong", "billing"),', 'data: the queues in the other order')
add(S, 'OTHER = "other"\nANSWERS = [\n    ("refund my order", "billing"),\n    ("card charged twice", "billing"),\n    ("invoice is wrong", "billing"),', 'OTHER = "none"\nANSWERS = [\n    ("refund my order", "billing"),\n    ("card charged twice", "billing"),\n    ("invoice is wrong", "billing"),', 'data: the label for what could not be placed is none')
add(S, 'TICKETS = ["is my invoice wrong", "the parcel is still not here", "do you have a job for me",\n           "an agency for software"]\n\n\ndef placed(answer, queues=QUEUES):\n    """The label of a row: the answer', 'TICKETS = ["is my invoice wrong", "the parcel is still not here", "do you have a job",\n           "an agency for software"]\n\n\ndef placed(answer, queues=QUEUES):\n    """The label of a row: the answer', 'data: a shorter ticket about a job')

# ---- placed
part(S, PLACED, 'if answer in queues:', 'if answer.lower() in queues:', 'placed: a name with a capital is taken for a queue')
part(S, PLACED, 'if answer in queues:', 'if answer not in queues:', 'placed: what is no queue is kept, and a queue is not')
part(S, PLACED, 'if answer in queues:', 'if answer in QUEUES:', 'placed: the queues that were given are not used')
part(S, PLACED, 'if answer in queues:', 'if answer.strip() in queues:', 'placed: a name with blanks around it is taken for a queue')
part(S, PLACED, '    return OTHER\n', '    return answer\n', 'placed: every answer is a label of its own')
part(S, PLACED, '        return answer\n', '        return OTHER\n', 'placed: every row gets the one label')
part(S, PLACED, '    return OTHER\n', '    return queues[0]\n', 'placed: what could not be placed goes to the first queue')
add(S, 'def placed(answer, queues=QUEUES):\n    """The label of a row: the answer of the teacher', 'def placed(answer, queues=()):\n    """The label of a row: the answer of the teacher', 'placed: without a list of queues nothing is a queue')

# ---- trained
part(S, TRAINED, 'seen[label] = seen.get(label, 0) + 1', 'seen[label] = 1', 'trained: every label has one row')
part(S, TRAINED, 'seen[label] = seen.get(label, 0) + 1', 'seen[label] = seen.get(label, 1) + 1', 'trained: the rows of a label are counted from 2')
part(S, TRAINED, 'words = counts.setdefault(label, {})', 'words = counts.get(label, {})', 'trained: the words of a label are not kept')
part(S, TRAINED, 'words = counts.setdefault(label, {})', 'words = counts.setdefault("", {})', 'trained: the words of every label are counted together')
part(S, TRAINED, 'for word in text.split():', 'for word in set(text.split()):', 'trained: a word that stands twice in a row counts once')
part(S, TRAINED, 'for word in text.split():', 'for word in text.lower().split():', 'trained: capitals are made small')
part(S, TRAINED, 'for word in text.split():', 'for word in text.split()[1:]:', 'trained: the first word of a row is not counted')
part(S, TRAINED, 'words[word] = words.get(word, 0) + 1', 'words[word] = 1', 'trained: every word is counted once for its label')
part(S, TRAINED, 'words[word] = words.get(word, 0) + 1', 'words[word] = words.get(word, 0) + 2', 'trained: every word counts twice')
part(S, TRAINED, 'return seen, counts', 'return counts, seen', 'trained: the two parts of a student are swapped')

# ---- scores and label_of
part(S, SCORES, '        known.update(words)\n', '        known = set(words)\n', 'scores: only the words of the last label are known')
part(S, SCORES, '        known.update(words)\n', '        known.update(words.values())\n', 'scores: the counts are taken for the known words')
part(S, SCORES, 'math.log(seen[label] / sum(seen.values()))', 'math.log(1 / len(seen))', 'scores: before the words every label is as likely as another')
part(S, SCORES, 'score = math.log(seen[label] / sum(seen.values()))', 'score = 0.0', 'scores: how many rows a label has does not count')
part(S, SCORES, 'math.log(seen[label] / sum(seen.values()))', 'math.log(seen[label] / len(seen))', 'scores: the rows of a label are divided by the number of labels')
part(S, SCORES, '(words.get(word, 0) + 1)', '(words.get(word, 0) + 2)', 'scores: two are added to every count')
part(S, SCORES, '(words.get(word, 0) + 1)', 'words.get(word, 1)', 'scores: one is added only for a word that the label does not have')
part(S, SCORES, '(sum(words.values()) + len(known))', '(sum(words.values()) + len(words))', 'scores: only the words of the label itself are added below the line')
part(S, SCORES, '(sum(words.values()) + len(known))', '(sum(words.values()) + 1)', 'scores: one is added below the line')
part(S, SCORES, '(sum(words.values()) + len(known))', '(len(words) + len(known))', 'scores: the different words of a label are counted and not all of them')
part(S, SCORES, 'score += math.log(share)', 'score = math.log(share)', 'scores: only the last word counts')
part(S, SCORES, 'score += math.log(share)', 'score -= math.log(share)', 'scores: a likely word makes a label less likely')
part(S, SCORES, 'score += math.log(share)', 'score += share', 'scores: the shares are added and not their logarithms')
part(S, SCORES, 'for word in text.split():', 'for word in set(text.split()):', 'scores: a word that stands twice in a ticket counts once')
part(S, SCORES, 'for word in text.split():', 'for word in text.split()[:-1]:', 'scores: the last word of a ticket is not read')
part(S, SCORES, 'found[label] = score', 'found[label] = -score', 'scores: the sign is turned')
part(S, SCORES, 'for label, words in counts.items():', 'for label, words in sorted(counts.items()):', 'scores: the labels in the order of the alphabet')
part(S, LABEL, 'max(found, key=found.get)', 'min(found, key=found.get)', 'label_of: the least likely label')
part(S, LABEL, 'max(found, key=found.get)', 'max(found)', 'label_of: the last label of the alphabet')
part(S, LABEL, 'max(found, key=found.get)', 'sorted(found, key=found.get)[-1]', 'label_of: the last of two labels that tie')
part(S, LABEL, 'max(found, key=found.get)', 'list(found)[0]', 'label_of: the label that came first')

# ---- the demonstration
add(S, '        if answer in QUEUES:\n            kept.append((text, answer))\n', '        if answer in QUEUES or answer == "none":\n            kept.append((text, answer))\n', 'output: as shipped a row with the answer none is kept')
add(S, '        rows.append((text, placed(answer)))\n    shipped', '        rows.append((text, answer))\n    shipped', 'output: with the rule the rows keep the answers as they came')
add(S, '    shipped = trained(kept)\n', '    shipped = trained(rows)\n', 'output: as shipped the student is trained on every row')
add(S, '    student = trained(rows)\n', '    student = trained(kept)\n', 'output: with the rule the student is trained on the rows that were kept')
add(S, 'f"{len(ANSWERS)} answers of the teacher: {len(kept)} name a queue, "', 'f"{len(ANSWERS)} answers of the teacher: {len(rows)} name a queue, "', 'output: every answer is said to name a queue')
add(S, 'f"and {len(unplaced)} do not: {\', \'.join(unplaced)}")', 'f"and {len(unplaced)} do not: {\' \'.join(unplaced)}")', 'output: the answers that name no queue without commas')
add(S, 'f"and {len(unplaced)} do not: {\', \'.join(unplaced)}")', 'f"and {len(unplaced)} do not: {\', \'.join(sorted(unplaced))}")', 'output: the answers that name no queue in the order of the alphabet')
add(S, "{'ticket':<30}{'as shipped':<12}with the rule", "{'ticket':<28}{'as shipped':<12}with the rule", 'output: a narrower column in the head')
add(S, '{text:<30}{label_of(shipped, text):<12}{label_of(student, text)}', '{text:<30}{label_of(shipped, text):<10}{label_of(student, text)}', 'output: a narrower column for what shipped')
add(S, '{text:<30}{label_of(shipped, text):<12}{label_of(student, text)}', '{text:<30}{label_of(student, text):<12}{label_of(shipped, text)}', 'output: the two columns are swapped')
add(S, '{text:<30}{label_of(shipped, text):<12}{label_of(student, text)}', '{text:<30}{label_of(shipped, text):<12}{label_of(shipped, text)}', 'output: the rule is printed as what shipped')
add(S, 'f"as shipped the student saw {len(kept)} rows and has {len(shipped[0])} answers: "', 'f"as shipped the student saw {len(rows)} rows and has {len(shipped[0])} answers: "', 'output: as shipped the student is said to have seen every row')
add(S, 'f"as shipped the student saw {len(kept)} rows and has {len(shipped[0])} answers: "', 'f"as shipped the student saw {len(kept)} rows and has {len(student[0])} answers: "', 'output: as shipped the student is said to have three answers')
add(S, 'f"with the rule it saw {len(rows)} rows and has {len(student[0])}: "', 'f"with the rule it saw {len(kept)} rows and has {len(student[0])}: "', 'output: with the rule the student is said to have seen seven rows')
add(S, '"what the teacher could not place goes to a person")', '"what the teacher could not place goes to a queue")', 'output: another last line')
add(S, '    print("OK")\n', '    print("ok")\n', 'output: OK in small letters')

# ---- the answer of the practice variation
ANSWER = '    name = answer.strip().lower().strip(".")\n    if name in queues:\n        return name\n    return OTHER\n'
part(P, ANSWER, 'answer.strip().lower().strip(".")', 'answer.strip().lower()', 'answer file: a full stop after the name is not read')
part(P, ANSWER, 'answer.strip().lower().strip(".")', 'answer.lower().strip(".")', 'answer file: blanks around the name are not read')
part(P, ANSWER, 'answer.strip().lower().strip(".")', 'answer.strip().strip(".")', 'answer file: capitals are not read')
part(P, ANSWER, 'answer.strip().lower().strip(".")', 'answer.strip(".").lower().strip()', 'answer file: the full stops are taken off before the blanks')
part(P, ANSWER, 'answer.strip().lower().strip(".")', 'answer.strip().lower().rstrip(".")', 'answer file: a full stop before the name is not read')
part(P, ANSWER, 'answer.strip().lower().strip(".")', 'answer.strip().lower().strip(". ")', 'answer file: a blank inside the full stops is read')
part(P, ANSWER, 'answer.strip().lower().strip(".")', 'answer.strip().lower().strip(".!")', 'answer file: an exclamation mark is read as a full stop')
part(P, ANSWER, 'answer.strip().lower().strip(".")', 'answer.lower().split()[0].strip(".") if answer.split() else ""', 'answer file: the first word of an answer is read as its name')
part(P, ANSWER, '        return name\n', '        return answer\n', 'answer file: the answer is given back as it came')
part(P, ANSWER, 'if name in queues:', 'if name in QUEUES:', 'answer file: the queues that were given are not used')
part(P, ANSWER, '    return OTHER\n', '    return name\n', 'answer file: every answer is a label of its own')
add(P, '    ("card charged twice", " Billing"),', '    ("card charged twice", "billing"),', 'answer file: the second answer is tidy')
add(P, '    ("refund for a late parcel", "billing or shipping"),', '    ("refund for a late parcel", "billing"),', 'answer file: the answer with two queues names one')
add(P, 'TICKETS = ["is my invoice wrong", "the parcel is still not here", "do you have a job for me",\n           "an agency for software"]\n\n\n# --- answer begins ---', 'TICKETS = ["is my invoice wrong", "the parcel is not here", "do you have a job for me",\n           "an agency for software"]\n\n\n# --- answer begins ---', 'answer file: a shorter ticket about a parcel')
part(P, TRAINED, 'words[word] = words.get(word, 0) + 1', 'words[word] = 1', 'answer file: every word is counted once for its label')
part(P, TRAINED, 'seen[label] = seen.get(label, 0) + 1', 'seen[label] = 1', 'answer file: every label has one row')
part(P, SCORES, '(words.get(word, 0) + 1)', '(words.get(word, 0) + 2)', 'answer file: two are added to every count')
part(P, SCORES, '(sum(words.values()) + len(known))', '(sum(words.values()) + len(words))', 'answer file: only the words of the label itself are added below the line')
part(P, SCORES, 'math.log(seen[label] / sum(seen.values()))', 'math.log(1 / len(seen))', 'answer file: before the words every label is as likely as another')
part(P, LABEL, 'max(found, key=found.get)', 'min(found, key=found.get)', 'answer file: the least likely label')
add(P, '        rows.append((text, placed(answer)))\n    student', '        rows.append((text, answer))\n    student', 'answer file: the rows keep the answers as they came')
add(P, "f\"{len(ANSWERS)} answers of the teacher: billing {seen.get('billing', 0)}, \"", "f\"{len(ANSWERS)} answers of the teacher: billing {seen.get('shipping', 0)}, \"", 'answer file: the rows of shipping are printed for billing')
add(P, "f\"shipping {seen.get('shipping', 0)}, and other {seen.get(OTHER, 0)}\")", "f\"shipping {seen.get('shipping', 0)}, and other {len(seen)}\")", 'answer file: the count of labels is printed for other')
add(P, '        print(f"{text:<30}{label_of(student, text)}")', '        print(f"{text:<28}{label_of(student, text)}")', 'answer file: a narrower column for the tickets')

# ---- the practice file as shipped
part(ST, PLACED, 'if answer in queues:\n        return answer', 'name = answer.strip().lower().strip(".")\n    if name in queues:\n        return name', 'starter: as shipped the untidy forms are read')
part(ST, PLACED, 'if answer in queues:', 'if answer.strip() in queues:', 'starter: as shipped a name with blanks around it is a queue')
part(ST, PLACED, '    return OTHER\n', '    return answer\n', 'starter: as shipped every answer is a label of its own')
add(ST, '    if placed(" Billing") == OTHER:\n', '    if placed("billing") == OTHER:\n', 'starter: the first check asks about the tidy name')
add(ST, '"with a capital and a blank before it")\n        sys.exit(1)', '"with a capital and a blank before it")\n        sys.exit(0)', 'starter: the failed check as shipped exits with 0')
add(ST, '"with a capital and a blank before it")', '"with a capital")', 'starter: a shorter first message')
add(ST, '    for answer in [" Billing", "BILLING", "shipping"]:\n', '    for answer in ["shipping"]:\n', 'starter: the second check asks about a tidy name only')
add(ST, '        if placed(answer) not in QUEUES:\n', '        if placed(answer) == OTHER:\n', 'starter: the second check lets any label but other pass')
add(ST, 'print(f"NOT OK: placed({answer!r}) gives {placed(answer)!r}; the label of a queue "', 'print(f"NOT OK: placed({answer!r}) gives {answer!r}; the label of a queue "', 'starter: the second message shows the answer for the label')
add(ST, '    for answer in ["billing.", "Shipping.\\n"]:\n', '    for answer in ["billing."]:\n', 'starter: the third check does not ask about a line end')
add(ST, '    for answer in ["billing.", "Shipping.\\n"]:\n        if placed(answer) == OTHER:\n', '    for answer in ["billing.", "Shipping.\\n"]:\n        if placed(answer) != OTHER:\n', 'starter: the third check is turned around')
add(ST, '"the name does not make it another answer")\n            sys.exit(1)', '"the name does not make it another answer")\n            sys.exit(2)', 'starter: the third check exits with 2')
add(ST, '    if placed("billing or shipping") != OTHER:\n', '    if placed("billing or shipping") == "shipping":\n', 'starter: the fourth check lets billing pass for two queues')
add(ST, '"an answer that names two queues places the ticket in none")', '"an answer that names two queues is no answer")', 'starter: another fourth message')
add(ST, '    ("track my parcel", "Shipping.\\n"),', '    ("track my parcel", "shipping"),', 'starter: an answer of the practice file is tidy')
add(ST, "f\"shipping {seen.get('shipping', 0)}, and other {seen.get(OTHER, 0)}\")", "f\"shipping {seen.get('shipping', 0)} and other {seen.get(OTHER, 0)}\")", 'starter: the line of counts has one comma fewer')
part(ST, LABEL, 'max(found, key=found.get)', 'min(found, key=found.get)', 'starter: the least likely label')
part(ST, SCORES, 'score += math.log(share)', 'score = math.log(share)', 'starter: only the last word counts')

out = pathlib.Path(sys.argv[1])
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
