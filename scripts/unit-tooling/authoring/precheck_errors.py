import pathlib, runpy, sys
errors = runpy.run_path(sys.argv[1])['ERRORS']
text = pathlib.Path(sys.argv[2]).read_text(encoding='utf-8')
bad = 0
names, results = {}, {}
for old, new, what in errors:
    if text.count(old) != 1:
        bad += 1; print('COUNT', text.count(old), what, '|', old[:110])
    if old == new:
        bad += 1; print('SAME', what)
    if what in names:
        bad += 1; print('NAME TWICE', what)
    names[what] = 1
    result = text.replace(old, new)
    if result in results:
        bad += 1; print('SAME RESULT', what, '==', results[result])
    results[result] = what
print(len(errors), 'entries;', bad, 'problems')
