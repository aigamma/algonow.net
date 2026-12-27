"""The trace that the animation must replay, derived from the lesson files:
for every question of the conversation, how many of its words each page
shares, how many of the words of the question before it, the pages that
the search as it shipped and the search with the rule bring back, and
what both versions of the practice variation find."""
from follow_up import practice_answer, starter
from follow_up.solution import K, PAGES, QUESTIONS, STOP, as_shipped, best, by_the_rule, shared, words


def derive_trace():
    listed = [(name, words(text)) for name, text in PAGES]
    turns, so_far = [], []
    for question, wanted in QUESTIONS:
        so_far.append(question)
        asked, before = words(question), words(" ".join(so_far[-2:-1]))
        last = [shared(asked, on_page) for name, on_page in listed]
        earlier = [shared(before, on_page) for name, on_page in listed]
        alone, ruled = as_shipped(so_far, listed, K), by_the_rule(so_far, listed, K)
        assert alone == best([(last[place], listed[place][0]) for place in range(len(listed))], K), "what shipped is the best of the last question"
        assert ruled == best([(last[place] + earlier[place] / 2, listed[place][0]) for place in range(len(listed))], K), "the rule is the best of both parts"
        turns.append({"question": question, "wanted": wanted, "words": asked, "before": before, "last": last, "earlier": earlier,
                      "shipped": {"names": alone, "found": wanted in alone}, "rule": {"names": ruled, "found": wanted in ruled}})

    def practice(module):
        pages = [(name, module.words(text)) for name, text in module.PAGES]
        asked, found, names = [], 0, []
        for question, wanted in module.QUESTIONS:
            asked.append(question)
            names = module.search(asked, pages, module.K)
            found += 1 if wanted in names else 0
        return {"found": found, "third": names, "next": module.search(asked + [module.NEXT[0]], pages, module.K)}

    assert starter.PAGES[:len(PAGES)] == PAGES and starter.K == K and starter.STOP == STOP, "the practice file has the pages of the worked example"
    return {"k": K, "stop": sorted(STOP), "pages": [list(page) for page in PAGES], "questions": [list(pair) for pair in QUESTIONS], "turns": turns,
            "found": {"shipped": sum(1 for turn in turns if turn["shipped"]["found"]), "rule": sum(1 for turn in turns if turn["rule"]["found"])},
            "practice": {"pages": [list(page) for page in starter.PAGES[len(PAGES):]], "questions": [list(pair) for pair in starter.QUESTIONS], "next": list(starter.NEXT),
                         "shipped": practice(starter), "answer": practice(practice_answer)}}
