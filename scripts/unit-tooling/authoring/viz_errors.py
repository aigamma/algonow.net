"""Deliberate errors in a lesson's figure model: each must make the figure test fail.

usage: python viz_errors.py <repo dir> <slug> <model file under visuals/> <errors .py file>
The errors file defines ERRORS = [(old, new, what), ...]; every old text must occur exactly once in the model.
The model is restored from a copy after every error and compared with it byte for byte at the end."""
import pathlib, runpy, shutil, subprocess, sys

repo, slug, model_name, errors_file = pathlib.Path(sys.argv[1]), sys.argv[2], sys.argv[3], sys.argv[4]
model = repo / 'scenarios' / slug / 'visuals' / model_name
backup = model.with_suffix(model.suffix + '.bak')
test = f'tests/{slug}-viz.test.mjs'
errors = runpy.run_path(errors_file)['ERRORS']
original = model.read_bytes()
shutil.copyfile(model, backup)
text = original.decode('utf-8')

def run():
    # The output of node is UTF-8, whatever the encoding of this console is: read it as that, and let a byte that
    # does not fit become a mark, since only the lines that begin with "not ok" are looked at.
    return subprocess.run(['node', '--test', test], cwd=repo, capture_output=True, encoding='utf-8', errors='replace', timeout=60)

base = run()
assert base.returncode == 0, 'the figure test must pass before any error is put in\n' + base.stdout[-2000:]
caught = missed = 0
try:
    for old, new, what in errors:
        assert text.count(old) == 1, (what, text.count(old))
        assert old != new, what
        model.write_bytes(text.replace(old, new).encode('utf-8'))
        try:
            result = run()
        except subprocess.TimeoutExpired:
            # A figure that never returns on wrong data is a fault of the model itself, and not a catch of the test.
            missed += 1
            print(f'HUNG    {what}')
            continue
        failed = [line.strip() for line in result.stdout.splitlines() if line.startswith('not ok')]
        if result.returncode != 0 and failed:
            caught += 1
            print(f'CAUGHT  {what}  ({len(failed)} failing)')
        else:
            missed += 1
            print(f'MISSED  {what}')
finally:
    model.write_bytes(original)
after = run()
same = model.read_bytes() == backup.read_bytes()
backup.unlink()
print(f'{caught} of {len(errors)} errors caught, {missed} missed; model restored byte for byte: {same}; test afterwards: {"OK" if after.returncode == 0 else "FAILS"}')
sys.exit(0 if missed == 0 and same and after.returncode == 0 else 1)
