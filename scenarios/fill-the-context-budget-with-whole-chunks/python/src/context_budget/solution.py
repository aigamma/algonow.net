"""Worked example: fill the context budget with whole chunks.

Orbit's assistant builds its prompt from the instructions, the retrieved
chunks in the order of their rank, and the question at the end. The
prompt has room for 60 tokens. What shipped joined all of it and cut the
prompt to the limit. The cut went through the middle of the fourth chunk,
and it took the question with it: the model was handed three and a bit
chunks and no question. This file sets the room of the instructions and
of the question aside first, and then adds whole chunks while they fit.

Input: the instructions, five chunks in the order of their rank, and a
question, inline. A token is a word here.
Output: the tokens of each part, what is left of each part as shipped,
and the prompt by the rule, with the chunks that it holds.
Run alone: python solution.py
"""

LIMIT = 60     # the room of the prompt, in tokens

INSTRUCTIONS = "Answer the question from the notes below only."
QUESTION = "How do I get my money back?"

# The retrieved chunks, the best first.
CHUNKS = [
    "A refund is paid to the card that was used for the payment, within five working days.",
    "To ask for a refund, open the billing page, choose the payment, and press the refund button. A short form asks why.",
    "Refunds are not possible for gift cards and vouchers.",
    "A yearly plan can be refunded in part, for the months that are left.",
    "Support can approve refunds too.",
]


def size(text):
    """The tokens of a text: here, its words."""
    return len(text.split())


def prompt_shipped(instructions, chunks, question, limit):
    """What shipped: everything is joined, and then the prompt is cut to
    the limit, wherever that is."""
    words = instructions.split()
    for chunk in chunks:
        words += chunk.split()
    words += question.split()
    return " ".join(words[:limit])


def left_of(sizes, limit):
    """What a cut after `limit` tokens leaves of each part: for parts of
    these sizes, in order, the number of tokens of each that stay."""
    stay = []
    used = 0
    for one in sizes:
        stay.append(max(0, min(one, limit - used)))
        used += one
    return stay


def pack(chunks, room):
    """The chunks that fit whole into the room, in the order of their
    rank. It stops at the first chunk that does not fit, so that no chunk
    is kept while a better one is left out."""
    kept = []
    left = room
    for chunk in chunks:
        if size(chunk) > left:
            break
        kept.append(chunk)
        left -= size(chunk)
    return kept


def build(instructions, chunks, question, limit):
    """The prompt by the rule: the instructions, the chunks that fit
    whole, and the question, which is never cut. Returns the prompt and
    the chunks that it holds."""
    room = limit - size(instructions) - size(question)
    if room < 0:
        raise ValueError(f"the instructions and the question need {limit - room} tokens, and the limit is {limit}")
    kept = pack(chunks, room)
    return "\n".join([instructions] + kept + [question]), kept


if __name__ == "__main__":
    names = ["instructions"]
    parts = [INSTRUCTIONS]
    for number, chunk in enumerate(CHUNKS, start=1):
        names.append(f"chunk {number}")
        parts.append(chunk)
    names.append("question")
    parts.append(QUESTION)
    sizes = []
    for part in parts:
        sizes.append(size(part))
    stay = left_of(sizes, LIMIT)
    prompt, kept = build(INSTRUCTIONS, CHUNKS, QUESTION, LIMIT)

    print(f"{len(CHUNKS)} chunks in the order of their rank; the prompt has room for {LIMIT} tokens, and all the parts have {sum(sizes)}")
    print(f"\n{'part':<14}{'tokens':<8}{'as shipped':<12}whole chunks")
    for name, part, tokens, stays in zip(names, parts, sizes, stay):
        by_rule = 0
        if part in kept or part in [INSTRUCTIONS, QUESTION]:
            by_rule = tokens
        print(f"{name:<14}{tokens:<8}{stays:<12}{by_rule}")
    print(f"{'in the prompt':<14}{'':<8}{sum(stay):<12}{size(prompt)}")

    shipped = prompt_shipped(INSTRUCTIONS, CHUNKS, QUESTION, LIMIT)
    print(f"\nas shipped the prompt ends with: {' '.join(shipped.split()[-5:])}")
    print(f"by the rule the prompt ends with: {' '.join(prompt.split()[-5:])}")

    assert stay[-1] == 0 and 0 < stay[4] < sizes[4], "as shipped the question is gone, and the fourth chunk is cut in the middle"
    assert kept == CHUNKS[:2] and prompt.endswith(QUESTION), "by the rule two chunks are whole, and the question is whole"
    assert size(prompt) <= LIMIT and size(shipped) == LIMIT
    assert build(INSTRUCTIONS, CHUNKS, QUESTION, 200)[1] == CHUNKS, "with room for everything, nothing is left out"
    print("\nOK")
