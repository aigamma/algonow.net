import sys, time
sys.path.insert(0, 'repo/scenarios/expand-query-abbreviations-from-a-glossary/python/src')
sys.path.insert(0, 'repo/scenarios/expand-query-abbreviations-from-a-glossary/python/tests')
from lesson_support import handbook, search_loose, search_another_way, one_form, every_form, RARE, COMMON
from query_glossary.solution import search, search_shipped, PAGES, GLOSSARY, QUERIES
from query_glossary import practice_answer
print('rare words', len(RARE), len(set(RARE)), 'common', len(COMMON), 'overlap', set(RARE) & set(COMMON))
for q, a in QUERIES + [("pto", None), ("PTO, rules?", None), ("", None)]:
    assert search(q, PAGES, GLOSSARY) == search_another_way(q, PAGES, one_form(GLOSSARY)), q
    assert search_shipped(q, PAGES) == search_another_way(q, PAGES, lambda w: []), q
    assert practice_answer.search(q, PAGES, practice_answer.GLOSSARY) == search_another_way(q, PAGES, every_form(practice_answer.GLOSSARY)), q
print('lesson oracle agrees')
t = time.time()
pages, one, every, topic_of = handbook()
print('pages', len(pages), 'example', pages[0], one['k000'], every['k000'])
def measure(name, run):
    nothing = first = shown = relevant_shown = found_relevant = total = 0
    for short in one:
        got = run(short)
        total += len(got)
        if not got: nothing += 1
        elif topic_of[got[0][0]] == short: first += 1
        top = got[:3]; shown += len(top); relevant_shown += sum(1 for page, points in top if topic_of[page] == short)
        found_relevant += sum(1 for page, points in got if topic_of[page] == short)
    print(f"{name:<28} nothing {nothing:>3}  first relevant {first:>3}  top three: {relevant_shown} of {shown} relevant ({100 * relevant_shown / max(shown, 1):.1f}%)  topic pages found {found_relevant} of {len(pages)} ({100 * found_relevant / len(pages):.1f}%)  results per query {total / len(one):.1f}")
measure('as typed', lambda q: search_shipped(q, pages))
measure('one long form, as a phrase', lambda q: search(q, pages, one))
measure('every long form, as phrases', lambda q: practice_answer.search(q, pages, every))
measure('one long form, loose words', lambda q: search_loose(q, pages, one))
measure('one long form, a full point', lambda q: search_another_way(q, pages, one_form(one), 1.0))
from query_glossary.solution import words
print('named by', sum(1 for page, text in pages if topic_of[page] in words(text)), sum(1 for page, text in pages if (' ' + every[topic_of[page]][0] + ' ') in (' ' + ' '.join(words(text)) + ' ')), sum(1 for page, text in pages if (' ' + every[topic_of[page]][1] + ' ') in (' ' + ' '.join(words(text)) + ' ')))
print('seconds', round(time.time() - t, 1))
dis = 0
for short in list(one)[:40]:
    if search(short, pages, one) != search_another_way(short, pages, one_form(one)): dis += 1
    if practice_answer.search(short, pages, every) != search_another_way(short, pages, every_form(every)): dis += 1
print('oracle disagreements on the handbook', dis, 'seconds', round(time.time() - t, 1))
names = {'short': 0, 'first': 0, 'second': 0}
for page, text in pages:
    short = topic_of[page]
    if short in text.split(): names['short'] += 1
    elif every[short][0] in text: names['first'] += 1
    else: names['second'] += 1
print(names)
