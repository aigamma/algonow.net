"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/count-a-title-match-for-more-than-a-body-match/python/src/title_weight')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    assert all(one["what"] != what for one in M), what
    M.append({"file": file, "old": old, "new": new, "what": what})

S, P, ST = 'solution.py', 'practice_answer.py', 'starter.py'
SCORES = ('    lists = []\n    total = 0\n    for text in texts:\n        lists.append(text.lower().split())\n        total += len(lists[-1])\n    if total == 0:\n        return [0.0] * len(lists)\n    mean = total / len(lists)\n    rare = {}\n'
          '    for word in query.lower().split():\n        having = 0\n        for words in lists:\n            having += word in words\n        rare[word] = math.log(1 + (len(lists) - having + 0.5) / (having + 0.5))\n    found = []\n    for words in lists:\n'
          '        score = 0.0\n        for word, worth in rare.items():\n            count = words.count(word)\n            if count:\n                score += worth * count * (k + 1) / (count + k * (1 - b + b * len(words) / mean))\n        found.append(score)\n'
          '    return found\n')
TEXT_OF = '    return " ".join([page["title"]] * weight + [page["body"]])\n'
SCORED = '    texts = []\n    for page in pages:\n        texts.append(text_of(page, weight))\n    return scores(query, texts)\n'
MATCHES = '    words = text.lower().split()\n    found = 0\n    for word in set(query.lower().split()):\n        found += words.count(word)\n    return found, len(words)\n'
RANKED = '    pairs = []\n    for place, value in enumerate(values):\n        pairs.append((-value, place))\n    titles = []\n    for value, place in sorted(pairs):\n        titles.append(pages[place]["title"])\n    return titles\n'
ANSWER = '    parts = []\n    for field, times in weights.items():\n        parts += [page.get(field, "")] * times\n    return " ".join(parts)\n'
STUB = '    return " ".join([page["title"]] * weights["title"] + [page["body"]] * weights["body"])\n'
P_SCORED = '    texts = []\n    for page in pages:\n        texts.append(text_of(page, weights))\n    return scores(query, texts)\n'

def part(file, block, piece, other, what):
    assert block.count(piece) == 1, (what, block.count(piece))
    add(file, block, block.replace(piece, other), what)

# ---- the data of the worked example
add(S, 'WEIGHT = 5\n', 'WEIGHT = 3\n', 'data: the weight of the file is 3')
add(S, 'WEIGHT = 5\n', 'WEIGHT = 2\n', 'data: the weight of the file is 2')
add(S, 'QUERY = "refund policy"\n', 'QUERY = "refund"\n', 'data: the query has one word')
add(S, '     "body": "a late order can be cancelled for a refund see the refund policy"},', '     "body": "a late order can be cancelled for a refund see the policy"},', 'data: the note mentions refunds once')
add(S, '    {"title": "Refund policy",\n', '    {"title": "Refunds policy",\n', 'data: the title of the first page has another word')
add(S, '    {"title": "Privacy policy",\n', '    {"title": "Privacy rules",\n', 'data: no page has half the title')
add(S, '    {"title": "Gift cards", "body": "there is no refund on gift cards"},', '    {"title": "Gift cards", "body": "there is no refund on gift cards at all"},', 'data: a body is two words longer')

# ---- scores
part(S, SCORES, 'lists.append(text.lower().split())', 'lists.append(text.split())', 'scores: the texts keep their capitals')
part(S, SCORES, 'lists.append(text.lower().split())', 'lists.append(text.lower().split(" "))', 'scores: a text is parted at single spaces only')
part(S, SCORES, 'total += len(lists[-1])', 'total += len(text)', 'scores: the length of a text is counted in characters for the mean')
part(S, SCORES, 'total += len(lists[-1])', 'total += len(lists[0])', 'scores: the mean is the length of the first text')
part(S, SCORES, '        return [0.0] * len(lists)\n', '        return []\n', 'scores: texts without words get no score at all')
part(S, SCORES, '    if total == 0:\n        return [0.0] * len(lists)\n', '', 'scores: no texts at all is a division by zero')
part(S, SCORES, 'mean = total / len(lists)', 'mean = total', 'scores: the mean is the sum')
part(S, SCORES, 'for word in query.lower().split():', 'for word in query.split():', 'scores: the query keeps its capitals')
part(S, SCORES, 'having += word in words', 'having += words.count(word)', 'scores: a text that has the word twice counts as two texts')
part(S, SCORES, 'having += word in words', 'having += 1', 'scores: every text counts as having the word')
part(S, SCORES, '(len(lists) - having + 0.5)', '(len(lists) - having)', 'scores: the half is left out above')
part(S, SCORES, '/ (having + 0.5))', '/ (having + 1))', 'scores: one in place of the half below')
part(S, SCORES, 'math.log(1 + (len(lists)', 'math.log((len(lists)', 'scores: the weight of a word without the one')
part(S, SCORES, '(len(lists) - having + 0.5) / (having + 0.5)', '(having + 0.5) / (len(lists) - having + 0.5)', 'scores: a common word is worth more than a rare one')
part(S, SCORES, '        score = 0.0\n', '        score = 0\n', 'scores: a text without the word scores a whole number')
part(S, SCORES, 'count = words.count(word)', 'count = word in words', 'scores: a word counts once however often it comes')
part(S, SCORES, '            if count:\n', '            if count > 1:\n', 'scores: a word that comes once adds nothing')
part(S, SCORES, '            if count:\n                score +=', '            if True:\n                score +=', 'scores: a word that the text lacks is put into the formula')
part(S, SCORES, 'worth * count * (k + 1) /', 'worth * count * k /', 'scores: k in place of k and one above')
part(S, SCORES, 'score += worth * count', 'score = worth * count', 'scores: only the last word of the query counts')
part(S, SCORES, '(count + k * (1 - b + b * len(words) / mean))', '(count + k)', 'scores: the length of a text is not held against it')
part(S, SCORES, 'b * len(words) / mean', 'b * mean / len(words)', 'scores: a long text is rewarded')
part(S, SCORES, 'b * len(words) / mean', 'b * len(words)', 'scores: the length is not compared with the mean')
part(S, SCORES, '(count + k * (1 - b', '(count + (1 - b', 'scores: k is left out below')
part(S, SCORES, '(1 - b + b * len(words) / mean)', '(1 + b * len(words) / mean)', 'scores: b is not taken off first')
part(S, SCORES, 'found.append(score)', 'found.append(round(score, 2))', 'scores: a score is rounded to two places')
part(S, SCORES, '        for word, worth in rare.items():\n            count = words.count(word)\n', '        for word in query.lower().split():\n            worth = rare[word]\n            count = words.count(word)\n', 'scores: a word that the query has twice counts twice')
part(S, SCORES, '        for word, worth in rare.items():\n', '        for word, worth in list(rare.items())[:1]:\n', 'scores: only the first word of the query counts')
add(S, 'def scores(query, texts, k=1.2, b=0.75):\n    """A BM25 score for each text. A word of the query counts for more\n    when few texts have it, for less each time it comes again, and for\n    less in a text that is longer than the others."""\n    lists = []',
    'def scores(query, texts, k=1.5, b=0.75):\n    """A BM25 score for each text. A word of the query counts for more\n    when few texts have it, for less each time it comes again, and for\n    less in a text that is longer than the others."""\n    lists = []', 'scores: k is 1.5 when none is given')
add(S, 'def scores(query, texts, k=1.2, b=0.75):\n    """A BM25 score for each text. A word of the query counts for more\n    when few texts have it,', 'def scores(query, texts, k=1.2, b=0.5):\n    """A BM25 score for each text. A word of the query counts for more\n    when few texts have it,',
    'scores: b is 0.5 when none is given')

# ---- text_of
part(S, TEXT_OF, '[page["title"]] * weight', '[page["title"]]', 'text_of: the title is written once whatever the weight')
part(S, TEXT_OF, '" ".join(', '"".join(', 'text_of: the parts are joined without a blank')
part(S, TEXT_OF, '[page["title"]] * weight + [page["body"]]', '[page["body"]] + [page["title"]] * weight', 'text_of: the body stands before the title')
part(S, TEXT_OF, '* weight', '* (weight + 1)', 'text_of: the title is written once too often')
part(S, TEXT_OF, '[page["title"]] * weight', '[page["title"] * weight]', 'text_of: the title is multiplied as a text, and its copies are glued together')
part(S, TEXT_OF, '[page["title"]] * weight', '[page["title"].lower()] * weight', 'text_of: the title is written in small letters')
part(S, TEXT_OF, '+ [page["body"]]', '+ [page["body"]] * weight', 'text_of: the body is written as often as the title')
part(S, TEXT_OF, '[page["title"]] * weight + [page["body"]]', '[page["title"]] * weight + [page.get("body", "")]', 'text_of: a page without a body is taken for one with an empty body')
add(S, 'def text_of(page, weight=WEIGHT):\n', 'def text_of(page, weight=1):\n', 'text_of: the weight is 1 when none is given')

# ---- scored
part(S, SCORED, 'texts.append(text_of(page, weight))', 'texts.append(text_of(page))', 'scored: the weight that is given is not used')
part(S, SCORED, 'texts.append(text_of(page, weight))', 'texts.append(text_of(page, 1))', 'scored: the title is always written once')
part(S, SCORED, 'texts.append(text_of(page, weight))', 'texts.append(page["body"])', 'scored: the title is left out')
part(S, SCORED, 'return scores(query, texts)', 'return scores(query, texts, 1.2, 0.0)', 'scored: the length is switched off')
part(S, SCORED, 'return scores(query, texts)', 'return scores(query.split()[0], texts)', 'scored: only the first word of the query is asked for')
add(S, 'def scored(query, pages, weight=WEIGHT):\n', 'def scored(query, pages, weight=1):\n', 'scored: the weight is 1 when none is given')

# ---- matches
part(S, MATCHES, 'words = text.lower().split()', 'words = text.split()', 'matches: the text keeps its capitals')
part(S, MATCHES, 'for word in set(query.lower().split()):', 'for word in query.lower().split():', 'matches: a word that the query has twice is counted twice')
part(S, MATCHES, 'for word in set(query.lower().split()):', 'for word in set(query.split()):', 'matches: the query keeps its capitals')
part(S, MATCHES, 'found += words.count(word)', 'found += word in words', 'matches: a word is counted once however often it comes')
part(S, MATCHES, 'return found, len(words)', 'return found, len(text)', 'matches: the length is in characters')
part(S, MATCHES, 'return found, len(words)', 'return len(words), found', 'matches: the two values are the other way round')
part(S, MATCHES, 'return found, len(words)', 'return found, len(set(words))', 'matches: a word that comes twice counts once in the length')

# ---- ranked
part(S, RANKED, 'pairs.append((-value, place))', 'pairs.append((value, place))', 'ranked: the worst score comes first')
part(S, RANKED, 'pairs.append((-value, place))', 'pairs.append((-value, -place))', 'ranked: of two pages with one score the later comes first')
part(S, RANKED, 'for value, place in sorted(pairs):', 'for value, place in pairs:', 'ranked: the pages keep their order')
part(S, RANKED, 'for value, place in sorted(pairs):', 'for value, place in sorted(pairs, reverse=True):', 'ranked: the order is turned around')
part(S, RANKED, 'titles.append(pages[place]["title"])', 'titles.append(pages[place]["title"].lower())', 'ranked: the titles are in small letters')
part(S, RANKED, 'enumerate(values)', 'enumerate(values, 1)', 'ranked: the places are counted from 1')
part(S, RANKED, 'pairs.append((-value, place))', 'pairs.append((-round(value, 1), place))', 'ranked: scores that differ after the first place are taken for one score')

# ---- the demonstration of the worked example
add(S, '    shipped = scored(QUERY, PAGES, 1)\n', '    shipped = scored(QUERY, PAGES, 0)\n', 'main: what shipped is shown without the title')
add(S, '    counted = scored(QUERY, PAGES)\n', '    counted = scored(QUERY, PAGES, 4)\n', 'main: the rule is shown with a weight of 4')
add(S, '        few, short = matches(QUERY, text_of(page, 1))\n', '        few, short = matches(QUERY, text_of(page, 0))\n', 'main: the matches as shipped are those of the body')
add(S, '        many, longer = matches(QUERY, text_of(page))\n', '        many, longer = matches(QUERY, text_of(page, 1))\n', 'main: the matches of the rule are those of what shipped')
add(S, '''        print(f"{page['title']:<16}{few:>4} of {short:>2}{old:>6.2f}"''', '''        print(f"{page['title']:<16}{few:>3} of {short:>2}{old:>6.2f}"''', 'main: a column is one narrower')
add(S, '''{few:>4} of {short:>2}{old:>6.2f}"''', '''{few:>4} of {short:>2}{old:>6.1f}"''', 'main: a score is printed with one place')
add(S, '''              f"{many:>6} of {longer:>2}{new:>6.2f}")''', '''              f"{many:>6} of {longer:>2}{old:>6.2f}")''', 'main: the score as shipped is printed twice')
add(S, '''    print(f"as shipped the first three are: {', '.join(ranked(PAGES, shipped)[:3])}")''', '''    print(f"as shipped the first three are: {', '.join(ranked(PAGES, shipped)[:2])}")''', 'main: two pages are named as the first three')
add(S, '''    print(f"with the rule they are:         {', '.join(ranked(PAGES, counted)[:3])}")''', '''    print(f"with the rule they are:         {', '.join(ranked(PAGES, shipped)[:3])}")''', 'main: the order as shipped is printed for the rule')
add(S, '    light = ranked(PAGES, scored(QUERY, PAGES, 2))\n', '    light = ranked(PAGES, scored(QUERY, PAGES, 3))\n', 'main: the light weight is 3')
add(S, '    print(f"with a weight of 2 the first page is still: {light[0]}")', '    print(f"with a weight of 2 the first page is still: {light[1]}")', 'main: the second page is named as the first')
add(S, '''    print(f"{'page':<16}{'as shipped':>16}{'with the rule':>18}")''', '''    print(f"{'page':<16}{'as shipped':>15}{'with the rule':>18}")''', 'main: a head is one to the left')
add(S, '    assert scores(QUERY, []) == [], "nothing to read"\n    print("OK")', '    assert scores(QUERY, []) == [], "nothing to read"\n    print("ok")', 'main: the last word is in small letters')

# ---- the answer of the practice variation
part(P, ANSWER, 'page.get(field, "")', 'page[field]', 'answer: every page is asked for every field')
part(P, ANSWER, '[page.get(field, "")] * times', '[page.get(field, "")]', 'answer: a field is written once whatever its weight')
part(P, ANSWER, '" ".join(parts)', '"".join(parts)', 'answer: the parts are joined without a blank')
part(P, ANSWER, '[page.get(field, "")] * times', '[page.get(field, "") * times]', 'answer: a field is multiplied as a text, and its copies are glued together')
part(P, ANSWER, 'in weights.items():', 'in WEIGHTS.items():', 'answer: the weights that are given are not used')
part(P, ANSWER, 'page.get(field, "")', 'page.get(field, field)', 'answer: a page that lacks a field has the name of the field in its text')
part(P, ANSWER, '* times', '* (times + 1)', 'answer: every field is written once too often')
part(P, ANSWER, '    for field, times in weights.items():\n', '    for field, times in list(weights.items())[:2]:\n', 'answer: only the first two fields are written')
add(P, 'WEIGHTS = {"title": 5, "body": 1, "tags": 3}\n', 'WEIGHTS = {"title": 5, "body": 1, "tags": 1}\n', 'answer: the tags have a weight of 1')
add(P, 'WEIGHTS = {"title": 5, "body": 1, "tags": 3}\n', 'WEIGHTS = {"title": 4, "body": 1, "tags": 3}\n', 'answer: the title has a weight of 4')
add(P, '    if (often, length) != (3, 42):\n', '    if (often, length) != (3, 41):\n', 'answer: the third check wants 41 words')
add(P, '    if alone != (2, 4):\n', '    if alone != (2, 5):\n', 'answer: the fourth check wants 5 words')
add(P, '''        print(f"{page['title']:<19}{often:>4} of {length:>2}{value:>7.2f}")''', '''        print(f"{page['title']:<19}{often:>4} of {length:>2}{value:>7.1f}")''', 'answer: a score is printed with one place')
add(P, '    place = order.index(back["title"]) + 1\n', '    place = order.index(back["title"])\n', 'answer: the place is counted from 0')
add(P, '''    print(f"the first three are: {', '.join(order[:3])}")''', '''    print(f"the first three are: {', '.join(order[:2])}")''', 'answer: two pages are named as the first three')
part(P, SCORES, 'math.log(1 + (len(lists)', 'math.log((len(lists)', 'answer: the weight of a word without the one')
part(P, SCORES, 'having += word in words', 'having += 1', 'answer: every text counts as having the word')
part(P, SCORES, '            if count:\n', '            if count > 1:\n', 'answer: a word that comes once adds nothing')
part(P, SCORES, 'b * len(words) / mean', 'b * len(words)', 'answer: the length is not compared with the mean')
part(P, P_SCORED, 'texts.append(text_of(page, weights))', 'texts.append(text_of(page))', 'answer: scored does not use the weights that are given')
part(P, MATCHES, 'found += words.count(word)', 'found += word in words', 'answer: a match is counted once however often the word comes')
part(P, RANKED, 'pairs.append((-value, place))', 'pairs.append((value, place))', 'answer: the worst score comes first')
add(P, '    {"title": "Send an item back", "tags": "refund returns",\n', '    {"title": "Send an item back", "tags": "returns",\n', 'answer: the tags of the seventh page have no word of the query')

# ---- the practice file as it ships
part(ST, STUB, '[page["title"]] * weights["title"]', '[page["title"]]', 'starter: the title is written once whatever its weight')
part(ST, STUB, '[page["body"]] * weights["body"]', '[page["body"]]', 'starter: the body is written once whatever its weight')
part(ST, STUB, '" ".join(', '"".join(', 'starter: the parts are joined without a blank')
add(ST, '        text_of(PAGES[2])\n', '        text_of(PAGES[0])\n', 'starter: the first check asks a page that has tags')
add(ST, '    try:\n        text_of(PAGES[2])\n    except KeyError:\n', '    try:\n        text_of(PAGES[2])\n    except TypeError:\n', 'starter: the first check waits for another error')
add(ST, '"that lacks a field has no words in it")\n        sys.exit(1)', '"that lacks a field has no words in it")\n        sys.exit(2)', 'starter: the first check exits with 2')
add(ST, '    if often == 0:\n', '    if often < 0:\n', 'starter: the second check never fires')
add(ST, '''"tags have the word refund")\n        sys.exit(1)''', '''"tags have the word refund")\n        sys.exit(2)''', 'starter: the second check exits with 2')
add(ST, '''"tags have the word refund")''', '''"tags have a word of it")''', 'starter: another second message')
add(ST, '    if (often, length) != (3, 42):\n', '    if (often, length) != (3, 43):\n', 'starter: the third check wants 43 words')
add(ST, '    if (often, length) != (3, 42):\n', '    if often != 3:\n', 'starter: the third check does not look at the length')
add(ST, '''f"{often} and the words {length}; its tags have the word once and their weight "''', '''f"{length} and the words {often}; its tags have the word once and their weight "''', 'starter: the third message has its two numbers the other way round')
add(ST, '''"three times")\n        sys.exit(1)''', '''"three times")\n        sys.exit(2)''', 'starter: the third check exits with 2')
add(ST, '        alone = matches(QUERY, text_of(back, {"tags": 2}))\n', '        alone = matches(QUERY, text_of(back, {"tags": 1}))\n', 'starter: the fourth check asks with a weight of 1')
add(ST, '        alone = matches(QUERY, text_of(back, {"tags": 2}))\n    except KeyError:\n', '        alone = matches(QUERY, text_of(back, {"tags": 2}))\n    except TypeError:\n', 'starter: the fourth check waits for another error')
add(ST, '''"of the text are those that have a weight, and no others")\n        sys.exit(1)''', '''"of the text are those that have a weight, and no others")\n        sys.exit(2)''', 'starter: the fourth check exits with 2 for an error')
add(ST, '    if alone != (2, 4):\n', '    if alone[0] != 2:\n', 'starter: the fourth check does not look at the length')
add(ST, '''f"{alone[0]} and the words {alone[1]} in the text of the page Send an item back; "''', '''f"{alone[1]} and the words {alone[0]} in the text of the page Send an item back; "''', 'starter: the fourth message has its two numbers the other way round')
add(ST, '''"its two tags twice are 4 words with the word refund 2 times")\n        sys.exit(1)''', '''"its two tags twice are 4 words with the word refund 2 times")\n        sys.exit(2)''', 'starter: the fourth check exits with 2 for a count')
add(ST, '    back = PAGES[6]\n', '    back = PAGES[5]\n', 'starter: the checks follow another page')
add(ST, '    {"title": "Send an item back", "tags": "refund returns",\n', '    {"title": "Send an item back", "tags": "refund",\n', 'starter: the seventh page has one tag')
add(ST, '    {"title": "Gift cards", "body": "there is no refund on gift cards"},', '    {"title": "Gift cards", "tags": "cards", "body": "there is no refund on gift cards"},', 'starter: the page about gift cards has tags')
add(ST, 'WEIGHTS = {"title": 5, "body": 1, "tags": 3}\n', 'WEIGHTS = {"title": 5, "body": 1, "tags": 2}\n', 'starter: the tags have a weight of 2')
part(ST, SCORES, 'worth * count * (k + 1) /', 'worth * count * k /', 'starter: k in place of k and one above')
part(ST, P_SCORED, 'return scores(query, texts)', 'return scores(query, texts, 1.2, 0.0)', 'starter: scored switches the length off')
part(ST, MATCHES, 'return found, len(words)', 'return found, len(text)', 'starter: the length of a text is in characters')
part(ST, RANKED, 'for value, place in sorted(pairs):', 'for value, place in pairs:', 'starter: the pages keep their order')
add(ST, '''    print(f"the page Send an item back is now number {place} of {len(PAGES)}")''', '''    print(f"the page Send an item back is now number {place} of {len(order) - 1}")''', 'starter: the last line counts one page fewer')

out = pathlib.Path(sys.argv[1])
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
