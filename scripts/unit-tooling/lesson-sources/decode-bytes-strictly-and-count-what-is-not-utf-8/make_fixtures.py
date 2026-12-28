"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, subprocess, sys
root = pathlib.Path('scenarios/decode-bytes-strictly-and-count-what-is-not-utf-8/python').resolve()
sys.path.insert(0, str(root / 'src'))
sys.path.insert(0, str(root / 'tests'))
fixtures = root / 'fixtures'
fixtures.mkdir(exist_ok=True)
from strict_decode.solution import ENCODINGS, RECORDS
from strict_decode import practice_answer
for name, target in (('solution.py', 'expected-output.txt'), ('practice_answer.py', 'expected-practice-output.txt')):
    out = subprocess.run([sys.executable, '-I', '-S', str(root / 'src' / 'strict_decode' / name)], capture_output=True, text=True, timeout=60)
    assert out.returncode == 0 and out.stderr == '', out.stderr
    (fixtures / target).write_bytes(out.stdout.replace('\r\n', '\n').encode('utf-8'))
import test_lesson
data = {"records": [record.hex() for record in RECORDS], "encodings": list(ENCODINGS), "probes": [probe.hex() for probe in test_lesson.probes()],
        "practice": {"records": [record.hex() for record in practice_answer.RECORDS], "known": sorted(practice_answer.KNOWN)}}
(fixtures / 'records.json').write_bytes((json.dumps(data, indent=1) + '\n').encode('utf-8'))
trace = test_lesson.derive_trace()
(fixtures / 'expected-trace.json').write_bytes((json.dumps(trace, indent=1) + '\n').encode('utf-8'))
print('fixtures written:', sorted(p.name for p in fixtures.iterdir()))
