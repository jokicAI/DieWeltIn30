# Die Welt in 30

Deutscher 30-Sekunden-Cartoon-News-Short (YouTube Shorts / Instagram Reels) mit fester Reporter-Figur.

- `SKILL.md` – vollständige Produktionsanleitung (Recherche → Skript → Stimme → Render → Mix → Untertitel → MP4).
- `kit/` – Renderer (three.js, Toon-Look), Reporter-Emotionen, Musikbetten, Tools.
- `episodes/<yyyy-mm-dd-hhmm>/` – Ablage je Folge (Skript, episode.json, Quellen, Foto-Credits, QA-Sheet). Videos liegen als Release-Assets (`ep-<yyyy-mm-dd-hhmm>`).

Szenen: `studio`, `number`, `globe`, `city`, `market`, `government`, `weather`, `photo` (frei lizenziertes Wikimedia-Commons-Foto mit eingeblendetem Credit).

Start: `bash kit/tools/setup.sh ~/news/<yyyy-mm-dd-hhmm>`

`kit/web/toon.js` stammt aus mromidev/claude-animated-shorts (MIT).
Fotos in Folgen: jeweils Lizenz laut `photos/credits.json` der Folge.
