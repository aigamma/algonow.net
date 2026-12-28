"""The trace that the animation must replay, derived from the lesson files:
the answers of the teacher with the label that each row gets, and for the
student that was trained without the rows that the teacher could not place
and for the one that was trained with them, how many rows each label has,
what it says for each ticket, and its scores; then both versions of the
practice variation. And, for the port of the functions that the animation
runs on, what Python gives for other answers and other tickets."""
from lesson_support import QUEUES, RUN, world
from other_class import practice_answer, solution, starter

# Answers made by hand: the name of a queue in many forms, and answers that are no queue.
BY_HAND = ["billing", "shipping", "Billing", "BILLING", " billing", "billing ", "billing.", "Billing.", "billing\n", "\tShipping.\n", ". billing", "billing..", " .shipping. ", "billing or shipping", "not billing", "billings", "bill", "", " ", ".",
           "none", "N/A", "other", "Other", "OTHER.", "none of these", "not sure", "billing\u00a0", "\u2003shipping", "billing\u200b", "SHIPPING\x1f", "shipping!", "ship ping", "account", "  billing \n\t"]


def nine(value):
    """A number kept to nine digits."""
    return float(f"{value:.9g}")


def told(module, rows):
    """What the picture shows of one student."""
    model = module.trained(rows)
    return {"rows": len(rows), "seen": model[0], "says": [module.label_of(model, text) for text in module.TICKETS],
            "scores": [{label: nine(score) for label, score in module.scores(model, text).items()} for text in module.TICKETS]}


def derive_trace():
    kept = [(text, answer) for text, answer in solution.ANSWERS if answer in solution.QUEUES]
    rows = [(text, solution.placed(answer)) for text, answer in solution.ANSWERS]
    practice = {"answers": [list(pair) for pair in starter.ANSWERS]}
    for name, module in (("shipped", starter), ("answer", practice_answer)):
        placed = [module.placed(answer) for text, answer in module.ANSWERS]
        practice[name] = {"placed": placed, **told(module, [(text, label) for (text, answer), label in zip(module.ANSWERS, placed)])}
    return {"queues": solution.QUEUES, "other": solution.OTHER, "answers": [[text, answer, solution.placed(answer)] for text, answer in solution.ANSWERS], "tickets": solution.TICKETS, "shipped": told(solution, kept), "rule": told(solution, rows),
            "practice": practice}


def derive_placing():
    """What Python gives, for the port to be held against: for answers made by hand and for answers of the seeded
    teacher the label of both versions of placed, and for a student that was trained on 300 seeded rows its counts
    and what it says, with its scores, for 60 seeded tickets."""
    train, serve, new = world(RUN["seed"])
    names = list(QUEUES)
    answers = BY_HAND + sorted({untidy for text, kind, answer, untidy in train})
    rows = [(text, solution.placed(answer, names)) for text, kind, answer, untidy in train[:300]]
    model = solution.trained(rows)
    tickets = [text for text, kind in serve[:50]] + list(new[:10]) + ["", "refund refund refund", "a word never seen"]
    return {"queues": names, "answers": [[answer, starter.placed(answer, names), practice_answer.placed(answer, names)] for answer in answers], "rows": [list(row) for row in rows], "seen": model[0],
            "counts": model[1], "tickets": [[text, solution.label_of(model, text), {label: nine(score) for label, score in solution.scores(model, text).items()}] for text in tickets]}
