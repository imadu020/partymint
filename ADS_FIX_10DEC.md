# PartyMint — Adsterra key fix, 10 Dec 2026

**Defect:** `assets/js/ads.js` (wired 5 Dec 2026, Adsterra site 6255159) had the
Native Banner key pasted into every invoke slot, and all invokes pointed at the
wrong domain (`bauval.org` instead of this site's `bicea.org`). The two banner
slots were therefore calling the Native placement's key — the same shared-key
defect fixed on five other fleet sites on 9 Dec.

**Fix:** each slot now uses its own placement's key and this site's invoke
domain, exactly as recorded in the master inventory
(`~/workspace/adsterra-inventory/ADSTERRA_KEYS_9DEC.md`, site 6255159).
Keys shown by last 6 characters only.

| Slot | Placement | Before (key … / domain) | After (key … / domain) |
|---|---|---|---|
| page-top 728×90 | Banner728_1 (32674761) | …368e688 / bauval.org | …68e1c8 / bicea.org |
| page-bottom 300×250 | Banner300_1 (32674760) | …368e688 / bauval.org | …57bfdd / bicea.org |
| page-bottom Native | NativeBanner_1 (32674758) | …368e688 / bauval.org | …368e688 / bicea.org (key unchanged — it was the Native key; domain corrected) |

**Smartlink:** already correct — footer "Sponsored" link on every page uses
Smartlink_1 (32674759) at `arwf.org/4/…e72c12`, matching the inventory. No change.

**Nothing else changed:** no layout, copy, or slot positions touched.

**Tests:** repo suite run file-by-file — 1,069 assertions, 0 failed
(engine 61, logic 885, packs 63, protocol-sim 13, store 47).
