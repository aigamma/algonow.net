"""Practice: change one behavior of the worked example.

A third question in a row leans on the first one: "What day do they
arrive?" comes after "Can I get them every month?", and neither has a
word about invoices. With the rule of the worked example the search sees
the last two questions, so the topic is lost again. Change search so
that every question of the conversation counts, each one half as much as
the one after it: 1 for the last question, then 1/2, then 1/4.

Expected: 3 of 3 questions find their page; the third one finds arrival, guests
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

K = 2                 # the pages that the chat is given for one question
STOP = {"a", "the", "of", "to", "is", "i", "do", "how", "my", "can", "them", "they", "what",
        "there"}

# the name of a page, and its text: the pages of the worked example, and three more
PAGES = [
    ("schedule", "Export invoices to a file on a schedule: every week or every month."),
    ("export", "Export invoices as a file from the Billing page."),
    ("report", "Get a usage report by mail every month."),
    ("calendar", "See the team calendar and get a view of every month."),
    ("plans", "The cost of the annual plan is 190 dollars for a year."),
    ("students", "Students pay half the cost of the annual plan."),
    ("card", "Pay by card or by bank transfer: either way works."),
    ("archive", "The cheaper way to keep old files is the archive."),
    ("arrival", "A scheduled export puts invoices in a file on the first day of the month."),
    ("guests", "Guests arrive on the day of the event."),
    ("letters", "Letters can arrive a day late."),
]

# three questions on one topic, each with the page that answers it, and
# then a question on another topic
QUESTIONS = [
    ("How do I export my invoices to a file?", "export"),
    ("Can I get them every month?", "schedule"),
    ("What day do they arrive?", "arrival"),
]
NEXT = ("What is the cost of the annual plan?", "plans")
# with a half for each step back, the third question finds these two pages
THIRD = ["arrival", "guests"]


def words(text):
    """The words of a text that carry meaning: in lower case, without the
    marks at their ends, each one once, and no stop words."""
    out = []
    for word in text.lower().split():
        word = word.strip("?:.,")
        if word and word not in STOP and word not in out:
            out.append(word)
    return out


def shared(asked, on_page):
    """How many of the words that were asked are on the page."""
    count = 0
    for word in asked:
        if word in on_page:
            count += 1
    return count


def best(scores, k):
    """The names of the k pages with the highest scores. `scores` is a
    list of (score, name) in the order of the pages. Of two pages with
    one score, the earlier page comes first."""
    ranked = []
    for place, pair in enumerate(scores):
        ranked.append((-pair[0], place, pair[1]))
    ranked.sort()
    names = []
    for item in ranked[:k]:
        names.append(item[2])
    return names


def search(conversation, pages, k):
    """Your change goes here. As shipped: the last question, and the one
    before it at half the weight. `pages` is a list of (name, words of
    the page)."""
    asked = words(conversation[-1])
    before = words(" ".join(conversation[-2:-1]))
    scores = []
    for name, on_page in pages:
        scores.append((shared(asked, on_page) + shared(before, on_page) / 2, name))
    return best(scores, k)


if __name__ == "__main__":
    listed = []
    for name, text in PAGES:
        listed.append((name, words(text)))
    so_far, found, names, changed = [], 0, [], False
    for question, wanted in QUESTIONS:
        so_far.append(question)
        given = list(so_far)
        names = search(given, listed, K)
        if given != so_far:
            changed = True
        if wanted in names:
            found += 1
    if changed:
        print("NOT OK: the search changed the conversation that it was given")
        sys.exit(1)
    if found != len(QUESTIONS):
        print(f"NOT OK: {found} of {len(QUESTIONS)} questions find their page; the third one "
              f"finds {', '.join(names)}")
        sys.exit(1)
    later = search(so_far + [NEXT[0]], listed, K)
    if NEXT[1] not in later:
        print(f"NOT OK: a question on a new topic should find {NEXT[1]}; it finds "
              f"{', '.join(later)}")
        sys.exit(1)
    if names != THIRD:
        print(f"NOT OK: with a half for each step back the third question finds "
              f"{', '.join(THIRD)}; it finds {', '.join(names)}")
        sys.exit(1)

    print(f"{found} of {len(QUESTIONS)} questions find their page; the third one finds "
          f"{', '.join(names)}")
    print(f"after them, a question on a new topic finds {', '.join(later)}")
    print("OK")
