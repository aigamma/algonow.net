"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/decode-bytes-strictly-and-count-what-is-not-utf-8/python/src/strict_decode')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
IG = '    return data.decode("utf-8", errors="ignore")\n'
add(S, IG, '    return data.decode("utf-8", errors="replace")\n', 'as shipped: the bad bytes are marked, and not dropped')
add(S, IG, '    return data.decode("latin-1", errors="ignore")\n', 'as shipped: everything is read as latin-1')
add(S, IG, '    return data.decode("cp1252", errors="ignore")\n', 'as shipped: everything is read as Windows-1252, with the undefined bytes dropped')
add(S, IG, '    return data.decode("ascii", errors="ignore")\n', 'as shipped: every byte outside plain ASCII is dropped')
DE = '''    for encoding in ENCODINGS:
        try:
            return data.decode(encoding), encoding
        except UnicodeDecodeError:
            pass
    return None, None
'''
add(S, DE, DE.replace('for encoding in ENCODINGS:', 'for encoding in reversed(ENCODINGS):'), 'decode: the second encoding is tried first')
add(S, DE, DE.replace('for encoding in ENCODINGS:', 'for encoding in ENCODINGS[:1]:'), 'decode: only the first encoding is tried')
add(S, DE, DE.replace('return data.decode(encoding), encoding', 'return data.decode(encoding, errors="ignore"), encoding'), 'decode: the errors are ignored, so the first encoding always fits')
add(S, DE, DE.replace('return data.decode(encoding), encoding', 'return data.decode(encoding), ENCODINGS[0]'), 'decode: the first encoding is always named')
add(S, DE, DE.replace('    return None, None\n', '    return data.decode("latin-1"), "latin-1"\n'), 'decode: a record that fits neither is read as latin-1')
add(S, DE, DE.replace('    return None, None\n', '    return "", None\n'), 'decode: a record that fits neither becomes an empty text')
add(S, DE, DE.replace('            pass\n', '            break\n'), 'decode: after the first failure no other encoding is tried')
add(S, DE, DE.replace('return data.decode(encoding), encoding', 'return data.decode(encoding).strip(), encoding'), 'decode: the text is stripped of spaces at its ends, which changes nothing here')
add(S, 'ENCODINGS = ("utf-8", "cp1252") ', 'ENCODINGS = ("utf-8", "latin-1") ', 'the second encoding of the input is latin-1')
add(S, 'ENCODINGS = ("utf-8", "cp1252") ', 'ENCODINGS = ("utf-8", "cp1252", "latin-1") ', 'a third encoding that reads everything is added')
add(S, '    b"caf\\xe9 order not delivered",\n', '    b"cafe order not delivered",\n', 'one record of the input has no accent')
add(S, '    b"broken \\x81 record",\n', '    b"broken \\x82 record",\n', 'the broken record of the input has a byte that Windows-1252 knows')
add(S, '        counts[encoding] += 1\n', '        counts[encoding or "cp1252"] += 1\n', 'the output counts a record that is set aside as cp1252')
add(S, '        dropped += len(data) - len(shipped.encode("utf-8"))\n', '        dropped += len(data) - len(shipped)\n', 'the output counts characters where it should count bytes')
add(S, "            print(f\"{ascii(shipped):<36}{encoding:<9}{ascii(text)}\")\n", "            print(f\"{ascii(shipped):<36}{encoding:<9}{ascii(shipped)}\")\n", 'the output shows the text as shipped in the column of the rule')
add(S, "            print(f\"{ascii(shipped):<36}{'neither':<9}set aside, with its {len(data)} bytes\")\n", "            print(f\"{ascii(shipped):<36}{'neither':<9}set aside, with its {len(shipped)} bytes\")\n", 'the output counts the bytes of a record that is set aside after the drop')
add(S, "    for data in RECORDS:\n        shipped = ignoring(data)\n", "    for data in RECORDS[:6]:\n        shipped = ignoring(data)\n", 'the output leaves the last record out')

A = 'practice_answer.py'
AN = '    return data.decode("utf-8-sig")\n# --- answer ends ---'
add(A, AN, '    return data.decode("utf-8")\n# --- answer ends ---', 'answer: plain UTF-8, as shipped')
add(A, AN, '    return data.decode("utf-8")[1:]\n# --- answer ends ---', 'answer: the first sign of every record is cut off')
add(A, AN, '    return data.decode("utf-8").replace("\\ufeff", "")\n# --- answer ends ---', 'answer: every mark is taken out')
add(A, AN, '    return data.lstrip(b"\\xef\\xbb\\xbf").decode("utf-8")\n# --- answer ends ---', 'answer: the three bytes are stripped as a set')
add(A, AN, '    return data.decode("utf-8-sig", errors="ignore")\n# --- answer ends ---', 'answer: the errors are ignored again')
add(A, AN, '    return data.decode("utf-8-sig").lstrip("\\ufeff")\n# --- answer ends ---', 'answer: a second mark at the start is skipped too')
add(A, '    b"\\xef\\xbb\\xbfid-1001 caf\\xc3\\xa9 order not delivered",\n', '    b"id-1001 caf\\xc3\\xa9 order not delivered",\n', 'answer: the first record of the input has no mark')
add(A, 'KNOWN = {"id-1001", "id-1002", "id-1003"}\n', 'KNOWN = {"id-1001", "id-1002"}\n', 'answer: one id of the input is not known')
add(A, '        ticket = text_of(data).split()[0]\n', '        ticket = text_of(data).split()[-1]\n', 'answer: the output takes the last word for the id')
add(A, '        known += ticket in KNOWN\n', '        known += 1\n', 'answer: the output counts every id as known')

R2 = 'starter.py'
add(R2, '    if got != "id-1":\n', '    if got == "id-1":\n', 'starter: the first check is turned around')
add(R2, '    if got != "id-2":\n', '    if got == "id-2":\n', 'starter: the second check is turned around')
add(R2, '    if got != "id-3 \\ufeff mark":\n', '    if got == "id-3 \\ufeff mark":\n', 'starter: the third check is turned around')
add(R2, '    if got != "\\uff01 urgent":\n', '    if got == "\\uff01 urgent":\n', 'starter: the last check is turned around')
add(R2, '    got = text_of(b"\\xef\\xbb\\xbfid-1")\n', '    got = text_of(b"id-1")\n', 'starter: the first check has no mark')
add(R2, '    got = text_of(b"id-2")\n', '    got = text_of(b"\\xef\\xbb\\xbfid-2").lstrip("\\ufeff")\n', 'starter: the second check has a mark')
add(R2, '    got = text_of(b"id-3 \\xef\\xbb\\xbf mark")\n', '    got = text_of(b"id-3  mark").replace("  ", " \\ufeff ")\n', 'starter: the third check has no mark in the middle')
add(R2, '        got = text_of(b"\\xef\\xbc\\x81 urgent")\n', '        got = "\\uff01" + text_of(b" urgent")\n', 'starter: the last check has no character that begins with the byte EF')
add(R2, "is skipped: 'id-1'; got {ascii(got)}\")\n        sys.exit(1)\n", "is skipped: 'id-1'; got {ascii(got)}\")\n        sys.exit(0)\n", 'starter: the first check reports and exits with zero')
add(R2, "keeps its first sign: 'id-2'; got {ascii(got)}\")\n        sys.exit(1)\n", "keeps its first sign: 'id-2'; got {ascii(got)}\")\n", 'starter: the second check reports and goes on')
add(R2, "that is not at the start stays; got {ascii(got)}\")\n        sys.exit(1)\n", "that is not at the start stays; got {ascii(got)}\")\n", 'starter: the third check reports and goes on')
add(R2, "is no mark; got {ascii(got)}\")\n        sys.exit(1)\n", "is no mark; got {ascii(got)}\")\n", 'starter: the last check reports and goes on')
add(R2, '    except UnicodeDecodeError:\n        got = "an error"\n', '    except UnicodeDecodeError:\n        got = "\\uff01 urgent"\n', 'starter: an error in the last check counts as the right answer')
add(R2, '    return data.decode("utf-8")\n\n\nif __name__', '    return data.decode("utf-8-sig")\n\n\nif __name__', 'starter: as shipped the mark is skipped already')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-strict-decode.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
