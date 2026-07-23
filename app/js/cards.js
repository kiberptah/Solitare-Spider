/* Card model + deck building. Pure data, no DOM. */
"use strict";

var SUIT_SETS = {
  1: ["spades"],
  2: ["spades", "hearts"],
  3: ["spades", "hearts", "diamonds"],
  4: ["spades", "hearts", "diamonds", "clubs"]
};

/* Builds the 104-card spider deck for the given number of suits (1-4),
   already shuffled. Each card: { id, suit, rank (1=A .. 13=K), faceUp }.
   The 8 single-suit decks are spread as evenly as possible over the chosen
   suits; with 3 suits that is the conventional 3+3+2 split. */
function buildDeck(numSuits) {
  var suits = SUIT_SETS[numSuits];
  var base = Math.floor(8 / suits.length);
  var extra = 8 % suits.length; // first `extra` suits get one deck more
  var cards = [];
  var id = 0;
  for (var s = 0; s < suits.length; s++) {
    var copies = base + (s < extra ? 1 : 0);
    for (var c = 0; c < copies; c++) {
      for (var r = 1; r <= 13; r++) {
        cards.push({ id: "c" + (id++), suit: suits[s], rank: r, faceUp: false });
      }
    }
  }
  // Fisher-Yates shuffle
  for (var i = cards.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1));
    var tmp = cards[i];
    cards[i] = cards[j];
    cards[j] = tmp;
  }
  return cards;
}

function cardImageUrl(card) {
  return "assets/cards/" + card.suit + "-" + card.rank + ".png";
}

var CARD_BACK_URL = "assets/cards/back.png";

/* Aspect ratio of the card art (width / height). */
var CARD_ASPECT = 1534 / 2160;
