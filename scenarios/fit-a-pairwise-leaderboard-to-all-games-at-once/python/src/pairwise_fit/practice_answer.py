"""Answer to the practice variation: the strengths as ratings, with 400
points for ten times the strength and a mean of 1000. Everything outside
the marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
import math
import sys

# Every game of the file, in its order: the winner, then the loser.
FILE = """
steps>plain, plain>steps, plain>brief, plain>brief, brief>steps, plain>brief,
plain>steps, steps>brief, plain>steps, plain>steps, brief>plain, plain>brief,
brief>plain, steps>plain, steps>brief, brief>plain, steps>plain, plain>brief,
steps>plain, steps>plain, steps>plain, brief>steps, steps>plain, strict>brief,
plain>steps, strict>plain, strict>brief, steps>brief, strict>steps, steps>plain,
steps>strict, steps>plain, steps>plain, strict>plain, strict>brief, plain>steps,
plain>brief, plain>strict, strict>brief, plain>strict
"""
ROUNDS = 1000      # the most rounds that the fit takes
SMALL = 1e-9       # the fit ends when no strength moves more than this


def games_of(text):
    """The games of a file as (winner, loser) pairs, in their order."""
    games = []
    for word in text.replace(",", " ").split():
        winner, loser = word.split(">")
        games.append((winner, loser))
    return games


def counts(games):
    """For each prompt its wins and its losses, and for each pair of
    prompts its games. A pair is its two names in the order of the
    alphabet, so that each pair has one key."""
    wins, losses, met = {}, {}, {}
    for winner, loser in games:
        wins[winner] = wins.get(winner, 0) + 1
        wins[loser] = wins.get(loser, 0)
        losses[loser] = losses.get(loser, 0) + 1
        losses[winner] = losses.get(winner, 0)
        pair = tuple(sorted((winner, loser)))
        met[pair] = met.get(pair, 0) + 1
    return wins, losses, met


def centered(strengths):
    """The strengths divided by one number, so that the mean of their logs
    is 0. Only the ratio of two strengths means anything."""
    if len(strengths) == 0:
        return {}
    total = 0.0
    for name in strengths:
        total += math.log(strengths[name])
    middle = math.exp(total / len(strengths))
    scaled = {}
    for name in strengths:
        scaled[name] = strengths[name] / middle
    return scaled


def fit(games):
    """The rule: a strength for each prompt, fit to all games at once. A
    prompt with a strength of 2 beats one with a strength of 1 in two
    games of three."""
    wins, losses, met = counts(games)
    for name in wins:
        if wins[name] == 0 or losses[name] == 0:
            raise ValueError(f"{name} never won or never lost: no strength fits")
    strengths = {}
    for name in wins:
        strengths[name] = 1.0
    for _ in range(ROUNDS):
        fresh = {}
        for name in strengths:
            expected = 0.0
            for other in strengths:
                if other != name:
                    pair = tuple(sorted((name, other)))
                    expected += met.get(pair, 0) / (strengths[name] + strengths[other])
            fresh[name] = wins[name] / expected
        fresh = centered(fresh)
        moved = 0.0
        for name in fresh:
            moved = max(moved, abs(fresh[name] - strengths[name]))
        strengths = fresh
        if moved < SMALL:
            break
    return strengths


def ranked(scores):
    """The names, the highest score first; equal scores by name."""
    pairs = []
    for name in scores:
        pairs.append((-scores[name], name))
    pairs.sort()
    names = []
    for score, name in pairs:
        names.append(name)
    return names


def line(scores, digits):
    """The names with their scores, the highest first, as one line."""
    parts = []
    for name in ranked(scores):
        parts.append(f"{name} {scores[name]:.{digits}f}")
    return ", ".join(parts)


# --- answer begins ---
def on_the_elo_scale(strengths):
    """The strengths as ratings, in a new dictionary: 400 points more for
    ten times the strength, and a mean of 1000."""
    total = 0.0
    for name in strengths:
        total += math.log10(strengths[name])
    middle = total / len(strengths)
    ratings = {}
    for name in strengths:
        ratings[name] = 1000 + 400 * (math.log10(strengths[name]) - middle)
    return ratings
# --- answer ends ---


if __name__ == "__main__":
    got = on_the_elo_scale({"plain": 5.0, "steps": 5.0})
    if abs(got["plain"] - 1000) > 1e-9 or abs(got["steps"] - 1000) > 1e-9:
        print(f"NOT OK: two prompts of one strength are both at 1000; got {got}")
        sys.exit(1)
    got = on_the_elo_scale({"plain": 1.0, "steps": 10.0})
    if abs(got["steps"] - got["plain"] - 400) > 1e-9:
        print(f"NOT OK: ten times the strength is 400 points more; got {got}")
        sys.exit(1)
    if abs(got["steps"] + got["plain"] - 2000) > 1e-9:
        print(f"NOT OK: the mean of the ratings is 1000; got {got}")
        sys.exit(1)
    given = {"plain": 1.0, "steps": 10.0}
    on_the_elo_scale(given)
    if given != {"plain": 1.0, "steps": 10.0}:
        print(f"NOT OK: the strengths that were handed over stay as they were; now {given}")
        sys.exit(1)

    games = games_of(FILE)
    print(f"{len(games)} games, fit at once, and put on the scale of Elo\n")
    print(line(on_the_elo_scale(fit(games)), 1))
    print("OK")
