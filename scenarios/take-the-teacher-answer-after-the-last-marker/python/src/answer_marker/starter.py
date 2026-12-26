"""Practice: change one behavior of the worked example.

Three more outputs arrive, and the teacher has begun to write below its
answer: a note about its confidence, or a remark on a later line. As this
file is written, clean takes everything after the marker, so an answer with
a note under it is not one of the labels, and two good outputs are set
aside. Change clean so that it takes the first line that follows the
marker and holds any text.

Hint: strip without a value removes spaces and line ends at both ends, and
splitlines gives the lines of a text as a list. A text of nothing has no
first line.

Expected: of the fifteen outputs, eleven are kept and four are set aside.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

MARKER = "Answer:"
LABELS = {"refund", "exchange", "shipping", "account"}

OUTPUTS = [
    ("t01", "The customer was charged twice and wants the second charge back.\nAnswer: refund"),
    ("t02", "The parcel has not arrived after nine days.\nAnswer: shipping"),
    ("t03", "I must finish with a line that starts with Answer: and one label. The shoes are too small, and the customer wants a bigger pair.\nAnswer: exchange"),
    ("t04", "The customer cannot log in after a password reset.\nAnswer: Account."),
    ("t05", "Answer: shipping? The tracking page shows the parcel as delivered, so no. The customer wants the money back.\nAnswer: refund"),
    ("t06", "The customer asks to change the email address on the profile.\nAnswer: account"),
    ("t07", "The customer asks where the invoice can be downloaded. None of the labels fits well.\nAnswer: billing"),
    ("t08", "The jacket arrived in the wrong color, and the customer wants the right one.\nAnswer: exchange"),
    ("t09", "The parcel is late, and the customer wants the money back if it does not arrive by Friday. This could be shipping or refund"),
    ("t10", "The blender was sent back. The customer would take the money or another blender.\nAnswer: refund or exchange"),
    ("t11", "The customer wants to close the account and to have all data deleted.\nAnswer: ACCOUNT"),
    ("t12", "The order was sent to an old address.\nAnswer: shipping"),
]


MORE = [
    ("t13", "The customer was charged for a plan that had been cancelled.\nAnswer: refund\n(confidence: high)"),
    ("t14", "The trousers are too long, and the customer wants the shorter cut.\nAnswer:\nexchange\n\nI am fairly sure about this one."),
    ("t15", "The customer asks how to pay by bank transfer.\nAnswer:\n"),
]


def clean(after):
    """Your change goes here. As shipped, everything after the marker is
    taken, without the spaces, line ends, and full stops around it, and in
    lower case."""
    return after.strip(" .\n").lower()


def read(output, labels):
    """The label of one output and no reason, or no label and the reason
    why there is none."""
    before, marker, after = output.rpartition(MARKER)
    if marker == "":
        return None, "no marker"
    label = clean(after)
    if label not in labels:
        return None, "not a label"
    return label, None


def collect(outputs, labels):
    """The (id, label) pairs to train on, and the (id, reason) pairs that
    are set aside."""
    kept = []
    rejected = []
    for ticket, output in outputs:
        label, reason = read(output, labels)
        if label is None:
            rejected.append((ticket, reason))
        else:
            kept.append((ticket, label))
    return kept, rejected


if __name__ == "__main__":
    try:
        got = clean(" refund\n(confidence: high)")
    except IndexError:
        got = "an IndexError"
    if got != "refund":
        print(f"NOT OK: a note on the line below the answer is not part of it: 'refund' is wanted; got {got!r}")
        sys.exit(1)
    try:
        got = clean("\n\nexchange\nI am fairly sure.")
    except IndexError:
        got = "an IndexError"
    if got != "exchange":
        print(f"NOT OK: the answer may stand on the line below the marker: the first line that holds any text is wanted; got {got!r}")
        sys.exit(1)
    try:
        got = [clean(""), clean(" \n ")]
    except IndexError:
        print("NOT OK: with nothing after the marker there is no first line: give back the empty text, and not an error")
        sys.exit(1)
    if got != ["", ""]:
        print(f"NOT OK: with nothing after the marker the empty text is wanted; got {got!r}")
        sys.exit(1)
    got = clean(" Account. ")
    if got != "account":
        print(f"NOT OK: the full stop and the capital still go: 'account' is wanted; got {got!r}")
        sys.exit(1)

    outputs = OUTPUTS + MORE
    kept, rejected = collect(outputs, LABELS)
    print(f"{len(outputs)} outputs: the twelve of the worked example, and three more")
    for ticket, label in kept[-2:]:
        print(f"{ticket}  kept as {label}")
    for ticket, reason in rejected[-1:]:
        print(f"{ticket}  set aside: {reason}")
    print(f"kept: {len(kept)}; set aside: {len(rejected)}")
    print("\nOK")
