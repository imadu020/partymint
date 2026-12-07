/* PartyMint device memory — the last party's roster, the host's game
 * settings, and recent final scores. Everything lives in this
 * browser's localStorage, on this device only: no account, no server,
 * nothing is uploaded. Loaded by the app in the browser and by the
 * Node unit tests (tests/store.test.mjs), the same pattern as
 * logic.js, so the code that ships is the code that is tested. */
(function (global) {
  "use strict";

  var ROSTER_KEY = "pm-roster";
  var SETTINGS_KEY = "pm-settings";
  var HISTORY_KEY = "pm-history";
  var HISTORY_CAP = 20;
  var DEDUPE_MS = 15000; // podium views re-render in bursts; one game = one entry

  var GAMES = ["quiz", "draw", "wordrace", "bluff"];
  var QUIZ_CATS = ["mixed", "general", "pakistan", "cricket", "movies", "science"];
  var QUIZ_N = [3, 5, 8, 10];
  var QUIZ_S = [10, 15, 20];
  var DRAW_S = [45, 60, 90];
  var WR_N = [4, 6, 8];
  var BLUFF_N = [3, 5];

  function defaultSettings() {
    return {
      game: "quiz",
      quiz: { category: "mixed", questions: 8, seconds: 15 },
      draw: { seconds: 60 },
      wordrace: { rounds: 6 },
      bluff: { rounds: 5 }
    };
  }

  /* Storage is injectable so the Node tests can pass a fake; in the
   * browser it defaults to this device's localStorage. Every access
   * is guarded — private mode / disabled storage just means no memory. */
  function storage(custom) {
    if (custom) return custom;
    try { return global.localStorage || null; } catch (e) { return null; }
  }
  function read(key, custom) {
    var s = storage(custom); if (!s) return null;
    try {
      var raw = s.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }
  function write(key, value, custom) {
    var s = storage(custom); if (!s) return false;
    try { s.setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; }
  }
  function remove(key, custom) {
    var s = storage(custom); if (!s) return;
    try { s.removeItem(key); } catch (e) {}
  }

  /* ---------------- roster (who was in the last room) ---------------- */
  function cleanPlayer(p) {
    if (!p || typeof p.name !== "string") return null;
    var name = p.name.trim().slice(0, 16);
    if (!name) return null;
    var color = typeof p.color === "string" && /^#[0-9A-Fa-f]{6}$/.test(p.color) ? p.color : "#651FFF";
    return { name: name, color: color };
  }
  function cleanRoster(players) {
    var out = [], seen = {};
    if (!Array.isArray(players)) return out;
    players.forEach(function (p) {
      var c = cleanPlayer(p);
      if (c && !seen[c.name]) { seen[c.name] = 1; out.push(c); }
    });
    return out.slice(0, 8);
  }
  function loadRoster(custom) { return cleanRoster(read(ROSTER_KEY, custom)); }
  function saveRoster(players, custom) {
    var out = cleanRoster(players);
    if (!out.length) return loadRoster(custom); // never wipe a saved party with an empty view
    write(ROSTER_KEY, out, custom);
    return out;
  }

  /* ---------------- host settings ---------------- */
  function pickNum(v, allowed, dflt) {
    var n = Number(v);
    return allowed.indexOf(n) >= 0 ? n : dflt;
  }
  function normaliseSettings(raw) {
    var out = defaultSettings();
    if (!raw || typeof raw !== "object") return out;
    if (GAMES.indexOf(raw.game) >= 0) out.game = raw.game;
    var q = raw.quiz || {};
    if (QUIZ_CATS.indexOf(q.category) >= 0) out.quiz.category = q.category;
    else if (typeof q.category === "string" && /^pack:p[a-z0-9]{4,24}$/.test(q.category)) out.quiz.category = q.category; // host's own custom pack (packs.js)
    out.quiz.questions = pickNum(q.questions, QUIZ_N, out.quiz.questions);
    out.quiz.seconds = pickNum(q.seconds, QUIZ_S, out.quiz.seconds);
    out.draw.seconds = pickNum((raw.draw || {}).seconds, DRAW_S, out.draw.seconds);
    out.wordrace.rounds = pickNum((raw.wordrace || {}).rounds, WR_N, out.wordrace.rounds);
    out.bluff.rounds = pickNum((raw.bluff || {}).rounds, BLUFF_N, out.bluff.rounds);
    return out;
  }
  function loadSettings(custom) { return normaliseSettings(read(SETTINGS_KEY, custom)); }
  function saveSettings(settings, custom) {
    var norm = normaliseSettings(settings);
    write(SETTINGS_KEY, norm, custom);
    return norm;
  }

  /* ---------------- score history ---------------- */
  function signature(entry) {
    return entry.game + "|" + entry.standings.map(function (s) { return s.name + ":" + s.score; }).join(",");
  }
  function loadHistory(custom) {
    var raw = read(HISTORY_KEY, custom);
    if (!Array.isArray(raw)) return [];
    return raw.filter(function (e) {
      return e && GAMES.indexOf(e.game) >= 0 && Array.isArray(e.standings) && e.standings.length &&
        typeof e.at === "number";
    }).slice(0, HISTORY_CAP);
  }
  function recordResult(entry, now, custom) {
    var history = loadHistory(custom);
    if (!entry || GAMES.indexOf(entry.game) < 0 || !Array.isArray(entry.standings)) {
      return { recorded: false, history: history };
    }
    var standings = [];
    entry.standings.forEach(function (s) {
      if (!s || typeof s.name !== "string" || !s.name.trim()) return;
      var score = Number(s.score);
      standings.push({ name: s.name.trim().slice(0, 16), score: isFinite(score) ? score : 0 });
    });
    if (!standings.length) return { recorded: false, history: history };
    var at = typeof now === "number" && isFinite(now) ? now : Date.now();
    var rec = { game: entry.game, at: at, standings: standings };
    var last = history[0];
    if (last && signature(last) === signature(rec) && at - last.at < DEDUPE_MS) {
      return { recorded: false, history: history }; // same podium re-rendered — already counted
    }
    history.unshift(rec);
    history = history.slice(0, HISTORY_CAP);
    write(HISTORY_KEY, history, custom);
    return { recorded: true, history: history };
  }

  /* The home page's Clear button: forget the party + results.
   * Settings are the host's own preferences and stay. */
  function clearParty(custom) {
    remove(ROSTER_KEY, custom);
    remove(HISTORY_KEY, custom);
  }

  var api = {
    GAMES: GAMES,
    HISTORY_CAP: HISTORY_CAP,
    DEDUPE_MS: DEDUPE_MS,
    defaultSettings: defaultSettings,
    loadRoster: loadRoster,
    saveRoster: saveRoster,
    loadSettings: loadSettings,
    saveSettings: saveSettings,
    loadHistory: loadHistory,
    recordResult: recordResult,
    clearParty: clearParty
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.PMStore = api;
})(typeof window !== "undefined" ? window : globalThis);
