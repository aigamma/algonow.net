"""Practice: change one behavior of the worked example.

A sample can go off by one word: 30 days where the others say 5. It
shares nearly all its words with the others, so the overlap does not
see it, and as the file is written such a sample is kept for the first
prompt. Change overlap so that two texts which state different numbers
do not agree at all: their overlap is 0.0. Two texts with the same
numbers, or with no numbers, are compared as before.

Hint: numbers(text) gives the numbers of a text as a set. Compare the
two sets with != before anything else.

Expected: 0 of 4 kept samples were marked as off.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

SAMPLES = {
    "How long does a refund take?": [
        "A refund takes 30 business days to arrive.",
        "A refund takes 5 business days.",
        "Refunds take 5 days to arrive.",
    ],
    "How many seats does the team plan have?": [
        "The team plan has 10 seats.",
        "The team plan has 10 seats and you can add more.",
        "The team plan has 25 seats.",
    ],
    "When is support open?": [
        "Support is open from 9 to 17 on weekdays.",
        "Support is open 9 to 17.",
        "We are open from 9 to 17 on weekdays.",
    ],
    "How do I reset my password?": [
        "Use the reset link on the sign in page.",
        "Use the reset link on the sign in page of the app.",
        "Open the sign in page and use the reset link.",
    ],
}
# the samples that a person who read all twelve marked as off: a wrong number
OFF = {
    "A refund takes 30 business days to arrive.",
    "The team plan has 25 seats.",
}


def words(text):
    """The words of a text as a set: in small letters, and without the
    signs at the end of a sentence."""
    out = set()
    for word in text.lower().split():
        word = word.strip(".,?!")
        if word:
            out.add(word)
    return out


def numbers(text):
    """The numbers of a text, as a set of its words that are digits."""
    out = set()
    for word in words(text):
        if word.isdigit():
            out.add(word)
    return out


def overlap(one, other):
    """Your change goes here. As shipped: the words that both texts have,
    as a share of all words that either has. From 0.0 to 1.0."""
    both = words(one) & words(other)
    either = words(one) | words(other)
    return len(both) / len(either) if either else 0.0


def agreement(samples):
    """For each sample, its mean overlap with the other samples."""
    out = []
    for place, sample in enumerate(samples):
        total = 0.0
        for there, other in enumerate(samples):
            if there != place:
                total += overlap(sample, other)
        out.append(total / (len(samples) - 1) if len(samples) > 1 else 0.0)
    return out


def agreed(samples):
    """The sample that the others agree with most. Of equal ones, the
    earliest: a later one has to be higher by more than a rounding error."""
    scores = agreement(samples)
    best = 0
    for place, score in enumerate(scores):
        if score > scores[best] + 1e-9:
            best = place
    return samples[best]


if __name__ == "__main__":
    got = overlap("A refund takes 5 business days.", "A refund takes 30 business days.")
    if got != 0.0:
        print(f"NOT OK: 5 days and 30 days are two answers, so their overlap is 0.0; got {got:.2f}")
        sys.exit(1)
    got = overlap("Use the reset link.", "Use the reset link on the page.")
    if round(got, 2) != 0.67:
        print(f"NOT OK: two texts without numbers share words as before: 0.67; got {got:.2f}")
        sys.exit(1)
    got = overlap("It takes 5 to 7 days.", "It takes 5 days.")
    if got != 0.0:
        print(f"NOT OK: 5 to 7 days and 5 days are two answers as well: 0.0; got {got:.2f}")
        sys.exit(1)

    print(f"{len(SAMPLES)} prompts, 3 teacher samples each; samples with different numbers do not agree\n")
    off = 0
    for prompt, samples in SAMPLES.items():
        print(prompt)
        scores = agreement(samples)
        best = samples.index(agreed(samples))
        for place, sample in enumerate(samples):
            mark = "agreed" if place == best else ""
            print(f"  {scores[place]:.2f}  {mark:<8}{sample}")
        print()
        if agreed(samples) in OFF:
            off += 1
    print(f"by agreement: {off} of {len(SAMPLES)} kept samples were marked as off")
    print("\nOK")
