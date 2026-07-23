/* Fallback copy of translations.csv for when the browser cannot read local
   files (i.e. index.html opened directly from disk without Start Spider.bat).
   The text between the backticks is plain CSV — keep it identical to
   translations.csv when you edit translations. Whenever the real CSV is
   readable (the .bat, the Flatpak, or any http server), it takes priority
   over this copy. */
var TRANSLATIONS_CSV_FALLBACK = `key,en,ru
_name,English,Русский
app.title,Spider Solitaire,Пасьянс «Паук»
toolbar.new,New Game,Новая игра
toolbar.undo,Undo,Отменить
toolbar.hint,Hint,Подсказка
toolbar.new.tip,New game (F2),Новая игра (F2)
toolbar.undo.tip,Undo (Ctrl+Z),Отменить ход (Ctrl+Z)
toolbar.hint.tip,Hint (H),Подсказка (H)
toolbar.sound.tip,Toggle sound (M),Звук вкл/выкл (M)
toolbar.lang.tip,Language,Язык
toolbar.fullscreen.tip,Fullscreen,Во весь экран
stats.score,Score,Очки
stats.moves,Moves,Ходы
stats.time,Time,Время
modal.newgame,New Game,Новая игра
modal.difficulty,Choose difficulty,Выберите сложность
diff.1.title,1 Suit,1 масть
diff.1.desc,Easy — Spades only,Легко — только пики
diff.2.title,2 Suits,2 масти
diff.2.desc,Medium — Spades & Hearts,Средне — пики и червы
diff.3.title,3 Suits,3 масти
diff.3.desc,"Hard — Spades, Hearts & Diamonds","Сложно — пики, червы и бубны"
diff.4.title,4 Suits,4 масти
diff.4.desc,Expert — all suits,Эксперт — все масти
modal.deal,Deal,Раздать
modal.cancel,Cancel,Отмена
win.title,You Won!,Победа!
win.stats,Score {score} · {moves} moves · {time},Очки: {score} · Ходы: {moves} · Время: {time}
win.again,Play Again,Играть ещё
toast.dealBlocked,You may not deal a new row while any column is empty.,"Нельзя сдавать новый ряд, пока есть пустые столбцы."
toast.dealHint,No useful moves — deal a new row.,Полезных ходов нет — сдайте новый ряд.
toast.noMoves,No moves available. Undo or start a new game.,Ходов больше нет. Отмените ход или начните новую игру.
`;
