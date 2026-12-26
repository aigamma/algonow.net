"""Answer to the practice variation: every chunk begins with the caption
and the header. Everything outside the marked region is the practice
starter, unchanged.
Run alone: python practice_answer.py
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


# --- answer begins ---
def with_caption(caption, lines, size):
    """Chunks of a table: each begins with the caption and the header,
    and has at most `size` lines in all."""
    chunks = []
    for chunk in with_header(lines, size - 1):
        chunks.append([caption] + chunk)
    return chunks
# --- answer ends ---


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
