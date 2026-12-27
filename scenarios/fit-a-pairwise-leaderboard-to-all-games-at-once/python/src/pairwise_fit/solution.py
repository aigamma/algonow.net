"""Fit a pairwise leaderboard to all games at once.

Orbit compares four versions of a prompt in pairs: a person reads the
answers of two of them and says which one is better. That is a game, and
the file has forty. The leaderboard that shipped kept an Elo rating for
each prompt and moved it after every game, in the order of the file. Read
from its last game to its first, the same file put another prompt in first
place.

The rule: a strength is fit to all games at once, so that their order
cannot matter. One step is repeated until no strength moves: the strength
of a prompt is its wins, divided by the games it would be expected to win
at a strength of one. And a prompt that never won, or never lost, has no
strength that fits, and is refused.

Run alone: python solution.py
"""
import math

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
START = 1000.0     # the rating that a prompt begins with
K = 32.0           # how far one game can move a rating
ROUNDS = 1000      # the most rounds that the fit takes
SMALL = 1e-9       # the fit ends when no strength moves more than this


def games_of(text):
    """The games of a file as (winner, loser) pairs, in their order."""
    games = []
    for word in text.replace(",", " ").split():
        winner, loser = word.split(">")
        games.append((winner, loser))
    return games


def chance(mine, theirs):
    """Elo: the chance that a rating beats another one. 400 points more
    are ten wins for one loss."""
    return 1 / (1 + 10 ** ((theirs - mine) / 400))


def elo(games):
    """What shipped: a rating for each prompt, moved after every game by
    how much the result was a surprise."""
    ratings = {}
    for winner, loser in games:
        if winner not in ratings:
            ratings[winner] = START
        if loser not in ratings:
            ratings[loser] = START
        gain = K * (1 - chance(ratings[winner], ratings[loser]))
        ratings[winner] += gain
        ratings[loser] -= gain
    return ratings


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


if __name__ == "__main__":
    GAMES = games_of(FILE)
    BACK = GAMES[::-1]
    print(f"{len(counts(GAMES)[0])} prompts and {len(GAMES)} games; "
          f"a game is won by one of two prompts")
    print()
    print("Elo, game by game, in the order of the file:")
    print("  " + line(elo(GAMES), 1))
    print("Elo, game by game, with the file turned around:")
    print("  " + line(elo(BACK), 1))
    print("fit to all games at once, in either order:")
    print("  " + line(fit(GAMES), 2))

    first, back = ranked(elo(GAMES))[0], ranked(elo(BACK))[0]
    strengths = fit(GAMES)
    best, second = ranked(strengths)[0], ranked(strengths)[1]
    share = strengths[best] / (strengths[best] + strengths[second])
    print()
    print(f"first place by Elo: {first}, and {back} with the file turned around")
    print(f"first place by the fit: {best}, and {ranked(fit(BACK))[0]} "
          f"with the file turned around")
    print(f"by the fit, {best} beats {second} in {100 * share:.0f} of 100 games")

    assert chance(1000, 1000) == 0.5 and abs(chance(1400, 1000) - 10 / 11) < 1e-12
    assert abs(sum(elo(GAMES).values()) - 4 * START) < 1e-6, "Elo gives what it takes"
    assert first != back, "Elo names another first place for the file turned around"
    logs = 0.0
    for name in strengths:
        assert abs(strengths[name] - fit(BACK)[name]) < 1e-9, "the fit does not"
        assert strengths[name] > 0, "a strength is over 0"
        logs += math.log(strengths[name])
    assert abs(logs) < 1e-9, "the logs of the strengths add up to 0"
    print("OK")
