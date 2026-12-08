# PartyMint — Phase 1A Evidence (Inventory + Stranger Walk + Own-Result Test)

Date: 8 Dec 2026 (~21:55–22:15 PKT) · Evidence only — **no site files were edited.**
Method: repo served locally (`python3 -m http.server`, port 8940) and driven with Playwright
(playwright-core 1.57 from `~/workspace/partymint-test-deps`, Chromium 1255) at desktop 1280×800/900
and mobile 390×844. Live site spot-checked separately (§6). Existing Node test suites re-run (§7).

**Transport caveat (important):** real WebRTC/PeerJS data channels cannot complete inside this
sandbox (documented in the repo README: no UDP hairpin on the sandbox NAT; the shipped
`tools/two-tab-proof.mjs` confirms signalling works but the live join is ICE-blocked here).
For full gameplay I therefore replaced **only** `window.Peer` in each tab with an in-memory
BroadcastChannel transport with the same PeerJS API surface. Everything else ran unmodified:
`net.js`, `engine.js`, `app.js`, `packs.js`, `builder.js`, all HTML/CSS. Host + 2 guest tabs
played all four games end-to-end through the real UI. Real-device multiplayer (host laptop +
phones over PeerJS Cloud) remains owner-owed, exactly as the README already states.

---

## 1) INVENTORY — every page / game / tool as found

| Path | What it is |
|---|---|
| `/` (index.html) | The app itself: home (name + colour picker, Create room, Join by 4-letter code), Lobby (room code, QR, join link, game picker + per-game settings, Start), Game screen, Podium. Also carries a "Your last party" device-memory card, a fleet directory ("All our websites") and sister-site cards. |
| `/games/` | Static rules page: how each of the 4 games works + exact published scoring for each. |
| `/how-it-works/` | Static explainer: 3 steps to play, honest host-tab-is-the-room / WebRTC explanation, limits stated. |
| `/quiz-builder/` | Quiz Builder tool: create/edit/delete custom Quiz Battle packs (localStorage, device-only), export a pack as `.json`, import a pack `.json`. Packs appear in the host's Quiz category picker under "My packs (this device)". |
| `/privacy/` | Plain-words privacy page (device-only data, PeerJS introduction, GA, Adsterra on non-game pages). |
| `/404.html` | Branded 404 (served live with HTTP 404 — verified §6; the local python server returns its own plain 404, a local-server artefact only). |

Games (all host-authoritative, in `assets/js/engine.js`; content in `assets/js/data.js`):

| Game | What it does | Settings the host can change |
|---|---|---|
| Quiz Battle | Multiple-choice quiz; correct = 500 + up to 500 speed bonus. Bank verified in code: **70 questions = 5 categories × 14** (General, Pakistan, Cricket, Movies & TV, Science) + Mixed + custom packs. | Category (incl. custom packs), Questions 3/5/8/10, Seconds each 10/15/20 |
| Draw & Guess | Rotating drawer picks 1 of 3 secret words, draws live on canvas (8 brush colours, thin/thick, clear); others type guesses. Guesser 300 + up to 200 speed; drawer 50 per correct guesser. Word bank: **120 words**. | Seconds to draw 45/60/90 only (no rounds setting — one turn per player) |
| Word Race | Random category + starting letter each round; type a word from the built-in lists (**Animals 155, Food & Drink 156, Countries 160, Jobs 162 words**). Unique valid = 300 + order bonus 100/75/50/25; duplicates cancel both to 0. | Rounds 4/6/8 only (category/letter are random, not choosable; seconds fixed at 30 in code) |
| Bluff | Obscure question with a documented real answer (**20-question bank**); everyone invents a fake, then votes among fakes + real. Real pick = 300; each fooled voter = 200 to the bluff's author. | Rounds 3/5 only (write time fixed at 45 s, vote 30 s in code) |

Supporting pieces: `store.js` device memory (last roster, host settings, last results — localStorage
only), `sfx.js` WebAudio sounds + mute toggle, vendored PeerJS + QRCode libraries, `tests/` (5 Node
suites) and `tools/two-tab-proof.mjs`.

---

## 2) STRANGER WALK — first-time user, unaided (desktop + mobile)

### What worked cleanly
- All 5 real pages load with **zero page errors** at 1280 and 390 wide; **no horizontal overflow**
  anywhere (home, lobby, quiz screen, all static pages).
- Mobile tap sizes are good where it matters: home Create button 72 px tall, name input 50 px,
  quiz option buttons 65 px. (Small <32 px items found are ordinary text links in prose/footer/
  fleet directory — noted, not blockers.)
- Home is self-explanatory: name field, colour swatches, "Create a room — I'm the host", and a
  separate join card. Empty name on Create → toast "Give yourself a player name first." and focus
  returns to the field. Invalid join code (`!!!!`) → toast "Enter the 4-letter room code from the
  host's screen."
- Host lobby shows the 4-letter code, a rendered QR (SVG), and a copyable join link containing
  `?room=<CODE>`; guest lobby hides all host controls and shows "You're in! The host picks the
  game — hang tight."
- Every game teaches itself in-flow: Quiz shows "Question X of N"; Word Race explains the
  duplicate-cancels rule under the input; Bluff explains scoring under the bluff input; Draw
  non-drawers are told "<name> is picking a word… Get ready to guess!"
- Settings are remembered: after playing, the home page shows "Your last party" with the exact
  roster and recent results (device-only, with a Clear button).

### Confusions / friction / defects found
1. **No solo play at all (biggest first-time friction, by design).** A lone visitor cannot try
   any game: Start stays disabled with the hint "You need at least one guest to start. Share the
   code or the QR." There is no bot, demo or practice mode. The hint is clear, so this is a
   product gap, not a broken flow — but a stranger arriving alone bounces here.
2. **DEFECT — uncaught console error when the HOST guesses correctly in Draw & Guess.**
   `TypeError: Cannot set properties of null (setting 'value')` at `assets/js/app.js:472`.
   Cause: the guess-form submit handler calls `sendInput(...)` and then does
   `$("#guessin").value = ""`; for the host, `sendInput` runs the engine synchronously, the
   correct guess rebuilds the game DOM, `#guessin` no longer exists, and the next line throws.
   Reproduced twice in the 3-player run (host guessed correctly in turns 2 and 3) and once in a
   minimal 2-player mobile-host repro (stack captured verbatim). **The guess itself is sent and
   scored correctly before the throw** — scores, feed and reveal were all truthful — so this is
   not an own-result failure, but it is a real uncaught error on the host's tab on every
   host-correct-guess and should be fixed in Phase 1B (null-guard / capture the input element
   before sending). Guests are unaffected (their send is asynchronous).
3. **Word Race gives the host no control over category or letter** and no time setting (fixed
   30 s in code); Draw has no rounds setting. Not failures — the pickers simply don't exist, so
   a host expecting them finds nothing. Recorded as inventory truth.
4. **Bluff "Your bluff is in" echo is transient:** once the last bluff arrives the screen moves
   straight to voting, so a slow reader may never see their confirmation. The vote screen does
   mark "(your bluff)", so the state is recoverable — minor UX note only.
5. **Console noise from the sandbox network, not the site:** on every page, external requests
   (Google Fonts, GA, Adsterra `bauval.org`) fail with `ERR_TUNNEL_CONNECTION_FAILED` in this
   sandbox. No site JS errors resulted. The shipped `two-tab-proof.mjs` run shows the same
   tunnel failures as its single "fail" line (8 passed / 1 failed) — environmental.
6. **Real multiplayer join could not be exercised in this sandbox** (WebRTC ICE, see header).
   The shipped two-tab proof confirms: app boots in 3 tabs, host registers with a real local
   PeerJS broker, room code + QR render, invalid codes rejected. First true over-the-wire game
   still needs Imad's devices.

---

## 3) OWN-RESULT TEST — distinctive inputs, per game per option

Players: host **ZzxPlayerOne**, guests **QqwPlayerTwo**, **VvPlayerThree** (all names ≤16 chars,
rendered exactly everywhere they appeared — lobby chips on host + guest screens, roster,
results rows, reveal rows, podiums). Main run: **111 PASS / 2 FAIL**, of which one FAIL is a
test-harness artefact and one is the §2.2 console error (details below). Second run
(mobile host + built-in bank): **14 PASS / 0 FAIL**.

### Quiz Builder (tool) — PASS across the board
| Check | Result | Evidence |
|---|---|---|
| Save with empty question | PASS (refused) | Error box "That pack can't be saved yet: …"; pack NOT added to list |
| Create pack `ZzxPackAlpha`, 3 distinctive questions, 4 options each, correct indices 1/2/2 | PASS | List shows "ZzxPackAlpha — 3 questions" |
| Edit reopens pack | PASS | Name and Q1 text returned exactly as entered |
| **Export .json** | PASS | Downloaded file parses; name exact; exactly 3 questions; every question text, all 4 options **in order**, and every correct index **exactly** as entered |
| Delete | PASS | Pack disappears from list |
| **Import round-trip** | PASS | Exported file re-imports; pack reappears; status line confirms |
| Import same file again | PASS | Lands as a **fresh second copy** (2 copies listed) — never overwrites, as the page promises |
| Import invalid .json (`{"hello":"not a pack"}`) | PASS (refused) | Reason shown in status line; list unchanged |

### Quiz Battle — custom pack (category = `pack:…`, Questions = 3, Seconds = 10)
| Option / check | Result | Evidence |
|---|---|---|
| Pack appears in Category picker | PASS | Optgroup "My packs (this device)", value `pack:pmxey0gbhdyyp` |
| Questions setting = 3 | PASS | "Question 1 of 3"; exactly 3 questions served, then podium |
| Seconds setting = 10 | PASS | `#timerbar` total = 10000 ms |
| Custom questions served | PASS | All 3 served questions were the pack's own, **distinct, no built-ins mixed in**: "RrQuestionThree: which colour is ZzxMint?", "ZzxQuestionOne: what is the capital of QqwLand?", "QqwQuestionTwo: how many ZzxWidgets in a QqwBox?" |
| Custom options on every screen | PASS | On host + both guests, each question showed exactly its 4 entered options (set-equal, order shuffled by design) |
| Scoring truthful | PASS | All-correct reveals showed +950 / +983 / +948 (500 + speed bonus at 10 s limit) |
| Podium | PASS | 🥇 ZzxPlayerOne 2881 · 🥈 QqwPlayerTwo 2876 · 🥉 VvPlayerThree 2868 — all in the 1500–3000 band for 3 correct answers, sorted descending, also rendered on guest screens |

### Quiz Battle — built-in bank (Science, Questions = 3, Seconds = 20, mobile host)
PASS: timer total 20000 ms; all 3 questions found **verbatim** in the built-in Science bank
("The Sun is a…", "Which bird cannot fly but swims?", "What is H2O more commonly called?") with
options matching the bank exactly; podium after exactly 3.

### Word Race (Rounds = 4)
| Check | Result | Evidence |
|---|---|---|
| Rounds setting = 4 | PASS | "Round 1 of 4" … "Round 4 of 4", podium after exactly 4 |
| Exact words in results | PASS all 4 rounds | Rows show each player's name + their exact submitted word |
| Duplicate cancels (R1) | PASS | Host + Guest1 both submitted "landscaper" → both rows "cancelled — duplicate"; unique "lawyer" scored +400 |
| Unique scoring + order bonus (R3/R4) | PASS | e.g. leopard +400, llama +375, ladybird +350; angola +400, australia +375, afghanistan +350 |
| R2 anomaly | **Harness artefact, site correct** | Category Jobs / letter U has only 3 valid words; my picker collided and all three players submitted "usher" — the site correctly cancelled all three as duplicates. Counted as extra duplicate-rule evidence, not a site failure. |
| Podium | PASS | VvPlayerThree 1100 · ZzxPlayerOne 800 · QqwPlayerTwo 750 — consistent with round rows |

### Bluff (Rounds = 3; bluffs ZzxBluffHost99 / QqwBluffGuest77 / VvBluffThird55 every round)
| Check | Result | Evidence |
|---|---|---|
| Rounds setting = 3 | PASS | "Round 1 of 3" … podium after exactly 3 |
| Own bluff echo | PASS | Each player's screen showed "Your bluff is in: '<their exact bluff>'" |
| Vote options | PASS | Exactly 4 options = 3 distinctive bluffs + real answer; own bluff labelled "(your bluff)" |
| Reveal attribution | PASS | "QqwBluffGuest77 — bluff by QqwPlayerTwo · fooled/picked by: ZzxPlayerOne, VvPlayerThree · +400" (2 × 200 fooling points, exact) |
| Real answer row | PASS | Marked "the REAL answer", with the documented fact note |
| Podium | PASS | QqwPlayerTwo 1800 · VvPlayerThree 200 · ZzxPlayerOne 0 — matches reveal maths across all 3 rounds |

### Draw & Guess (Seconds to draw = 45; all 3 players took a drawer turn)
| Check | Result | Evidence |
|---|---|---|
| Seconds setting = 45 | PASS | `#timerbar` total = 45000 ms |
| Drawer secrecy | PASS | Only the drawer saw the 3 word choices; others saw "<drawer name> is picking a word…" and, in the draw phase, blanks of exactly the word's length (elephant → 8, fork → 4, mountain → 8); the word itself never appeared on guesser screens before reveal |
| Chosen word truthful | PASS | Drawer's "Draw: <word>" matched the clicked choice in all 3 turns (elephant / fork / mountain) |
| Live drawing sync | PASS | After the host drew a stroke, a guesser's canvas contained 4,681 non-white pixels |
| Guess feed | PASS | Wrong guess "ZzxWrongGuess123" appeared verbatim in other players' feeds, prefixed with the guesser's exact name |
| Reveal | PASS | "The word was: <exact word>" after all guessers got it, in all 3 turns |
| Podium maths | PASS | ZzxPlayerOne 1087 · QqwPlayerTwo 1085 · VvPlayerThree 1083 — every player > 0 (guess points + drawer 50-per-guess), ordering consistent |
| Console error | **FAIL (defect, §2.2)** | Uncaught TypeError at app.js:472 on the host tab each time the host guessed correctly. Result data unaffected. |

### Lobby / identity / persistence
PASS: room code format `[A-Z2-9]{4}`; QR rendered; join link contains the exact code; Start
disabled solo with explanation, enabled on first guest join; guests cannot see host controls;
after the session the home "Your last party" card listed the exact roster
(ZzxPlayerOne / QqwPlayerTwo / VvPlayerThree) and recent results.

### Own-result verdict
**No release-blocking own-result mismatches found.** Every distinctive name, word, question,
option, count and timer setting entered was reflected exactly on every screen checked, and the
Quiz Builder export/import round-trip is byte-faithful in content (name, questions, options in
order, correct indices). The one real defect (§2.2) corrupts no result — it is an uncaught
console error on the host tab in one Draw & Guess path.

---

## 4) AD INVENTORY — as found in code (nothing changed, no keys invented)

- Loader: `assets/js/ads.js` on **every** page (home/app, games, how-it-works, quiz-builder,
  privacy, 404), deferred. Header comment: "Adsterra wired 5 Dec 2026 (site 6255159)".
- Slots in markup: every page has exactly two — `page-top` (leader-slot, 728×90) under the
  header and `page-bottom` (300×250 + Native banner) below the content, each in a
  `<div class="ad-slot" data-slot="…">`. On the app page (`index.html`) those sit at lines 54
  and 251 — i.e. the same page that hosts the lobby/game screens carries both slots.
- Code inside the slots: **one single Adsterra key** `7c4a09d289cfde7e0679d0e7c368e688` is used
  for all units — the 728×90 iframe invoke (`bauval.org/22/…/invoke.js`), the 300×250 iframe
  invoke (same `/22/` URL), and the Native banner (`bauval.org/21/…/invoke.js` +
  `container-7c4a09d289cfde7e0679d0e7c368e688` div), all inside `page-bottom`'s payload.
  Whether one key serving three units is correct for site 6255159 is the known owed
  dashboard check — the code alone cannot confirm it, and this run changed nothing.
- Behaviour observed locally: `ads.js` injects an "Advertisement" label and re-creates the
  script tags so they execute; in this sandbox the `bauval.org` invokes were unreachable
  (tunnel failure), so slots rendered as an 18 px label strip with **0 iframes** (page-top
  collapses to 0 px height on mobile per CSS). Ad rendering/fill could therefore not be
  verified from here — live-dashboard/rendered check still owed. Loader fallback: a slot with
  no configured code removes itself after 4.5 s (not triggered here — both slots are
  configured, so they stay, labelled, even when the network fails).
- Analytics (not ads, for completeness): GA4 `G-PGF892KNY9` gtag on every page including 404.
- Other monetisation in markup: footer on every page carries a sponsored link
  (`arwf.org/4/…`, `rel="sponsored noopener"`, labelled "Sponsored").
- Privacy-page wording note: `/privacy/` says "No ads and no ad trackers **in the game
  itself**. Pages outside the games show ads served by Adsterra" — while the app page itself
  (which contains the game screens) carries both ad slots. The slots are outside the game
  *sections*, but a reader could find the wording loose. Flagged as a wording observation
  only; nothing changed.

---

## 5) Page / flow coverage checklist

- Static pages desktop + mobile: ✅ all 200, no page errors, no overflow.
- Quiz Builder desktop: ✅ full create/validate/edit/export/delete/import cycle.
  (Builder editor itself was exercised at desktop size; the builder *page* at 390 px has no
  overflow, but the editor form was not separately measured at 390 px.)
- Multiplayer desktop (host + 2 guests): ✅ lobby + all 4 games end-to-end + podiums + memory.
- Multiplayer mobile (host at 390 px + 1 guest): ✅ lobby + Science quiz + 2 Draw turns.
- Join via the `?room=` link by clicking it: not separately exercised (link text and code
  verified; the home page's code-fill from the query string is in `app.js` initHome).

## 6) Live spot-check (https://partymint.pages.dev)

- `/`, `/games/`, `/quiz-builder/`, `/how-it-works/`, `/privacy/` → HTTP 200.
- Unknown URL → HTTP 404 serving the site's own `404.html`.
- `assets/js/app.js` and `assets/js/ads.js` fetched live are **md5-identical to the repo
  files** — the live deployment is the code tested above.

## 7) Pre-existing Node suites (re-run, unmodified)

`logic.test` 876 · `engine.test` 61 · `packs.test` 63 · `protocol-sim.test` 13 ·
`store.test` 47 — **1,060 passed, 0 failed.** Shipped `tools/two-tab-proof.mjs`:
8 passed / 1 failed, the failure being sandbox tunnel errors for external resources
(environmental), with the live WebRTC join ICE-blocked in-sandbox as its own header documents.

## 8) Bottom line for Phase 1B

1. Fix `app.js:472` null-guard (host correct-guess console error in Draw & Guess).
2. Decide on the solo-visitor dead-end (Start disabled until a guest joins; no demo/bots).
3. Adsterra site 6255159 health / one-key-for-three-units question remains a dashboard check;
   ad fill was unverifiable from the sandbox.
4. Real-device multiplayer proof (host + phones over PeerJS Cloud) still owner-owed.
5. Optional wording pass: privacy page's "pages outside the games" vs slots on the app page.
