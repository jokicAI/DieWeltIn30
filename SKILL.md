---
name: "die-welt-in-30"
description: Makes "Die Welt in 30" — a German 30-second cartoon news short with a fixed reporter character, from today's world news to a finished, captioned 1080x1920 MP4, ready for the user to upload to YouTube Shorts and Instagram Reels. Use for scheduled news runs and any request for a news short or "Die Welt in 30" episode.
---

# Die Welt in 30: news → script → voice → finished MP4 → ready to post

One episode = one news story told in ~30 s by our reporter (blond, round glasses, navy suit, red tie, "30s" mic). **Design v2 (default since 15.12.2026):** painted 9:16 backgrounds from the user's design pack (`kit/design/`): news studio with a TV screen above the desk, studio with a big curved screen, and location sets (parliament, town hall, conference room, press podium, harbour, power plant, data centre, stock chart, money table). The reporter is a keyed sprite: bust behind the desk (10 emotions) or full body on location and next to the big screen (8 poses). Screens show headlines, a count-up number, a globe/map with pin, weather icons or a real photo; real photos can also run full-frame with credit. Whip-pan transitions, slow push-ins, talk bob from the voice, red "DIE WELT IN 30" bar with date. 1080x1920, 30 fps, exactly as long as the voice. Renders in ~2 min. (The old 3D toon world still works with `"engine": "3d"` in episode.json.) Music is one of the user's four beds (`kit/beds/`) at **50 % of the voice level**; SFX at 50 % or less. Captions are always burned in. Language: German.

## Hard rules
- **Accuracy first.** Only stories confirmed by at least two reputable outlets (e.g. tagesschau.de, dpa, Reuters, AP, BBC, ZDF, Spiegel, FAZ, SZ, NZZ, ORF) and published within the last 12 hours. Every number, name and place in the script must appear in a source you opened. Attribute claims ("laut Polizei", "nach Angaben der Regierung"). No speculation, no rumours, no "angeblich" stories.
- **Neutral.** No opinion, no judgement of parties, politicians, governments or candidates, no loaded words. Give the facts and, for political stories, the main position of each side in one neutral clause. Never tell viewers how to think or vote.
- **Real people are never drawn.** Politicians and other real persons may be named in the voice, but they never appear as drawn characters, caricatures or on signs. Real photos of them are allowed only under the photo rules in Stage 1b. No drawn logos, party symbols or brand mascots (real logo/brand photos: Stage 1b).
- **Disasters, wars, attacks, deaths:** sober only. Bed `sad` or `standard`; reporter `sad`, `standard` or `focused`; scenes `globe`, `number`, `weather` (natural events only), `studio` and `photo` (only a neutral photo of the place or region as it normally looks — never damage, victims, weapons, military or the event itself). Never `happy`, `angry`, `unconscious`, `pressure`, `astonished`; no crowds, no jokes, no comic SFX (`"tone": "serious"`), no depiction of victims, injuries, weapons or destruction. Give numbers of dead/injured only as reported, attributed.
- **Topics** (in this order of preference): Weltpolitik & Wirtschaft · Kurioses & Positives · Katastrophen & Konflikte (sachlich). Skip celebrity gossip, crime involving private persons, sports results, and anything where the facts are still unclear.
- `angry` is only for absurd non-human things (a bizarre rule, a broken record of bureaucracy) — never aimed at a person, group, party or country.
- Never edit or re-time the voice. The picture is timed to it.
- Never upload or post anything; the user publishes manually (Stage 8).
- Photos are part of the format: try hard to get 1–2 (Stage 1b, all fallback sources) before falling back to the painted location sets.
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
- If the World News API is set up (network secret or env `WORLDNEWS_API_KEY`, domain `api.worldnewsapi.com` allowed): start with `python3 news.py top de`, `python3 news.py top us` and `python3 news.py search "<Thema>" 12` for fresh headlines with timestamps and URLs. It only finds candidates; still open and verify the articles (two reputable outlets). If it answers with an HTTP error, carry on with web search.
- Search the current news (use today's date in queries; WebSearch "standard", parallel queries: "Nachrichten heute", "Weltnachrichten", "Wirtschaft aktuell", "kurios Nachrichten", plus international "world news today"). Open the articles you use with WebFetch.
- Score candidates: relevance for a German-speaking audience, clear facts, one strong number or place, visual (fits the scene templates), not a repeat. Prefer one story per episode.
- Note for the description: 2–3 source links, the publication time, and the key facts with numbers.

## Stage 1b: Photos (strongly wanted: 1–2 per episode)
Run `python3 photos.py search "<englischer Suchbegriff>" --n 8` (e.g. "Gomel city", "Bundestag building", "container port Hamburg"). It tries, in order, and logs every failure with the reason:
1. **Wikimedia Commons** (API + upload.wikimedia.org / thumb.wikimedia.org), honouring `Retry-After` on HTTP 429 and "search too busy".
2. **Openverse** (`api.openverse.org`: CC photos from Flickr, Wikimedia and others; only licences allowing commercial use and modification).
3. **NASA Image Library** (`images-api.nasa.gov`, `images-assets.nasa.gov`; public domain) – only if nothing else came back.
Total time budget 4 min (`PHOTO_BUDGET`). Then **look at `photos/contact.jpg`** (Read) and pick: `python3 photos.py take c3 gomel` → `photos/gomel.jpg` + entry in `photos/credits.json`, and prints the credit line.
- Try 2–3 different search terms (English and local names, landmark, river, skyline) before giving up.
- Licences: Public Domain, CC0, CC BY, CC BY-SA only (the tool filters; never NC/ND, never "fair use"). Never photos from news agencies, newspapers or other websites.
- Content: places, buildings, landscapes, objects, products, institutions. Never war, damage, victims, weapons or military.
- **Named persons:** `python3 photos.py person "<Name>"` (e.g. "Wladimir Putin", "Angela Merkel") takes the person's main image from Wikidata/Wikipedia, which is normally the official, freely licensed portrait on Commons (e.g. Kremlin.ru CC BY 4.0, Bundesregierung, US government PD). Then `take` as usual.
- **Real persons** (photo): only public figures who are named in the story (politicians, CEOs, officials), only from freely licensed sources (Commons, official government/press portraits marked PD/CC), neutral portrait, unedited. Never private persons, minors, victims, suspects or people in custody. Equal treatment: if a story names two sides, show both or neither. Never from Pexels/stock.
- **Stock people** (Pexels): only as a clearly generic **Symbolbild** for neutral or positive topics (e.g. shoppers, commuters, office work), never for crime, illness, disasters, conflicts or anything that puts the person in a bad light. The credit line then starts with "Symbolbild –".
- **Logos and brands**: only when that company/brand/organisation is itself the subject of the story; logo files from Commons or photos of storefronts, products and headquarters; never altered, never in a way that suggests endorsement. No party logos or election material.
- Objects and things: free choice within the licences above.
- Credits: the shot's `credit` ("Foto: <Urheber>, <Lizenz>", ≤ 48 characters) is burned in; full credits (author, licence, link) go into the YouTube description and Instagram caption.
- If every source fails (the tool exits with "NO PHOTOS"): use `location` shots with the painted sets instead and **name the failure and the logged reasons in the report**.

## Stage 2: Script (German, spoken)
Target **52–60 words** (the connector voice speaks ≈ 1.8 words/s; ≈ 30 s). Formula:
1. **Hook** — the strongest fact of the story as the very first sentence (Wunsch des Nutzers, 22.12.2026: kein fester Spruch, sofort die Nachricht). At most ~8 words, best-known name first, conflict/decision/consequence as the verb, no date, no setup, no greeting ("Trump stoppt das Epstein-Gesetz per Veto."). Everyday topics: say what it means for people ("Tanken wird ab Januar gedeckelt."). It must be fully carried by the sources: no exaggeration, no open question the episode does not answer, no clickbait. Deaths/disasters: plain and sober.
2. **Wo/Wer/Wann** — one concrete line.
3. **Fakten** — 2–3 short sentences, one key number.
4. **Einordnung** — why it matters / what happens next, neutral.
5. **Sign-off** — always: "Das war die Welt in dreißig."
Plain spoken German, sentences of 6–14 words, numbers written as words ("zwei Komma eins Milliarden"), no quotes the voice can't say.
**Abkürzungen (ARD, ZDF, BRD, SPD, EU …) zügig sprechen lassen** (Wunsch des Nutzers, 16.12.2026): Die Stimme macht nach einer Abkürzung mit Komma lange Pausen und buchstabiert sie gedehnt (gemessen: "ARD," ≈ 1,0 s + 0,3 s Pause, "ZDF und" ≈ 0,85 s + 0,7 s Pause; dagegen "ARD und ZDF." ≈ 0,4 s je Abkürzung ohne Pause). Daher:
- Nie ein Komma direkt hinter eine Abkürzung setzen. Keine Aufzählungen mit Abkürzung am Listenende vor einem Komma ("für ARD, ZDF und …" → "für ARD und ZDF und …" oder umstellen: "für Deutschlandradio, ARD und ZDF").
- Höchstens zwei Abkürzungen hintereinander, mit "und" verbunden; sonst einen Teil ausschreiben ("die Sozialdemokraten", "das Erste").
- Abkürzungen möglichst mitten in den Satz stellen, nicht direkt vor ein Satzende.
- Nach der Sprachausgabe die Wortzeiten (words[] im Status von creative_get_flow_run_status) prüfen: Abkürzung > 0,6 s oder Pause > 0,4 s danach im Bericht nennen (nicht neu generieren).

Save as `script.txt` (exactly the text sent to TTS).

## Stage 3: Voice
ElevenLabs connector as described under "Voice" → `voice.mp3` (no alignment). Fallback only on request: `python3 tts.py script.txt` → `voice.mp3` + `alignment.json`.

## Stage 4: Timing
`python3 timing.py voice.mp3 script.txt --out work` (add `--align alignment.json` only on the API fallback) → `work/phrases.json` (phrase index, start, end; split at . ! ? : ; and long commas), `work/env.json` (voice energy per frame, drives the reporter's talk bob). Without `--align` it aligns phrases to pauses automatically (DP over silence gaps — tested exact on clean narration). Print the phrase list; note the indices.

## Stage 5: Episode (`work/episode.json`) — no new code per episode
```json
{ "title": "…", "date": "15.12.2026", "hook": ["Trump stoppt Gesetz", "Veto zu Epstein-Akten"], "follow": "Jetzt folgen: täglich neu", "bed": "breaking|standard|happy|sad", "tone": "neutral|light|serious",
  "shots": [ { "until": 2, "scene": "studio", "emotion": "breaking", "banner": "Eilmeldung", "headline": "Kurze Schlagzeile" },
             { "until": 3, "scene": "screen", "show": "map", "lat": 52.44, "lon": 30.98, "place": "Gomel" },
             { "until": 4, "scene": "photo", "file": "gomel.jpg", "caption": "Gomel", "credit": "Foto: I. Tkachiov, CC BY-SA 4.0", "move": "in|out|pan", "fx": 0.5, "fy": 0.4 },
             { "until": 5, "scene": "screen", "show": "number", "value": "1.702", "label": "Gefangene je Seite" },
             { "until": 6, "scene": "screen", "show": "photo", "file": "x.jpg", "credit": "…" },
             { "until": 7, "scene": "screen", "show": "weather", "kind": "storm|flood|snow|heat|calm", "label": "Orkan" },
             { "until": 8, "scene": "location", "bg": "konferenz", "label": "Gipfel in Genf", "place": "Optional", "pose": "stand" },
             { "until": 9, "scene": "location", "bg": "boerse", "label": "DAX", "value": "+3,2 %", "dir": "up|down" },
             { "until": 10, "scene": "studio", "emotion": "standard", "headline": "Die Welt in 30" } ] }
```
- `until` = index of the first phrase **after** the shot (shots are contiguous; the last `until` = number of phrases). A shot starts 3 frames before its first phrase. `date` shows in the red bar.
- **`hook` (Pflicht):** 1–2 short lines, ≤ 21 characters each, shown big at the top of shot 1 (red line = news, white line = what it is about). Not a copy of the spoken sentence, but the same fact. Replaces the `caption` tag in shot 1, so the names must be clear from the hook or the voice. Readable from frame 0 because Instagram uses that frame as cover: frame 0 belongs in the still check.
- **`follow` (Pflicht):** `"Jetzt folgen: täglich neu"`, pill on the last shot. Omit it for stories with deaths or disasters.
- **Scenes:**
  - `studio` — reporter bust at the desk, `headline` (≤ 28 characters reads best) on the TV above. `banner` or emotion `breaking` switches to the red breaking-news studio. Consecutive studio shots stay in one continuous shot: a new emotion pops, a new headline animates in.
  - `screen` — big curved studio screen, reporter standing at the right (`pose`). `show`: `map` (lat, lon, place — globe turns and zooms in, pin drops), `number` (value counts up, label), `photo` (file, credit), `weather` (kind, label), `text` (headline).
  - `location` — painted set full-frame with the reporter standing in it. `bg`: `parlament` (plenary hall: laws, votes, courts), `rathaus` (government building, ministries, city), `konferenz` (summits, talks, negotiations), `rede` (press conference, podium, statements), `hafen` (trade, shipping, logistics), `kraftwerk` (energy, industry, climate), `rechenzentrum` (tech, AI, data, cyber), `boerse` (markets, stocks, crypto; with `value` + `dir` shows a big ▲/▼ tag), `geld` (prices, budget, taxes, wages), `wide` (studio wide shot). `label` = red tag (≤ 22 chars), `place` = white sub-tag, `pose`, `side`: `right` (default) or `left`, `pose: "none"` hides the reporter.
  - `photo` — real photo full-frame with slow move, red `caption` tag and burned-in `credit`. 2–5 s each; a good spot is right after the map ("so sieht es dort aus").
- **Emotions (studio):** standard, happy, sad, angry, shocked, astonished, breaking, focused, pressure (stopwatch), unconscious. **Poses (screen/location):** stand, present, present2, point, walk, sad (hands folded), fist, sit.
- Serious stories (disasters, wars, deaths): emotions `standard`, `sad`, `focused`; poses `stand` or `sad`; no `boerse` arrows for deaths; locations only as neutral context (e.g. `konferenz` for talks), never for the event itself.
- **Bed:** `breaking` for real breaking news, `standard` for politics/economy, `happy` for kurios/positive, `sad` for disasters/conflicts.
- **Eyecatcher-Opener (Wunsch des Nutzers, 17.12.2026):** Shot 1 zeigt immer das Motiv der Nachricht als echtes Foto auf dem großen Bildschirm, der Reporter steht davor: `{ "until": 1, "scene": "screen", "show": "photo", "file": "<motiv>.jpg", "caption": "<Ort/Name>", "credit": "Foto: …", "pose": "present" }`. **Das Motiv kommt aus den Stichwörtern des Titels** (Wunsch des Nutzers, 17.12.2026): Erst den YouTube-Titel festlegen, dann 1–2 Kern-Stichwörter herausziehen (Personen > Länder/Organisationen/Firmen > Orte/Sachen) und genau danach suchen:
  - Person → `python3 photos.py person "<voller Name>"` (offizielles Porträt).
  - Land → `python3 photos.py person "Flagge <Landes>"` (z. B. "Flagge Israels", "Flagge Deutschlands"; gemeinfrei). Bei Krieg/Konflikt statt Flagge lieber ein neutrales Landschafts-/Hauptstadtfoto.
  - Organisation/Firma → Gebäude/Sitz bzw. Logo (nur wenn die Organisation selbst Thema ist). Nie Militär, Waffen, Soldaten – auch wenn das Stichwort "Bundeswehr", "Raketen" o. Ä. lautet; dann das Land/die Flagge oder das Amtsgebäude nehmen.
  - Ort/Sache → `python3 photos.py search "<Begriff>" --n 8`.
  - **Zwei Stichwörter** (z. B. "Trump und Putin", "Deutschland kauft Raketen aus Israel") → beide Bilder nebeneinander: `"files": ["a.jpg", "b.jpg"]` statt `"file"` (Reihenfolge wie im Titel; optional `"fxs"`/`"fys"` je Bild), `caption` z. B. "Deutschland – Israel". Bei Personen beider Seiten immer beide oder keine.
  Beispiel-Titel "Milliarden-Raketendeal: Bundeswehr kauft Raketen aus Israel" → Stichwörter Deutschland + Israel → beide Flaggen nebeneinander.
  Screen-Fotos zeigen `caption` (roter Tag) und `credit` (unten links; gemeinfreie Flaggen: "Flaggen: Wikimedia Commons, gemeinfrei"). Nur wenn kein Foto zu bekommen ist: Studio-Hook wie bisher.
- Shot plan: 6–10 shots. Shot 1 = Motiv-Foto (siehe oben), sonst studio (hook). One `screen`/`map` where the place is named (real coordinates). One `number` on the key figure. 1–2 `photo` shots when photos exist. Max ~5 s per non-studio shot. Last shot = studio with the sign-off.
- Old v1 scene names still work and are mapped: `globe`→screen map, `number`→screen number, `weather`→screen weather, `market`→location boerse, `government`→location rathaus/parlament, `city`→location rathaus.
- Texts on screens/tags are short German, correctly spelled. `place` ≤ 16 characters, `label` ≤ 22.

## Stage 6: Look check
`node render.mjs stills/a "0,<middle frame of every shot>"` then `python3 sheet.py stills/a stills/sheet.jpg 8` and look at it: text fits its screen/tag, the pin and place tag are visible, the reporter does not hide screen text, the photo credit is fully readable, no "FOTO FEHLT", no empty frames. Fix only `episode.json` (shorter text, other scene). Scheduled runs don't send the sheet; manual runs send it before the long render.

## Stage 7: Render + sound + finish
- `node render.mjs frames all > render.log 2>&1` (design v2: ~0.1 s/frame → ~2 min for 30 s). `RESUME=1` continues after an interruption.
- `python3 sfx.py` → `sfx.wav` (whooshes on set changes, pin ting, number thunk, emotion pops; serious tone = whooshes only).
- `python3 mix.py voice.mp3 kit/beds/<bed>.mp3 sfx.wav` → `mix.wav`. Confirm it prints music **−6.0 dB vs voice** and SFX ≤ −6 dB.
- `python3 subs.py` → `subs.ass` (`--align alignment.json` only on the API fallback) (2–3 word caption chunks, white, dark outline). Numbers spelled out for the voice ("tausendsiebenhundertzwei") become tiny captions: replace those caption lines in `subs.ass` with digits ("1.702 KRIEGSGEFANGENE", "DEM 15. DEZEMBER"), timing unchanged.
- `bash finish.sh "<Titel>"` → `out/<Titel>.mp4` (−14 LUFS, −1 dBFS limiter, H.264 CRF 17, captions burned in) + `out/qa_sheet.jpg`. Look at the QA sheet; frozen spans ≥ 0.4 s or black frames need a fix.

- **Titelbild (Pflicht, Wunsch des Nutzers, 22.12.2026):** `node render.mjs out cover` → `out/cover.jpg` (1080x1920, < 2 MB): photo(s) of shot 1 + `hook` text + reporter, everything important inside the 3:4 crop of the Instagram grid. Look at it: faces not covered by text or cropped, text readable at small size. Adjust `fxs`/`fys` (two photos) or `fx`/`fy` (one photo) in shot 1 if a face sits badly. Save as `episodes/<ordner>/cover.jpg`. Instagram: `cover_url` when creating the Reel (cannot be changed later through the API). YouTube: set it as thumbnail right after the upload.

## Stage 8: Deliver for manual upload (the user posts himself)
Send the MP4 with SendUserFile (status proactive) and one SendUserMessage containing, ready to copy:
- **YouTube-Titel** (≤ 70 characters, no clickbait the facts don't carry)
- **YouTube-Beschreibung**: 2–3 sentences, "Quellen:" with 2–3 links, "Fotos:" with author, licence and Commons link per photo (if any), `#Shorts #Nachrichten #DieWeltIn30` + 2 topic hashtags
- **Instagram-Caption**: same text, hashtags at the end
- **Hinweise**: YouTube → "Veränderte oder synthetische Inhalte: Ja" (AI voice), category "Nachrichten & Politik", not made for kids; Instagram → enable the "KI-Info" label.
Send a PushNotification if available. Do not upload or post anything yourself.

## Kit (read-only, copied by setup.sh)
- `design/` — the user's design pack: `src/` original sheets (green screen), `bg/*.jpg` backgrounds (1188x2112), `sprites/*.png` keyed reporter busts (10 emotions), full bodies (`body_*`, 8 poses), `desk.png`, `tv.png`, `sprites.json` (anchor points). Rebuild after changing the pack: `python3 kit/tools/keyer.py kit/design`.
- `web/studio2d.js` — design v2 renderer (2D canvas; screens, map with d3-geo + world-atlas, transitions). `web/main.js` picks v2 unless `"engine": "3d"`. `web/engine.js`, `news.js`, `toon.js` (MIT, mromidev/claude-animated-shorts), `paint.js` — the old 3D toon world; `reporter/*.png` its sprites.
- `beds/*.mp3` — the user's 4 music beds (≈ 30 s; looped/trimmed to the voice with a 1 s fade).
- `tools/` — setup.sh, news.py (World News API), photos.py (free photos with fallbacks), keyer.py, tts.py, timing.py, render.mjs, sheet.py, sfx.py, mix.py, subs.py, finish.sh.
- `example/` — sample `episode.json`, `script.txt`, `episode-photo.json`.
- The project root is served to the renderer, so `photos/*.jpg` load directly; `setup.sh` creates `photos/`.
- Network domains this kit can use (claude.ai → Settings → Capabilities): package registries; `api.elevenlabs.io` (API fallback only); `commons.wikimedia.org`, `upload.wikimedia.org`, `thumb.wikimedia.org`, `api.openverse.org`, `images-api.nasa.gov`, `images-assets.nasa.gov`, `www.wikidata.org`, `de.wikipedia.org`, `en.wikipedia.org` (photos); `api.worldnewsapi.com` (news).
