"""Worked example: batch examples of similar length together to cut padding.

Orbit fine-tunes on support tickets whose length varies from 9 to 51 tokens.
Every batch is padded to its longest example, and the batches were taken in
file order, so short and long tickets shared a batch: of the 596 token
positions the model processed, 256 were padding. This file sorts the examples
by length before it cuts them into batches, and counts what that saves.

Input: the token counts of twelve examples, inline, and a batch size of four.
Output: the batches each way, with their padding, and the totals.
Run alone: python solution.py
"""

# Tokens in each training example, in file order. An example is known by its
# index in this list: example 0 has 12 tokens, example 1 has 48.
LENGTHS = [12, 48, 9, 30, 51, 14, 27, 10, 45, 33, 11, 50]
BATCH_SIZE = 4


def cut(order, size):
    """Cut a list of example indexes into batches of `size`. The last batch
    is shorter when the count does not divide evenly."""
    if size < 1:
        raise ValueError(f"batch size must be at least 1, got {size}")
    batches = []
    for start in range(0, len(order), size):
        batches.append(order[start:start + size])
    return batches


def batches_in_file_order(lengths, size):
    """What shipped: examples 0, 1, 2 and so on, cut as they come."""
    return cut(list(range(len(lengths))), size)


def batches_by_length(lengths, size):
    """Sort the indexes by the length of their example, shortest first, and
    then cut. Examples of equal length stay in file order."""
    order = sorted(range(len(lengths)), key=lambda index: lengths[index])
    return cut(order, size)


def width_of(batch, lengths):
    """The length of the longest example in a batch. Every example of the
    batch is padded to this width."""
    longest = max(batch, key=lambda index: lengths[index])
    return lengths[longest]


def padding_report(batches, lengths):
    """Token positions processed, real tokens, and padding."""
    positions = real = 0
    for batch in batches:
        positions += len(batch) * width_of(batch, lengths)
        for index in batch:
            real += lengths[index]
    return positions, real, positions - real


def show(title, batches, lengths):
    """Print every batch with its lengths, its width, and its padding, and
    then the totals."""
    print(title)
    for batch in batches:
        shown = []
        for index in batch:
            shown.append(f"{lengths[index]:>2}")
        _, _, padding = padding_report([batch], lengths)
        line = f"  examples {str(batch):<16} lengths {' '.join(shown)}"
        print(f"{line}   width {width_of(batch, lengths)}   padding {padding:>3}")
    positions, real, padding = padding_report(batches, lengths)
    print(f"  {positions} positions for {real} real tokens: {padding} are padding ({100 * padding / positions:.1f}%)")


if __name__ == "__main__":
    print(f"{len(LENGTHS)} examples, {sum(LENGTHS)} real tokens, in batches of {BATCH_SIZE}\n")
    shipped = batches_in_file_order(LENGTHS, BATCH_SIZE)
    show("what shipped, batches in file order:", shipped, LENGTHS)
    print()
    by_length = batches_by_length(LENGTHS, BATCH_SIZE)
    show("sorted by length first:", by_length, LENGTHS)

    before, real, wasted = padding_report(shipped, LENGTHS)
    after, same_real, left = padding_report(by_length, LENGTHS)
    print(f"\nthe same {real} real tokens in {before - after} fewer positions")

    seen = []
    for batch in by_length:
        seen.extend(batch)
    assert sorted(seen) == list(range(len(LENGTHS))), "every example is in exactly one batch"
    assert (before, real, wasted) == (596, 340, 256), "what shipped: 256 of 596 positions are padding"
    assert (after, same_real, left) == (384, 340, 44), "sorted first: 44 of 384"
    assert by_length[0] == [2, 7, 10, 0], "the four shortest examples, shortest first"
    print("\nOK")
