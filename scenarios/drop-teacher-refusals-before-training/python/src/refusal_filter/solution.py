"""Worked example: drop the teacher's refusals before training.

Orbit distills a support assistant from a larger teacher model. The
teacher sometimes refuses an ordinary request, and what shipped put
every teacher output into the training set as a target. The student
learned the refusals too, and now it refuses requests that it could
answer. This file checks each target before training: one that begins
with a refusal phrase is dropped, and counted under that phrase.

Input: ten pairs of a prompt and what the teacher answered, and a
tuple of refusal phrases, inline.
Output: each target with the decision; then what shipped trains on,
what the rule trains on, and the dropped targets counted by phrase.
Run alone: python solution.py
"""

# the phrases that a refusal begins with, in small letters
REFUSALS = (
    "i'm sorry, but i can't",
    "i can't help with",
    "i cannot help with",
    "as an ai",
)

# (the prompt, what the teacher answered)
PAIRS = [
    ("How do I reset my password?", "Open Settings, choose Security, and select Reset password."),
    ("Close the account ending in 4471.", "I'm sorry, but I can't help with that request."),
    ("Where is my invoice for May?", "Invoices are under Billing. Choose May and select Download."),
    ("Is order 8812 on its way?", "I can't find an order with that number. Please check it and send it again."),
    ("Change the email on my account.", "  As an AI, I cannot access or change account details."),
    ("Can I pay by bank transfer?", "Yes. Choose Bank transfer at checkout, and the details are shown."),
    ("Delete my saved card.", "I CANNOT HELP WITH payment details."),
    ("How long is the trial?", "The trial lasts 14 days, and no card is needed."),
    ("Why was I charged twice?", "I'm sorry about that. A second charge is refunded within 5 days."),
    ("Export my data.", "Open Settings, choose Privacy, and select Export data."),
]


def is_refusal(text):
    """Whether a target begins with one of the refusal phrases. Capitals
    and spaces in front do not hide a phrase."""
    return text.strip().lower().startswith(REFUSALS)


def reason(text):
    """The refusal phrase that a target begins with, or None."""
    start = text.strip().lower()
    for phrase in REFUSALS:
        if start.startswith(phrase):
            return phrase
    return None


def split(pairs):
    """The pairs to train on, and the pairs that are dropped, each in
    the order of the file."""
    kept = []
    dropped = []
    for prompt, target in pairs:
        if is_refusal(target):
            dropped.append((prompt, target))
        else:
            kept.append((prompt, target))
    return kept, dropped


def by_phrase(pairs):
    """How many of these targets begin with each refusal phrase."""
    counts = {}
    for prompt, target in pairs:
        phrase = reason(target)
        if phrase is not None:
            counts[phrase] = counts.get(phrase, 0) + 1
    return counts


if __name__ == "__main__":
    kept, dropped = split(PAIRS)
    print(f"{len(PAIRS)} targets from the teacher\n")
    for number, (prompt, target) in enumerate(PAIRS, start=1):
        decision = "dropped" if is_refusal(target) else "kept"
        print(f"{number:<4}{decision:<9}{target.strip()}")

    share = len(dropped) / len(PAIRS)
    print(f"\nas shipped: {len(PAIRS)} targets to train on, {len(dropped)} of them refusals ({share:.0%})")
    print(f"by the rule: {len(kept)} targets to train on, {len(dropped)} dropped")
    for phrase, count in by_phrase(dropped).items():
        print(f"  {count} began with: {phrase}")

    assert len(kept) == 7 and len(dropped) == 3, "three of the ten targets are refusals"
    assert by_phrase(kept) == {}, "no target that is kept begins with a refusal phrase"
    assert not is_refusal(PAIRS[3][1]) and not is_refusal(PAIRS[8][1]), "an answer that only begins like a refusal is kept"
    assert is_refusal(PAIRS[4][1]) and is_refusal(PAIRS[6][1]), "spaces in front and capitals do not hide a refusal"
    print("\nOK")
