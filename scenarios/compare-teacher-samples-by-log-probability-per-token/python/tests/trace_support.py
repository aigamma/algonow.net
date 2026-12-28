"""The trace that the animation must replay, derived from the lesson files:
for every sample its tokens, its total and its log probability per token,
which sample each way keeps, and what both versions of the practice
variation keep."""
import math

from per_token import practice_answer, solution, starter


def nine(value):
    """A number kept to nine digits: a sum of the same numbers differs in its last digits from one language to another."""
    return float(f"{value:.9g}")


def derive_trace():
    tickets = [list(samples) for samples in solution.TICKETS]
    shipped = solution.kept(tickets, solution.total)
    ruled = solution.kept(tickets, solution.per_token)
    told = []
    for samples, first, second in zip(tickets, shipped, ruled, strict=True):
        told.append({"samples": [{"text": sample[0], "logprobs": list(sample[1]), "tokens": solution.tokens(sample), "total": nine(solution.total(sample)), "each": nine(solution.per_token(sample)), "short": solution.tokens(sample) < starter.LEAST} for sample in samples],
                     "shipped": samples.index(first), "rule": samples.index(second)})

    def practice(module):
        picks = []
        for samples in module.TICKETS:
            pool = module.long_enough(list(samples), module.LEAST)
            pick = max(pool, key=module.per_token)
            picks.append({"text": pick[0], "tokens": module.tokens(pick), "each": nine(module.per_token(pick))})
        return picks

    return {"tickets": told,
            "shipped": {"shortest": solution.shortest_kept(tickets, shipped), "tokens": [solution.tokens(pick) for pick in shipped]},
            "rule": {"shortest": solution.shortest_kept(tickets, ruled), "tokens": [solution.tokens(pick) for pick in ruled], "probability": nine(math.exp(solution.per_token(ruled[0])))},
            "practice": {"least": starter.LEAST, "shipped": practice(starter), "answer": practice(practice_answer)}}
