/* PartyMint pure game logic — no DOM, no network. Loaded by the app in
 * the browser and by the Node unit tests (tests/logic.test.mjs), so the
 * exact maths that ships is the maths that is tested.
 *
 * Scoring rules (also shown to players in /games/):
 *   Quiz Battle : correct = 500 + up to 500 speed bonus. Wrong = 0.
 *   Draw & Guess: guesser = 300 + up to 200 speed bonus; each correct
 *                 guess also earns the drawer 50.
 *   Word Race   : a valid, unique answer = 300 + order bonus
 *                 (1st in: +100, 2nd: +75, 3rd: +50, 4th: +25).
 *                 Two players giving the same answer cancel each other.
 *   Bluff       : picking the real answer = 300. Every player fooled by
 *                 your bluff earns you 200.
 */
(function (global) {
  "use strict";

  /* Room codes: 4 letters from an unambiguous alphabet (no 0/O, 1/I/L). */
  var CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  var CODE_LENGTH = 4;

  function genRoomCode(rng) {
    rng = rng || Math.random;
    var out = "";
    for (var i = 0; i < CODE_LENGTH; i++) {
      out += CODE_ALPHABET.charAt(Math.floor(rng() * CODE_ALPHABET.length));
    }
    return out;
  }

  function isValidRoomCode(code) {
    if (typeof code !== "string") return false;
    code = code.trim().toUpperCase();
    if (code.length !== CODE_LENGTH) return false;
    for (var i = 0; i < code.length; i++) {
      if (CODE_ALPHABET.indexOf(code.charAt(i)) === -1) return false;
    }
    return true;
  }

  function normaliseCode(code) {
    return String(code || "").trim().toUpperCase();
  }

  /* --- Quiz ------------------------------------------------------------ */
  function quizPoints(correct, elapsedMs, limitMs) {
    if (!correct) return 0;
    if (!(limitMs > 0)) return 500;
    var frac = 1 - Math.max(0, Math.min(elapsedMs, limitMs)) / limitMs;
    return 500 + Math.round(500 * frac);
  }

  /* --- Draw & Guess ---------------------------------------------------- */
  function drawGuessPoints(elapsedMs, limitMs) {
    if (!(limitMs > 0)) return 300;
    var frac = 1 - Math.max(0, Math.min(elapsedMs, limitMs)) / limitMs;
    return 300 + Math.round(200 * frac);
  }
  var DRAWER_POINTS_PER_GUESS = 50;

  function normaliseGuess(s) {
    return String(s || "")
      .toLowerCase()
      .replace(/[^a-z0-9 ]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .replace(/^(the|a|an) /, "");
  }

  function guessMatches(guess, word) {
    return normaliseGuess(guess) === normaliseGuess(word);
  }

  /* --- Word Race ------------------------------------------------------- */
  var WORD_RACE_BASE = 300;
  var WORD_RACE_ORDER_BONUS = [100, 75, 50, 25];

  function wordRacePoints(orderIndex) {
    var bonus = orderIndex < WORD_RACE_ORDER_BONUS.length ? WORD_RACE_ORDER_BONUS[orderIndex] : 0;
    return WORD_RACE_BASE + bonus;
  }

  /* Validate one submission. listWords is the category's lowercase word
   * list (array or Set-like object). Returns {ok, reason}. */
  function validateWordRaceAnswer(answer, letter, listWords) {
    var a = String(answer || "").trim().toLowerCase();
    if (a.length < 3) return { ok: false, reason: "too-short" };
    if (a.charAt(0) !== String(letter || "").toLowerCase()) return { ok: false, reason: "wrong-letter" };
    if (!/^[a-z][a-z \-']*$/.test(a)) return { ok: false, reason: "bad-chars" };
    var inList = Array.isArray(listWords)
      ? listWords.indexOf(a) !== -1
      : !!(listWords && listWords[a]);
    if (!inList) return { ok: false, reason: "not-in-list" };
    return { ok: true, reason: "" };
  }

  /* Given submissions [{playerId, answer, at}] in arrival order, find the
   * answers given by more than one player (they cancel). */
  function wordRaceDuplicates(submissions) {
    var counts = {};
    submissions.forEach(function (s) {
      var key = String(s.answer || "").trim().toLowerCase();
      counts[key] = (counts[key] || 0) + 1;
    });
    var dup = {};
    Object.keys(counts).forEach(function (k) { if (counts[k] > 1) dup[k] = true; });
    return dup;
  }

  /* --- Bluff ----------------------------------------------------------- */
  var BLUFF_REAL_POINTS = 300;
  var BLUFF_FOOL_POINTS = 200;

  /* Deterministic shuffle (seeded) so tests can reproduce it. */
  function shuffle(arr, rng) {
    rng = rng || Math.random;
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  /* --- Family-safe text filter ----------------------------------------- */
  /* Compact built-in profanity list, matched whole-word and
   * case-insensitively; matched words are masked, everything else is
   * returned untouched. Applied to player names and bluff texts only —
   * never to guesses or quiz answers (a guess must match as typed). */
  var PROFANITY = [
    "fuck", "fucking", "fucked", "fucker", "motherfucker", "shit", "shitty",
    "bullshit", "bitch", "bitches", "bastard", "asshole", "arsehole",
    "dick", "dickhead", "cock", "pussy", "whore", "slut", "cunt",
    "damn", "damned", "hell", "piss", "pissed", "crap", "crappy",
    "wank", "wanker", "bollocks", "bugger", "bloody"
  ];
  var PROFANITY_RE = new RegExp("\\b(?:" + PROFANITY.join("|") + ")\\b", "gi");

  function filterText(str) {
    PROFANITY_RE.lastIndex = 0;
    return String(str == null ? "" : str).replace(PROFANITY_RE, "•••");
  }

  /* --- Podium ---------------------------------------------------------- */
  /* players: [{id, name, color, score}] -> sorted copy, best first.
   * Ties keep join order (stable on the input order). */
  function podium(players) {
    return players
      .map(function (p, i) { return { p: p, i: i }; })
      .sort(function (a, b) { return (b.p.score - a.p.score) || (a.i - b.i); })
      .map(function (x) { return x.p; });
  }

  var api = {
    CODE_ALPHABET: CODE_ALPHABET,
    CODE_LENGTH: CODE_LENGTH,
    genRoomCode: genRoomCode,
    isValidRoomCode: isValidRoomCode,
    normaliseCode: normaliseCode,
    quizPoints: quizPoints,
    drawGuessPoints: drawGuessPoints,
    DRAWER_POINTS_PER_GUESS: DRAWER_POINTS_PER_GUESS,
    normaliseGuess: normaliseGuess,
    guessMatches: guessMatches,
    WORD_RACE_BASE: WORD_RACE_BASE,
    wordRacePoints: wordRacePoints,
    validateWordRaceAnswer: validateWordRaceAnswer,
    wordRaceDuplicates: wordRaceDuplicates,
    BLUFF_REAL_POINTS: BLUFF_REAL_POINTS,
    BLUFF_FOOL_POINTS: BLUFF_FOOL_POINTS,
    shuffle: shuffle,
    filterText: filterText,
    podium: podium
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.PMLogic = api;
})(typeof window !== "undefined" ? window : globalThis);
