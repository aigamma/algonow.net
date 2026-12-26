"""Worked example: give an agent loop two ways to stop.

Orbit's support agent answers a question by calling tools until it has an
answer. One night the search index listed an order that was no longer in the
store. The agent asked for that order, was told "not found", and asked
again, and again: 39 times, until the gateway cut the request off. Every one
of those steps was a paid model call that read everything before it. This
file gives the loop a cap on its steps and a check for a call it has
already made.

Input: two small tools over inline data, a stand-in for the model, and three
questions.
Output: for each question, how the loop that shipped ends and how the
guarded loop ends.
Run alone: python solution.py
"""

ORDERS = {"A-17": "shipped on May 2", "A-21": "refunded on May 9"}
# The search index. It still lists orders that were deleted from the store.
INDEX = {
    "ana@example.com": ["A-17"],
    "ben@example.com": ["A-99"],
    "cy@example.com": ["B-1", "B-2", "B-3", "B-4", "B-5", "B-6", "B-7", "B-8", "B-9", "B-10", "B-11", "B-12"],
}
QUESTIONS = ["ana@example.com", "ben@example.com", "cy@example.com"]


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


def run_until_answer(model, question, tools, hard_stop=40):
    """What shipped: call tools until the model answers. The only limit was
    the gateway, which cut a request off after 40 model calls."""
    history = []
    for step in range(hard_stop):
        action = model(question, history)
        if action[0] == "answer":
            return {"stopped": "answered", "detail": action[1], "history": history, "model_calls": step + 1}
        _, name, args = action
        history.append((name, args, tools[name](**args)))
    return {"stopped": "cut off", "detail": None, "history": history, "model_calls": hard_stop}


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


def results_read(model_calls):
    """Every model call reads all the tool results before it: none, then 1,
    then 2. This is how many it reads in all."""
    return model_calls * (model_calls - 1) // 2


if __name__ == "__main__":
    shipped_calls = guarded_calls = 0
    for question in QUESTIONS:
        shipped = run_until_answer(model, question, TOOLS)
        guarded = run_agent(model, question, TOOLS)
        shipped_calls += shipped["model_calls"]
        guarded_calls += guarded["model_calls"]
        print(question)
        for label, run in (("what shipped:", shipped), ("with the guards:", guarded)):
            line = f"  {label:<17}{run['stopped']}, {run['model_calls']} model calls, {results_read(run['model_calls'])} tool results read"
            if run["stopped"] == "answered":
                line += f": {run['detail']}"
            if run["stopped"] == "repeated call":
                line += f": {run['detail'][0]} {run['detail'][1]}"
            print(line)
    print(f"\nthe three questions cost {shipped_calls} model calls as shipped, and {guarded_calls} with the guards")

    assert run_agent(model, QUESTIONS[0], TOOLS) == run_until_answer(model, QUESTIONS[0], TOOLS), "a healthy request is not changed"
    assert run_agent(model, QUESTIONS[1], TOOLS)["stopped"] == "repeated call"
    assert run_agent(model, QUESTIONS[2], TOOLS)["stopped"] == "out of steps"
    print("\nOK")
