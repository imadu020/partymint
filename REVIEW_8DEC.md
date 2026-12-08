# PartyMint — Deep Review + Masterpiece Build (8 Dec 2026)

Programme #15. Brand #651FFF (deep violet), live https://partymint.pages.dev.
Method: Phase 1 deep review (inventory, stranger walk PC + mobile, own-result test,
competitor comparison) → Phase 2 six-axis build. Real WebRTC cannot complete in this
sandbox (documented in README); gameplay evidence uses the shipped engine/UI unmodified
over an in-memory transport with the same PeerJS API (host + guests, desktop + mobile
viewports). Live multiplayer on real devices remains owner-browser-owed.

## Phase 1 — Deep review

**Inventory (verified):** 5 pages + branded 404. The app page is a room-code multiplayer
suite — the host's browser tab IS the room (PeerJS, nothing uploaded, no accounts):
Quiz Battle (bank verified: 70 questions = 5 categories × 14, + Mixed, + custom packs;
settings category / 3-5-8-10 questions / 10-15-20s), Draw & Guess (120 words; 45/60/90s),
Word Race (633 words across 4 categories; rounds 4/6/8, 30s fixed), Bluff (20-question
bank; rounds 3/5). Quiz Builder: hosts create/edit/delete own packs (device-only
localStorage), validated like built-ins, export/import as .json, playable via lobby
"My packs". Device memory: saved roster, host settings, score history.

**Stranger walk:** all pages load with zero page errors, no horizontal overflow at
1280 and 390. Validation is friendly (empty name / bad code get clear toasts).
Findings: (1) a lone visitor hit a dead end — Start stayed disabled until a guest
joined, no solo/demo path; (2) Draw & Guess host crash (below); (3) hosts get few
settings in Draw/Word Race (noted, not changed).

**Own-result test — NO release-blocking mismatches.** 111 checks PASS in the main run
(the 2 FAILs were a harness pick collision and the console error below), 14/14 in the
mobile-host run. Quiz Builder: invalid pack refused with reasons and not saved; pack
`ZzxPackAlpha` (3 distinctive questions) saved/listed exactly; Edit reopens exactly;
export .json matched name, all questions, options in order and correct indices exactly;
import round-trip works; second import lands as a fresh copy; invalid .json refused.
Custom-pack quiz: Questions=3 honoured exactly (3 distinct pack questions, no
built-ins), Seconds=10 → 10000ms timer, all options verbatim on host + both guests,
podium ZzxPlayerOne 2881 / QqwPlayerTwo 2876 / VvPlayerThree 2868. Word Race Rounds=4:
exact words by name in every results row, deliberate duplicate cancelled both players,
unique words scored with correct order bonuses. Bluff Rounds=3: bluffs echoed exactly,
exactly 4 vote options incl. the real answer, reveal attribution and points exact.
Draw & Guess Seconds=45 → 45000ms: only the drawer saw word choices, guessers saw
exact-length blanks, host's stroke appeared on a guest canvas (4,681 non-white pixels),
wrong guess shown verbatim with the guesser's name. Names rendered exactly in lobby
chips, rosters, rows, podiums; the home "Your last party" card reproduced the roster.

**Release-blocking defect found:** uncaught `TypeError: Cannot set properties of null
(setting 'value')` at app.js (guess form) on the host tab EVERY time the host guessed
correctly in Draw & Guess (reproduced 3×). The guess handler sent the input, then
re-queried `$("#guessin")` after the engine had synchronously rebuilt the DOM.
The guess itself was scored correctly before the throw.

**Competitor comparison (web-grounded):** Jackbox (paid/native, the polish bar —
ceremony + family-filter/moderation settings), Kahoot (host account; free = 10
players, 2 question types), AhaSlides, Blooket/Gimkit (their steal-points and
buy-multiplier economies explicitly REJECTED as gambling-adjacent under the halal
rule), CrowdParty, TriviaHub (25 games), Gartic Phone (chain album replay),
skribbl.io (custom word lists), Couchful (pass-and-play + picker), PassAndPlayGames
(56 games, offline PWA — the pass-and-play benchmark), The Party Quiz (buzzer +
printable sheets), Evite/Paperless Post/Partiful/PartyLabz (planning). PartyMint's
wedge: the only free + no-account + custom-quiz + local-only entry; planning is the
empty cell no game rival fills. Ranked gaps (family-safe only): 1 Drawing Telephone
chain + album export (M) · 2 pass-and-play mode for existing games (M) · 3 Imposter
(S) · 4 custom word lists for Draw & Guess (S–M) · 5 voting decks Would You Rather /
Most Likely To (S) · 6 podium ceremony + rotate-to-next-game (S) · 7 age-tiered packs
+ profanity filter (S–M) · 8 Forehead Charades (S–M) · 9 local planning suite:
countdown checklist, budget, headcount→food quantities, potluck list, printable
invitation card (M) · 10 offline PWA (M) · 11 accessibility pack (S) · 12 spinner
wheel (S) · 13 team word-grid (M) · 14 word-bomb elimination (S–M) · 15 phone-buzzer
round (M) · 16 icebreaker pack (S) · 17 party recap card (S–M) · 18 solo practice
(S) · 19 game picker by group (S) · 20 rooms >8 + audience voting (L).

**SEO/ads/mobile audit (code-level):** titles all unique ≤60; canonicals 5/5 correct;
JSON-LD 6/6 valid; sitemap = exactly the 5 pages; robots fine; 404 noindex. Defects:
3 meta descriptions >160 (207/196/175), Twitter tags missing on 5/6 pages, OG image
dimensions/alt + site_name missing, homepage had TWO H1s and a duplicated schema
entity (WebApplication + SoftwareApplication), sitemap had no lastmod. Mobile:
`.sw2` brush dots 30px, `.toolbtn` ~34px, `.iconbtn` ~37px, `.sw` 40px, `.btn.small`
~42px; 3 JS-generated in-game inputs had no type (escaping the 18px rule) and no
labels; `.band` 100vw with no overflow-x guard; draw canvas had no accessible name.
Ads: Adsterra site 6255159 (per code comment, wired 5 Dec) — page-top 728×90 +
page-bottom 300×250 + native on every page, ZERO CLS reserves (desktop top slot
pushes content), ads also ran on the 404 page, no slot can overlay game controls
(all in normal flow, outside the game screens). ONE key serves all three units —
whether that is correct for site 6255159 is the owed dashboard health check (not
verifiable from code; keys untouched). Privacy page wording was untrue ("no ads in
the game itself / pages outside the games") while slots sit on the app page.

## Phase 2 — Six-axis build

1. **Interface:** the hero already opens with the working product (the create/join
   room card in the deep-violet hero) — kept and strengthened by solo practice
   (below): a first-time visitor can now actually PLAY within a minute instead of
   bouncing off a disabled Start button. Identity #651FFF unchanged.
2. **Animation:** existing system is CSS-transition-only with a global
   reduced-motion kill switch and zero @keyframes — audited, already at standard;
   no new motion added near gameplay.
3. **Working:** the Draw & Guess crash is FIXED (input captured before send,
   guarded clear; same hardening applied to the word/bluff forms) and proven by a
   coordinator Playwright regression: host guessed "grape" correctly through the
   real UI — zero page errors on host and guest (previously threw every time).
   SOLO PRACTICE added (gap #18 + the stranger dead-end): with one player, Quiz
   Battle and Word Race can start solo against the clock (hint says so plainly);
   Draw/Bluff stay gated with the original hint; 2+ player behaviour byte-identical.
   Proven end-to-end in the real UI (solo quiz → podium with the player's name)
   and in a Node engine harness. FAMILY-SAFE FILTER added (gap #7, first slice):
   `PMLogic.filterText` (35-word built-in list, whole-word, case-insensitive,
   masks with •••) applied to player names (create/join, written back so the user
   sees the name they'll play under) and to Bluff answers in the engine; guesses
   and quiz answers deliberately unfiltered. Proven: "Bad damn Name" plays as
   "Bad ••• Name"; engine harness stored a filtered bluff.
4. **Mobile (release-blocking section):** every target now ≥44px — `.sw2` brush
   dots 44px hit area with the visible circle kept ~30px (background-clip trick),
   `.toolbtn` min-height 44, `.iconbtn` 44×44, `.sw` 44, `.btn.small` min-height 44;
   in-game inputs gained type="text" + aria-labels + a min-height:44px/font-size:16px
   rule; `overflow-x: clip` guard added (`.band` untouched); canvas got
   role="img" + aria-label. Coordinator probe at 390px: zero horizontal overflow,
   Create button 72px, zero page errors. (CSS-arithmetic + probe level; a real-device
   pass remains owner-owed, as fleet-wide.)
5. **SEO:** descriptions compressed to 158/156/156 chars (honest wording kept);
   full Twitter set + og:site_name + og:image width/height/alt on all 5 indexable
   pages; podium H1 demoted (exactly 1 H1 on the homepage); duplicate schema block
   removed (single @graph [WebSite + SoftwareApplication], re-validated as JSON);
   sitemap lastmod added; /games/ now honestly notes solo practice for Quiz/Word Race.
6. **Ads best places:** formats and the single invoke key UNTOUCHED (settled);
   CLS reserves added — page-top min-height 110px (90 creative + label), page-bottom
   270px, slots capped max-width:100% + overflow hidden; slots remain outside the
   game screens in normal flow, so no slot can cover game controls; ads REMOVED
   from the 404 page; privacy wording corrected to the truth (ads at top/bottom of
   pages, never inside a live game screen; footer Sponsored link disclosed).
   Smartlink footer pattern exactly as settled.

**Tests:** repo suites green — 1,069 assertions, 0 failures (logic 885 incl. 9 new
filterText assertions; engine 61; packs 63; protocol-sim 13; store 47). Coordinator
Playwright verification (real UI, stubbed transport): 13/13 PASS — solo start/hint,
solo quiz to podium, draw start with 2 players, host correct-guess crash regression,
host+guest zero errors, mobile overflow/targets, name filter.

## Honest deferrals / owner-owed
- Adsterra site 6255159 dashboard health check (one key serving 728×90 + 300×250 +
  native) — dashboard-only, owed in the console sitting; no keys invented or changed.
- Real-device multiplayer proof (WebRTC cannot complete in this sandbox) and the
  rendered-device mobile pass — owner-browser-owed, as with sibling sites.
- Ranked competitor gaps NOT built this pass (logged above): Drawing Telephone,
  pass-and-play mode, Imposter, custom word lists, voting decks, planning suite,
  offline PWA, and the rest — each is a programme of its own, not faked here.
