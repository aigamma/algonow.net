"""Practice: change one behavior of the worked example.

A teacher does not always keep to the form. It writes Billing with a
capital, BILLING in capitals, billing with a full stop, or the name
with a blank or a line end around it. The worked example takes only the
exact name for a queue, so each of these rows lands in the class of
what the teacher could not place, and the student learns to send
tickets about billing to a person. Change placed so that it reads the
name of a queue in these forms too, and gives back the name as QUEUES
has it. An answer that names two queues still places the ticket in
none.

Expected:   12 answers of the teacher: billing 4, shipping 3, and other 5
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import math
import sys

QUEUES = ["billing", "shipping"]
OTHER = "other"
ANSWERS = [
    ("refund my order", "billing"),
    ("card charged twice", " Billing"),
    ("invoice is wrong", "BILLING"),
    ("refund the charge", "billing."),
    ("parcel is late", "shipping"),
    ("track my parcel", "Shipping.\n"),
    ("parcel not arrived", "shipping"),
    ("refund for a late parcel", "billing or shipping"),
    ("apply for the job", "none"),
    ("is the job still open", "N/A"),
    ("we sell software to shops", "none of these"),
    ("an offer from our agency", "not sure"),
]
TICKETS = ["is my invoice wrong", "the parcel is still not here", "do you have a job for me",
           "an agency for software"]


def placed(answer, queues=QUEUES):
    """Your change goes here. As shipped: only the exact name is the
    name of a queue."""
    if answer in queues:
        return answer
    return OTHER


def trained(rows):
    """A student of word counts: how many rows each label has, and how
    often each word stands in the rows of each label."""
    seen = {}
    counts = {}
    for text, label in rows:
        seen[label] = seen.get(label, 0) + 1
        words = counts.setdefault(label, {})
        for word in text.split():
            words[word] = words.get(word, 0) + 1
    return seen, counts


def scores(model, text):
    """For each label how likely the words of a ticket are under it, as
    a logarithm: the share of the rows that have the label, times the
    share of each word among the words of the label, with one added to
    every count so that a new word is not impossible."""
    seen, counts = model
    known = set()
    for words in counts.values():
        known.update(words)
    found = {}
    for label, words in counts.items():
        score = math.log(seen[label] / sum(seen.values()))
        for word in text.split():
            share = (words.get(word, 0) + 1) / (sum(words.values()) + len(known))
            score += math.log(share)
        found[label] = score
    return found


def label_of(model, text):
    """The label under which the words of a ticket are most likely."""
    found = scores(model, text)
    return max(found, key=found.get)


if __name__ == "__main__":
    if placed(" Billing") == OTHER:
        print("NOT OK: placed(' Billing') is 'other'; the teacher named the queue billing, "
              "with a capital and a blank before it")
        sys.exit(1)
    for answer in [" Billing", "BILLING", "shipping"]:
        if placed(answer) not in QUEUES:
            print(f"NOT OK: placed({answer!r}) gives {placed(answer)!r}; the label of a queue "
                  "is its name as QUEUES has it")
            sys.exit(1)
    for answer in ["billing.", "Shipping.\n"]:
        if placed(answer) == OTHER:
            print(f"NOT OK: placed({answer!r}) is 'other'; a full stop or a line end after "
                  "the name does not make it another answer")
            sys.exit(1)
    if placed("billing or shipping") != OTHER:
        print(f"NOT OK: placed('billing or shipping') is {placed('billing or shipping')!r}; "
              "an answer that names two queues places the ticket in none")
        sys.exit(1)
    rows = []
    for text, answer in ANSWERS:
        rows.append((text, placed(answer)))
    student = trained(rows)
    seen = student[0]
    print(f"{len(ANSWERS)} answers of the teacher: billing {seen.get('billing', 0)}, "
          f"shipping {seen.get('shipping', 0)}, and other {seen.get(OTHER, 0)}")
    for text in TICKETS:
        print(f"{text:<30}{label_of(student, text)}")
    print("OK")
