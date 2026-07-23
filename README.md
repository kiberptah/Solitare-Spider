# Spider Solitaire

A remake of classic Microsoft Spider Solitaire. Plain HTML/CSS/JS — no build
step, no dependencies. Runs from a folder on Windows for testing and ships as
a small Flatpak on Linux.

## Rules implemented (classic)

- 104 cards, 10 columns (4×6 + 6×5), 5 stock deals of 10 cards.
- Move any face-up descending same-suit run onto a card one rank higher
  (any suit) or an empty column.
- Dealing is blocked while any column is empty.
- A completed K→A same-suit sequence flies to the foundation automatically.
- Score starts at 500; every move, deal and undo costs 1 point; each completed
  sequence is +100. Win by completing all 8 sequences.
- Difficulty: 1 suit (easy), 2 suits (medium), 3 suits (hard, conventional
  3+3+2 deck split since 104 cards cannot divide evenly), 4 suits (expert).

## Controls

| Action | How |
| --- | --- |
| Move a run | Drag it |
| Auto-move a card/run | Double-click it |
| Deal a row | Click the stock (bottom right) |
| Undo | Undo button or `Ctrl+Z` (unlimited) |
| Hint | Hint button or `H` (press again for more hints) |
| New game | New Game button or `F2` |
| Mute | Speaker button or `M` |

## Playing / testing on Windows

Double-click `Start Spider.bat` (opens an Edge app window), or just open
`app/index.html` in any browser. Everything works from `file://` — no server
needed.

## Building the Flatpak (Linux Mint)

```bash
sudo apt install flatpak flatpak-builder
flatpak remote-add --if-not-exists flathub https://flathub.org/repo/flathub.flatpakrepo
flatpak install flathub org.gnome.Platform//48 org.gnome.Sdk//48
flatpak-builder --user --install --force-clean build-dir linux/io.github.tarasomin.SpiderSolitaire.yml
flatpak run io.github.tarasomin.SpiderSolitaire
```

The app then appears in the menu as "Spider Solitaire". If runtime 48 is no
longer current when you build, bump `runtime-version` in the manifest.

To test the Linux shell without Flatpak first:
`python3 linux/spider-solitaire.py` (needs `gir1.2-webkitgtk-6.0`).

## Project layout

- `app/` — the game itself (this whole folder is what gets installed)
  - `js/cards.js` — deck building
  - `js/game.js` — rules engine (pure logic, no DOM)
  - `js/ui.js` — rendering, drag & drop, animations, win cascade
  - `js/sound.js` — sound manager (see `SOUNDS.md`)
  - `js/main.js` — bootstrap, toolbar, modals, shortcuts
  - `assets/cards/` — downscaled card art (generated from `HD Playing Cards/`)
  - `assets/sounds/` — **put sound files here**, see `SOUNDS.md`
- `HD Playing Cards/` — original source art (not shipped)
- `linux/` — Flatpak manifest, GTK/WebKit shell, desktop entry, icon
- `Start Spider.bat` — Windows launcher for testing

## Sounds

Not included yet — the logic is in place and silent until files are added.
See [SOUNDS.md](SOUNDS.md) for the exact file names, formats and where each
sound triggers.
