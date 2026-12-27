"""Shared by the lesson's tests: where the files are, how to run one alone,
seeded chats and questions, a stand-in for a fine-tuned model, and prompts
that are written in other ways than the training texts. The lesson files
do not import this module, and they run without it."""
import functools
import pathlib
import random
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "one_template"
FIXTURES = HERE.parent / "fixtures"

# The seeded run: 300 chats for training, about one in five with a second
# question and answer, and 200 questions that are not in the training chats
# word for word. A question is an opening, something to do, and a thing to
# do it to; its answer is a step for what is done and a place for the thing.
# The stand-in for a fine-tuned model knows no language: it continues a text
# from the longest ending, up to 12 tokens, that it saw in the training
# texts, and when it knows no ending at all it writes the token that was
# most common in them. All of this is made up: it shows what a prompt that
# the model never saw in training does to a model that only continues text,
# and not how any real model answers.
RUN = {"seed": 13501, "chats": 300, "questions": 200, "second": 0.2, "depth": 12, "limit": 24}

OPENERS = ["how do I", "where can I", "why can I not", "when can I", "can I", "how can we", "is there a way to", "what do I do to"]
ACTIONS = {"reset": "use the reset option", "change": "open the change form", "cancel": "press cancel twice", "export": "start an export", "share": "send an invite",
           "delete": "ask an owner to delete it", "rename": "type the new name", "restore": "pick a backup", "pause": "set a pause date", "merge": "choose both and merge",
           "archive": "move it to the archive", "transfer": "name the new owner"}
OBJECTS = {"my password": "under account security", "my plan": "under billing", "the invoice": "in the invoice list", "a report": "on the reports page", "the team": "in team settings",
           "my email": "under profile", "a project": "on the project page", "the workspace": "in workspace settings", "an integration": "under connected apps", "my data": "in the data center"}
END = "<end>"


def run_alone(name):
    """Copy one lesson file alone into an empty directory and run it there
    with python -I -S: no package, no fixtures, no site, no user settings."""
    with tempfile.TemporaryDirectory() as folder:
        target = pathlib.Path(folder) / name
        target.write_bytes((PACKAGE / name).read_bytes())
        return subprocess.run([sys.executable, "-I", "-S", name], cwd=folder, capture_output=True, text=True, timeout=120)


def run_source_alone(source):
    """Run an edited copy of a lesson file the same way."""
    with tempfile.TemporaryDirectory() as folder:
        target = pathlib.Path(folder) / "edited.py"
        target.write_text(source, encoding="utf-8", newline="\n")
        return subprocess.run([sys.executable, "-I", "-S", "edited.py"], cwd=folder, capture_output=True, text=True, timeout=120)


def expected(name):
    return (FIXTURES / name).read_text(encoding="utf-8")


def answer_to(action, thing):
    return f"{ACTIONS[action]} {OBJECTS[thing]}"


@functools.lru_cache(maxsize=None)
def world(seed=RUN["seed"], count=RUN["chats"], asked=RUN["questions"]):
    """The seeded chats for training, the questions that are asked afterwards with their answers, and 60 of the
    questions asked again after the first question and answer of a training chat."""
    rng = random.Random(seed)
    actions, objects = list(ACTIONS), list(OBJECTS)

    def pick(items):
        return items[int(rng.random() * len(items))]

    def turn():
        return pick(OPENERS), pick(actions), pick(objects)

    seen, chats = set(), []
    while len(chats) < count:
        first = turn()
        if first in seen:
            continue
        seen.add(first)
        chat = [("user", " ".join(first)), ("assistant", answer_to(first[1], first[2]))]
        if rng.random() < RUN["second"]:
            second = turn()
            chat += [("user", " ".join(second)), ("assistant", answer_to(second[1], second[2]))]
        chats.append(tuple(chat))
    pairs = {(action, thing) for opener, action, thing in seen}
    held = []
    while len(held) < asked:
        opener, action, thing = turn()
        if (action, thing) in pairs and (opener, action, thing) not in seen and (opener, action, thing) not in held:
            held.append((opener, action, thing))
    questions = tuple(((("user", " ".join(question)),), answer_to(question[1], question[2])) for question in held)
    after = []
    for question in held[:60]:
        history = chats[int(rng.random() * len(chats))][:2]
        after.append((history + (("user", " ".join(question)),), answer_to(question[1], question[2])))
    return tuple(chats), questions, tuple(after)


def tokens_of(text):
    """The tokens of the stand-in: a word carries the space before it, as in many tokenizers of language models, and
    a line break is a token of its own. A space with no word after it is a token as well."""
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


def learn(texts, depth=RUN["depth"]):
    """The stand-in for fine-tuning: for every ending of up to `depth` tokens, which token came next in the training
    texts and how often; and how often each token came at all."""
    table, counts = {}, {}
    for text in texts:
        tokens = tokens_of(text)
        for place, token in enumerate(tokens):
            counts[token] = counts.get(token, 0) + 1
            for size in range(1, min(place, depth) + 1):
                follows = table.setdefault(tuple(tokens[place - size:place]), {})
                follows[token] = follows.get(token, 0) + 1
    return table, counts


def most(follows):
    """The token with the highest count; of two with the same count, the one that was seen first."""
    best = None
    for token, count in follows.items():
        if best is None or count > follows[best]:
            best = token
    return best


def reply(model, prompt, limit=RUN["limit"], depth=RUN["depth"]):
    """What the stand-in writes after a prompt, up to the end token or `limit` tokens: at every step the token that
    most often followed the longest ending of the text that it knows, or the most common token of all when it knows
    none."""
    table, counts = model
    tokens, out = tokens_of(prompt), []
    while len(out) < limit:
        token = None
        for size in range(min(len(tokens), depth), 0, -1):
            follows = table.get(tuple(tokens[-size:]))
            if follows:
                token = most(follows)
                break
        if token is None:
            token = most(counts)
        if token.strip(" ") == END:
            break
        out.append(token)
        tokens.append(token)
    return "".join(out).strip(" ")


def written(blank=False, space=False, no_end=False, no_open=False, capital=False, system=False):
    """A serving prompt that is written in another way than the training texts, in one or more respects: an empty
    line after every message, a space after the last colon, no end token after an earlier answer, no opening of the
    answer, capital letters in the names of the roles, or a system line in front."""
    def serve(messages):
        text = "system: you are the assistant of Orbit\n" if system else ""
        for role, words in messages:
            name = role.capitalize() if capital else role
            tail = f" {END}" if role == "assistant" and not no_end else ""
            text += f"{name}: {words}{tail}\n" + ("\n" if blank else "")
        if not no_open:
            text += ("Assistant:" if capital else "assistant:") + (" " if space else "")
        return text
    return serve


def stray(chats, seed, share=0.1):
    """The chats with a space, a line break, or both put at an end of some of the messages of the user, as they
    come from a form: about `share` of them."""
    rng = random.Random(seed)
    out = []
    for chat in chats:
        messages = []
        for role, words in chat:
            if role == "user" and rng.random() < share:
                words = (words + " \n", " " + words, words + " ", words + "\n")[int(rng.random() * 4)]
            messages.append((role, words))
        out.append(tuple(messages))
    return tuple(out)
