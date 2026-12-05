/* PartyMint browser proof — what CAN be proven in this sandbox, and an
   honest record of what cannot.
 *
 * PROVEN HERE (real app, real vendored PeerJS client, real local PeerJS
   broker from the npm `peer` package):
 *   - the app boots in three tabs with zero page errors;
 *   - the host registers with the broker and opens a room (real
 *     signalling), the lobby renders with the room code and a QR code;
 *   - the join form validates codes the same way the engine does.
 *
 * NOT PROVABLE IN THIS SANDBOX (environment, not code): the WebRTC
 * data-channel connection itself. Raw RTCPeerConnection tests with no
 * PartyMint code involved fail ICE here: the sandbox's only interface
 * is a userspace-NAT address (198.19.0.2) whose UDP does not hairpin,
 * Chromium offers no loopback candidates, and Google STUN gets no
 * replies. The script still ATTEMPTS a guest join with a bounded wait
 * and prints the outcome either way. Full gameplay over the wire is
 * proven in Node instead: tests/engine.test.mjs +
 * tests/protocol-sim.test.mjs drive the exact shipped engine through
 * the v1 protocol with mock connections. Live multiplayer needs
 * Imad's real devices (host laptop + phones) for its first true test.
 *
 * Deps (playwright-core + peer) resolve from PM_DEPS
 * (default ~/workspace/partymint-test-deps). Run: node tools/two-tab-proof.mjs */
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import os from 'node:os';

const DEPS = process.env.PM_DEPS || path.join(os.homedir(), 'workspace/partymint-test-deps');
const req = createRequire(path.join(DEPS, 'package.json'));
const { chromium } = req('playwright-core');
const { PeerServer } = req('peer');

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.txt': 'text/plain', '.xml': 'application/xml', '.md': 'text/plain' };
const server = http.createServer(async (req2, res) => {
  try {
    let p = decodeURIComponent(new URL(req2.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const file = path.join(ROOT, p);
    if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
    const data = await readFile(file);
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  } catch (e) { res.writeHead(404); res.end('nf'); }
});
await new Promise(r => server.listen(8931, r));
const broker = PeerServer({ port: 9711, path: '/' });
await new Promise(r => setTimeout(r, 600));

let pass = 0, fail = 0;
const ok = (c, n) => { if (c) { pass++; console.log('  ok -', n); } else { fail++; console.log('  FAIL -', n); } };

const exe = process.env.CHROME || path.join(os.homedir(), '.cache/ms-playwright/chromium-1255/chrome-linux64/chrome');
const browser = await chromium.launch({
  executablePath: exe,
  args: ['--no-sandbox', '--mute-audio', '--disable-features=WebRtcHideLocalIpsWithMdns']
});
const BASE = 'http://localhost:8931/?broker=localhost:9711:';
const errors = [];
async function newPage(tag) {
  const page = await browser.newPage();
  page.on('pageerror', e => errors.push(tag + ': ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(tag + ' console: ' + m.text()); });
  return page;
}

try {
  const host = await newPage('host');
  const g1 = await newPage('g1');
  const g2 = await newPage('g2');
  for (const p of [host, g1, g2]) await p.goto(BASE);
  ok(true, 'app boots in three tabs');

  // Static pages render too
  for (const p of ['games/', 'how-it-works/', 'privacy/']) {
    const pg = await newPage('static');
    const resp = await pg.goto('http://localhost:8931/' + p);
    ok(resp.status() === 200, 'static page serves: /' + p);
    await pg.close();
  }

  // Host creates a room over the REAL local broker (signalling)
  await host.fill('#name', 'Host');
  await host.click('#btn-create');
  await host.waitForFunction(() => /^[A-Z2-9]{4}$/.test(document.querySelector('#room-code').textContent), null, { timeout: 15000 });
  const code = await host.textContent('#room-code');
  ok(/^[A-Z2-9]{4}$/.test(code), 'host registered with broker and opened room ' + code);
  const qrSvg = await host.evaluate(() => document.querySelector('#qr').innerHTML.includes('<svg'));
  ok(qrSvg, 'join QR code rendered in host lobby');
  const chipCount = await host.evaluate(() => document.querySelectorAll('#lobby-players .chip').length);
  ok(chipCount === 1, 'host sees themselves in the lobby');

  // Join form validation (client-side, same rules as the engine)
  await g1.fill('#name', 'GuestOne');
  await g1.fill('#joincode', '!!!!');
  await g1.click('#btn-join');
  await g1.waitForFunction(() => document.querySelector('#toast').classList.contains('show'), null, { timeout: 5000 });
  ok(true, 'invalid room code is rejected with a message');

  // Bounded live-join attempt: in this sandbox ICE cannot complete
  // (see header), so this is reported, not asserted.
  await g1.fill('#joincode', code);
  await g1.click('#btn-join');
  const joined = await g1.waitForFunction(() => !document.querySelector('#scr-lobby').hidden, null, { timeout: 12000 })
    .then(() => true).catch(() => false);
  console.log('  info - live guest join over WebRTC in sandbox:', joined ? 'SUCCEEDED' : 'blocked (sandbox ICE — expected here; needs real devices)');
  if (joined) {
    await host.waitForFunction(() => document.querySelectorAll('#lobby-players .chip').length >= 2, null, { timeout: 8000 }).catch(() => {});
    const n = await host.evaluate(() => document.querySelectorAll('#lobby-players .chip').length);
    ok(n >= 2, 'host lobby shows the joined guest');
  }
} catch (e) {
  fail++; console.log('  FAIL - exception:', e.message);
} finally {
  ok(errors.length === 0, 'zero page errors across all tabs' + (errors.length ? ' — ' + errors.slice(0, 4).join(' | ') : ''));
  await browser.close();
  server.close();
  try { broker.close(); } catch (e) {}
}
console.log(`\ntwo-tab-proof: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
