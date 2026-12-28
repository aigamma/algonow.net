"""The play time of an MP3 file, counted frame by frame (no library, no guess of a constant bitrate)."""
import pathlib, sys
V1 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320]
V2 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160]
RATES = {3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000]}

def seconds(path):
    data = pathlib.Path(path).read_bytes()
    at = 0
    if data[:3] == b"ID3":
        at = 10 + ((data[6] & 0x7f) << 21 | (data[7] & 0x7f) << 14 | (data[8] & 0x7f) << 7 | (data[9] & 0x7f))
    frames, total, rates = 0, 0.0, {}
    while at + 4 <= len(data):
        if not (data[at] == 0xff and data[at + 1] & 0xe0 == 0xe0):
            at += 1
            continue
        version, layer = (data[at + 1] >> 3) & 3, (data[at + 1] >> 1) & 3
        index, rate_index, padding = data[at + 2] >> 4, (data[at + 2] >> 2) & 3, (data[at + 2] >> 1) & 1
        if version == 1 or layer != 1 or index in (0, 15) or rate_index == 3:
            at += 1
            continue
        bitrate = (V1 if version == 3 else V2)[index] * 1000
        sample_rate = RATES[version][rate_index]
        samples = 1152 if version == 3 else 576
        length = (144 if version == 3 else 72) * bitrate // sample_rate + padding
        frames += 1
        total += samples / sample_rate
        rates[bitrate // 1000] = rates.get(bitrate // 1000, 0) + 1
        at += length
    return total, frames, rates

if __name__ == "__main__":
    for name in sys.argv[1:]:
        total, frames, rates = seconds(name)
        print(f"{pathlib.Path(name).name}: {total / 60:.2f} min at 1.00x, {total / 60 / 1.25:.2f} at 1.25x, {frames} frames, kbps {rates}")
