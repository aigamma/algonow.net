"""One prompt template for training and for serving.

Orbit fine-tuned its assistant on support chats. The training script wrote
every chat as one text. Months later the serving code built its prompt in
its own way: an empty line between the messages, a space after the last
colon, and no end token after an earlier answer. Both look like a chat.
But a model continues the text that it is given, and this one had never
seen a text that begins as the serving prompt does.

The rule: one function writes a chat as text, and training and serving
both call it. Serving stops where the answer begins. A check holds the two
together: every training text must be the prompt that serving builds for
its last answer, followed by that answer.

Run alone: python solution.py
"""

END = "<end>"

# each chat is a list of messages: who speaks, and the words
CHATS = [
    [("user", "where is my refund"), ("assistant", "refunds take five days")],
    [("user", "how do I reset my password"), ("assistant", "use the reset link")],
    [("user", "can I change my plan"), ("assistant", "yes, under billing"),
     ("user", "when does it start"), ("assistant", "with the next invoice")],
    [("user", "my export is empty"), ("assistant", "choose a wider date range")],
]


def render(messages, open_answer):
    """The rule: the one way a chat is written as text. A line for each
    message, with the end token after an answer. With open_answer the
    text stops where the model is to write: after the name of its role."""
    text = ""
    for role, words in messages:
        if role == "assistant":
            text += f"{role}: {words} {END}\n"
        else:
            text += f"{role}: {words}\n"
    if open_answer:
        text += "assistant:"
    return text


def prompt_by_the_rule(messages):
    """Serving with the rule: the same function, stopped at the answer."""
    return render(messages, True)


def prompt_as_shipped(messages):
    """What shipped: the serving code wrote its prompt in its own way."""
    text = ""
    for role, words in messages:
        text += f"{role}: {words}\n\n"
    return text + "assistant: "


def first_difference(one, other):
    """The place of the first character at which two texts differ, or
    None when they are the same. A slice past the end of a text is empty,
    so a text that ends early differs there."""
    for place in range(max(len(one), len(other))):
        if one[place:place + 1] != other[place:place + 1]:
            return place
    return None


def check(chats, serve):
    """Every training text must be the prompt that serve builds for its
    last answer, followed by that answer as render writes it. How many
    are, and a note for each one that is not."""
    passed, notes = 0, []
    for number, chat in enumerate(chats, start=1):
        text = render(chat, False)
        served = serve(chat[:-1]) + f" {chat[-1][1]} {END}\n"
        place = first_difference(text, served)
        if place is None:
            passed += 1
        else:
            notes.append(f"chat {number}: at character {place} training has "
                         f"{text[place:place + 1]!r}, serving {served[place:place + 1]!r}")
    return passed, notes


if __name__ == "__main__":
    chat = CHATS[0]
    print("a training text, and the two prompts for its question, as repr shows them")
    print(f"  training:   {render(chat, False)!r}")
    print(f"  as shipped: {prompt_as_shipped(chat[:-1])!r}")
    print(f"  the rule:   {prompt_by_the_rule(chat[:-1])!r}")
    print()
    for label, serve in (("as shipped", prompt_as_shipped), ("with the rule", prompt_by_the_rule)):
        passed, notes = check(CHATS, serve)
        print(f"{label}: the check passes for {passed} of {len(CHATS)} chats")
        for note in notes:
            print(f"  {note}")

    assert check(CHATS, prompt_as_shipped)[0] == 0, "as shipped no chat passes"
    assert check(CHATS, prompt_by_the_rule) == (len(CHATS), []), "with the rule every chat does"
    assert first_difference("user: hi\n", "user: hi\n\n") == 9, "one text ends, the other goes on"
    assert first_difference("assistant:", "assistant:") is None, "the same text"
    assert render(CHATS[2], False).count(END) == 2, "an end token after every answer"
    assert render(chat, False).startswith(render(chat[:-1], True)), "the prompt is a beginning"
    print("OK")
