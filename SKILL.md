---
name: "die-welt-in-30"
description: Makes "Die Welt in 30" — a German 30-second cartoon news short with a fixed reporter character, from today's world news to a finished, captioned 1080x1920 MP4, ready for the user to upload to YouTube Shorts and Instagram Reels. Use for scheduled news runs and any request for a news short or "Die Welt in 30" episode.
---

# Die Welt in 30: news → script → voice → finished MP4 → ready to post

One episode = one news story told in ~30 s by our reporter (blond, round glasses, navy suit, red tie, "30s" mic). The reporter sits at the studio desk; between studio shots the video cuts to cartoon scene templates (globe with a pin, city crowd, government building, market board, weather, a big number on the studio screen) and, where a free photo exists, a real photo framed on the studio photo wall. Everything is rendered by the kit in this folder: flat cartoon cards in a toon-shaded 3D world with ink outlines, gliding cameras, 1080x1920, 30 fps, exactly as long as the voice. Music is one of the user's four beds (`kit/beds/`) at **50 % of the voice level**; SFX at 50 % or less. Captions are always burned in. Language: German.

## Hard rules
- **Accuracy first.** Only stories confirmed by at least two reputable outlets (e.g. tagesschau.de, dpa, Reuters, AP, BBC, ZDF, Spiegel, FAZ, SZ, NZZ, ORF) and published within the last 12 hours. Every number, name and place in the script must appear in a source you opened. Attribute claims ("laut Polizei", "nach Angaben der Regierung"). No speculation, no rumours, no "angeblich" stories.
- **Neutral.** No opinion, no judgement of parties, politicians, governments or candidates, no loaded words. Give the facts and, for political stories, the main position of each side in one neutral clause. Never tell viewers how to think or vote.
- **Real people are never drawn.** Politicians and other real persons may be named in the voice, but they never appear as characters, caricatures, on signs or in photos. Show places, buildings, maps, numbers and generic crowds instead. No real logos, party symbols or brand mascots.
- **Disasters, wars, attacks, deaths:** sober only. Bed `sad` or `standard`; reporter `sad`, `standard` or `focused`; scenes `globe`, `number`, `weather` (natural events only), `studio` and `photo` (only a neutral photo of the place or region as it normally looks — never damage, victims, weapons, military or the event itself). Never `happy`, `angry`, `unconscious`, `pressure`, `astonished`; no crowds, no jokes, no comic SFX (`"tone": "serious"`), no depiction of victims, injuries, weapons or destruction. Give numbers of dead/injured only as reported, attributed.
- **Topics** (in this order of preference): Weltpolitik & Wirtschaft · Kurioses & Positives · Katastrophen & Konflikte (sachlich). Skip celebrity gossip, crime involving private persons, sports results, and anything where the facts are still unclear.
- `angry` is only for absurd non-human things (a bizarre rule, a broken record of bureaucracy) — never aimed at a person, group, party or country.
- Never edit or re-time the voice. The picture is timed to it.
- Never upload or post anything; the user publishes manually (Stage 8).
- No repeat stories: prefer stories from the last 6 hours (runs are ~4–7 h apart); if the YouTube connector (Windsor.ai) is connected, read the channel's recent video titles and skip covered stories.

## Voice: ElevenLabs connector (default)
The voice is made with the **ElevenLabs connector**, not the API script:
- Check: `mcp__ElevenLabs__creative_list_voices` (search "Felix Serenitas") must list voice_id `rDmv3mOhK6TnhYWckFaD`; `mcp__ElevenLabs__account_get_usage` → character_limit − character_count must be ≥ 1.000, else stop and report.
- Generate: `mcp__ElevenLabs__creative_generate_speech` with prompt = exact content of `script.txt`, voice_id `rDmv3mOhK6TnhYWckFaD`, model_id `eleven_multilingual_v2`, generations_count 1. Exactly ONE call, never repeat. Poll `creative_get_flow_run_status` until all_completed; download `media[0].url` (else `fallback_download_url`) with curl to `voice_raw.mp3`.
- Tempo: if `voice_raw.mp3` is longer than 32 s → `ffmpeg -i voice_raw.mp3 -filter:a atempo=1.08 voice.mp3` (never stronger); otherwise copy it to `voice.mp3`.
- There is no `alignment.json`: run `timing.py` and `subs.py` **without** `--align`.
- Never use another voice or TTS path. The API path below (`tts.py`) is only a fallback when the user asks for it.

## Setup for the API fallback (only if the connector is not used)
1. Network: `api.elevenlabs.io` must be allowed (claude.ai → Settings → Capabilities, allowed domains). Package registries are needed for `npm`/`pip`.
2. In the cloud environment the run uses: `ELEVENLABS_VOICE_ID` as environment variable (optional `ELEVENLABS_SPEED`, default 1.08), and the API key either as a **Network secret** for `api.elevenlabs.io` (header `xi-api-key`, preferred) or as env var `ELEVENLABS_API_KEY`. Never print the key, never write it to a file or message.
If voice setup is missing, stop after the script, send the script to the user and say exactly which setting is missing. Never substitute another voice silently.

## Stage 0: Project
`bash <skill>/kit/tools/setup.sh ~/news/<yyyy-mm-dd-hhmm>` (find `<skill>` with `find / -name SKILL.md -path "*die-welt-in-30*" 2>/dev/null`). It copies the kit, installs three.js r160 + Playwright from npm, and puts the tools in the project root. Work inside that folder. Keep a task list (research, script, voice, stills, render, approval).

## Stage 1: Pick the story (web research)
- Search the current news (use today's date in queries; WebSearch "standard", parallel queries: "Nachrichten heute", "Weltnachrichten", "Wirtschaft aktuell", "kurios Nachrichten", plus international "world news today"). Open the articles you use with WebFetch.
- Score candidates: relevance for a German-speaking audience, clear facts, one strong number or place, visual (fits the scene templates), not a repeat. Prefer one story per episode.
- Note for the description: 2–3 source links, the publication time, and the key facts with numbers.

## Stage 1b: Photos (optional, Wikimedia Commons only)
Use the `photo` scene only when `upload.wikimedia.org` is reachable from the shell and a fitting free photo exists. 1–2 photo shots per episode when a fitting photo exists, never more than 2.
- Source: **Wikimedia Commons only**, licences Public Domain, CC0, CC BY, CC BY-SA (no NC/ND, no "fair use"). Never photos from news agencies, newspapers or other websites.
- Content: places, buildings, landscapes, objects, institutions from the outside (e.g. the Bundestag building, a harbour, a volcano, a product type). **No recognisable people** (crowds in the far background are fine), no logos as the subject, no war, damage or victims.
- Find: Commons API, e.g. `curl -s -A "DieWeltIn30/1.0 (github.com/jokicAI/DieWeltIn30)" "https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=<Suchbegriff>&gsrlimit=10&prop=imageinfo&iiprop=url|extmetadata|size&iiurlwidth=1600&format=json"`. Read `LicenseShortName`, `Artist` (strip HTML), `descriptionurl`. Download `thumburl` (≈1600 px) with the same User-Agent to `photos/<slug>.jpg`; look at it (Read) before using it.
- Credits: `photos/credits.json` = `[{"file": "photos/x.jpg", "author": "…", "license": "CC BY-SA 4.0", "source": "https://commons.wikimedia.org/wiki/File:…"}]`. The shot's `credit` is burned into the picture ("Foto: <Urheber>, <Lizenz>", ≤ 48 characters), and the full credits (author, licence, Commons link) go into the YouTube description and Instagram caption.
- No suitable photo → no `photo` shot; carry on with the cartoon scenes.

## Stage 2: Script (German, spoken)
Target **52–60 words** (the connector voice speaks ≈ 1.8 words/s; ≈ 30 s). Formula:
1. **Hook** — the news in one sentence, no setup ("In Japan gibt es jetzt eine Behörde nur für Einsamkeit.").
2. **Wo/Wer/Wann** — one concrete line.
3. **Fakten** — 2–3 short sentences, one key number.
4. **Einordnung** — why it matters / what happens next, neutral.
5. **Sign-off** — always: "Das war die Welt in dreißig."
Plain spoken German, sentences of 6–14 words, numbers written as words ("zwei Komma eins Milliarden"), no abbreviations, no quotes the voice can't say. Save as `script.txt` (exactly the text sent to TTS).

## Stage 3: Voice
ElevenLabs connector as described under "Voice" → `voice.mp3` (no alignment). Fallback only on request: `python3 tts.py script.txt` → `voice.mp3` + `alignment.json`.

## Stage 4: Timing
`python3 timing.py voice.mp3 script.txt --out work` (add `--align alignment.json` only on the API fallback) → `work/phrases.json` (phrase index, start, end; split at . ! ? : ; and long commas), `work/env.json` (voice energy per frame, drives the reporter's talk bob). Without `--align` it aligns phrases to pauses automatically (DP over silence gaps — tested exact on clean narration). Print the phrase list; note the indices.

## Stage 5: Episode (`work/episode.json`) — no new code per episode
```json
{ "title": "…", "bed": "breaking|standard|happy|sad", "tone": "neutral|light|serious",
  "shots": [ { "until": 2, "scene": "studio", "emotion": "breaking", "banner": "EILMELDUNG", "headline": "Kurze Schlagzeile" },
             { "until": 3, "scene": "globe", "lat": 35.7, "lon": 139.7, "place": "Tokio" },
             { "until": 5, "scene": "number", "value": "2,1 Mrd.", "label": "Euro Schaden" },
             { "until": 7, "scene": "city", "mood": "protest|cheer|worried|neutral", "sign": "STREIK" },
             { "until": 8, "scene": "market", "dir": "up|down", "value": "+3,2 %", "label": "DAX" },
             { "until": 9, "scene": "government", "sign": "GIPFEL" },
             { "until": 10, "scene": "weather", "kind": "storm|flood|snow|heat|calm" },
             { "until": 11, "scene": "photo", "file": "x.jpg", "caption": "Berlin", "credit": "Foto: Thomas Wolf, CC BY-SA 3.0", "move": "in|out|pan", "fx": 0.5, "fy": 0.4 },
             { "until": 12, "scene": "studio", "emotion": "standard", "headline": "…" } ] }
```
- `until` = index of the first phrase **after** the shot (shots are contiguous; the last `until` = number of phrases). A shot starts 3 frames before its first phrase.
- **Bed:** `breaking` for real breaking news, `standard` for politics/economy, `happy` for kurios/positive, `sad` for disasters/conflicts.
- **Emotions:** standard, breaking, focused, astonished, happy, sad, shocked, pressure (stopwatch — for deadlines/countdowns), angry, unconscious (only for absurd light stories). Consecutive studio shots with different emotions swap with a pop — use this to react to a fact.
- Shot plan: 6–10 shots. Shot 1 = studio (hook, `breaking` or `standard`, headline ≤ 28 characters). One `globe` shot where the place is named (use real coordinates). One `number` shot on the key figure. Max ~5 s per non-studio shot. Last shot = studio with the sign-off phrase, emotion matching the story (`standard` for serious).
- Texts on screens/signs are diegetic: short, German, CAPS-friendly, correctly spelled. `place` ≤ 16 characters, `sign` ≤ 14, `label` ≤ 22.
- `photo`: **1–2 photo shots per episode** (only places, buildings, objects — never people). `file` = file name in `photos/`, `credit` is required ("Foto: <Urheber>, <Lizenz>", ≤ 48 characters, shown as a small line in the picture), `caption` optional (≤ 16 characters, red tag pops in), `move` default `in` (slow push), `fx`/`fy` = 0..1 focus point of the crop (photo fills a 4:5 portrait frame; landscape photos are cropped at the sides — set `fx` to keep the subject). 2–5 s per photo shot. A good place for the photo is right after the globe shot ("so sieht es dort aus").
- Illustrate literally: crowd → `city`, parliament/summit/law → `government`, prices/stocks/companies → `market`, storms/heat/flood/snow → `weather`. Never `city` crowds for disasters or conflicts.

## Stage 6: Look check
`node render.mjs stills/a "<middle frame of every shot>"` then `python3 sheet.py stills/a stills/sheet.jpg 8` and look at it: text fits its screen/sign, the pin and place sign are on screen, the photo credit is fully readable, no "FOTO FEHLT", no empty frames. Fix only `episode.json` (shorter text, other scene). Scheduled runs don't send the sheet; manual runs send it before the long render.

## Stage 7: Render + sound + finish
- `node render.mjs frames all` in the background (Bash `run_in_background`; ~1.1–1.6 s/frame → a 30 s episode takes ~20 min). Poll with `sleep` + `tail render.log`; `RESUME=1` continues after an interruption. Don't run heavy Python meanwhile.
- `python3 sfx.py` → `sfx.wav` (whooshes on set changes, pin ting, number thunk, emotion pops; serious tone = whooshes only).
- `python3 mix.py voice.mp3 kit/beds/<bed>.mp3 sfx.wav` → `mix.wav`. Confirm it prints music **−6.0 dB vs voice** and SFX ≤ −6 dB.
- `python3 subs.py` → `subs.ass` (`--align alignment.json` only on the API fallback) (2–3 word caption chunks, white, dark outline).
- `bash finish.sh "<Titel>"` → `out/<Titel>.mp4` (−14 LUFS, −1 dBFS limiter, H.264 CRF 17, captions burned in) + `out/qa_sheet.jpg`. Look at the QA sheet; frozen spans ≥ 0.4 s or black frames need a fix.

## Stage 8: Deliver for manual upload (the user posts himself)
Send the MP4 with SendUserFile (status proactive) and one SendUserMessage containing, ready to copy:
- **YouTube-Titel** (≤ 70 characters, no clickbait the facts don't carry)
- **YouTube-Beschreibung**: 2–3 sentences, "Quellen:" with 2–3 links, "Fotos:" with author, licence and Commons link per photo (if any), `#Shorts #Nachrichten #DieWeltIn30` + 2 topic hashtags
- **Instagram-Caption**: same text, hashtags at the end
- **Hinweise**: YouTube → "Veränderte oder synthetische Inhalte: Ja" (AI voice), category "Nachrichten & Politik", not made for kids; Instagram → enable the "KI-Info" label.
Send a PushNotification if available. Do not upload or post anything yourself.

## Kit (read-only, copied by setup.sh)
- `web/engine.js` — renderer, toon materials, ink pass (normal+depth), cards, DOF, grade, `applyLight`. `web/toon.js` — Pen API for cartoon people (from mromidev/claude-animated-shorts, MIT). `web/paint.js` — painted textures. `web/news.js` — studio + 7 scene templates (incl. `photo`) + the episode interpreter (`frameState(f)` is a pure function of the frame). `web/main.js`, `web/index.html`.
- `reporter/*.png` — the 10 emotions, cut out, same head size, bust cut at the bottom (hidden by the desk).
- `beds/*.mp3` — the user's 4 music beds (≈ 30 s; looped/trimmed to the voice with a 1 s fade).
- `tools/` — setup.sh, tts.py, timing.py, render.mjs, sheet.py, sfx.py, mix.py, subs.py, finish.sh.
- `example/` — a sample `episode.json` and `script.txt`; `example/episode-photo.json` shows a `photo` shot.
- The project root is served to the renderer, so `photos/*.jpg` load directly; `setup.sh` creates `photos/`.
- New scene types go into `news.js` (`buildX()` at its own `SET` offset + a `case` in `frameState`). Keep the engine gotchas: `#include` chunks on their own lines; cards never inked; sky = far depth.
