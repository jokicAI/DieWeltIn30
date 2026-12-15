# Die Welt in 30

Deutscher 30-Sekunden-Cartoon-News-Short (YouTube Shorts / Instagram Reels) mit fester Reporter-Figur.

- `SKILL.md` – vollständige Produktionsanleitung (Recherche → Skript → Stimme → Render → Mix → Untertitel → MP4).
- `kit/` – Renderer (Design v2: gemalte Hintergründe + freigestellter Reporter aus `kit/design/`; alter 3D-Toon-Look per `"engine": "3d"`), Musikbetten, Tools (Fotos mit Ersatzquellen, World News API).
- `episodes/<yyyy-mm-dd-hhmm>/` – Ablage je Folge (Skript, episode.json, Quellen, Foto-Credits, QA-Sheet). Videos liegen als Release-Assets (`ep-<yyyy-mm-dd-hhmm>`).

Szenen (Design v2): `studio`, `screen` (Karte, Zahl, Foto, Wetter auf dem Großbildschirm), `location` (Parlament, Rathaus, Konferenz, Pressepult, Hafen, Kraftwerk, Rechenzentrum, Börse, Geld), `photo` (frei lizenziertes Foto mit eingeblendetem Credit).

Start: `bash kit/tools/setup.sh ~/news/<yyyy-mm-dd-hhmm>`

`kit/web/toon.js` stammt aus mromidev/claude-animated-shorts (MIT).
Fotos in Folgen: jeweils Lizenz laut `photos/credits.json` der Folge.
