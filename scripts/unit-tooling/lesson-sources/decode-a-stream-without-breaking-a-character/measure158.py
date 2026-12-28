import pathlib, sys, codecs, random
root = pathlib.Path('repo/scenarios/decode-a-stream-without-breaking-a-character/python').resolve()
sys.path.insert(0, str(root / 'src')); sys.path.insert(0, str(root / 'tests'))
import lesson_support
from lesson_support import KINDS, inside, measured, world
from stream_decode import solution, practice_answer, starter
for seed in (15801, 15802):
    found = measured(seed)
    print("seed", seed)
    for kind, row in found.items():
        print("  ", kind, row)
    print("   all", {key: sum(row[key] for row in found.values()) for key in ("replies", "characters", "bytes", "reads", "cuts inside", "damaged", "marks", "whole", "kept reads")})
    raised = {kind: 0 for kind in KINDS}
    early = {kind: [0, 0] for kind in KINDS}
    by_hand = {kind: 0 for kind in KINDS}
    bad = {kind: [0, 0, 0] for kind in KINDS}
    rng = random.Random(seed + 7)
    for kind, text, data, cuts in world(seed):
        reads = solution.reads_of(data, list(cuts))
        try:
            for read in reads:
                read.decode("utf-8")
        except UnicodeDecodeError:
            raised[kind] += 1
        for cut in cuts:
            if inside(data, cut):
                after = 0
                while cut + after < len(data) and 0x80 <= data[cut + after] <= 0xBF:
                    after += 1
                by_hand[kind] += 1 + after
        stop = rng.randrange(1, len(data))
        part = solution.reads_of(data[:stop], [cut for cut in cuts if cut < stop])
        try:
            solution.decoded_in_step(part)
            seen = False
        except UnicodeDecodeError:
            seen = True
        early[kind][0] += inside(data, stop)
        early[kind][1] += seen
        # one byte that is no UTF-8, put between two characters
        place = rng.randrange(0, len(text) + 1)
        broken = text[:place].encode("utf-8") + b"\xff" + text[place:].encode("utf-8")
        where = len(text[:place].encode("utf-8"))
        stream = solution.reads_of(broken, [cut + (cut > where) for cut in cuts])
        got = practice_answer.relayed(stream)
        bad[kind][0] += "".join(got) == text[:place] + "\ufffd" + text[place:]
        bad[kind][1] += len(got) == len(stream) + 1
        try:
            starter.relayed(stream)
        except UnicodeDecodeError:
            bad[kind][2] += 1
    print("   strict alone raises:", raised, "| marks by hand:", by_hand, "| stopped early: inside, seen:", early, "| bad byte: answer right, shape right, starter raises:", bad)
    small = measured(seed, 1, 8)
    print("   reads of 1 to 8 bytes:", {kind: (row["reads"], row["cuts inside"], row["damaged"], row["marks"], row["whole"], row["most kept"]) for kind, row in small.items()})
