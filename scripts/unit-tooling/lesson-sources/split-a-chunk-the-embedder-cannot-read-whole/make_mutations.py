"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/split-a-chunk-the-embedder-cannot-read-whole/python/src/embed_limit')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
add(S, 'LIMIT = 20 ', 'LIMIT = 16 ', 'data: an embedder that reads 16 words')
add(S, 'LIMIT = 20 ', 'LIMIT = 42 ', 'data: an embedder that reads every chunk whole')
add(S, '"be", "can", "that", "for",', '"be", "can", "for",', 'data: one stop word fewer')
add(S, '("cards", "A closed card can be replaced on the billing page."),', '("cards", "A card can be replaced on the billing page."),', 'data: the cards chunk does not say closed')
add(S, '("for how many days is a download link valid", "exports"),', '("for how many days is a download link valid", "links"),', 'data: another chunk answers a question')
add(S, '"A transfer by wire can be requested from billing within thirty days."),', '"A transfer by wire can be requested from billing."),', 'data: a shorter last sentence')
W = 'return text.lower().replace(".", " ").replace(",", " ").split()'
add(S, W, 'return text.lower().replace(",", " ").split()', 'words_of: periods stay on the words')
add(S, W, 'return text.lower().replace(".", " ").split()', 'words_of: commas stay on the words')
add(S, W, 'return text.replace(".", " ").replace(",", " ").split()', 'words_of: capitals stay')
E = '''    vector = set()
    for word in words[:LIMIT]:
        if word not in STOP:
            vector.add(word)
    return vector
'''
add(S, E, E.replace('for word in words[:LIMIT]:', 'for word in words:'), 'embed: every word is read')
add(S, E, E.replace('for word in words[:LIMIT]:', 'for word in words[LIMIT:]:'), 'embed: the words after the limit are read')
add(S, E, E.replace('for word in words[:LIMIT]:', 'for word in words[:LIMIT - 1]:'), 'embed: one word fewer is read')
add(S, E, E.replace('for word in words[:LIMIT]:', 'for word in words[:LIMIT + 1]:'), 'embed: one word more is read')
add(S, E, E.replace('if word not in STOP:', 'if word in STOP:'), 'embed: only the stop words are kept')
add(S, E, E.replace('        if word not in STOP:\n            vector.add(word)\n', '        vector.add(word)\n'), 'embed: the stop words are kept')
MA = '''    if not asked or not vector:
        return 0.0
    return len(asked & vector) / math.sqrt(len(asked) * len(vector))
'''
add(S, MA, MA.replace('    if not asked or not vector:\n        return 0.0\n', ''), 'match: an empty vector divides by zero')
add(S, MA, MA.replace('math.sqrt(len(asked) * len(vector))', 'math.sqrt(len(asked) + len(vector))'), 'match: the sizes are added')
add(S, MA, MA.replace('/ math.sqrt(len(asked) * len(vector))', '/ len(vector)'), 'match: the share of the vector')
add(S, MA, MA.replace('/ math.sqrt(len(asked) * len(vector))', '/ len(asked)'), 'match: the share of the question, whatever the size of the vector')
add(S, MA, MA.replace('len(asked & vector) /', 'len(asked | vector) /'), 'match: the words of both, and not the shared ones')
add(S, MA, MA.replace('/ math.sqrt(len(asked) * len(vector))', '/ (len(asked) * len(vector))'), 'match: no square root')
add(S, '        index.append((name, embed(words_of(text))))\n', '        index.append((name, embed(words_of(text)[LIMIT:])))\n', 'as shipped: the vector of what the embedder would not read')
add(S, '        index.append((name, embed(words_of(text))))\n', '        index.append((text, embed(words_of(text))))\n', 'as shipped: the text stands where the name should')
P = '''    parts = []
    piece = []
    for sentence in text.split(". "):
        words = words_of(sentence)
        if len(words) > limit:
            raise ValueError(f"a sentence of {len(words)} words does not fit into {limit}")
        if len(piece) + len(words) > limit:
            parts.append(piece)
            piece = []
        piece = piece + words
    if piece:
        parts.append(piece)
    return parts
'''
add(S, P, P.replace('for sentence in text.split(". "):', 'for sentence in text.split(" "):'), 'pieces: every word is a sentence, so the cut is by count')
add(S, P, P.replace('        if len(words) > limit:\n            raise', '        if len(words) >= limit:\n            raise'), 'pieces: a sentence of exactly the limit is refused')
add(S, P, P.replace('        if len(words) > limit:\n            raise ValueError(f"a sentence of {len(words)} words does not fit into {limit}")\n', ''), 'pieces: a sentence that does not fit is kept whole')
add(S, P, P.replace('{len(words)} words does not fit into {limit}', '{limit} words does not fit into {len(words)}'), 'pieces: the error names the numbers the wrong way round')
add(S, P, P.replace('if len(piece) + len(words) > limit:', 'if len(piece) + len(words) >= limit:'), 'pieces: two sentences that fill the limit exactly are not packed')
add(S, P, P.replace('if len(piece) + len(words) > limit:', 'if len(piece) + len(words) > limit + 1:'), 'pieces: a piece may be one word over the limit')
add(S, P, P.replace('        if len(piece) + len(words) > limit:\n', '        if piece:\n'), 'pieces: every sentence is a piece of its own')
add(S, P, P.replace('            parts.append(piece)\n            piece = []\n        piece = piece + words', '            parts.append(piece)\n        piece = piece + words'), 'pieces: the piece is not started again')
add(S, P, P.replace('        piece = piece + words\n', '        piece = words\n'), 'pieces: a sentence takes the place of what was packed')
add(S, P, P.replace('    if piece:\n        parts.append(piece)\n    return parts', '    return parts'), 'pieces: the last piece is left out')
add(S, P, P.replace('    if piece:\n        parts.append(piece)\n    return parts', '    parts.append(piece)\n    return parts'), 'pieces: an empty text gives an empty piece')
R = '''        for piece in pieces(text, LIMIT):
            index.append((name, embed(piece)))
'''
add(S, R, R.replace('pieces(text, LIMIT):', 'pieces(text, LIMIT)[:1]:'), 'the rule: only the first piece gets a vector')
add(S, R, R.replace('embed(piece)', 'embed(words_of(text))'), 'the rule: every piece gets the vector of the whole chunk')
add(S, R, R.replace('pieces(text, LIMIT):', 'pieces(text, LIMIT * 2):'), 'the rule: the pieces are measured against twice the limit')
add(S, R, R.replace('index.append((name, embed(piece)))', 'index.append((" ".join(piece), embed(piece)))'), 'the rule: a piece stands under its own text, and not under the name of its chunk')
SE = '''    asked = embed(words_of(question))
    best = (0.0, None)
    for name, vector in index:
        score = match(asked, vector)
        if score > best[0]:
            best = (score, name)
    return best[1]
'''
add(S, SE, SE.replace('asked = embed(words_of(question))', 'asked = set(words_of(question))'), 'search: the stop words of the question count')
add(S, SE, SE.replace('best = (0.0, None)', 'best = (0.0, "")'), 'search: an empty name when nothing matches')
add(S, SE, SE.replace('if score > best[0]:', 'if score >= best[0]:'), 'search: of two equal matches the last')
add(S, SE, SE.replace('if score > best[0]:', 'if score < best[0]:'), 'search: nothing is ever better')
add(S, SE, SE.replace('return best[1]', 'return best[0]'), 'search: the score, and not the name')
add(S, SE, SE.replace('best = (0.0, None)', 'best = (0.2, None)'), 'search: a match under 0.2 does not count')
N = '        lost += max(0, len(words_of(text)) - LIMIT)\n'
add(S, N, '        lost += len(words_of(text)) - LIMIT\n', 'never read: a short chunk takes words off')
add(S, N, '        lost += max(0, LIMIT - len(words_of(text)))\n', 'never read: the room that short chunks leave')
add(S, N, '        lost += max(1, len(words_of(text)) - LIMIT)\n', 'never read: at least one word for every chunk')
add(S, '{min(count, LIMIT):>5} {len(pieces(text, LIMIT)):>7}")', '{max(count, LIMIT):>5} {len(pieces(text, LIMIT)):>7}")', 'output: the larger of the words and the limit is printed as read')
add(S, '    print(f"the rule: {len(ruled)} vectors; every word is in a vector")\n', '    print(f"the rule: {len(shipped)} vectors; every word is in a vector")\n', 'output: the vectors as shipped are printed for the rule')
add(S, '{lost} of {total} words are in no vector")', '{total} of {lost} words are in no vector")', 'output: the two counts are changed over')
add(S, 'found = {"as shipped": search(question, shipped), "the rule": search(question, ruled)}', 'found = {"as shipped": search(question, shipped), "the rule": search(question, shipped)}', 'output: both columns search the index that shipped')
add(S, '            if found[way] == gold:\n', '            if found[way] != gold:\n', 'output: the wrong answers are counted as right')
add(S, '''{found['as shipped']:<11} {found['the rule']}")''', '''{found['the rule']:<11} {found['as shipped']}")''', 'output: the two columns are changed over')
add(S, '    assert right == {"as shipped": 2, "the rule": 5}, "the questions that each way answers"\n', '    assert right == {"as shipped": 3, "the rule": 5}, "the questions that each way answers"\n', 'assert: another count')
add(S, '    assert lost == 55, "the words that the embedder dropped"\n', '    assert lost == 54, "the words that the embedder dropped"\n', 'assert: another number of words')

for F in ('starter.py', 'practice_answer.py'):
    add(F, 'LIMIT = 20 ', 'LIMIT = 16 ', f'{F}: a limit of 16')
    add(F, 'which can take up to ten business days', 'which can take up to ten days', f'{F}: a long sentence of 44 words')
    add(F, 'Seats can be added at any time. "', 'Seats can be added. "', f'{F}: a shorter second sentence')
    add(F, '        shown.append(str(len(piece)))\n', '        shown.append(str(len(piece) + 1))\n', f'{F}: the sizes are printed one too high')
    add(F, '    return ", ".join(shown)\n', '    return " ".join(shown)\n', f'{F}: the sizes are printed without commas')

A = 'practice_answer.py'
AN = '''        if len(words) > limit:
            if piece:
                parts.append(piece)
                piece = []
            start = 0
            for left in range(math.ceil(len(words) / limit), 0, -1):
                size = math.ceil((len(words) - start) / left)
                parts.append(words[start:start + size])
                start += size
            continue
'''
add(A, AN, AN.replace('range(math.ceil(len(words) / limit), 0, -1)', 'range(math.ceil(len(words) / limit) + 1, 0, -1)'), 'answer: one part more than fit')
add(A, AN, AN.replace('range(math.ceil(len(words) / limit), 0, -1)', 'range(len(words) // limit, 0, -1)'), 'answer: one part too few, so a part is over the limit')
add(A, AN, AN.replace('size = math.ceil((len(words) - start) / left)', 'size = limit'), 'answer: a cut every limit words')
add(A, AN, AN.replace('size = math.ceil((len(words) - start) / left)', 'size = math.ceil(len(words) / left)'), 'answer: the size is taken from the whole sentence every time')
add(A, AN, AN.replace('parts.append(words[start:start + size])', 'parts.append(words[start:start + size - 1])'), 'answer: the last word of every part is lost')
add(A, AN, AN.replace('                start += size\n', '                start += size + 1\n'), 'answer: a word is skipped after every part')
add(A, AN, AN.replace('            continue\n', ''), 'answer: the long sentence is also packed whole')
add(A, AN, AN.replace('            if piece:\n                parts.append(piece)\n                piece = []\n', ''), 'answer: what was packed before the long sentence comes after it')
add(A, AN, AN.replace('                parts.append(piece)\n                piece = []\n            start = 0', '                parts.append(piece)\n            start = 0'), 'answer: what was packed before the long sentence is put away twice')
# Not in this list, because they change nothing that can be seen: a size that is rounded down in place of up gives
# the same parts with the longer one last, and a sentence of exactly the limit that is cut into one part stands
# alone just as it does when it is packed.

ST = 'starter.py'
# A check that is weaker lets the answer pass as before, so these are changes of the practice file alone: the test
# of the two files' text holds the checks of the answer to those of the starter.
add(ST, 'return text.lower().replace(".", " ").replace(",", " ").split()', 'return text.lower().replace(".", " ").split()', 'starter: commas stay on the words')
add(ST, '        if len(words) > limit:\n            raise ValueError(f"a sentence of {len(words)} words does not fit into {limit}")\n', '', 'starter: as shipped the long sentence is kept whole')
add(ST, 'f"got ValueError: {error}")\n        sys.exit(1)', 'f"got ValueError: {error}")\n        sys.exit(0)', 'starter: the failed check as shipped exits with 0')
add(ST, '    if joined != words_of(TEXT) or longest > LIMIT:\n', '    if longest > LIMIT:\n', 'starter: the second check does not look at the words')
add(ST, '    if joined != words_of(TEXT) or longest > LIMIT:\n', '    if joined != words_of(TEXT):\n', 'starter: the second check does not look at the lengths')
add(ST, '    if sizes(got) != "15, 15, 15":\n', '    if len(got) != 3:\n', 'starter: the third check counts the parts and does not measure them')
add(ST, '    if len(got) != 7 or shortest < 6:\n', '    if len(got) != 7:\n', 'starter: the fourth check lets a part of one word pass')
add(ST, '    if sizes(got) != "17, 15, 15, 15, 9":\n', '    if len(got) < 5:\n', 'starter: the last check lets every sentence stand alone')

out = pathlib.Path(sys.argv[1])
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
