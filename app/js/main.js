/* Bootstrap: image preloading, toolbar/modal wiring, keyboard shortcuts. */
"use strict";

(function () {
  var sound = new SoundManager();
  var images = {}; // url -> Image
  var ui = null;

  function savedSuits() {
    try {
      var v = parseInt(localStorage.getItem("spider.suits"), 10);
      if (v === 1 || v === 2 || v === 3 || v === 4) return v;
    } catch (e) {}
    return 1;
  }

  function saveSuits(n) {
    try { localStorage.setItem("spider.suits", String(n)); } catch (e) {}
  }

  /* ---------- modal helpers ---------- */

  var modal = document.getElementById("modal");
  var pageNew = document.getElementById("modal-newgame");
  var pageWin = document.getElementById("modal-win");

  function openNewGame() {
    var suits = savedSuits();
    var radios = document.querySelectorAll('input[name="suits"]');
    radios.forEach(function (r) { r.checked = parseInt(r.value, 10) === suits; });
    pageWin.classList.add("hidden");
    pageNew.classList.remove("hidden");
    modal.classList.remove("hidden");
  }

  function openWin(stats) {
    document.getElementById("win-stats").textContent =
      "Score " + stats.score + " · " + stats.moves + " moves · " + stats.time;
    pageNew.classList.add("hidden");
    pageWin.classList.remove("hidden");
    modal.classList.remove("hidden");
  }

  function closeModal() {
    modal.classList.add("hidden");
  }

  function modalOpen() {
    return !modal.classList.contains("hidden");
  }

  function startFromModal() {
    var checked = document.querySelector('input[name="suits"]:checked');
    var suits = checked ? parseInt(checked.value, 10) : savedSuits();
    saveSuits(suits);
    closeModal();
    ui.startGame(suits);
  }

  /* ---------- toolbar ---------- */

  document.getElementById("btn-new").addEventListener("click", openNewGame);
  document.getElementById("btn-undo").addEventListener("click", function () { ui.doUndo(); });
  document.getElementById("btn-hint").addEventListener("click", function () { ui.showHint(); });
  document.getElementById("btn-start").addEventListener("click", startFromModal);
  document.getElementById("btn-cancel").addEventListener("click", closeModal);
  document.getElementById("btn-again").addEventListener("click", function () {
    closeModal();
    ui.startGame(savedSuits());
  });

  var soundBtn = document.getElementById("btn-sound");
  function renderSoundBtn() {
    soundBtn.innerHTML = sound.muted ? "&#128263;" : "&#128266;";
  }
  soundBtn.addEventListener("click", function () {
    sound.toggleMute();
    renderSoundBtn();
  });
  renderSoundBtn();

  /* ---------- keyboard ---------- */

  window.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      if (modalOpen() && !pageWin.classList.contains("hidden")) return; // win modal stays
      closeModal();
      return;
    }
    if (modalOpen() || !ui) return;
    if (e.key === "F2") { e.preventDefault(); openNewGame(); }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); ui.doUndo(); }
    else if (e.key.toLowerCase() === "h") { ui.showHint(); }
    else if (e.key.toLowerCase() === "m") { sound.toggleMute(); renderSoundBtn(); }
  });

  /* ---------- boot: preload card art, then deal ---------- */

  var urls = [CARD_BACK_URL];
  SUIT_SETS[4].forEach(function (suit) {
    for (var r = 1; r <= 13; r++) {
      urls.push("assets/cards/" + suit + "-" + r + ".png");
    }
  });

  var remaining = urls.length;
  var booted = false;
  function boot() {
    if (booted) return;
    booted = true;
    ui = new UI(sound, images);
    ui.onWin = openWin;
    window.spiderUI = ui; // debug/testing handle
    ui.startGame(savedSuits());
  }
  urls.forEach(function (url) {
    var img = new Image();
    img.onload = img.onerror = function () {
      remaining--;
      if (remaining === 0) boot();
    };
    img.src = url;
    images[url] = img;
  });
  setTimeout(boot, 8000); // safety net: start even if something failed to load
})();
