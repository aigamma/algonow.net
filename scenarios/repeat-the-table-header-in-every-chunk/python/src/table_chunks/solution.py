"""Worked example: repeat the header of a table in every chunk.

Orbit's help center has a table of its plans. The chunker that shipped
cuts every page into chunks of four lines. So the first chunk of the
table has the header, and the chunks after it have rows only: a name
and three numbers, and nothing that says which number is the seats and
which is the price. A question about the Team plan finds such a chunk.
This file puts the header at the top of every chunk of a table.

Input: a table of seven rows as nine lines, and the most lines that a
chunk may have. All inline.
Output: the chunk that holds the row of Team each way, then how many
rows are in a chunk that says what the columns are.
Run alone: python solution.py
"""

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
SIZE = 4        # the most lines that a chunk may have
HEAD = 2        # the lines of the header: the names of the columns, and the rule under them


def by_lines(lines, size):
    """What shipped: chunks of `size` lines, whatever the lines are."""
    chunks = []
    for start in range(0, len(lines), size):
        chunks.append(lines[start:start + size])
    return chunks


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


def readable(chunks, header):
    """How many rows are in a chunk that begins with the header."""
    count = 0
    for chunk in chunks:
        if chunk[:len(header)] == header:
            count += len(chunk) - len(header)
    return count


if __name__ == "__main__":
    header, body = TABLE[:HEAD], TABLE[HEAD:]
    shipped = by_lines(TABLE, SIZE)
    ruled = with_header(TABLE, SIZE)
    print(f"a table of {len(body)} rows, in chunks of at most {SIZE} lines\n")
    ways = (("as shipped, by lines", shipped), ("with the header in every chunk", ruled))
    for name, chunks in ways:
        print(f"{name}: {len(chunks)} chunks, and this one holds the row of Team")
        print("    " + "\n    ".join(chunk_of(chunks, "Team")))
        print()

    print(f"as shipped: {readable(shipped, header)} of {len(body)} rows",
          "are in a chunk that says what the columns are")
    print(f"with the header: {readable(ruled, header)} of {len(body)} rows")
    total = 0
    for chunk in ruled:
        total += len(chunk)
    print(f"the price: the header is written {len(ruled)} times,",
          f"so there are {total} lines where there were {len(TABLE)}")

    rows = []
    for chunk in ruled:
        assert chunk[:HEAD] == header, "every chunk begins with the header"
        assert len(chunk) <= SIZE, "no chunk has more lines than it may"
        rows += chunk[HEAD:]
    assert rows == body, "every row is there once, in its order"
    assert with_header(TABLE, len(TABLE)) == [TABLE], "a table that fits is one chunk"
    assert with_header(TABLE[:HEAD], SIZE) == [], "a table without rows gives no chunk"
    print("\nOK")
