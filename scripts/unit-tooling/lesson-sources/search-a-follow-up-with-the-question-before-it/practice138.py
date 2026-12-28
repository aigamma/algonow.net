"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/search-a-follow-up-with-the-question-before-it/python/src/follow_up')

top = '''import sys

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


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

A third question in a row leans on the first one: "What day do they
arrive?" comes after "Can I get them every month?", and neither has a
word about invoices. With the rule of the worked example the search sees
the last two questions, so the topic is lost again. Change search so
that every question of the conversation counts, each one half as much as
the one after it: 1 for the last question, then 1/2, then 1/4.

Expected: 3 of 3 questions find their page; the third one finds arrival, guests
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: every question of the conversation
counts, each one half as much as the one after it. Everything outside
the marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def search(conversation, pages, k):
    """Your change goes here. As shipped: the last question, and the one
    before it at half the weight. `pages` is a list of (name, words of
    the page)."""
    asked = words(conversation[-1])
    before = words(" ".join(conversation[-2:-1]))
    scores = []
    for name, on_page in pages:
        scores.append((shared(asked, on_page) + shared(before, on_page) / 2, name))
    return best(scores, k)


'''
answer = '''# --- answer begins ---
def search(conversation, pages, k):
    """Every question of the conversation counts, each one half as much
    as the one after it. `pages` is a list of (name, words of the page)."""
    asked, weight = [], 1
    for question in reversed(conversation):
        asked.append((words(question), weight))
        weight = weight / 2
    scores = []
    for name, on_page in pages:
        score = 0
        for some, weight in asked:
            score += weight * shared(some, on_page)
        scores.append((score, name))
    return best(scores, k)
# --- answer ends ---


'''
main = '''if __name__ == "__main__":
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
'''
(pkg / 'starter.py').write_text(starter_doc + top + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Follow-up lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every function. tests/test_measurements.py runs the same functions on 400
seeded conversations. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "search-a-follow-up-with-the-question-before-it"
version = "0.1.0"
description = "A search for a help chat that sees the last question and, at half the weight, the one before it, so that a follow-up keeps its topic: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
