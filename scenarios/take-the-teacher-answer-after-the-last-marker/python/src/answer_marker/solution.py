"""Worked example: take the teacher's answer after the last marker.

Orbit distills a large model into a small classifier of support tickets.
The teacher is asked to reason first and to end with a line that starts
with "Answer:" and holds one of four labels. The parser that shipped took
whatever followed the first marker. Where the reasoning itself contained
the marker, a piece of the reasoning became the label, and an output
without a marker became a label as a whole. The training file had eleven
different labels where the task has four. This file takes what follows the
last marker, and keeps it only when it is one of the labels.

Input: twelve outputs of the teacher, inline, each with the id of its ticket.
Output: the label of each output both ways, what is kept, and what is set
aside with its reason.
Run alone: python solution.py
"""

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


def label_shipped(output):
    """What shipped: whatever follows the first marker, and the whole
    output when there is no marker."""
    before, marker, after = output.partition(MARKER)
    if marker == "":
        return output.strip()
    return after.strip()


def clean(after):
    """What follows the marker, without the spaces, line ends, and full
    stops around it, and in lower case."""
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


def short(text, width):
    """A text on one line, cut to `width` characters."""
    text = text.replace("\n", " / ")
    if len(text) > width:
        return text[:width - 3] + "..."
    return text


if __name__ == "__main__":
    kept, rejected = collect(OUTPUTS, LABELS)
    labels = dict(kept)
    reasons = dict(rejected)
    print(f"{len(OUTPUTS)} outputs of the teacher, and {len(LABELS)} labels: {', '.join(sorted(LABELS))}")

    print(f"\n{'ticket':<8}{'as shipped':<34}after the last marker")
    shipped = []
    for ticket, output in OUTPUTS:
        shipped.append(label_shipped(output))
        if ticket in labels:
            ours = labels[ticket]
        else:
            ours = f"set aside: {reasons[ticket]}"
        print(f"{ticket:<8}{short(shipped[-1], 31):<34}{ours}")

    known = 0
    for label in shipped:
        if label in LABELS:
            known += 1
    print(f"\nas shipped:    {len(shipped)} examples with {len(set(shipped))} different labels; {known} examples have one of the {len(LABELS)} labels")
    print(f"with the rule: {len(kept)} examples with {len(set(labels.values()))} different labels; {len(rejected)} outputs are set aside")

    assert len(set(shipped)) == 11 and known == 5
    assert set(labels.values()) == LABELS and len(kept) == 9
    assert rejected == [("t07", "not a label"), ("t09", "no marker"), ("t10", "not a label")]
    print("\nOK")
