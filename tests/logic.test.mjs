/* PartyMint unit tests — pure logic + content-bank integrity.
   Run: node tests/logic.test.mjs   (exit 1 on any failure) */
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const L = require('../assets/js/logic.js');
const D = require('../assets/js/data.js');

let pass = 0, fail = 0;
function ok(cond, name) { if (cond) { pass++; } else { fail++; console.log('FAIL:', name); } }
function eq(a, b, name) { ok(a === b, `${name} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`); }

/* --- Room codes --- */
{
  const seen = new Set();
  for (let i = 0; i < 500; i++) {
    const c = L.genRoomCode();
    ok(L.isValidRoomCode(c), 'generated code is valid: ' + c);
    seen.add(c);
  }
  ok(seen.size > 450, 'codes are well distributed');
  ok(!L.isValidRoomCode('OOOO'), 'O is not in the alphabet');
  ok(!L.isValidRoomCode('ABC'), 'short code rejected');
  ok(!L.isValidRoomCode('ABCDE'), 'long code rejected');
  ok(L.isValidRoomCode(' ab3z '), 'trim+case tolerated by validator');
  eq(L.normaliseCode(' ab3z '), 'AB3Z', 'normaliseCode uppercases');
  // seeded rng: all-zero rng -> first alphabet char repeated
  eq(L.genRoomCode(() => 0), 'AAAA', 'seeded rng code');
}

/* --- Quiz scoring --- */
eq(L.quizPoints(false, 0, 15000), 0, 'wrong answer = 0');
eq(L.quizPoints(true, 0, 15000), 1000, 'instant correct = 1000');
eq(L.quizPoints(true, 15000, 15000), 500, 'last-moment correct = 500');
eq(L.quizPoints(true, 7500, 15000), 750, 'half-time correct = 750');
eq(L.quizPoints(true, 99999, 15000), 500, 'over-time clamps to 500');

/* --- Draw & Guess scoring --- */
eq(L.drawGuessPoints(0, 60000), 500, 'instant guess = 500');
eq(L.drawGuessPoints(60000, 60000), 300, 'last-moment guess = 300');
eq(L.DRAWER_POINTS_PER_GUESS, 50, 'drawer earns 50 per guess');
ok(L.guessMatches('The Apple!', 'apple'), 'guess match ignores case/punct/article');
ok(L.guessMatches('ice  cream', 'ice cream'), 'guess match collapses spaces');
ok(!L.guessMatches('apples', 'apple'), 'plural does not match');

/* --- Word Race --- */
eq(L.wordRacePoints(0), 400, 'first valid unique = 400');
eq(L.wordRacePoints(1), 375, 'second = 375');
eq(L.wordRacePoints(3), 325, 'fourth = 325');
eq(L.wordRacePoints(9), 300, 'later = 300 flat');
{
  const animals = D.WORD_RACE.animals.words;
  eq(L.validateWordRaceAnswer('zebra', 'z', animals).ok, true, 'zebra valid for Z/animals');
  eq(L.validateWordRaceAnswer('zebra', 'a', animals).reason, 'wrong-letter', 'wrong letter rejected');
  eq(L.validateWordRaceAnswer('ze', 'z', animals).reason, 'too-short', 'short rejected');
  eq(L.validateWordRaceAnswer('zorg', 'z', animals).reason, 'not-in-list', 'made-up word rejected');
  const dup = L.wordRaceDuplicates([
    { playerId: 'a', answer: 'Lion' }, { playerId: 'b', answer: 'lion' },
    { playerId: 'c', answer: 'tiger' }]);
  ok(dup['lion'] && !dup['tiger'], 'duplicates detected case-insensitively');
}

/* --- Bluff constants + shuffle --- */
eq(L.BLUFF_REAL_POINTS, 300, 'real answer pick = 300');
eq(L.BLUFF_FOOL_POINTS, 200, 'fooling a player = 200');
{
  const a = [1, 2, 3, 4, 5];
  const s = L.shuffle(a, () => 0.999999);
  eq(JSON.stringify(a), '[1,2,3,4,5]', 'shuffle does not mutate input');
  eq(s.length, 5, 'shuffle keeps length');
}

/* --- Family-safe text filter --- */
eq(L.filterText('A friendly name'), 'A friendly name', 'filterText leaves clean text untouched');
eq(L.filterText(''), '', 'filterText handles empty string');
eq(L.filterText(null), '', 'filterText handles null');
eq(L.filterText('what the fuck'), 'what the •••', 'filterText masks profanity');
eq(L.filterText('SHIT happens'), '••• happens', 'filterText is case-insensitive (upper)');
eq(L.filterText('ShIt happens'), '••• happens', 'filterText is case-insensitive (mixed)');
eq(L.filterText('shit, damn!'), '•••, •••!', 'filterText masks several words, keeps punctuation');
eq(L.filterText('class dismissed'), 'class dismissed', 'filterText is whole-word only (class untouched)');
eq(L.filterText('hello world'), 'hello world', 'filterText does not mask hell inside hello');

/* --- Podium --- */
{
  const p = L.podium([
    { id: 'a', score: 100 }, { id: 'b', score: 300 },
    { id: 'c', score: 300 }, { id: 'd', score: 50 }]);
  eq(p[0].id, 'b', 'podium first is highest');
  eq(p[1].id, 'c', 'tie keeps join order');
  eq(p[3].id, 'd', 'podium last is lowest');
}

/* --- Bank integrity --- */
{
  let total = 0;
  for (const [key, cat] of Object.entries(D.QUIZ)) {
    ok(cat.questions.length >= 10, `quiz category ${key} has >=10 questions`);
    cat.questions.forEach((q, i) => {
      total++;
      ok(typeof q.q === 'string' && q.q.length > 3, `${key}[${i}] has a question`);
      eq(q.o.length, 4, `${key}[${i}] has 4 options`);
      ok(Number.isInteger(q.a) && q.a >= 0 && q.a < 4, `${key}[${i}] answer index in range`);
      eq(new Set(q.o).size, 4, `${key}[${i}] options are distinct`);
    });
  }
  ok(total >= 60, `quiz bank has >=60 questions (has ${total})`);
  eq(Object.keys(D.QUIZ).length, 5, 'five quiz categories');
}
ok(D.DRAW_WORDS.length >= 100, 'draw word list >= 100');
eq(new Set(D.DRAW_WORDS).size, D.DRAW_WORDS.length, 'draw words unique');
for (const [key, cat] of Object.entries(D.WORD_RACE)) {
  ok(cat.words.length >= 100, `word race ${key} list >= 100 words`);
  eq(new Set(cat.words).size, cat.words.length, `word race ${key} list unique`);
  const letters = {};
  cat.words.forEach(w => { letters[w[0]] = (letters[w[0]] || 0) + 1; });
  ok(Object.values(letters).filter(n => n >= 3).length >= 10, `word race ${key} has >=10 playable letters`);
}
ok(D.BLUFF.length >= 15, 'bluff bank >= 15 entries');
D.BLUFF.forEach((b, i) => {
  ok(b.q && b.a && b.fact, `bluff[${i}] has q/a/fact`);
  ok(b.a.length <= 40, `bluff[${i}] answer is short`);
});

console.log(`\nlogic.test: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
