/* DOM rendering, input (drag & drop), animations and the win cascade.
   Game state lives in SpiderGame; this layer only mirrors it visually. */
"use strict";

function UI(sound, images) {
  this.sound = sound;
  this.images = images; // url -> preloaded Image (used by the win cascade)
  this.game = null;

  this.tableEl = document.getElementById("table");
  this.cardsEl = document.getElementById("cards");
  this.slotsEl = document.getElementById("slots");
  this.fxEl = document.getElementById("fx");

  this.cardEls = {};      // card id -> element
  this.locations = {};    // card id -> { zone, col, idx }
  this.lastTargets = {};  // card id -> last synced target
  this.metrics = null;
  this.slotEls = [];

  this.busyUntil = 0;
  this.syncToken = 0;
  this.drag = null;
  this.lastClick = { time: 0, id: null };
  this.hintIdx = 0;
  this.winActive = false;

  this.timerStart = 0;
  this.timerRunning = false;
  this.onWin = null; // set by main.js: called with stats when the cascade ends

  var self = this;
  window.addEventListener("resize", function () {
    if (!self.game) return;
    self.cancelDrag();
    self.computeMetrics();
    self.layoutSlots();
    self.sync({ animate: false });
  });
  this.tableEl.addEventListener("pointerdown", function (e) { self.onPointerDown(e); });
  window.addEventListener("pointermove", function (e) { self.onPointerMove(e); });
  window.addEventListener("pointerup", function (e) { self.onPointerUp(e); });

  setInterval(function () { self.updateTime(); }, 500);
}

UI.prototype.busy = function () { return Date.now() < this.busyUntil; };

/* ---------- layout ---------- */

UI.prototype.computeMetrics = function () {
  var vw = window.innerWidth, vh = window.innerHeight;
  var toolbarH = 48, side = 16;
  var gap = Math.max(6, Math.round(vw * 0.008));
  var cardW = Math.floor((vw - side * 2 - gap * 9) / 10);
  var maxH = Math.floor((vh - toolbarH) * 0.26);
  if (cardW / CARD_ASPECT > maxH) cardW = Math.floor(maxH * CARD_ASPECT);
  var cardH = Math.round(cardW / CARD_ASPECT);
  var left = Math.floor((vw - (cardW * 10 + gap * 9)) / 2);

  this.metrics = {
    vw: vw, vh: vh, gap: gap, cardW: cardW, cardH: cardH, left: left,
    colTop: toolbarH + 14,
    colBottom: vh - 14 - Math.round(cardH * 0.35),
    stockX: vw - side - cardW,
    stockY: vh - 14 - cardH,
    foundX: side,
    foundY: vh - 14 - cardH,
    upOff: Math.round(cardH * 0.27),
    downOff: Math.round(cardH * 0.13),
    stockGroupOff: Math.max(14, Math.round(cardW * 0.16)),
    foundOff: Math.round(cardW * 0.35)
  };
  var root = document.documentElement.style;
  root.setProperty("--card-w", cardW + "px");
  root.setProperty("--card-h", cardH + "px");
  root.setProperty("--card-r", Math.max(4, Math.round(cardW * 0.055)) + "px");
};

UI.prototype.colX = function (col) {
  return this.metrics.left + col * (this.metrics.cardW + this.metrics.gap);
};

UI.prototype.layoutSlots = function () {
  var self = this;
  if (this.slotEls.length === 0) {
    for (var i = 0; i < 10; i++) {
      var slot = document.createElement("div");
      slot.className = "slot";
      this.slotsEl.appendChild(slot);
      this.slotEls.push(slot);
    }
  }
  this.slotEls.forEach(function (slot, i) {
    slot.style.left = self.colX(i) + "px";
    slot.style.top = self.metrics.colTop + "px";
  });
};

/* Target position/orientation for every card, from the current game state. */
UI.prototype.computeTargets = function () {
  var g = this.game, m = this.metrics;
  var targets = {};
  this.locations = {};

  for (var col = 0; col < 10; col++) {
    var pile = g.columns[col];
    var nDown = 0;
    for (var i = 0; i < pile.length; i++) if (!pile[i].faceUp) nDown++;
    var nUp = pile.length - nDown;
    var natural = nDown * m.downOff + Math.max(0, nUp - 1) * m.upOff + m.cardH;
    var avail = m.colBottom - m.colTop;
    var scale = 1;
    if (natural > avail && pile.length > 1) {
      scale = (avail - m.cardH) / (natural - m.cardH);
      if (scale < 0.2) scale = 0.2;
    }
    var y = m.colTop;
    for (i = 0; i < pile.length; i++) {
      var card = pile[i];
      targets[card.id] = {
        x: this.colX(col), y: Math.round(y), z: 100 + i,
        faceUp: card.faceUp, zone: "col",
        grabbable: g.movable(col, i)
      };
      this.locations[card.id] = { zone: "col", col: col, idx: i };
      y += (card.faceUp ? m.upOff : m.downOff) * scale;
    }
  }

  for (var j = 0; j < g.stock.length; j++) {
    var sc = g.stock[j];
    var group = Math.floor(j / 10);
    targets[sc.id] = {
      x: m.stockX - (4 - group) * m.stockGroupOff, y: m.stockY, z: 5 + j,
      faceUp: false, zone: "stock", grabbable: true
    };
    this.locations[sc.id] = { zone: "stock", col: -1, idx: j };
  }

  for (var f = 0; f < g.foundations.length; f++) {
    var fpile = g.foundations[f]; // [K .. A]; keep the King on top visually
    for (i = 0; i < fpile.length; i++) {
      targets[fpile[i].id] = {
        x: m.foundX + f * m.foundOff, y: m.foundY, z: 40 + f * 13 + (12 - i),
        faceUp: true, zone: "foundation", grabbable: false
      };
      this.locations[fpile[i].id] = { zone: "foundation", col: -1, idx: i };
    }
  }
  return targets;
};

/* Applies targets to the DOM. opts: { animate=true, delays: {id: ms},
   targets: precomputed target map }. Cards mid-animation get a raised
   z-index that settles once the transition ends. */
UI.prototype.sync = function (opts) {
  opts = opts || {};
  var self = this;
  var targets = opts.targets || this.computeTargets();
  var token = ++this.syncToken;
  var animate = opts.animate !== false;
  if (!animate) this.tableEl.classList.add("no-anim");

  var maxDelay = 0;
  Object.keys(targets).forEach(function (id) {
    var el = self.cardEls[id];
    var t = targets[id];
    if (!el) return;
    var prev = self.lastTargets[id];
    var movedOrFlipped = !prev || prev.x !== t.x || prev.y !== t.y || prev.faceUp !== t.faceUp;
    var delay = (opts.delays && opts.delays[id]) || 0;
    if (delay > maxDelay) maxDelay = delay;
    var d = animate && delay ? delay + "ms" : "";
    el.style.transitionDelay = d;
    el.querySelector(".inner").style.transitionDelay = d;
    el.style.transform = "translate3d(" + t.x + "px," + t.y + "px,0)";
    el.style.zIndex = (animate && movedOrFlipped) ? 500 + t.z : t.z;
    el.classList.toggle("faceup", t.faceUp);
    el.classList.toggle("grabbable", !!t.grabbable);
    self.lastTargets[id] = t;
  });

  if (!animate) {
    void this.tableEl.offsetWidth; // flush styles before re-enabling transitions
    this.tableEl.classList.remove("no-anim");
  } else {
    setTimeout(function () {
      if (token !== self.syncToken) return;
      Object.keys(self.cardEls).forEach(function (id) {
        var el = self.cardEls[id];
        var t = self.lastTargets[id];
        if (t) el.style.zIndex = t.z;
        el.style.transitionDelay = "";
        el.querySelector(".inner").style.transitionDelay = "";
      });
    }, 340 + maxDelay);
  }
};

/* ---------- game lifecycle ---------- */

UI.prototype.buildCards = function () {
  var self = this;
  this.cardsEl.innerHTML = "";
  this.cardEls = {};
  this.lastTargets = {};
  this.game.allCards.forEach(function (card) {
    var el = document.createElement("div");
    el.className = "card";
    el.dataset.id = card.id;
    var inner = document.createElement("div");
    inner.className = "inner";
    var front = document.createElement("div");
    front.className = "face front";
    front.style.backgroundImage = "url('" + cardImageUrl(card) + "')";
    var back = document.createElement("div");
    back.className = "face back";
    back.style.backgroundImage = "url('" + CARD_BACK_URL + "')";
    inner.appendChild(front);
    inner.appendChild(back);
    el.appendChild(inner);
    self.cardsEl.appendChild(el);
    self.cardEls[card.id] = el;
  });
};

UI.prototype.startGame = function (numSuits) {
  var self = this;
  if (this._winCancel) this._winCancel(); // stop a still-running win cascade
  this.fxEl.classList.remove("active");
  this.winActive = false;
  this.cancelDrag();
  this.game = new SpiderGame(numSuits);
  this.computeMetrics();
  this.layoutSlots();
  this.buildCards();
  this.hintIdx = 0;

  // The face-down layout starts already in place; only the ten face-up top
  // cards are dealt from the stock, one per column.
  var m = this.metrics;
  var targets = this.computeTargets();
  var topIds = [];
  for (var col = 0; col < 10; col++) {
    var pile = this.game.columns[col];
    topIds.push(pile[pile.length - 1].id);
  }
  this.game.allCards.forEach(function (card) {
    var el = self.cardEls[card.id];
    var t = targets[card.id];
    if (topIds.indexOf(card.id) !== -1) {
      t = { x: m.stockX, y: m.stockY, z: 300 + topIds.indexOf(card.id),
            faceUp: false, zone: "stock", grabbable: false };
    }
    el.style.transform = "translate3d(" + t.x + "px," + t.y + "px,0)";
    el.style.zIndex = t.z;
    el.classList.toggle("faceup", t.faceUp);
    self.lastTargets[card.id] = t;
  });
  void this.tableEl.offsetWidth;

  var delays = {};
  topIds.forEach(function (id, i) { delays[id] = 60 + i * 55; });
  this.sound.play("deal", 60);
  // Not requestAnimationFrame: rAF stalls in background tabs and the deal
  // would never happen. The forced reflow above already committed the
  // starting positions, so a short timeout animates correctly.
  setTimeout(function () { self.sync({ delays: delays }); }, 30);

  var total = 60 + 10 * 55 + 400;
  this.busyUntil = Date.now() + total;
  this.timerStart = Date.now() + total;
  this.timerRunning = true;
  this.updateStats();
};

/* ---------- stats ---------- */

UI.prototype.updateStats = function () {
  document.getElementById("stat-score").textContent = this.game ? this.game.score : "";
  document.getElementById("stat-moves").textContent = this.game ? this.game.moves : "";
};

UI.prototype.elapsedSeconds = function () {
  if (!this.timerStart) return 0;
  return Math.max(0, Math.floor((Date.now() - this.timerStart) / 1000));
};

UI.prototype.formatTime = function (secs) {
  return Math.floor(secs / 60) + ":" + ("0" + (secs % 60)).slice(-2);
};

UI.prototype.updateTime = function () {
  if (!this.timerRunning) return;
  document.getElementById("stat-time").textContent = this.formatTime(this.elapsedSeconds());
};

/* ---------- actions ---------- */

/* Shared post-move/deal handling: staggered deal animation, two-phase
   sequence-completion animation, sounds, win hand-off. */
UI.prototype.afterAction = function (result) {
  var self = this;
  this.hintIdx = 0;
  this.updateStats();

  var dealDelays = {};
  var dealTime = 0;
  if (result.dealt) {
    result.dealt.forEach(function (d, i) { dealDelays[d.card.id] = i * 40; });
    dealTime = 10 * 40 + 100;
  }

  var completions = result.completions || [];
  var busy = 340 + dealTime;

  if (completions.length === 0) {
    this.sync({ delays: dealDelays });
  } else {
    // Phase 1: land the cards on the column as if nothing completed yet.
    var targets = this.computeTargets();
    var m = this.metrics;
    completions.forEach(function (comp) {
      var pile = self.game.columns[comp.col];
      var baseX = self.colX(comp.col), baseY = m.colTop, baseZ = 100;
      if (pile.length > 0) {
        var topCard = pile[pile.length - 1];
        var topT = targets[topCard.id];
        baseX = topT.x;
        baseY = topT.y + m.upOff;
        baseZ = topT.z + 1;
        if (comp.flipped) topT.faceUp = false; // still hidden in phase 1
      }
      comp.cards.forEach(function (c, i) {
        targets[c.id] = {
          x: baseX, y: baseY + i * m.upOff, z: baseZ + i,
          faceUp: true, zone: "col", grabbable: false
        };
      });
    });
    this.sync({ targets: targets, delays: dealDelays });

    // Phase 2: fly each completed sequence to its foundation pile.
    var phase1 = 420 + dealTime;
    setTimeout(function () {
      if (self.winActive) return;
      var delays = {};
      var t = 0;
      completions.forEach(function (comp) {
        self.sound.play("complete", t);
        comp.cards.forEach(function (c, i) { delays[c.id] = t + i * 30; });
        if (comp.flipped) self.sound.play("flip", t + 13 * 30);
        t += 13 * 30 + 250;
      });
      self.sync({ delays: delays });
    }, phase1);
    busy = phase1 + completions.length * (13 * 30 + 250) + 340;
  }

  if (result.flippedCard) this.sound.play("flip", 220 + dealTime);
  this.busyUntil = Date.now() + busy;

  if (result.won) {
    this.timerRunning = false;
    this.busyUntil = Date.now() + busy + 600000; // input stays off until restart
    setTimeout(function () { self.winSequence(); }, busy + 250);
  }
};

UI.prototype.performMove = function (from, idx, to) {
  var result = this.game.moveRun(from, idx, to);
  if (!result) return false;
  this.sound.play("drop");
  this.afterAction(result);
  return true;
};

UI.prototype.doDeal = function () {
  if (this.busy() || !this.game) return;
  var result = this.game.dealRow();
  if (!result.ok) {
    if (result.reason === "empty-column") {
      this.toast(i18n.t("toast.dealBlocked"));
      this.sound.play("invalid");
      this.shakeStock();
    }
    return;
  }
  this.sound.play("deal");
  this.afterAction(result);
};

UI.prototype.doUndo = function () {
  if (this.busy() || !this.game) return;
  var rec = this.game.undo();
  if (!rec) return;
  this.sound.play("drop");
  this.hintIdx = 0;
  this.updateStats();
  this.sync();
  this.busyUntil = Date.now() + 340;
};

UI.prototype.autoMove = function (col, idx) {
  var to = this.game.bestTarget(col, idx);
  if (to === -1) return;
  this.sound.play("pickup");
  this.performMove(col, idx, to);
};

UI.prototype.shakeStock = function () {
  var self = this;
  var n = this.game.stock.length;
  for (var j = Math.max(0, n - 10); j < n; j++) {
    var el = this.cardEls[this.game.stock[j].id];
    el.classList.add("shake");
  }
  setTimeout(function () {
    Object.keys(self.cardEls).forEach(function (id) {
      self.cardEls[id].classList.remove("shake");
    });
  }, 450);
};

/* ---------- hint ---------- */

UI.prototype.showHint = function () {
  if (this.busy() || !this.game) return;
  var moves = this.game.findMoves();
  if (moves.length === 0) {
    if (this.game.stock.length > 0) this.toast(i18n.t("toast.dealHint"));
    else this.toast(i18n.t("toast.noMoves"));
    this.sound.play("invalid");
    return;
  }
  var h = moves[this.hintIdx % moves.length];
  this.hintIdx++;

  var self = this;
  var els = [];
  var pile = this.game.columns[h.from];
  for (var i = h.idx; i < pile.length; i++) els.push(this.cardEls[pile[i].id]);
  var destPile = this.game.columns[h.to];
  if (destPile.length > 0) els.push(this.cardEls[destPile[destPile.length - 1].id]);
  else els.push(this.slotEls[h.to]);

  els.forEach(function (el) { el.classList.add("hint"); });
  setTimeout(function () {
    els.forEach(function (el) { el.classList.remove("hint"); });
  }, 1750);
};

/* ---------- drag & drop ---------- */

UI.prototype.onPointerDown = function (e) {
  if (!this.game || this.busy() || this.winActive || this.drag) return;
  var cardEl = e.target.closest ? e.target.closest(".card") : null;
  if (!cardEl) return;
  var id = cardEl.dataset.id;
  var loc = this.locations[id];
  if (!loc) return;
  e.preventDefault();

  if (loc.zone === "stock") {
    this.drag = { stockClick: true, id: id, startX: e.clientX, startY: e.clientY, moved: false };
    return;
  }
  if (loc.zone !== "col" || !this.game.movable(loc.col, loc.idx)) return;

  var pile = this.game.columns[loc.col];
  var ids = [];
  var rels = [];
  var base = this.lastTargets[id];
  for (var i = loc.idx; i < pile.length; i++) {
    var cid = pile[i].id;
    ids.push(cid);
    rels.push(this.lastTargets[cid].y - base.y);
  }
  this.drag = {
    id: id, col: loc.col, idx: loc.idx, ids: ids, rels: rels,
    startX: e.clientX, startY: e.clientY,
    grabDX: e.clientX - base.x, grabDY: e.clientY - base.y,
    moved: false
  };
};

UI.prototype.onPointerMove = function (e) {
  var d = this.drag;
  if (!d) return;
  if (!d.moved) {
    if (Math.abs(e.clientX - d.startX) < 5 && Math.abs(e.clientY - d.startY) < 5) return;
    if (d.stockClick) { this.drag = null; return; } // stock is click-only
    d.moved = true;
    this.sound.play("pickup");
    var self = this;
    d.ids.forEach(function (cid, i) {
      var el = self.cardEls[cid];
      el.classList.add("dragging");
      el.style.zIndex = 1000 + i;
    });
  }
  if (d.stockClick) return;
  var x = e.clientX - d.grabDX;
  var y = e.clientY - d.grabDY;
  d.curX = x;
  d.curY = y;
  var self2 = this;
  d.ids.forEach(function (cid, i) {
    self2.cardEls[cid].style.transform =
      "translate3d(" + x + "px," + (y + d.rels[i]) + "px,0)";
  });
};

UI.prototype.onPointerUp = function (e) {
  var d = this.drag;
  if (!d) return;
  this.drag = null;

  if (d.stockClick) {
    this.doDeal();
    return;
  }

  if (!d.moved) {
    // Click. A quick second click on the same card auto-moves it.
    var now = Date.now();
    if (this.lastClick.id === d.id && now - this.lastClick.time < 400) {
      this.lastClick = { time: 0, id: null };
      this.autoMove(d.col, d.idx);
    } else {
      this.lastClick = { time: now, id: d.id };
    }
    return;
  }

  var self = this;
  d.ids.forEach(function (cid) { self.cardEls[cid].classList.remove("dragging"); });

  var m = this.metrics;
  var cx = (d.curX !== undefined ? d.curX : e.clientX - d.grabDX) + m.cardW / 2;
  var col = Math.round((cx - m.left - m.cardW / 2) / (m.cardW + m.gap));
  var valid = false;
  if (col >= 0 && col <= 9 && col !== d.col) {
    var colCenter = this.colX(col) + m.cardW / 2;
    if (Math.abs(cx - colCenter) <= (m.cardW + m.gap) * 0.65) {
      var card = this.game.columns[d.col][d.idx];
      if (this.game.canDrop(card, col)) valid = true;
      else this.sound.play("invalid"); // aimed at a column, but illegal
    }
  }

  if (valid) {
    this.performMove(d.col, d.idx, col);
  } else {
    this.sync();
    this.busyUntil = Date.now() + 300;
  }
};

UI.prototype.cancelDrag = function () {
  if (!this.drag) return;
  var self = this;
  if (this.drag.ids) {
    this.drag.ids.forEach(function (cid) { self.cardEls[cid].classList.remove("dragging"); });
  }
  this.drag = null;
  if (this.game) this.sync({ animate: false });
};

/* ---------- toast ---------- */

UI.prototype.toast = function (msg) {
  var el = document.getElementById("toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(this._toastTimer);
  this._toastTimer = setTimeout(function () { el.classList.remove("show"); }, 2600);
};

/* ---------- win cascade ---------- */

UI.prototype.winSequence = function () {
  var self = this;
  this.winActive = true;
  this.sound.play("win");

  var canvas = this.fxEl;
  var dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
  var ctx = canvas.getContext("2d");
  ctx.scale(dpr, dpr);
  canvas.classList.add("active");

  var m = this.metrics;
  var queue = []; // cards to launch, in order
  for (var f = this.game.foundations.length - 1; f >= 0; f--) {
    var pile = this.game.foundations[f];
    for (var i = 0; i < pile.length; i++) queue.push(pile[i]);
  }

  var sprites = [];
  var launched = 0;
  var lastLaunch = 0;
  var done = false;
  var vw = window.innerWidth, vh = window.innerHeight;

  var cleanup = function () {
    done = true;
    canvas.classList.remove("active");
    canvas.removeEventListener("pointerdown", finish);
    window.removeEventListener("keydown", finish);
    self._winCancel = null;
  };
  var finish = function () {
    if (done) return;
    cleanup();
    if (self.onWin) {
      self.onWin({
        score: self.game.score,
        moves: self.game.moves,
        time: self.formatTime(self.elapsedSeconds())
      });
    }
  };
  this._winCancel = function () { if (!done) cleanup(); };
  canvas.addEventListener("pointerdown", finish);
  window.addEventListener("keydown", finish);

  var startedAt = Date.now();
  var step = function (ts) {
    if (done) return;
    if (launched < queue.length && ts - lastLaunch > 55) {
      lastLaunch = ts;
      var card = queue[launched++];
      var t = self.lastTargets[card.id];
      self.cardEls[card.id].style.visibility = "hidden";
      sprites.push({
        img: self.images[cardImageUrl(card)],
        x: t.x, y: t.y,
        vx: (Math.random() < 0.5 ? -1 : 1) * (1.5 + Math.random() * 4.5),
        vy: -(2 + Math.random() * 7)
      });
    }
    for (var i = sprites.length - 1; i >= 0; i--) {
      var s = sprites[i];
      s.vy += 0.5;
      s.x += s.vx;
      s.y += s.vy;
      if (s.y + m.cardH > vh) {
        s.y = vh - m.cardH;
        s.vy = -Math.abs(s.vy) * 0.78;
      }
      if (s.img) ctx.drawImage(s.img, s.x, s.y, m.cardW, m.cardH);
      if (s.x < -m.cardW || s.x > vw) sprites.splice(i, 1);
    }
    if ((launched >= queue.length && sprites.length === 0) || Date.now() - startedAt > 18000) {
      finish();
      return;
    }
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
};
