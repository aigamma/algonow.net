"""Practice: change one behavior of the worked example.

The table has a caption, a line above it that says what the numbers
are. As the file is written, with_caption puts the caption on top of
the first chunk only, and that chunk is one line longer than it may be.
Change with_caption so that every chunk begins with the caption, then
the header, then rows, with at most `size` lines in all. No row may be
left out.

Hint: a chunk with a caption has room for one line less. Ask
with_header for chunks of size - 1, and put the caption on top of each.

Expected: 4 of 4 chunks begin with the caption, and the longest has 5
lines.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

CAPTION = "The plans of Orbit, with the price in euros for a month."
TABLE = [
    "| plan       | seats | gigabytes | euros |",
    "|------------|-------|-----------|-------|",
    "| Free       | 1     | 1         | 0     |",
    "| Starter    | 3     | 5         | 9     |",
    "| Team       | 25    | 60        | 99    |",
    "| Business   | 100   | 200       | 299   |",
    "| Scale      | 250   | 500       | 599   |",
    "| Campus     | 500   | 800       | 399   |",
    "| Enterprise | 1000  | 2000      | 1999  |",
]
SIZE = 5        # the most lines that a chunk may have, with its caption
HEAD = 2        # the lines of the header: the names of the columns, and the rule under them


def with_header(lines, size):
    """Chunks of a table: each begins with the header, and has at most
    `size` lines in all. No row is left out, and no row is there twice."""
    rows = size - HEAD
    if rows < 1:
        raise ValueError(f"a chunk of {size} lines has no room for a row under the header")
    header, body = lines[:HEAD], lines[HEAD:]
    chunks = []
    for start in range(0, len(body), rows):
        chunks.append(header + body[start:start + rows])
    return chunks


def with_caption(caption, lines, size):
    """Your change goes here. As shipped: the chunks of the worked
    example, and the caption on top of the first one."""
    chunks = with_header(lines, size)
    if chunks:
        chunks[0] = [caption] + chunks[0]
    return chunks


def name_of(row):
    """The first cell of a row, without the spaces around it. A line that
    is no row of a table has no cells, and gets an empty name."""
    cells = row.split("|")
    return cells[1].strip() if len(cells) > 2 else ""


def chunk_of(chunks, name):
    """The chunk that holds the row with this name, or None."""
    for chunk in chunks:
        for line in chunk:
            if name_of(line) == name:
                return chunk
    return None


if __name__ == "__main__":
    got = with_caption("about", ["names", "-----", "row 1", "row 2", "row 3", "row 4"], 5)
    for number, chunk in enumerate(got, start=1):
        if chunk[0] != "about":
            print(f"NOT OK: every chunk begins with the caption; chunk {number} begins with {chunk[0]!r}")
            sys.exit(1)
    for chunk in got:
        if len(chunk) > 5:
            print(f"NOT OK: a chunk has at most 5 lines, its caption counted; got {len(chunk)}")
            sys.exit(1)
    rows = []
    for chunk in got:
        rows += chunk[3:]
    if rows != ["row 1", "row 2", "row 3", "row 4"]:
        print(f"NOT OK: every row is in one chunk, in its order; got {rows}")
        sys.exit(1)

    chunks = with_caption(CAPTION, TABLE, SIZE)
    print(f"a table of {len(TABLE) - HEAD} rows with a caption, in chunks of at most {SIZE} lines\n")
    print(f"{len(chunks)} chunks, and this one holds the row of Team")
    print("    " + "\n    ".join(chunk_of(chunks, "Team")))
    begin = 0
    longest = 0
    for chunk in chunks:
        if chunk[0] == CAPTION:
            begin += 1
        longest = max(longest, len(chunk))
    print(f"\n{begin} of {len(chunks)} chunks begin with the caption, and the longest has {longest} lines")
    print("\nOK")
