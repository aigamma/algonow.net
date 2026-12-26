"""Worked example: pack records into shards that stay under a limit in bytes.

Orbit exports training records as JSON Lines, packed into shards for upload.
The store takes files of up to a fixed number of bytes. The packer that
shipped measured a shard with len() of its text, which counts characters.
For English tickets the two numbers are the same. Then tickets in French,
German, Spanish, and Japanese came through. The shards were larger in bytes
than they looked, and the upload refused them. This file measures every
line after it is encoded, because the limit is in bytes.

Input: nine support tickets in several languages, inline, and a limit.
Output: the shards as shipped and the shards measured in bytes, with the
size of each in characters and in bytes.
Run alone: python solution.py
"""
import json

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


def pack_shipped(records, limit):
    """What shipped: a shard is measured in characters."""
    shards = []
    current = ""
    for record in records:
        line = line_of(record)
        if current and len(current) + len(line) > limit:
            shards.append(current)
            current = ""
        current += line
    if current:
        shards.append(current)
    return shards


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


def ids_in(shard):
    """The ids of the records in one shard of bytes."""
    ids = []
    for line in shard.splitlines():
        ids.append(json.loads(line)["id"])
    return ids


if __name__ == "__main__":
    print(f"limit: {LIMIT} bytes for a shard\n")
    print("as shipped, measured in characters:")
    shipped = pack_shipped(RECORDS, LIMIT)
    over = 0
    for number, text in enumerate(shipped):
        shard = text.encode("utf-8")
        note = ""
        if len(shard) > LIMIT:
            over += 1
            note = "   over the limit"
        print(f"  shard {number}   {' '.join(ids_in(shard)):<9}{len(text):>4} characters {len(shard):>4} bytes{note}")

    print("\nmeasured in bytes:")
    shards, too_big = pack(RECORDS, LIMIT)
    packed = 0
    for number, shard in enumerate(shards):
        packed += len(ids_in(shard))
        print(f"  shard {number}   {' '.join(ids_in(shard)):<9}{len(shard.decode('utf-8')):>4} characters {len(shard):>4} bytes")
    print(f"  too big for any shard: {' '.join(too_big)}")

    print(f"\nshards over the limit: {over} of {len(shipped)} as shipped, 0 of {len(shards)} measured in bytes")
    line = line_of(RECORDS[3])
    print(f"the line of t4: {len(line)} characters, {len(line.encode('utf-8'))} bytes")

    for shard in shards:
        assert len(shard) <= LIMIT and shard.endswith(b"\n"), "a shard is whole lines, and never over the limit"
    assert over == 3 and too_big == ["t6"]
    assert packed + len(too_big) == len(RECORDS), "every record is in a shard or reported"
    print("\nOK")
