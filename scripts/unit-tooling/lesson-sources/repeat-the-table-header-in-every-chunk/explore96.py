import sys, time as clock
sys.path.insert(0, 'repo/scenarios/repeat-the-table-header-in-every-chunk/python/src')
sys.path.insert(0, 'repo/scenarios/repeat-the-table-header-in-every-chunk/python/tests')
from lesson_support import *
from table_chunks.solution import TABLE, SIZE, HEAD, by_lines, with_header, name_of, chunk_of, readable
from table_chunks import practice_answer as pa, starter
t = clock.time()
size = RUN["size"]
all_tables = tables()
rows = sum(len(lines) - 2 for lines in all_tables)
print('tables', len(all_tables), 'rows', rows, 'shortest', min(len(l) - 2 for l in all_tables), 'longest', max(len(l) - 2 for l in all_tables), 'fit in one chunk', sum(1 for l in all_tables if len(l) <= size), 'columns', sorted({len(l[0].split('|')) - 2 for l in all_tables}))
print(all_tables[0][:4])
ship = [by_lines(lines, size) for lines in all_tables]
rule = [with_header(lines, size) for lines in all_tables]
for lines, a, b in zip(all_tables, ship, rule):
    assert a == by_lines_another_way(lines, size) and b == with_header_another_way(lines, size)
    assert [row for chunk in b for row in chunk[2:]] == lines[2:] and all(len(chunk) <= size and chunk[:2] == lines[:2] for chunk in b)
print('shipped readable', sum(readable(c, lines[:2]) for c, lines in zip(ship, all_tables)), 'of', rows, 'chunks', sum(len(c) for c in ship), 'tables with every row readable', sum(1 for c, lines in zip(ship, all_tables) if readable(c, lines[:2]) == len(lines) - 2))
print('rule readable', sum(readable(c, lines[:2]) for c, lines in zip(rule, all_tables)), 'chunks', sum(len(c) for c in rule))
chars = lambda chunks: sum(len(line) + 1 for chunk in chunks for line in chunk)
lines_in = lambda chunks: sum(len(chunk) for chunk in chunks)
print('lines shipped', sum(lines_in(c) for c in ship), 'rule', sum(lines_in(c) for c in rule), 'chars shipped', sum(chars(c) for c in ship), 'rule', sum(chars(c) for c in rule), 'ratio', round(sum(chars(c) for c in rule) / sum(chars(c) for c in ship), 4))
qs = questions(all_tables)
def can(chunks, lines, row):
    return any(lines[row] in chunk and lines[0] in chunk for chunk in chunks)
print('questions', len(qs), 'shipped', sum(1 for n, r in qs if can(ship[n], all_tables[n], r)), 'rule', sum(1 for n, r in qs if can(rule[n], all_tables[n], r)))
pg = pages(all_tables)
pship = [by_lines(page, size) for page in pg]
print('pages: readable rows', sum(holds_header(c, lines) for c, lines in zip(pship, all_tables)), 'of', rows, 'pages where no row is with its header', sum(1 for c, lines in zip(pship, all_tables) if holds_header(c, lines) == 0), 'pages with prose', sum(1 for page, lines in zip(pg, all_tables) if len(page) > len(lines)))
print('whole table: over the size', sum(1 for l in all_tables if len(l) > size), 'longest lines', max(len(l) for l in all_tables), 'lines in tables over', sum(len(l) for l in all_tables if len(l) > size))
sent = [as_sentences(lines) for lines in all_tables]
sent_chars = sum(len(s) + 1 for table_s in sent for s in table_s)
table_chars = sum(len(line) + 1 for lines in all_tables for line in lines)
print('sentences chars', sent_chars, 'table chars', table_chars, 'rule chars', sum(chars(c) for c in rule), 'ratio to table', round(sent_chars / table_chars, 4), 'ratio to rule', round(sent_chars / sum(chars(c) for c in rule), 4))
print(as_sentences(TABLE)[2], '|', as_sentences(all_tables[0])[0])
for sz in (4, 8, 16, 32):
    s2 = [by_lines(lines, sz) for lines in all_tables]; r2 = [with_header(lines, sz) for lines in all_tables]
    print('size', sz, 'shipped readable', sum(readable(c, lines[:2]) for c, lines in zip(s2, all_tables)), 'chunks', sum(len(c) for c in s2), 'rule chunks', sum(len(c) for c in r2), 'chars ratio', round(sum(chars(c) for c in r2) / sum(chars(c) for c in s2), 3))
print('seconds', round(clock.time() - t, 2))
