"""The trace that the animation must replay, derived from the lesson files:
the index as the job left it, for every question the match of every page as
shipped and with one model, what the rule says about the index, and what the
search of the practice variation uses part of the way through a change."""
from one_model import practice_answer, starter
from one_model.solution import EDITED, NOW, PAGES, QUESTIONS, as_built, as_shipped, by_the_rule, cosine, embed, embedded_again

DONE = starter.DONE


def pairs(ranked):
    return [[name, round(score, 6)] for score, name in ranked]


def derive_trace():
    index = as_built(PAGES, EDITED)
    whole, count = embedded_again(index, NOW)
    try:
        by_the_rule(index, QUESTIONS[0][0], NOW)
        refusal = None
    except ValueError as problem:
        refusal = str(problem)
    questions, found = [], {"shipped": 0, "ruled": 0}
    for question, page in QUESTIONS:
        shipped, ruled = as_shipped(index, question), by_the_rule(whole, question, NOW)
        found["shipped"] += shipped[0][1] == page
        found["ruled"] += ruled[0][1] == page
        questions.append({"question": question, "page": page, "shipped": pairs(shipped), "ruled": pairs(ruled)})
    trace = {"now": NOW, "pages": [[record["name"], record["model"]] for record in index], "questions": questions, "found": found, "refusal": refusal, "again": count,
             "same": round(cosine(embed(PAGES[0][1], "old"), embed(PAGES[0][1], "new")), 6), "practice": {"done": DONE}}
    names = [name for name, text in PAGES]
    for key, module in (("shipped", starter), ("answer", practice_answer)):
        part, model = module.found(module.built(module.PAGES, DONE), module.ORDER)
        end, last = module.found(module.built(module.PAGES, names), module.ORDER)
        trace["practice"][key] = {"part": {"model": model, "found": part}, "whole": {"model": last, "found": end}}
    return trace
