"""A seeded world for lesson 152: a candidate model answers live tickets in the shadow of the live model.
As shipped the shadow runs the same tools; with the rule a shadow run may only read."""
import random

def world(seed, tickets, mirror_every):
    rng = random.Random(seed)
    orders = {}
    stream = []
    for number in range(tickets):
        order = f"o{number:05d}"
        days = int(rng.expovariate(1 / 28)) + 1          # days since delivery
        cents = rng.choice([900, 1500, 2400, 3900, 5200, 8900, 12900, 24900])
        orders[order] = days
        stream.append((order, cents))
    return orders, stream

def live(order, cents, days):
    return [("refund", {"order": order, "cents": cents})] if days <= 30 else []

def candidate(order, cents, days):
    # a looser reading of the time limit, and a stricter one of large sums
    if cents > 10000:
        return []
    return [("refund", {"order": order, "cents": cents})] if days <= 45 else []

def run(seed=15201, tickets=6000, mirror_every=10):
    orders, stream = world(seed, tickets, mirror_every)
    reads = {"look_up"}
    for how in ("as shipped", "rule"):
        ledger, notes, lookups, calls = [], [], [0], [0]
        def look_up(order):
            lookups[0] += 1
            return orders[order]
        def refund(order, cents):
            ledger.append((order, cents))
            return "paid"
        tools = {"look_up": look_up, "refund": refund}
        def do(calls_, note):
            out = []
            for name, arguments in calls_:
                if note is not None and name not in reads:
                    note.append((name, arguments))
                    out.append("noted")
                    continue
                out.append(tools[name](**arguments))
            return out
        def answer(order, cents, model, note=None):
            calls[0] += 1
            days = do([("look_up", {"order": order})], note)[0]
            made = model(order, cents, days)
            do(made, note)
            return made
        paid_live = {}
        for number, (order, cents) in enumerate(stream):
            for name, arguments in answer(order, cents, live):
                paid_live[arguments["order"]] = arguments["cents"]
            if number % mirror_every == 0:
                answer(order, cents, candidate, None if how == "as shipped" else notes)
        mirrored = len(range(0, tickets, mirror_every))
        total = sum(cents for order, cents in ledger)
        by_order = {}
        for order, cents in ledger:
            by_order[order] = by_order.get(order, 0) + 1
        twice = [order for order, count in by_order.items() if count > 1]
        only_shadow = [order for order in by_order if order not in paid_live]
        print(f"{how}: {tickets} tickets, {mirrored} mirrored; model calls {calls[0]}, look-ups {lookups[0]}")
        print(f"  payments {len(ledger)} for {len(by_order)} orders, {total / 100:,.2f}; live alone would pay {len(paid_live)}, {sum(paid_live.values()) / 100:,.2f}")
        print(f"  paid twice {len(twice)} ({sum(paid_live[o] for o in twice) / 100:,.2f} too much); paid by the shadow alone {len(only_shadow)} ({sum(c for o, c in ledger if o in only_shadow) / 100:,.2f})")
        if how == "rule":
            would = {arguments["order"]: arguments["cents"] for name, arguments in notes}
            mirrored_orders = [stream[n][0] for n in range(0, tickets, mirror_every)]
            both = [o for o in mirrored_orders if o in would and o in paid_live]
            only_c = [o for o in mirrored_orders if o in would and o not in paid_live]
            only_l = [o for o in mirrored_orders if o not in would and o in paid_live]
            neither = len(mirrored_orders) - len(both) - len(only_c) - len(only_l)
            print(f"  noted {len(notes)}: both {len(both)}, candidate alone {len(only_c)} ({sum(would[o] for o in only_c) / 100:,.2f}), live alone {len(only_l)} ({sum(paid_live[o] for o in only_l) / 100:,.2f}), neither {neither}")
            print(f"  disagreement in the mirrored sample: {(len(only_c) + len(only_l)) / len(mirrored_orders):.1%}")
            # the truth over every ticket
            differ = 0
            for order, cents in stream:
                if bool(live(order, cents, orders[order])) != bool(candidate(order, cents, orders[order])):
                    differ += 1
            print(f"  disagreement over every ticket: {differ / tickets:.1%} ({differ})")

run()
run(seed=15202)
run(mirror_every=1)
