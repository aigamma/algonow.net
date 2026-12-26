"""Practice: change one behavior of the worked example.

The rename protects a reader from half a file. It does not protect anyone
from a whole file that is wrong: when the export comes back empty, the
worked example puts an empty file in place of yesterday's. Change
write_then_rename so that with no records at all it leaves the file as it
was: remove the temporary file and raise ValueError.

Hint: count the records as they are written. After the with block, and
before the rename, look at the count.

Expected: an empty export is refused, the file still holds 6 records, and
no temporary file is left.
Run alone: python starter.py   (it prints NOT OK until the change is made)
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


def write_then_rename(path, records):
    """Your change goes here. As shipped an empty export replaces the file."""
    temporary = path + ".tmp"
    with open(temporary, "w", encoding="utf-8", newline="\n") as out:
        for record in records:
            out.write(json.dumps(record) + "\n")
        out.flush()
        os.fsync(out.fileno())
    os.replace(temporary, path)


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
