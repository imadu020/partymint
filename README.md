# PartyMint — free multiplayer party games in the browser

Studio #6 of the STUDIO programme. One host opens a room in their
browser; up to 7 friends join on their phones with a 4-letter code.
No app, no sign-up, no server of ours: the host's browser runs the
game (host-authoritative) and talks to guests over WebRTC data
channels, introduced by the free PeerJS Cloud broker.

- Canonical: https://partymint.pages.dev (Cloudflare Pages, static)
- Hard colour: **#651FFF** (deep violet) on pure white — verified
  unused across the fleet when chosen.
- IndexNow key: `efcda84a0f728637be50dfbd65ca78d2` (key file in repo
  root; initial submission HTTP 202 — resubmit at Pages go-live).
- Games: Quiz Battle (70 original questions, 5 categories),
  Draw & Guess, Word Race, Bluff (documented real answers).
- Protocol: v1, JSON over PeerJS data connections; the host alone
  knows answers/words and reveals them only at round end.
- Honest rule, stated in the UI: the host's tab IS the room — if the
  host leaves, the game ends.

## Layout
- `index.html` — the app (home / lobby / game / podium, host + guest)
- `games/`, `how-it-works/`, `privacy/`, `404.html` — static pages
- Guides: `free-jackbox-alternative/` (honest comparison),
  `play-party-games-remotely/` (Zoom/Discord planner + per-game
  player minimums), `family-game-night/`,
  `super-bowl-party-food-calculator/` — https://partymint.pages.dev/play-party-games-remotely/
- `assets/js/data.js` — content banks (quiz, draw words, word-race
  lists, bluff bank) · `logic.js` — pure scoring/rules ·
  `engine.js` — host game state machines · `net.js` — PeerJS
  transport · `sfx.js` — WebAudio sounds · `store.js` — device-only
  memory (last party's roster, host settings, score history, all in
  localStorage) · `app.js` — UI
- `assets/js/vendor/` — PeerJS client + qrcode bundle (see LICENCES.md)

## Tests
- `node tests/logic.test.mjs` — scoring maths + bank integrity
- `node tests/store.test.mjs` — device memory (roster / settings /
  score history validation, caps, dedupe)
- `node tests/engine.test.mjs` — all four games end-to-end through
  the v1 protocol with mock transports and a virtual clock
- `node tests/protocol-sim.test.mjs` — cross-player view consistency
  + mid-game disconnect handling
- `node tools/two-tab-proof.mjs` — real app in headless Chromium
  against a real local PeerJS broker (needs `playwright-core` + `peer`
  in PM_DEPS, default ~/workspace/partymint-test-deps). Note: WebRTC
  ICE cannot complete inside the build sandbox (no UDP hairpin on its
  NAT interface), so live multiplayer gameplay is proven by the Node
  protocol tests; the browser proof covers boot, signalling, lobby
  and QR. First live-device test is the owner's.
