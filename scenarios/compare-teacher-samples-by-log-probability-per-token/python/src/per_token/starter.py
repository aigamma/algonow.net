"""Practice: change one behavior of the worked example.

Per token, a text of two tokens can still win: "Done." has two tokens
that the teacher found very likely, and it beats a whole answer. A mean
of two numbers is also far more a matter of luck than a mean of twenty.
Change long_enough so that samples with fewer than a least number of
tokens are left out of the choice. When no sample of a ticket is long
enough, all of them stay in the choice. The list that the function is
given is not changed.

Expected: ticket 1 keeps a sample of 6 tokens, -0.25 a token: Your order was shipped today.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import math
import sys

LEAST = 5
# for each ticket the samples of the teacher: a text, and the log probability of each token
TICKETS = [
    [("Done.", [-0.05, -0.10]),
     ("Your order was shipped today.", [-0.20, -0.30, -0.25, -0.35, -0.30, -0.10]),
     ("We will look into it.", [-0.60, -0.50, -0.70, -0.60, -0.40, -0.20])],
    [("No.", [-0.90, -0.20]),
     ("Yes.", [-0.30, -0.10])],
    [("Ok.", [-0.02, -0.04]),
     ("Please try that again.", [-0.20, -0.30, -0.10, -0.25, -0.15]),
     ("It is not clear to us what you mean.",
      [-0.70, -0.50, -0.60, -0.80, -0.40, -0.60, -0.70, -0.50, -0.80, -0.40])],
]


def per_token(sample):
    """The log probability of a sample, divided by the number of its
    tokens. A sample with no tokens gets minus infinity."""
    text, logprobs = sample
    if not logprobs:
        return -math.inf
    return sum(logprobs) / len(logprobs)


def tokens(sample):
    """The number of tokens of a sample."""
    text, logprobs = sample
    return len(logprobs)


def long_enough(samples, least):
    """Your change goes here. As shipped: every sample is in the
    choice."""
    return samples


if __name__ == "__main__":
    picks = []
    for number, samples in enumerate(TICKETS, start=1):
        before = list(samples)
        pool = long_enough(samples, LEAST)
        if samples != before:
            print(f"NOT OK: the samples of ticket {number} were changed; build a new list, "
                  "and leave the list of the ticket as it is")
            sys.exit(1)
        if not pool:
            print(f"NOT OK: no sample of ticket {number} has {LEAST} tokens, and none was left "
                  "to choose from; when none is long enough, all stay in the choice")
            sys.exit(1)
        picks.append(max(pool, key=per_token))
    if tokens(picks[0]) < LEAST:
        print(f"NOT OK: ticket 1 kept {picks[0][0]} which has {tokens(picks[0])} tokens, "
              f"where samples of at least {LEAST} tokens were there")
        sys.exit(1)
    if picks[2][0] != "Please try that again.":
        print(f"NOT OK: ticket 3 kept {picks[2][0]} and not the sample of exactly {LEAST} "
              f"tokens; at least {LEAST} means {LEAST} or more")
        sys.exit(1)
    if picks[1][0] != "Yes.":
        print(f"NOT OK: ticket 2 kept {picks[1][0]} where no sample is long enough; "
              "then all of them are in the choice, and Yes. has the most per token")
        sys.exit(1)

    print(f"samples under {LEAST} tokens are left out of the choice, "
          "unless no sample of the ticket is long enough")
    for number, pick in enumerate(picks, start=1):
        print(f"  ticket {number} keeps a sample of {tokens(pick)} tokens, "
              f"{per_token(pick):.2f} a token: {pick[0]}")
    print("OK")
