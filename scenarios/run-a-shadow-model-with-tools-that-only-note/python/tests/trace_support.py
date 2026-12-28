"""The trace that the animation must replay, derived from the lesson files:
what each model does with every ticket, what was paid as shipped and with
the rule, what the notes of the shadow say, and both versions of the
practice variation."""
from lesson_support import loaded
from shadow_run import practice_answer, solution, starter


def derive_trace():
    tickets = []
    for order, cents in solution.TICKETS:
        days = solution.ORDERS[order]
        tickets.append({"order": order, "cents": cents, "days": days, "live": bool(solution.live(order, cents, days)), "shadow": bool(solution.candidate(order, cents, days))})

    with loaded(solution) as counts:
        by_live = solution.serve(solution.TICKETS, None)
        paid = list(solution.LEDGER)
        twice, unasked = solution.wrongly(paid, by_live)
        shipped = {"ledger": [list(payment) for payment in paid], "cents": solution.total(paid), "twice": twice, "unasked": unasked, "lookups": counts["lookups"]}

    with loaded(solution) as counts:
        notes = []
        by_live = solution.serve(solution.TICKETS, notes)
        paid = list(solution.LEDGER)
        would = {arguments["order"]: arguments["cents"] for name, arguments in notes}
        more = sorted(would.keys() - by_live)
        rule = {"ledger": [list(payment) for payment in paid], "cents": solution.total(paid), "notes": [[name, arguments["order"], arguments["cents"]] for name, arguments in notes],
                "more": more, "extra": sum(would[order] for order in more), "fewer": sorted(by_live - would.keys()), "lookups": counts["lookups"]}

    def practice(module):
        # Which tickets the live model answered is seen by a wrapper around it; the module is put back afterwards.
        kept = module.live
        answered = []

        def watched(order, cents, days):
            answered.append(order)
            return kept(order, cents, days)

        with loaded(module):
            notes, failures = [], []
            error = None
            module.live = watched
            try:
                module.serve(module.TICKETS, notes, failures)
            except Exception as raised:
                error = type(raised).__name__
            finally:
                module.live = kept
            return {"error": error, "answered": answered, "paid": len(module.LEDGER), "noted": len(notes), "failures": [list(failure) for failure in failures]}

    return {"tickets": tickets, "shipped": shipped, "rule": rule, "practice": {"shipped": practice(starter), "answer": practice(practice_answer)}}
