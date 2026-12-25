"""Worked example: give every chunk the path of headings above it.

Orbit's help center is cut into one chunk for each paragraph. Two paragraphs
say almost the same thing about refunds, one under the heading United States
and one under Europe. Once the headings were cut away nothing told the two
apart, and a question about refunds in Europe got the paragraph for the
United States, with the wrong number of days. This file keeps the list of
headings that are open at each paragraph, and puts it in front of the chunk.

Input: one help page as a string, inline, and five test questions with the
number of the chunk that answers each.
Output: for each question, the chunk a word-overlap retriever picks, without
the headings and with them.
Run alone: python solution.py
"""

# A help page. A heading starts with one # for each level.
PAGE = """# Billing
## United States
### Refunds
Refunds reach your card within 10 working days.
### Invoices
Invoices are issued on day 1 of each month.
## Europe
### Refunds
Refunds reach your card within 5 working days.
### Invoices
Invoices are issued on day 28 of each month.
# Access
## Password
Reset your password from the sign-in page.
"""
# Test questions, each with the number of the chunk that answers it.
QUESTIONS = [
    ("How long do refunds take in Europe?", 2),
    ("When are invoices issued in Europe?", 3),
    ("How long do refunds take in the United States?", 0),
    ("When are invoices issued in the United States?", 1),
    ("How do I reset my password?", 4),
]


def chunks_with_paths(text):
    """One chunk for each paragraph: the headings that are open above it,
    outermost first, and its text."""
    path = []                                           # the open headings, outermost first
    chunks = []
    for line in text.splitlines():
        if line.startswith("#"):
            level = len(line) - len(line.lstrip("#"))   # how many # the line starts with
            del path[level - 1:]                        # close every heading at this level or deeper
            path.append(line.lstrip("#").strip())
        elif line.strip():
            chunks.append((list(path), line.strip()))   # a copy: the path goes on changing
    return chunks


def with_heading(chunk):
    """The text of a chunk with its path in front of it."""
    path, text = chunk
    if not path:
        return text                                     # text above the first heading has no path
    return f"{' > '.join(path)}: {text}"


def words(text):
    """The words of a text, in lowercase and without punctuation, as a set."""
    found = set()
    for word in text.lower().split():
        word = word.strip(".,:?>")
        if word:
            found.add(word)
    return found


def best(question, texts):
    """The number of the text that shares the most words with the question.
    When several share as many, the first of them wins."""
    if not texts:
        raise ValueError("there are no chunks to search")
    asked = words(question)
    return max(range(len(texts)), key=lambda number: len(asked & words(texts[number])))


if __name__ == "__main__":
    chunks = chunks_with_paths(PAGE)
    plain = []                                          # what shipped: the text of each chunk alone
    headed = []
    for chunk in chunks:
        plain.append(chunk[1])
        headed.append(with_heading(chunk))
    print(f"a page of {len(PAGE.splitlines())} lines, cut into {len(chunks)} chunks; with their headings:")
    for number, text in enumerate(headed):
        print(f"  {number}  {text}")

    right_plain = right_headed = 0
    print("\nwhich chunk does each question get?")
    for question, wanted in QUESTIONS:
        without, with_path = best(question, plain), best(question, headed)
        if without == wanted:
            right_plain += 1
        if with_path == wanted:
            right_headed += 1
        note = "" if without == wanted else "   wrong without the headings"
        print(f"  {question:<47} without: {without}   with: {with_path}   wanted: {wanted}{note}")
    print(f"\nwithout the headings {right_plain} of {len(QUESTIONS)} are right, with them {right_headed} of {len(QUESTIONS)}")

    assert chunks[2] == (["Billing", "Europe", "Refunds"], "Refunds reach your card within 5 working days.")
    assert words(plain[0]) - words(plain[2]) == {"10"}, "the two refund paragraphs differ in one word"
    assert (right_plain, right_headed) == (3, 5)
    print("\nOK")
