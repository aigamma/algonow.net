"""usage: python lesson_static_checks.py <scenario dir> <narration file> <viz test file>
ASCII and line endings for every text file of a lesson, forbidden constructs in the three lesson files (by ast),
and lines over 100 characters in them."""
import ast, pathlib, sys
root, narration, viz_test = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2]), pathlib.Path(sys.argv[3])
bad = 0
files = [p for p in root.rglob('*') if p.is_file() and '__pycache__' not in p.parts] + [narration, viz_test]
for path in files:
    data = path.read_bytes()
    if b'\r' in data:
        bad += 1; print('CR in', path)
    try:
        data.decode('ascii')
    except UnicodeDecodeError as problem:
        bad += 1; print('not ASCII:', path, problem)
FORBIDDEN = (ast.ClassDef, ast.Lambda, ast.ListComp, ast.SetComp, ast.DictComp, ast.GeneratorExp)
lesson = sorted((root / 'python' / 'src').rglob('*.py'))
for path in lesson:
    text = path.read_text(encoding='ascii')
    tree = ast.parse(text)
    for node in ast.walk(tree):
        if isinstance(node, FORBIDDEN):
            bad += 1; print('forbidden construct', type(node).__name__, 'in', path.name, 'line', node.lineno)
        if isinstance(node, (ast.Import, ast.ImportFrom)):
            names = [alias.name for alias in node.names] + ([node.module] if isinstance(node, ast.ImportFrom) else [])
            if 're' in names:
                bad += 1; print('regular expressions in', path.name)
    for number, line in enumerate(text.split('\n'), 1):
        if len(line) > 100:
            bad += 1; print('long line', path.name, number, len(line))
print(len(files), 'files,', len(lesson), 'lesson files; problems', bad)
sys.exit(1 if bad else 0)
