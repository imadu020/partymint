/* PartyMint host game engine — pure state machines, no DOM, no PeerJS.
 * The host's browser runs one Room; net.js wires Room.emit() to the
 * guests' data connections and feeds guest messages into handleMessage.
 * The Node tests drive this exact file with mock transports.
 *
 * Protocol v1 (all messages are JSON objects with v:1):
 *   guest -> host : join is handled by net.js; in-game messages:
 *     {t:'answer', choice} {t:'guess', text} {t:'stroke', seg}
 *     {t:'clear'} {t:'word', text} {t:'bluff', text} {t:'vote', id}
 *     {t:'pick', word} {t:'sync'}
 *   host -> guest : {t:'view', view} personalised snapshot per player,
 *     {t:'stroke', seg} relayed drawing, {t:'clear'} relayed,
 *     {t:'canvas', strokes} full redraw for one player,
 *     {t:'error', msg}
 * The host is also a player (id 'host') and plays on the big screen.
 */
(function (global) {
  "use strict";

  var Logic, Data;
  if (typeof module !== "undefined" && module.exports) {
    Logic = require("./logic.js");
    Data = require("./data.js");
  } else {
    Logic = global.PMLogic;
    Data = global.PMData;
  }

  var MAX_PLAYERS = 8;

  function defaultScheduler() {
    return {
      setTimeout: function (fn, ms) { return setTimeout(fn, ms); },
      clearTimeout: function (id) { clearTimeout(id); },
      now: function () { return Date.now(); }
    };
  }

  function Room(opts) {
    opts = opts || {};
    this.send = opts.send || function () {};       // (playerId|'*', msg)
    this.sched = opts.scheduler || defaultScheduler();
    this.rng = opts.rng || Math.random;
    this.code = opts.code || "";
    this.players = [];                              // join order
    this.byId = {};
    this.phase = "lobby";                           // lobby | playing | podium
    this.game = null;                               // per-game state
    this.timer = null;
  }

  Room.prototype._player = function (id) { return this.byId[id] || null; };

  Room.prototype.addPlayer = function (id, name, color) {
    if (this.byId[id]) { // reconnect of same id: refresh
      var ex = this.byId[id];
      ex.connected = true; ex.name = name || ex.name; ex.color = color || ex.color;
      this.emitViews();
      return ex;
    }
    if (this.players.length >= MAX_PLAYERS) return null;
    var p = {
      id: id, name: String(name || "Player").slice(0, 16) || "Player",
      color: color || "#651FFF", score: 0, connected: true,
      active: this.phase === "lobby" || this.phase === "podium"
    };
    this.players.push(p); this.byId[id] = p;
    this.emitViews();
    return p;
  };

  Room.prototype.removePlayer = function (id) {
    var p = this.byId[id];
    if (!p) return;
    p.connected = false;
    if (this.phase === "playing" && this.game) this.game.onLeave && this.game.onLeave(id);
    this.emitViews();
  };

  Room.prototype.roster = function () {
    var self = this;
    return this.players.map(function (p) {
      return { id: p.id, name: p.name, color: p.color, score: p.score,
               connected: p.connected, active: p.active && p.connected,
               waiting: !p.active };
    });
  };

  Room.prototype._activePlayers = function () {
    return this.players.filter(function (p) { return p.active && p.connected; });
  };

  Room.prototype._setTimer = function (fn, ms) {
    this._clearTimer();
    var self = this;
    this.timer = this.sched.setTimeout(function () { self.timer = null; fn(); }, ms);
  };
  Room.prototype._clearTimer = function () {
    if (this.timer !== null) { this.sched.clearTimeout(this.timer); this.timer = null; }
  };

  Room.prototype.startGame = function (gameId, settings) {
    if (this.phase === "playing") return false;
    this.players.forEach(function (p) { p.score = 0; p.active = true; });
    this.phase = "playing";
    var makers = { quiz: makeQuiz, draw: makeDraw, wordrace: makeWordRace, bluff: makeBluff };
    if (!makers[gameId]) return false;
    this.game = makers[gameId](this, settings || {});
    this.game.begin();
    this.emitViews();
    return true;
  };

  Room.prototype.endToLobby = function () {
    this._clearTimer();
    this.game = null;
    this.phase = "lobby";
    this.players.forEach(function (p) { p.active = true; });
    this.emitViews();
  };

  Room.prototype._toPodium = function () {
    this._clearTimer();
    this.game = null;
    this.phase = "podium";
    this.players.forEach(function (p) { p.active = true; });
    this.emitViews();
  };

  Room.prototype.handleMessage = function (playerId, msg) {
    if (!msg || typeof msg !== "object") return;
    if (this.phase === "playing" && this.game) this.game.onMessage(playerId, msg);
  };

  Room.prototype.viewFor = function (playerId) {
    var base = { phase: this.phase, code: this.code, players: this.roster(), you: playerId };
    if (this.phase !== "playing" || !this.game) return base;
    var v = this.game.viewFor(playerId);
    for (var k in v) base[k] = v[k];
    return base;
  };

  Room.prototype.emitViews = function () {
    var self = this;
    this.players.forEach(function (p) {
      if (p.connected) self.send(p.id, { v: 1, t: "view", view: self.viewFor(p.id) });
    });
  };

  Room.prototype.error = function (playerId, msg) {
    this.send(playerId, { v: 1, t: "error", msg: msg });
  };

  /* ================= QUIZ ================= */
  function makeQuiz(room, settings) {
    var cat = settings.category || "mixed";
    var total = Math.max(3, Math.min(15, settings.questions || 8));
    var limitMs = (settings.seconds || 15) * 1000;
    var pool = [];
    if (Array.isArray(settings.packQuestions)) {
      /* Host's own custom pack (packs.js): only questions that pass
       * the same shape bar as the built-in banks join the deck —
       * non-empty text, exactly 4 distinct options, one correct
       * index. An all-invalid pack falls back to General Knowledge
       * rather than breaking the game. */
      pool = settings.packQuestions.filter(function (q) {
        if (!q || typeof q.q !== "string" || !q.q.trim()) return false;
        if (!Array.isArray(q.o) || q.o.length !== 4) return false;
        var seen = {};
        for (var i = 0; i < 4; i++) {
          if (typeof q.o[i] !== "string" || !q.o[i].trim()) return false;
          var k = q.o[i].trim().toLowerCase();
          if (seen[k]) return false;
          seen[k] = 1;
        }
        return typeof q.a === "number" && Math.floor(q.a) === q.a && q.a >= 0 && q.a <= 3;
      }).slice();
      if (!pool.length) pool = Data.QUIZ.general.questions.slice();
    } else if (cat === "mixed") {
      Object.keys(Data.QUIZ).forEach(function (k) {
        Data.QUIZ[k].questions.forEach(function (q) { pool.push(q); });
      });
    } else {
      pool = (Data.QUIZ[cat] || Data.QUIZ.general).questions.slice();
    }
    var deck = Logic.shuffle(pool, room.rng).slice(0, total);
    var state = { idx: -1, phase: "question", answers: {}, startedAt: 0, current: null, gained: {} };

    function next() {
      state.idx++;
      if (state.idx >= deck.length) { room._toPodium(); return; }
      state.current = deck[state.idx];
      state.answers = {}; state.gained = {};
      state.phase = "question";
      state.startedAt = room.sched.now();
      room._setTimer(reveal, limitMs);
      room.emitViews();
    }
    function reveal() {
      room._clearTimer();
      state.phase = "reveal";
      Object.keys(state.answers).forEach(function (pid) {
        var a = state.answers[pid];
        var pts = Logic.quizPoints(a.choice === state.current.a, a.elapsed, limitMs);
        state.gained[pid] = pts;
        var p = room._player(pid); if (p) p.score += pts;
      });
      room._setTimer(next, 4000);
      room.emitViews();
    }
    function maybeFinish() {
      var act = room._activePlayers();
      var done = act.every(function (p) { return state.answers[p.id]; });
      if (done && act.length) reveal();
    }
    return {
      begin: next,
      onMessage: function (pid, msg) {
        if (msg.t !== "answer" || state.phase !== "question") return;
        var p = room._player(pid);
        if (!p || !p.active || state.answers[pid]) return;
        state.answers[pid] = { choice: msg.choice, elapsed: room.sched.now() - state.startedAt };
        room.emitViews();
        maybeFinish();
      },
      onLeave: function () { if (state.phase === "question") maybeFinish(); },
      viewFor: function (pid) {
        var v = { game: "quiz", gphase: state.phase, idx: state.idx, total: deck.length,
                  q: state.current.q, options: state.current.o,
                  answered: Object.keys(state.answers).length,
                  playersActive: room._activePlayers().length,
                  yourAnswer: state.answers[pid] ? state.answers[pid].choice : null };
        if (state.phase === "question") v.limitMs = limitMs;
        if (state.phase === "reveal") { v.correct = state.current.a; v.gained = state.gained; }
        return v;
      }
    };
  }

  /* ================= DRAW & GUESS ================= */
  function makeDraw(room, settings) {
    var limitMs = (settings.seconds || 60) * 1000;
    var order = room.players.filter(function (p) { return p.connected; }).map(function (p) { return p.id; });
    var state = { turn: -1, phase: "pick", drawerId: null, words: [], word: null,
                  strokes: [], feed: [], guessed: {}, gained: {}, startedAt: 0 };

    function nextTurn() {
      state.turn++;
      if (state.turn >= order.length) { room._toPodium(); return; }
      state.drawerId = order[state.turn];
      var drawer = room._player(state.drawerId);
      if (!drawer || !drawer.connected) { nextTurn(); return; }
      state.words = Logic.shuffle(Data.DRAW_WORDS, room.rng).slice(0, 3);
      state.word = null; state.strokes = []; state.feed = []; state.guessed = {}; state.gained = {};
      state.phase = "pick";
      room._setTimer(function () { choose(state.words[0]); }, 12000);
      room.emitViews();
    }
    function choose(word) {
      if (state.phase !== "pick") return;
      room._clearTimer();
      state.word = word; state.phase = "draw"; state.startedAt = room.sched.now();
      room._setTimer(reveal, limitMs);
      room.emitViews();
    }
    function reveal() {
      room._clearTimer();
      state.phase = "reveal";
      room._setTimer(nextTurn, 4500);
      room.emitViews();
    }
    function maybeFinish() {
      var others = room._activePlayers().filter(function (p) { return p.id !== state.drawerId; });
      if (others.length && others.every(function (p) { return state.guessed[p.id]; })) reveal();
    }
    return {
      begin: nextTurn,
      onMessage: function (pid, msg) {
        var p = room._player(pid);
        if (!p) return;
        if (msg.t === "pick" && state.phase === "pick" && pid === state.drawerId) {
          if (state.words.indexOf(msg.word) !== -1) choose(msg.word);
          return;
        }
        if (msg.t === "stroke" && state.phase === "draw" && pid === state.drawerId && msg.seg) {
          state.strokes.push(msg.seg);
          room.players.forEach(function (o) {
            if (o.connected && o.id !== pid) room.send(o.id, { v: 1, t: "stroke", seg: msg.seg });
          });
          return;
        }
        if (msg.t === "clear" && state.phase === "draw" && pid === state.drawerId) {
          state.strokes = [];
          room.send("*", { v: 1, t: "clear" });
          return;
        }
        if (msg.t === "sync") {
          room.send(pid, { v: 1, t: "canvas", strokes: state.strokes });
          return;
        }
        if (msg.t === "guess" && state.phase === "draw" && pid !== state.drawerId && p.active && !state.guessed[pid]) {
          var text = String(msg.text || "").slice(0, 40);
          if (!text) return;
          if (Logic.guessMatches(text, state.word)) {
            var pts = Logic.drawGuessPoints(room.sched.now() - state.startedAt, limitMs);
            state.guessed[pid] = true;
            state.gained[pid] = pts; p.score += pts;
            var d = room._player(state.drawerId);
            if (d) { d.score += Logic.DRAWER_POINTS_PER_GUESS; state.gained[state.drawerId] = (state.gained[state.drawerId] || 0) + Logic.DRAWER_POINTS_PER_GUESS; }
            state.feed.push({ name: p.name, text: "guessed the word!", kind: "hit" });
            room.emitViews();
            maybeFinish();
          } else {
            state.feed.push({ name: p.name, text: text, kind: "guess" });
            if (state.feed.length > 30) state.feed.splice(0, state.feed.length - 30);
            room.emitViews();
          }
        }
      },
      onLeave: function (pid) {
        if (state.phase === "draw" || state.phase === "pick") {
          if (pid === state.drawerId) reveal();
          else maybeFinish();
        }
      },
      viewFor: function (pid) {
        var drawer = room._player(state.drawerId);
        var v = { game: "draw", gphase: state.phase,
                  drawer: drawer ? { id: drawer.id, name: drawer.name } : null,
                  feed: state.feed, gained: state.gained,
                  youGuessed: !!state.guessed[pid], isDrawer: pid === state.drawerId,
                  guessedCount: Object.keys(state.guessed).length };
        if (state.phase === "pick") {
          v.limitMs = 12000;
          v.words = pid === state.drawerId ? state.words : null;
        }
        if (state.phase === "draw") {
          v.limitMs = limitMs;
          v.word = pid === state.drawerId ? state.word : null;
          v.blanks = state.word ? state.word.replace(/[a-z0-9]/gi, "_") : "";
        }
        if (state.phase === "reveal") v.word = state.word;
        return v;
      }
    };
  }

  /* ================= WORD RACE ================= */
  function lettersFor(words) {
    var counts = {};
    words.forEach(function (w) { counts[w.charAt(0)] = (counts[w.charAt(0)] || 0) + 1; });
    return Object.keys(counts).filter(function (c) { return counts[c] >= 3; });
  }
  function makeWordRace(room, settings) {
    var rounds = Math.max(3, Math.min(10, settings.rounds || 6));
    var limitMs = (settings.seconds || 30) * 1000;
    var catKeys = Object.keys(Data.WORD_RACE);
    var state = { round: 0, phase: "submit", cat: null, letter: null, subs: [], rows: [] };

    function next() {
      state.round++;
      if (state.round > rounds) { room._toPodium(); return; }
      var catKey = catKeys[Math.floor(room.rng() * catKeys.length)];
      state.cat = Data.WORD_RACE[catKey];
      var letters = lettersFor(state.cat.words);
      state.letter = letters[Math.floor(room.rng() * letters.length)];
      state.subs = []; state.rows = []; state.phase = "submit";
      room._setTimer(results, limitMs);
      room.emitViews();
    }
    function results() {
      room._clearTimer();
      state.phase = "results";
      var dup = Logic.wordRaceDuplicates(state.subs);
      var order = 0;
      state.rows = state.subs.map(function (s) {
        var val = Logic.validateWordRaceAnswer(s.answer, state.letter, state.cat.words);
        var p = room._player(s.playerId);
        if (!val.ok) return { name: p ? p.name : "?", answer: s.answer, verdict: "invalid", reason: val.reason, points: 0 };
        if (dup[String(s.answer).trim().toLowerCase()]) return { name: p ? p.name : "?", answer: s.answer, verdict: "dup", reason: "", points: 0 };
        var pts = Logic.wordRacePoints(order++);
        if (p) p.score += pts;
        return { name: p ? p.name : "?", answer: s.answer, verdict: "ok", reason: "", points: pts };
      });
      room._setTimer(next, 5000);
      room.emitViews();
    }
    function maybeFinish() {
      var act = room._activePlayers();
      if (act.length && act.every(function (p) { return state.subs.some(function (s) { return s.playerId === p.id; }); })) results();
    }
    return {
      begin: next,
      onMessage: function (pid, msg) {
        if (msg.t !== "word" || state.phase !== "submit") return;
        var p = room._player(pid);
        if (!p || !p.active) return;
        if (state.subs.some(function (s) { return s.playerId === pid; })) return;
        state.subs.push({ playerId: pid, answer: String(msg.text || "").slice(0, 30), at: room.sched.now() });
        room.emitViews();
        maybeFinish();
      },
      onLeave: function () { if (state.phase === "submit") maybeFinish(); },
      viewFor: function (pid) {
        var mine = state.subs.filter(function (s) { return s.playerId === pid; })[0];
        var v = { game: "wordrace", gphase: state.phase, round: state.round, rounds: rounds,
                  category: state.cat.label, letter: state.letter.toUpperCase(),
                  submitted: state.subs.length, playersActive: room._activePlayers().length,
                  yourWord: mine ? mine.answer : null };
        if (state.phase === "submit") v.limitMs = limitMs;
        if (state.phase === "results") v.rows = state.rows;
        return v;
      }
    };
  }

  /* ================= BLUFF ================= */
  function makeBluff(room, settings) {
    var rounds = Math.max(3, Math.min(8, settings.rounds || 5));
    var writeMs = (settings.seconds || 45) * 1000;
    var deck = Logic.shuffle(Data.BLUFF, room.rng).slice(0, rounds);
    var state = { round: 0, phase: "write", current: null, bluffs: {}, options: [], votes: {}, revealRows: [] };

    function next() {
      state.round++;
      if (state.round > deck.length) { room._toPodium(); return; }
      state.current = deck[state.round - 1];
      state.bluffs = {}; state.options = []; state.votes = {}; state.revealRows = [];
      state.phase = "write";
      room._setTimer(toVote, writeMs);
      room.emitViews();
    }
    function toVote() {
      room._clearTimer();
      var opts = Object.keys(state.bluffs).map(function (pid) {
        return { id: "b-" + pid, text: state.bluffs[pid], author: pid };
      });
      opts.push({ id: "real", text: state.current.a, author: null });
      state.options = Logic.shuffle(opts, room.rng);
      state.phase = "vote";
      room._setTimer(reveal, 30000);
      room.emitViews();
    }
    function reveal() {
      room._clearTimer();
      var gained = {};
      state.revealRows = state.options.map(function (o) {
        var voters = Object.keys(state.votes).filter(function (pid) { return state.votes[pid] === o.id; });
        var pts = 0;
        if (o.author === null) {
          voters.forEach(function (pid) {
            var p = room._player(pid); if (p) { p.score += Logic.BLUFF_REAL_POINTS; gained[pid] = (gained[pid] || 0) + Logic.BLUFF_REAL_POINTS; }
          });
        } else {
          pts = voters.length * Logic.BLUFF_FOOL_POINTS;
          var a = room._player(o.author);
          if (a && voters.length) { a.score += pts; gained[o.author] = (gained[o.author] || 0) + pts; }
        }
        return { id: o.id, text: o.text, real: o.author === null,
                 authorName: o.author === null ? null : (room._player(o.author) || {}).name,
                 voters: voters.map(function (pid) { return (room._player(pid) || {}).name; }),
                 points: o.author === null ? voters.length * Logic.BLUFF_REAL_POINTS : pts };
      });
      state.gained = gained;
      state.phase = "reveal";
      room._setTimer(next, 6000);
      room.emitViews();
    }
    function activeCount() { return room._activePlayers().length; }
    function maybeVote() {
      var act = room._activePlayers();
      if (act.length && act.every(function (p) { return state.bluffs[p.id]; })) toVote();
    }
    function maybeReveal() {
      var act = room._activePlayers();
      if (act.length && act.every(function (p) { return state.votes[p.id]; })) reveal();
    }
    return {
      begin: next,
      onMessage: function (pid, msg) {
        var p = room._player(pid);
        if (!p || !p.active) return;
        if (msg.t === "bluff" && state.phase === "write") {
          var text = Logic.filterText(String(msg.text || "").trim().slice(0, 80));
          if (!text) return;
          if (Logic.normaliseGuess(text) === Logic.normaliseGuess(state.current.a)) {
            room.error(pid, "That is the real answer — invent a fake one!");
            return;
          }
          state.bluffs[pid] = text;
          room.emitViews();
          maybeVote();
          return;
        }
        if (msg.t === "vote" && state.phase === "vote") {
          var opt = state.options.filter(function (o) { return o.id === msg.id; })[0];
          if (!opt) return;
          if (opt.author === pid) { room.error(pid, "You can't vote for your own bluff."); return; }
          state.votes[pid] = msg.id;
          room.emitViews();
          maybeReveal();
        }
      },
      onLeave: function () {
        if (state.phase === "write") maybeVote();
        if (state.phase === "vote") maybeReveal();
      },
      viewFor: function (pid) {
        var v = { game: "bluff", gphase: state.phase, round: state.round, rounds: deck.length,
                  q: state.current.q, submitted: Object.keys(state.bluffs).length,
                  voted: Object.keys(state.votes).length, playersActive: activeCount(),
                  yourBluff: state.bluffs[pid] || null, yourVote: state.votes[pid] || null };
        if (state.phase === "write") v.limitMs = writeMs;
        if (state.phase === "vote") {
          v.limitMs = 30000;
          v.options = state.options.map(function (o) { return { id: o.id, text: o.text, mine: o.author === pid }; });
        }
        if (state.phase === "reveal") { v.rows = state.revealRows; v.realAnswer = state.current.a; v.fact = state.current.fact; v.gained = state.gained; }
        return v;
      }
    };
  }

  var api = { Room: Room, MAX_PLAYERS: MAX_PLAYERS };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.PMEngine = api;
})(typeof window !== "undefined" ? window : globalThis);
