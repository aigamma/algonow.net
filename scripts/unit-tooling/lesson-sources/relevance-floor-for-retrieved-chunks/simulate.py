"""Simulated questions against an index of 200 chunks, to measure what a floor does."""
import random, sys
sys.path.insert(0, '.')
from solution import top_k, top_k_shipped

INDEX = 200


def clipped(value):
    return max(0.0, min(1.0, round(value, 3)))


def simulated_questions(seed=4801, count=5000, covered=0.7):
    """Questions against an index of 200 chunks. About seven in ten are
    covered by the help center: one to three chunks are about them, and are
    scored like relevant chunks. The others have no such chunk. Every other
    chunk is scored like noise."""
    rng = random.Random(seed)
    questions = []
    for number in range(count):
        relevant = set()
        if rng.random() < covered:
            relevant = set(rng.sample(range(INDEX), rng.randint(1, 3)))
        scores = {}
        for chunk in range(INDEX):
            if chunk in relevant:
                scores[f"c{chunk:03d}"] = clipped(rng.gauss(0.62, 0.13))
            else:
                scores[f"c{chunk:03d}"] = clipped(rng.gauss(0.18, 0.07))
        questions.append({"id": f"q{number:04d}", "scores": scores, "relevant": {f"c{chunk:03d}" for chunk in relevant}})
    return questions


if __name__ == "__main__":
    questions = simulated_questions()
    K = 3
    covered = [q for q in questions if q["relevant"]]
    uncovered = [q for q in questions if not q["relevant"]]
    print('questions', len(questions), 'covered', len(covered), 'not covered', len(uncovered), 'relevant chunks', sum(len(q["relevant"]) for q in covered))
    best_noise = [max(s for c, s in q["scores"].items() if c not in q["relevant"]) for q in questions]
    print('best noise chunk: mean', f"{sum(best_noise) / len(best_noise):.3f}", 'max', max(best_noise), 'share above 0.35', f"{sum(b >= 0.35 for b in best_noise) / len(best_noise):.1%}", 'above 0.45', f"{sum(b >= 0.45 for b in best_noise) / len(best_noise):.1%}")
    def report(name, pick):
        got = {q["id"]: [c for c, s in pick(q)] for q in questions}
        with_noise_only = sum(1 for q in uncovered if got[q["id"]])
        none_for_covered = sum(1 for q in covered if not any(c in q["relevant"] for c in got[q["id"]]))
        empty_covered = sum(1 for q in covered if not got[q["id"]])
        noise = sum(sum(1 for c in got[q["id"]] if c not in q["relevant"]) for q in questions)
        found = sum(sum(1 for c in got[q["id"]] if c in q["relevant"]) for q in covered)
        print(f"{name:<14} not covered, and context all the same: {with_noise_only:>4} of {len(uncovered)} ({with_noise_only / len(uncovered):.1%}) | covered without a relevant chunk: {none_for_covered:>4} ({none_for_covered / len(covered):.1%}), of which sent to a person {empty_covered} | relevant chunks found {found} | noise chunks handed over {noise} ({noise / len(questions):.2f} a question)")
    report('as shipped', lambda q: top_k_shipped(q["scores"], K))
    for floor in (0.25, 0.30, 0.35, 0.40, 0.45, 0.50, 0.55):
        report(f'floor {floor:.2f}', lambda q, floor=floor: top_k(q["scores"], K, floor))
    # the same floor on a small index
    print('--- an index of 20 chunks, noise scored the same way')
    rng = random.Random(4802)
    small = [max(clipped(rng.gauss(0.18, 0.07)) for _ in range(20)) for _ in range(5000)]
    print('best noise chunk of 20: mean', f"{sum(small) / len(small):.3f}", 'share above 0.35', f"{sum(b >= 0.35 for b in small) / len(small):.1%}")
