"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, subprocess, sys
root = pathlib.Path('scenarios/read-a-misspelled-query-word-as-the-closest-index-word/python').resolve()
sys.path.insert(0, str(root / 'src'))
sys.path.insert(0, str(root / 'tests'))
fixtures = root / 'fixtures'
fixtures.mkdir(exist_ok=True)
from closest_word import solution, starter
for name, target in (('solution.py', 'expected-output.txt'), ('practice_answer.py', 'expected-practice-output.txt')):
    out = subprocess.run([sys.executable, '-I', '-S', str(root / 'src' / 'closest_word' / name)], capture_output=True, text=True, timeout=60)
    assert out.returncode == 0 and out.stderr == '', out.stderr
    (fixtures / target).write_bytes(out.stdout.replace('\r\n', '\n').encode('utf-8'))
import trace_support
import lesson_support
import random
import difflib
# Pairs of words with how close difflib finds them, for the port of the figure: the words of the seeded searches
# with a slip, each against the word that was meant and against two other words of the index.
rng = random.Random(15609)
pages, index, slips, strangers = lesson_support.world()
vocabulary = sorted(index)
pairs = []
for typed, other, word in slips[:60]:
    for against in (word, rng.choice(vocabulary), rng.choice(vocabulary)):
        pairs.append([typed, against, difflib.SequenceMatcher(None, against, typed).ratio()])
data = {"pages": dict(solution.PAGES), "searches": list(solution.SEARCHES), "bar": solution.BAR, "low": trace_support.LOW,
        "practice": {"pages": dict(starter.PAGES), "word": "erport", "bar": starter.BAR}}
(fixtures / 'searches.json').write_bytes((json.dumps(data) + '\n').encode('utf-8'))
(fixtures / 'closeness.json').write_bytes((json.dumps(pairs) + '\n').encode('utf-8'))
trace = trace_support.derive_trace()
(fixtures / 'expected-trace.json').write_bytes((json.dumps(trace, indent=1) + '\n').encode('utf-8'))
print('fixtures written:', sorted(p.name for p in fixtures.iterdir()), len(pairs), 'pairs')
