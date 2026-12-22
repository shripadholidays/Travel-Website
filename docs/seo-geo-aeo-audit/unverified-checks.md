# Unverified checks and owner actions

Updated 2026-12-23 (second audit). Earlier owner actions from October (staff reviews, seeded reviews,
production domain, brand name) are done.

## Owner decisions and actions

1. **Cancellation wording (V-36, High).** Which is true?
   - A: travellers can cancel free until 24 hours before departure (what the booking panel, checkout,
     dashboard and the server do today), or
   - B: charges depend on the package and date (what the Terms and FAQ say).
   Whichever it is, the other wording gets changed to match.
2. **Remove em dashes from the live tour text (V-39).** All 42 tours still have them (13 titles,
   itineraries, overviews). The script exists: `cd server && node scripts/remove-em-dashes.js --apply`
   (back up first). My attempt was blocked by the permission check because it writes to the live database.
3. **Home page speed (V-46).** The loader no longer waits for a web font (14beab0); the limit is now
   the size of the main JavaScript bundle. Splitting it further is a separate piece of work, if wanted.
4. **Readable tour addresses (V-21).** Tour links are database IDs (`/tour/6adf8a93…`). Changing them to
   names needs slugs and permanent redirects. Optional.
5. **Search Console / Bing Webmaster Tools.** Submit `https://planyourtours.com/sitemap.xml` in both.

## Unverified (cannot be checked from this machine)

| Check | Why | How to verify |
|---|---|---|
| `noindex` on `travel-website-nu-seven.vercel.app` | Only Vercel applies `vercel.json` | After deploy: `curl -I https://travel-website-nu-seven.vercel.app/` shows `X-Robots-Tag: noindex` |
| `/photo-credits` answers 200 live | Needs the deploy | `curl -I https://planyourtours.com/photo-credits` |
| API `X-Robots-Tag` live | Needs Render to deploy | `curl -I https://api.planyourtours.com/health` |
| Lab speed after the fixes | Needs the deploy; PageSpeed daily quota used up | PageSpeed Insights on `/` and a tour page |
| Core Web Vitals field data (LCP, INP, CLS at p75) | Not enough real traffic in Chrome's data | PageSpeed Insights "real users" section, or Search Console, once traffic builds |
| Rich Results Test / Schema Markup Validator | External tools | Test `/`, a tour, `/faq` |
| Indexing, rankings, AI answer mentions | External, not controllable by code | Post-release monitoring |
