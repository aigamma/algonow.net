"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/search-a-follow-up-with-the-question-before-it/python/src/follow_up')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
add(S, 'K = 2 ', 'K = 3 ', 'data: three pages for a question')
add(S, '"can", "them", "they", "what",', '"can", "they", "what",', 'data: them is not a stop word')
add(S, '"can", "them", "they", "what",', '"can", "them", "they", "what", "month",', 'data: month is a stop word')
add(S, '("schedule", "Export invoices to a file on a schedule: every week or every month."),', '("schedule", "Export invoices on a schedule: every week or every month."),', 'data: the page about a schedule has no word about a file')
add(S, '("students", "Students pay half the cost of the annual plan."),', '("students", "Students pay half for the annual plan."),', 'data: the page for students has no word about the cost')
add(S, '    ("calendar", "See the team calendar and get a view of every month."),\n', '', 'data: seven pages')
add(S, '("Can I get them every month?", "schedule"),', '("Can I get them every month?", "report"),', 'data: another page answers the second question')
add(S, '    ("Is there a cheaper way to pay?", "students"),\n', '', 'data: three questions')

W = '''    out = []
    for word in text.lower().split():
        word = word.strip("?:.,")
        if word and word not in STOP and word not in out:
            out.append(word)
    return out
'''
add(S, W, W.replace('text.lower().split()', 'text.split()'), 'words: capital letters are kept')
add(S, W, W.replace('word.strip("?:.,")', 'word.strip("?")'), 'words: only the question mark is taken off')
add(S, W, W.replace('        word = word.strip("?:.,")\n', ''), 'words: no mark is taken off')
add(S, W, W.replace('if word and word not in STOP and word not in out:', 'if word not in STOP and word not in out:'), 'words: an empty word is kept')
add(S, W, W.replace('if word and word not in STOP and word not in out:', 'if word and word not in out:'), 'words: stop words are kept')
add(S, W, W.replace('if word and word not in STOP and word not in out:', 'if word and word not in STOP:'), 'words: a word is kept every time it comes')
add(S, W, W.replace('word.strip("?:.,")', 'word.strip("?:.,s")'), 'words: a last s is taken off as well')

SH = '''    count = 0
    for word in asked:
        if word in on_page:
            count += 1
    return count
'''
add(S, SH, SH.replace('count += 1', 'count += 2'), 'shared: every word counts twice')
add(S, SH, SH.replace('if word in on_page:', 'if word not in on_page:'), 'shared: the words that are not on the page are counted')
add(S, SH, SH.replace('    count = 0\n', '    count = 1\n'), 'shared: the count begins at one')
add(S, SH, SH.replace('            count += 1\n', '            count += 1\n            break\n'), 'shared: the count stops at the first word')

B = '''    ranked = []
    for place, pair in enumerate(scores):
        ranked.append((-pair[0], place, pair[1]))
    ranked.sort()
    names = []
    for item in ranked[:k]:
        names.append(item[2])
    return names
'''
add(S, B, B.replace('(-pair[0], place, pair[1])', '(pair[0], place, pair[1])'), 'best: the lowest scores come first')
add(S, B, B.replace('(-pair[0], place, pair[1])', '(-pair[0], -place, pair[1])'), 'best: of two pages with one score the later one comes first')
add(S, B, B.replace('(-pair[0], place, pair[1])', '(-pair[0], pair[1], place)'), 'best: a tie goes by the name and the place is given back')
add(S, B, B.replace('    ranked.sort()\n', ''), 'best: the pages are not sorted')
add(S, B, B.replace('ranked[:k]', 'ranked[:k + 1]'), 'best: one page too many')
add(S, B, B.replace('ranked[:k]', 'ranked[1:k + 1]'), 'best: the best page is left out')
add(S, B, B.replace('names.append(item[2])', 'names.append(item[1])'), 'best: the places are given and not the names')

A = '''    asked = words(conversation[-1])
    scores = []
    for name, on_page in pages:
        scores.append((shared(asked, on_page), name))
    return best(scores, k)
'''
add(S, A, A.replace('words(conversation[-1])', 'words(conversation[0])'), 'as shipped: the first question is searched')
add(S, A, A.replace('words(conversation[-1])', 'words(" ".join(conversation))'), 'as shipped: the whole conversation is searched')
add(S, A, A.replace('words(conversation[-1])', 'words(" ".join(conversation[-2:]))'), 'as shipped: the last two questions are searched')
add(S, A, A.replace('return best(scores, k)', 'return best(scores, 1)'), 'as shipped: one page is given')
add(S, A, A.replace('scores.append((shared(asked, on_page), name))', 'scores.append((shared(on_page, asked) / len(on_page), name))'), 'as shipped: the count is divided by the length of the page')

R = '''    asked = words(conversation[-1])
    before = words(" ".join(conversation[-2:-1]))
    scores = []
    for name, on_page in pages:
        scores.append((shared(asked, on_page) + shared(before, on_page) / 2, name))
    return best(scores, k)
'''
add(S, R, R.replace('conversation[-2:-1]', 'conversation[-2:]'), 'the rule: the last question is counted among the earlier ones as well')
add(S, R, R.replace('conversation[-2:-1]', 'conversation[-3:-1]'), 'the rule: two earlier questions count half')
add(S, R, R.replace('conversation[-2:-1]', 'conversation[:-1]'), 'the rule: every earlier question counts half')
add(S, R, R.replace('conversation[-2:-1]', 'conversation[:1]'), 'the rule: the first question of the conversation counts half')
add(S, R, R.replace('shared(before, on_page) / 2', 'shared(before, on_page)'), 'the rule: the earlier question counts fully')
add(S, R, R.replace('shared(before, on_page) / 2', 'shared(before, on_page) / 4'), 'the rule: the earlier question counts a quarter')
add(S, R, R.replace('shared(before, on_page) / 2', 'shared(before, on_page) * 2'), 'the rule: the earlier question counts twice')
add(S, R, R.replace('shared(asked, on_page) + shared(before, on_page) / 2', 'shared(asked, on_page) / 2 + shared(before, on_page)'), 'the rule: the last question is the one that counts half')
add(S, R, R.replace('shared(asked, on_page) + shared(before, on_page) / 2', 'shared(before, on_page) / 2'), 'the rule: the last question does not count')
add(S, R, R.replace('    before = words(" ".join(conversation[-2:-1]))\n', '    before = words(conversation[-2])\n'), 'the rule: the question before is taken by its place')
add(S, R, R.replace('return best(scores, k)', 'return best(scores, k + 1)'), 'the rule: one page too many')
add(S, R, R.replace('shared(asked, on_page) + shared(before, on_page) / 2', 'shared(asked, on_page) + shared(before, on_page) // 2'), 'the rule: the half is cut to a whole number')

add(S, '        listed.append((name, words(text)))\n    print(f"{len(QUESTIONS)} questions', '        listed.append((name, text.split()))\n    print(f"{len(QUESTIONS)} questions', 'output: the pages are split and not cleaned')
add(S, '            print("as shipped, each question is searched alone")', '            print("as shipped, every question is searched alone")', 'output: other words in a heading')
add(S, '            print("with the rule, the question before it counts half")', '            print("with the rule, the question before it counts")', 'output: the heading of the rule does not say half')
add(S, '            names = search(so_far, listed, K)\n', '            names = search([question], listed, K)\n', 'output: every question is given alone to both searches')
add(S, '            so_far.append(question)\n', '            so_far.insert(0, question)\n', 'output: the conversation is kept newest first')
add(S, '                verdict = f"not found: {wanted}"', '                verdict = "not found"', 'output: the page that was wanted is not named')
add(S, '            print(f"  {question:40}{\', \'.join(names):20}{verdict}")', '            print(f"  {question:38}{\', \'.join(names):20}{verdict}")', 'output: a narrower column')
add(S, '            if wanted in names:\n                found[way].append(wanted)', '            if wanted == names[0]:\n                found[way].append(wanted)', 'output: a page counts only when it is the first')
add(S, 'f"with the rule {len(ruled)} of {len(QUESTIONS)}")', 'f"with the rule {len(shipped)} of {len(QUESTIONS)}")', 'output: the count of what shipped for the rule')
add(S, '    print("OK")\n', '    print("ok")\n', 'output: another last line')
add(S, 'assert shipped == ["export", "plans"], "as shipped the two follow-ups miss their page"', 'assert shipped != ["export", "plans"], "as shipped the two follow-ups miss their page"', 'a check is turned round')

A2 = 'practice_answer.py'
AN = '''    asked, weight = [], 1
    for question in reversed(conversation):
        asked.append((words(question), weight))
        weight = weight / 2
    scores = []
    for name, on_page in pages:
        score = 0
        for some, weight in asked:
            score += weight * shared(some, on_page)
        scores.append((score, name))
    return best(scores, k)
'''
add(A2, AN, AN.replace('        weight = weight / 2\n', ''), 'answer: every question counts fully')
add(A2, AN, AN.replace('weight = weight / 2', 'weight = weight / 3'), 'answer: a third for each step back')
add(A2, AN, AN.replace('weight = weight / 2', 'weight = weight * 0.75'), 'answer: three quarters for each step back')
add(A2, AN, AN.replace('weight = weight / 2', 'weight = weight * 2'), 'answer: the weight grows going back')
add(A2, AN, AN.replace('for question in reversed(conversation):', 'for question in conversation:'), 'answer: the oldest question counts most')
add(A2, AN, AN.replace('for question in reversed(conversation):', 'for question in reversed(conversation[-2:]):'), 'answer: only the last two questions count')
add(A2, AN, AN.replace('    for question in reversed(conversation):\n', '    conversation.reverse()\n    for question in conversation:\n'), 'answer: the conversation is turned round in place')
add(A2, AN, AN.replace('score += weight * shared(some, on_page)', 'score += shared(some, on_page)'), 'answer: the weight is worked out and not used')
add(A2, AN, AN.replace('score += weight * shared(some, on_page)', 'score = weight * shared(some, on_page)'), 'answer: only the oldest question is left in the score')
add(A2, AN, AN.replace('return best(scores, k)', 'return best(scores, k + 1)'), 'answer: one page too many')
add(A2, AN, AN.replace('        weight = weight / 2\n', '        weight = max(weight / 2, 0.5)\n'), 'answer: no question counts less than a half')
add(A2, 'K = 2 ', 'K = 1 ', 'answer file: one page for a question')
add(A2, '("letters", "Letters can arrive a day late."),', '("letters", "Letters can be a day late."),', 'answer file: another page')
add(A2, '    ("What day do they arrive?", "arrival"),', '    ("What day do they arrive?", "guests"),', 'answer file: another page answers the third question')
add(A2, 'find their page; the third one finds "', 'find a page; the third one finds "', 'answer file: other words in the output')
add(A2, 'print(f"after them, a question on a new topic finds {\', \'.join(later)}")', 'print(f"after them, a question on a new topic finds {\', \'.join(names)}")', 'answer file: the pages of the third question are printed twice')
add(A2, 'THIRD = ["arrival", "guests"]', 'THIRD = ["arrival", "letters"]', 'answer file: another pair of pages is expected')

ST = 'starter.py'
# A check that is weaker lets the answer pass as before, so these are changes of the practice file alone: the test
# of the two files' text holds the checks of the answer to those of the starter.
add(ST, '        scores.append((shared(asked, on_page) + shared(before, on_page) / 2, name))\n    return best(scores, k)\n\n\nif __name__', '        scores.append((shared(asked, on_page), name))\n    return best(scores, k)\n\n\nif __name__', 'starter: as shipped the question before does not count')
add(ST, '    if found != len(QUESTIONS):\n', '    if found < 2:\n', 'starter: the first check lets two of three pass')
add(ST, '    if changed:\n', '    if changed and found == 0:\n', 'starter: the check for a changed conversation never fires')
add(ST, '    if NEXT[1] not in later:\n', '    if not later:\n', 'starter: the check of the new topic lets any pages pass')
add(ST, '    if names != THIRD:\n', '    if names[0] != THIRD[0]:\n', 'starter: the last check looks at the first page only')
add(ST, '        given = list(so_far)\n', '        given = so_far\n', 'starter: the search is given the list itself, so a change cannot be seen')
add(ST, 'finds {\', \'.join(names)}")\n        sys.exit(1)\n    later', 'finds {\', \'.join(names)}")\n        sys.exit(0)\n    later', 'starter: the failed check as shipped exits with 0')
add(ST, 'NOT OK: {found} of', 'NOT OK: only {found} of', 'starter: another message')
add(ST, '    later = search(so_far + [NEXT[0]], listed, K)\n', '    later = search([NEXT[0]], listed, K)\n', 'starter: the question on a new topic is searched alone')
add(ST, '("guests", "Guests arrive on the day of the event."),', '("guests", "Guests come on the day of the event."),', 'starter: another page')

out = pathlib.Path(sys.argv[1])
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
