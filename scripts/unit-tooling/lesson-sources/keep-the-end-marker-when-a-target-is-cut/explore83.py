import sys, time, random, statistics
sys.path.insert(0, 'repo/scenarios/keep-the-end-marker-when-a-target-is-cut/python/src')
sys.path.insert(0, 'repo/scenarios/keep-the-end-marker-when-a-target-is-cut/python/tests')
from lesson_support import RUN, replies, student, write, target_another_way, sentence_cut_another_way
from end_marker.solution import END, LIMIT, REPLIES, target, target_shipped, ends, is_cut
from end_marker import practice_answer
t = time.time()
for r in REPLIES:
    assert target(r, LIMIT) == target_another_way(r, LIMIT, END)
    assert practice_answer.target(r, LIMIT) == sentence_cut_another_way(r, LIMIT, END), (r, practice_answer.target(r, LIMIT), sentence_cut_another_way(r, LIMIT, END))
rs = replies()
L = RUN["limit"]
lengths = [len(r.split()) for r in rs]
print('replies', len(rs), 'mean words', round(statistics.mean(lengths), 1), 'longest', max(lengths), 'longer than the room', sum(1 for n in lengths if n > L - 1))
bad = sum(1 for r in rs if target(r, L) != target_another_way(r, L, END)) + sum(1 for r in rs if practice_answer.target(r, L) != sentence_cut_another_way(r, L, END))
print('oracle disagreements', bad)
ways = {'as shipped': [target_shipped(r, L) for r in rs], 'cut first, then end': [target(r, L) for r in rs], 'at a sentence end': [practice_answer.target(r, L) for r in rs]}
for name, targets in ways.items():
    with_end = sum(1 for tk in targets if ends(tk))
    whole = sum(1 for tk in targets if (tk[-2] if ends(tk) else tk[-1])[-1] in ".?")
    words = sum(len(tk) - (1 if ends(tk) else 0) for tk in targets)
    model = student(targets)
    rng = random.Random(RUN["seed"] + 1)
    written = [write(model, rng, RUN["cap"], END) for _ in range(RUN["written"])]
    reach = sum(1 for w in written if w and w[-1] == END)
    capped = sum(1 for w in written if len(w) == RUN["cap"] and w[-1] != END)
    dead = sum(1 for w in written if w[-1] != END and len(w) < RUN["cap"])
    whole_w = sum(1 for w in written if w[-1] == END and len(w) > 1 and w[-2][-1] in ".?")
    mean_len = statistics.mean(len(w) for w in written)
    print(f"{name:<22} targets with the marker {with_end:5d} | targets that end a sentence {whole:5d} | words kept {words:6d} || student: reaches the marker {reach:4d} of {len(written)}, hits the cap {capped:4d}, dead end {dead}, stops at a sentence end {whole_w:4d}, mean length {mean_len:5.1f}")
print('seconds', round(time.time() - t, 1))
