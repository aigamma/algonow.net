"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import json, pathlib, sys
pkg = pathlib.Path('scenarios/fit-a-pairwise-leaderboard-to-all-games-at-once/python/src/pairwise_fit')
M = []
def add(file, old, new, what):
    text = (pkg / file).read_text(encoding='utf-8')
    assert text.count(old) == 1, (file, what, text.count(old))
    assert old != new
    M.append({"file": file, "old": old, "new": new, "what": what})

S = 'solution.py'
add(S, 'plain>brief, plain>strict, strict>brief, plain>strict\n"""', 'plain>brief, plain>strict, strict>brief, strict>plain\n"""', 'data: the last game goes the other way')
add(S, '    for word in text.replace(",", " ").split():\n', '    for word in text.split():\n', 'games_of: the commas stay on the names')
add(S, 'START = 1000.0 ', 'START = 1500.0 ', 'data: the ratings begin at 1500')
add(S, 'K = 32.0 ', 'K = 16.0 ', 'data: a game moves a rating half as far')
add(S, 'SMALL = 1e-9 ', 'SMALL = 1e-2 ', 'data: the fit ends when it has hardly begun')
add(S, 'ROUNDS = 1000 ', 'ROUNDS = 5 ', 'data: the fit takes five rounds at most')
add(S, '        winner, loser = word.split(">")\n', '        loser, winner = word.split(">")\n', 'games_of: the winner and the loser change places')
add(S, '        games.append((winner, loser))\n    return games\n', '        games.insert(0, (winner, loser))\n    return games\n', 'games_of: the games come in the order turned around')
C = '    return 1 / (1 + 10 ** ((theirs - mine) / 400))\n'
add(S, C, '    return 1 / (1 + 10 ** ((mine - theirs) / 400))\n', 'chance: the higher rating is the one that loses')
add(S, C, '    return 1 / (1 + 10 ** ((theirs - mine) / 200))\n', 'chance: 200 points are ten to one')
add(S, C, '    return 1 / (1 + math.e ** ((theirs - mine) / 400))\n', 'chance: a power of e, and not of 10')
G = '        gain = K * (1 - chance(ratings[winner], ratings[loser]))\n        ratings[winner] += gain\n        ratings[loser] -= gain\n'
add(S, G, G.replace('K * (1 - chance(ratings[winner], ratings[loser]))', 'K * chance(ratings[winner], ratings[loser])'), 'elo: a win that was expected moves the ratings most')
add(S, G, G.replace('K * (1 - chance(ratings[winner], ratings[loser]))', 'K * 0.5'), 'elo: every game moves the ratings by the same')
add(S, G, G.replace('        ratings[loser] -= gain\n', '        ratings[loser] -= gain / 2\n'), 'elo: the loser gives half of what the winner takes')
add(S, G, G.replace('        ratings[winner] += gain\n        ratings[loser] -= gain\n', '        ratings[winner] -= gain\n        ratings[loser] += gain\n'), 'elo: the loser gains')
add(S, '        if winner not in ratings:\n            ratings[winner] = START\n', '        if winner not in ratings:\n            ratings[winner] = START + 50\n', 'elo: a prompt that wins its first game begins higher')
W = '        wins[winner] = wins.get(winner, 0) + 1\n        wins[loser] = wins.get(loser, 0)\n        losses[loser] = losses.get(loser, 0) + 1\n        losses[winner] = losses.get(winner, 0)\n'
add(S, W, W.replace('wins.get(winner, 0) + 1', 'wins.get(winner, 0) + 2'), 'counts: a win counts twice')
add(S, W, W.replace('        wins[loser] = wins.get(loser, 0)\n', ''), 'counts: a prompt that never won is missing')
add(S, W, W.replace('losses[loser] = losses.get(loser, 0) + 1', 'losses[winner] = losses.get(winner, 0) + 1'), 'counts: the loss goes to the winner')
add(S, W, W.replace('        losses[winner] = losses.get(winner, 0)\n', '        losses[winner] = 0\n'), 'counts: a win wipes out the losses')
add(S, '        pair = tuple(sorted((winner, loser)))\n        met[pair] = met.get(pair, 0) + 1\n', '        pair = (winner, loser)\n        met[pair] = met.get(pair, 0) + 1\n', 'counts: a pair has two keys, one for each winner')
add(S, '        met[pair] = met.get(pair, 0) + 1\n', '        met[pair] = 1\n', 'counts: every pair is counted as one game')
add(S, '    if len(strengths) == 0:\n        return {}\n', '', 'centered: no guard for no strengths')
add(S, '        total += math.log(strengths[name])\n    middle = math.exp(total / len(strengths))\n', '        total += strengths[name]\n    middle = total / len(strengths)\n', 'centered: divided by the mean of the strengths')
add(S, '    middle = math.exp(total / len(strengths))\n', '    middle = math.exp(total)\n', 'centered: divided by the product of the strengths')
add(S, '        scaled[name] = strengths[name] / middle\n', '        scaled[name] = strengths[name] * middle\n', 'centered: multiplied where it should divide')
add(S, '        if wins[name] == 0 or losses[name] == 0:\n', '        if wins[name] == 0:\n', 'fit: a prompt that never lost is let through')
add(S, '        if wins[name] == 0 or losses[name] == 0:\n', '        if False:\n', 'fit: nothing is refused')
add(S, '            raise ValueError(f"{name} never won or never lost: no strength fits")\n', '            return {}\n', 'fit: no strengths, and no word, for a prompt that never won')
E = '                    expected += met.get(pair, 0) / (strengths[name] + strengths[other])\n'
add(S, E, '                    expected += met.get(pair, 0) / strengths[other]\n', 'fit: the strength of the prompt itself is left out')
add(S, E, '                    expected += met.get(pair, 0) / (strengths[name] * strengths[other])\n', 'fit: the two strengths are multiplied')
add(S, E, '                    expected += 1 / (strengths[name] + strengths[other])\n', 'fit: every pair counts as one game')
add(S, '                    pair = tuple(sorted((name, other)))\n', '                    pair = (name, other)\n', 'fit: a pair is looked up under two keys')
add(S, '            fresh[name] = wins[name] / expected\n', '            fresh[name] = losses[name] / expected\n', 'fit: the losses, and not the wins')
add(S, '            fresh[name] = wins[name] / expected\n', '            fresh[name] = expected / wins[name]\n', 'fit: the step is turned upside down')
add(S, '        fresh = centered(fresh)\n', '', 'fit: the strengths are not centered')
add(S, '        if moved < SMALL:\n            break\n', '        if moved < 1:\n            break\n', 'fit: the rounds end as soon as a step is under 1')
add(S, '    for _ in range(ROUNDS):\n', '    for _ in range(3):\n', 'fit: three rounds')
add(S, '        strengths = fresh\n        if moved < SMALL:', '        if moved < SMALL:', 'fit: the new strengths are thrown away')
add(S, '        pairs.append((-scores[name], name))\n', '        pairs.append((scores[name], name))\n', 'ranked: the lowest score first')
add(S, '    pairs.sort()\n', '', 'ranked: the names are not sorted')
add(S, '        parts.append(f"{name} {scores[name]:.{digits}f}")\n', '        parts.append(f"{name} {scores[name]:.{digits + 1}f}")\n', 'line: one decimal too many')
add(S, '    return ", ".join(parts)\n', '    return "; ".join(parts)\n', 'line: the parts are joined with another mark')
add(S, '    BACK = GAMES[::-1]\n', '    BACK = GAMES[:]\n', 'demonstration: the file is not turned around')
add(S, '    print("  " + line(elo(BACK), 1))\n', '    print("  " + line(elo(GAMES), 1))\n', 'demonstration: the second line is the first once more')
add(S, '    share = strengths[best] / (strengths[best] + strengths[second])\n', '    share = strengths[best] / strengths[second]\n', 'demonstration: the chance is the ratio of two strengths')
add(S, '    best, second = ranked(strengths)[0], ranked(strengths)[1]\n', '    best, second = ranked(strengths)[0], ranked(strengths)[2]\n', 'demonstration: the first place is compared with the third')
add(S, '    print("  " + line(fit(GAMES), 2))\n', '    print("  " + line(fit(GAMES), 1))\n', 'demonstration: the strengths lose a decimal')

A = 'practice_answer.py'
R = '''    total = 0.0
    for name in strengths:
        total += math.log10(strengths[name])
    middle = total / len(strengths)
    ratings = {}
    for name in strengths:
        ratings[name] = 1000 + 400 * (math.log10(strengths[name]) - middle)
    return ratings
'''
add(A, R, R.replace('total += math.log10(strengths[name])', 'total += math.log(strengths[name])'), 'practice answer: the mean is taken of another log')
add(A, R, R.replace('1000 + 400 * (math.log10(strengths[name]) - middle)', '1000 + 200 * (math.log10(strengths[name]) - middle)'), 'practice answer: 200 points for ten times the strength')
add(A, R, R.replace('1000 + 400 * (math.log10(strengths[name]) - middle)', '1500 + 400 * (math.log10(strengths[name]) - middle)'), 'practice answer: a mean of 1500')
add(A, R, R.replace('(math.log10(strengths[name]) - middle)', '(math.log10(strengths[name]) + middle)'), 'practice answer: the mean is added')
add(A, R, R.replace('    middle = total / len(strengths)\n', '    middle = 0.0\n'), 'practice answer: no centering')
add(A, R, R.replace('(math.log10(strengths[name]) - middle)', '(math.log(strengths[name]) - middle)'), 'practice answer: the wrong log for the rating')
add(A, R, R.replace('    ratings = {}\n', '    ratings = strengths\n'), 'practice answer: the strengths that were handed over are changed')
add(A, '    print(line(on_the_elo_scale(fit(games)), 1))\n', '    print(line(fit(games), 1))\n', 'practice answer: the strengths are printed as they are')
add(A, '            fresh[name] = wins[name] / expected\n', '            fresh[name] = losses[name] / expected\n', 'practice answer: its copy of the fit takes the losses')

P = 'starter.py'
add(P, '    return strengths\n\n\nif __name__', '    return {}\n\n\nif __name__', 'starter: as shipped nothing comes back')
add(P, '    if abs(got["plain"] - 1000) > 1e-9 or abs(got["steps"] - 1000) > 1e-9:\n', '    if got == "never":\n', 'starter: the first check is switched off')
add(P, '    if abs(got["steps"] - got["plain"] - 400) > 1e-9:\n', '    if got == "never":\n', 'starter: the check of 400 points is switched off')
add(P, '    if abs(got["steps"] + got["plain"] - 2000) > 1e-9:\n', '    if got == "never":\n', 'starter: the check of the mean is switched off')
add(P, '    if given != {"plain": 1.0, "steps": 10.0}:\n', '    if given == "never":\n', 'starter: the check of the strengths handed over is switched off')
add(P, '        scaled[name] = strengths[name] / middle\n', '        scaled[name] = strengths[name] * middle\n', 'starter: its copy of centered multiplies')
add(P, 'plain>brief, plain>strict, strict>brief, plain>strict\n"""', 'plain>brief, plain>strict, strict>brief, strict>plain\n"""', 'starter: the last game goes the other way')

out = pathlib.Path(sys.argv[1])
out.write_text(json.dumps(M, indent=1), encoding='utf-8')
print(len(M), 'mutations written to', out)
