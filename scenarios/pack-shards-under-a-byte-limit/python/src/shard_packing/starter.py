"""Practice: change one behavior of the worked example.

Whoever downloads the shards wants to check what arrived. Write manifest:
one entry for each shard, with its name, the number of records in it, its
size in bytes, and the SHA-256 checksum of its bytes.

Hint: enumerate gives the number for the name, and
f"shard-{number:03d}.jsonl" writes it with three digits. A shard has one
newline byte for each record, so shard.count(b"\n") is the number of
records. hashlib.sha256(shard).hexdigest() is the checksum, as 64
characters of text.

Expected: five entries. The first is shard-000.jsonl, with 2 records and
121 bytes.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import hashlib
import json
import sys

LIMIT = 150         # the most bytes a shard may have: tiny, so that the example fits on a page

RECORDS = [
    {"id": "t1", "text": "Refund for order 1182, please."},
    {"id": "t2", "text": "Où est ma commande ? Débité deux fois."},
    {"id": "t3", "text": "Rückerstattung für Bestellung 2291, bitte."},
    {"id": "t4", "text": "返金をお願いします。注文番号は3310です。"},
    {"id": "t5", "text": "Password reset link expired."},
    {"id": "t6", "text": "Trace: connect timed out after 30000 ms; retry 1 timed out; retry 2 timed out; retry 3 timed out; gave up on request 88121 at step 4."},
    {"id": "t7", "text": "¿Dónde está mi pedido número 4412?"},
    {"id": "t8", "text": "カードが二回請求されました。"},
    {"id": "t9", "text": "Thanks, all sorted now 🙏"},
]


def line_of(record):
    """One record as a line of JSON Lines: keys in a fixed order, no
    character escaped that does not have to be, and a newline at the end."""
    return json.dumps(record, ensure_ascii=False, sort_keys=True) + "\n"


def pack(records, limit):
    """Shards of whole lines, as bytes, none over `limit` bytes, and the
    ids of the records whose line is over the limit by itself."""
    shards = []
    too_big = []
    current = b""
    for record in records:
        data = line_of(record).encode("utf-8")
        if len(data) > limit:
            too_big.append(record["id"])
            continue
        if len(current) + len(data) > limit:
            shards.append(current)
            current = b""
        current += data
    if current:
        shards.append(current)
    return shards, too_big


def manifest(shards):
    """Your change goes here. As shipped the manifest is empty."""
    return []


def column(entries, key):
    """One value of every entry, as text with spaces between."""
    words = []
    for entry in entries:
        words.append(str(entry.get(key)))
    return " ".join(words) or "nothing"


if __name__ == "__main__":
    shards, too_big = pack(RECORDS, LIMIT)
    entries = manifest(shards)
    if len(entries) != len(shards):
        print(f"NOT OK: the manifest has one entry for each of the {len(shards)} shards; got {len(entries)} entries")
        sys.exit(1)
    if column(entries, "name") != "shard-000.jsonl shard-001.jsonl shard-002.jsonl shard-003.jsonl shard-004.jsonl":
        print(f"NOT OK: the names are shard-000.jsonl to shard-004.jsonl, in the order of the shards; got: {column(entries, 'name')}")
        sys.exit(1)
    if column(entries, "records") != "2 1 2 2 1" or column(entries, "bytes") != "121 69 136 130 52":
        print(f"NOT OK: the shards have 2 1 2 2 1 records and 121 69 136 130 52 bytes; got: {column(entries, 'records')} records and {column(entries, 'bytes')} bytes")
        sys.exit(1)
    for entry, shard in zip(entries, shards):
        if entry.get("sha256") != hashlib.sha256(shard).hexdigest():
            print(f"NOT OK: the checksum of {entry['name']} is the SHA-256 of its bytes, as 64 characters of text; got: {entry.get('sha256')}")
            sys.exit(1)

    print(f"{'name':<17}{'records':>7}{'bytes':>7}  sha256")
    for entry in entries:
        print(f"{entry['name']:<17}{entry['records']:>7}{entry['bytes']:>7}  {entry['sha256'][:12]}...")
    changed = shards[2].replace(b"3310", b"3311")       # one digit of an order number, changed on the way
    after = manifest([changed])[0]
    print(f"\none digit of {entries[2]['name']} changed: still {after['records']} records and {after['bytes']} bytes, and the checksum starts {after['sha256'][:12]}, not {entries[2]['sha256'][:12]}")
    print("\nOK")
