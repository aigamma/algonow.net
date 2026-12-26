"""Practice: change one behavior of the worked example.

The worked example cuts a long reply after eleven words, wherever that
is: in the middle of a sentence. The student then learns that a reply may
stop there. Change target so that a reply that has to be cut is cut at
the end of a sentence: of the words that fit, keep the ones up to the
last word that ends a sentence. When no sentence ends in the room, keep
the plain cut. A reply that fits is not cut at all.

Hint: word[-1] is the last character of a word, and in asks whether it
is one of the characters of SENTENCE_ENDS. Walk back from the last word
that fits.

Expected: the three long replies end after fixed., report., and May.,
and all eight targets end at the end of a sentence.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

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


SENTENCE_ENDS = ".!?"   # a token that ends with one of these ends a sentence

def plain_cut(reply, limit):
    """The target of the worked example. Cut first, then end: at most limit - 1 tokens of the reply, and the
    end marker after them. A limit below 1 has no room for the marker."""
    if limit < 1:
        raise ValueError(f"a target needs room for the end marker; got a limit of {limit}")
    tokens = reply.split()[:limit - 1]
    tokens.append(END)
    return tokens


def target(reply, limit):
    """Your change goes here. As shipped it is the plain cut of the worked
    example."""
    return plain_cut(reply, limit)


def sentence_end(tokens):
    """Whether the last word of a target, before the marker, ends a
    sentence."""
    return len(tokens) > 1 and tokens[-2][-1] in SENTENCE_ENDS


if __name__ == "__main__":
    got = target(REPLIES[3], LIMIT)
    if got != ["The", "outage", "is", "fixed.", END]:
        print(f"NOT OK: the fourth reply is cut after its first sentence, which is the last one that fits; got {got!r}")
        sys.exit(1)
    got = target("Done. Your refund was sent today. It can take three days to show on your statement.", LIMIT)
    if got != ["Done.", "Your", "refund", "was", "sent", "today.", END]:
        print(f"NOT OK: of two sentences that fit, both are kept: the cut is at the last end of a sentence; got {got!r}")
        sys.exit(1)
    got = target("Our engineers are looking into the sync problem and will write to you soon.", LIMIT)
    if got != plain_cut("Our engineers are looking into the sync problem and will write to you soon.", LIMIT):
        print(f"NOT OK: when no sentence ends in the room, the plain cut is kept; got {got!r}")
        sys.exit(1)
    got = target("It works. Thanks", LIMIT)
    if got != ["It", "works.", "Thanks", END]:
        print(f"NOT OK: a reply that fits is not cut at all; got {got!r}")
        sys.exit(1)

    print(f"{len(REPLIES)} replies of the teacher; a target has room for {LIMIT} tokens")
    print(f"\n{'reply':<7}{'words':<7}{'the plain cut':<30}cut at the end of a sentence")
    kept_plain = 0
    kept = 0
    whole_plain = 0
    whole = 0
    for number, reply in enumerate(REPLIES, start=1):
        before = plain_cut(reply, LIMIT)
        after = target(reply, LIMIT)
        kept_plain += len(before) - 1
        kept += len(after) - 1
        if sentence_end(before):
            whole_plain += 1
        if sentence_end(after):
            whole += 1
        print(f"{number:<7}{len(reply.split()):<7}{f'{len(before)} tokens, last word {before[-2]}':<30}{len(after)} tokens, last word {after[-2]}")
    print(f"\n{'':<30}{'the plain cut':<16}at the end of a sentence")
    print(f"{'targets that end a sentence':<30}{f'{whole_plain} of {len(REPLIES)}':<16}{whole} of {len(REPLIES)}")
    print(f"{'words of the teacher kept':<30}{kept_plain:<16}{kept}")
    print("\nOK")
