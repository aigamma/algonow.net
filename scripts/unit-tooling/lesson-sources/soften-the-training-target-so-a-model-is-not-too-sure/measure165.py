"""Print what the seeded classifier of lesson 165 gives. Run from the lesson's python directory with PYTHONPATH=src;tests."""
import sys, time
import lesson_support as S
start = time.time()
out = S.measured(S.RUN["seed"], int(sys.argv[1]) if len(sys.argv) > 1 else S.RUN["runs"])
for name, (right, sure, gap, loss) in out.items():
    print(f"  {str(name):<24} right {right:.3f}  sure {sure:.3f}  over {sure - right:+.3f}  gap by bins {gap:.3f}  loss {loss:.3f}")
print(round(time.time() - start, 1), "s")
start = time.time()
print(S.practice_measured(S.RUN["seed"] + 7, int(sys.argv[1]) if len(sys.argv) > 1 else S.RUN["runs"]))
print(round(time.time() - start, 1), "s")
