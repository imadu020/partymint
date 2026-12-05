/* PartyMint protocol simulation — the v1 protocol end-to-end through
   mock connections, exactly as net.js wires it: guests send protocol
   messages, the host Room answers with personalised views, and at the
   end EVERY player's view of the standings must be identical.
   (Live WebRTC transport is exercised separately; in this sandbox ICE
   cannot complete — see tools/two-tab-proof.mjs header.)
   Run: node tests/protocol-sim.test.mjs */
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { Room } = require('../assets/js/engine.js');
const Data = require('../assets/js/data.js');

let pass = 0, fail = 0;
function ok(cond, name) { if (cond) { pass++; } else { fail++; console.log('FAIL:', name); } }
function eq(a, b, name) { ok(a === b, `${name} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`); }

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

/* A mock "network": clients hold inboxes; the host Room's send() is the
   network switch, exactly like HostSession.dispatch. */
function network() {
  const clients = new Map(); // id -> {inbox: []}
  const sched = fakeSched();
  const room = new Room({
    code: 'SIM1', scheduler: sched, rng: () => 0.5,
    send: (target, msg) => {
      if (target === '*') { for (const c of clients.values()) c.inbox.push(msg); return; }
      const c = clients.get(target); if (c) c.inbox.push(msg);
    }
  });
  return {
    room, sched,
    join(id, name) {
      clients.set(id, { inbox: [] });
      room.addPlayer(id, name, '#651FFF');
    },
    send(id, msg) { room.handleMessage(id, msg); },
    view(id) {
      const v = clients.get(id).inbox.filter(m => m.t === 'view');
      return v.length ? v[v.length - 1].view : null;
    },
    standings(id) {
      return this.view(id).players.map(p => p.id + ':' + p.score).join(',');
    }
  };
}

/* Full quiz over the mock network; standings must agree everywhere. */
{
  const net = network();
  net.join('host', 'Host'); net.join('g1', 'One'); net.join('g2', 'Two');
  net.room.startGame('quiz', { category: 'mixed', questions: 3, seconds: 10 });
  for (let q = 0; q < 3; q++) {
    const v = net.view('g1');
    eq(v.gphase, 'question', 'sim quiz in question phase');
    let correct = null;
    for (const cat of Object.values(Data.QUIZ)) {
      const hit = cat.questions.find(x => x.q === v.q);
      if (hit) correct = hit.a;
    }
    net.send('host', { t: 'answer', choice: correct });
    net.send('g1', { t: 'answer', choice: correct });
    net.send('g2', { t: 'answer', choice: (correct + 2) % 4 });
    eq(net.view('g2').gphase, 'reveal', 'sim quiz reveals after all answers');
    net.sched.advance(4000);
  }
  eq(net.view('host').phase, 'podium', 'sim quiz ends at podium');
  eq(net.standings('host'), net.standings('g1'), 'host and g1 standings identical');
  eq(net.standings('g1'), net.standings('g2'), 'g1 and g2 standings identical');
  ok(net.view('host').players.find(p => p.id === 'g1').score >= 1500, 'g1 banked real points over the wire');
  // play again through the same "connections"
  net.room.endToLobby();
  eq(net.view('g2').phase, 'lobby', 'back to lobby for everyone');
  net.room.startGame('wordrace', { rounds: 3, seconds: 5 });
  eq(net.view('g1').game, 'wordrace', 'second game starts without rejoining');
}

/* Disconnect mid-game: the game must not hang waiting for the leaver. */
{
  const net = network();
  net.join('host', 'Host'); net.join('g1', 'One'); net.join('g2', 'Two');
  net.room.startGame('quiz', { category: 'general', questions: 3, seconds: 60 });
  const v = net.view('host');
  const cat = Data.QUIZ.general.questions.find(q => q.q === v.q);
  net.send('host', { t: 'answer', choice: cat.a });
  net.send('g1', { t: 'answer', choice: cat.a });
  net.room.removePlayer('g2'); // g2 "closes their tab" without answering
  eq(net.view('host').gphase, 'reveal', 'leaver does not stall the round');
}

console.log(`\nprotocol-sim.test: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
