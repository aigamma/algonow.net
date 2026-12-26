"""Practice: change one behavior of the worked example.

Perplexity is the exponential of the mean loss of a token. As this file is
written, perplexity takes the perplexity of every batch and averages those:
the mistake of the worked example, one level up. Change it so that it is
the exponential of the mean loss over tokens.

Hint: add up count * loss and the counts over the batches, as loss_by_tokens
does in the worked example, divide once, and call math.exp once, at the
very end.

Expected: the ten examples have a perplexity of 7.64 for every batch size.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import math
import sys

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


def perplexity_shipped(batches):
    """What shipped: the mean of the perplexities of the batches."""
    total = 0.0
    for tokens, loss in batches:
        total += math.exp(loss)
    return total / len(batches)


def perplexity(batches):
    """Your change goes here. As shipped it is the mean of the perplexities of the batches."""
    total = 0.0
    for tokens, loss in batches:
        total += math.exp(loss)
    return total / len(batches)


if __name__ == "__main__":
    got = perplexity([(2, 1.0)])
    if round(got, 2) != 2.72:
        print(f"NOT OK: one batch of 2 tokens with a mean loss of 1.0 has a perplexity of e, 2.72: divide the summed loss by the tokens before the exponential; got {got:.2f}")
        sys.exit(1)
    got = perplexity([(10, 1.0), (10, 3.0)])
    if round(got, 2) != 7.39:
        print(f"NOT OK: two batches of 10 tokens with mean losses of 1.0 and 3.0 have a mean loss of 2.0, and a perplexity of 7.39; the mean of their two perplexities is 11.40; got {got:.2f}")
        sys.exit(1)
    got = perplexity([(30, 1.0), (10, 3.0)])
    if round(got, 2) != 4.48:
        print(f"NOT OK: 30 tokens at 1.0 and 10 tokens at 3.0 have a mean loss of 1.5, and a perplexity of 4.48: every batch counts by its tokens; got {got:.2f}")
        sys.exit(1)

    print(f"{'batch size':>10}{'batches':>10}{'as shipped':>13}{'exp of the mean loss':>23}")
    for size in SIZES:
        batches = batched(EXAMPLES, size)
        print(f"{size:>10}{len(batches):>10}{perplexity_shipped(batches):>13.2f}{perplexity(batches):>23.2f}")
    print(f"\nthe perplexity of the {len(EXAMPLES)} examples is {perplexity(EXAMPLES):.2f} for every batch size")
    print("\nOK")
