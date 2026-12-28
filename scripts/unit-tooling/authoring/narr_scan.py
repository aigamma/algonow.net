"""Scan one narration file: python narr_scan.py <file>. Written for the ear means
ASCII only, no digits, no symbols, no single letters as names, no hyphens."""
import re, sys, pathlib
text = pathlib.Path(sys.argv[1]).read_text(encoding='utf-8')
entries = re.findall(r"section: '(\w+)',\s*text:\s*'((?:[^'\\]|\\.)*)'", text)
print('entries', len(entries), [name for name, body in entries])
problems = 0
for name, body in entries:
    body = body.replace("\\'", "'")
    if not body.isascii():
        print(name, 'NOT ASCII', sorted({ch for ch in body if ord(ch) > 127})); problems += 1
    for pattern, what in ((r'\d', 'digit'), (r'[_<>=+*/%#@\\{}\[\]|~^`$&]', 'symbol'), (r'-', 'hyphen'), (r'\b(?![aAI]\b)[A-Za-z]\b', 'single letter'), (r'\bhttps?\b|www\.', 'url'), (r'\(|\)', 'parenthesis'), (r'\b(\w+) \1\b', 'doubled word')):
        found = sorted(set(m.group(0) for m in re.finditer(pattern, body)))
        if found:
            print(name, what, found[:12]); problems += 1
    print(name, len(body.split()), 'words')
print('total words', sum(len(body.split()) for name, body in entries), 'problems', problems)
