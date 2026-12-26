"""Answer to the practice variation: run_agent_with_warning warns the model
once before it stops. Everything outside the marked region is the practice
starter, unchanged. Run alone: python practice_answer.py
"""
import sys

ORDERS = {"A-17": "shipped on May 2", "A-21": "refunded on May 9"}
# The search index. It still lists orders that were deleted from the store.
INDEX = {
    "ana@example.com": ["A-17"],
    "ben@example.com": ["A-99"],
    "cy@example.com": ["B-1", "B-2", "B-3", "B-4", "B-5", "B-6", "B-7", "B-8", "B-9", "B-10", "B-11", "B-12"],
}


def find_orders(email):
    return INDEX.get(email, [])


def get_order(order):
    return ORDERS.get(order, "not found")


TOOLS = {"find_orders": find_orders, "get_order": get_order}


def model(question, history):
    """A stand-in for the model. It reads the question and the tool results
    so far, and returns the next action: a call or an answer."""
    if not history:
        return ("call", "find_orders", {"email": question})
    name, args, result = history[-1]
    if name == "find_orders":
        if not result:
            return ("answer", "There is no order for that address.")
        return ("call", "get_order", {"order": result[0]})
    if "not found" in result:
        listed = history[0][2]                              # what find_orders returned
        later = listed[listed.index(args["order"]) + 1:]
        if later:
            return ("call", "get_order", {"order": later[0]})
        return ("call", "get_order", args)                  # nothing else to try: it asks again
    return ("answer", f"Order {args['order']}: {result}.")


def run_agent(model, question, tools, max_steps=8):
    """Run the loop until the model answers, asks for a call it has already
    made, or runs out of steps."""
    if max_steps < 1:
        raise ValueError("max_steps must be at least 1")
    history = []
    seen = set()
    for step in range(max_steps):
        action = model(question, history)
        if action[0] == "answer":
            return {"stopped": "answered", "detail": action[1], "history": history, "model_calls": step + 1}
        _, name, args = action
        key = (name, tuple(sorted(args.items())))           # a dictionary cannot go into a set; this tuple can
        if key in seen:
            return {"stopped": "repeated call", "detail": (name, args), "history": history, "model_calls": step + 1}
        seen.add(key)
        history.append((name, args, tools[name](**args)))
    return {"stopped": "out of steps", "detail": None, "history": history, "model_calls": max_steps}


def listening_model(question, history):
    """Like model, but when it is told that it repeats itself, it gives up
    and says what it could not find."""
    if history and str(history[-1][2]).startswith("already called"):
        return ("answer", f"I could not find order {history[-1][1]['order']}.")
    return model(question, history)


# --- answer begins ---
def run_agent_with_warning(model, question, tools, max_steps=8):
    """Like run_agent, but the first repeated call gets a warning in place
    of a result, and only the next repeat stops the loop."""
    history = []
    results = {}                                            # what each call returned, by its key
    warned = False
    for step in range(max_steps):
        action = model(question, history)
        if action[0] == "answer":
            return {"stopped": "answered", "detail": action[1], "history": history, "model_calls": step + 1}
        _, name, args = action
        key = (name, tuple(sorted(args.items())))
        if key in results:
            if warned:
                return {"stopped": "repeated call", "detail": (name, args), "history": history, "model_calls": step + 1}
            warned = True
            history.append((name, args, f"already called, and the result was: {results[key]}"))
            continue
        results[key] = tools[name](**args)
        history.append((name, args, results[key]))
    return {"stopped": "out of steps", "detail": None, "history": history, "model_calls": max_steps}
# --- answer ends ---


if __name__ == "__main__":
    stuck = "ben@example.com"
    listened = run_agent_with_warning(listening_model, stuck, TOOLS)
    if listened["stopped"] != "answered":
        print(f"NOT OK: a model that listens to one warning should end with an answer; got {listened['stopped']} after {listened['model_calls']} model calls")
        print("On the first repeat, append a result that starts with 'already called' and go on with the next step.")
        sys.exit(1)
    if listened["detail"] != "I could not find order A-99." or listened["model_calls"] != 4:
        print(f"NOT OK: the answer comes at the fourth model call and names the order; got {listened['detail']!r} after {listened['model_calls']}")
        sys.exit(1)
    if listened["history"][2][2] != "already called, and the result was: not found":
        print(f"NOT OK: the warning tells the model what the call returned the first time; got {listened['history'][2][2]!r}")
        sys.exit(1)
    stubborn = run_agent_with_warning(model, stuck, TOOLS)
    if stubborn["stopped"] != "repeated call" or stubborn["model_calls"] != 4:
        print(f"NOT OK: a model that repeats itself after the warning is stopped at its fourth call; got {stubborn['stopped']} after {stubborn['model_calls']}")
        sys.exit(1)
    healthy = run_agent_with_warning(model, "ana@example.com", TOOLS)
    wandering = run_agent_with_warning(model, "cy@example.com", TOOLS)
    if wandering["stopped"] != "out of steps" or wandering["model_calls"] != 8 or len(wandering["history"]) != 8:
        print(f"NOT OK: the cap still holds, 8 model calls and 8 tool calls; got {wandering['stopped']} after {wandering['model_calls']} model calls and {len(wandering['history'])} tool calls")
        sys.exit(1)

    print(f"{stuck}, where the index lists an order that is gone")
    print(f"  a model that listens:   {listened['stopped']}, {listened['model_calls']} model calls: {listened['detail']}")
    print(f"  the model as it was:    {stubborn['stopped']}, {stubborn['model_calls']} model calls")
    print(f"  the tool ran {len(listened['history']) - 1} times for the model that listens: the warning is not a call")
    print(f"ana@example.com: {healthy['stopped']}, {healthy['model_calls']} model calls, as before")
    print("\nOK")
