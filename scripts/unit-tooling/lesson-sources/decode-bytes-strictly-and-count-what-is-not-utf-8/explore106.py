import sys
sys.path.insert(0, 'repo/scenarios/decode-bytes-strictly-and-count-what-is-not-utf-8/python/src')
sys.path.insert(0, 'repo/scenarios/decode-bytes-strictly-and-count-what-is-not-utf-8/python/tests')
from lesson_support import *
from strict_decode import solution as sol, practice_answer as pa, starter
rs = records()
kinds = [s for s, t, d in rs]
print('records', len(rs), {k: kinds.count(k) for k in ('new', 'old', 'damaged')}, 'with a special word', sum(1 for s, t, d in rs if not t.isascii()), 'bytes', sum(len(d) for s, t, d in rs))
# oracle
print('oracle decode mismatches', sum(1 for s, t, d in rs if sol.decode(d) != decode_another_way(d)), 'ignore mismatches', sum(1 for s, t, d in rs if sol.ignoring(d) != ignoring_another_way(d)))
for d in sol.RECORDS:
    assert sol.decode(d) == decode_another_way(d) and sol.ignoring(d) == ignoring_another_way(d), d
shipped = [(s, t, sol.ignoring(d)) for s, t, d in rs]
print('as shipped: wrong text', sum(1 for s, t, x in shipped if x != t), 'by source', {k: sum(1 for s, t, x in shipped if s == k and x != t) for k in ('new', 'old', 'damaged')}, 'bytes dropped', sum(len(d) - len(sol.ignoring(d).encode('utf-8')) for s, t, d in rs),
      'old with a special word', sum(1 for s, t, d in rs if s == 'old' and not t.isascii()))
ruled = [(s, t, sol.decode(d)) for s, t, d in rs]
enc = [e for s, t, (x, e) in ruled]
print('by rule: utf-8', enc.count('utf-8'), 'cp1252', enc.count('cp1252'), 'set aside', enc.count(None), 'wrong text among decoded', sum(1 for s, t, (x, e) in ruled if x is not None and x != t), 'by source', {k: sum(1 for s, t, (x, e) in ruled if s == k and x is not None and x != t) for k in ('new', 'old', 'damaged')},
      'damaged set aside', sum(1 for s, t, (x, e) in ruled if s == 'damaged' and x is None), 'damaged read as cp1252', sum(1 for s, t, (x, e) in ruled if s == 'damaged' and e == 'cp1252'), 'damaged read as utf-8', sum(1 for s, t, (x, e) in ruled if s == 'damaged' and e == 'utf-8'))
print('old read as utf-8', sum(1 for s, t, (x, e) in ruled if s == 'old' and e == 'utf-8'), 'of which with a special word', sum(1 for s, t, (x, e) in ruled if s == 'old' and e == 'utf-8' and not t.isascii()), 'old read as cp1252', sum(1 for s, t, (x, e) in ruled if s == 'old' and e == 'cp1252'))
# rivals
rep = [d.decode('utf-8', errors='replace') for s, t, d in rs]
print('replace: records with a mark', sum(1 for x in rep if '\ufffd' in x), 'marks', sum(x.count('\ufffd') for x in rep), 'wrong text', sum(1 for (s, t, d), x in zip(rs, rep) if x != t))
lat = [d.decode('latin-1') for s, t, d in rs]
print('latin-1 for all: wrong text', sum(1 for (s, t, d), x in zip(rs, lat) if x != t), 'by source', {k: sum(1 for (s, t, d), x in zip(rs, lat) if s == k and x != t) for k in ('new', 'old', 'damaged')})
cp = []
for s, t, d in rs:
    try: cp.append(d.decode('cp1252'))
    except UnicodeDecodeError: cp.append(None)
print('cp1252 for all: wrong', sum(1 for (s, t, d), x in zip(rs, cp) if x != t), 'fails', cp.count(None))
# the other order: cp1252 first
def other_order(d):
    for e in ('cp1252', 'utf-8'):
        try: return d.decode(e), e
        except UnicodeDecodeError: pass
    return None, None
oo = [other_order(d) for s, t, d in rs]
print('cp1252 tried first: wrong text', sum(1 for (s, t, d), (x, e) in zip(rs, oo) if x is not None and x != t), 'read as utf-8', sum(1 for x, e in oo if e == 'utf-8'))
# practice: files of 100 records with a mark at the start of each file
files = [rs[i:i + 100] for i in range(0, len(rs), 100)]
bad = sum(1 for f in files if f[0][0] == 'new' and starter.text_of(b'\xef\xbb\xbf' + f[0][2]) != f[0][1])
good = sum(1 for f in files if f[0][0] == 'new' and pa.text_of(b'\xef\xbb\xbf' + f[0][2]) == f[0][1])
print('files', len(files), 'first record from the new helpdesk', sum(1 for f in files if f[0][0] == 'new'), 'starter wrong first record', bad, 'answer right', good)
