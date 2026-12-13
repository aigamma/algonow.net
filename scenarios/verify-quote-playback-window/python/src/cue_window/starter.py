def coverage(cue, clip):
    start, end = cue
    left, right = clip
    if start >= end or left >= right:
        raise ValueError("Each interval needs positive duration")

    seconds = min(end, right) - max(start, left)
    if seconds <= 0:
        return "miss"
    if seconds == end - start:
        # --- practice begins ---
        # TODO: Require at least one second before the cue for a whole clip.
        raise NotImplementedError("Complete the practice change.")
        # --- practice ends ---
    return "partial"


CUE = (12, 18)
CLIPS = [(6, 12), (9, 15), (12, 18), (8, 20), (18, 22)]

if __name__ == "__main__":
    result = []
    for clip in CLIPS:
        result.append(coverage(CUE, clip))
    print(result)
    assert result == ["miss", "partial", "no lead-in", "whole", "miss"]
    print("OK")
