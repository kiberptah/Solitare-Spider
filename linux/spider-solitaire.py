#!/usr/bin/env python3
"""GTK4/WebKitGTK shell for Spider Solitaire.

Inside the Flatpak it loads the game from /app/share/spider-solitaire;
run directly from the repo it falls back to ../app/index.html, so it can
be tested on any Linux box without installing.
"""
import os
import sys

import gi
gi.require_version("Gtk", "4.0")
gi.require_version("WebKit", "6.0")
from gi.repository import Gdk, Gtk, WebKit

APP_ID = "io.github.tarasomin.SpiderSolitaire"

FLATPAK_INDEX = "/app/share/spider-solitaire/index.html"
if os.path.exists(FLATPAK_INDEX):
    GAME_URI = "file://" + FLATPAK_INDEX
else:
    here = os.path.dirname(os.path.abspath(__file__))
    GAME_URI = "file://" + os.path.normpath(os.path.join(here, "..", "app", "index.html"))


def on_activate(app):
    win = Gtk.ApplicationWindow(application=app)
    win.set_title("Spider Solitaire")
    win.set_default_size(1280, 800)

    webview = WebKit.WebView()
    settings = webview.get_settings()
    # The opening deal plays sounds before the first click.
    settings.set_media_playback_requires_user_gesture(False)
    # Let the game read assets/lang/translations.csv over XHR from file://.
    settings.set_allow_file_access_from_file_urls(True)
    settings.set_allow_universal_access_from_file_urls(True)

    # Match the table gradient so resizing never flashes white.
    bg = Gdk.RGBA()
    bg.parse("#004400")
    webview.set_background_color(bg)

    webview.load_uri(GAME_URI)
    win.set_child(webview)
    win.present()


def main():
    app = Gtk.Application(application_id=APP_ID)
    app.connect("activate", on_activate)
    return app.run(sys.argv)


if __name__ == "__main__":
    sys.exit(main())
