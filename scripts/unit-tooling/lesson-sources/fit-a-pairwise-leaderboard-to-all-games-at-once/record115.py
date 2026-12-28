"""Run with the repository as the working directory."""
import json, pathlib
description = "The same forty games in another order put another prompt first. A worked Python example fits strengths to all games at once, so the order cannot matter."
record = {
  "slug": "fit-a-pairwise-leaderboard-to-all-games-at-once",
  "title": "Fit a pairwise leaderboard to all games at once, so that the order of the games cannot change who is first",
  "pageTitle": "Fit a pairwise leaderboard to all games at once",
  "description": description,
  "summary": "Orbit compares four versions of a prompt in pairs, and a person says which of two answers is better. The leaderboard that shipped moved an Elo rating after every game, in the order of the file; read from its last game to its first, the same forty results put another prompt first. A worked Python example fits a strength for each prompt to all games at once, by repeating one step until nothing moves, and refuses a prompt that never won or never lost: the fit is the same for both orders. A text split twice, a power of ten, get with a default, a sorted pair as a key, math.log and math.exp, a loop with a limit and break, a slice with a step of -1, an animation of the ratings game by game, and one practice variation that puts the strengths on the scale of Elo.",
  "track": "evaluation",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "A ranking from pairwise games that does not depend on their order",
    "The Elo chance as a power of ten, and a rating moved after every game",
    "A fit by a step that is repeated until nothing moves, with a limit and break",
    "get with a default to count, and a sorted pair as one key for two orders",
    "math.log and math.exp to center numbers of which only the ratio counts",
    "math.log10, and a new dictionary in place of the one handed over (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]), len(record["summary"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
pathlib.Path('build/records/fit-a-pairwise-leaderboard-to-all-games-at-once.json').write_text(text, encoding='utf-8')
print('written')
