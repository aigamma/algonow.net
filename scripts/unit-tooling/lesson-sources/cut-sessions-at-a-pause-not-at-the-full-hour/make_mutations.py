"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/cut-sessions-at-a-pause-not-at-the-full-hour/python/src/pause_sessions')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
GA = '    return (datetime.fromisoformat(later) - datetime.fromisoformat(earlier)).total_seconds() / 60\n'
add(S, GA, GA.replace('/ 60', '/ 3600'), 'gap: hours in place of minutes')
add(S, GA, GA.replace('fromisoformat(later) - datetime.fromisoformat(earlier)', 'fromisoformat(earlier) - datetime.fromisoformat(later)'), 'gap: from the later time to the earlier one')
add(S, GA, GA.replace('.total_seconds() / 60', '.seconds / 60'), 'gap: the seconds without the days')
add(S, GA, GA.replace('fromisoformat(later) -', 'fromisoformat(later[:10]) -').replace('fromisoformat(earlier))', 'fromisoformat(earlier[:10]))'), 'gap: between the two dates, without the clock time')
add(S, GA, GA.replace('.total_seconds() / 60', '.total_seconds()'), 'gap: seconds in place of minutes')
OR = '    return sorted(messages, key=lambda message: (message[0], message[1]))\n'
add(S, OR, OR.replace('(message[0], message[1])', '(message[1], message[0])'), 'ordered: by time first, so the users are mixed')
add(S, OR, OR.replace('(message[0], message[1])', 'message[0]'), 'ordered: by user only, so the times stay as they came')
add(S, OR, OR.replace('(message[0], message[1]))', '(message[0], message[1]), reverse=True)'), 'ordered: the latest first')
add(S, OR, OR.replace('(message[0], message[1])', '(message[0], message[1][11:])'), 'ordered: by clock time without the date')
add(S, OR, '    return list(messages)\n', 'ordered: the log as it came')
BH = '        user, when, conversation = message\n        hour = when[:13]                      # the date and the hour: "2026-03-02T09"\n        sessions.setdefault((user, hour), []).append(message)\n'
add(S, BH, BH.replace('when[:13]  ', 'when[:10]  '), 'by hour: the date in place of the hour')
add(S, BH, BH.replace('when[:13]  ', 'when[:16]  '), 'by hour: the minute in place of the hour')
add(S, BH, BH.replace('when[:13]  ', 'when[11:13]'), 'by hour: the hour without its date')
add(S, BH, BH.replace('setdefault((user, hour), [])', 'setdefault(hour, [])'), 'by hour: the user is left out of the key')
add(S, BH, BH.replace('setdefault((user, hour), [])', 'setdefault((user, conversation), [])'), 'by hour: the conversation that a person wrote down is used as the key')
add(S, '    sessions = {}\n    for message in ordered(messages):\n', '    sessions = {}\n    for message in messages:\n', 'by hour: the log is not put in order first')
BP = '    for message in ordered(messages):\n        new_user = previous is None or message[0] != previous[0]\n        if new_user or gap(previous[1], message[1]) > pause:\n            sessions.append([])\n        sessions[-1].append(message)\n        previous = message\n    return sessions\n'
add(S, BP, BP.replace('> pause', '>= pause'), 'by pause: a gap of exactly the pause starts a session')
add(S, BP, BP.replace('> pause', '< pause'), 'by pause: a short gap starts a session')
add(S, BP, BP.replace('message[0] != previous[0]', 'message[0] == previous[0]'), 'by pause: the same user starts a session')
add(S, BP, BP.replace('previous is None or message[0] != previous[0]', 'previous is None'), 'by pause: another user does not start a session')
add(S, BP, BP.replace('gap(previous[1], message[1])', 'gap(message[1], previous[1])'), 'by pause: the gap is counted backwards')
add(S, BP, BP.replace('        previous = message\n', ''), 'by pause: the message before is never remembered')
add(S, BP, BP.replace('sessions[-1].append(message)', 'sessions[0].append(message)'), 'by pause: every message goes into the first session')
add(S, BP, BP.replace('for message in ordered(messages):', 'for message in messages:'), 'by pause: the log is not put in order first')
add(S, BP, BP.replace('gap(previous[1], message[1]) > pause', 'previous[1][:13] != message[1][:13]'), 'by pause: the clock hour in place of the gap')
add(S, BP, BP.replace('            sessions.append([])\n        sessions[-1].append(message)\n', '            sessions.append([])\n            continue\n        sessions[-1].append(message)\n'), 'by pause: the first message of a session is lost')
NA = '        user = session[0][0]\n        count[user] = count.get(user, 0) + 1\n        for message in session:\n            out[message] = f"{user} {count[user]}"\n'
add(S, NA, NA.replace('count.get(user, 0) + 1', 'count.get(user, 1) + 1'), 'names: the numbers begin at 2')
add(S, NA, NA.replace('count[user] = count.get(user, 0) + 1', 'count[user] = len(count) + 1'), 'names: the number counts the users')
add(S, NA, NA.replace('f"{user} {count[user]}"', 'f"{user} {len(out)}"'), 'names: the number counts the messages')
add(S, NA, NA.replace('        for message in session:\n            out[message]', '        for message in session[:1]:\n            out[message]'), 'names: only the first message of a session has a name')
WH = '        together.setdefault((message[0], message[2]), []).append(message)\n    count = 0\n    for conversation in together.values():\n        for session in sessions:\n            if sorted(session) == sorted(conversation):\n                count += 1\n    return count, len(together)\n'
add(S, WH, WH.replace('setdefault((message[0], message[2]), [])', 'setdefault(message[2], [])'), 'whole: the user is left out, so conversations of two users with one name are one')
add(S, WH, WH.replace('setdefault((message[0], message[2]), [])', 'setdefault(message[0], [])'), 'whole: all messages of a user are one conversation')
add(S, WH, WH.replace('sorted(session) == sorted(conversation)', 'session == conversation'), 'whole: the order inside a session matters')
add(S, WH, WH.replace('sorted(session) == sorted(conversation)', 'sorted(session) != sorted(conversation)'), 'whole: the sessions that are not a conversation are counted')
add(S, WH, WH.replace('sorted(session) == sorted(conversation)', 'session[0] in conversation'), 'whole: a session that begins inside a conversation counts')
add(S, WH, WH.replace('count += 1', 'count += len(session)'), 'whole: messages are counted in place of conversations')
add(S, WH, WH.replace('return count, len(together)', 'return count, len(sessions)'), 'whole: out of the number of sessions')
add(S, 'PAUSE = 30 ', 'PAUSE = 10 ', 'the pause of the input is 10 minutes')
add(S, '("ana", "2026-03-02T14:21", "invoice")', '("ana", "2026-03-02T14:41", "invoice")', 'one message of the input comes twenty minutes later')
add(S, '("ben", "2026-03-02T16:24", "quota")', '("ben", "2026-03-02T16:24", "export")', 'one message of the input is in another conversation')
add(S, '{old[message]:<15}{new[message]}")\n', '{new[message]:<15}{old[message]}")\n', 'the output puts the two columns the other way round')
add(S, '        print(f"{user:<6}{when[11:]:<7}', '        print(f"{user:<6}{when[11:13]:<7}', 'the output shows the hour without the minutes')
add(S, '    apart = gap(MESSAGES[5][1], MESSAGES[6][1])\n', '    apart = gap(MESSAGES[4][1], MESSAGES[6][1])\n', 'the output measures from the first message of login')
add(S, '    right, count = whole(ruled, MESSAGES)\n', '    right, count = whole(shipped, MESSAGES)\n', 'the output counts what shipped twice')
add(S, '    print(f"by pause: {len(ruled)} sessions,', '    print(f"by pause: {len(shipped)} sessions,', 'the output gives the number of sessions of what shipped for the rule')

A = 'practice_answer.py'
AN = '        if new_user or message[3] == "new" or gap(previous[1], message[1]) > pause:\n            sessions.append([])\n        sessions[-1].append(message)\n        previous = message\n    return sessions\n# --- answer ends ---'
add(A, AN, AN.replace('message[3] == "new"', 'message[3] != "new"'), 'answer: a message without the button starts a session')
add(A, AN, AN.replace('message[3] == "new"', 'previous[3] == "new"'), 'answer: the button of the message before is looked at')
add(A, AN, AN.replace('new_user or message[3] == "new" or gap(previous[1], message[1]) > pause', 'new_user or gap(previous[1], message[1]) > pause'), 'answer: the button is not looked at')
add(A, AN, AN.replace('new_user or message[3] == "new" or gap(previous[1], message[1]) > pause', 'new_user or message[3] == "new"'), 'answer: the button takes the place of the pause')
add(A, AN, AN.replace('> pause', '>= pause'), 'answer: a gap of exactly the pause starts a session')
add(A, AN, AN.replace('message[3] == "new" or gap', 'message[3] == "new" and gap'), 'answer: the button counts only after a pause')
add(A, AN, AN.replace('            sessions.append([])\n', '            sessions.append([])\n        if message[3] == "new" and not new_user:\n            sessions.append([])\n'), 'answer: a button after the first message adds an empty session')
add(A, '("ana", "2026-03-02T14:21", "invoice", "new")', '("ana", "2026-03-02T14:21", "invoice", "")', 'answer: the button of the input is not pressed before invoice')
add(A, 'PAUSE = 30 ', 'PAUSE = 5 ', 'answer: the pause of the input is 5 minutes')
add(A, '{button:<10}{name[message]}")\n', '{name[message]:<10}{button}")\n', 'answer: the output puts the two columns the other way round')
add(A, '    right, count = whole(sessions, MESSAGES)\n', '    right, count = whole(sessions, MESSAGES)[0], len(MESSAGES)\n', 'answer: the output counts the whole conversations out of the messages')

R2 = 'starter.py'
add(R2, '    if got != 2:\n        print(f"NOT OK: New chat starts', '    if got == 2:\n        print(f"NOT OK: New chat starts', 'starter: the first check is turned around')
add(R2, '    if got != 1:\n', '    if got == 1:\n', 'starter: the second check is turned around')
add(R2, '    if got != 2:\n        print(f"NOT OK: a pause of two hours', '    if got == 2:\n        print(f"NOT OK: a pause of two hours', 'starter: the last check is turned around')
add(R2, '    got = len(by_pause([one, ("ana", "2026-03-02T09:05", "login", "new")], PAUSE))\n', '    got = len(by_pause([one, ("ana", "2026-03-02T09:05", "login", "")], PAUSE))\n', 'starter: the first check has no button in it')
add(R2, '    one = ("ana", "2026-03-02T09:00", "refund", "new")\n', '    one = ("ana", "2026-03-02T09:00", "refund", "")\n', 'starter: the second check has its button taken out')
add(R2, '    got = len(by_pause([one, ("ana", "2026-03-02T11:00", "login", "")], PAUSE))\n', '    got = len(by_pause([one, ("ana", "2026-03-02T09:20", "login", "new")], PAUSE))\n', 'starter: the last check has a button in place of a pause')
add(R2, 'after a message: 2 sessions; got {got}")\n        sys.exit(1)\n', 'after a message: 2 sessions; got {got}")\n        sys.exit(0)\n', 'starter: the first check reports and exits with zero')
add(R2, 'makes no empty session: 1 session; got {got}")\n        sys.exit(1)\n', 'makes no empty session: 1 session; got {got}")\n', 'starter: the second check reports and goes on')
add(R2, 'still starts a session: 2 sessions; got {got}")\n        sys.exit(1)\n', 'still starts a session: 2 sessions; got {got}")\n', 'starter: the last check reports and goes on')
add(R2, '        if new_user or gap(previous[1], message[1]) > pause:\n', '        if new_user or gap(previous[1], message[1]) >= pause:\n', 'starter: as shipped a gap of exactly the pause starts a session')
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'mut-pause-sessions.json')
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
