"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/group-a-sorted-stream-and-refuse-one-that-is-not/python/src/sorted_groups')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
# ---- the data
add(S, '    ("acme", 1200), ("acme", 800), ("birch", 500), ("cedar", 2000), ("cedar", 300),\n', '    ("acme", 1200), ("acme", 800), ("birch", 500), ("cedar", 2000), ("cedar", 400),\n', 'data: another request of cedar')
add(S, '    ("acme", 400), ("birch", 700), ("dune", 900),\n]', '    ("birch", 700), ("dune", 900),\n]', 'data: acme is in the first file only')
add(S, '    ("acme", 400), ("birch", 700), ("dune", 900),\n]', '    ("dune", 400), ("dune", 700), ("dune", 900),\n]', 'data: the two files have no customer in common')
add(S, '    ("acme", 400), ("birch", 700), ("dune", 900),\n]', '    ("acme", 400), ("birch", 700), ("dune", 900), ("elm", 100),\n]', 'data: a ninth record')

# ---- what shipped
GS = '''    out = []
    current = None
    total = 0
    for customer, tokens in stream:
        if customer != current:
            if current is not None:
                out.append((current, total))
            current = customer
            total = 0
        total += tokens
    if current is not None:
        out.append((current, total))
    return out
'''
add(S, GS, GS.replace('        total += tokens\n    if current is not None:\n        out.append((current, total))\n', '        total += tokens\n'), 'as shipped: the last group is never written')
add(S, GS, GS.replace('            current = customer\n            total = 0\n', '            current = customer\n'), 'as shipped: the total is not set back for a new customer')
add(S, GS, GS.replace('            if current is not None:\n                out.append((current, total))\n            current = customer\n', '            out.append((current, total))\n            current = customer\n'), 'as shipped: a total of nobody is written first')
add(S, GS, GS.replace('        total += tokens\n    if current', '        total += 1\n    if current'), 'as shipped: the requests are counted and not the tokens')
add(S, GS, GS.replace('                out.append((current, total))\n            current = customer\n', '                out.append((customer, total))\n            current = customer\n'), 'as shipped: a total is written under the name of the next customer')
add(S, GS, GS.replace('    for customer, tokens in stream:\n        if customer != current:\n            if current is not None:\n                out.append((current, total))\n', '    for customer, tokens in sorted(stream):\n        if customer != current:\n            if current is not None:\n                out.append((current, total))\n'), 'as shipped: the stream is sorted first')

# ---- the rule
GR = '''    out = []
    current = None
    total = 0
    for place, (customer, tokens) in enumerate(stream, start=1):
        if customer != current:
            if current is not None:
                if customer < current:
                    raise ValueError(f"record {place} is {customer}, after {current}: "
                                     "the stream is not sorted by customer")
                out.append((current, total))
            current = customer
            total = 0
        total += tokens
    if current is not None:
        out.append((current, total))
    return out
'''
add(S, GR, GR.replace('    for place, (customer, tokens) in enumerate(stream, start=1):\n', '    for place, (customer, tokens) in enumerate(stream):\n'), 'groups: the records are counted from nothing')
add(S, GR, GR.replace('                if customer < current:\n', '                if customer > current:\n'), 'groups: a customer that comes later is refused')
add(S, GR, GR.replace('                if customer < current:\n', '                if customer.lower() < current.lower():\n'), 'groups: capital letters are not looked at')
add(S, GR, GR.replace('                if customer < current:\n', '                if len(customer) < len(current):\n'), 'groups: the names are compared by their length')
add(S, GR, GR.replace('                if customer < current:\n                    raise ValueError(f"record {place} is {customer}, after {current}: "\n                                     "the stream is not sorted by customer")\n', ''), 'groups: nothing is refused')
add(S, GR, GR.replace('                    raise ValueError(f"record {place} is {customer}, after {current}: "\n', '                    raise ValueError(f"record {place} is {current}, after {customer}: "\n'), 'groups: the two customers of the message change places')
add(S, GR, GR.replace('                    raise ValueError(f"record {place} is {customer}, after {current}: "\n                                     "the stream is not sorted by customer")\n', '                    break\n'), 'groups: the pass ends quietly at a record out of place')
add(S, GR, GR.replace('                    raise ValueError(f"record {place} is {customer}, after {current}: "\n                                     "the stream is not sorted by customer")\n', '                    continue\n'), 'groups: a record out of place is added to the group before it')
add(S, GR, GR.replace('        total += tokens\n    if current is not None:\n        out.append((current, total))\n', '        total += tokens\n'), 'groups: the last group is never written')
add(S, GR, GR.replace('            current = customer\n            total = 0\n', '            current = customer\n'), 'groups: the total is not set back for a new customer')
add(S, GR, GR.replace('            current = customer\n            total = 0\n', '            current = customer\n            total = tokens\n'), 'groups: the first request of a new customer counts twice')
add(S, GR, GR.replace('        if customer != current:\n            if current is not None:\n                if customer < current:', '        if customer != current:\n            if current is not None and len(out) < 3:\n                if customer < current:'), 'groups: after three totals nothing is written or refused')
add(S, GR, GR.replace('    if current is not None:\n        out.append((current, total))\n    return out\n', '    out.append((current, total))\n    return out\n'), 'groups: an empty stream gives a total of nobody')

# ---- told and used
add(S, '        parts.append(f"{customer} {total}")\n', '        parts.append(f"{customer}: {total}")\n', 'told: a colon after a customer')
add(S, '    return ", ".join(parts)\n', '    return "; ".join(parts)\n', 'told: a semicolon between two customers')
add(S, '    for customer, total in pairs:\n        parts.append', '    for customer, total in sorted(pairs):\n        parts.append', 'told: the pairs are put in order')
add(S, '    for customer, tokens in stream:\n        count += tokens\n', '    for customer, tokens in stream:\n        count += 1\n', 'used: the records are counted')
add(S, '    for customer, tokens in stream:\n        count += tokens\n', '    for customer, tokens in stream[1:]:\n        count += tokens\n', 'used: the first record is not counted')

# ---- what the file prints
add(S, '    print(f"{len(STREAM)} records of two files, read one after the other")\n    print()\n', '    print(f"{len(STREAM)} records of two files, read one after the other")\n', 'output: no empty line')
add(S, '    shipped = groups_as_shipped(STREAM)\n    print(f"  {told(shipped)}")\n', '    shipped = groups_as_shipped(sorted(STREAM))\n    print(f"  {told(shipped)}")\n', 'output: what shipped is run on the records in order')
add(S, '    table = dict(shipped)\n', '    table = dict(reversed(shipped))\n', 'output: the table keeps the first total of a customer')
add(S, '    print(f"  the table keeps the last total of a customer: {told(table.items())}")\n', '    print(f"  the table keeps the last total of a customer: {told(shipped)}")\n', 'output: every total that was written is printed as the table')
add(S, '    print(f"  {sum(table.values())} tokens are billed, of {used(STREAM)} that were used")\n', '    print(f"  {len(table)} tokens are billed, of {used(STREAM)} that were used")\n', 'output: the customers are counted as the tokens billed')
add(S, '    try:\n        groups(STREAM)\n    except ValueError as error:\n        print(f"  refused: {error}")\n', '    try:\n        groups(sorted(STREAM))\n    except ValueError as error:\n        print(f"  refused: {error}")\n', 'output: the rule is asked with the records in order, and refuses nothing')
add(S, '        print(f"  refused: {error}")\n', '        print("  refused")\n', 'output: the refusal does not say where')
add(S, '    ruled = groups(sorted(STREAM))\n', '    ruled = groups_as_shipped(STREAM)\n', 'output: the totals as shipped are printed for the rule')
add(S, '    print(f"  with the records in order: {told(ruled)}")\n', '    print(f"  with the records in order: {told(shipped)}")\n', 'output: what shipped wrote is printed as the totals in order')
add(S, '    print(f"  {sum(dict(ruled).values())} tokens are billed, of {used(STREAM)} that were used")\n', '    print(f"  {sum(table.values())} tokens are billed, of {used(STREAM)} that were used")\n', 'output: the tokens billed as shipped are printed for the rule')

# ---- the practice answer
A = 'practice_answer.py'
LINE = '    return list(heapq.merge(first, second, key=customer_of))\n'
add(A, LINE, '    return first + second\n', 'answer: the first file and then the second')
add(A, LINE, '    return second + first\n', 'answer: the second file and then the first')
add(A, LINE, '    return list(heapq.merge(first, second[:2], key=customer_of))\n', 'answer: the second file is not read to its end')
add(A, LINE, '    return sorted(set(first + second), key=customer_of)\n', 'answer: a record that comes twice is read once')
add(A, LINE, '    first.extend(second)\n    first.sort(key=customer_of)\n    return first\n', 'answer: the first list is changed')
add(A, LINE, '    return list(heapq.merge(second, first, key=customer_of))\n', 'answer: the records of the second file come first for a customer')
add(A, LINE, '    return list(heapq.merge(first, second, key=customer_of, reverse=True))\n', 'answer: the files are read as if they were sorted from the last customer')
add(A, '    return record[0]\n', '    return record[1]\n', 'answer file: the key of a record is its tokens')
add(A, 'SECOND = [("acme", 400), ("birch", 500), ("dune", 900)]', 'SECOND = [("acme", 400), ("birch", 700), ("dune", 900)]', 'answer file: no record comes twice')
add(A, 'FIRST = [("acme", 1200), ("acme", 800), ("birch", 500), ("cedar", 2000), ("cedar", 300)]', 'FIRST = [("acme", 1200), ("acme", 800), ("birch", 500), ("cedar", 2000)]', 'answer file: a record less in the first file')
add(A, '    print(f"{len(stream)} records in their common order")\n', '    print(f"{len(stream)} records")\n', 'answer file: a shorter first line')
add(A, '    print(told(totals))\n', '    print(told(totals[:3]))\n', 'answer file: the last total is not printed')
add(A, '    billed = sum(dict(totals).values())\n', '    billed = used(FIRST)\n', 'answer file: the tokens of the first file are told as billed')
add(A, '    if sorted(stream) != sorted(FIRST + SECOND):\n', '    if sorted(stream) == sorted(FIRST + SECOND):\n', 'answer file: the second check is the wrong way round')

# ---- the practice file as shipped
ST = 'starter.py'
# A check that is weaker lets the answer pass as before, so these are changes of the practice file alone: the test
# of the two files' text holds the checks of the answer to those of the starter.
add(ST, '    and then those of the second."""\n    return first + second\n', '    and then those of the second."""\n    return first + second[1:]\n', 'starter: as shipped the first record of the second file is lost')
add(ST, '    stream = list(read(first, second))\n', '    stream = read(first, second)\n', 'starter: an answer that gives its records one at a time is not accepted')
add(ST, '    if first != FIRST or second != SECOND:\n', '    if first != FIRST and second != SECOND:\n', 'starter: the third check lets one of the lists be changed')
add(ST, '        print(f"NOT OK: the job stops: {error}")\n        sys.exit(1)', '        print(f"NOT OK: the job stops: {error}")\n        sys.exit(0)', 'starter: the failed check as shipped exits with 0')
add(ST, '        print(f"NOT OK: the job stops: {error}")\n', '        print(f"NOT OK: the job stopped: {error}")\n', 'starter: another message')

out = pathlib.Path(sys.argv[1])
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
