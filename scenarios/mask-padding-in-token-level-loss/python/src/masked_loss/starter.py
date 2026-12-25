"""Practice: change one behavior of the worked example.

The masked mean counts every token the same, so a long sequence weighs more
than a short one: half of the ten real tokens here belong to the first row.
Write mean_of_row_means: every sequence counts the same. It returns the mean
of each row's own masked mean, and the number of rows that had a real token.

Hint: masked_mean works on a batch of any size, including a batch of one row.
Walk the rows with zip(losses, mask, strict=True). Skip a row that is padding
only (sum(mask_row) == 0) with continue, because it has no mean. For every
other row call masked_mean([loss_row], [mask_row]) and add its mean to a
total, counting the rows used. Return the total divided by that count, and
the count.

Expected: the row means are 0.40, 0.80 and 1.30, and their mean is 0.8333
over 3 sequences, where the masked mean of the tokens is 0.7000.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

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


def mean_of_row_means(losses, mask):
    """Your change goes here: every sequence counts the same. Return the mean
    of each row's own masked mean, and the number of rows that had a real token."""
    return masked_mean(losses, mask)


if __name__ == "__main__":
    losses, mask = pad_batch(SEQUENCES, 5, JUNK)
    value, rows = mean_of_row_means(losses, mask)
    if rows != 3 or abs(value - 2.5 / 3) > 1e-9:
        print(f"NOT OK: expected 0.8333 over 3 sequences; got {value:.4f} over {rows}")
        print("Take the masked mean of each row on its own, then the mean of those.")
        sys.exit(1)
    with_empty = mean_of_row_means(losses + [[JUNK] * 5], mask + [[0] * 5])
    if with_empty[1] != 3 or abs(with_empty[0] - value) > 1e-9:
        print(f"NOT OK: a row of padding only has no mean and is skipped; got {with_empty[0]:.4f} over {with_empty[1]}")
        sys.exit(1)

    print("the masked mean of each row on its own")
    for number, (loss_row, mask_row) in enumerate(zip(losses, mask, strict=True), start=1):
        row_mean, tokens = masked_mean([loss_row], [mask_row])
        print(f"  row {number}: {row_mean:.2f} over {tokens} tokens")
    token_mean, tokens = masked_mean(losses, mask)
    print(f"mean of the row means: {value:.4f} over {rows} sequences")
    print(f"masked mean of tokens: {token_mean:.4f} over {tokens} real tokens")
    print(f"with a fourth row of padding only: {with_empty[0]:.4f} over {with_empty[1]} sequences")

    assert value > token_mean, "the short rows have the higher losses, so counting rows the same raises the mean"
    print("\nOK")
