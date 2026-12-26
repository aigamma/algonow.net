"""Worked example: keep only the newest version of each document.

Orbit's help assistant answers from an index of policy documents. When a
policy changes, its new version is added, and a job keeps the highest version
of each document for the index. The job compared the versions as text. As
text, "1.9" comes after "1.10", because the character 9 comes after the
character 1. So when the refund policy reached version 1.10, with a shorter
refund window, the index kept version 1.9, and the assistant went on telling
customers the old window. This file compares versions as numbers.

Input: ten versions of five documents, inline.
Output: for each document the version that shipped to the index and the
newest one, and what the assistant would say about refunds from each.
Run alone: python solution.py
"""

# Every version of every document, in the order they were written to the store.
DOCS = [
    {"doc": "refunds", "version": "1.8", "text": "Refunds within 30 days, by mail."},
    {"doc": "refunds", "version": "1.9", "text": "Refunds within 30 days."},
    {"doc": "refunds", "version": "1.10", "text": "Refunds within 14 days."},
    {"doc": "shipping", "version": "2.0", "text": "Orders ship in 3 days."},
    {"doc": "shipping", "version": "2.1", "text": "Orders ship in 2 days."},
    {"doc": "privacy", "version": "9", "text": "Data is kept for 12 months."},
    {"doc": "privacy", "version": "10", "text": "Data is kept for 6 months."},
    {"doc": "warranty", "version": "1.2", "text": "Two years on all devices."},
    {"doc": "warranty", "version": "1.2.1", "text": "Two years on all devices, one on batteries."},
    {"doc": "gift-cards", "version": "1.0", "text": "Gift cards do not expire."},
]


def parts(version):
    """A version as a tuple of whole numbers: "1.10" is (1, 10)."""
    numbers = []
    for piece in version.split("."):
        if not piece.isdecimal():
            raise ValueError(f"version {version!r} is not whole numbers with dots between them")
        numbers.append(int(piece))
    return tuple(numbers)


def newest(docs):
    """For each document, the entry with the highest version, compared as
    numbers, part by part."""
    best = {}
    for entry in docs:
        name = entry["doc"]
        version = parts(entry["version"])
        if name not in best or version > parts(best[name]["version"]):
            best[name] = entry
    return best


def newest_as_text(docs):
    """What shipped: the versions are compared as text."""
    best = {}
    for entry in docs:
        name = entry["doc"]
        if name not in best or entry["version"] > best[name]["version"]:
            best[name] = entry
    return best


if __name__ == "__main__":
    shipped = newest_as_text(DOCS)
    right = newest(DOCS)
    old = 0
    print(f"{'document':<12}{'as shipped':<12}newest")
    for name in right:
        mark = ""
        if shipped[name]["version"] != right[name]["version"]:
            old += 1
            mark = "   <- an old version is in the index"
        print(f"{name:<12}{shipped[name]['version']:<12}{right[name]['version']}{mark}")
    print(f"\nas shipped, {old} of {len(right)} documents are in the index with an old version")
    print(f'as text, "1.9" > "1.10" is {"1.9" > "1.10"}; as numbers, {parts("1.9")} > {parts("1.10")} is {parts("1.9") > parts("1.10")}')
    print(f"refunds, as shipped: {shipped['refunds']['text']}")
    print(f"refunds, newest:     {right['refunds']['text']}")

    assert right["refunds"]["version"] == "1.10" and right["privacy"]["version"] == "10"
    assert parts("1.2") < parts("1.2.1"), "a version with one more part is the later one"
    assert len(right) == 5
    print("\nOK")
