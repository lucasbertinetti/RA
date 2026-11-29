# Legacy — removed site sections

Archived site pages and their datasets: Quests, Mastered Games, Statistics, Franchises / Series, and Beaten Games Wall. They are not linked from the active site. The active site comprises `../index.html` (Mastery Icons / Badge Gallery) and `../beaten-games-list.html` (Beaten Games List).

The archived pages reference shared styles from `../style.css`. The old data-update scripts are kept for reference and need the current `../scripts/ra_api.py` module if manually executed.

## Beaten Games Wall

The archived `beaten-games-wall.html`, `beaten-games-wall.js`, and `beaten-games-wall.css` preserve the implemented wall. The page is not linked from active navigation; it can still be opened directly for testing. It reads `../games-log.json` and uses `../style.css` plus its own stylesheet. To reactivate, move the three files back to the root, adjust the relative paths in the HTML and JavaScript, and restore navigation links on both active pages.
