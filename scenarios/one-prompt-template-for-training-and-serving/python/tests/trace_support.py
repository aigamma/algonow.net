"""The trace that the animation must replay, derived from the lesson files:
the training text of every chat, and for each way of serving the prompt of
every chat, where it first differs from the training text, and how many
chats pass the check; and the same for the practice variation."""
from one_template import practice_answer, starter
from one_template.solution import CHATS, END, check, first_difference, prompt_as_shipped, prompt_by_the_rule, render


def version(serve):
    prompts, places = [], []
    for chat in CHATS:
        prompt = serve(chat[:-1])
        prompts.append(prompt)
        places.append(first_difference(render(chat, False), prompt + f" {chat[-1][1]} {END}\n"))
    passed, notes = check(CHATS, serve)
    assert passed == places.count(None) and len(notes) == len(CHATS) - passed, "the places are those of the check of the lesson"
    return {"prompts": prompts, "places": places, "passed": passed, "notes": notes}


def practice(module):
    places = []
    for chat in module.CHATS:
        text = module.render(module.cleaned(chat), False)
        places.append(module.first_difference(text, module.render(chat[:-1], True) + f" {chat[-1][1].strip()} {module.END}\n"))
    passed, notes = module.check(module.CHATS)
    assert passed == places.count(None)
    return {"places": places, "passed": passed, "notes": notes}


def derive_trace():
    return {"end": END, "chats": [[list(message) for message in chat] for chat in CHATS], "texts": [render(chat, False) for chat in CHATS],
            "versions": {"shipped": version(prompt_as_shipped), "rule": version(prompt_by_the_rule)},
            "practice": {"chats": [[list(message) for message in chat] for chat in starter.CHATS], "shipped": practice(starter), "answer": practice(practice_answer)}}
