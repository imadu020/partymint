/* PartyMint packs tests — custom Quiz Battle packs (packs.js):
   CRUD, validation refusals, export/import roundtrip, and a custom
   pack loading into the engine's Quiz Battle question source
   alongside the built-ins. Run: node tests/packs.test.mjs */
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const P = require('../assets/js/packs.js');
const S = require('../assets/js/store.js');
const Data = require('../assets/js/data.js');
const { Room } = require('../assets/js/engine.js');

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
const goodQ = (n) => ({ q: 'Question ' + n + '?', o: ['Alpha', 'Beta', 'Gamma', 'Delta'], a: n % 4 });
const goodPack = () => ({ name: 'Family Night', questions: [goodQ(1), goodQ(2), goodQ(3)] });

/* --- the built-in banks pass the same validation bar --- */
{
  let allOk = true, count = 0;
  Object.keys(Data.QUIZ).forEach(k => {
    const v = P.validatePack({ name: Data.QUIZ[k].label, questions: Data.QUIZ[k].questions });
    if (!v.ok) { allOk = false; console.log('built-in fails validation:', k, v.errors); }
    count += Data.QUIZ[k].questions.length;
  });
  ok(allOk, 'every built-in quiz category passes pack validation');
  ok(count >= 70, 'built-in bank size sanity (' + count + ')');
}

/* --- validation: valid pack passes --- */
{
  const v = P.validatePack(goodPack());
  ok(v.ok, 'a well-formed pack validates');
  deepEq(v.errors, [], 'no errors for a well-formed pack');
}

/* --- validation refusals: each defect named, nothing vague --- */
{
  const cases = [
    [{ name: '', questions: [goodQ(1)] }, /name/i, 'empty pack name refused'],
    [{ name: 'X', questions: [] }, /at least 1 question/i, 'pack with no questions refused'],
    [{ name: 'X', questions: [{ q: '  ', o: ['A', 'B', 'C', 'D'], a: 0 }] }, /question text is empty/i, 'empty question text refused'],
    [{ name: 'X', questions: [{ q: 'Q?', o: ['A', 'B', 'C'], a: 0 }] }, /exactly 4 options/i, 'three options refused'],
    [{ name: 'X', questions: [{ q: 'Q?', o: ['A', 'B', 'C', 'D', 'E'], a: 0 }] }, /exactly 4 options/i, 'five options refused'],
    [{ name: 'X', questions: [{ q: 'Q?', o: ['A', ' ', 'C', 'D'], a: 0 }] }, /option 2 is empty/i, 'blank option refused'],
    [{ name: 'X', questions: [{ q: 'Q?', o: ['Same', 'same', 'C', 'D'], a: 0 }] }, /must all be different/i, 'duplicate options (case-insensitive) refused'],
    [{ name: 'X', questions: [{ q: 'Q?', o: ['A', 'B', 'C', 'D'], a: 4 }] }, /exactly one correct/i, 'correct index 4 refused'],
    [{ name: 'X', questions: [{ q: 'Q?', o: ['A', 'B', 'C', 'D'], a: -1 }] }, /exactly one correct/i, 'correct index -1 refused'],
    [{ name: 'X', questions: [{ q: 'Q?', o: ['A', 'B', 'C', 'D'] }] }, /exactly one correct/i, 'missing correct answer refused'],
    [{ name: 'X', questions: [{ q: 'Q?', o: ['A', 'B', 'C', 'D'], a: 1.5 }] }, /exactly one correct/i, 'fractional correct index refused'],
    [null, /not a quiz pack/i, 'null pack refused'],
    ['a string', /not a quiz pack/i, 'string pack refused']
  ];
  cases.forEach(([input, re, name]) => {
    const v = P.validatePack(input);
    ok(!v.ok && v.errors.some(e => re.test(e)), name + ' (errors: ' + JSON.stringify(v.errors) + ')');
  });
  const tooMany = { name: 'Big', questions: Array.from({ length: P.MAX_QUESTIONS + 1 }, (_, i) => goodQ(i + 1)) };
  ok(!P.validatePack(tooMany).ok, 'over-cap question count refused');
}

/* --- CRUD on a fake device store --- */
{
  const st = fakeStorage();
  deepEq(P.listPacks(st), [], 'fresh device has no packs');
  const created = P.createPack(goodPack(), st);
  ok(created.ok, 'create succeeds');
  ok(P.isPackId(created.pack.id), 'created pack gets a pack id');
  eq(P.listPacks(st).length, 1, 'pack listed after create');
  deepEq(P.getPack(created.pack.id, st).questions, goodPack().questions, 'stored questions match input');

  const bad = P.createPack({ name: 'Bad', questions: [{ q: '', o: ['A', 'B', 'C', 'D'], a: 0 }] }, st);
  ok(!bad.ok && bad.errors.length > 0, 'invalid create refused with reasons');
  eq(P.listPacks(st).length, 1, 'refused create stored nothing');

  const edited = goodPack(); edited.name = 'Family Night 2'; edited.questions[0].q = 'Edited?';
  const upd = P.updatePack(created.pack.id, edited, st);
  ok(upd.ok, 'update succeeds');
  eq(P.getPack(created.pack.id, st).name, 'Family Night 2', 'update persisted (name)');
  eq(P.getPack(created.pack.id, st).questions[0].q, 'Edited?', 'update persisted (question edit)');
  const updBad = P.updatePack(created.pack.id, { name: 'X', questions: [{ q: 'Q?', o: ['A', 'A', 'C', 'D'], a: 0 }] }, st);
  ok(!updBad.ok, 'invalid update refused');
  eq(P.getPack(created.pack.id, st).name, 'Family Night 2', 'refused update left the pack untouched');
  ok(!P.updatePack('pzzzz9999', goodPack(), st).ok, 'update of a missing pack refused');

  eq(P.deletePack(created.pack.id, st), true, 'delete succeeds');
  eq(P.listPacks(st).length, 0, 'pack gone after delete');
  eq(P.deletePack(created.pack.id, st), false, 'second delete reports false');
  eq(P.getPack(created.pack.id, st), null, 'get of deleted pack is null');
}

/* --- corrupt storage is safe, never throws --- */
{
  const st = fakeStorage();
  st.setItem(P.PACKS_KEY, '{not json');
  deepEq(P.listPacks(st), [], 'corrupt JSON reads as no packs');
  st.setItem(P.PACKS_KEY, JSON.stringify([{ id: 'bad', name: '', questions: [] }, { nope: 1 }]));
  deepEq(P.listPacks(st), [], 'stored junk entries are filtered out');
}

/* --- export -> import into a FRESH store is identical --- */
{
  const stA = fakeStorage();
  const created = P.createPack(goodPack(), stA).pack;
  const out = P.exportPack(created);
  ok(out.ok, 'export succeeds');
  ok(/\.quiz-pack\.json$/.test(out.filename), 'export filename is a .json pack file (' + out.filename + ')');
  const parsed = JSON.parse(out.json);
  eq(parsed.app, P.FORMAT, 'export carries the pack format marker');

  const stB = fakeStorage(); // a friend's fresh device
  const imp = P.importPack(out.json, stB);
  ok(imp.ok, 'import into a fresh store succeeds');
  eq(imp.pack.name, created.name, 'imported name identical');
  deepEq(imp.pack.questions, created.questions, 'imported questions identical to the exported pack');
  ok(imp.pack.id !== created.id, 'import gets a fresh id on the new device (no overwrite)');
  eq(P.listPacks(stB).length, 1, 'imported pack is listed on the new device');

  const imp2 = P.importPack(out.json, stB);
  ok(imp2.ok && P.listPacks(stB).length === 2, 'importing the same file again adds a copy, never overwrites');
}

/* --- import refusals: bad files change nothing --- */
{
  const st = fakeStorage();
  const cases = [
    ['not json at all', /not valid JSON/i, 'non-JSON file refused'],
    [JSON.stringify({ hello: 1 }), /not a PartyMint quiz pack/i, 'JSON without the pack marker refused'],
    [JSON.stringify({ app: P.FORMAT, version: 1, pack: { name: 'X', questions: [{ q: 'Q?', o: ['A', 'A', 'B', 'C'], a: 0 }] } }), /must all be different/i, 'pack file with duplicate options refused with the validation reason'],
    [JSON.stringify({ app: P.FORMAT, version: 1, pack: { name: '', questions: [] } }), /name/i, 'pack file failing validation refused']
  ];
  cases.forEach(([text, re, name]) => {
    const r = P.importPack(text, st);
    ok(!r.ok && r.errors.some(e => re.test(e)), name + ' (errors: ' + JSON.stringify(r.errors) + ')');
  });
  deepEq(P.listPacks(st), [], 'every refused import left the store empty');
}

/* --- a custom pack loads into Quiz Battle alongside built-ins --- */
{
  const inbox = new Map(); const sched = fakeSched();
  const room = new Room({
    code: 'TEST', scheduler: sched, rng: () => 0.42,
    send: (target, msg) => { if (!inbox.has(target)) inbox.set(target, []); inbox.get(target).push(msg); }
  });
  room.addPlayer('host', 'Host', '#000'); room.addPlayer('g1', 'Guest', '#111');
  const view = id => { const v = (inbox.get(id) || []).filter(m => m.t === 'view'); return v[v.length - 1].view; };

  const packQs = [
    { q: 'Custom Q1: our family dog is called?', o: ['Bruno', 'Tiger', 'Rocky', 'Milo'], a: 0 },
    { q: 'Custom Q2: grandma\u2019s city?', o: ['Lahore', 'Multan', 'Sukkur', 'Sialkot'], a: 2 },
    { q: 'Custom Q3: our street food pick?', o: ['Biryani', 'Nihari', 'Haleem', 'Paya'], a: 1 }
  ];
  room.startGame('quiz', { category: 'pack:pxxxx', questions: 3, seconds: 10, packQuestions: packQs });
  let v = view('g1');
  eq(v.game, 'quiz', 'custom pack game runs as Quiz Battle');
  eq(v.total, 3, 'deck size equals the pack size');
  ok(packQs.some(q => q.q === v.q), 'first question comes from the custom pack, not a built-in');
  const cur = packQs.find(q => q.q === v.q);
  room.handleMessage('host', { t: 'answer', choice: cur.a });
  room.handleMessage('g1', { t: 'answer', choice: cur.a });
  v = view('g1');
  eq(v.gphase, 'reveal', 'custom pack question reveals normally');
  eq(v.correct, cur.a, 'custom pack correct index honoured');
  ok(v.gained['g1'] > 0, 'custom pack answers score points');

  // built-ins still work in the same engine after a custom game
  sched.advance(4000); sched.advance(10000); sched.advance(4000); sched.advance(10000); sched.advance(4000);
  room.endToLobby();
  room.startGame('quiz', { category: 'general', questions: 3, seconds: 10 });
  v = view('g1');
  ok(Data.QUIZ.general.questions.some(q => q.q === v.q), 'built-in category still loads after a custom pack game');

  // an all-invalid pack falls back instead of breaking the game
  room.endToLobby();
  room.startGame('quiz', { category: 'pack:pyyyy', questions: 3, seconds: 10, packQuestions: [{ q: '', o: ['A'], a: 9 }] });
  v = view('g1');
  eq(v.game, 'quiz', 'all-invalid pack still starts a quiz (fallback)');
  ok(Data.QUIZ.general.questions.some(q => q.q === v.q), 'all-invalid pack falls back to General Knowledge');
}

/* --- host settings remember a chosen pack category (store.js) --- */
{
  const st = fakeStorage();
  const created = P.createPack(goodPack(), st).pack;
  const saved = S.saveSettings({ game: 'quiz', quiz: { category: 'pack:' + created.id, questions: 5, seconds: 10 } }, st);
  eq(saved.quiz.category, 'pack:' + created.id, 'settings persist a custom pack category');
  eq(S.loadSettings(st).quiz.category, 'pack:' + created.id, 'pack category survives a reload');
  const bogus = S.saveSettings({ quiz: { category: 'pack:not a real id!' } }, fakeStorage());
  eq(bogus.quiz.category, 'mixed', 'a malformed pack category falls back to mixed');
}

console.log(`\npacks.test: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
