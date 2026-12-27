"""The trace that the animation must replay, derived from the lesson files:
the rows of the batch with the pads on each side, what is written for
each, what every prompt gets alone, and what both versions of the
practice variation do with a prompt that is too long."""
from left_pad import practice_answer, starter
from left_pad.solution import LIMIT, PROMPTS, alone, generate, next_token, pad, same


def derive_trace():
    wanted = alone(next_token, PROMPTS, LIMIT)

    def told(side):
        rows = pad(PROMPTS, side)
        answers = generate(next_token, rows, LIMIT)
        return {"rows": rows, "answers": answers, "same": same(answers, wanted)}

    def practice(module):
        full = module.alone(module.next_token, module.PROMPTS, module.LIMIT)
        cut = [module.fit(prompt, module.WIDTH) for prompt in module.PROMPTS]
        rows = module.pad(cut, "left")
        answers = module.generate(module.next_token, rows, module.LIMIT)
        return {"rows": rows, "answers": answers, "same": module.same(answers, full)}

    return {"prompts": PROMPTS, "width": len(pad(PROMPTS, "left")[0]), "alone": wanted, "right": told("right"), "left": told("left"),
            "practice": {"shipped": practice(starter), "answer": practice(practice_answer)}}
