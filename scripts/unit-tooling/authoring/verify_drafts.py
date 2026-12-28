"""Run the Python suite of every draft scenario in the repository, one after another, with warnings as errors.

usage: python verify_drafts.py <repo dir> <file with one slug a line>
Prints one line for each scenario and a total; exits 1 if any suite fails."""
import os, pathlib, re, subprocess, sys, time

repo = pathlib.Path(sys.argv[1])
slugs = [line.strip() for line in pathlib.Path(sys.argv[2]).read_text(encoding='utf-8').splitlines() if line.strip()]
failed, total_tests, started = [], 0, time.time()
for slug in slugs:
    folder = repo / 'scenarios' / slug / 'python'
    env = dict(os.environ, PYTHONPATH=os.pathsep.join(['src', 'tests']), PYTHONDONTWRITEBYTECODE='1')
    began = time.time()
    try:
        result = subprocess.run([sys.executable, '-W', 'error', '-m', 'unittest', 'discover', '-s', 'tests', '-p', 'test_*.py'], cwd=folder, env=env, capture_output=True, text=True, timeout=600)
    except subprocess.TimeoutExpired:
        failed.append(slug)
        print(f'HUNG    {slug}', flush=True)
        continue
    ran = re.search(r'Ran (\d+) tests? in', result.stderr)
    count = int(ran.group(1)) if ran else 0
    total_tests += count
    good = result.returncode == 0 and result.stderr.strip().endswith('OK') and count > 0
    if not good:
        failed.append(slug)
    print(f'{"OK     " if good else "FAILED "} {slug}: {count} tests, {time.time() - began:.1f} s' + ('' if good else ' | ' + result.stderr.strip().splitlines()[-1][:160]), flush=True)
print(f'{len(slugs) - len(failed)} of {len(slugs)} suites OK, {total_tests} tests, {len(failed)} failed, {time.time() - started:.0f} s' + (': ' + ', '.join(failed) if failed else ''))
sys.exit(1 if failed else 0)
