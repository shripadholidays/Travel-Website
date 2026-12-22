# Unverified checks and owner actions

Updated 2026-12-23 (second audit). Earlier owner actions from October (staff reviews, seeded reviews,
production domain, brand name) are done.

## Owner decisions and actions

Done 2026-12-23: cancellation wording and requests (V-36), em dashes removed from live tours (V-39).

3. **Home page speed (V-46).** The loader no longer waits for a web font (14beab0); the limit is now
   the size of the main JavaScript bundle. Splitting it further is a separate piece of work, if wanted.
4. **Readable tour addresses (V-21).** Tour links are database IDs (`/tour/6adf8a93…`). Changing them to
   names needs slugs and permanent redirects. Optional.
5. **Search Console / Bing Webmaster Tools.** Submit `https://planyourtours.com/sitemap.xml` in both.

## Verified live after the deploy (2026-12-23, main d30dc4e)

- `https://planyourtours.com/photo-credits` answers 200.
- `travel-website-nu-seven.vercel.app` sends `X-Robots-Tag: noindex`; planyourtours.com does not.
- `api.planyourtours.com` sends `X-Robots-Tag: noindex, nofollow`.
- New home title, tour titles and hero preload are served; `/blog` is `noindex`; the sitemap has 67 URLs.

## Unverified (cannot be checked from this machine)

| Check | Why | How to verify |
|---|---|---|
| Lab speed after the fixes | Needs the deploy; PageSpeed daily quota used up | PageSpeed Insights on `/` and a tour page |
| Core Web Vitals field data (LCP, INP, CLS at p75) | Not enough real traffic in Chrome's data | PageSpeed Insights "real users" section, or Search Console, once traffic builds |
| Rich Results Test / Schema Markup Validator | External tools | Test `/`, a tour, `/faq` |
| Indexing, rankings, AI answer mentions | External, not controllable by code | Post-release monitoring |
