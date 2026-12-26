"""Answer to the practice variation: with no records at all,
write_then_rename removes the temporary file, raises ValueError, and leaves
the file as it was. Everything outside the marked region is the practice
starter, unchanged.
Run alone: python practice_answer.py
"""
import json
import os
import sys
import tempfile

YESTERDAY = [
    {"id": "t01", "label": "billing"}, {"id": "t02", "label": "outage"}, {"id": "t03", "label": "billing"},
    {"id": "t04", "label": "account"}, {"id": "t05", "label": "outage"}, {"id": "t06", "label": "billing"},
]
TODAY = YESTERDAY + [{"id": "t07", "label": "account"}, {"id": "t08", "label": "billing"}]


# --- answer begins ---
def write_then_rename(path, records):
    """Write the records under a temporary name beside the file, and put
    the new file in place of the old one when all are written. With no
    records at all, leave the file as it was."""
    temporary = path + ".tmp"
    written = 0
    with open(temporary, "w", encoding="utf-8", newline="\n") as out:
        for record in records:
            out.write(json.dumps(record) + "\n")
            written += 1
        out.flush()
        os.fsync(out.fileno())
    if written == 0:
        os.remove(temporary)
        raise ValueError("no records: the file is left as it was")
    os.replace(temporary, path)
# --- answer ends ---


def read(path):
    """The records of a file, one from each line."""
    records = []
    with open(path, encoding="utf-8") as lines:
        for line in lines:
            records.append(json.loads(line))
    return records


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as folder:
        path = os.path.join(folder, "tickets.jsonl")
        write_then_rename(path, YESTERDAY)
        refused = None
        try:
            write_then_rename(path, iter([]))            # a source that has nothing to hand out
        except ValueError as error:
            refused = str(error)
        except TypeError:
            print("NOT OK: the records can come one at a time from a source that has no length: count them as they are written")
            sys.exit(1)
        if refused is None:
            print(f"NOT OK: an export with no records must be refused with ValueError; no error was raised, and the file now holds {len(read(path))} records")
            sys.exit(1)
        if read(path) != YESTERDAY:
            print(f"NOT OK: the refusal came too late: the file must still hold yesterday's {len(YESTERDAY)} records, and it holds {len(read(path))}")
            sys.exit(1)
        if os.path.exists(path + ".tmp"):
            print("NOT OK: the empty temporary file is still there: remove it before the error is raised")
            sys.exit(1)

        print(f"yesterday's file holds {len(YESTERDAY)} records; today's export is empty")
        print(f"the write is refused: {refused}")
        print(f"the file still holds {len(read(path))} records, and no temporary file is left")
        write_then_rename(path, TODAY)
        print(f"an export of {len(TODAY)} records replaces the file as before: {len(read(path))} records")
    print("\nOK")
