# Lake Peigneur picture/sound timeline. DUR is the measured voice.wav
# duration; every beat is anchored to words.json / sentences.json.
import json
import os
import wave

FPS = 30
_HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(_HERE)
VOICE = os.path.join(ROOT, "voice", "voice.wav")


def _voice_dur():
    with wave.open(VOICE, "rb") as w:
        return w.getnframes() / w.getframerate()


DUR = _voice_dur()                       # 65.735 s (measured)
TOTAL = int(round(DUR * FPS))
fr = lambda f: f / FPS

WORDS = json.load(open(os.path.join(ROOT, "voice", "words.json"), encoding="utf-8"))


def word_start(word, occurrence=0):
    hits = [w for w in WORDS if w["word"] == word]
    return float(hits[occurrence]["start"])


def word_end(word, occurrence=0):
    hits = [w for w in WORDS if w["word"] == word]
    return float(hits[occurrence]["end"])


# sentence starts (exact, from sentences.json) -- the reliable anchors
SENT = {0: 0.0, 1: 3.993, 2: 8.901, 3: 12.868, 4: 16.651, 5: 20.042, 6: 23.589, 7: 25.959, 8: 28.094, 9: 31.668, 10: 35.582, 11: 38.737, 12: 40.662, 13: 42.535, 14: 45.664, 15: 49.474, 16: 53.44, 17: 56.386, 18: 58.232, 19: 61.231, 20: 64.15}

# ---- anchors from the narration (words.json / sentences.json) ----
# Legacy names kept so music.py / sfx.py / mix.py need no structural changes.
HOOK_END = SENT[1]                       # setting: shallow lake
SETTING_END = SENT[3]                    # Texaco rig sentence
HOOP = SENT[2]
SLIP = SENT[2]                           # salt caverns
BURST = 23.589                           # Luckily, electrician spotted torrent
BURST_SENT = 25.959                      # Unluckily, draining itself
BLAST = SENT[9]                          # whirlpool opened
WALL = 32.148                            # whirlpool word
GALLONS = SENT[5]                        # fresh water rushed in
WAVE = SENT[14]                          # canal reversed
TEA = 36.161                             # tugboat word
WAKE = SENT[18]                          # barges popped up
SNAP = 18.286                            # drill broke through, thud then quiet
DIED2 = SENT[19]                         # lake refilled
LUCKILY = SENT[6]
UNLUCKY = SENT[7]
VAT = SENT[13]                           # bathtub plug analogy
HOOPS = SENT[13]
STRAIN = 44.017                          # plug pulled
BALLOON = 56.386                         # incredibly, nobody died
POP = 60.912                             # iron corks
AFTER = SENT[18]                         # barges refloated
CENTURY = SENT[19]
THEATRE = SENT[19]                       # lake refilled
STILL = SENT[19]
END = DUR

# music dropout: dead stop on the drill breaking through, silent
# through the torrent/alarm, returning as the miners escape.
QUAKE = 18.286                           # "broke through"
DROPOUT_START = QUAKE
RETURN = SENT[8]                         # miners escaped, music returns
CRASH = 32.148                           # whirlpool
BOWL_ANALOGY = SENT[13]
LAKE = SENT[19]                          # refilled callback

SECTIONS = [
    ("hook", 0.0, HOOK_END),
    ("setting", HOOK_END, SETTING_END),
    ("action", SETTING_END, QUAKE),
    ("dropout", QUAKE, RETURN),
    ("return", RETURN, BOWL_ANALOGY),
    ("bowl", BOWL_ANALOGY, AFTER),
    ("consequence", AFTER, LAKE),
    ("callback", LAKE, DUR),
]


def words(path):
    return json.load(open(path, encoding="utf-8"))
