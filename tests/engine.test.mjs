/* PartyMint engine tests — full games driven through the v1 protocol
   with mock transports and a virtual clock. This is the same engine
   file the host's browser runs. Run: node tests/engine.test.mjs */
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { Room } = require('../assets/js/engine.js');
const Data = require('../assets/js/data.js');

let pass = 0, fail = 0;
function ok(cond, name) { if (cond) { pass++; } else { fail++; console.log('FAIL:', name); } }
function eq(a, b, name) { ok(a === b, `${name} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`); }

/* Virtual scheduler: deterministic timers. */
function fakeSched() {
  let now = 0, seq = 1; const timers = new Map();
  return {
    now: () => now,
    setTimeout: (fn, ms) => { const id = seq++; timers.set(id, { fn, at: now + ms }); return id; },
    clearTimeout: (id) => timers.delete(id),
    advance(ms) {
      const end = now + ms;
      for (;;) {
        let next = null;
        for (const [id, t] of timers) if (t.at <= end && (!next || t.at < next.t.at)) next = { id, t };
        if (!next) break;
        timers.delete(next.id); now = next.t.at; next.t.fn();
      }
      now = end;
    }
  };
}

/* A room with captured per-player inboxes. */
function makeRoom() {
  const inbox = new Map(); const sched = fakeSched();
  const room = new Room({
    code: 'TEST',
    scheduler: sched,
    rng: () => 0.42,
    send: (target, msg) => {
      if (target === '*') { for (const id of inbox.keys()) push(id, msg); return; }
      push(target, msg);
    }
  });
  function push(id, msg) { if (!inbox.has(id)) inbox.set(id, []); inbox.get(id).push(msg); }
  return { room, sched, inbox,
    view: (id) => { const v = (inbox.get(id) || []).filter(m => m.t === 'view'); return v.length ? v[v.length - 1].view : null; },
    msgs: (id, t) => (inbox.get(id) || []).filter(m => m.t === t) };
}
function joinAll(r, ids) {
  ids.forEach((id, i) => r.room.addPlayer(id, 'P' + i, '#000'));
}

/* ============ QUIZ: full game, 2 questions -> podium ============ */
{
  const r = makeRoom(); joinAll(r, ['host', 'g1', 'g2']);
  eq(r.view('g1').phase, 'lobby', 'starts in lobby');
  r.room.startGame('quiz', { category: 'general', questions: 3, seconds: 10 });
  let v = r.view('g1');
  eq(v.game, 'quiz', 'quiz running');
  eq(v.gphase, 'question', 'question phase');
  eq(v.total, 3, 'question count honoured');
  const cat = Data.QUIZ.general.questions.find(q => q.q === v.q);
  ok(cat, 'question comes from the chosen category');
  // host + g1 answer correctly (fast), g2 wrong; g2 view must not leak answer pre-reveal
  eq(v.correct, undefined, 'no correct index leaked during question');
  r.sched.advance(1000);
  r.room.handleMessage('host', { t: 'answer', choice: cat.a });
  r.room.handleMessage('g1', { t: 'answer', choice: cat.a });
  r.room.handleMessage('g2', { t: 'answer', choice: (cat.a + 1) % 4 });
  v = r.view('g2');
  eq(v.gphase, 'reveal', 'all answered -> reveal without waiting for timer');
  eq(v.correct, cat.a, 'reveal shows correct index');
  eq(v.gained['g1'], 950, 'fast correct = 950 (500 + 450 speed)');
  eq(v.gained['g2'], 0, 'wrong = 0');
  // Q2: nobody answers -> timer reveals
  r.sched.advance(4000);
  eq(r.view('g1').gphase, 'question', 'advanced to Q2');
  r.sched.advance(10000);
  eq(r.view('g1').gphase, 'reveal', 'timeout reveals Q2');
  // Q3: only some answer, timer ends it
  r.sched.advance(4000);
  const v3 = r.view('host');
  const cat3 = Data.QUIZ.general.questions.find(q => q.q === v3.q);
  r.room.handleMessage('g1', { t: 'answer', choice: cat3.a });
  r.sched.advance(10000);
  r.sched.advance(4000);
  const pod = r.view('g1');
  eq(pod.phase, 'podium', 'game ends on podium');
  const standings = pod.players.slice().sort((a, b) => b.score - a.score);
  eq(standings[0].id, 'g1', 'g1 wins (two correct answers)');
  ok(standings[0].score > standings[2].score, 'scores ordered');
  // play again from podium
  r.room.startGame('quiz', { category: 'science', questions: 3, seconds: 5 });
  eq(r.view('g1').gphase, 'question', 'play again works from podium');
  eq(r.view('g1').players.find(p => p.id === 'g1').score, 0, 'scores reset on new game');
}

/* ============ QUIZ: mid-game joiner waits ============ */
{
  const r = makeRoom(); joinAll(r, ['host', 'g1']);
  r.room.startGame('quiz', { category: 'general', questions: 3, seconds: 10 });
  r.room.addPlayer('late', 'Late', '#000');
  const v = r.view('late');
  eq(v.players.find(p => p.id === 'late').waiting, true, 'mid-game joiner is waiting');
  r.room.handleMessage('late', { t: 'answer', choice: 0 });
  eq(r.view('late').yourAnswer, null, 'waiting player answer ignored');
}

/* ============ DRAW & GUESS ============ */
{
  const r = makeRoom(); joinAll(r, ['host', 'g1', 'g2']);
  r.room.startGame('draw', { seconds: 30 });
  let v = r.view('host');
  eq(v.game, 'draw', 'draw running');
  eq(v.gphase, 'pick', 'drawer picks a word');
  ok(Array.isArray(v.words) && v.words.length === 3, 'drawer sees 3 word choices');
  eq(r.view('g1').words, null, 'guessers do not see the word choices');
  const word = v.words[0];
  r.room.handleMessage('host', { t: 'pick', word });
  v = r.view('g1');
  eq(v.gphase, 'draw', 'drawing phase');
  eq(v.word, null, 'guesser view hides the word');
  eq(v.blanks, word.replace(/[a-z0-9]/gi, '_'), 'blanks match word shape');
  eq(r.view('host').word, word, 'drawer sees own word');
  // stroke relay: drawer -> others, not back to drawer
  r.room.handleMessage('host', { t: 'stroke', seg: { x1: 0, y1: 0, x2: 5, y2: 5 } });
  eq(r.msgs('g1', 'stroke').length, 1, 'stroke relayed to guesser');
  eq(r.msgs('host', 'stroke').length, 0, 'stroke not echoed to drawer');
  r.room.handleMessage('g1', { t: 'sync' });
  eq(r.msgs('g1', 'canvas')[0].strokes.length, 1, 'canvas sync returns stroke log');
  // wrong guess appears in feed; correct guess scores
  r.room.handleMessage('g1', { t: 'guess', text: 'banana' });
  r.sched.advance(5000);
  r.room.handleMessage('g2', { t: 'guess', text: word });
  v = r.view('g2');
  eq(v.youGuessed, true, 'correct guess registered');
  const g2 = v.players.find(p => p.id === 'g2');
  const host = v.players.find(p => p.id === 'host');
  ok(g2.score >= 300 && g2.score <= 500, 'guesser scored with speed bonus: ' + g2.score);
  eq(host.score, 50, 'drawer earned 50 for the guess');
  ok(v.feed.some(f => f.kind === 'hit'), 'hit shown in feed');
  // g1 still has not guessed; timer ends the round -> reveal shows word
  r.sched.advance(25000);
  v = r.view('g1');
  eq(v.gphase, 'reveal', 'round ends on timeout');
  eq(v.word, word, 'reveal shows the word to everyone');
}

/* ============ WORD RACE ============ */
{
  const r = makeRoom(); joinAll(r, ['host', 'g1', 'g2']);
  r.room.startGame('wordrace', { rounds: 3, seconds: 20 });
  let v = r.view('g1');
  eq(v.game, 'wordrace', 'word race running');
  const catKey = Object.keys(Data.WORD_RACE).find(k => Data.WORD_RACE[k].label === v.category);
  const list = Data.WORD_RACE[catKey].words;
  const letter = v.letter.toLowerCase();
  const valid = list.filter(w => w.startsWith(letter));
  ok(valid.length >= 3, 'prompt letter has answers in list');
  const w1 = valid[0], w2 = valid[1];
  r.room.handleMessage('host', { t: 'word', text: w1 });
  r.room.handleMessage('g1', { t: 'word', text: w1.toUpperCase() }); // duplicate of host
  r.room.handleMessage('g2', { t: 'word', text: w2 });
  v = r.view('g2');
  eq(v.gphase, 'results', 'all submitted -> results');
  const rows = Object.fromEntries(v.rows.map(x => [x.answer.toLowerCase(), x]));
  eq(rows[w1].verdict, 'dup', 'duplicated answer cancels both');
  eq(rows[w1].points, 0, 'duplicate scores 0');
  eq(rows[w2].verdict, 'ok', 'unique valid answer scores');
  eq(rows[w2].points, 400, 'first unique scorer gets order bonus');
  // round 2: an invalid word scores 0 with reason
  r.sched.advance(5000);
  v = r.view('host');
  eq(v.gphase, 'submit', 'round 2 submit phase');
  const cat2 = Object.keys(Data.WORD_RACE).find(k => Data.WORD_RACE[k].label === v.category);
  const list2 = Data.WORD_RACE[cat2].words;
  const good = list2.find(w => w.startsWith(v.letter.toLowerCase()));
  r.room.handleMessage('host', { t: 'word', text: 'zzzz' });
  r.room.handleMessage('g1', { t: 'word', text: good });
  r.room.handleMessage('g2', { t: 'word', text: good });
  const v2 = r.view('host');
  const bad = v2.rows.find(x => x.answer === 'zzzz');
  eq(bad.verdict, 'invalid', 'nonsense word invalid');
  ok(bad.reason.length > 0, 'invalid carries a reason');
}

/* ============ BLUFF ============ */
{
  const r = makeRoom(); joinAll(r, ['host', 'g1', 'g2']);
  r.room.startGame('bluff', { rounds: 3, seconds: 30 });
  let v = r.view('g1');
  eq(v.game, 'bluff', 'bluff running');
  const entry = Data.BLUFF.find(b => b.q === v.q);
  ok(entry, 'question from bluff bank');
  // submitting the real answer is rejected
  r.room.handleMessage('g1', { t: 'bluff', text: entry.a });
  ok(r.msgs('g1', 'error').length >= 1, 'real answer as bluff rejected with error');
  eq(r.view('g1').yourBluff, null, 'rejected bluff not stored');
  r.room.handleMessage('host', { t: 'bluff', text: 'A purple banana' });
  r.room.handleMessage('g1', { t: 'bluff', text: 'Seven green socks' });
  r.room.handleMessage('g2', { t: 'bluff', text: 'A purple banana' }); // same text as host is allowed (different authors)
  v = r.view('g1');
  eq(v.gphase, 'vote', 'all bluffs in -> vote phase');
  eq(v.options.length, 4, 'vote shows 3 bluffs + real answer');
  ok(v.options.every(o => o.text !== undefined), 'options carry text');
  const realOpt = v.options.find(o => o.text === entry.a);
  const hostBluff = v.options.find(o => o.mine === false && o.text === 'A purple banana' && o.id !== realOpt.id);
  // g1 votes real; g2 votes g1's bluff; host votes g1's bluff too
  const g1BluffView = r.view('g2').options.find(o => o.text === 'Seven green socks');
  r.room.handleMessage('g1', { t: 'vote', id: realOpt.id });
  r.room.handleMessage('g2', { t: 'vote', id: g1BluffView.id });
  // host cannot vote own bluff
  const hostOwn = r.view('host').options.find(o => o.mine);
  r.room.handleMessage('host', { t: 'vote', id: hostOwn.id });
  ok(r.msgs('host', 'error').length >= 1, 'voting own bluff rejected');
  r.room.handleMessage('host', { t: 'vote', id: g1BluffView.id });
  v = r.view('host');
  eq(v.gphase, 'reveal', 'all voted -> reveal');
  eq(v.realAnswer, entry.a, 'reveal names the real answer');
  ok(v.fact && v.fact.length > 10, 'reveal includes the documented fact note');
  const scores = Object.fromEntries(v.players.map(p => [p.id, p.score]));
  eq(scores['g1'], 300 + 2 * 200, 'g1: picked real (300) + fooled two players (2x200)');
  eq(scores['g2'], 0, 'g2 fooled nobody and missed the real answer');
  eq(scores['host'], 0, 'host bluff got no votes');
}

/* ============ room limits ============ */
{
  const r = makeRoom();
  for (let i = 0; i < 8; i++) r.room.addPlayer('p' + i, 'N' + i, '#000');
  eq(r.room.addPlayer('p9', 'Ninth', '#000'), null, '9th player refused (max 8)');
}

console.log(`\nengine.test: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
