"""The trace of the animation, derived from the real functions. The tests
pin it, and make_fixtures writes it to expected-trace.json."""
from end_token import practice_answer, starter
from end_token.solution import ANSWERS, END, LIMIT, as_shipped, by_the_rule, check, learn, reply


def firsts_of(rows):
    """The first tokens of the rows, each once, in the order of the rows."""
    seen = []
    for row in rows:
        if row[0] not in seen:
            seen.append(row[0])
    return seen


def derive_trace():
    """Everything the animation shows: the training rows as shipped, what
    follows a period in them each way, why the check refuses what shipped,
    a reply for every first token each way, how many of them stop, and
    the reply of the practice variation each way."""
    shipped, ruled = as_shipped(ANSWERS), by_the_rule(ANSWERS)
    try:
        check(shipped)
        refused = None
    except ValueError as problem:
        refused = str(problem)
    replies = []
    for first in firsts_of(shipped):
        one, one_stops = reply(learn(shipped), first, LIMIT)
        other, other_stops = reply(learn(ruled), first, LIMIT)
        replies.append({"first": first, "shipped": one, "shippedStops": one_stops, "ruled": other, "ruledStops": other_stops})
    talk = {}
    for name, file in (("shipped", starter), ("answer", practice_answer)):
        rows = [file.row_of(talk_) for talk_ in file.TALKS]
        tokens, stops = file.reply(file.learn(rows), "assistant:", file.LIMIT)
        talk[name] = {"reply": tokens, "stops": stops, "after": [[token, count] for token, count in file.learn(rows)["."].items()], "ends": sum(row.count(END) for row in rows)}
    return {"end": END, "limit": LIMIT, "rows": shipped, "after": {"shipped": [[token, count] for token, count in learn(shipped)["."].items()], "ruled": [[token, count] for token, count in learn(ruled)["."].items()]}, "refused": refused,
            "replies": replies, "stopped": {"shipped": sum(1 for row in replies if row["shippedStops"]), "ruled": sum(1 for row in replies if row["ruledStops"])}, "practice": talk}
