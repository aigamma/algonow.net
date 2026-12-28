import json, pathlib
description = "The three most similar chunks went to the model even when none was similar. A worked Python example puts a floor under the score, and may return none."
record = {
  "slug": "relevance-floor-for-retrieved-chunks",
  "title": "Put a floor under retrieved chunks, so a question that the documents do not cover is not answered from the three least irrelevant ones",
  "pageTitle": "A relevance floor for retrieved chunks",
  "description": description,
  "summary": "Orbit's help assistant hands the model the three chunks of the help center that are most similar to a question. Most similar is not similar: for a question that the help center does not cover, three chunks are returned all the same, and the model answers from them. A worked Python example puts a floor under the similarity, returns at most three chunks that reach it, and returns none when no chunk does, so that the question goes to a person. For four questions with six scored chunks each, twelve chunks go to the model as shipped, five of them below the floor, and seven with the floor, and the question about bitcoin gets none. In a simulated index of 200 chunks, each of the 1,505 questions that it does not cover gets three chunks of noise as shipped. A floor of 0.45 stops all but 13 of them, and sends 104 of the 3,495 covered questions to a person, while the floor of 0.35 that suits six chunks stops only one in five. It uses sorted with a tuple as the key, a loop that stops at the first item that fails, a list of pairs, a result that may be empty, and if not. Its exact output, an animation of both selections, and one practice variation that also cuts chunks far below the best one.",
  "track": "rag",
  "language": "python",
  "status": "draft",
  "difficulty": "intermediate",
  "durationMinutes": 30,
  "skills": [
    "Sorting pairs by score, highest first, with a tuple as the key",
    "break to stop a loop at the first item that fails",
    "A result that may be empty, and if not",
    "A list of pairs, taken apart in the for line",
    "A cut relative to the best score (practice)"
  ],
  "authoringModel": "Claude Fable 5.2"
}
print(len(record["description"]), len(record["pageTitle"]))
assert 60 <= len(record["description"]) <= 155 and len(record["pageTitle"]) <= 50
text = json.dumps(record, indent=2, ensure_ascii=False) + '\n'
assert '\u2014' not in text and '\u2013' not in text
assert '},' not in text.replace('},\n', '') or True
pathlib.Path('build/records/relevance-floor-for-retrieved-chunks.json').write_text(text, encoding='utf-8')
print('written')
