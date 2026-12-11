# PartyMint — Enhancement + SEO/query pass, 11 Dec 2026

Live: https://partymint.pages.dev · Repo branch `main`.
Ads settled and untouched: `assets/js/ads.js` byte-identical to HEAD
(sha256 f38ab655…c5ba before and after; Adsterra site 6255159, own
keys/domains from the 10 Dec fix). New pages carry the same two settled
slots (page-top + page-bottom) and the same footer Sponsored link.
Halal screen: no drinking/dating games added or mentioned as play
options; content stays family-safe. Coverage stated exactly as built:
4 games, 2–8 players (Quiz/Word Race solo practice), 70 quiz questions
(5×14), 120 draw words, 20 bluff questions.

## Query research (web evidence, 11 Dec 2026)

Queries run: "free online party games no sign up room code phones",
"draw and guess online multiplayer game free no download",
"family game night games online phones together free",
"how to play party games online with friends phones room code".

What ranks and why it matters:

- Room-code party suites lead with the exact promise PartyMint makes —
  free, no app, no sign-up, 2–8 players, QR/code join — plus a visible
  FAQ answering install/account/player-count questions:
  Gachigo (https://gachigo.org/en/, 6 games), Roomful Games
  (https://roomfulgames.com/, TV + phones, 4-letter code, "clean for
  any room"), Party Jam (https://partyjam.tv/en, 13 games, up to 10),
  Impostor Games (https://impostorgames.com/party-games/, 3 games,
  3–20 players), Grouparty (https://www.grouparty.com/about, 18 games).
  PartyMint (4 games) cannot win on catalogue size; its wedge stays
  free + no-account + custom quiz packs + nothing uploaded.
- Draw-and-guess has its own query lane with dedicated landing pages,
  not a section on a games page: Drawmates
  (https://drawmates.com/games/draw-and-guess/, 2–16, 17 languages),
  Sketch with Friends (https://sketchwithfriends.com/, 4-letter code,
  up to 10), Foony (https://foony.com/games/paintjob, custom word
  lists), DoodleGuesser (https://doodleguesser.com/, 2–8, FAQ),
  Hootcade (https://hootcade.com/multiplayer/kalambury, teams/replay).
  PartyMint had NO page targeting this query — the clearest gap.
- Family game night ranks on guidance, not just games: GameBuddies'
  guide (https://gamebuddies.io/blog/online-family-game-night) wins
  with a reading/typing table per game and cross-house setup steps;
  Airscape (https://www.airscapeworks.com/family-game-night/) groups
  by age and situation. PartyMint had no family page — second gap.
- "How to play … with friends" guides (PlayInMo
  https://playinmo.com/play-online-with-friends, PassAndPlayGames
  https://passandplaygames.com/online) rank on room-code steps +
  FAQ. PartyMint's how-it-works page had the steps but no FAQ.

Gaps NOT built this pass (logged, not faked): more games (Imposter,
Would You Rather, charades), custom draw word lists, teams/replay,
rooms >8, public matchmaking (rejected: family-safe/private by
design), pass-and-play mode. Each is a programme of its own.

## Built this pass

1. **/draw-and-guess/** — genuine landing page for the draw-and-guess
   query lane (~1,370 words): 6-step how-to-play, exact scoring
   (300 + up to 200 speed; drawer 50/guesser; fair matching), drawer
   and guesser tips, same-room vs video-call play, family-safe note,
   5 visible FAQs with matching FAQPage schema, CTA deep-linking to
   `/?game=draw`.
2. **/family-game-night/** — family guide (~1,320 words): game-picker
   table by players/reading/typing, a one-hour running order across
   all four games, 30-second setup checklist, two-houses play, custom
   family quiz via Quiz Builder, 5 visible FAQs + FAQPage schema.
3. **Deep-link preselect** (`assets/js/app.js`): `/?game=quiz|draw|
   wordrace|bluff` preselects that game + its settings in the lobby,
   so guide/homepage links land on the game the visitor came for.
   Unknown values ignored; saved settings otherwise unchanged.
4. **How-it-works FAQ**: 5 visible Q&As (phones how-to, same Wi-Fi?,
   player count, host tab closes, strict Wi-Fi) + FAQPage schema
   matching the visible text exactly.
5. **Internal linking**: homepage game strip now links each game
   (Draw → its guide; others → deep links); homepage + games page
   link the family guide; games page links the draw guide; footer on
   all 8 pages (incl. 404) adds Draw & Guess + Family game night.
6. **Sitemap**: exactly the 7 indexable pages (5 old + 2 new),
   lastmod 2026-12-11 on changed pages. robots.txt already correct
   (allow all + sitemap line) — unchanged.

## On-page audit (all 7 indexable pages, after fixes)

- Titles unique, 41–59 chars; meta descriptions 135–158 chars.
- Exactly one H1 per page; canonicals correct and self-referencing.
- OG + Twitter complete on every page (title/description/url/image
  1200×630/alt/site_name); logo img decorative alt="" with brand text
  beside it (correct pattern, kept).
- JSON-LD parses on all pages: home WebSite+SoftwareApplication;
  guides WebPage+BreadcrumbList+FAQPage; FAQ schema = visible text.
- All internal links resolve (checked programmatically, 0 bad).
- Speed/mobile: static pages, CSS 20 KB, game JS only on the app
  page, ads deferred; headless Chromium at 390px and 1280px — zero
  page errors, zero horizontal overflow on home/new pages/how-it-works.
  Table scrolls inside its wrapper on mobile.

## Verification

- Repo suites: 1,069 assertions, 0 failed (engine 61, logic 885,
  packs 63, protocol-sim 13, store 47) — games start/play through the
  protocol tests unchanged.
- Headless Chromium (local server): `/?game=draw` selects Draw &
  Guess with its settings visible; Create-room opens the lobby;
  family-safe filter intact ("Test damn Player" → "Test ••• Player",
  also unit-checked: "Bad damn Name" → "Bad ••• Name").
- Real-device WebRTC multiplayer remains owner-browser-owed, as
  documented in README/REVIEW_8DEC.md (sandbox cannot complete ICE).

## Top how-to queries for the video lane

Plain-search-query titles, screen-record the real flow, prove the
result on screen (per the 11 Dec promotion-video standard):

1. "how to play draw and guess online with friends free" — host room,
   join by QR on a phone, one full drawing round, podium.
2. "how to play party games online with friends on phones" — create
   room, share code, friends join, start Quiz Battle.
3. "family game night games online free no download" — pick by age
   using the guide table, then one round of each game type.
4. "how to make your own quiz game for friends free" — Quiz Builder
   pack → play it in Quiz Battle (existing differentiator).
5. "games to play on a video call with friends free" — join link in
   call chat, Draw & Guess round across two devices.
