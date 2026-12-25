"""Worked example: average a token-level loss over real tokens, not padding.

Orbit distills a large summarizer (the teacher) into a small one (the
student). At every token the training code computes a loss: how far the
student's prediction is from the teacher's. Sequences in a batch have
different lengths, so the short ones are padded to one width, and a mask says
which positions are real. What shipped zeroed the padding and then divided by
every position, so the reported loss fell whenever a batch was padded more.
This file takes the mean over the real tokens only, and shows both numbers
for the same three sequences at two widths.

Input: the per-token losses of three sequences, inline.
Output: the padded batch and both means, at a width of 5 and at a width of 8.
Run alone: python solution.py
"""

# The loss at each real token of three sequences of 5, 3, and 2 tokens.
SEQUENCES = [[0.2, 0.4, 0.6, 0.4, 0.4], [0.9, 0.7, 0.8], [1.5, 1.1]]
JUNK = 9.9      # a padding position still gets a number from the model; it means nothing


def pad_batch(rows, width, fill):
    """Pad every row to `width`. Returns the padded rows and a mask of the
    same shape: 1 where the token is real, 0 where it is padding."""
    losses = []
    mask = []
    for row in rows:
        missing = width - len(row)
        if missing < 0:
            raise ValueError(f"a row of {len(row)} tokens does not fit in a width of {width}")
        losses.append(row + [fill] * missing)
        mask.append([1] * len(row) + [0] * missing)
    return losses, mask


def masked_mean(losses, mask):
    """The mean loss of a real token, and how many real tokens there are."""
    total = 0.0
    tokens = 0
    for loss_row, mask_row in zip(losses, mask, strict=True):
        for loss, keep in zip(loss_row, mask_row, strict=True):
            if keep:                                # 1 counts as true, 0 as false
                total += loss
                tokens += 1
    if tokens == 0:
        raise ValueError("no real tokens in the batch")
    return total / tokens, tokens


def diluted_mean(losses, mask):
    """What shipped: zero the padding, then divide by every position."""
    total = 0.0
    positions = 0
    for loss_row, mask_row in zip(losses, mask, strict=True):
        for loss, keep in zip(loss_row, mask_row, strict=True):
            total += loss * keep
            positions += 1
    return total / positions, positions


if __name__ == "__main__":
    print(f"{len(SEQUENCES)} sequences; the loss at each real token adds up like this:")
    for row in SEQUENCES:
        print(f"  {len(row)} tokens, sum {sum(row):.2f}, mean {sum(row) / len(row):.2f}")

    results = {}
    for width in [5, 8]:
        losses, mask = pad_batch(SEQUENCES, width, JUNK)
        print(f"\npadded to a width of {width} (padding in brackets)")
        for loss_row, mask_row in zip(losses, mask, strict=True):
            line = " "
            for loss, keep in zip(loss_row, mask_row, strict=True):
                if keep:
                    line += f" {loss:.1f}  "
                else:
                    line += f"[{loss:.1f}] "
            print(line.rstrip())
        mean, tokens = masked_mean(losses, mask)
        shipped, positions = diluted_mean(losses, mask)
        print(f"  masked mean   {mean * tokens:.2f} / {tokens} real tokens = {mean:.4f}")
        print(f"  what shipped  {shipped * positions:.2f} / {positions} positions = {shipped:.4f}")
        results[width] = (mean, shipped)

    try:
        masked_mean([[JUNK, JUNK]], [[0, 0]])
    except ValueError as error:
        print(f"\nrejected: {error}")
    try:
        pad_batch(SEQUENCES, 4, JUNK)
    except ValueError as error:
        print(f"rejected: {error}")

    assert results[5][0] == results[8][0], "padding must not change the masked mean"
    assert results[8][1] < results[5][1] < results[5][0], "what shipped falls as the padding grows"
    print("\nOK")
