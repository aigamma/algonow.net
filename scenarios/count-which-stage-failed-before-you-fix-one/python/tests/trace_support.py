"""The trace of the animation, derived from the real functions. The tests
pin it, and make_fixtures writes it to expected-trace.json."""
from stage_split import practice_answer
from stage_split.solution import LOG, as_shipped, by_the_rule, ceilings, stage, table


def derive_trace():
    """Everything the animation shows: for every question the chunk with
    the answer, the retrieved chunks, the grade, whether the passage was
    retrieved, and the stage that failed; the number as shipped; the wrong
    answers by stage; the four counts; what a perfect version of each stage
    could reach; and the steps of the practice variation."""
    right, total = as_shipped(LOG)
    counts = table(LOG)
    retriever, generator = ceilings(counts)
    rows = [{"name": name, "gold": gold, "retrieved": list(retrieved), "graded": graded, "found": gold in retrieved, "stage": stage(gold, retrieved, graded)} for name, gold, retrieved, graded in LOG]
    steps = [practice_answer.stage(gold, candidates, retrieved, graded) for name, gold, candidates, retrieved, graded in practice_answer.LOG]
    return {"rows": rows, "right": right, "total": total, "failed": by_the_rule(LOG),
            "counts": {"foundRight": counts[(True, True)], "foundWrong": counts[(True, False)], "missedRight": counts[(False, True)], "missedWrong": counts[(False, False)]},
            "ceilings": {"now": round(right / total, 6), "retriever": round(retriever, 6), "generator": round(generator, 6)},
            "practice": {"steps": steps, "candidates": steps.count("candidates"), "cut": steps.count("cut"), "generator": steps.count("generator")}}
