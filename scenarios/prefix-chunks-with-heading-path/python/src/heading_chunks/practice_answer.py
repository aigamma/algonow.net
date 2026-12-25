"""Answer to the practice variation: paragraph_chunks joins the lines of one
paragraph into one chunk. Everything outside the marked region is the
practice starter, unchanged. Run alone: python practice_answer.py
"""
import sys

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
# A page whose paragraphs run over more than one line.
LONG_PAGE = """# Billing
## Europe
### Refunds
Refunds reach your card within 5 working days.
Weekends and public holidays do not count.

A refund goes to the card that paid.
### Invoices
Invoices are issued on day 28 of each month.
"""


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


# --- answer begins ---
def paragraph_chunks(text):
    """Like chunks_with_paths, with the lines of one paragraph joined. A
    paragraph ends at an empty line, at a heading, or at the end of the page."""
    path = []
    chunks = []
    open_lines = []                                     # the lines of the paragraph that is open
    for line in text.splitlines() + [""]:               # one more empty line closes the last paragraph
        if line.strip() and not line.startswith("#"):
            open_lines.append(line.strip())
            continue
        if open_lines:
            chunks.append((list(path), " ".join(open_lines)))
            open_lines = []
        if line.startswith("#"):
            level = len(line) - len(line.lstrip("#"))
            del path[level - 1:]
            path.append(line.lstrip("#").strip())
    return chunks
# --- answer ends ---


if __name__ == "__main__":
    chunks = paragraph_chunks(LONG_PAGE)
    refunds = ["Billing", "Europe", "Refunds"]
    wanted = [
        (refunds, "Refunds reach your card within 5 working days. Weekends and public holidays do not count."),
        (refunds, "A refund goes to the card that paid."),
        (["Billing", "Europe", "Invoices"], "Invoices are issued on day 28 of each month."),
    ]
    first = chunks[0][1] if chunks else None
    if first != wanted[0][1]:
        print(f"NOT OK: the first paragraph has two lines, and both belong in one chunk; got {first!r}")
        print("Collect the lines of a paragraph, and join them with a space when an empty line or a heading ends it.")
        sys.exit(1)
    if len(chunks) != 3:
        print(f"NOT OK: the page has 3 paragraphs; got {len(chunks)} chunks")
        print("A paragraph ends at an empty line, at a heading, and at the end of the page.")
        sys.exit(1)
    if chunks[0][0] != refunds or chunks[1][0] != refunds:
        print(f"NOT OK: both paragraphs under Refunds belong to Billing > Europe > Refunds; got {chunks[0][0]} and {chunks[1][0]}")
        print("Close the open paragraph before the heading changes the path, and give each chunk a copy of the path.")
        sys.exit(1)
    if chunks != wanted:
        print(f"NOT OK: expected {wanted}")
        print(f"        and got  {chunks}")
        sys.exit(1)
    if paragraph_chunks(PAGE) != chunks_with_paths(PAGE):
        print("NOT OK: a page with one line for each paragraph gives the chunks of the worked example")
        print("A heading closes every heading at its level or deeper, and that can be more than one.")
        sys.exit(1)

    print(f"a page of {len(LONG_PAGE.splitlines())} lines, with paragraphs of more than one line, in {len(chunks)} chunks:")
    for number, chunk in enumerate(chunks):
        print(f"  {number}  {with_heading(chunk)}")
    print(f"one chunk for each line would have made {len(chunks_with_paths(LONG_PAGE))}, and cut the first paragraph in two")
    print(f"the page of the worked example gives the same {len(paragraph_chunks(PAGE))} chunks either way")
    print("\nOK")
