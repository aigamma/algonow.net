"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/keep-the-class-names-with-a-soft-label/python/src/class_names')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    assert all(one["what"] != what for one in M), what
    M.append({"file": file, "old": old, "new": new, "what": what})

S, P, ST = 'solution.py', 'practice_answer.py', 'starter.py'
PLACE = ('    paired = dict(zip(classes, row["shares"]))\n    target = []\n    for name in classes:\n        target.append(paired.get(name, 0.0))\n    return target\n')
NAME = ('    said = {}\n    for name, share in zip(row["classes"], row["shares"], strict=True):\n        if name not in classes:\n            raise ValueError(f"the row names the class {name}, which the training code lacks")\n'
        '        if name in said:\n            raise ValueError(f"the row names the class {name} twice")\n        said[name] = share\n    target = []\n    for name in classes:\n        target.append(said.get(name, 0.0))\n    return target\n')
ANSWER = NAME.replace('strict=True):\n', 'strict=True):\n        name = RENAMED.get(name, name)\n')
TOP = '    place = shares.index(max(shares))\n    return classes[place], shares[place]\n'

def part(file, block, piece, other, what):
    assert block.count(piece) == 1, (what, block.count(piece))
    add(file, block, block.replace(piece, other), what)

# ---- the data of the worked example
add(S, 'CLASSES = ["account", "billing", "other", "returns", "shipping"] ', 'CLASSES = ["account", "billing", "other", "shipping", "returns"] ', 'data: the new class stands at the end of the list of the training code')
add(S, 'CLASSES = ["account", "billing", "other", "returns", "shipping"] ', 'CLASSES = ["account", "billing", "other", "shipping"] ', 'data: the training code has no class returns')
add(S, '''    {"text": "where is my parcel",\n     "classes": ["account", "billing", "other", "shipping"],\n     "shares": [0.02, 0.03, 0.05, 0.90]},''', '''    {"text": "where is my parcel",\n     "classes": ["account", "billing", "other", "shipping"],\n     "shares": [0.02, 0.03, 0.15, 0.80]},''',
    'data: the teacher is less sure of the parcel')
add(S, '''    {"text": "where is my parcel",\n     "classes": ["account", "billing", "other", "shipping"],''', '''    {"text": "where is my parcel",\n     "classes": ["account", "billing", "shipping", "other"],''', 'data: the parcel row has its last two names swapped')
add(S, '''    {"text": "I was charged twice",\n     "classes": ["account", "billing", "other", "shipping"],\n     "shares": [0.04, 0.90, 0.04, 0.02]},''', '''    {"text": "I was charged twice",\n     "classes": ["account", "billing", "other", "shipping"],\n     "shares": [0.04, 0.02, 0.04, 0.90]},''',
    'data: the row about the charge is about shipping')
add(S, '''     "classes": ["account", "billing", "other", "returns", "shipping"],\n     "shares": [0.02, 0.03, 0.05, 0.80, 0.10]},''', '''     "classes": ["account", "billing", "other", "returns", "shipping"],\n     "shares": [0.02, 0.03, 0.05, 0.10, 0.80]},''', 'data: the shoes row is about shipping')
add(S, '''     "classes": ["shipping", "account", "returns", "other", "billing"],''', '''     "classes": ["account", "billing", "other", "returns", "shipping"],''', 'data: the login row is in the order of the training code')
add(S, '''     "shares": [0.02, 0.85, 0.01, 0.08, 0.04]},''', '''     "shares": [0.02, 0.04, 0.01, 0.08, 0.85]},''', 'data: the login row gives its largest share to its last class')
add(S, '''    {"text": "I cannot log in",''', '''    {"text": "I can not log in",''', 'data: another text for the login row')

# ---- by_place
part(S, PLACE, 'dict(zip(classes, row["shares"]))', 'dict(zip(row["classes"], row["shares"]))', 'by_place: the shares are paired with the names of the row')
part(S, PLACE, 'dict(zip(classes, row["shares"]))', 'dict(zip(classes, row["shares"], strict=True))', 'by_place: a row with a share fewer than the training code has classes is refused')
part(S, PLACE, 'dict(zip(classes, row["shares"]))', 'dict(zip(reversed(classes), row["shares"]))', 'by_place: the shares are paired from the last class on')
part(S, PLACE, 'paired.get(name, 0.0)', 'paired[name]', 'by_place: a class past the last share stops the file')
part(S, PLACE, 'paired.get(name, 0.0)', 'paired.get(name, 1.0)', 'by_place: a class past the last share gets all')
part(S, PLACE, '    for name in classes:\n        target.append', '    for name in paired:\n        target.append', 'by_place: a class past the last share is left out of the target')
part(S, PLACE, 'target.append(paired.get(name, 0.0))', 'target.insert(0, paired.get(name, 0.0))', 'by_place: the target is turned around')
part(S, PLACE, '    return target\n', '    return row["shares"]\n', 'by_place: the list of the row itself is given back')

# ---- by_name
part(S, NAME, 'zip(row["classes"], row["shares"], strict=True)', 'zip(row["classes"], row["shares"])', 'by_name: a name or a share too many is cut off without a word')
part(S, NAME, 'zip(row["classes"], row["shares"], strict=True)', 'zip(classes, row["shares"], strict=True)', 'by_name: the names of the training code are taken for those of the row')
part(S, NAME, '        if name not in classes:\n            raise ValueError(f"the row names the class {name}, which the training code lacks")\n', '', 'by_name: a name that the training code lacks is dropped without a word')
part(S, NAME, 'if name not in classes:', 'if name in classes:', 'by_name: every class of the training code is refused')
part(S, NAME, 'raise ValueError(f"the row names the class {name}, which', 'raise KeyError(f"the row names the class {name}, which', 'by_name: a name that the training code lacks raises another error')
part(S, NAME, 'which the training code lacks")', 'which is unknown")', 'by_name: another message for a name that the training code lacks')
part(S, NAME, '        if name in said:\n            raise ValueError(f"the row names the class {name} twice")\n', '', 'by_name: of a name that the row has twice the last share is kept')
part(S, NAME, 'raise ValueError(f"the row names the class {name} twice")', 'raise KeyError(f"the row names the class {name} twice")', 'by_name: a name twice raises another error')
part(S, NAME, 'f"the row names the class {name} twice"', 'f"the class {name} is named twice"', 'by_name: another message for a name twice')
part(S, NAME, '        if name in said:\n            raise', '        if share in said:\n            raise', 'by_name: a share is looked for among the names')
part(S, NAME, 'said.get(name, 0.0)', 'said[name]', 'by_name: a class that the row does not have stops the file')
part(S, NAME, 'said.get(name, 0.0)', 'said.get(name, 1.0)', 'by_name: a class that the row does not have gets all')
part(S, NAME, '    for name in classes:\n        target.append(said.get(name, 0.0))', '    for name in said:\n        target.append(said.get(name, 0.0))', 'by_name: the target has the order of the row')
part(S, NAME, '    for name in classes:\n        target.append(said.get(name, 0.0))', '    for name in sorted(classes):\n        target.append(said.get(name, 0.0))', 'by_name: the target is in sorted order whatever the training code')
part(S, NAME, 'target.append(said.get(name, 0.0))', 'target.insert(0, said.get(name, 0.0))', 'by_name: the target is turned around')

# ---- top
part(S, TOP, 'shares.index(max(shares))', 'shares.index(min(shares))', 'top: the class with the smallest share')
part(S, TOP, 'shares.index(max(shares))', 'len(shares) - 1 - shares[::-1].index(max(shares))', 'top: of two equal shares the last is named')
part(S, TOP, 'return classes[place], shares[place]', 'return shares[place], classes[place]', 'top: the share stands before the class')
part(S, TOP, 'return classes[place], shares[place]', 'return [classes[place], shares[place]]', 'top: a list is given and not a pair')
part(S, TOP, 'return classes[place], shares[place]', 'return classes[min(place, len(classes) - 1)], shares[place]', 'top: a share without a class is given the last class')

# ---- what the worked example prints
add(S, '''f"{'text':<31}{'the teacher':<16}{'as shipped':<16}with the rule"''', '''f"{'text':<31}{'the teacher':<16}{'as shipped':<17}with the rule"''', 'print: the heading is a column out of line')
add(S, '        told = top(row["shares"], row["classes"])', '        told = top(row["shares"], CLASSES)', 'print: the teacher is read by place too')
add(S, '        old = top(by_place(row, CLASSES), CLASSES)', '        old = top(by_name(row, CLASSES), CLASSES)', 'print: the column as shipped is read by name')
add(S, '        new = top(by_name(row, CLASSES), CLASSES)', '        new = top(by_place(row, CLASSES), CLASSES)', 'print: the column of the rule is read by place')
add(S, '        if old[0] != told[0]:\n            misread.append', '        if old[0] == told[0]:\n            misread.append', 'print: the rows that are read right are listed as read wrong')
# (No entry looks for a name twice before a name that is no class: a name that is no class is refused the first time it comes, so the order of the two tests cannot be told.)
add(S, '        if old[0] != told[0]:\n            misread.append(row["text"])', '        misread.append(row["text"])', 'print: every row is listed as read wrong')
add(S, '''        print(f"  {text}")''', '''        print(f"{text}")''', 'print: the texts of the rows read wrong have no indent')
add(S, '            misread.append(row["text"])', '            misread.insert(0, row["text"])', 'print: the rows read wrong are listed from the last on')
add(S, '        fixed += new == told', '        fixed += new != told', 'print: the rows that the rule reads wrong are counted')
add(S, '        said = f"{told[0]} {told[1]:.2f}"', '        said = f"{told[0]} {told[1]:.1f}"', 'print: the share of the teacher has one place')
add(S, '        was = f"{old[0]} {old[1]:.2f}"', '        was = f"{old[1]:.2f} {old[0]}"', 'print: as shipped the share stands before the class')
add(S, '''{row['text']:<31}{said:<16}{was:<16}{new[0]} {new[1]:.2f}''', '''{row['text']:<31}{was:<16}{said:<16}{new[0]} {new[1]:.2f}''', 'print: the two first columns are swapped')
add(S, '''{row['text']:<31}{said:<16}{was:<16}{new[0]} {new[1]:.2f}''', '''{row['text']:>31}{said:<16}{was:<16}{new[0]} {new[1]:.2f}''', 'print: the text stands at the right of its column')
add(S, '        lowest = min(lowest, sum(by_place(row, CLASSES)))', '        lowest = min(lowest, max(by_place(row, CLASSES)))', 'print: the largest share is taken for the sum')
add(S, 'f"as shipped {len(misread)} of {len(ROWS)} rows teach', 'f"as shipped {len(ROWS)} of {len(misread)} rows teach', 'print: the two numbers of rows are swapped')
add(S, 'f"and no row adds up to less than {lowest:.2f}"', 'f"and no row adds up to less than {lowest:.1f}"', 'print: the lowest sum has one place')
add(S, 'f"with the rule {fixed} of {len(ROWS)} rows teach', 'f"with the rule {len(misread)} of {len(ROWS)} rows teach', 'print: the rows read wrong are told for the rule')
add(S, '    print()\n', '', 'print: no empty line after the table')
add(S, '    print("OK")', '    print("ok")', 'print: the last line is in small letters')

# ---- the practice answer
part(P, ANSWER, '        name = RENAMED.get(name, name)\n', '        name = RENAMED.get(name, "other")\n', 'answer: every name is read as other')
part(P, ANSWER, 'RENAMED.get(name, name)', 'RENAMED[name]', 'answer: a name that is not old stops the file')
part(P, ANSWER, '        name = RENAMED.get(name, name)\n        if name not in classes:\n            raise ValueError(f"the row names the class {name}, which the training code lacks")\n',
     '        if name not in classes and name not in RENAMED:\n            raise ValueError(f"the row names the class {name}, which the training code lacks")\n        name = RENAMED.get(name, name)\n', 'answer: an old name whose new name is no class goes through')
part(P, ANSWER, '        if name not in classes:\n            raise ValueError(f"the row names the class {name}, which the training code lacks")\n        if name in said:\n            raise ValueError(f"the row names the class {name} twice")\n        said[name] = share\n',
     '        if name not in classes:\n            raise ValueError(f"the row names the class {name}, which the training code lacks")\n        said[name] = share\n', 'answer: of a class under both its names one share is lost')
part(P, ANSWER, 'zip(row["classes"], row["shares"], strict=True)', 'zip(row["classes"], row["shares"])', 'answer: a name or a share too many is cut off without a word')
part(P, ANSWER, 'which the training code lacks")', 'which is unknown")', 'answer: another message for a name that the training code lacks')
part(P, ANSWER, 'f"the row names the class {name} twice"', 'f"the class {name} is named twice"', 'answer: another message for a name twice')
add(P, 'RENAMED = {"misc": "other"} ', 'RENAMED = {"misc": "account"} ', 'answer: misc is read as account')
add(P, 'RENAMED = {"misc": "other"} ', 'RENAMED = {} ', 'answer: no name is old')
add(P, '''     "classes": ["account", "billing", "misc", "shipping"],\n     "shares": [0.10, 0.05, 0.70, 0.15]},''', '''     "classes": ["account", "billing", "misc", "shipping"],\n     "shares": [0.10, 0.05, 0.15, 0.70]},''', 'answer: the row that says misc is about shipping')
add(P, '''     "classes": ["account", "billing", "misc", "shipping"],''', '''     "classes": ["account", "billing", "other", "shipping"],''', 'answer: no row says misc')
add(P, 'CLASSES = ["account", "billing", "other", "returns", "shipping"] ', 'CLASSES = ["account", "billing", "other", "shipping", "returns"] ', 'answer: the new class stands at the end of the list of the training code')
part(P, TOP, 'shares.index(max(shares))', 'shares.index(min(shares))', 'answer: the class with the smallest share')
part(P, TOP, 'return classes[place], shares[place]', 'return shares[place], classes[place]', 'answer: the share stands before the class')
add(P, '''    print(f"{'text':<31}with the rule")''', '''    print(f"{'text':<30}with the rule")''', 'answer: the heading is a column out of line')
add(P, '''        print(f"{row['text']:<31}{new[0]} {new[1]:.2f}")''', '''        print(f"{row['text']:<31}{new[0]} {new[1]:.1f}")''', 'answer: a share of the table has one place')
add(P, '    for row in ROWS:\n        new = top(by_name(row, CLASSES), CLASSES)', '    for row in ROWS[:4]:\n        new = top(by_name(row, CLASSES), CLASSES)', 'answer: the table leaves the fifth row out')
add(P, '    new = top(got, CLASSES)\n', '    new = top(by_name(ROWS[0], CLASSES), CLASSES)\n', 'answer: the last line tells the first row')
add(P, '''    print(f"the row that still says misc teaches {new[0]} {new[1]:.2f}")''', '''    print(f"the row that still says misc teaches {new[1]:.2f} {new[0]}")''', 'answer: the last line has the share before the class')

# ---- the checks of the practice file
add(ST, '    old = ROWS[4]\n', '    old = ROWS[3]\n', 'starter: the checks ask with a row that has no old name')
add(ST, '        got = by_name(old, CLASSES)\n    except ValueError:\n', '        got = by_name(old, CLASSES)\n    except TypeError:\n', 'starter: the first check does not wait for a refused row')
add(ST, '''              "class other now, so read the share of misc as that of other")\n        sys.exit(1)''', '''              "class other now, so read the share of misc as that of other")\n        sys.exit(2)''', 'starter: the first check exits with 2')
add(ST, '''              "class other now, so read the share of misc as that of other")''', '''              "class other now")''', 'starter: another first message')
add(ST, '    except KeyError:\n', '    except IndexError:\n', 'starter: the second check does not wait for a name that is not old')
add(ST, '''              "RENAMED.get(name, name) gives such a name back as it is")\n        sys.exit(1)''', '''              "RENAMED.get(name, name) gives such a name back as it is")\n        sys.exit(2)''', 'starter: the second check exits with 2')
add(ST, '''              "RENAMED.get(name, name) gives such a name back as it is")''', '''              "RENAMED.get(name, name) gives such a name back")''', 'starter: another second message')
add(ST, '    if abs(got[2] - 0.70) > 1e-9:\n', '    if abs(got[2] - 0.70) > 0.8:\n', 'starter: the third check lets a share of nothing pass')
add(ST, '    if abs(got[2] - 0.70) > 1e-9:\n', '    if abs(got[1] - 0.05) > 1e-9:\n', 'starter: the third check looks at billing')
add(ST, '''              "share of misc, 0.70, belongs to other")\n        sys.exit(1)''', '''              "share of misc, 0.70, belongs to other")\n        sys.exit(2)''', 'starter: the third check exits with 2')
add(ST, '''gives the class other {got[2]:.2f}; the "''', '''gives the class other {got[2]:.1f}; the "''', 'starter: the third message has one place')
add(ST, '    if repr(old) != before:\n', '    if repr(old) == "":\n', 'starter: the fourth check never fires')
add(ST, '''              "of your own, and leave the list of the row as it is")\n        sys.exit(1)''', '''              "of your own, and leave the list of the row as it is")\n        sys.exit(2)''', 'starter: the fourth check exits with 2')
add(ST, '''              "of your own, and leave the list of the row as it is")''', '''              "of your own")''', 'starter: another fourth message')
add(ST, '''        by_name({"classes": ["billing", "spam"], "shares": [0.6, 0.4]}, CLASSES)\n        print("NOT OK: a row that names the class spam''', '''        by_name({"classes": ["billing", "other"], "shares": [0.6, 0.4]}, CLASSES)\n        print("NOT OK: a row that names the class spam''',
    'starter: the fifth check asks with a row that is fine')
add(ST, '''              "a class nor an old name is still refused")\n        sys.exit(1)''', '''              "a class nor an old name is still refused")\n        sys.exit(2)''', 'starter: the fifth check exits with 2')
add(ST, '''              "a class nor an old name is still refused")''', '''              "a class nor an old name is refused")''', 'starter: another fifth message')
add(ST, '''        by_name({"classes": ["misc", "other", "billing"], "shares": [0.3, 0.4, 0.3]}, CLASSES)''', '''        by_name({"classes": ["misc", "billing"], "shares": [0.7, 0.3]}, CLASSES)''', 'starter: the sixth check asks with a row that has the class under one name')
add(ST, '''              "are one class, so the row names it twice, and one of the shares would be lost")\n        sys.exit(1)''', '''              "are one class, so the row names it twice, and one of the shares would be lost")\n        sys.exit(2)''', 'starter: the sixth check exits with 2')
add(ST, '''              "are one class, so the row names it twice, and one of the shares would be lost")''', '''              "are one class, so the row names it twice")''', 'starter: another sixth message')
add(ST, 'RENAMED = {"misc": "other"} ', 'RENAMED = {"misc": "billing"} ', 'starter: misc is read as billing')
add(ST, '''     "shares": [0.10, 0.05, 0.70, 0.15]},''', '''     "shares": [0.10, 0.15, 0.60, 0.15]},''', 'starter: the row that says misc has other shares')
part(ST, NAME, 'zip(row["classes"], row["shares"], strict=True)', 'zip(row["classes"], row["shares"])', 'starter: as shipped a name or a share too many is cut off')
part(ST, NAME, '        if name in said:\n            raise ValueError(f"the row names the class {name} twice")\n', '', 'starter: as shipped the last share of a name twice is kept')
part(ST, NAME, 'which the training code lacks")', 'which is unknown")', 'starter: as shipped another message for a name that the training code lacks')
part(ST, NAME, 'said.get(name, 0.0)', 'said.get(name, 1.0)', 'starter: as shipped a class that the row does not have gets all')
part(ST, TOP, 'shares.index(max(shares))', 'len(shares) - 1 - shares[::-1].index(max(shares))', 'starter: of two equal shares the last is named')
part(ST, TOP, 'return classes[place], shares[place]', 'return [classes[place], shares[place]]', 'starter: a list is given and not a pair')

out = pathlib.Path(sys.argv[1])
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
