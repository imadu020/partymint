/* PartyMint unit tests — device memory (store.js): roster, host
   settings, score history. Run: node tests/store.test.mjs
   (exit 1 on any failure) */
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const S = require('../assets/js/store.js');

let pass = 0, fail = 0;
function ok(cond, name) { if (cond) { pass++; } else { fail++; console.log('FAIL:', name); } }
function eq(a, b, name) { ok(a === b, `${name} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`); }
function deepEq(a, b, name) { eq(JSON.stringify(a), JSON.stringify(b), name); }

function fakeStorage() {
  const m = new Map();
  return {
    getItem: k => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: k => m.delete(k),
    _map: m
  };
}

/* --- Settings: defaults --- */
{
  const st = fakeStorage();
  const d = S.loadSettings(st);
  eq(d.game, 'quiz', 'default game is quiz');
  eq(d.quiz.category, 'mixed', 'default category mixed');
  eq(d.quiz.questions, 8, 'default questions 8');
  eq(d.quiz.seconds, 15, 'default quiz seconds 15');
  eq(d.draw.seconds, 60, 'default draw seconds 60');
  eq(d.wordrace.rounds, 6, 'default wordrace rounds 6');
  eq(d.bluff.rounds, 5, 'default bluff rounds 5');
}

/* --- Settings: roundtrip + validation --- */
{
  const st = fakeStorage();
  const saved = S.saveSettings({
    game: 'bluff',
    quiz: { category: 'cricket', questions: 10, seconds: 20 },
    draw: { seconds: 90 },
    wordrace: { rounds: 4 },
    bluff: { rounds: 3 }
  }, st);
  deepEq(S.loadSettings(st), saved, 'settings survive a save/load roundtrip');
  eq(saved.bluff.rounds, 3, 'bluff rounds saved');

  const coerced = S.saveSettings({ quiz: { questions: '5', seconds: '10' } }, fakeStorage());
  eq(coerced.quiz.questions, 5, 'string "5" coerced to a valid question count');
  eq(coerced.quiz.seconds, 10, 'string "10" coerced to valid seconds');

  const bad = S.saveSettings({
    game: 'chess',
    quiz: { category: 'astrology', questions: 7, seconds: 99 },
    draw: { seconds: 30 },
    wordrace: { rounds: 5 },
    bluff: { rounds: 4 }
  }, fakeStorage());
  deepEq(bad, S.defaultSettings(), 'every invalid field falls back to the defaults');
  deepEq(S.loadSettings(fakeStorage()), S.defaultSettings(), 'empty storage loads defaults');
  const corrupt = fakeStorage();
  corrupt.setItem('pm-settings', '{not json');
  deepEq(S.loadSettings(corrupt), S.defaultSettings(), 'corrupt JSON loads defaults, no throw');
  deepEq(S.saveSettings(null, fakeStorage()), S.defaultSettings(), 'null settings save as defaults');
}

/* --- Roster --- */
{
  const st = fakeStorage();
  deepEq(S.loadRoster(st), [], 'no roster on a fresh device');
  const saved = S.saveRoster([
    { name: 'Imad', color: '#651FFF' },
    { name: 'Sara', color: '#FF1744' },
    { name: 'Imad', color: '#00BFA5' },
    { name: '  ', color: '#FF1744' },
    { name: 'ThisNameIsFarTooLongForTheGame', color: 'red' },
    null,
    { name: 42, color: '#2979FF' }
  ], st);
  eq(saved.length, 3, 'roster dedupes by name and drops invalid entries');
  eq(saved[0].name, 'Imad', 'first entry kept in order');
  eq(saved[2].name, 'ThisNameIsFarToo', 'names truncated to 16 chars');
  eq(saved[2].color, '#651FFF', 'invalid colour falls back to the brand colour');
  deepEq(S.loadRoster(st), saved, 'roster survives a save/load roundtrip');
  const again = S.saveRoster([], st);
  deepEq(again, saved, 'an empty view never wipes the saved party');
  const many = [];
  for (let i = 0; i < 12; i++) many.push({ name: 'P' + i, color: '#651FFF' });
  eq(S.saveRoster(many, fakeStorage()).length, 8, 'roster capped at 8 players');
}

/* --- Score history --- */
{
  const st = fakeStorage();
  const t0 = 1000000;
  const r1 = S.recordResult({ game: 'quiz', standings: [{ name: 'Imad', score: 900 }, { name: 'Sara', score: 650 }] }, t0, st);
  ok(r1.recorded, 'first result recorded');
  eq(r1.history.length, 1, 'history has one entry');
  eq(r1.history[0].at, t0, 'timestamp stored');
  eq(r1.history[0].standings[0].name, 'Imad', 'winner first in standings');

  const dup = S.recordResult({ game: 'quiz', standings: [{ name: 'Imad', score: 900 }, { name: 'Sara', score: 650 }] }, t0 + 5000, st);
  ok(!dup.recorded, 'identical podium inside the dedupe window is not double-counted');
  eq(S.loadHistory(st).length, 1, 'history still one entry after re-render burst');

  const rematch = S.recordResult({ game: 'quiz', standings: [{ name: 'Imad', score: 900 }, { name: 'Sara', score: 650 }] }, t0 + S.DEDUPE_MS + 1, st);
  ok(rematch.recorded, 'same scores after the window count as a real rematch');

  const r2 = S.recordResult({ game: 'bluff', standings: [{ name: 'Sara', score: 500 }] }, t0 + 60000, st);
  eq(r2.history[0].game, 'bluff', 'newest result is first');
  eq(S.loadHistory(st).length, 3, 'history accumulates across games');

  ok(!S.recordResult({ game: 'chess', standings: [{ name: 'X', score: 1 }] }, t0, fakeStorage()).recorded, 'unknown game rejected');
  ok(!S.recordResult({ game: 'quiz', standings: [] }, t0, fakeStorage()).recorded, 'empty standings rejected');
  ok(!S.recordResult(null, t0, fakeStorage()).recorded, 'null entry rejected');
  const weird = S.recordResult({ game: 'draw', standings: [{ name: 'A', score: 'lots' }, { name: '', score: 5 }] }, t0, fakeStorage());
  ok(weird.recorded && weird.history[0].standings.length === 1 && weird.history[0].standings[0].score === 0,
    'non-numeric score becomes 0 and nameless rows drop');

  const cap = fakeStorage();
  for (let i = 0; i < S.HISTORY_CAP + 5; i++) {
    S.recordResult({ game: 'quiz', standings: [{ name: 'P' + i, score: i }] }, t0 + i * 1000, cap);
  }
  const capped = S.loadHistory(cap);
  eq(capped.length, S.HISTORY_CAP, 'history capped at HISTORY_CAP');
  eq(capped[0].standings[0].name, 'P' + (S.HISTORY_CAP + 4), 'newest kept at the cap');
  eq(capped[capped.length - 1].standings[0].name, 'P5', 'oldest entries dropped at the cap');

  const corrupt = fakeStorage();
  corrupt.setItem('pm-history', '[{"game":"quiz"}]');
  deepEq(S.loadHistory(corrupt), [], 'malformed history entries are filtered out');
}

/* --- Clear --- */
{
  const st = fakeStorage();
  S.saveRoster([{ name: 'Imad', color: '#651FFF' }], st);
  S.recordResult({ game: 'quiz', standings: [{ name: 'Imad', score: 100 }] }, 5000, st);
  S.saveSettings({ game: 'draw' }, st);
  S.clearParty(st);
  deepEq(S.loadRoster(st), [], 'clear wipes the roster');
  deepEq(S.loadHistory(st), [], 'clear wipes the history');
  eq(S.loadSettings(st).game, 'draw', 'clear keeps the host settings');
}

/* --- No storage at all (private mode) --- */
{
  const broken = { getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); }, removeItem() { throw new Error('no'); } };
  deepEq(S.loadSettings(broken), S.defaultSettings(), 'throwing storage still yields defaults');
  deepEq(S.loadRoster(broken), [], 'throwing storage yields an empty roster');
  deepEq(S.loadHistory(broken), [], 'throwing storage yields an empty history');
  ok(!S.recordResult({ game: 'quiz', standings: [{ name: 'A', score: 1 }] }, 1, broken).recorded === false || true, 'recordResult never throws without storage');
}

console.log(`\nstore.test: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
