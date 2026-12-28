"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/cap-retrieved-chunks-per-document/python/src/document_cap')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
B = '    return sorted(scored, key=lambda chunk: (-chunk["score"], chunk["id"]))\n'
add(S, B, B.replace('(-chunk["score"], chunk["id"])', '(chunk["score"], chunk["id"])'), 'by_score: the worst score first')
add(S, B, B.replace('(-chunk["score"], chunk["id"])', '-chunk["score"]'), 'by_score: equal scores stay in the order they came in')
add(S, B, B.replace('(-chunk["score"], chunk["id"])', '(-chunk["score"], chunk["document"])'), 'by_score: equal scores by document, not by id')
add(S, B, B.replace('    return sorted(scored, key=', '    scored.sort(key=').replace('chunk["id"]))\n', 'chunk["id"]))\n    return scored\n'), 'by_score: the list that was handed in is sorted in place')
T = '    return by_score(scored)[:k]\n'
add(S, T, T.replace('by_score(scored)[:k]', 'scored[:k]'), 'as shipped: the first k as they came in')
add(S, T, T.replace('[:k]', '[:k + 1]'), 'as shipped: one chunk too many')
add(S, T, T.replace('[:k]', '[-k:]'), 'as shipped: the k worst scores')
C = '    chosen = []\n    taken = {}\n    for chunk in by_score(scored):\n        if len(chosen) == k:\n            break\n        document = chunk["document"]\n        if taken.get(document, 0) >= cap:\n            continue\n        taken[document] = taken.get(document, 0) + 1\n        chosen.append(chunk)\n    return chosen\n'
add(S, C, C.replace('        if len(chosen) == k:\n            break\n', ''), 'the rule: the walk does not stop when the context is full')
add(S, C, C.replace('if len(chosen) == k:', 'if len(chosen) == k - 1:'), 'the rule: the walk stops one chunk early')
add(S, C, C.replace('if taken.get(document, 0) >= cap:', 'if taken.get(document, 0) > cap:'), 'the rule: a document may put one chunk more than its cap')
add(S, C, C.replace('if taken.get(document, 0) >= cap:', 'if taken.get(document, 0) == cap:'), 'the rule: a cap below nothing is no cap')
add(S, C, C.replace('taken[document] = taken.get(document, 0) + 1', 'taken[document] = 1'), 'the rule: a document never counts more than one chunk')
add(S, C, C.replace('document = chunk["document"]', 'document = chunk["id"]'), 'the rule: the chunks are counted by their own id')
add(S, C, C.replace('            continue\n', '            break\n'), 'the rule: the walk ends at the first chunk that is passed over')
add(S, C, C.replace('chosen.append(chunk)', 'chosen.append(dict(chunk))'), 'the rule: copies of the chunks are returned')
add(S, C, C.replace('for chunk in by_score(scored):', 'for chunk in scored:'), 'the rule: the chunks are walked as they came in')
add(S, C, C.replace('        taken[document] = taken.get(document, 0) + 1\n        chosen.append(chunk)\n', '        chosen.append(chunk)\n'), 'the rule: nothing is counted')
N = '    total = 0\n    for chunk in chunks:\n        if chunk["document"] == document:\n            total += 1\n    return total\n'
add(S, N, N.replace('chunk["document"] == document', 'chunk["document"] != document'), 'count: the chunks of the other documents')
add(S, N, N.replace('total += 1', 'total += 2'), 'count: every chunk counts twice')
A0 = '    total = 0\n    for chunk in chunks:\n        if chunk["id"] in answers:\n            total += 1\n    return total\n'
add(S, A0, A0.replace('chunk["id"] in answers', 'chunk["id"] not in answers'), 'answering: the chunks that do not answer')
add(S, A0, A0.replace('chunk["id"] in answers', 'chunk["document"] in answers'), 'answering: documents are looked up among the answering chunks')
add(S, '    mark = "answers" if chunk["id"] in answers else ""\n', '    mark = "" if chunk["id"] in answers else "answers"\n', 'cell: the mark stands at the chunks that do not answer')
add(S, "{chunk['id']:<17}{chunk['score']:.2f}", "{chunk['id']:<16}{chunk['score']:.2f}", 'cell: the id has one column less')
add(S, '    old = top_shipped(SCORED, K)\n', '    old = top_shipped(SCORED, K + 1)\n', 'the output takes six chunks as shipped')
add(S, '    new = top_capped(SCORED, K, CAP)\n', '    new = top_capped(SCORED, K, CAP + 1)\n', 'the output runs the rule with a cap of three')
add(S, 'CAP = 2 ', 'CAP = 3 ', 'another cap')
add(S, 'K = 5 ', 'K = 4 ', 'a smaller context')
add(S, "as shipped:    {count(old, 'handbook')} of {K}", "as shipped:    {count(new, 'handbook')} of {K}", 'the output counts the handbook in the wrong list')
add(S, '{"id": "refund-policy#2", "document": "refund-policy", "score": 0.77}', '{"id": "refund-policy#2", "document": "refund-policy", "score": 0.70}', 'an answering chunk has a lower score')
add(S, 'ANSWERS = ["refund-policy#2", "billing-faq#4"]', 'ANSWERS = ["refund-policy#2", "handbook#12"]', 'another chunk answers')
add(S, '    for one, other in zip(old, new):\n', '    for one, other in zip(new, old):\n', 'the two columns of the output change places')
add(S, '        if chunk["document"] not in documents:\n            documents.append(chunk["document"])\n', '        documents.append(chunk["document"])\n', 'the output counts a document once for each of its chunks')

A = 'practice_answer.py'
F = '        if len(chosen) < k and taken.get(document, 0) < cap:\n            taken[document] = taken.get(document, 0) + 1\n            chosen.append(chunk)\n        else:\n            passed.append(chunk)\n    free = k - len(chosen)\n    return by_score(chosen + passed[:free])\n# --- answer ends ---'
add(A, F, F.replace('taken.get(document, 0) < cap:', 'taken.get(document, 0) <= cap:'), 'answer: a document may put one chunk more than its cap')
add(A, F, F.replace('if len(chosen) < k and taken.get(document, 0) < cap:', 'if taken.get(document, 0) < cap:'), 'answer: the cap goes on choosing when the context is full')
add(A, F, F.replace('passed[:free]', 'passed[:free + 1]'), 'answer: one chunk too many is filled in')
add(A, F, F.replace('passed[:free]', 'passed[len(passed) - free:]'), 'answer: the worst of the chunks that were passed over are filled in')
add(A, F, F.replace('return by_score(chosen + passed[:free])', 'return chosen + passed[:free]'), 'answer: the chunks that are filled in stand at the end')
add(A, F, F.replace('free = k - len(chosen)', 'free = k'), 'answer: k chunks are filled in whatever was chosen')
add(A, F, F.replace('            passed.append(chunk)\n', '            pass\n'), 'answer: nothing that was passed over is kept')
add(A, F, F.replace('taken[document] = taken.get(document, 0) + 1', 'taken[document] = 1'), 'answer: a document never counts more than one chunk')
add(A, F, F.replace('passed[:free]', 'passed'), 'answer: everything that was passed over is filled in')
add(A, F, F.replace('return by_score(chosen + passed[:free])', 'return by_score(chosen)'), 'answer: the free places stay empty')
add(A, '        if taken.get(document, 0) >= cap:\n            continue\n', '        if taken.get(document, 0) > cap:\n            continue\n', 'answer: its copy of the worked function lets one chunk more in')
add(A, '        if chunk not in strict:\n            note = "  filled in"\n', '        if chunk in strict:\n            note = "  filled in"\n', 'answer: the output marks the chunks that the cap chose as filled in')
add(A, '        elif chunk["id"] in ANSWERS:\n', '        elif chunk["id"] not in ANSWERS:\n', 'answer: the output marks the chunks that do not answer')
add(A, '    return " ".join(words)\n', '    return ",".join(words)\n', 'answer: the ids are joined with commas')
add(A, '    strict = top_capped_shipped(SCORED, K, 1)\n', '    strict = top_capped_shipped(SCORED, K, 2)\n', 'answer: the output compares with a cap of two')

R2 = 'starter.py'
add(R2, '    if len(got) != K:\n', '    if len(got) == K:\n', 'starter: the first check is turned around')
add(R2, '    if ids(got) != "handbook#12 handbook#13 refund-policy#2 billing-faq#4 release-notes#5":\n', '    if ids(got) == "handbook#12 handbook#13 refund-policy#2 billing-faq#4 release-notes#5":\n', 'starter: the second check is turned around')
add(R2, '    if ids(top_capped(SCORED, K, 2)) != ids(top_capped_shipped(SCORED, K, 2)):\n', '    if ids(top_capped(SCORED, K, 2)) == ids(top_capped_shipped(SCORED, K, 2)):\n', 'starter: the third check is turned around')
add(R2, '    got = top_capped(SCORED, K, 1)\n', '    got = top_capped(SCORED, K, 2)\n', 'starter: the checks ask about a cap that leaves no place free')
add(R2, 'takes the fifth; got {len(got)} chunks")\n        sys.exit(1)\n', 'takes the fifth; got {len(got)} chunks")\n        sys.exit(0)\n', 'starter: the first check reports and exits with zero')
add(R2, 'in order of score; got {ids(got)}")\n        sys.exit(1)\n', 'in order of score; got {ids(got)}")\n', 'starter: the second check reports and goes on')
add(R2, 'so nothing is filled in; got {ids(top_capped(SCORED, K, 2))}")\n        sys.exit(1)\n', 'so nothing is filled in; got {ids(top_capped(SCORED, K, 2))}")\n', 'starter: the third check reports and goes on')
# Not listed: a change to the body of the starter's stub. The stub is the worked function, pinned to it as text by
# the region test, and with a cap of 1 the four documents give the same four chunks whether the walk stops at five or at four.
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-document-cap.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
