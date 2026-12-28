"""Run from the lesson's python directory: the numbers of the seeded world, before they are pinned."""
import sys
sys.path.insert(0, 'src'); sys.path.insert(0, 'tests')
import lesson_support as ls
from left_pad.solution import alone, generate, pad, same
from left_pad import practice_answer, starter

for seed in (ls.RUN["seed"], ls.RUN["seed"] + 1):
    model, given = ls.model(seed), ls.prompts(seed)
    asked = [prompt for prompt, rest in given]
    rests = [rest for prompt, rest in given]
    limit = ls.RUN["limit"]
    wanted = alone(model, asked, limit)
    lengths = {}
    for prompt in asked:
        lengths[len(prompt)] = lengths.get(len(prompt), 0) + 1
    print(f"seed {seed}: {len(asked)} prompts, lengths {dict(sorted(lengths.items()))}; alone the model writes the held out words for {same(wanted, rests)}; empty answers alone {sum(1 for answer in wanted if not answer)}")
    for size in (2, 4, 8, 16):
        right = left = longest = longest_right = score_right = score_left = empty = steps = 0
        for start in range(0, len(asked), size):
            batch = asked[start:start + size]
            got_right = generate(model, pad(batch, "right"), limit)
            got_left = generate(model, pad(batch, "left"), limit)
            width = max(len(prompt) for prompt in batch)
            steps += max(len(answer) for answer in got_left) + 1
            for place, prompt in enumerate(batch):
                right += 1 if got_right[place] == wanted[start + place] else 0
                left += 1 if got_left[place] == wanted[start + place] else 0
                score_right += 1 if got_right[place] == rests[start + place] else 0
                score_left += 1 if got_left[place] == rests[start + place] else 0
                empty += 1 if not got_right[place] else 0
                if len(prompt) == width:
                    longest += 1
                    longest_right += 1 if got_right[place] == wanted[start + place] else 0
        print(f"   batches of {size:>2}: right padding the same as alone {right} (longest of their batch {longest_right} of {longest}; empty answers {empty}), left {left}; held out words right {score_right}, left {score_left}; steps {steps}")
    print("   steps one prompt at a time:", sum(len(answer) + 1 for answer in wanted))
    # batches of prompts of one length each: no pad is needed
    by_length = sorted(range(len(asked)), key=lambda place: (len(asked[place]), place))
    for size in (8,):
        right = pads = 0
        for start in range(0, len(asked), size):
            places = by_length[start:start + size]
            batch = [asked[place] for place in places]
            got = generate(model, pad(batch, "right"), limit)
            pads += sum(max(len(prompt) for prompt in batch) - len(prompt) for prompt in batch)
            right += sum(1 for at, place in enumerate(places) if got[at] == wanted[place])
        unsorted_pads = sum(sum(max(len(p) for p in asked[start:start + size]) - len(p) for p in asked[start:start + size]) for start in range(0, len(asked), size))
        print(f"   sorted by length, batches of {size}: right padding the same as alone {right}; pads {pads}, where the unsorted batches have {unsorted_pads}")
    # the practice variation: a context of 3 tokens
    for width in (2, 3, 4):
        long = [place for place, prompt in enumerate(asked) if len(prompt) > width]
        at_end = [starter.fit(asked[place], width) for place in long]
        at_start = [practice_answer.fit(asked[place], width) for place in long]
        full = [wanted[place] for place in long]
        print(f"   width {width}: {len(long)} prompts are too long; cut at the end {same(alone(model, at_end, limit), full)} get the answer of the whole prompt, cut at the start {same(alone(model, at_start, limit), full)}")
