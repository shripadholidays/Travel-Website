# SEO, GEO & AEO audit: release certificate

1. **Application / environment:** Plan Your Tours (`planyourtours.com`), repo `E:\WandEazy\website`.
   Audited the live site and a local production build of branch `seo-audit-dec` with live data.
2. **Date:** 2026-12-23 (second audit; the first was 2026-10-26).
3. **Architecture:** Vite 7 + React 19 single-page app with build-time prerendering, on Vercel;
   Express 5 API on Render; Turso database.
4. **Routes discovered:** 27 public route patterns (68 prerendered pages: 42 tours, 9 destinations,
   5 collections, 12 fixed pages), 9 signed-in routes, 26 admin routes, the 404.
5. **Routes audited:** all 68 public pages by automated checks (live crawl and build check); browser
   checks on each page type (home, tour, about, magazine, photo credits) at phone width. Signed-in and
   admin routes: indexing rules only.
6. **Coverage:** 100% of public pages by automated checks; representative pages in the browser.
7. **Violations discovered this audit:** 17 (V-35 to V-50, plus V-21 carried over):
   S2 2, S3 7, S4 6, S5 2. One more weak spot found and fixed in Round 3.
8. **Fixed and verified:** 13 fully, 3 partly (V-36, V-39, V-48).
9. **Remaining:** S3: V-46 (home page speed, now limited by the JavaScript bundle).
   S4: V-48 (orange contrast). S5: V-21 (tour URLs are IDs).
10–12. **Rounds:** see `2026-12-audit.md`.
13. **Files changed:** `client/src/lib/seo.ts`, `client/scripts/prerender.ts`, `client/scripts/seo-check.ts`,
    `client/src/config/index.ts`, `client/src/lib/faqs.ts`, `client/vercel.json`,
    `client/src/hooks/use-wishlist.ts`, `client/src/components/home/{Hero,PromotionalCarousel,Testimonials}.tsx`,
    `client/src/pages/{Home,About,Blog,Destinations,FAQ,PhotoCredits}.tsx`, `client/public/images/hero/*-960.webp`,
    `server/src/app.js`, tests.
14. **Build / types / tests:** client 53/53, server 193/193, type check and build pass.
15. **Sitemap, robots, canonical, structured data:** 67 URLs, each with a page and a self-canonical;
    robots.txt unchanged (open to all crawlers, private paths blocked); structured data parses on every
    page with absolute URLs only.
16. **Performance / accessibility:** lab only (Lighthouse mobile, live, before fixes): performance 38
    home / 41 tour. Fixes: hero preload on detail pages, phone-size home photos, no failing requests.
    Not re-measured live yet (needs the deploy; PageSpeed quota was used up). Field data: none available.
17. **GEO / AEO:** pages readable without JavaScript; the business is described in its own words with
    its Ujjain address and country; "India and abroad" matches the catalogue; FAQ description matches the
    visible FAQ and Terms; GPTBot, OAI-SearchBot, ClaudeBot, PerplexityBot, Googlebot and Bingbot all get 200.
18. **Geographic SEO:** one real office (Ujjain) published by the owner, now as a structured address. No
    location pages exist and none were made. Destination pages are travel guides, not local landing pages.
19. **Unverified:** see `unverified-checks.md`.
20. **Accepted exceptions:** none yet.

## Verdict: **CONDITIONAL — EXPLICIT ACCEPTANCE REQUIRED**

Updated 2026-12-23 after the owner's decisions:

- **V-36 fixed.** Owner: cancellation charges depend on the package. Travellers now *request*
  cancellation (dashboard and booking page); nothing is refunded automatically. The team sees a
  "Cancel requests" tab with the traveller's reason and cancels with the refund it sets (full, partial
  or none, capped at what was paid). An unpaid, unfinished checkout still cancels at once. Every
  "free cancellation up to 24h" line is gone; site, FAQ, Terms and emails say the same thing.
  Tested: 195 server tests (new ones for requests, partial and zero refunds), and in the browser as
  traveller and admin on a throwaway database.
- **V-39 fixed.** The owner approved the clean-up; 42 live tours updated (backup kept locally).
  `seo:check` now reports no problems at all.

No Critical or High finding remains. Left for acceptance: V-46 (home page speed, limited by the
JavaScript bundle), V-48 (brand orange contrast), V-21 (tour URLs are IDs). Post-release: Search
Console and field speed data.
