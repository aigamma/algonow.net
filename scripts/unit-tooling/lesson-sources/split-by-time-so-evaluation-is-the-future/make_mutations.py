"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/split-by-time-so-evaluation-is-the-future/python/src/time_split')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
SH = '    shuffled = list(tickets)\n    random.Random(seed).shuffle(shuffled)\n    cut = round(len(shuffled) * share)\n    return shuffled[:cut], shuffled[cut:]\n'
add(S, SH, SH.replace('    shuffled = list(tickets)\n', '    shuffled = tickets\n'), 'what shipped shuffles the list it was given')
add(S, SH, SH.replace('random.Random(seed).shuffle(shuffled)', 'random.Random(seed + 1).shuffle(shuffled)'), 'what shipped uses another seed')
add(S, SH, SH.replace('    random.Random(seed).shuffle(shuffled)\n', ''), 'what shipped does not shuffle')
add(S, SH, SH.replace('round(len(shuffled) * share)', 'int(len(shuffled) * share) - 1'), 'what shipped cuts one ticket early')
add(S, SH, SH.replace('return shuffled[:cut], shuffled[cut:]', 'return shuffled[cut:], shuffled[:cut]'), 'what shipped returns evaluation first')
add(S, SH, SH.replace('return shuffled[:cut], shuffled[cut:]', 'return shuffled[:cut], shuffled[cut + 1:]'), 'what shipped loses a ticket at the cut')
T = '    first = date.fromisoformat(cutoff)\n    train = []\n    evaluation = []\n    for ticket in sorted(tickets, key=lambda each: (day_of(each), each["id"])):\n        if day_of(ticket) < first:\n            train.append(ticket)\n        else:\n            evaluation.append(ticket)\n'
add(S, T, T.replace('if day_of(ticket) < first:', 'if day_of(ticket) <= first:'), 'the day of the cutoff goes to training')
add(S, T, T.replace('if day_of(ticket) < first:', 'if day_of(ticket) > first:'), 'the newest tickets go to training')
add(S, T, T.replace('if day_of(ticket) < first:', 'if ticket["day"] < cutoff:'), 'the days are compared as text')
add(S, T, T.replace('sorted(tickets, key=lambda each: (day_of(each), each["id"]))', 'tickets'), 'the tickets are not sorted')
add(S, T, T.replace('(day_of(each), each["id"])', '(each["id"], day_of(each))'), 'the tickets are sorted by id first')
add(S, T, T.replace('(day_of(each), each["id"])', 'day_of(each)'), 'tickets of one day keep the order of the list')
add(S, T, T.replace('(day_of(each), each["id"])', '(day_of(each), each["id"]), reverse=True'), 'each side comes back newest first')
add(S, T, T.replace('            train.append(ticket)\n        else:\n            evaluation.append(ticket)\n', '            train.append(dict(ticket))\n        else:\n            evaluation.append(ticket)\n'), 'training gets copies of its tickets')
G = '    if not train or not evaluation:\n        raise ValueError(f"a cutoff of {cutoff} leaves {len(train)} tickets for training and {len(evaluation)} for evaluation")\n    return train, evaluation\n'
add(S, G, G.replace('if not train or not evaluation:', 'if not train and not evaluation:'), 'one empty side is let through')
add(S, G, G.replace('if not train or not evaluation:', 'if not train:'), 'an empty evaluation set is let through')
add(S, G, G.replace('if not train or not evaluation:', 'if not evaluation:'), 'an empty training set is let through')
add(S, G, G.replace('leaves {len(train)} tickets for training and {len(evaluation)} for evaluation', 'leaves {len(evaluation)} tickets for training and {len(train)} for evaluation'), 'the message has the two counts the wrong way round')
add(S, G, G.replace('    return train, evaluation\n', '    return evaluation, train\n'), 'evaluation comes back first')
P = '    newest = None\n    for ticket in train:\n        if newest is None or day_of(ticket) > newest:\n            newest = day_of(ticket)\n    count = 0\n    for ticket in evaluation:\n        if newest is not None and day_of(ticket) < newest:\n            count += 1\n    return count\n'
add(S, P, P.replace('day_of(ticket) > newest:', 'day_of(ticket) < newest:'), 'the oldest training ticket is taken for the newest')
add(S, P, P.replace('        if newest is None or day_of(ticket) > newest:\n            newest = day_of(ticket)\n', '        newest = day_of(ticket)\n'), 'the last training ticket of the list is taken for the newest')
add(S, P, P.replace('day_of(ticket) < newest:\n            count += 1', 'day_of(ticket) <= newest:\n            count += 1'), 'a ticket of the same day counts as older')
add(S, P, P.replace('if newest is not None and day_of(ticket) < newest:', 'if newest is None or day_of(ticket) < newest:'), 'with no training ticket, every evaluation ticket counts')
N = '    seen = set()\n    for ticket in train:\n        seen.add(ticket["topic"])\n    new = set()\n    for ticket in evaluation:\n        if ticket["topic"] not in seen:\n            new.add(ticket["topic"])\n    return sorted(new)\n'
add(S, N, N.replace('if ticket["topic"] not in seen:', 'if ticket["topic"] in seen:'), 'never_seen lists the topics that training has')
add(S, N, N.replace('    return sorted(new)\n', '    return sorted(new, reverse=True)\n'), 'never_seen lists the topics backwards')
add(S, N, N.replace('    new = set()\n', '    new = []\n').replace('            new.add(ticket["topic"])\n', '            new.append(ticket["topic"])\n'), 'never_seen lists a topic once for every ticket')
add(S, N, N.replace('    for ticket in train:\n        seen.add(ticket["topic"])\n', '    for ticket in train:\n        seen.add(ticket["id"])\n'), 'never_seen remembers ids, not topics')
add(S, '    return " ".join(names)\n', '    return ",".join(names)\n', 'ids: commas between the ids')
add(S, "{' '.join(never_seen(train, evaluation)) or 'none'}", "{' '.join(never_seen(train, evaluation))}", 'the output has nothing where it should say none')
add(S, '{from_the_past(train, evaluation)} of {len(evaluation)}', '{from_the_past(train, evaluation)} of {len(train)}', 'the output counts out of the training tickets')
add(S, '    report(old_train, old_evaluation)\n', '    report(train, evaluation)\n', 'the output shows the split by time twice')
add(S, '    old_train, old_evaluation = split_shipped(TICKETS, SHARE, SEED)\n', '    old_train, old_evaluation = split_shipped(TICKETS, SHARE, SEED + 3)\n', 'the output shows the shuffle of another seed')
add(S, 'CUTOFF = "2026-03-23" ', 'CUTOFF = "2026-03-24" ', 'evaluation starts a day later')
add(S, 'SHARE = 0.75 ', 'SHARE = 0.8 ', 'four fifths for training')
add(S, '    {"id": "t16", "day": "2026-03-23", "topic": "passkey"},\n', '    {"id": "t16", "day": "2026-03-23", "topic": "login"},\n', 'the first ticket of the new topic is an old topic')
add(S, '    return date.fromisoformat(ticket["day"])\n', '    return ticket["day"]\n', 'day_of returns the text')

A = 'practice_answer.py'
C = '    ordered = sorted(tickets, key=lambda each: (day_of(each), each["id"]))\n    place = round(len(ordered) * share)\n    if not 0 < place < len(ordered):\n        raise ValueError(f"a share of {share} of {len(ordered)} tickets leaves one side with no ticket")\n    return ordered[place]["day"]\n# --- answer ends ---'
add(A, C, C.replace('return ordered[place]["day"]', 'return ordered[place - 1]["day"]'), 'answer: the day of the last training ticket')
add(A, C, C.replace('return ordered[place]["day"]', 'return ordered[place + 1]["day"]'), 'answer: the day of the ticket after the next')
add(A, C, C.replace('return ordered[place]["day"]', 'return day_of(ordered[place])'), 'answer: a date comes back, not text')
add(A, C, C.replace('sorted(tickets, key=lambda each: (day_of(each), each["id"]))', 'list(tickets)'), 'answer: the tickets are not sorted')
add(A, C, C.replace('(day_of(each), each["id"])', '(day_of(each), each["id"]), reverse=True'), 'answer: the tickets are sorted newest first')
add(A, C, C.replace('round(len(ordered) * share)', 'round(len(ordered) * (1 - share))'), 'answer: the share is taken for evaluation')
add(A, C, C.replace('round(len(ordered) * share)', 'round(len(ordered) * share) - 1'), 'answer: one ticket fewer before the place')
add(A, C, C.replace('if not 0 < place < len(ordered):', 'if not 0 <= place < len(ordered):'), 'answer: a place of zero is let through')
add(A, C, C.replace('if not 0 < place < len(ordered):', 'if not 0 < place <= len(ordered):'), 'answer: a place past the last ticket is let through')
add(A, C, C.replace('    if not 0 < place < len(ordered):\n        raise ValueError(f"a share of {share} of {len(ordered)} tickets leaves one side with no ticket")\n', ''), 'answer: no guard')
add(A, C, C.replace('a share of {share} of {len(ordered)} tickets', 'a share of {place} of {len(ordered)} tickets'), 'answer: the message names the place, not the share')
add(A, 'SHARE = 0.75 ', 'SHARE = 0.7 ', 'answer: another share')
add(A, '    {"id": "p09", "day": "2026-04-09"},\n', '    {"id": "p09", "day": "2026-04-08"},\n', 'answer: the ninth ticket is of the day before')
add(A, '    print(f"with a share of 0.5, evaluation starts on {half}")\n', '    print(f"with a share of 0.5, evaluation starts on {cutoff}")\n', 'answer: the last line repeats the first cutoff')
add(A, '    train, evaluation = split_by_time(RUN, cutoff)\n', '    train, evaluation = split_by_time(RUN, half)\n', 'answer: the output splits at the other cutoff')
add(A, '        if day_of(ticket) < first:\n', '        if day_of(ticket) <= first:\n', 'answer: its own copy of split_by_time puts the cutoff day into training')

R = 'starter.py'
add(R, '    if cutoff != "2026-04-09":\n', '    if cutoff == "2026-04-09":\n', 'starter: the first check is turned around')
add(R, '    if half != "2026-04-08":\n', '    if half == "2026-04-08":\n', 'starter: the second check is turned around')
add(R, '    half = cutoff_for(RUN, 0.5)\n', '    half = cutoff_for(RUN, 0.6)\n', 'starter: the second check uses a share that the wrong ticket also satisfies')
add(R, '    if backwards != "2026-04-09":\n', '    if backwards == "2026-04-09":\n', 'starter: the third check is turned around')
add(R, '    backwards = cutoff_for(list(reversed(RUN)), SHARE)\n', '    backwards = cutoff_for(list(RUN), SHARE)\n', 'starter: the third check does not turn the list round')
add(R, '    for share in (1.0, 0.0):\n', '    for share in (1.0,):\n', 'starter: the fourth check tries the upper end only')
add(R, '        except ValueError:\n            continue\n', '        except ValueError:\n            break\n', 'starter: the fourth check stops at the first share')
add(R, '        except IndexError:\n            answer = "an IndexError"\n', '        except IndexError:\n            continue\n', 'starter: an IndexError passes the fourth check')
add(R, '    return tickets[0]["day"]\n\n\nif __name__', '    return tickets[-1]["day"]\n\n\nif __name__', 'starter: the stub returns the last day')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-time-split.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
