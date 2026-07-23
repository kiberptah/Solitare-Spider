@echo off
rem Launches Spider Solitaire in an Edge app window (no browser UI).
rem If this fails, just open app\index.html in any browser.
start "" msedge --app="file:///%~dp0app\index.html"
