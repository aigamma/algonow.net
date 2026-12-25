"""Answer to the practice variation: batches_in_buckets shuffles the indexes
with a seed and sorts by length only inside buckets of a few batches.
Everything outside the marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
import random
import sys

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


# --- answer begins ---
def batches_in_buckets(lengths, size, per_bucket, seed):
    """Shuffle the indexes, cut them into buckets of per_bucket batches, and
    sort by length only inside each bucket. Most of the padding goes, and
    the batches still change with the seed."""
    order = list(range(len(lengths)))
    random.Random(seed).shuffle(order)
    batches = []
    for bucket in cut(order, size * per_bucket):
        bucket.sort(key=lambda index: lengths[index])
        batches.extend(cut(bucket, size))
    return batches
# --- answer ends ---


if __name__ == "__main__":
    batches = batches_in_buckets(LENGTHS, BATCH_SIZE, 2, 1)
    if batches != [[7, 10, 0, 5], [6, 3, 8, 11], [2, 9, 1, 4]]:
        print(f"NOT OK: with seed 1 and buckets of 2 batches, the batches are [[7, 10, 0, 5], [6, 3, 8, 11], [2, 9, 1, 4]]; got {batches}")
        print("Shuffle the indexes with random.Random(seed), cut them into buckets, and sort inside each bucket.")
        sys.exit(1)
    other = batches_in_buckets(LENGTHS, BATCH_SIZE, 2, 2)
    if other == batches:
        print("NOT OK: another seed gives other batches, and seed 2 gave the same batches as seed 1")
        sys.exit(1)
    whole = batches_in_buckets(LENGTHS, BATCH_SIZE, 3, 5)
    if whole != batches_by_length(LENGTHS, BATCH_SIZE):
        print(f"NOT OK: one bucket that holds all twelve examples is the full sort, whatever the seed; got {whole}")
        sys.exit(1)

    show("shuffled with seed 1, then sorted inside buckets of 2 batches:", batches, LENGTHS)
    in_order = padding_report(cut(list(range(len(LENGTHS))), BATCH_SIZE), LENGTHS)
    by_length = padding_report(batches_by_length(LENGTHS, BATCH_SIZE), LENGTHS)
    print(f"file order pads {in_order[2]} positions and the full sort {by_length[2]}")
    print(f"seed 2 gives other batches: {other}")
    print("one bucket that holds everything is the full sort, whatever the seed")

    seen = []
    for batch in batches:
        seen.extend(batch)
    assert sorted(seen) == list(range(len(LENGTHS))), "every example is in exactly one batch"
    print("\nOK")
