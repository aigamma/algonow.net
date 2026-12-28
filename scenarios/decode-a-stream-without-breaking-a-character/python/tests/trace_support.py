"""The trace that the animation must replay, derived from the lesson files:
the bytes of the reply and the characters that they spell, the reads, the
text that each read gives when it is decoded alone and when it is decoded
in step, how many bytes wait after each read, what happens when the
stream stops early, and both versions of the practice variation."""
from stream_decode import practice_answer, solution, starter

EARLY = 3


def told(function, reads):
    """What a function gives for a stream: its texts, or the name of the error that it raises."""
    try:
        return function(reads)
    except UnicodeDecodeError as error:
        return f"UnicodeDecodeError: {error.reason}"


def derive_trace():
    data = solution.REPLY.encode("utf-8")
    reads = solution.reads_of(data, solution.CUTS)
    alone = solution.decoded_alone(reads)
    in_step = solution.decoded_in_step(reads)
    characters = []
    place = 0
    for character in solution.REPLY:
        size = len(character.encode("utf-8"))
        characters.append([character, place, place + size])
        place += size
    rows = []
    start = arrived = sent = 0
    for read, one, other in zip(reads, alone, in_step, strict=True):
        arrived += len(read)
        sent += len(other.encode("utf-8"))
        rows.append({"start": start, "end": start + len(read), "alone": one, "marks": one.count(solution.MARK), "step": other, "kept": arrived - sent})
        start += len(read)
    return {"reply": solution.REPLY, "bytes": list(data), "cuts": list(solution.CUTS), "characters": characters, "reads": rows,
            "shipped": {"text": "".join(alone), "marks": solution.marks(alone)}, "rule": {"text": "".join(in_step), "marks": solution.marks(in_step), "same": "".join(in_step) == solution.REPLY},
            "early": {"reads": EARLY, "result": told(solution.decoded_in_step, reads[:EARLY])},
            "practice": {name: {"reads": [list(read) for read in stream], "shipped": told(starter.relayed, stream), "answer": told(practice_answer.relayed, stream)} for name, stream in starter.STREAMS.items()}}
