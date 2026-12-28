"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/normalize-text-before-using-it-as-a-key/python/src/text_keys')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
K = '    return text.strip().lower()\n'
add(S, K, '    return text.lower()\n', 'as shipped: outer spaces are kept')
add(S, K, '    return text.strip()\n', 'as shipped: capitals are kept')
add(S, K, '    return text.strip().casefold()\n', 'as shipped: the case is folded, so that a sharp s is ss')
add(S, K, '    return " ".join(text.split()).lower()\n', 'as shipped: spaces are squeezed')
add(S, K, '    return unicodedata.normalize("NFC", text).strip().lower()\n', 'as shipped: accents are joined to their letters')
F = '    return unicodedata.normalize("NFKC", text)\n\n\ndef fold_case('
add(S, F, F.replace('"NFKC"', '"NFC"'), 'one_form: other shapes of a character are kept')
add(S, F, F.replace('"NFKC"', '"NFKD"'), 'one_form: every letter is taken apart from its accent')
add(S, F, F.replace('unicodedata.normalize("NFKC", text)', 'text'), 'one_form: the text comes back as it came')
add(S, F, F.replace('unicodedata.normalize("NFKC", text)', 'unicodedata.normalize("NFKC", text).strip()'), 'one_form: outer spaces are removed as well')
C = '    return unicodedata.normalize("NFKC", text.casefold())\n'
add(S, C, '    return text.casefold()\n', 'fold_case: the form is not applied once more')
add(S, C, '    return unicodedata.normalize("NFKC", text.lower())\n', 'fold_case: lower in place of casefold')
add(S, C, '    return unicodedata.normalize("NFKC", text.upper())\n', 'fold_case: capitals in place of folded case')
add(S, C, '    return unicodedata.normalize("NFKD", text.casefold())\n', 'fold_case: the text is left in pieces')
add(S, C, '    return unicodedata.normalize("NFKC", text).casefold()\n', 'fold_case: the form is applied before the folding and not after')
Q = '    return " ".join(text.split())\n'
add(S, Q, '    return text.strip()\n', 'squeeze: only the outer spaces')
add(S, Q, '    return "".join(text.split())\n', 'squeeze: no space is left between words')
add(S, Q, '    return " ".join(text.split(" "))\n', 'squeeze: split at single spaces, which keeps the empty pieces')
add(S, Q, '    return " ".join(text.split()[:2])\n', 'squeeze: only two words are kept')
Y = '    return squeeze(fold_case(one_form(text)))\n\n\ndef group('
add(S, Y, Y.replace('squeeze(fold_case(one_form(text)))', 'squeeze(fold_case(text))'), 'key: the first step is left out')
add(S, Y, Y.replace('squeeze(fold_case(one_form(text)))', 'squeeze(one_form(text))'), 'key: the case is not folded')
add(S, Y, Y.replace('squeeze(fold_case(one_form(text)))', 'fold_case(one_form(text))'), 'key: spaces are not squeezed')
add(S, Y, Y.replace('squeeze(fold_case(one_form(text)))', 'one_form(fold_case(squeeze(text)))'), 'key: the steps in the opposite order')
G = '    groups = {}\n    for record_id, name in records:\n        groups.setdefault(make_key(name), []).append(record_id)\n    return groups\n'
add(S, G, G.replace('groups.setdefault(make_key(name), []).append(record_id)', 'groups.setdefault(name, []).append(record_id)'), 'group: the name itself is the key')
add(S, G, G.replace('.append(record_id)', '.append(name)'), 'group: the names are kept and not the ids')
add(S, G, G.replace('groups.setdefault(make_key(name), []).append(record_id)', 'groups[make_key(name)] = [record_id]'), 'group: a later record takes the place of the earlier ones')
add(S, G, G.replace('groups.setdefault(make_key(name), []).append(record_id)', 'groups.setdefault(make_key(name), []).insert(0, record_id)'), 'group: the ids in the opposite order')
add(S, G, G.replace('make_key(name)', 'make_key(record_id)'), 'group: the key is made from the id')
add(S, '    shipped = group(RECORDS, key_shipped)\n', '    shipped = group(RECORDS, key)\n', 'the output counts the shipped customers with the rule')
add(S, '    customers = group(RECORDS, key)\n', '    customers = group(RECORDS, key_shipped)\n', 'the output counts the customers with what shipped')
add(S, '{ascii(key_shipped(name)):<26}{ascii(key(name))}', '{ascii(key(name)):<26}{ascii(key_shipped(name))}', 'the output swaps the two keys')
add(S, '{record_id:<5}{ascii(name):<26}', '{record_id:<5}{name:<26}', 'the output prints the names as they are and not as ascii shows them')
add(S, "{' '.join(ids)}", "{len(ids)}", 'the output gives the number of ids and not the ids')
add(S, '    ("c05", "Zo\\u00eb\\u00a0Lambert"),', '    ("c05", "Zo\\u00eb Lambert"),', 'the no-break space of the input is a plain space')
add(S, '    ("c12", "max berg "),', '    ("c12", "max  berg "),', 'another spelling in the input')

A = 'practice_answer.py'
V = '    for mark in INVISIBLE:\n        text = text.replace(mark, "")\n    return text\n# --- answer ends ---'
add(A, V, V.replace('text.replace(mark, "")', 'text.replace(mark, " ")'), 'answer: a mark becomes a space')
add(A, V, V.replace('text.replace(mark, "")', 'text.replace(mark, "", 1)'), 'answer: only the first occurrence of a mark is removed')
add(A, V, V.replace('for mark in INVISIBLE:', 'for mark in INVISIBLE[:2]:'), 'answer: the last mark of the list is not looked for')
add(A, V, V.replace('for mark in INVISIBLE:', 'for mark in INVISIBLE[1:]:'), 'answer: the first mark of the list is not looked for')
add(A, V, V.replace('        text = text.replace(mark, "")\n', '        text = text.strip(mark)\n'), 'answer: marks are removed at the ends only')
add(A, V, V.replace('    for mark in INVISIBLE:\n        text = text.replace(mark, "")\n    return text\n', '    for mark in INVISIBLE:\n        text = text.replace(mark, "")\n    return text.strip()\n'), 'answer: outer spaces are removed as well')
KP = '    return squeeze(fold_case(one_form(visible(text))))\n'
add(A, KP, '    return visible(squeeze(fold_case(one_form(text))))\n', 'answer: the marks are removed last')
add(A, KP, '    return squeeze(fold_case(visible(one_form(text))))\n', 'answer: the marks are removed after the first step')
add(A, KP, '    return squeeze(fold_case(one_form(text)))\n', 'answer: the key does not call visible')
add(A, '    before = group(records, worked_key)\n', '    before = group(records, key)\n', 'answer: the output counts both times with the change')
add(A, '    records = RECORDS + MORE\n', '    records = RECORDS\n', 'answer: the three new conversations are left out')
add(A, 'INVISIBLE = ["\\ufeff", "\\u200b", "\\u00ad"]', 'INVISIBLE = ["\\ufeff", "\\u200b", "\\u00ad", "\\u200d"]', 'answer: a joiner that some scripts need is removed as well')
add(A, '    ("c14", "Zo\\u00eb\\u200b Lambert"),', '    ("c14", "Zo\\u00eb Lambert"),', 'answer: one of the new names has no mark')

R2 = 'starter.py'
add(R2, '    if got != "Max":\n', '    if got == "Max":\n', 'starter: the first check is turned around')
add(R2, '    if got != "Max Berg":\n', '    if got == "Max Berg":\n', 'starter: the second check is turned around')
add(R2, '    if got != "Griffin Shaw":\n', '    if got == "Griffin Shaw":\n', 'starter: the third check is turned around')
add(R2, '    if got != "Jos\\u00e9 Pe\\u00f1a":\n', '    if got == "Jos\\u00e9 Pe\\u00f1a":\n', 'starter: the last check is turned around')
add(R2, '    got = visible("Max\\u200b Berg")\n', '    got = visible("\\u200bMax Berg")\n', 'starter: the second check has its mark at the start')
add(R2, '    got = visible("Grif\\u00adfin\\u00ad Shaw")\n', '    got = visible("Grif\\u00adfin Shaw")\n', 'starter: the third check has its mark once')
add(R2, '    got = visible("Jos\\u00e9 Pe\\u00f1a")\n', '    got = visible("Jose Pena")\n', 'starter: the last check has plain letters only')
add(R2, "so that 'Max' is left; got {ascii(got)}\")\n        sys.exit(1)\n", "so that 'Max' is left; got {ascii(got)}\")\n        sys.exit(0)\n", 'starter: the first check reports and exits with zero')
add(R2, 'and not only at its ends; got {ascii(got)}")\n        sys.exit(1)\n', 'and not only at its ends; got {ascii(got)}")\n', 'starter: the second check reports and goes on')
add(R2, 'and not only the first; got {ascii(got)}")\n        sys.exit(1)\n', 'and not only the first; got {ascii(got)}")\n', 'starter: the third check reports and goes on')
add(R2, 'letters with accents and spaces stay; got {ascii(got)}")\n        sys.exit(1)\n', 'letters with accents and spaces stay; got {ascii(got)}")\n', 'starter: the last check reports and goes on')
add(R2, 'so that \'Max\' is left; got {ascii(got)}")', 'so that \'Max\' is left; got {got}")', 'starter: the first check prints what it got as it is')
add(R2, 'As shipped the text comes back as it came."""\n    return text\n', 'As shipped the text comes back as it came."""\n    return text.strip()\n', 'starter: as shipped the outer spaces are removed')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-text-keys.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
