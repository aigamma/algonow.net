"""Worked example: keep the teacher sample that the other samples agree
with, and not the first one.

Orbit distills a support model. For each prompt the teacher is asked
three times, so that the answers vary in their wording. The job that
shipped kept the first of the three as the target for the student. Now
and then a sample goes off: it answers another question, or it refuses.
When that sample came first, it was kept. But a sample that went off
shares few words with the other two, and the other two share many with
each other. This file keeps the sample that the others agree with most.

Input: four prompts with three samples each, and the samples that a
person who read them marked as off. All inline.
Output: each sample with its agreement, the sample kept each way, and
how many of the kept samples a person marked as off.
Run alone: python solution.py
"""

SAMPLES = {
    "How long does a refund take?": [
        "Please contact your bank about this charge.",
        "A refund takes 5 business days.",
        "A refund usually takes 5 business days.",
    ],
    "Can I change my plan?": [
        "You can change your plan in the settings.",
        "Yes you can change your plan in the settings.",
        "You can change your plan under settings at any time.",
    ],
    "Where is my invoice?": [
        "Your invoice is under billing in your account.",
        "Your invoice is under billing.",
        "I am sorry but I cannot help with that.",
    ],
    "How do I reset my password?": [
        "A password needs at least 12 characters.",
        "Use the reset link on the sign in page.",
        "Use the reset link on the sign in page of the app.",
    ],
}
# the samples that a person who read all twelve marked as off
OFF = {
    "Please contact your bank about this charge.",
    "I am sorry but I cannot help with that.",
    "A password needs at least 12 characters.",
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


def overlap(one, other):
    """How much two texts share: the words that both have, as a share of
    all words that either has. From 0.0 to 1.0."""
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


def first(samples):
    """What shipped: the first sample."""
    return samples[0]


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
    print(f"{len(SAMPLES)} prompts, 3 teacher samples each\n")
    for prompt, samples in SAMPLES.items():
        print(prompt)
        scores = agreement(samples)
        best = samples.index(agreed(samples))
        marks = {0: "shipped"}
        marks[best] = "both" if best == 0 else "agreed"
        for place, sample in enumerate(samples):
            print(f"  {scores[place]:.2f}  {marks.get(place, ''):<9}{sample}")
        print()

    for name, keep in (("as shipped, the first sample", first), ("by agreement", agreed)):
        off = 0
        for samples in SAMPLES.values():
            if keep(samples) in OFF:
                off += 1
        print(f"{name}: {off} of {len(SAMPLES)} kept samples were marked as off")

    for samples in SAMPLES.values():
        assert agreed(samples) not in OFF, "no sample that was marked as off is kept by agreement"
        for score in agreement(samples):
            assert 0.0 <= score <= 1.0, "an agreement is a share"
        assert overlap(samples[0], samples[1]) == overlap(samples[1], samples[0]), "both ways round"
    assert overlap("A b c.", "c B a") == 1.0, "the same words in another order and in other letters"
    assert overlap("a b", "c d") == 0.0 and overlap("", "") == 0.0, "no word in common"
    assert agreed(["one"]) == "one" and agreement(["one"]) == [0.0], "one sample has nothing to agree with"
    print("\nOK")
