# Sound assets

The sound system is fully implemented; only the audio files are missing.
Drop them into **`app/assets/sounds/`** and they are picked up automatically —
no code changes needed. Missing files are silently skipped, so you can add
them one at a time.

## File names and formats

For each sound the game tries, in order: `<name>.ogg`, `<name>.mp3`, `<name>.wav`
and uses the first one that exists. **OGG is recommended** (best supported by
WebKitGTK in the Flatpak, small files).

| File name  | When it plays                                              | Suggested character                          |
| ---------- | ---------------------------------------------------------- | -------------------------------------------- |
| `shuffle`  | Start of a new game, just before the opening deal          | Riffle shuffle of a deck, ~1 s               |
| `deal`     | The opening deal and every stock deal (row of 10 cards)    | Rapid card-slide flutter, ~0.5–1 s           |
| `pickup`   | Picking up a card or run with the mouse                    | Very short, soft card slide/tick             |
| `drop`     | Dropping a run on a valid spot (also plays on undo)        | Short card landing on felt, slightly thicker |
| `flip`     | A face-down card turning face up                           | Quick snap/flick, ~0.2 s                     |
| `invalid`  | Illegal action: bad drop on a column, deal while a column is empty, no hints available | Muted dull thud or soft "uh-uh" buzz — should not be harsh |
| `complete` | A finished K→A sequence flying off to the foundation       | Rewarding swish + light chime, ~1 s          |
| `win`      | Game won (start of the card-cascade animation)             | Fanfare/celebration, 2–4 s                   |

## Where the triggers live in code

All playback goes through `SoundManager` in [app/js/sound.js](app/js/sound.js)
(volumes per sound are tuned at the top of that file in `SOUND_DEFS` — adjust
there if a file you pick is too loud/quiet).

Trigger points, all in [app/js/ui.js](app/js/ui.js):

- `startGame()` — `shuffle`, then `deal` 250 ms later
- `doDeal()` — `deal` (or `invalid` + toast when blocked by an empty column)
- `onPointerMove()` — `pickup` when a drag actually starts
- `autoMove()` — `pickup` before a double-click auto-move
- `performMove()` — `drop` on every successful move
- `doUndo()` — `drop`
- `afterAction()` — `flip` when a hidden card is revealed; `complete` per
  finished sequence (staggered if several complete at once)
- `onPointerUp()` — `invalid` when a run is dropped on an illegal column
- `showHint()` — `invalid` when there are no moves to show
- `winSequence()` — `win`

## Notes

- Overlapping playback is supported (each play clones the audio element), so
  short samples are fine even when actions happen quickly.
- The mute button (speaker icon, or `M` key) is persisted across sessions.
- Keep files small (< 100 KB each ideally); they load at startup.
