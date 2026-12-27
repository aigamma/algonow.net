"""End every training answer with the end token.

Orbit fine-tuned its assistant on answers from the support team. The
fine-tuned model answered, and then it went on: more steps, the same
steps again, until the limit on the length of a reply cut it off. The
script that prepared the data had written every answer as its words and
nothing after them. A model learns what follows what. If nothing ever
follows the last word of an answer, it never learns to stop.

The rule: every answer in the training data ends with the end token, and
a check before training refuses a set in which one does not. Then
stopping is something the model has seen: after the last word of an
answer comes the end token.

The model in this file is a table of which token follows which. It is
far too small to be a language model, and it is enough to show what the
end token does.

Run alone: python solution.py
"""

END = "<end>"
START = "<start>"
LIMIT = 16        # a reply is cut off after this many tokens

ANSWERS = [
    "reset your password on the sign in page .",
    "refunds take five business days .",
    "open the billing page . choose update card .",
    "the export is sent by mail .",
    "open the team page . choose add seat .",
    "your key is on the settings page .",
]


def as_shipped(answers):
    """What shipped: every answer as its tokens, and nothing after them."""
    rows = []
    for answer in answers:
        rows.append(answer.split())
    return rows


def by_the_rule(answers):
    """The rule: every answer as its tokens, and then the end token."""
    rows = []
    for answer in answers:
        rows.append(answer.split() + [END])
    return rows


def check(rows):
    """Refuse a training set in which a row does not end with the end
    token, or has it anywhere before its end."""
    for place, row in enumerate(rows):
        if not row or row[-1] != END:
            raise ValueError(f"row {place} does not end with {END}")
        if END in row[:-1]:
            raise ValueError(f"row {place} has {END} before its end")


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


if __name__ == "__main__":
    shipped, ruled = as_shipped(ANSWERS), by_the_rule(ANSWERS)
    check(ruled)
    refused = "passes the check"
    try:
        check(shipped)
    except ValueError as problem:
        refused = f"is refused by the check: {problem}"
    print(f"as shipped: {len(shipped)} answers, and the set {refused}")
    print(f"the rule: {len(ruled)} answers, each with {END} after its last word")
    print()
    print("a reply that begins with   as shipped          with the rule")
    stopped = {"as shipped": 0, "the rule": 0}
    firsts = []
    for row in shipped:
        if row[0] not in firsts:
            firsts.append(row[0])
    for first in firsts:
        cells = []
        for way, rows in (("as shipped", shipped), ("the rule", ruled)):
            tokens, by_itself = reply(learn(rows), first, LIMIT)
            if by_itself:
                stopped[way] += 1
                cells.append(f"{len(tokens)} tokens, stops")
            else:
                cells.append(f"{len(tokens)} tokens, cut off")
        print(f"{first:<26} {cells[0]:<19} {cells[1]}")
    print()
    for way, rows in (("as shipped", shipped), ("the rule", ruled)):
        tokens, by_itself = reply(learn(rows), firsts[0], LIMIT)
        print(f"{way}: {' '.join(tokens)}")
    print(f"replies that stop by themselves: {stopped['as shipped']} of {len(firsts)} as shipped, "
          f"{stopped['the rule']} of {len(firsts)} with the rule")

    assert stopped == {"as shipped": 0, "the rule": len(firsts)}, "the replies that stop"
    assert refused != "passes the check", "what shipped is refused by the check"
    assert follow(learn(ruled), ".") == END, "after a period the end token is the most likely"
    assert follow(learn(shipped), ".") == "choose", "as shipped only another step follows a period"
    assert END not in learn(shipped)["."], "as shipped the model has never seen an answer end"
    assert reply(learn(ruled), firsts[0], LIMIT)[0] == ANSWERS[0].split(), "the answer, and no more"
    print("OK")
