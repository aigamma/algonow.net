"""The worked example of lesson 162: six help pages and one query, scored as one text and field by field."""
import math

PAGES = [
    {"title": "Refund policy",
     "body": "we give your money back within thirty days of the day you paid if the item is unused and in its box "
             "send it to us with the slip from the parcel and we pay the refund to the card that you paid with "
             "items that were made to order and gift cards are not covered by this policy"},
    {"title": "Order status", "body": "a late order can be cancelled for a refund see the refund policy"},
    {"title": "Gift cards", "body": "there is no refund on gift cards"},
    {"title": "Privacy policy",
     "body": "this policy says what we keep about you and for how long we keep your name your address and your orders "
             "and we never sell them"},
    {"title": "Shipping times", "body": "a parcel takes two to five days and the tracking link is in the mail that we send"},
    {"title": "Contact us", "body": "write to us or call us on any working day"},
]
QUERY = "refund policy"


def scores(query, texts, k=1.2, b=0.75):
    lists = []
    for text in texts:
        lists.append(text.lower().split())
    total = 0
    for words in lists:
        total += len(words)
    mean = total / len(lists)
    found = []
    for words in lists:
        score = 0.0
        for word in query.lower().split():
            count = words.count(word)
            having = 0
            for other in lists:
                having += word in other
            rare = math.log(1 + (len(lists) - having + 0.5) / (having + 0.5))
            score += rare * count * (k + 1) / (count + k * (1 - b + b * len(words) / mean))
        found.append(score)
    return found


joined = scores(QUERY, [page["title"] + " " + page["body"] for page in PAGES])
titles = scores(QUERY, [page["title"] for page in PAGES])
bodies = scores(QUERY, [page["body"] for page in PAGES])
for weight in (0.5, 1, 2, 3):
    print("weight", weight)
    fielded = [weight * t + b for t, b in zip(titles, bodies)]
    for page, j, t, b, f in zip(PAGES, joined, titles, bodies, fielded):
        print(f"  {page['title']:<16}{len(page['body'].split()):>4} words  joined {j:6.3f}  title {t:6.3f}  body {b:6.3f}  fielded {f:6.3f}")
    print("  as shipped:", [PAGES[i]["title"] for i in sorted(range(len(PAGES)), key=lambda i: -joined[i])])
    print("  the rule:  ", [PAGES[i]["title"] for i in sorted(range(len(PAGES)), key=lambda i: -fielded[i])])
