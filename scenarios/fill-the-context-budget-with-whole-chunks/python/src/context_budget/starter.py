"""Practice: change one behavior of the worked example.

The worked example stops at the first chunk that does not fit. After two
chunks there is room for 6 more tokens. The third chunk has 9, so the
packing stops there, and the fifth chunk, which has 5 tokens, is never
tried. Change pack so that a chunk that does not fit is skipped, and the
chunks after it are still tried, in the order of their rank.

Hint: break leaves a loop, and continue goes on with the next item.

Expected: the chunks 1, 2, and 5 are kept, and the prompt has 59 of its
60 tokens, where it had 54.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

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


def pack_in_order(chunks, room):
    """The pack of the worked example. The chunks that fit whole into the room, in the order of their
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


def pack(chunks, room):
    """Your change goes here. As shipped it is the pack of the worked
    example, which stops at the first chunk that does not fit."""
    return pack_in_order(chunks, room)


def numbers(kept):
    """The numbers of some chunks of the lesson, counted from one, and 0
    for a text that is not one of them."""
    out = []
    for chunk in kept:
        if chunk in CHUNKS:
            out.append(CHUNKS.index(chunk) + 1)
        else:
            out.append(0)
    return out


if __name__ == "__main__":
    room = LIMIT - size(INSTRUCTIONS) - size(QUESTION)
    got = pack(["a b c d e f", "g h", "i j", "k l"], 7)
    if got != ["a b c d e f"]:
        print(f"NOT OK: the best chunk is kept when it fits, even when three smaller ones would fill the room; got {got!r}")
        sys.exit(1)
    got = numbers(pack(CHUNKS, room))
    if got != [1, 2, 5]:
        print(f"NOT OK: the third and the fourth chunk do not fit, and the fifth does; got the chunks {got!r}")
        sys.exit(1)
    got = pack(["a b c", "d e f g", "h i j"], 6)
    if got != ["a b c", "h i j"]:
        print(f"NOT OK: a chunk that fills the room that is left fits; got {got!r}")
        sys.exit(1)

    before = pack_in_order(CHUNKS, room)
    after = pack(CHUNKS, room)
    print(f"{len(CHUNKS)} chunks in the order of their rank; they have room for {room} of the {LIMIT} tokens of the prompt")
    print(f"\n{'chunk':<7}{'tokens':<8}{'stop at the first that does not fit':<37}skip it, and try the next")
    used_before = 0
    used = 0
    for number, chunk in enumerate(CHUNKS, start=1):
        one = "left out"
        if chunk in before:
            one = "kept"
            used_before += size(chunk)
        other = "left out"
        if chunk in after:
            other = "kept"
            used += size(chunk)
        print(f"{number:<7}{size(chunk):<8}{one:<37}{other}")
    print(f"{'room used':<15}{f'{used_before} of {room}':<37}{used} of {room}")
    print("\nOK")
