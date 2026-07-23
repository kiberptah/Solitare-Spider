@echo off
rem Launches Spider Solitaire in an Edge app window (no browser UI).
rem --allow-file-access-from-files lets the game read translations.csv from
rem file://; the dedicated --user-data-dir guarantees the flag is applied
rem even when Edge is already running (flags are ignored when a new window
rem joins an existing browser process).
rem If this fails, just open app\index.html in any browser (English only).
start "" msedge --app="file:///%~dp0app\index.html" --allow-file-access-from-files --user-data-dir="%LOCALAPPDATA%\SpiderSolitaireEdge" --no-first-run
