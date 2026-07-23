/* Localization. Translations live in assets/lang/translations.csv
   (columns: key, then one column per language; a `_name` row holds the
   language names shown in the dropdown). The CSV is loaded with XHR, which
   needs local-file access when running from file:// — both official
   launchers enable it (see Start Spider.bat and linux/spider-solitaire.py).
   If the CSV cannot be read, the built-in English strings below are used
   so the game still works when index.html is opened directly. */
"use strict";

var I18N_DEFAULTS = {
  "app.title": "Spider Solitaire",
  "toolbar.new": "New Game",
  "toolbar.undo": "Undo",
  "toolbar.hint": "Hint",
  "toolbar.new.tip": "New game (F2)",
  "toolbar.undo.tip": "Undo (Ctrl+Z)",
  "toolbar.hint.tip": "Hint (H)",
  "toolbar.sound.tip": "Toggle sound (M)",
  "toolbar.lang.tip": "Language",
  "toolbar.fullscreen.tip": "Fullscreen",
  "stats.score": "Score",
  "stats.moves": "Moves",
  "stats.time": "Time",
  "modal.newgame": "New Game",
  "modal.difficulty": "Choose difficulty",
  "diff.1.title": "1 Suit",
  "diff.1.desc": "Easy — Spades only",
  "diff.2.title": "2 Suits",
  "diff.2.desc": "Medium — Spades & Hearts",
  "diff.3.title": "3 Suits",
  "diff.3.desc": "Hard — Spades, Hearts & Diamonds",
  "diff.4.title": "4 Suits",
  "diff.4.desc": "Expert — all suits",
  "modal.deal": "Deal",
  "modal.cancel": "Cancel",
  "win.title": "You Won!",
  "win.stats": "Score {score} · {moves} moves · {time}",
  "win.again": "Play Again",
  "toast.dealBlocked": "You may not deal a new row while any column is empty.",
  "toast.dealHint": "No useful moves — deal a new row.",
  "toast.noMoves": "No moves available. Undo or start a new game."
};

/* Minimal CSV parser: quoted fields, "" escapes, CRLF/LF line endings. */
function parseCSV(text) {
  text = text.replace(/^﻿/, "");
  var rows = [], row = [], field = "", inQ = false;
  for (var i = 0; i < text.length; i++) {
    var c = text[i];
    if (inQ) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else inQ = false;
      } else field += c;
    } else if (c === '"') inQ = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n") {
      row.push(field); field = "";
      if (row.length > 1 || row[0] !== "") rows.push(row);
      row = [];
    } else if (c !== "\r") field += c;
  }
  if (field !== "" || row.length > 0) { row.push(field); rows.push(row); }
  return rows;
}

function I18n() {
  this.lang = "en";
  this.langs = ["en"];
  this.names = { en: "English" };
  this.dict = { en: {} };
}

I18n.prototype._build = function (text) {
  var rows = parseCSV(text);
  if (rows.length < 2) return;
  var header = rows[0]; // ["key", "en", "ru", ...]
  var langs = [];
  var dict = {}, names = {};
  for (var j = 1; j < header.length; j++) {
    var code = header[j].trim();
    if (!code) continue;
    langs.push(code);
    dict[code] = {};
    names[code] = code;
  }
  if (langs.length === 0) return;
  for (var r = 1; r < rows.length; r++) {
    var row = rows[r];
    var key = (row[0] || "").trim();
    if (!key) continue;
    for (j = 0; j < langs.length; j++) {
      var val = row[j + 1];
      if (val === undefined || val === "") continue;
      if (key === "_name") names[langs[j]] = val;
      else dict[langs[j]][key] = val;
    }
  }
  this.langs = langs;
  this.dict = dict;
  this.names = names;
};

I18n.prototype._pickLang = function () {
  var saved = null;
  try { saved = localStorage.getItem("spider.lang"); } catch (e) {}
  if (saved && this.langs.indexOf(saved) !== -1) { this.lang = saved; return; }
  var nav = (navigator.language || "en").slice(0, 2).toLowerCase();
  this.lang = this.langs.indexOf(nav) !== -1 ? nav : "en";
};

/* Used when the CSV itself is unreadable (plain file:// open): the same CSV
   text shipped as a script, see assets/lang/translations.csv.js. */
I18n.prototype._useFallback = function () {
  if (this.langs.length > 1) return; // real CSV already loaded
  if (typeof TRANSLATIONS_CSV_FALLBACK !== "undefined") {
    try { this._build(TRANSLATIONS_CSV_FALLBACK); } catch (e) {}
  }
};

I18n.prototype.load = function (done) {
  var self = this;
  var finish = function () { self._useFallback(); self._pickLang(); done(); };
  try {
    var xhr = new XMLHttpRequest();
    xhr.open("GET", "assets/lang/translations.csv");
    xhr.overrideMimeType("text/plain; charset=utf-8");
    xhr.onload = function () {
      // status 0 with content = successful file:// read
      if (xhr.status === 200 || (xhr.status === 0 && xhr.responseText)) {
        try { self._build(xhr.responseText); } catch (e) {}
      }
      finish();
    };
    xhr.onerror = finish;
    xhr.send();
  } catch (e) {
    finish();
  }
};

I18n.prototype.setLang = function (lang) {
  if (this.langs.indexOf(lang) === -1) return;
  this.lang = lang;
  try { localStorage.setItem("spider.lang", lang); } catch (e) {}
};

/* Translate a key; {placeholders} are filled from params. Falls back to
   English, then to the built-in defaults, then to the key itself. */
I18n.prototype.t = function (key, params) {
  var s = (this.dict[this.lang] && this.dict[this.lang][key])
       || (this.dict.en && this.dict.en[key])
       || I18N_DEFAULTS[key]
       || key;
  if (params) {
    Object.keys(params).forEach(function (p) {
      s = s.split("{" + p + "}").join(params[p]);
    });
  }
  return s;
};

var i18n = new I18n();
