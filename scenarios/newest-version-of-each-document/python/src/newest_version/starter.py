"""Practice: change one behavior of the worked example.

A new version of a policy is written before it is in force. The refund
policy 1.10 starts on January 1, 2027, and today is December 25, 2026: until
then the assistant has to answer from version 1.9. Write newest_in_force:
like newest, and a version counts only when its date is not after today. A
document that has no version in force yet is left out.

Hint: FROM[(entry["doc"], entry["version"])] is the date from which a
version is in force. The dates are written year, month, day, with two digits
for the month and the day, so comparing them as text gives the right order.
Collect the entries whose date is not after today, and hand them to newest.

Expected: refunds 1.9, shipping 2.1 (in force from today), privacy 10, and
warranty 1.2. gift-cards has no version in force, and is left out.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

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


TODAY = "2026-12-25"
# The date from which each version is in force, by document and version.
FROM = {
    ("refunds", "1.8"): "2025-03-01",
    ("refunds", "1.9"): "2026-02-01",
    ("refunds", "1.10"): "2027-01-01",
    ("shipping", "2.0"): "2025-06-01",
    ("shipping", "2.1"): "2026-12-25",
    ("privacy", "9"): "2024-05-01",
    ("privacy", "10"): "2026-05-25",
    ("warranty", "1.2"): "2026-01-01",
    ("warranty", "1.2.1"): "2026-12-31",
    ("gift-cards", "1.0"): "2027-02-01",
}


def newest_in_force(docs, dates, today):
    """Your change goes here. As shipped it is the worked example's newest,
    which does not look at the dates."""
    return newest(docs)


if __name__ == "__main__":
    in_force = newest_in_force(DOCS, FROM, TODAY)
    if "refunds" not in in_force or in_force["refunds"]["version"] != "1.9":
        got = in_force["refunds"]["version"] if "refunds" in in_force else "no version"
        print(f"NOT OK: refunds 1.10 starts on 2027-01-01, so on {TODAY} the version in force is 1.9; got {got}")
        print("Collect the entries whose date is not after today, and hand them to newest.")
        sys.exit(1)
    if "shipping" not in in_force or in_force["shipping"]["version"] != "2.1":
        got = in_force["shipping"]["version"] if "shipping" in in_force else "no version"
        print(f"NOT OK: shipping 2.1 starts on {TODAY}, which is today, so it is in force; got {got}")
        sys.exit(1)
    if "gift-cards" in in_force:
        print(f"NOT OK: gift-cards has no version in force before 2027-02-01, and is left out; got {in_force['gift-cards']['version']}")
        sys.exit(1)
    versions = {}
    for name, entry in in_force.items():
        versions[name] = entry["version"]
    if versions != {"refunds": "1.9", "shipping": "2.1", "privacy": "10", "warranty": "1.2"}:
        print(f"NOT OK: the versions in force are refunds 1.9, shipping 2.1, privacy 10, and warranty 1.2; got {versions}")
        sys.exit(1)

    latest = newest(DOCS)
    print(f"{'document':<12}{'newest':<8}{'in force on ' + TODAY}")
    for name, entry in latest.items():
        if name in in_force:
            print(f"{name:<12}{entry['version']:<8}{in_force[name]['version']}")
        else:
            print(f"{name:<12}{entry['version']:<8}none: it starts on {FROM[(name, entry['version'])]}")
    print(f"refunds, in force: {in_force['refunds']['text']}")
    print("\nOK")
