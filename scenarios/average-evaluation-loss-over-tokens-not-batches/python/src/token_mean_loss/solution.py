"""Worked example: average the evaluation loss over tokens, not over batches.

Orbit evaluates every checkpoint of its fine-tuned model on a held-out set.
The loop that shipped asked the model for the mean loss of each batch and
averaged those means. Batches do not hold the same number of tokens, so a
batch of short examples counted as much as a batch of long ones, and the
reported loss moved when the batch size changed. This file weights every
batch by its tokens, which gives the mean loss of a token whatever the
batches are.

Input: ten examples with their tokens and their mean loss per token, inline.
Output: the evaluation loss both ways for three batch sizes.
Run alone: python solution.py
"""

EXAMPLES = [            # (tokens, mean loss of a token), in the order of the loader: shortest first
    (8, 3.10), (10, 2.95), (12, 2.90), (16, 2.70), (24, 2.50),
    (40, 2.30), (64, 2.10), (96, 2.00), (160, 1.90), (220, 1.85),
]
SIZES = [1, 4, 10]      # examples in a batch


def batched(examples, size):
    """What the model reports for batches of `size` examples: for each
    batch, its tokens and the mean loss of a token in it."""
    batches = []
    for start in range(0, len(examples), size):
        tokens = 0
        total = 0.0
        for count, loss in examples[start:start + size]:
            tokens += count
            total += count * loss
        batches.append((tokens, total / tokens))
    return batches


def loss_shipped(batches):
    """What shipped: the mean of the batch means. Every batch counts once."""
    total = 0.0
    for tokens, loss in batches:
        total += loss
    return total / len(batches)


def loss_by_tokens(batches):
    """The mean loss of a token: every batch counts by its tokens."""
    total = 0.0
    tokens = 0
    for count, loss in batches:
        total += count * loss
        tokens += count
    if tokens == 0:
        raise ValueError("no tokens to average over")
    return total / tokens


if __name__ == "__main__":
    tokens = 0
    for count, loss in EXAMPLES:
        tokens += count
    print(f"{len(EXAMPLES)} examples, {tokens} tokens; the mean loss of a token is {loss_by_tokens(EXAMPLES):.4f}")

    print(f"\n{'batch size':>10}{'batches':>10}{'as shipped':>13}{'by tokens':>12}")
    old = []
    new = []
    for size in SIZES:
        batches = batched(EXAMPLES, size)
        old.append(loss_shipped(batches))
        new.append(loss_by_tokens(batches))
        print(f"{size:>10}{len(batches):>10}{old[-1]:>13.4f}{new[-1]:>12.4f}")

    print(f"\nas shipped, the loss moves by {max(old) - min(old):.4f} with the batch size; by tokens it moves by {max(new) - min(new):.4f}")

    assert max(new) - min(new) < 1e-12, "the mean loss of a token does not depend on the batches"
    assert max(old) - min(old) > 0.3, "what shipped does"
    assert abs(old[-1] - new[-1]) < 1e-12, "the two agree when one batch holds everything"
    print("\nOK")
