import hashlib, json, random
from solution import *
for r in RECORDS:
    l = line_of(r); print(r["id"], 'chars', len(l), 'bytes', len(l.encode("utf-8")), 'escaped', len(json.dumps(r, sort_keys=True)) + 1)
for limit in (120, 130, 140, 150, 160):
    sh = pack_shipped(RECORDS, limit); ok, big = pack(RECORDS, limit)
    print(limit, 'shipped', [(ids_in(s.encode()), len(s), len(s.encode())) for s in sh], '| bytes', [(ids_in(s), len(s)) for s in ok], big)
# facts about characters and bytes
for ch in ("a", "\u00e9", "\u00fc", "\u00bf", "\u8fd4", "\u30ab", "\u3002", "\U0001f64f"):
    print(ascii(ch), len(ch), len(ch.encode("utf-8")))
# splitlines traps
text = 'a\u2028b'
rec = {"id": "x", "text": text}
line = line_of(rec)
print('str.splitlines pieces', len(line.splitlines()), 'bytes.splitlines pieces', len(line.encode().splitlines()), 'count of newline bytes', line.encode().count(b"\n"))
rec2 = {"id": "y", "text": "one\ntwo\r\nthree\x0bfour\x0cfive\x1csix\x85seven"}
l2 = line_of(rec2); print(ascii(l2), 'bytes.splitlines', len(l2.encode().splitlines()), 'str.splitlines', len(l2.splitlines()), json.loads(l2.encode().splitlines()[0]) == rec2)
# json.loads on bytes
print(json.loads(line_of(RECORDS[3]).encode("utf-8")) == RECORDS[3])
# key order
print(line_of({"text": "a", "id": "t"}) == line_of({"id": "t", "text": "a"}), ascii(line_of({"text": "a", "id": "t"})))
# sha256 test vectors
print(hashlib.sha256(b"").hexdigest(), hashlib.sha256(b"abc").hexdigest())
shards, big = pack(RECORDS, LIMIT)
for n, s in enumerate(shards):
    print(f"shard-{n:03d}.jsonl", s.count(b"\n"), len(s), hashlib.sha256(s).hexdigest())
flipped = shards[2][:10] + bytes([shards[2][10] ^ 1]) + shards[2][11:]
print('flipped:', len(flipped), flipped.count(b"\n"), hashlib.sha256(flipped).hexdigest()[:12], hashlib.sha256(shards[2]).hexdigest()[:12])
# edge cases
print(pack([], 150), pack_shipped([], 150))
print(pack(RECORDS, 10)[0], pack(RECORDS, 10)[1])
print([len(s) for s in pack(RECORDS, 100000)[0]], [len(s) for s in pack(RECORDS, 157)[0]], pack(RECORDS, 157)[1], pack(RECORDS, 156)[1])
# exact fit
a = {"id": "a", "text": "x" * 10}; la = len(line_of(a)); print('line a', la, [len(s) for s in pack([a, a], 2 * la)[0]], [len(s) for s in pack([a, a], 2 * la - 1)[0]])
