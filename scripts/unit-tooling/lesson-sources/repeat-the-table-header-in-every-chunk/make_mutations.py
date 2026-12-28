"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/repeat-the-table-header-in-every-chunk/python/src/table_chunks')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
BL = '    for start in range(0, len(lines), size):\n        chunks.append(lines[start:start + size])\n    return chunks\n'
add(S, BL, BL.replace('range(0, len(lines), size)', 'range(0, len(lines) - 1, size)'), 'by lines: a last chunk of one line is lost')
add(S, BL, BL.replace('lines[start:start + size]', 'lines[start:start + size - 1]'), 'by lines: the last line of every chunk is lost')
add(S, BL, BL.replace('lines[start:start + size]', 'lines[start:start + size + 1]'), 'by lines: the first line of the next chunk is in this one too')
add(S, BL, BL.replace('range(0, len(lines), size)', 'range(1, len(lines), size)'), 'by lines: the first line is left out')
add(S, BL, BL.replace('range(0, len(lines), size)', 'range(0, len(lines), size + 1)'), 'by lines: a line is stepped over after every chunk')
add(S, BL, BL.replace('chunks.append(lines[start:start + size])', 'chunks.append(lines[:size])'), 'by lines: every chunk is the first one')
WH = '    rows = size - HEAD\n    if rows < 1:\n        raise ValueError(f"a chunk of {size} lines has no room for a row under the header")\n    header, body = lines[:HEAD], lines[HEAD:]\n    chunks = []\n    for start in range(0, len(body), rows):\n        chunks.append(header + body[start:start + rows])\n    return chunks\n'
add(S, WH, WH.replace('    rows = size - HEAD\n', '    rows = size\n'), 'with header: the header is not counted, so the chunks are too long')
add(S, WH, WH.replace('if rows < 1:', 'if rows < 0:'), 'with header: a chunk with room for no row is not refused')
add(S, WH, WH.replace('if rows < 1:', 'if rows < 2:'), 'with header: a chunk with room for one row is refused')
add(S, WH, WH.replace('lines[:HEAD], lines[HEAD:]', 'lines[:1], lines[1:]'), 'with header: the rule under the names counts as a row')
add(S, WH, WH.replace('chunks.append(header + body[start:start + rows])', 'chunks.append(body[start:start + rows])'), 'with header: the header is left out')
add(S, WH, WH.replace('chunks.append(header + body[start:start + rows])', 'chunks.append(body[start:start + rows] + header)'), 'with header: the header is at the end of a chunk')
add(S, WH, WH.replace('range(0, len(body), rows)', 'range(0, len(body), size)'), 'with header: the rows that the header took the place of are stepped over')
add(S, WH, WH.replace('body[start:start + rows]', 'body[start:start + rows + 1]'), 'with header: a row is in two chunks')
add(S, WH, WH.replace('        raise ValueError(f"a chunk of {size} lines has no room for a row under the header")\n', '        return []\n'), 'with header: a size with no room gives no chunks and no error')
add(S, WH, WH.replace('header + body[start:start + rows]', 'header[:1] + body[start:start + rows]'), 'with header: only the names are written again, without the rule under them')
add(S, WH, WH.replace('    for start in range(0, len(body), rows):\n        chunks.append(header + body[start:start + rows])\n', '    for start in range(0, len(body), rows):\n        chunks.append(header + body[start:start + rows])\n        header = []\n'), 'with header: only the first chunk has the header')
NO = '    cells = row.split("|")\n    return cells[1].strip() if len(cells) > 2 else ""\n'
add(S, NO, NO.replace('cells[1].strip()', 'cells[0].strip()'), 'name of: the text before the first bar')
add(S, NO, NO.replace('cells[1].strip()', 'cells[1]'), 'name of: the spaces are kept')
add(S, NO, NO.replace('len(cells) > 2', 'len(cells) > 1'), 'name of: a line with one bar has a name')
add(S, NO, NO.replace('else ""', 'else row'), 'name of: a line that is no row is its own name')
add(S, NO, NO.replace('cells[1].strip()', 'cells[2].strip()'), 'name of: the second cell')
CO = '    for chunk in chunks:\n        for line in chunk:\n            if name_of(line) == name:\n                return chunk\n    return None\n'
add(S, CO, CO.replace('name_of(line) == name', 'name_of(line) != name'), 'chunk of: the first chunk with another row')
add(S, CO, CO.replace('                return chunk\n', '                return [line]\n'), 'chunk of: only the row is returned')
add(S, CO, CO.replace('    return None\n', '    return []\n'), 'chunk of: an empty list where no chunk holds the row')
add(S, CO, CO.replace('for line in chunk:', 'for line in chunk[:1]:'), 'chunk of: only the first line of a chunk is looked at')
add(S, CO, CO.replace('name_of(line) == name', 'name in line'), 'chunk of: the name anywhere in a line')
RE = '        if chunk[:len(header)] == header:\n            count += len(chunk) - len(header)\n    return count\n'
add(S, RE, RE.replace('chunk[:len(header)] == header', 'chunk[:len(header)] != header'), 'readable: the rows of the chunks without the header')
add(S, RE, RE.replace('count += len(chunk) - len(header)', 'count += len(chunk)'), 'readable: the lines of the header are counted as rows')
add(S, RE, RE.replace('count += len(chunk) - len(header)', 'count += 1'), 'readable: chunks are counted in place of rows')
add(S, RE, RE.replace('chunk[:len(header)] == header', 'chunk[:1] == header[:1]'), 'readable: only the first line of the header is asked for')
add(S, RE, RE.replace('chunk[:len(header)] == header', 'header[0] in chunk'), 'readable: the header anywhere in a chunk')
add(S, 'SIZE = 4 ', 'SIZE = 5 ', 'the size of the input is 5 lines')
add(S, '    "| Team       | 25    | 60        | 99    |",\n    "| Business   | 100   | 200       | 299   |",\n', '    "| Business   | 100   | 200       | 299   |",\n    "| Team       | 25    | 60        | 99    |",\n', 'two rows of the input are in the other order')
add(S, '    "| Scale      | 250   | 500       | 599   |",\n', '    "| Scale      | 250   | 500       | 699   |",\n', 'one number of the input is another')
add(S, '        print("    " + "\\n    ".join(chunk_of(chunks, "Team")))\n', '        print("    " + "\\n    ".join(chunk_of(chunks, "Free")))\n', 'the output shows the chunk of another row')
add(S, '    print(f"as shipped: {readable(shipped, header)} of {len(body)} rows",\n', '    print(f"as shipped: {readable(ruled, header)} of {len(body)} rows",\n', 'the output gives the count of the rule for what shipped')
add(S, '        total += len(chunk)\n', '        total += len(chunk) - HEAD\n', 'the output counts the lines without the headers')
add(S, '    print(f"the price: the header is written {len(ruled)} times,",\n', '    print(f"the price: the header is written {len(shipped)} times,",\n', 'the output counts the chunks of what shipped as headers')
add(S, 'ways = (("as shipped, by lines", shipped), ("with the header in every chunk", ruled))', 'ways = (("as shipped, by lines", ruled), ("with the header in every chunk", shipped))', 'the output shows the chunks under each other\'s name')

A = 'practice_answer.py'
AN = '    chunks = []\n    for chunk in with_header(lines, size - 1):\n        chunks.append([caption] + chunk)\n    return chunks\n# --- answer ends ---'
add(A, AN, AN.replace('with_header(lines, size - 1)', 'with_header(lines, size)'), 'answer: no room is left for the caption')
add(A, AN, AN.replace('with_header(lines, size - 1)', 'with_header(lines, size - 2)'), 'answer: one row less than fits')
add(A, AN, AN.replace('chunks.append([caption] + chunk)', 'chunks.append(chunk + [caption])'), 'answer: the caption is at the end')
add(A, AN, AN.replace('chunks.append([caption] + chunk)', 'chunks.append(chunk)'), 'answer: the caption is left out')
add(A, AN, AN.replace('chunks.append([caption] + chunk)', 'chunks.append([caption] + chunk[1:])'), 'answer: the caption takes the place of the names of the columns')
add(A, AN, AN.replace('chunks.append([caption] + chunk)', 'chunks.append([caption] + chunk if not chunks else chunk)'), 'answer: only the first chunk has the caption')
add(A, AN, AN.replace('chunks.append([caption] + chunk)', 'chunks.append([caption, caption] + chunk)'), 'answer: the caption is written twice')
add(A, 'SIZE = 5 ', 'SIZE = 6 ', 'answer: the size of the input is 6 lines')
add(A, 'CAPTION = "The plans of Orbit, with the price in euros for a month."', 'CAPTION = "The plans of Orbit, with the price in euros for a year."', 'answer: the caption of the input says another thing')
add(A, '        if chunk[0] == CAPTION:\n', '        if chunk[0] != CAPTION:\n', 'answer: the output counts the chunks without the caption')
add(A, '        longest = max(longest, len(chunk))\n', '        longest = len(chunk)\n', 'answer: the output gives the length of the last chunk')
add(A, '    print("    " + "\\n    ".join(chunk_of(chunks, "Team")))\n', '    print("    " + "\\n    ".join(chunk_of(chunks, "Scale")))\n', 'answer: the output shows the chunk of another row')

R2 = 'starter.py'
add(R2, '        if chunk[0] != "about":\n', '        if chunk[0] == "about":\n', 'starter: the first check is turned around')
add(R2, '        if len(chunk) > 5:\n', '        if len(chunk) > 6:\n', 'starter: the second check allows a line more')
add(R2, '    if rows != ["row 1", "row 2", "row 3", "row 4"]:\n', '    if rows == ["row 1", "row 2", "row 3", "row 4"]:\n', 'starter: the last check is turned around')
add(R2, '    got = with_caption("about", ["names", "-----", "row 1", "row 2", "row 3", "row 4"], 5)\n', '    got = with_caption("about", ["names", "-----", "row 1"], 5)\n', 'starter: the checks have a table of one row, which is one chunk')
add(R2, '        rows += chunk[3:]\n', '        rows += chunk[-1:]\n', 'starter: the last check takes the last line of each chunk for its rows')
add(R2, "chunk {number} begins with {chunk[0]!r}\")\n            sys.exit(1)\n", "chunk {number} begins with {chunk[0]!r}\")\n            sys.exit(0)\n", 'starter: the first check reports and exits with zero')
add(R2, "its caption counted; got {len(chunk)}\")\n            sys.exit(1)\n", "its caption counted; got {len(chunk)}\")\n", 'starter: the second check reports and goes on')
add(R2, "in its order; got {rows}\")\n        sys.exit(1)\n", "in its order; got {rows}\")\n", 'starter: the last check reports and goes on')
add(R2, '        chunks[0] = [caption] + chunks[0]\n', '        chunks[-1] = [caption] + chunks[-1]\n', 'starter: as shipped the caption is on the last chunk')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-table-chunks.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
