"""Practice: change one behavior of the worked example.

A customer's message can come with a space or a line break at its end.
Orbit's training script cleaned every message before it wrote the texts,
and the serving code hands a message over as it came. So for such a
message the two differ, although both call render. Change render so that
it takes the spaces and line breaks off both ends of every message itself.
Then it does not matter what a caller did before.

Expected: the check passes for 4 of 4 chats
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

END = "<end>"

# each chat is a list of messages, as they came in: who speaks, and the words
CHATS = [
    [("user", "where is my refund"), ("assistant", "refunds take five days")],
    [("user", "how do I reset my password \n"), ("assistant", "use the reset link")],
    [("user", "can I change my plan"), ("assistant", "yes, under billing"),
     ("user", " when does it start"), ("assistant", "with the next invoice")],
    [("user", "my export is empty"), ("assistant", "choose a wider date range")],
]


def render(messages, open_answer):
    """Your change goes here. As shipped: the words of a message are
    written as they came. A line for each message, with the end token
    after an answer; with open_answer the text stops where the model is
    to write."""
    text = ""
    for role, words in messages:
        if role == "assistant":
            text += f"{role}: {words} {END}\n"
        else:
            text += f"{role}: {words}\n"
    if open_answer:
        text += "assistant:"
    return text


def cleaned(messages):
    """What the training script did before it wrote a text: the spaces
    and line breaks off both ends of every message."""
    out = []
    for role, words in messages:
        out.append((role, words.strip()))
    return out


def first_difference(one, other):
    """The place of the first character at which two texts differ, or
    None when they are the same."""
    for place in range(max(len(one), len(other))):
        if one[place:place + 1] != other[place:place + 1]:
            return place
    return None


def check(chats):
    """Every training text, written from the cleaned chat, must be the
    prompt that serving builds from the chat as it came, followed by the
    answer. How many are, and a note for each one that is not."""
    passed, notes = 0, []
    for number, chat in enumerate(chats, start=1):
        text = render(cleaned(chat), False)
        served = render(chat[:-1], True) + f" {chat[-1][1].strip()} {END}\n"
        place = first_difference(text, served)
        if place is None:
            passed += 1
        else:
            notes.append(f"chat {number}: at character {place} training has "
                         f"{text[place:place + 1]!r}, serving {served[place:place + 1]!r}")
    return passed, notes


if __name__ == "__main__":
    passed, notes = check(CHATS)
    if passed != len(CHATS):
        print(f"NOT OK: the check passes for {passed} of {len(CHATS)} chats; {notes[0]}")
        sys.exit(1)
    got = render([("user", " hello there \n"), ("assistant", " hi ")], False)
    if got != f"user: hello there\nassistant: hi {END}\n":
        print(f"NOT OK: render must clean both ends of every message itself; it wrote {got!r}")
        sys.exit(1)

    print(f"the check passes for {passed} of {len(CHATS)} chats")
    print(f"the prompt for chat 2 is {render(CHATS[1][:-1], True)!r}")
    print("OK")
