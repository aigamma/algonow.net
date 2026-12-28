"""Compare teacher samples by log probability per token.

Orbit distills a model that writes replies to support tickets. For each
ticket the teacher writes three samples, and the pipeline keeps the one
that the teacher itself found most likely as the target for the student.
The job that shipped compared the samples by their total log
probability. A log probability is never above nothing, so every token
more lowers the total: a short sample nearly always won, and the student
learned to write "Thanks." and "Sorry."

The rule: samples of different lengths are compared by their log
probability per token, which is the total divided by the number of
tokens. A sample with no tokens is never kept.

Run alone: python solution.py
"""
import math

# for each ticket the samples of the teacher: a text, and the log probability of each token
TICKETS = [
    [("Thanks.", [-0.60, -0.30]),
     ("Your refund was sent on Monday.", [-0.20, -0.10, -0.30, -0.25, -0.15, -0.35, -0.05]),
     ("It can take a while, so please wait and see.",
      [-0.90, -0.60, -0.70, -0.40, -0.80, -0.50, -0.90, -0.70, -0.60, -0.80, -0.90, -0.60])],
    [("Use the link on the sign in page.",
      [-0.30, -0.10, -0.25, -0.20, -0.10, -0.35, -0.15, -0.20, -0.33]),
     ("Sorry.", [-0.80, -0.30]),
     ("Please contact us.", [-0.50, -0.70, -0.40, -0.40])],
    [("Yes, from ten to four.", [-0.10, -0.05, -0.20, -0.25, -0.10, -0.30, -0.05]),
     ("It may be.", [-0.80, -0.90, -0.70, -0.40]),
     ("We are open on Sundays from ten in the morning until four.",
      [-0.30, -0.20, -0.25, -0.35, -0.30, -0.40, -0.30, -0.35, -0.25, -0.20, -0.40, -0.30,
       -0.25])],
]


def total(sample):
    """What shipped: the log probability of the whole text, which is the
    sum over its tokens."""
    text, logprobs = sample
    return sum(logprobs)


def per_token(sample):
    """The rule: the same sum, divided by the number of tokens. A sample
    with no tokens gets minus infinity, so it is never kept."""
    text, logprobs = sample
    if not logprobs:
        return -math.inf
    return sum(logprobs) / len(logprobs)


def tokens(sample):
    """The number of tokens of a sample."""
    text, logprobs = sample
    return len(logprobs)


def kept(tickets, score):
    """For each ticket the sample with the highest score. score is a
    function: it takes a sample and gives a number."""
    picks = []
    for samples in tickets:
        picks.append(max(samples, key=score))
    return picks


def shortest_kept(tickets, picks):
    """In how many tickets the sample that was kept is as short as the
    shortest sample of its ticket."""
    count = 0
    for samples, pick in zip(tickets, picks, strict=True):
        if tokens(pick) == tokens(min(samples, key=tokens)):
            count += 1
    return count


def row(sample):
    """One line of the table: the tokens, the total, the log probability
    per token, and the text."""
    return f"  {tokens(sample):>6}  {total(sample):>6.2f}  {per_token(sample):>7.2f}  {sample[0]}"


def report(tickets, picks):
    """Print the sample that was kept for each ticket, and how often it
    was the shortest."""
    for number, pick in enumerate(picks, start=1):
        print(f"  ticket {number}  {tokens(pick):>2} tokens  {pick[0]}")
    print(f"  the shortest sample of its ticket was kept {shortest_kept(tickets, picks)} "
          f"times of {len(tickets)}")


if __name__ == "__main__":
    print(f"{len(TICKETS)} tickets, and {len(TICKETS[0])} samples of the teacher for each, "
          "with the log probability of every token")
    print()
    print("the samples of ticket 1")
    print("  tokens   total  a token")
    for sample in TICKETS[0]:
        print(row(sample))
    print("as shipped, the sample with the highest total is kept")
    shipped = kept(TICKETS, total)
    report(TICKETS, shipped)
    print("with the rule, the sample with the highest log probability per token is kept")
    ruled = kept(TICKETS, per_token)
    report(TICKETS, ruled)
    each = per_token(ruled[0])
    print(f"  per token, the sample of ticket 1 has {each:.2f}: "
          f"a typical token of it had a probability of {math.exp(each):.2f}")

    first = TICKETS[0]
    assert total(first[0]) > total(first[1]) > total(first[2]), "the total falls with the length"
    assert shipped[0][0] == "Thanks." and shipped[1][0] == "Sorry.", "short samples won"
    assert ruled[0][0] == "Your refund was sent on Monday.", "the answer of ticket 1"
    assert math.isclose(each, -0.20) and math.isclose(total(ruled[0]), -1.40), "its numbers"
    assert shipped[2] == ruled[2], "for ticket 3 both ways keep the same sample"
    assert shortest_kept(TICKETS, shipped) == 2 and shortest_kept(TICKETS, ruled) == 0, "short"
    empty = [[("", []), ("Yes.", [-0.10, -0.20])]]
    assert total(empty[0][0]) == 0 and kept(empty, total)[0][0] == "", "an empty sample won"
    assert kept(empty, per_token)[0][0] == "Yes.", "with the rule an empty sample is never kept"
    assert max(["bb", "a", "ccc"], key=len) == "ccc" and min([3, -5, 2], key=abs) == 2, "key"
    print("OK")
