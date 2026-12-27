"""Search a follow-up with the question before it.

Orbit's help chat looks up pages for every question that a user asks.
The search that shipped saw the last question alone. But the second
question of a conversation often leans on the first: "Can I get them
every month?" has no word about invoices, and the search brings back
pages that say every month and nothing about invoices.

The rule: search with the last question and the one before it. A word of
the earlier question counts half as much as a word of the last one. Do
that for every question: a follow-up cannot be told from the others, and
at half the weight the earlier question rarely costs a question its page.

Run alone: python solution.py
"""

K = 2                 # the pages that the chat is given for one question
STOP = {"a", "the", "of", "to", "is", "i", "do", "how", "my", "can", "them", "they", "what",
        "there"}

# the name of a page, and its text
PAGES = [
    ("schedule", "Export invoices to a file on a schedule: every week or every month."),
    ("export", "Export invoices as a file from the Billing page."),
    ("report", "Get a usage report by mail every month."),
    ("calendar", "See the team calendar and get a view of every month."),
    ("plans", "The cost of the annual plan is 190 dollars for a year."),
    ("students", "Students pay half the cost of the annual plan."),
    ("card", "Pay by card or by bank transfer: either way works."),
    ("archive", "The cheaper way to keep old files is the archive."),
]

# the questions of one conversation, each with the page that answers it
QUESTIONS = [
    ("How do I export my invoices to a file?", "export"),
    ("Can I get them every month?", "schedule"),
    ("What is the cost of the annual plan?", "plans"),
    ("Is there a cheaper way to pay?", "students"),
]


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


def as_shipped(conversation, pages, k):
    """What shipped: the search sees the last question alone. `pages` is
    a list of (name, words of the page)."""
    asked = words(conversation[-1])
    scores = []
    for name, on_page in pages:
        scores.append((shared(asked, on_page), name))
    return best(scores, k)


def by_the_rule(conversation, pages, k):
    """The rule: the last question, and the one before it at half the
    weight. The slice is empty when there is no question before."""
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
    print(f"{len(QUESTIONS)} questions in one conversation, and the {K} best of "
          f"{len(PAGES)} pages for each")
    print()
    found = {"as shipped": [], "with the rule": []}
    for way, search in (("as shipped", as_shipped), ("with the rule", by_the_rule)):
        if way == "as shipped":
            print("as shipped, each question is searched alone")
        else:
            print("with the rule, the question before it counts half")
        so_far = []
        for question, wanted in QUESTIONS:
            so_far.append(question)
            names = search(so_far, listed, K)
            verdict = "found"
            if wanted in names:
                found[way].append(wanted)
            else:
                verdict = f"not found: {wanted}"
            print(f"  {question:40}{', '.join(names):20}{verdict}")
    shipped, ruled = found["as shipped"], found["with the rule"]
    print(f"as shipped {len(shipped)} of {len(QUESTIONS)} questions find their page; "
          f"with the rule {len(ruled)} of {len(QUESTIONS)}")

    assert shipped == ["export", "plans"], "as shipped the two follow-ups miss their page"
    assert ruled == ["export", "schedule", "plans", "students"], "with the rule all four find it"
    one = [QUESTIONS[0][0]]
    assert by_the_rule(one, listed, K) == as_shipped(one, listed, K), "a first question is alone"
    assert one[-2:-1] == [] and words("") == [], "nothing before the first question"
    assert words("Can I get them every month?") == ["get", "every", "month"], "the words that count"
    assert best([(1, "a"), (2.5, "b"), (2.5, "c")], 2) == ["b", "c"], "a tie keeps its order"
    print("OK")
