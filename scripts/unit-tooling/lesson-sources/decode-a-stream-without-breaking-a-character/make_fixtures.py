"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import codecs, json, pathlib, random, subprocess, sys
root = pathlib.Path('scenarios/decode-a-stream-without-breaking-a-character/python').resolve()
sys.path.insert(0, str(root / 'src'))
sys.path.insert(0, str(root / 'tests'))
fixtures = root / 'fixtures'
fixtures.mkdir(exist_ok=True)
from stream_decode import solution, starter
for name, target in (('solution.py', 'expected-output.txt'), ('practice_answer.py', 'expected-practice-output.txt')):
    out = subprocess.run([sys.executable, '-I', '-S', str(root / 'src' / 'stream_decode' / name)], capture_output=True, text=True, timeout=60)
    assert out.returncode == 0 and out.stderr == '', out.stderr
    (fixtures / target).write_bytes(out.stdout.replace('\r\n', '\n').encode('utf-8'))
import trace_support
import lesson_support
data = {"reply": solution.REPLY, "cuts": list(solution.CUTS), "early": trace_support.EARLY, "practice": {name: [list(read) for read in stream] for name, stream in starter.STREAMS.items()}}
(fixtures / 'stream.json').write_bytes((json.dumps(data) + '\n').encode('utf-8'))
# Streams of bytes with what Python makes of them, for the port of the figure: seeded replies cut at seeded places,
# half of them with one or two bytes changed to any byte, so that there are bytes that are no UTF-8. For each stream:
# every read decoded alone with a mark for what cannot be read, the stream decoded in step, and the stream decoded in
# step with a mark for what cannot be read and a last text for the end of the stream.
rng = random.Random(15809)
cases = []
replies = lesson_support.world()
for number in range(240):
    kind, text, raw, cuts = replies[rng.randrange(len(replies))]
    begin = rng.randrange(0, max(1, len(raw) - 40))
    raw = bytearray(raw[begin:begin + rng.randint(1, 40)])
    if number % 2:
        for _ in range(rng.randint(1, 2)):
            raw[rng.randrange(len(raw))] = rng.randrange(256)
    raw = bytes(raw)
    places = sorted(rng.sample(range(1, len(raw)), min(len(raw) - 1, rng.randint(0, 4))))
    reads = solution.reads_of(raw, places)
    strict = codecs.getincrementaldecoder("utf-8")()
    try:
        in_step = [strict.decode(read) for read in reads]
        strict.decode(b"", final=True)
    except UnicodeDecodeError as error:
        in_step = f"UnicodeDecodeError: {error.reason}"
    replacing = codecs.getincrementaldecoder("utf-8")(errors="replace")
    relayed = [replacing.decode(read) for read in reads] + [replacing.decode(b"", final=True)]
    cases.append({"reads": [list(read) for read in reads], "alone": [read.decode("utf-8", errors="replace") for read in reads], "step": in_step, "relayed": relayed})
(fixtures / 'decoding.json').write_bytes((json.dumps(cases) + '\n').encode('utf-8'))
trace = trace_support.derive_trace()
(fixtures / 'expected-trace.json').write_bytes((json.dumps(trace, indent=1) + '\n').encode('utf-8'))
print('fixtures written:', sorted(p.name for p in fixtures.iterdir()), len(cases), 'streams;', sum(1 for case in cases if isinstance(case["step"], str)), 'raise in step;', sum(1 for case in cases if any("\ufffd" in text for text in case["alone"])), 'have a mark alone')
