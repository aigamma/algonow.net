"""Worked example: keep the end marker when a target is cut.

Orbit distills a large model into a small one that writes short replies
to tickets. The replies of the teacher are the training targets, and a
target has room for 12 tokens. The script that made the targets added the
end marker to each reply and then cut the target to 12 tokens. So every
reply of more than 11 words lost its marker, and the student learned that
a long reply never ends: in use it wrote on until the server cut it off.
This file cuts first and ends afterwards, so that every target ends with
the marker.

Input: eight replies of the teacher, inline. A token is a word here.
Output: for each reply its target as shipped and its target by the rule,
with the number of tokens and the last token, and how many targets end
with the marker each way.
Run alone: python solution.py
"""

END = "<end>"      # the end marker: the token that tells the student to stop
LIMIT = 12         # the room of a target, in tokens, the marker included

REPLIES = [
    "Your refund was sent today.",
    "Please restart the app and sign in again.",
    "We have reset your password. Check your email for the link.",
    "The outage is fixed. All services have been running normally since nine this morning.",
    "Thanks for the report. Our engineers are looking into the sync problem and will write to you as soon as it is fixed.",
    "You can export notes from the share menu.",
    "Your plan renews on the first of May. To cancel before then, open the billing page and choose cancel.",
    "That feature is not part of the free plan.",
]


def target_shipped(reply, limit):
    """What shipped: the end marker is added, and then the target is cut.
    A reply that is too long loses its marker."""
    tokens = reply.split()
    tokens.append(END)
    return tokens[:limit]


def target(reply, limit):
    """Cut first, then end: at most limit - 1 tokens of the reply, and the
    end marker after them. A limit below 1 has no room for the marker."""
    if limit < 1:
        raise ValueError(f"a target needs room for the end marker; got a limit of {limit}")
    tokens = reply.split()[:limit - 1]
    tokens.append(END)
    return tokens


def ends(tokens):
    """Whether a target ends with the end marker."""
    return len(tokens) > 0 and tokens[-1] == END


def is_cut(reply, limit):
    """Whether a reply has more words than a target has room for."""
    return len(reply.split()) > limit - 1


def told(tokens):
    """A target in words, for the table: its length and its last token."""
    return f"{len(tokens)} tokens, ends {tokens[-1]}"


if __name__ == "__main__":
    print(f"{len(REPLIES)} replies of the teacher; a target has room for {LIMIT} tokens, and {END} is the end marker")

    print(f"\n{'reply':<7}{'words':<7}{'as shipped':<28}cut first, then end")
    ended_shipped = 0
    ended = 0
    cut = 0
    for number, reply in enumerate(REPLIES, start=1):
        shipped = target_shipped(reply, LIMIT)
        fixed = target(reply, LIMIT)
        if ends(shipped):
            ended_shipped += 1
        if ends(fixed):
            ended += 1
        if is_cut(reply, LIMIT):
            cut += 1
        print(f"{number:<7}{len(reply.split()):<7}{told(shipped):<28}{told(fixed)}")

    print(f"\nas shipped: {ended_shipped} of {len(REPLIES)} targets end with the marker")
    print(f"cut first, then end: {ended} of {len(REPLIES)}, and {cut} of them are cut in the middle of a sentence")

    assert ended_shipped == 5 and ended == len(REPLIES), "as shipped the three long replies lose their marker"
    assert target(REPLIES[3], LIMIT)[-2:] == ["since", END], "the marker takes the last place, and the reply gets one place less"
    assert target(REPLIES[2], LIMIT) == target_shipped(REPLIES[2], LIMIT), "a reply of eleven words fits with its marker either way"
    assert len(target(REPLIES[4], LIMIT)) == LIMIT, "no target is longer than the limit"
    print("\nOK")
