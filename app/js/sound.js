/* Sound manager. Sound files are optional: drop them into app/assets/sounds/
   (see SOUNDS.md in the project root). For each sound name the manager tries
   <name>.ogg, <name>.mp3, <name>.wav in that order and uses the first one
   that loads; missing sounds are silently skipped. */
"use strict";

var SOUND_DEFS = {
  shuffle:  { volume: 0.9 }, // new game: cards being shuffled before the deal
  deal:     { volume: 0.8 }, // a row of 10 cards dealt from the stock
  pickup:   { volume: 0.5 }, // picking up a card/run with the mouse
  drop:     { volume: 0.7 }, // dropping a run on a valid spot
  flip:     { volume: 0.6 }, // a face-down card turning face up
  invalid:  { volume: 0.6 }, // illegal action (bad drop, blocked deal)
  complete: { volume: 0.9 }, // a full K..A sequence flying to the foundation
  win:      { volume: 1.0 }  // game won
};

var SOUND_FORMATS = ["ogg", "mp3", "wav"];

function SoundManager(basePath) {
  this.base = basePath || "assets/sounds/";
  this.sounds = {}; // name -> loaded Audio element (template)
  this.muted = false;
  try {
    this.muted = localStorage.getItem("spider.muted") === "1";
  } catch (e) { /* localStorage unavailable: stay unmuted */ }
  this._loadAll();
}

SoundManager.prototype._loadAll = function () {
  var self = this;
  Object.keys(SOUND_DEFS).forEach(function (name) {
    self._tryLoad(name, 0);
  });
};

SoundManager.prototype._tryLoad = function (name, fmtIndex) {
  if (fmtIndex >= SOUND_FORMATS.length) return; // not present: stay silent
  var self = this;
  var audio = new Audio();
  audio.preload = "auto";
  audio.addEventListener("canplaythrough", function onOk() {
    audio.removeEventListener("canplaythrough", onOk);
    self.sounds[name] = audio;
  });
  audio.addEventListener("error", function () {
    self._tryLoad(name, fmtIndex + 1);
  });
  audio.src = this.base + name + "." + SOUND_FORMATS[fmtIndex];
};

/* Plays a sound by name, optionally after `delay` ms. No-op when the file
   is missing or sound is muted. Overlapping plays are allowed. */
SoundManager.prototype.play = function (name, delay) {
  if (this.muted) return;
  var template = this.sounds[name];
  if (!template) return;
  var fire = function () {
    var a = template.cloneNode();
    a.volume = SOUND_DEFS[name].volume;
    var p = a.play();
    if (p && p.catch) p.catch(function () { /* autoplay blocked: ignore */ });
  };
  if (delay) setTimeout(fire, delay);
  else fire();
};

SoundManager.prototype.toggleMute = function () {
  this.muted = !this.muted;
  try { localStorage.setItem("spider.muted", this.muted ? "1" : "0"); } catch (e) {}
  return this.muted;
};
