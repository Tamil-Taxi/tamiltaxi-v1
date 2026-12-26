"""Makes the request ringtone (our own tune, no licence needed): android/src/main/res/raw/tt_offer_ring.ogg.

Run from the package folder: python3 tool/make_ring.py (needs ffmpeg).
"""
import math
import struct
import subprocess

RATE = 44100
# (start s, frequency Hz): two rising calls, then a short rest. 1-3 kHz overtones carry over road noise.
NOTES = [(t + i * 0.13, f) for t in (0.0, 0.62) for i, f in enumerate((784, 988, 1175, 1568))]
LENGTH = 1.7

samples = [0.0] * int(RATE * LENGTH)
for start, freq in NOTES:
    for n in range(int(RATE * 0.4)):
        i = int(start * RATE) + n
        if i >= len(samples):
            break
        t = n / RATE
        env = min(1.0, t / 0.004) * math.exp(-t * 7) * min(1.0, (0.4 - t) / 0.02)
        samples[i] += env * sum(a * math.sin(2 * math.pi * freq * h * t) for h, a in ((1, 1.0), (2, 0.6), (3, 0.3)))

# Soft clipping: louder on a small phone speaker.
pcm = b''.join(struct.pack('<h', int(32000 * math.tanh(1.8 * s))) for s in samples)
subprocess.run(
    ['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(RATE), '-ac', '1', '-i', '-',
     '-c:a', 'libvorbis', '-q:a', '5', 'android/src/main/res/raw/tt_offer_ring.ogg'],
    input=pcm, check=True)
