"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/move-the-spans-when-you-clean-the-text/python/src/moved_spans')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    assert all(one["what"] != what for one in M), what
    M.append({"file": file, "old": old, "new": new, "what": what})

S, P, ST = 'solution.py', 'practice_answer.py', 'starter.py'
LOOP = ('    letters = []\n    kept = []\n    for place, letter in enumerate(text):\n        if letter.isspace():\n            if letters and letters[-1] != " ":\n                letters.append(" ")\n                kept.append(place)\n'
        '            continue\n        letters.append(letter)\n        kept.append(place)\n    if letters and letters[-1] == " ":\n        letters.pop()\n        kept.pop()\n    return "".join(letters), kept\n')
MOVED = '    return bisect.bisect_left(kept, start), bisect.bisect_left(kept, end), label\n'
MARKED = '    start, end, label = span\n    return text[start:end]\n'

def body(file, part, other, what):
    """A change inside cleaned as the worked example and the starter have it."""
    assert part in LOOP, what
    add(file, LOOP, LOOP.replace(part, other), what)

# ---- the data of the worked example
add(S, 'is late.  Send it', 'is late. Send it', 'data: one space after the first sentence')
add(S, 'Ana Ruiz,\\n    12 Mill', 'Ana Ruiz,\\n  12 Mill', 'data: two spaces before the address')
add(S, 'Lane.\\n\\nThank you"', 'Lane.\\n\\nThank you "', 'data: a space at the end of the ticket')
add(S, 'SPANS = [(6, 12, "order"), (34, 42, "name"), (48, 60, "address")]', 'SPANS = [(6, 12, "order"), (33, 41, "name"), (48, 60, "address")]', 'data: the span of the name is one place early')
add(S, 'SPANS = [(6, 12, "order"), (34, 42, "name"), (48, 60, "address")]', 'SPANS = [(6, 11, "order"), (34, 42, "name"), (48, 60, "address")]', 'data: the span of the order number is one character short')
add(S, 'SPANS = [(6, 12, "order"), (34, 42, "name"), (48, 60, "address")]', 'SPANS = [(6, 12, "order"), (34, 42, "name"), (48, 60, "place")]', 'data: the address has another label')
add(S, 'SPANS = [(6, 12, "order"), (34, 42, "name"), (48, 60, "address")]', 'SPANS = [(6, 12, "order"), (48, 60, "address"), (34, 42, "name")]', 'data: the spans in another order')

# ---- cleaned
body(S, 'if letter.isspace():', 'if letter == " ":', 'cleaned: only a space is a blank')
body(S, 'if letter.isspace():', 'if letter in " \\n":', 'cleaned: a tab is no blank')
body(S, 'if letter.isspace():', 'if not letter.isalnum():', 'cleaned: every character that is no letter and no digit is a blank')
body(S, 'if letters and letters[-1] != " ":', 'if letters:', 'cleaned: every blank is kept as a space')
body(S, 'if letters and letters[-1] != " ":', 'if letters[-1:] != [" "]:', 'cleaned: a blank at the start is kept')
body(S, '                letters.append(" ")\n', '                letters.append(letter)\n', 'cleaned: the first blank of a run is kept as it is')
body(S, '                letters.append(" ")\n                kept.append(place)\n', '                letters.append(" ")\n', 'cleaned: a space has no place')
body(S, '                letters.append(" ")\n                kept.append(place)\n', '                letters.append(" ")\n                kept.append(place + 1)\n', 'cleaned: a space has the place after its own')
body(S, '            continue\n', '', 'cleaned: a blank is kept as a letter as well')
body(S, '            continue\n        letters.append(letter)\n        kept.append(place)\n', '            continue\n        letters.append(letter)\n        kept.append(place + 1)\n', 'cleaned: the places of the letters are counted from 1')
body(S, '            continue\n        letters.append(letter)\n        kept.append(place)\n', '            continue\n        letters.append(letter)\n        kept.append(len(kept))\n', 'cleaned: a letter has its place in the cleaned text')
body(S, '    if letters and letters[-1] == " ":\n        letters.pop()\n        kept.pop()\n', '', 'cleaned: a blank at the end is kept')
body(S, '        letters.pop()\n        kept.pop()\n', '        letters.pop()\n', 'cleaned: the place of a blank at the end stays')
body(S, '        letters.pop()\n        kept.pop()\n', '        kept.pop()\n', 'cleaned: a blank at the end stays without a place')
body(S, 'return "".join(letters), kept', 'return " ".join(letters), kept', 'cleaned: a space between all characters')
body(S, 'return "".join(letters), kept', 'return "".join(letters), list(range(len(kept)))', 'cleaned: the places are those of the cleaned text')
body(S, 'return "".join(letters), kept', 'return "".join(letters).lower(), kept', 'cleaned: the text in small letters')
body(S, 'for place, letter in enumerate(text):', 'for place, letter in enumerate(text.lstrip()):', 'cleaned: the places are counted without the blanks at the start')
body(S, 'for place, letter in enumerate(text):', 'for place, letter in enumerate(text[:-1]):', 'cleaned: the last character is not read')
body(S, 'if letters and letters[-1] == " ":', 'if letters:', 'cleaned: the last character is taken off, whatever it is')
body(S, '    kept = []\n', '    kept = [0]\n', 'cleaned: a place too many at the start')

# ---- moved and marked
add(S, MOVED, MOVED.replace('bisect.bisect_left(kept, start),', 'bisect.bisect_right(kept, start),'), 'moved: a span that begins at a kept character begins after it')
add(S, MOVED, MOVED.replace('bisect.bisect_left(kept, end),', 'bisect.bisect_right(kept, end),'), 'moved: a span takes the character at its end along')
add(S, MOVED, MOVED.replace('bisect.bisect_left(kept, start),', 'start,'), 'moved: the start stays where it was')
add(S, MOVED, MOVED.replace('bisect.bisect_left(kept, end),', 'end,'), 'moved: the end stays where it was')
add(S, MOVED, MOVED.replace('bisect.bisect_left(kept, end),', 'bisect.bisect_left(kept, start) + end - start,'), 'moved: a span keeps its length, also when blanks inside it were taken out')
add(S, MOVED, MOVED.replace('bisect.bisect_left(kept, start), bisect.bisect_left(kept, end)', 'bisect.bisect_left(kept, end), bisect.bisect_left(kept, start)'), 'moved: the start and the end are swapped')
add(S, MOVED, MOVED.replace(', label\n', ', "span"\n'), 'moved: the label is lost')
add(S, MOVED, MOVED.replace('bisect.bisect_left(kept, start),', 'bisect.bisect_left(kept, start - 1),'), 'moved: the kept characters before the place before the start are counted')
add(S, MOVED, MOVED.replace('bisect.bisect_left(kept, end),', 'bisect.bisect_left(kept, end - 1) + 1,'), 'moved: the end is the last character of the span and one more')
add(S, MOVED, MOVED.replace('bisect.bisect_left(kept, start),', 'min(start, bisect.bisect_left(kept, start) + 1),'), 'moved: a span moves one place less than it should')
add(S, MARKED, MARKED.replace('text[start:end]', 'text[start:end + 1]'), 'marked: one character more')
add(S, MARKED, MARKED.replace('text[start:end]', 'text[start + 1:end]'), 'marked: the first character is left out')
add(S, MARKED, MARKED.replace('text[start:end]', 'text[start:]'), 'marked: all the text from the start')
add(S, MARKED, MARKED.replace('text[start:end]', 'text[start:end].strip()'), 'marked: the blanks at the ends of a piece are cut')

# ---- the demonstration
add(S, '    shipped = " ".join(TEXT.split())\n', '    shipped = TEXT\n', 'output: as shipped the text is not cleaned')
add(S, '    shipped = " ".join(TEXT.split())\n', '    shipped = " ".join(TEXT.split(" "))\n', 'output: as shipped only single spaces are split at')
add(S, 'f"{len(TEXT)} characters as they came, {len(clean)} after cleaning, "', 'f"{len(TEXT)} characters as they came, {len(TEXT) - len(clean)} after cleaning, "', 'output: the characters that were taken out are given as those that are left')
add(S, 'f"and {len(SPANS)} spans")', 'f"and {len(SPANS)} span")', 'output: spans in the singular')
add(S, "{'marked':<16}{'as shipped':<16}with the rule", "{'marked':<15}{'as shipped':<16}with the rule", 'output: a narrower column in the head')
add(S, '        now = marked(clean, moved(span, kept))\n', '        now = marked(clean, span)\n', 'output: with the rule the old places are used')
add(S, '        now = marked(clean, moved(span, kept))\n', '        now = marked(TEXT, moved(span, kept))\n', 'output: the moved span is read in the text as it came')
add(S, '        right += marked(shipped, span) == was\n', '        right += marked(shipped, span) != was\n', 'output: the spans that are wrong are counted as right')
add(S, '        right += marked(shipped, span) == was\n', '        right += 1\n', 'output: every span is counted as right')
add(S, "{span[2]:<9}{was!r:<16}{marked(shipped, span)!r:<16}{now!r}", "{span[2]:<8}{was!r:<16}{marked(shipped, span)!r:<16}{now!r}", 'output: a narrower column for the label')
add(S, "{span[2]:<9}{was!r:<16}{marked(shipped, span)!r:<16}{now!r}", "{span[2]:<9}{was:<16}{marked(shipped, span)!r:<16}{now!r}", 'output: what was marked without quotes')
add(S, "{span[2]:<9}{was!r:<16}{marked(shipped, span)!r:<16}{now!r}", "{span[2]:<9}{was!r:<16}{marked(shipped, span)!r:<16}{now}", 'output: what the rule marks without quotes')
add(S, "{span[2]:<9}{was!r:<16}{marked(shipped, span)!r:<16}{now!r}", "{span[2]:<9}{was!r:<16}{now!r:<16}{marked(shipped, span)!r}", 'output: the last two columns are swapped')
add(S, 'spans still marks its text, and no line failed")', 'spans still marks its text")', 'output: a shorter line for what shipped')
add(S, 'f"with the rule the name at {SPANS[1][:2]} is now at {moved(SPANS[1], kept)[:2]}, "', 'f"with the rule the name at {SPANS[1][:2]} is now at {moved(SPANS[1], kept)}, "', 'output: the moved name with its label')
add(S, 'f"with the rule the name at {SPANS[1][:2]} is now at {moved(SPANS[1], kept)[:2]}, "', 'f"with the rule the name at {SPANS[1][:2]} is now at {SPANS[1][:2]}, "', 'output: the name is said to stay')
add(S, 'f"and the address at {SPANS[2][:2]} at {moved(SPANS[2], kept)[:2]}")', 'f"and the address at {SPANS[2][:2]} at {moved(SPANS[1], kept)[:2]}")', 'output: the address is said to move where the name went')
add(S, '    print("OK")\n', '    print("ok")\n', 'output: OK in small letters')

# ---- the answer of the practice variation
A = '        if letter in DROP:\n            continue\n'
add(P, A, '', 'answer file: the characters that cannot be seen are kept')
add(P, A, A.replace('if letter in DROP:', 'if letter in DROP[:1]:'), 'answer file: only the space of no width is left out')
add(P, A, A.replace('if letter in DROP:', 'if letter in DROP or letter == "-":'), 'answer file: a hyphen is left out as well')
add(P, A, A.replace('            continue\n', '            letters.append("")\n            kept.append(place)\n            continue\n'), 'answer file: a character that is left out keeps its place')
add(P, A + '        if letter.isspace():\n            if letters and letters[-1] != " ":', '        if letter in DROP:\n            letter = " "\n        if letter.isspace():\n            if letters and letters[-1] != " ":', 'answer file: a character that cannot be seen becomes a blank')
add(P, 'DROP = "\\u200b\\u00ad\\ufeff"\n', 'DROP = "\\u200b\\u00ad"\n', 'answer file: the mark at the start of a file is kept')
add(P, 'DROP = "\\u200b\\u00ad\\ufeff"\n', 'DROP = "\\u200b\\ufeff"\n', 'answer file: a soft hyphen is kept')
add(P, 'SPANS = [(7, 14, "order"), (38, 46, "name"), (52, 65, "address")]', 'SPANS = [(7, 13, "order"), (38, 46, "name"), (52, 65, "address")]', 'answer file: the span of the order number is one character short')
add(P, 'Send it to \\u200b Ana Ruiz', 'Send it to Ana Ruiz', 'answer file: no character stands between two blanks')
add(P, '            if letters and letters[-1] != " ":\n', '            if letters:\n', 'answer file: every blank is kept as a space')
add(P, '            continue\n        letters.append(letter)\n        kept.append(place)\n', '            continue\n        letters.append(letter)\n        kept.append(len(kept))\n', 'answer file: a letter has its place in the cleaned text')
add(P, '    if letters and letters[-1] == " ":\n        letters.pop()\n        kept.pop()\n', '', 'answer file: a blank at the end is kept')
add(P, MOVED, MOVED.replace('bisect.bisect_left(kept, end),', 'bisect.bisect_right(kept, end),'), 'answer file: a span takes the character at its end along')
add(P, MOVED, MOVED.replace('bisect.bisect_left(kept, start),', 'start,'), 'answer file: the start of a span stays where it was')
add(P, MARKED, MARKED.replace('text[start:end]', 'text[start:end + 1]'), 'answer file: one character more is marked')
add(P, '        count += letter in DROP\n', '        count += 1\n', 'answer file: every character is counted as one that cannot be seen')
add(P, 'f"{len(TEXT)} characters as they came, {unseen(TEXT)} of them cannot be seen; "', 'f"{len(TEXT)} characters as they came, {unseen(clean)} of them cannot be seen; "', 'answer file: the characters that cannot be seen are counted in the cleaned text')
add(P, 'f"{len(clean)} after cleaning")', 'f"{len(kept) - 1} after cleaning")', 'answer file: one character fewer is said to be left')
add(P, 'f"{marked(clean, moved(SPANS[1], kept))!r} and {marked(clean, moved(SPANS[2], kept))!r}")', 'f"{marked(clean, moved(SPANS[1], kept))!r} and {marked(clean, moved(SPANS[1], kept))!r}")', 'answer file: the name is printed in the place of the address')
add(P, '    print(f"the spans mark {marked(clean, moved(SPANS[0], kept))!r}, "', '    print(f"the spans mark {marked(TEXT, SPANS[0])!a}, "', 'answer file: the order number is printed as it came')

# ---- the practice file as shipped
ST_LOOP = LOOP
add(ST, ST_LOOP, ST_LOOP.replace('        if letter.isspace():\n            if letters and letters[-1] != " ":', '        if letter in DROP:\n            continue\n        if letter.isspace():\n            if letters and letters[-1] != " ":'), 'starter: as shipped the characters are left out')
add(ST, ST_LOOP, ST_LOOP.replace('if letters and letters[-1] != " ":', 'if letters:'), 'starter: as shipped every blank is kept as a space')
add(ST, ST_LOOP, ST_LOOP.replace('return "".join(letters), kept', 'return "".join(letters), kept[:-1]'), 'starter: as shipped a place is missing')
add(ST, 'DROP = "\\u200b\\u00ad\\ufeff"\n', 'DROP = "\\u200b\\u00ad"\n', 'starter: the mark at the start of a file is no character to leave out')
add(ST, 'WANTED = "Order A-5512 is late. Send it to Ana Ruiz, 12 Mill Lane. Thank you"', 'WANTED = "Order A-5512 is late. Send it to Ana Ruiz, 12 Mill Lane. Thank you."', 'starter: the wanted text ends with a full stop')
add(ST, '        count += letter in DROP\n', '        count += letter not in DROP\n', 'starter: the characters that can be seen are counted')
add(ST, '    if unseen(clean) > 0:\n', '    if unseen(clean) > 2:\n', 'starter: the first check lets two such characters pass')
add(ST, 'f"the order number reads {ascii(marked(clean, moved(SPANS[0], kept)))}")\n        sys.exit(1)', 'f"the order number reads {ascii(marked(clean, moved(SPANS[0], kept)))}")\n        sys.exit(0)', 'starter: the failed check as shipped exits with 0')
add(ST, 'f"the order number reads {ascii(marked(clean, moved(SPANS[0], kept)))}")', 'f"the order number reads {ascii(marked(clean, moved(SPANS[1], kept)))}")', 'starter: the message gives the name for the order number')
add(ST, 'print(f"NOT OK: the cleaned text still has {unseen(clean)} characters that cannot be seen; "', 'print(f"NOT OK: the cleaned text still has {unseen(TEXT)} characters that cannot be seen; "', 'starter: the first message counts the characters of the ticket as it came')
add(ST, '    if len(kept) != len(clean):\n', '    if len(kept) < len(clean):\n', 'starter: the second check lets too many places pass')
add(ST, 'print(f"NOT OK: kept has {len(kept)} places for {len(clean)} characters; "', 'print(f"NOT OK: kept has {len(clean)} places for {len(kept)} characters; "', 'starter: the second message swaps its two numbers')
add(ST, '        if letter != " " and TEXT[place] != letter:\n', '        if letter != " " and TEXT[place] != letter and place > 0:\n', 'starter: the third check does not look at the first place')
add(ST, '        if letter != " " and TEXT[place] != letter:\n', '        if TEXT[place] != letter:\n', 'starter: the third check holds a line end that became a space to be wrong')
add(ST, 'print(f"NOT OK: kept gives {letter!r} the place {place}, where the text has "', 'print(f"NOT OK: kept gives {letter!r} the place {place + 1}, where the text has "', 'starter: the third message counts places from 1')
add(ST, '    if "  " in clean:\n', '    if "   " in clean:\n', 'starter: the fourth check looks for three spaces')
add(ST, '"left out between two blanks must not keep them apart")\n        sys.exit(1)', '"left out between two blanks must not keep them apart")\n        sys.exit(2)', 'starter: the fourth check exits with 2')
add(ST, '    if clean != WANTED:\n', '    if len(clean) > len(WANTED):\n', 'starter: the last check lets a shorter text pass')
add(ST, 'print(f"NOT OK: the cleaned text is {ascii(clean)}; "', 'print(f"NOT OK: the cleaned text is {ascii(WANTED)}; "', 'starter: the last message shows the wanted text')
add(ST, 'f"{marked(clean, moved(SPANS[1], kept))!r} and {marked(clean, moved(SPANS[2], kept))!r}")', 'f"{marked(clean, moved(SPANS[0], kept))!r} and {marked(clean, moved(SPANS[2], kept))!r}")', 'starter: the name is printed as the order number')
add(ST, MOVED, MOVED.replace('bisect.bisect_left(kept, start),', 'bisect.bisect_right(kept, start),'), 'starter: a span that begins at a kept character begins after it')

out = pathlib.Path(sys.argv[1])
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
