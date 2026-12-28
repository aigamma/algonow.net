"""Exploration for lesson 135: a stand-in model that continues a text from the longest ending it saw in training,
and what it does with prompts that are not written as the training texts were."""
import random, sys
sys.path.insert(0, 'src')
from one_template.solution import END, render, prompt_as_shipped, prompt_by_the_rule, check

OPENERS = ["how do I", "where can I", "why can I not", "when can I", "can I", "how can we", "is there a way to", "what do I do to"]
ACTIONS = {"reset": "use the reset option", "change": "open the change form", "cancel": "press cancel twice", "export": "start an export", "share": "send an invite",
           "delete": "ask an owner to delete it", "rename": "type the new name", "restore": "pick a backup", "pause": "set a pause date", "merge": "choose both and merge",
           "archive": "move it to the archive", "transfer": "name the new owner"}
OBJECTS = {"my password": "under account security", "my plan": "under billing", "the invoice": "in the invoice list", "a report": "on the reports page", "the team": "in team settings",
           "my email": "under profile", "a project": "on the project page", "the workspace": "in workspace settings", "an integration": "under connected apps", "my data": "in the data center"}
DEPTH = int(sys.argv[1]) if len(sys.argv) > 1 else 8

def world(seed=13501, chats=300, asked=200):
    rng = random.Random(seed)
    pick = lambda items: items[int(rng.random() * len(items))]
    actions, objects = list(ACTIONS), list(OBJECTS)
    def turn():
        opener, action, thing = pick(OPENERS), pick(actions), pick(objects)
        return (opener, action, thing)
    seen, out = set(), []
    while len(out) < chats:
        first = turn()
        if first in seen:
            continue
        seen.add(first)
        chat = [("user", " ".join(first)), ("assistant", f"{ACTIONS[first[1]]} {OBJECTS[first[2]]}")]
        if rng.random() < 0.2:
            second = turn()
            chat += [("user", " ".join(second)), ("assistant", f"{ACTIONS[second[1]]} {OBJECTS[second[2]]}")]
        out.append(chat)
    pairs = {(a, o) for (op, a, o) in seen}
    held = []
    while len(held) < asked:
        opener, action, thing = turn()
        if (action, thing) in pairs and (opener, action, thing) not in seen and (opener, action, thing) not in held:
            held.append((opener, action, thing))
    questions = [([("user", " ".join(q))], f"{ACTIONS[q[1]]} {OBJECTS[q[2]]}") for q in held]
    # questions after an earlier turn, with the history of a training chat
    follow = []
    for (opener, action, thing) in held[:60]:
        base = out[int(rng.random() * len(out))][:2]
        follow.append((base + [("user", " ".join((opener, action, thing)))], f"{ACTIONS[action]} {OBJECTS[thing]}"))
    return out, questions, follow

def tokens_of(text):
    """A word carries the space before it, as in the tokenizers of language models; a line break is a token."""
    tokens, word = [], ""
    for letter in text:
        if letter == "\n":
            if word:
                tokens.append(word)
            tokens.append("\n")
            word = ""
        elif letter == " ":
            if word:
                tokens.append(word)
            word = " "
        else:
            word += letter
    if word:
        tokens.append(word)
    return tokens

def learn(texts, depth=DEPTH):
    table, counts = {}, {}
    for text in texts:
        tokens = tokens_of(text)
        for place in range(len(tokens)):
            counts[tokens[place]] = counts.get(tokens[place], 0) + 1
            for size in range(1, min(place, depth) + 1):
                follows = table.setdefault(tuple(tokens[place - size:place]), {})
                follows[tokens[place]] = follows.get(tokens[place], 0) + 1
    return table, counts

def most(follows):
    best = None
    for token, count in follows.items():
        if best is None or count > follows[best]:
            best = token
    return best

def reply(model, prompt, limit=24, depth=DEPTH):
    table, counts = model
    tokens, out = tokens_of(prompt), []
    while len(out) < limit:
        nxt = None
        for size in range(min(len(tokens), depth), 0, -1):
            follows = table.get(tuple(tokens[-size:]))
            if follows:
                nxt = most(follows)
                break
        if nxt is None:
            nxt = most(counts)
        if nxt.strip(" ") == END:
            break
        out.append(nxt)
        tokens.append(nxt)
    return "".join(out).strip(" ")

def variant(blank=False, space=False, no_end=False, no_open=False, capital=False, system=False):
    def serve(messages):
        text = "system: you are the assistant of Orbit\n" if system else ""
        for role, words in messages:
            name = role.capitalize() if capital else role
            tail = "" if (role != "assistant" or no_end) else f" {END}"
            text += f"{name}: {words}{tail}\n" + ("\n" if blank else "")
        if not no_open:
            text += ("Assistant:" if capital else "assistant:") + (" " if space else "")
        return text
    return serve

if __name__ == "__main__":
    for seed in (13501, 13502):
        chats, questions, follow = world(seed)
        model = learn([render(chat, False) for chat in chats])
        print("seed", seed, "chats", len(chats), "two turns", sum(1 for c in chats if len(c) == 4), "table", len(model[0]), "most common token", repr(most(model[1])))
        cases = [("the rule", prompt_by_the_rule), ("as shipped", prompt_as_shipped), ("an empty line", variant(blank=True)), ("a space at the end", variant(space=True)), ("no end token in the history", variant(no_end=True)),
                 ("no opening of the answer", variant(no_open=True)), ("capital letters", variant(capital=True)), ("a system line in front", variant(system=True))]
        for label, serve in cases:
            assert label != "the rule" or all(serve(c[:-1]) == render(c[:-1], True) for c in chats)
            right = sum(1 for messages, answer in questions if reply(model, serve(messages)) == answer)
            right2 = sum(1 for messages, answer in follow if reply(model, serve(messages)) == answer)
            passed, notes = check(chats, serve)
            sample = reply(model, serve(questions[0][0]))
            print(f"  {label:28s} right {right:3d} of {len(questions)}; after a turn {right2:2d} of {len(follow)}; check passes {passed:3d} of {len(chats)} | {questions[0][0][0][1]!r} -> {sample!r} (gold {questions[0][1]!r})")
