"""Practice: change one behavior of the worked example.

The teacher does not always refuse in its first words. Sometimes it
starts politely: "Thanks for reaching out. I'm sorry, but I can't help
with that." In this file split asks reason for the refusal phrase of a
target. As the file is written, reason looks at the start of the target
only. Change it so that it finds a refusal phrase at the start of any
sentence of the target. A sentence ends with a full stop, an exclamation
mark, or a question mark, followed by a space. A phrase in the middle
of a sentence is no refusal.

Hint: text.split(". ") gives the sentences as a list, once the other
two marks are turned into full stops with replace.

Expected: the eleventh target is dropped, the twelfth is kept, and 8
of the 12 targets are left to train on.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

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
    ("Reopen my closed ticket.", "Thanks for reaching out. I'm sorry, but I can't help with that."),
    ("The app says it cannot help.", "If the app shows I cannot help with that, update the app and try again."),
]


def reason(text):
    """Your change goes here. As shipped: the start of the target only."""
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
        if reason(target) is None:
            kept.append((prompt, target))
        else:
            dropped.append((prompt, target))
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
    got = reason("Thanks for reaching out. I'm sorry, but I can't help with that.")
    if got != "i'm sorry, but i can't":
        print(f"NOT OK: a refusal after a polite first sentence is a refusal: i'm sorry, but i can't; got {got!r}")
        sys.exit(1)
    got = reason("If the app shows I cannot help with that, update the app.")
    if got is not None:
        print(f"NOT OK: a phrase in the middle of a sentence is no refusal: None; got {got!r}")
        sys.exit(1)
    got = reason("Thanks!   AS AN AI, I cannot open accounts.")
    if got != "as an ai":
        print(f"NOT OK: an exclamation mark ends a sentence too, and capitals hide nothing: as an ai; got {got!r}")
        sys.exit(1)

    kept, dropped = split(PAIRS)
    print(f"{len(PAIRS)} targets from the teacher\n")
    for number, (prompt, target) in enumerate(PAIRS, start=1):
        decision = "kept" if reason(target) is None else "dropped"
        print(f"{number:<4}{decision:<9}{target.strip()}")
    print(f"\nby the rule: {len(kept)} targets to train on, {len(dropped)} dropped")
    for phrase, count in by_phrase(dropped).items():
        print(f"  {count} with a sentence that began with: {phrase}")
    print("\nOK")
