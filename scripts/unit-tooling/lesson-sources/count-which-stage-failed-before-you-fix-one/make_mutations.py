"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/count-which-stage-failed-before-you-fix-one/python/src/stage_split')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
add(S, '("q4", "c11", ["c11", "c4", "c1"], False),', '("q4", "c11", ["c11", "c4", "c1"], True),', 'data: another grade')
add(S, '("q7", "c13", ["c2", "c8", "c4"], True),', '("q7", "c13", ["c2", "c13", "c4"], True),', 'data: the lucky answer has its passage')
add(S, '("q2", "c7", ["c1", "c3", "c8"], False),', '("q2", "c7", ["c7", "c3", "c8"], False),', 'data: a failure of the retriever becomes one of the generator')
add(S, '("q12", "c10", ["c12", "c10", "c5"], True),', '("q12", "c10", ["c12", "c5", "c10"], True),', 'data: the chunks of a question in another order')
A = '''    right = 0
    for name, gold, retrieved, graded in log:
        if graded:
            right += 1
    return right, len(log)
'''
add(S, A, A.replace('        if graded:\n', '        if not graded:\n'), 'as shipped: the wrong answers are counted as right')
add(S, A, A.replace('return right, len(log)', 'return right, len(log) - right'), 'as shipped: the wrong answers stand where the total should')
add(S, A, A.replace('right += 1', 'right += 2'), 'as shipped: every right answer counts twice')
add(S, A, A.replace('return right, len(log)', 'return len(log), right'), 'as shipped: the two numbers are changed over')
ST = '''    if graded:
        return None
    if gold not in retrieved:
        return "retriever"
    return "generator"
'''
add(S, ST, ST.replace('    if graded:\n        return None\n', ''), 'stage: a right answer gets a failed stage')
add(S, ST, ST.replace('if gold not in retrieved:', 'if gold in retrieved:'), 'stage: the retriever is named when the passage was there')
add(S, ST, ST.replace('return "retriever"\n    return "generator"', 'return "generator"\n    return "retriever"'), 'stage: the two names are changed over')
add(S, ST, ST.replace('if gold not in retrieved:', 'if gold != retrieved[0]:'), 'stage: only the first chunk counts')
add(S, ST, ST.replace('if gold not in retrieved:', 'if gold not in " ".join(retrieved):'), 'stage: c1 is found inside c11')
add(S, ST, ST.replace('return None', 'return ""'), 'stage: an empty text for no failed stage')
R = '''    failed = {"retriever": 0, "generator": 0}
    for name, gold, retrieved, graded in log:
        where = stage(gold, retrieved, graded)
        if where:
            failed[where] += 1
    return failed
'''
add(S, R, R.replace('{"retriever": 0, "generator": 0}', '{"generator": 0, "retriever": 0}'), 'the rule: the generator is named first')
add(S, R, R.replace('failed[where] += 1', 'failed[where] += 2'), 'the rule: every failure counts twice')
add(S, R, R.replace('stage(gold, retrieved, graded)', 'stage(gold, retrieved, False)'), 'the rule: the right answers are counted as failures too')
add(S, R, R.replace('stage(gold, retrieved, graded)', 'stage(retrieved[0], retrieved, graded)'), 'the rule: the first chunk is taken for the passage')
add(S, R, R.replace('failed[where] += 1', 'failed["generator"] += 1'), 'the rule: every failure is the generator\'s, as shipped')
T = '''    counts = {(True, True): 0, (True, False): 0, (False, True): 0, (False, False): 0}
    for name, gold, retrieved, graded in log:
        counts[(gold in retrieved, graded)] += 1
    return counts
'''
add(S, T, T.replace('counts[(gold in retrieved, graded)] += 1', 'counts[(graded, gold in retrieved)] += 1'), 'table: the two answers of the key are changed over')
add(S, T, T.replace('counts[(gold in retrieved, graded)] += 1', 'counts[(gold in retrieved, not graded)] += 1'), 'table: right and wrong are changed over')
add(S, T, T.replace('counts[(gold in retrieved, graded)] += 1', 'counts[(gold not in retrieved, graded)] += 1'), 'table: with and without the passage are changed over')
add(S, T, T.replace('{(True, True): 0, (True, False): 0, (False, True): 0, (False, False): 0}', '{(False, False): 0, (False, True): 0, (True, False): 0, (True, True): 0}'), 'table: the four counts in another order')
add(S, T, T.replace('counts[(gold in retrieved, graded)] += 1', 'counts[(gold == retrieved[0], graded)] += 1'), 'table: only the first chunk counts')
C = '''    with_passage = counts[(True, True)] + counts[(True, False)]
    total = with_passage + counts[(False, True)] + counts[(False, False)]
    if with_passage == 0:
        return None, counts[(False, True)] / total
    return counts[(True, True)] / with_passage, (with_passage + counts[(False, True)]) / total
'''
add(S, C, C.replace('with_passage = counts[(True, True)] + counts[(True, False)]', 'with_passage = counts[(True, True)] + counts[(False, True)]'), 'ceilings: the right answers are taken for the ones with the passage')
add(S, C, C.replace('total = with_passage + counts[(False, True)] + counts[(False, False)]', 'total = with_passage + counts[(False, False)]'), 'ceilings: the lucky answers are not in the total')
add(S, C, C.replace('    if with_passage == 0:\n        return None, counts[(False, True)] / total\n', ''), 'ceilings: nothing retrieved divides by zero')
add(S, C, C.replace('return None, counts[(False, True)] / total', 'return 0.0, counts[(False, True)] / total'), 'ceilings: nothing retrieved gives an estimate of zero')
add(S, C, C.replace('return None, counts[(False, True)] / total', 'return None, 0.0'), 'ceilings: nothing retrieved forgets the lucky answers')
add(S, C, C.replace('return counts[(True, True)] / with_passage,', 'return counts[(True, True)] / total,'), 'ceilings: the retriever is measured against all questions')
add(S, C, C.replace('(with_passage + counts[(False, True)]) / total', 'with_passage / total'), 'ceilings: the generator loses the lucky answers')
add(S, C, C.replace('(with_passage + counts[(False, True)]) / total', '(counts[(True, True)] + counts[(False, True)]) / total'), 'ceilings: the ceiling of the generator is the score of today')
add(S, C, C.replace('return counts[(True, True)] / with_passage, (with_passage + counts[(False, True)]) / total', 'return (with_passage + counts[(False, True)]) / total, counts[(True, True)] / with_passage'), 'ceilings: the two are changed over')
add(S, '        mark = "wrong"\n        if graded:\n            mark = "right"\n', '        mark = "right"\n        if graded:\n            mark = "wrong"\n', 'output: right and wrong are changed over')
add(S, 'where = stage(gold, retrieved, graded) or ""\n', 'where = stage(gold, retrieved, graded) or "none"\n', 'output: the word none for no failed stage')
add(S, '''{where}".rstrip())''', '''{where}")''', 'output: spaces are left at the end of a line')
add(S, '''{failed['retriever']} had no passage "
          f"to answer from and {failed['generator']} had it")''', '''{failed['generator']} had no passage "
          f"to answer from and {failed['retriever']} had it")''', 'output: the two stages are changed over')
add(S, '''f"{counts[(True, True)]} of {with_passage} with it and "''', '''f"{counts[(True, False)]} of {with_passage} with it and "''', 'output: the wrong answers with the passage are printed as right')
add(S, '''f"{counts[(False, True)]} of {total - with_passage} without")''', '''f"{counts[(False, False)]} of {total - with_passage} without")''', 'output: the wrong answers without the passage are printed as right')
add(S, 'print(f"a perfect retriever: about {retriever:.0%} right, "', 'print(f"a perfect retriever: about {generator:.0%} right, "', 'output: the ceiling of the generator is printed for the retriever')
add(S, 'f"{100 * (retriever - now):.0f} points more")', 'f"{100 * retriever:.0f} points more")', 'output: the whole ceiling is printed as the gain')
add(S, '    now = right / total\n', '    now = right / (total - 1)\n', 'output: the score of today is worked out wrong')
add(S, '    assert failed == {"retriever": 4, "generator": 1}, "the wrong answers by stage"\n', '    assert failed == {"retriever": 3, "generator": 2}, "the wrong answers by stage"\n', 'assert: other counts')
add(S, '    assert retriever > generator, "here the retriever has more to gain"\n', '    assert retriever < generator, "here the retriever has more to gain"\n', 'assert: the other way round')

for F in ('starter.py', 'practice_answer.py'):
    add(F, '("q5", "c9", ["c3", "c12", "c5", "c1", "c14", "c7"], ["c3", "c12", "c5"], False),', '("q5", "c9", ["c3", "c12", "c5", "c1", "c14", "c9"], ["c3", "c12", "c5"], False),', f'{F}: the passage of q5 is a candidate')
    add(F, '            failed[where] = failed.get(where, 0) + 1\n', '            failed[where] = failed.get(where, 0) + 2\n', f'{F}: every failure counts twice')
    add(F, '        if where:\n            failed[where]', '        if not where:\n            failed[where]', f'{F}: the right answers are counted')
    add(F, '''f"{failed.get('cut', 0)} lost at the cut, "''', '''f"{failed.get('candidates', 0)} lost at the cut, "''', f'{F}: the output gives the wrong count for the cut')
    add(F, '        wrong += failed[where]\n', '        wrong += 1\n', f'{F}: the output counts the steps, and not the wrong answers')

A = 'practice_answer.py'
AN = '''    if graded:
        return None
    if gold not in candidates:
        return "candidates"
    if gold not in retrieved:
        return "cut"
    return "generator"
'''
add(A, AN, AN.replace('    if graded:\n        return None\n', ''), 'answer: a right answer gets a failed step')
add(A, AN, AN.replace('if gold not in candidates:', 'if gold in candidates:'), 'answer: the candidates are named when the passage was one')
add(A, AN, AN.replace('return "candidates"', 'return "cut"').replace('        return "cut"\n    return "generator"', '        return "candidates"\n    return "generator"'), 'answer: the two names are changed over')
add(A, AN, AN.replace('    if gold not in candidates:\n        return "candidates"\n', ''), 'answer: every miss is blamed on the cut')
add(A, AN, AN.replace('    if gold not in retrieved:\n        return "cut"\n', ''), 'answer: a candidate that was not kept is blamed on the generator')
add(A, AN, AN.replace('if gold not in retrieved:', 'if gold != retrieved[0]:'), 'answer: only the first chunk that was kept counts')
add(A, '    six = ["c1", "c3", "c8", "c7", "c5", "c14"]\n', '    six = ["c1", "c3", "c8", "c2", "c5", "c14"]\n', 'answer: the first check asks about a chunk that was no candidate')
add(A, '    kept = ["c1", "c3", "c8"]\n', '    kept = ["c1", "c7", "c8"]\n', 'answer: the first check asks about a chunk that was kept')

ST2 = 'starter.py'
# A check that is weaker lets the answer pass as before, so these are changes of the practice file alone: the test
# of the two files' text holds the checks of the answer to those of the starter.
add(ST2, '        return "retriever"\n    return "generator"\n', '        return "generator"\n    return "retriever"\n', 'starter: as shipped the two names are changed over')
add(ST2, 'failed at the cut; got {got}")\n        sys.exit(1)', 'failed at the cut; got {got}")\n        sys.exit(0)', 'starter: the failed check as shipped exits with 0')
add(ST2, '    if got != "cut":\n', '    if got is None:\n', 'starter: the first check lets any name pass')
add(ST2, '    if got != "candidates":\n', '    if got is None:\n', 'starter: the second check lets any name pass')
add(ST2, '    if got != "generator":\n', '    if got is None:\n', 'starter: the third check lets any name pass')
add(ST2, '    if got != [None, None]:\n', '    if got == []:\n', 'starter: the last check lets a step for a right answer pass')

out = pathlib.Path(sys.argv[1])
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
