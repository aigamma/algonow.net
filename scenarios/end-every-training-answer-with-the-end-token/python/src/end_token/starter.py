"""Practice: change one behavior of the worked example.

Orbit also trains on whole conversations: one row for a conversation,
each turn with its role in front. As the file is written, row_of puts the
end token after the last turn only. So the model sees an answer followed
by the next question far more often than by the end token, and after its
own answer it goes on and writes the question of the user. Change row_of
so that the end token comes after every turn of the assistant, and after
no turn of the user.

Expected: a reply: assistant: open the sign in page . (7 tokens, stops)
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

END = "<end>"
START = "<start>"
LIMIT = 16        # a reply is cut off after this many tokens

# Conversations from the support team: turns of a role and a text, in order.
TALKS = [
    [("user", "how do i reset my password"), ("assistant", "open the sign in page ."),
     ("user", "and then"), ("assistant", "choose forgot password ."),
     ("user", "thanks"), ("assistant", "you are welcome .")],
    [("user", "how do i add a seat"), ("assistant", "open the team page ."),
     ("user", "and then"), ("assistant", "choose add seat ."),
     ("user", "thanks"), ("assistant", "you are welcome .")],
]


def learn(rows):
    """The model: for every token, how often each token comes after it."""
    table = {}
    for row in rows:
        for before, after in zip([START] + row, row):
            if before not in table:
                table[before] = {}
            table[before][after] = table[before].get(after, 0) + 1
    return table


def follow(table, token):
    """The token that comes most often after `token`; of two that come
    equally often, the one that was seen first. None when nothing does."""
    best, most = None, 0
    for after, count in table.get(token, {}).items():
        if count > most:
            best, most = after, count
    return best


def reply(table, first, limit):
    """A reply that begins with `first`: one token after another, until
    the model says the end token or the limit cuts it off. The tokens,
    and whether the model stopped by itself."""
    tokens = [first]
    while len(tokens) < limit:
        after = follow(table, tokens[-1])
        if after is None or after == END:
            return tokens, after == END
        tokens.append(after)
    return tokens, False


def row_of(talk):
    """Your change goes here. As shipped: the turns of a conversation,
    each with its role in front, and the end token after the last one."""
    row = []
    for role, text in talk:
        row = row + [role + ":"] + text.split()
    return row + [END]


if __name__ == "__main__":
    two = [("user", "where is it"), ("assistant", "on the page ."),
           ("user", "thanks"), ("assistant", "welcome .")]
    want = ["user:", "where", "is", "it", "assistant:", "on", "the", "page", ".", END,
            "user:", "thanks", "assistant:", "welcome", ".", END]
    got = row_of(two)
    if got != want:
        print(f"NOT OK: the end token after every answer and nowhere else; got {' '.join(got)}")
        sys.exit(1)
    got = row_of(two[:3])
    if got != want[:12]:
        print(f"NOT OK: no end token after a turn of the user; got {' '.join(got)}")
        sys.exit(1)

    rows = []
    for talk in TALKS:
        rows.append(row_of(talk))
    tokens, by_itself = reply(learn(rows), "assistant:", LIMIT)
    ending = "cut off"
    if by_itself:
        ending = "stops"
    print(f"a conversation of three exchanges: {rows[0].count(END)} end tokens")
    print(f"a reply: {' '.join(tokens)} ({len(tokens)} tokens, {ending})")
    print("OK")
