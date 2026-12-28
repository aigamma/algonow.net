"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/one-prompt-template-for-training-and-serving/python/src/one_template')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
add(S, 'END = "<end>"\n', 'END = "<stop>"\n', 'data: another end token')
add(S, '("assistant", "refunds take five days")', '("assistant", "refunds take ten days")', 'data: another answer')
add(S, '    [("user", "can I change my plan"), ("assistant", "yes, under billing"),\n     ("user", "when does it start"), ("assistant", "with the next invoice")],\n',
    '    [("user", "can I change my plan"), ("assistant", "yes, under billing")],\n', 'data: no chat has an earlier answer')
add(S, '    [("user", "my export is empty"), ("assistant", "choose a wider date range")],\n', '', 'data: three chats')
add(S, '("user", "how do I reset my password")', '("user", "how do I reset it")', 'data: a shorter question')

RENDER = '''    text = ""
    for role, words in messages:
        if role == "assistant":
            text += f"{role}: {words} {END}\\n"
        else:
            text += f"{role}: {words}\\n"
    if open_answer:
        text += "assistant:"
    return text
'''
add(S, RENDER, RENDER.replace('if role == "assistant":', 'if role == "user":'), 'render: the end token after a question')
add(S, RENDER, RENDER.replace('{words} {END}\\n', '{words}\\n'), 'render: no end token after an answer')
add(S, RENDER, RENDER.replace('{words} {END}\\n', '{words}{END}\\n'), 'render: no space before the end token')
add(S, RENDER, RENDER.replace('            text += f"{role}: {words}\\n"\n    if', '            text += f"{role}:{words}\\n"\n    if'), 'render: no space after the colon of a question')
add(S, RENDER, RENDER.replace('text += "assistant:"', 'text += "assistant: "'), 'render: a space after the opening of the answer')
add(S, RENDER, RENDER.replace('text += "assistant:"', 'text += "assistant:\\n"'), 'render: a line break after the opening of the answer')
add(S, RENDER, RENDER.replace('if open_answer:', 'if not open_answer:'), 'render: the answer is opened when it should not be')
add(S, RENDER, RENDER.replace('for role, words in messages:', 'for role, words in messages[:1]:'), 'render: only the first message is written')
add(S, RENDER, RENDER.replace('            text += f"{role}: {words}\\n"\n    if', '            text += f"user: {words}\\n"\n    if'), 'render: every other role is written as the user')
add(S, RENDER, RENDER.replace('{role}: {words} {END}\\n', '{role}: {words} {END}\\n\\n'), 'render: an empty line after an answer')
add(S, RENDER, RENDER.replace('text += "assistant:"', 'text += "Assistant:"'), 'render: a capital letter in the opening of the answer')

add(S, '    return render(messages, True)\n', '    return render(messages, False)\n', 'the rule at serving: the answer is not opened')
add(S, '    return render(messages, True)\n', '    return render(messages, True) + " "\n', 'the rule at serving: a space is added')
add(S, '    return render(messages, True)\n', '    return render(messages[-1:], True)\n', 'the rule at serving: only the last message')

SHIPPED = '''    text = ""
    for role, words in messages:
        text += f"{role}: {words}\\n\\n"
    return text + "assistant: "
'''
add(S, SHIPPED, SHIPPED.replace('{words}\\n\\n', '{words}\\n'), 'as shipped: no empty line')
add(S, SHIPPED, SHIPPED.replace('"assistant: "', '"assistant:"'), 'as shipped: no space after the last colon')
add(S, SHIPPED, '    return render(messages, True)\n', 'as shipped: what shipped is the rule')
add(S, SHIPPED, SHIPPED.replace('{role}: {words}', '{role.capitalize()}: {words}'), 'as shipped: capital letters')
add(S, SHIPPED, SHIPPED.replace('text += f"{role}: {words}\\n\\n"', 'text += f"{role}: {words}\\n\\n" if role == "user" else f"{role}: {words} {END}\\n\\n"'), 'as shipped: the end token is written after an earlier answer')

DIFF = '''    for place in range(max(len(one), len(other))):
        if one[place:place + 1] != other[place:place + 1]:
            return place
    return None
'''
add(S, DIFF, DIFF.replace('max(', 'min('), 'first difference: a text that ends early is taken for the same')
add(S, DIFF, DIFF.replace('!=', '=='), 'first difference: the first place at which they agree')
add(S, DIFF, DIFF.replace('return place\n', 'return place + 1\n'), 'first difference: one place too far')
add(S, DIFF, DIFF.replace('return None', 'return -1'), 'first difference: minus one for the same text')
add(S, DIFF, DIFF.replace('range(max(', 'range(1, max('), 'first difference: the first character is not looked at')
add(S, DIFF, DIFF.replace('other[place:place + 1]', 'other[place + 1:place + 2]'), 'first difference: the other text is read one place on')

CHECK = '''    passed, notes = 0, []
    for number, chat in enumerate(chats, start=1):
        text = render(chat, False)
        served = serve(chat[:-1]) + f" {chat[-1][1]} {END}\\n"
        place = first_difference(text, served)
        if place is None:
            passed += 1
        else:
            notes.append(f"chat {number}: at character {place} training has "
                         f"{text[place:place + 1]!r}, serving {served[place:place + 1]!r}")
    return passed, notes
'''
add(S, CHECK, CHECK.replace('text = render(chat, False)', 'text = render(chat, True)'), 'check: the training text has an opened answer at its end')
add(S, CHECK, CHECK.replace('serve(chat[:-1])', 'serve(chat)'), 'check: the prompt is built from the whole chat')
add(S, CHECK, CHECK.replace('f" {chat[-1][1]} {END}\\n"', 'f" {chat[-1][1]}\\n"'), 'check: no end token is expected after the answer')
add(S, CHECK, CHECK.replace('f" {chat[-1][1]} {END}\\n"', 'f"{chat[-1][1]} {END}\\n"'), 'check: no space is expected before the answer')
add(S, CHECK, CHECK.replace('chat[-1][1]', 'chat[0][1]'), 'check: the question is expected in the place of the answer')
add(S, CHECK, CHECK.replace('if place is None:', 'if place is not None:'), 'check: a chat that differs is counted as passed')
add(S, CHECK, CHECK.replace('passed += 1', 'passed += 2'), 'check: every chat counts twice')
add(S, CHECK, CHECK.replace('enumerate(chats, start=1)', 'enumerate(chats)'), 'check: the chats are numbered from 0')
add(S, CHECK, CHECK.replace('{text[place:place + 1]!r}, serving {served[place:place + 1]!r}', '{served[place:place + 1]!r}, serving {text[place:place + 1]!r}'), 'check: the two characters are changed over in the note')
add(S, CHECK, CHECK.replace('{text[place:place + 1]!r}, serving', '{text[place:place + 1]}, serving'), 'check: the character of training is written without repr')
add(S, CHECK, CHECK.replace('return passed, notes\n', 'return passed, notes[:1]\n'), 'check: only the first note is kept')
add(S, CHECK, CHECK.replace('at character {place} training', 'at character {place + 1} training'), 'check: the place is counted from 1')
add(S, CHECK, CHECK.replace('place = first_difference(text, served)', 'place = first_difference(text[:len(served)], served)'), 'check: a training text that goes on after the answer passes')

add(S, '    chat = CHATS[0]\n', '    chat = CHATS[1]\n', 'output: another chat is shown')
add(S, '''    print(f"  training:   {render(chat, False)!r}")''', '''    print(f"  training:   {render(chat, False)}")''', 'output: the training text is printed without repr')
add(S, '''    print(f"  as shipped: {prompt_as_shipped(chat[:-1])!r}")''', '''    print(f"  as shipped: {prompt_by_the_rule(chat[:-1])!r}")''', 'output: the prompt of the rule is shown as what shipped')
add(S, '(("as shipped", prompt_as_shipped), ("with the rule", prompt_by_the_rule))', '(("as shipped", prompt_by_the_rule), ("with the rule", prompt_as_shipped))', 'output: the two versions are changed over')
add(S, 'the check passes for {passed} of {len(CHATS)} chats")', 'the check passes for {len(notes)} of {len(CHATS)} chats")', 'output: the chats that fail are counted as passed')
add(S, '        for note in notes:\n            print(f"  {note}")\n', '', 'output: the notes are not printed')
add(S, '    print("OK")\n', '    print("ok")\n', 'output: another last line')
add(S, 'assert check(CHATS, prompt_as_shipped)[0] == 0, "as shipped no chat passes"', 'assert check(CHATS, prompt_as_shipped)[0] != 0, "as shipped no chat passes"', 'the check of what shipped is turned round')

A2 = 'practice_answer.py'
add(A2, '        words = words.strip()\n        if role', '        words = words.rstrip()\n        if role', 'answer: only the end of a message is cleaned')
add(A2, '        words = words.strip()\n        if role', '        words = words.lstrip()\n        if role', 'answer: only the beginning of a message is cleaned')
add(A2, '        words = words.strip()\n        if role', '        words = words.strip(" ")\n        if role', 'answer: only spaces are taken off, and no line break')
add(A2, '        words = words.strip()\n        if role', '        if role', 'answer: a message is written as it came')
add(A2, '        words = words.strip()\n        if role', '        words = words.replace(" ", "")\n        if role', 'answer: every space is taken out')
add(A2, '        words = words.strip()\n        if role', '        if role == "user":\n            words = words.strip()\n        if role', 'answer: only what the user wrote is cleaned')
add(A2, '        words = words.strip()\n        if role', '        words = words.strip().lower()\n        if role', 'answer: the words are made lower case as well')
add(A2, '    if open_answer:\n        text += "assistant:"\n    return text\n# --- answer ends ---', '    if open_answer:\n        text += "assistant: "\n    return text\n# --- answer ends ---', 'answer: a space after the opening of the answer')
add(A2, '            text += f"{role}: {words} {END}\\n"\n        else:\n            text += f"{role}: {words}\\n"\n    if open_answer:\n        text += "assistant:"\n    return text\n# --- answer ends ---',
    '            text += f"{role}: {words}\\n"\n        else:\n            text += f"{role}: {words}\\n"\n    if open_answer:\n        text += "assistant:"\n    return text\n# --- answer ends ---', 'answer: no end token after an answer')
add(A2, '        out.append((role, words.strip()))\n', '        out.append((role, words))\n', 'answer file: the training script does not clean')
add(A2, 'served = render(chat[:-1], True) + f" {chat[-1][1].strip()} {END}\\n"', 'served = render(chat[:-1], True) + f" {chat[-1][1]} {END}\\n"', 'answer file: the answer after the prompt is taken as it came')
add(A2, '''    print(f"the prompt for chat 2 is {render(CHATS[1][:-1], True)!r}")''', '''    print(f"the prompt for chat 2 is {render(CHATS[1][:-1], True)}")''', 'answer file: the prompt is printed without repr')
add(A2, '("user", "how do I reset my password \\n")', '("user", "how do I reset my password")', 'answer file: another input')

ST = 'starter.py'
# A check that is weaker lets the answer pass as before, so these are changes of the practice file alone: the test
# of the two files' text holds the checks of the answer to those of the starter.
add(ST, '    text = ""\n    for role, words in messages:\n        if role == "assistant":', '    text = ""\n    for role, words in messages:\n        words = words.strip()\n        if role == "assistant":', 'starter: as shipped render already cleans a message')
add(ST, '    if passed != len(CHATS):\n', '    if passed < 2:\n', 'starter: the first check lets two chats that differ pass')
add(ST, '    if got != f"user: hello there\\nassistant: hi {END}\\n":\n', '    if "hello" not in got:\n', 'starter: the second check lets a render that does not clean pass')
add(ST, '''chats; {notes[0]}")\n        sys.exit(1)''', '''chats; {notes[0]}")\n        sys.exit(0)''', 'starter: the failed check as shipped exits with 0')
add(ST, 'NOT OK: the check passes for', 'NOT OK: the check holds for', 'starter: another message')
add(ST, '("user", " when does it start")', '("user", "when does it start")', 'starter: one stray space less in the input')
add(ST, '    if open_answer:\n        text += "assistant:"\n    return text\n\n\ndef cleaned', '    if open_answer:\n        text += "assistant: "\n    return text\n\n\ndef cleaned', 'starter: as shipped a space after the opening of the answer')

out = pathlib.Path(sys.argv[1])
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
