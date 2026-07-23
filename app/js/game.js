/* Spider solitaire rules engine. Pure logic, no DOM.
   Classic Microsoft rules:
   - 104 cards, 10 columns (4x6 + 6x5), only last card of each column face up.
   - Stock holds 50 cards = 5 deals of 10 (one per column).
   - Any face-up, same-suit, descending run may be moved onto a card of one
     higher rank (any suit) or onto an empty column.
   - Dealing is blocked while any column is empty.
   - A full K..A same-suit run is removed automatically (+100 points).
   - Score starts at 500, every move/deal/undo costs 1 point.
   - Win when all 8 sequences are completed. */
"use strict";

function SpiderGame(numSuits) {
  this.numSuits = numSuits;
  var deck = buildDeck(numSuits);

  this.columns = [];
  var pos = 0;
  for (var col = 0; col < 10; col++) {
    var n = col < 4 ? 6 : 5;
    var pile = deck.slice(pos, pos + n);
    pos += n;
    pile[pile.length - 1].faceUp = true;
    this.columns.push(pile);
  }
  this.stock = deck.slice(pos); // 50 cards, dealt 10 at a time from the end
  this.foundations = []; // arrays of 13 cards each, in K..A order
  this.allCards = deck;

  this.score = 500;
  this.moves = 0;
  this.history = [];
}

SpiderGame.prototype.won = function () {
  return this.foundations.length === 8;
};

/* True if the run columns[col][idx..end] is a movable unit:
   all face up, same suit, strictly descending by 1. */
SpiderGame.prototype.movable = function (col, idx) {
  var pile = this.columns[col];
  if (idx < 0 || idx >= pile.length) return false;
  for (var i = idx; i < pile.length; i++) {
    var c = pile[i];
    if (!c.faceUp) return false;
    if (i > idx) {
      var prev = pile[i - 1];
      if (c.suit !== prev.suit || c.rank !== prev.rank - 1) return false;
    }
  }
  return true;
};

/* Can the run starting with `card` be dropped on column `toCol`? */
SpiderGame.prototype.canDrop = function (card, toCol) {
  var pile = this.columns[toCol];
  if (pile.length === 0) return true;
  return pile[pile.length - 1].rank === card.rank + 1;
};

/* Removes a completed K..A same-suit run from the top of a column, if any.
   Returns a completion record or null. */
SpiderGame.prototype._checkCompletion = function (col) {
  var pile = this.columns[col];
  if (pile.length < 13) return null;
  var start = pile.length - 13;
  for (var i = 0; i < 13; i++) {
    var c = pile[start + i];
    if (!c.faceUp || c.suit !== pile[start].suit || c.rank !== 13 - i) return null;
  }
  var cards = pile.splice(start, 13);
  this.foundations.push(cards);
  this.score += 100;
  var flipped = false;
  if (pile.length > 0 && !pile[pile.length - 1].faceUp) {
    pile[pile.length - 1].faceUp = true;
    flipped = true;
  }
  return { col: col, cards: cards, flipped: flipped };
};

/* Moves the run columns[fromCol][idx..end] onto toCol.
   Returns a result object for the UI, or null if illegal. */
SpiderGame.prototype.moveRun = function (fromCol, idx, toCol) {
  if (fromCol === toCol) return null;
  if (!this.movable(fromCol, idx)) return null;
  var run = this.columns[fromCol].slice(idx);
  if (!this.canDrop(run[0], toCol)) return null;

  this.columns[fromCol].splice(idx);
  var dest = this.columns[toCol];
  for (var i = 0; i < run.length; i++) dest.push(run[i]);

  var src = this.columns[fromCol];
  var flippedCard = null;
  if (src.length > 0 && !src[src.length - 1].faceUp) {
    src[src.length - 1].faceUp = true;
    flippedCard = src[src.length - 1];
  }

  this.score -= 1;
  this.moves += 1;

  var completion = this._checkCompletion(toCol);
  this.history.push({
    type: "move",
    from: fromCol,
    to: toCol,
    count: run.length,
    flipped: !!flippedCard,
    completions: completion ? [completion] : []
  });

  return {
    run: run,
    from: fromCol,
    to: toCol,
    flippedCard: flippedCard,
    completions: completion ? [completion] : [],
    won: this.won()
  };
};

/* Deals one card to each column from the stock.
   Returns { ok:false, reason } when blocked, otherwise a result object. */
SpiderGame.prototype.dealRow = function () {
  if (this.stock.length === 0) return { ok: false, reason: "no-stock" };
  for (var col = 0; col < 10; col++) {
    if (this.columns[col].length === 0) return { ok: false, reason: "empty-column" };
  }
  var dealt = [];
  for (col = 0; col < 10; col++) {
    var card = this.stock.pop();
    card.faceUp = true;
    this.columns[col].push(card);
    dealt.push({ col: col, card: card });
  }
  this.score -= 1;
  this.moves += 1;

  var completions = [];
  for (col = 0; col < 10; col++) {
    var comp = this._checkCompletion(col);
    if (comp) completions.push(comp);
  }
  this.history.push({ type: "deal", completions: completions });

  return { ok: true, dealt: dealt, completions: completions, won: this.won() };
};

/* Reverts the last move or deal (including any sequence completions it
   caused). MS-style: undo itself also counts as a move and costs a point. */
SpiderGame.prototype.undo = function () {
  var rec = this.history.pop();
  if (!rec) return null;

  for (var i = rec.completions.length - 1; i >= 0; i--) {
    var comp = rec.completions[i];
    this.foundations.pop();
    this.score -= 100;
    var pile = this.columns[comp.col];
    if (comp.flipped) pile[pile.length - 1].faceUp = false;
    for (var j = 0; j < comp.cards.length; j++) pile.push(comp.cards[j]);
  }

  if (rec.type === "move") {
    var dest = this.columns[rec.to];
    var run = dest.splice(dest.length - rec.count, rec.count);
    var src = this.columns[rec.from];
    if (rec.flipped) src[src.length - 1].faceUp = false;
    for (var k = 0; k < run.length; k++) src.push(run[k]);
  } else if (rec.type === "deal") {
    // Push back in reverse deal order so the stock is restored exactly.
    for (var col = 9; col >= 0; col--) {
      var card = this.columns[col].pop();
      card.faceUp = false;
      this.stock.push(card);
    }
  }

  this.score -= 1;
  this.moves += 1;
  return rec;
};

/* All sensible moves, best first: { from, idx, to, score }. */
SpiderGame.prototype.findMoves = function () {
  var results = [];
  for (var from = 0; from < 10; from++) {
    var pile = this.columns[from];
    for (var idx = pile.length - 1; idx >= 0; idx--) {
      if (!this.movable(from, idx)) break;
      var card = pile[idx];
      var above = idx > 0 ? pile[idx - 1] : null;
      // Already sitting on its own same-suit successor: moving it is pointless.
      if (above && above.faceUp && above.suit === card.suit && above.rank === card.rank + 1) continue;
      for (var to = 0; to < 10; to++) {
        if (to === from) continue;
        var dest = this.columns[to];
        var score;
        if (dest.length === 0) {
          if (idx === 0) continue; // whole column to an empty column: pointless
          score = 1;
        } else {
          var top = dest[dest.length - 1];
          if (top.rank !== card.rank + 1) continue;
          score = top.suit === card.suit ? 10 : 3;
        }
        if (above && !above.faceUp) score += 4; // reveals a hidden card
        else if (!above) score += 2; // empties a column
        results.push({ from: from, idx: idx, to: to, score: score });
      }
    }
  }
  results.sort(function (a, b) { return b.score - a.score; });
  return results;
};

/* Best target for the run starting at columns[from][idx], or -1. */
SpiderGame.prototype.bestTarget = function (from, idx) {
  if (!this.movable(from, idx)) return -1;
  var card = this.columns[from][idx];
  var fallback = -1, empty = -1;
  for (var to = 0; to < 10; to++) {
    if (to === from) continue;
    var dest = this.columns[to];
    if (dest.length === 0) {
      if (empty === -1 && idx > 0) empty = to;
      continue;
    }
    var top = dest[dest.length - 1];
    if (top.rank !== card.rank + 1) continue;
    if (top.suit === card.suit) return to;
    if (fallback === -1) fallback = to;
  }
  if (fallback !== -1) return fallback;
  return empty;
};
