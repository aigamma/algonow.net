"""Pad on the left when a model writes on from a batch.

Orbit scores its fine-tuned model during training. It gives the model the
first words of held out answers, in batches, and compares what the model
writes with what it should write. To make a batch, the shorter prompts
are padded to the width of the longest. The pads went on the right, as
they do in training. But the model writes on from the right end of a row,
and there it found a pad, which it has never seen in that place. Every
prompt but the longest of its batch got an empty answer, and the score
said that the fine-tune had failed.

The rule: when the model is to write on from a batch of prompts, put the
pads on the left, so that every row ends with the last token of its
prompt. A prompt then gets in a batch what it gets alone.

Run alone: python solution.py
"""

PAD = "<pad>"
END = "<end>"
LIMIT = 6        # the most tokens that are written for one prompt

# a stand-in for the model: the word that follows a word
NEXT = {
    "refunds": "take", "take": "five", "five": "days", "days": END,
    "exports": "are", "are": "sent", "sent": "by", "by": "mail", "mail": END,
    "trials": "last", "last": "two", "two": "weeks", "weeks": END,
}

PROMPTS = [["refunds", "take"], ["exports"], ["trials", "last", "two"]]


def next_token(row):
    """The stand-in for the model: the word that follows the last token
    of a row. After a token that it never saw there, a pad among them,
    it ends the answer."""
    return NEXT.get(row[-1], END)


def pad(rows, side):
    """The rows of a batch at the width of the longest, with the pads on
    the left or on the right. The rows that are given are not changed."""
    width = 0
    for row in rows:
        width = max(width, len(row))
    out = []
    for row in rows:
        pads = [PAD] * (width - len(row))
        if side == "left":
            out.append(pads + row)
        else:
            out.append(row + pads)
    return out


def generate(model, rows, limit):
    """Write on from every row of a batch: tokens are added to the right
    end of a row until the model ends the answer or the limit is reached.
    Returns the tokens that were written for each row. (A real decoder
    adds one token to every row at a time. The rows do not look at each
    other, so one row after another gives the same.)"""
    answers = []
    for row in rows:
        grown = list(row)
        answer = []
        for step in range(limit):
            token = model(grown)
            if token == END:
                break
            grown.append(token)
            answer.append(token)
        answers.append(answer)
    return answers


def alone(model, prompts, limit):
    """What each prompt gets by itself, with no pad at all."""
    answers = []
    for prompt in prompts:
        answers.append(generate(model, [prompt], limit)[0])
    return answers


def same(answers, wanted):
    """How many answers are what was wanted, place by place."""
    count = 0
    for place in range(len(answers)):
        if answers[place] == wanted[place]:
            count += 1
    return count


def show(rows, answers):
    """Print every row of a batch beside what was written for it."""
    for place in range(len(rows)):
        text = " ".join(answers[place]) or "nothing"
        print(f"  {' '.join(rows[place]):<22} gives {text}")


if __name__ == "__main__":
    wanted = alone(next_token, PROMPTS, LIMIT)
    width = len(pad(PROMPTS, "left")[0])
    print(f"{len(PROMPTS)} prompts, padded to the width of the longest: {width} tokens")
    print()
    print("as shipped, the pads go on the right")
    rows = pad(PROMPTS, "right")
    shipped = generate(next_token, rows, LIMIT)
    show(rows, shipped)
    print(f"  the same as the prompt gets alone: {same(shipped, wanted)} of {len(PROMPTS)}")
    print("with the rule, the pads go on the left")
    rows = pad(PROMPTS, "left")
    ruled = generate(next_token, rows, LIMIT)
    show(rows, ruled)
    print(f"  the same as the prompt gets alone: {same(ruled, wanted)} of {len(PROMPTS)}")

    assert PROMPTS == [["refunds", "take"], ["exports"], ["trials", "last", "two"]], "prompts kept"
    assert wanted == [["five", "days"], ["are", "sent", "by", "mail"], ["weeks"]], "alone"
    assert shipped == [[], [], ["weeks"]], "as shipped only the longest prompt gets its answer"
    assert ruled == wanted, "with the pads on the left every prompt gets what it gets alone"
    assert pad([["a"], ["b", "c"]], "left") == [[PAD, "a"], ["b", "c"]], "pads before the row"
    assert pad([["a"], ["b", "c"]], "right") == [["a", PAD], ["b", "c"]], "pads after the row"
    assert pad([["a", "b"]], "left") == [["a", "b"]], "a batch of one row needs no pad"
    assert generate(next_token, [["exports"]], 2) == [["are", "sent"]], "the limit ends a row"
    assert " ".join([]) == "" and ("" or "nothing") == "nothing", "an empty text counts as false"
    print("OK")
