import pathlib, sys, time
root = pathlib.Path('repo/scenarios/mix-old-examples-into-the-new-fine-tuning-set/python').resolve()
sys.path.insert(0, str(root / 'src')); sys.path.insert(0, str(root / 'tests'))
import lesson_support
for seed in (15901, 15902):
    began = time.time()
    found = lesson_support.measured(seed)
    n = lesson_support.RUN["worlds"]; t = lesson_support.RUN["test"]
    print("seed", seed, round(time.time() - began, 1), "s")
    for name, row in found.items():
        print(f"  {name:<9} old {row['old']} ({row['old'] / n / t:.4f}) least {row['least old']}  new {row['new']} ({row['new'] / n / t:.4f})  word {row['word']} of {row['word of']} ({row['word'] / row['word of']:.4f})  examples a round {row['examples'] / n:.0f}  weight {row['weight'] / n:+.3f}")
