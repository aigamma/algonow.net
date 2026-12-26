"""Worked example: write to a temporary file, then rename it.

Orbit's pipeline writes its training tickets to one JSONL file every night,
and the trainer reads that file in the morning. The job that shipped opened
the file itself for writing. One night the source went away part of the
way through: the file held the first few records, read cleanly, and nothing
said that it was short. Yesterday's complete file was gone. This file
writes under a temporary name beside the file, and puts the new file in
place of the old one with one rename, when every record is written.

Input: yesterday's six tickets and today's eight, inline.
Output: what a reader finds in the file after a run that failed, both ways.
Run alone: python solution.py
"""
import json
import os
import tempfile

YESTERDAY = [
    {"id": "t01", "label": "billing"}, {"id": "t02", "label": "outage"}, {"id": "t03", "label": "billing"},
    {"id": "t04", "label": "account"}, {"id": "t05", "label": "outage"}, {"id": "t06", "label": "billing"},
]
TODAY = YESTERDAY + [{"id": "t07", "label": "account"}, {"id": "t08", "label": "billing"}]
FAILS_AFTER = 3         # the source goes away after this many records


def export(tickets, fails_after):
    """Hand out the tickets one at a time, as a source does. To show what
    a failure leaves behind, the source goes away after `fails_after`."""
    for place in range(len(tickets)):
        if place == fails_after:
            raise ConnectionError("the source went away")
        yield tickets[place]


def write_shipped(path, records):
    """What shipped: open the file itself, and write the records into it."""
    with open(path, "w", encoding="utf-8", newline="\n") as out:
        for record in records:
            out.write(json.dumps(record) + "\n")


def write_then_rename(path, records):
    """Write the records under a temporary name beside the file. When all
    are written and on the disk, put the new file in place of the old one."""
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
        old_path = os.path.join(folder, "shipped.jsonl")
        new_path = os.path.join(folder, "tickets.jsonl")
        write_shipped(old_path, YESTERDAY)
        write_then_rename(new_path, YESTERDAY)
        print(f"yesterday's file holds {len(read(new_path))} records; today's run writes {len(TODAY)}, and the source goes away after {FAILS_AFTER}")

        try:
            write_shipped(old_path, export(TODAY, FAILS_AFTER))
        except ConnectionError:
            pass
        try:
            write_then_rename(new_path, export(TODAY, FAILS_AFTER))
        except ConnectionError:
            pass
        old, new, left = read(old_path), read(new_path), read(new_path + ".tmp")
        print(f"\nas shipped:    the file holds {len(old)} records and reads cleanly; yesterday it held {len(YESTERDAY)}")
        print(f"with the rule: the file still holds yesterday's {len(new)}; the {len(left)} new records are in a temporary file")

        write_then_rename(new_path, TODAY)
        again = read(new_path)
        if os.path.exists(new_path + ".tmp"):
            leftover = "a temporary file is left"
        else:
            leftover = "no temporary file is left"
        print(f"\ntoday's run again, to its end: the file holds {len(again)} records, and {leftover}")

        assert old == TODAY[:FAILS_AFTER], "as shipped, a reader finds the start of today's file"
        assert new == YESTERDAY, "with the rule, a reader finds yesterday's file, whole"
        assert again == TODAY and not os.path.exists(new_path + ".tmp")
    print("\nOK")
