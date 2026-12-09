# Lake Peigneur - soundtrack cue sheet

All sound is original: synthesized in numpy/scipy by `sfx_gen.py` / `instruments.py`, placed by `sfx.py` / `music.py`, mixed lean (`render_cache.py` + `lean_mix.py` + ffmpeg limiter) to avoid OOM on a busy VM.
Voice = `voice/voice.wav` (avocado_v2:vdc_3756, speed 135), gain only. Music +3 dB standard section targets (ducked under speech), SFX events -6 dB under naive level, ambience beds unreduced.

## Master
- mix.wav: **-14.0 LUFS** integrated, true peak **-1.3 dBFS** (ffmpeg ebur128 verified; ceiling spec -1.2 dBTP), 48 kHz stereo 24-bit, exactly 65.735 s.
- Premaster -20.0 LUFS / TP -2.4; master gain +6.7 dB into ffmpeg alimiter (limit 0.85). Stems at +6.7 dB pre-limiter gain.
- Voice stem reference -20.20 LUFS before master gain.
- Music dead stops: drill breaks through (18.286 s, silent through torrent/alarm, returns 28.15 s miners escape) and air blasts from shafts (53.44 s, returns 56.5 s nobody died).

## Music cues
| time s | cue |
|---|---|
| 0.00 | hook: theme A1-A2 tutti, 7 whistlers, tuba/after-beats/snare; snare fill 3.0-3.95 under 'vanished down it.' |
| 4.45 | setting: theme A1-A2 light (glock + fife, tuba on 1/3, horns on 2/4, light snare) |
| 8.40 | full band: theme A3-A4 (cymbal) under the salt caverns, routine |
| 12.45 | action march: Texaco rig hunting oil, drill stuck (theme repeats); whirlpool march returns 31.95 |
| 17.35 | action: snare roll crescendo into the dead stop as the drill breaks through |
| 18.29 | DEAD STOP on broke through - music silent through torrent and alarm |
| 28.15 | warm return: pad + vibes as all fifty-five miners escape; march under whirlpool/tug/fisherman |
| 42.75 | analogy: music-box theme A1 over the bathtub-plug analogy |
| 46.95 | canal reversed + waterfall: march returns, 6 whistlers, theme A1-A4 |
| 53.44 | DEAD STOP as air blasts from the shafts - held breath before nobody died |
| 56.50 | warm pad returns: incredibly, nobody died; barges pop up like corks |
| 61.35 | callback: lake refilled, relaxed swung version, vibes, walking pizzicato bass, brushes |
| 65.15 | final Bb chord on pulled its plug, rings out to the end |

## SFX cues
| time s | frame | cue | what | kind | naive LU | applied LU | measured rel voice |
|---|---|---|---|---|---|---|---|
| 0.00 | 0 | amb_farm | sea air: breeze, gulls, water (hook-setting) | bed | -29 | -29.0 | -29.0 |
| 1.09 | 33 | bell_knock | rescue bell knocks on the hull (hook) | event | -8 | -14.0 | -14.0 |
| 3.99 | 120 | family_murmur | lakeside murmur + birds, Louisiana | event | -10 | -16.0 | -16.1 |
| 8.90 | 267 | warning_clank | salt cavern: pick clanks + cart rattle | event | -7 | -13.0 | -13.0 |
| 18.29 | 549 | amb_blast | mine rumble bed (drill broke through) | bed | -18 | -18.0 | -18.0 |
| 18.29 | 549 | impact_boom | drill breakthrough: soft thud, then quiet | event | -12 | -18.0 | -18.0 |
| 20.04 | 601 | doors_smash | fresh water rushes into the mine (no voices) | event | -5 | -11.0 | -11.0 |
| 23.59 | 708 | release_clank | electrician alarm: bell tap + clink | event | -10 | -16.0 | -16.0 |
| 28.09 | 843 | amb_farm2 | lake air returns (escape-whirlpool-canal-refill) | bed | -30 | -30.0 | -30.0 |
| 31.67 | 950 | exploded_hit | whirlpool opens: splash + cable clink | event | -6 | -12.0 | -12.0 |
| 32.15 | 964 | house_wreck | whirlpool throat: strain whoosh + soft thud | event | -5 | -11.0 | -11.0 |
| 36.16 | 1085 | cat_bell | tugboat bell (gentle, far) | event | -16 | -22.0 | -22.0 |
| 42.53 | 1276 | squeeze_creak | bathtub plug chain creak | event | -9 | -15.0 | -15.0 |
| 44.02 | 1321 | hands_strain | plug pulled: soft whoosh + drain swirl | event | -10 | -16.0 | -16.0 |
| 45.66 | 1370 | fall_whistle | canal reverses: water whoosh + splash | event | -6 | -12.0 | -12.0 |
| 56.39 | 1692 | empty_swell | relief swell: nobody died | event | -10 | -16.0 | -16.0 |
| 58.23 | 1747 | chickens_gone | shore murmur as barges refloat | event | -13 | -19.0 | -19.3 |
| 58.23 | 1747 | survived_clank | barges refloat: quiet hull clanks | event | -11 | -17.0 | -17.0 |
| 60.91 | 1827 | empty_pop | barges pop up like corks + relief | event | -5 | -11.0 | -11.0 |
| 61.23 | 1837 | crater_steps | shore steps as the lake refills | event | -16 | -22.0 | -22.0 |
| 62.03 | 1861 | theatre_step | quiet deck step 2/3 on Sailfish | event | -16 | -22.0 | -22.0 |
| 62.83 | 1885 | theatre_step | quiet deck step 3/3 on Sailfish | event | -16 | -22.0 | -22.0 |
| 64.84 | 1945 | final_chime | soft triangle chime on the final chord | event | -12 | -18.0 | -18.0 |
