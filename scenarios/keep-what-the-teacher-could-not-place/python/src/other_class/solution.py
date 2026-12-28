"""Keep what the teacher could not place as a class of its own.

Orbit trains a small student model to send tickets to a queue. It
learns from the answers that a large teacher model gave for old
tickets. The teacher was told to answer with the name of a queue. For
a ticket that belongs in none, a job application or an offer from an
agency, it said so, each time in other words: none, N/A, not sure. The
pipeline kept the rows whose answer was the name of a queue and dropped
the rest as bad rows. So the student never saw such a ticket, and it
has no way to say so: it sends every ticket to a queue.

The rule: an answer that is no queue is still an answer. Keep the row
under one label of its own, train the student with that label as a
class, and send what it puts there to a person.

Run alone: python solution.py
"""
import math

QUEUES = ["billing", "shipping"]
OTHER = "other"
ANSWERS = [
    ("refund my order", "billing"),
    ("card charged twice", "billing"),
    ("invoice is wrong", "billing"),
    ("refund the charge", "billing"),
    ("parcel is late", "shipping"),
    ("track my parcel", "shipping"),
    ("parcel not arrived", "shipping"),
    ("apply for the job", "none"),
    ("is the job still open", "N/A"),
    ("we sell software to shops", "none of these"),
    ("an offer from our agency", "not sure"),
]
TICKETS = ["is my invoice wrong", "the parcel is still not here", "do you have a job for me",
           "an agency for software"]


def placed(answer, queues=QUEUES):
    """The label of a row: the answer of the teacher when it is the name
    of a queue, and one label for every other answer."""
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
    kept = []
    rows = []
    unplaced = []
    for text, answer in ANSWERS:
        if answer in QUEUES:
            kept.append((text, answer))
        else:
            unplaced.append(answer)
        rows.append((text, placed(answer)))
    shipped = trained(kept)
    student = trained(rows)
    print(f"{len(ANSWERS)} answers of the teacher: {len(kept)} name a queue, "
          f"and {len(unplaced)} do not: {', '.join(unplaced)}")
    print()
    print(f"{'ticket':<30}{'as shipped':<12}with the rule")
    for text in TICKETS:
        print(f"{text:<30}{label_of(shipped, text):<12}{label_of(student, text)}")
    print()
    print(f"as shipped the student saw {len(kept)} rows and has {len(shipped[0])} answers: "
          "every ticket goes to a queue")
    print(f"with the rule it saw {len(rows)} rows and has {len(student[0])}: "
          "what the teacher could not place goes to a person")

    assert placed("billing") == "billing" and placed("N/A") == OTHER, "a queue, or the one label"
    assert placed("Billing") == OTHER and placed("") == OTHER, "only the exact name is a queue"
    assert student[0] == {"billing": 4, "shipping": 3, "other": 4}, "no row is dropped"
    assert label_of(shipped, TICKETS[2]) in QUEUES, "as shipped a queue is all it can say"
    assert label_of(student, TICKETS[2]) == OTHER, "the job"
    assert label_of(student, TICKETS[3]) == OTHER, "the agency"
    assert label_of(student, TICKETS[0]) == "billing", "the invoice"
    assert label_of(student, TICKETS[1]) == "shipping", "the parcel"
    empty = {"billing": math.log(4 / 7), "shipping": math.log(3 / 7)}
    assert scores(shipped, "") == empty, "with no word a label is as likely as its rows are many"
    print("OK")
