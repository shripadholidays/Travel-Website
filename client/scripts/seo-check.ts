/**
 * Checks the built site (dist/, after `npm run build`) for search problems:
 *   npm run seo:check
 * Every prerendered page needs one title, a description, one H1, a canonical link to
 * itself, parseable structured data and working internal links; titles and descriptions
 * must not repeat; the sitemap must list exactly the indexable pages. Titles must fit in a
 * search result, structured data must use absolute URLs, and the text has no em dashes (the
 * owner's rule). Every link the app's own code makes to a page must be served by the host.
 * Exits 1 on any failure.
 */
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { MAX_TITLE } from '@/lib/seo';

const DIST = path.resolve(process.cwd(), 'dist');
const SRC = path.resolve(process.cwd(), 'src');

// Routes the host serves from spa.html: the rewrites in vercel.json, turned into patterns
const vercel = JSON.parse(await readFile(path.resolve(process.cwd(), 'vercel.json'), 'utf8')) as { rewrites: { source: string }[] };
const rewrites = vercel.rewrites.map((r) => new RegExp(`^${r.source
    .replace(/:\w+\*/g, '.*')
    .replace(/:\w+/g, '[^/]+')}$`));
const servedByApp = (p: string) => rewrites.some((re) => re.test(p));

/** Every file under dir with one of the extensions */
async function sourceFiles(dir: string, ext: RegExp): Promise<string[]> {
    const out: string[] = [];
    for (const e of await readdir(dir, { withFileTypes: true })) {
        const full = path.join(dir, e.name);
        if (e.isDirectory()) out.push(...await sourceFiles(full, ext));
        else if (ext.test(e.name) && !/\.test\./.test(e.name)) out.push(full);
    }
    return out;
}

async function htmlFiles(dir: string): Promise<string[]> {
    const out: string[] = [];
    for (const e of await readdir(dir, { withFileTypes: true })) {
        const full = path.join(dir, e.name);
        if (e.isDirectory() && e.name !== 'assets') out.push(...await htmlFiles(full));
        else if (e.name.endsWith('.html')) out.push(full);
    }
    return out;
}

const all = (html: string, re: RegExp) => [...html.matchAll(re)].map((m) => m[1]);
const one = (html: string, re: RegExp) => html.match(re)?.[1];

const problems: string[] = [];
const fail = (page: string, msg: string) => problems.push(`${page}: ${msg}`);

const files = await htmlFiles(DIST);
const pagePaths = new Set(files.map((f) => {
    const rel = path.relative(DIST, f).replace(/\\/g, '/').replace(/\.html$/, '');
    return rel === 'index' ? '/' : `/${rel}`;
}));
const sitemap = await readFile(path.join(DIST, 'sitemap.xml'), 'utf8');
const sitemapUrls = new Set(all(sitemap, /<loc>([^<]+)<\/loc>/g));
const robots = await readFile(path.join(DIST, 'robots.txt'), 'utf8');
const origin = one(robots, /Sitemap: (https?:\/\/[^/\s]+)/) ?? '';
if (!origin) problems.push('robots.txt: no Sitemap line');

const seenTitles = new Map<string, string>();
const seenDescriptions = new Map<string, string>();
let indexable = 0;

for (const file of files) {
    const page = path.relative(DIST, file).replace(/\\/g, '/');
    if (page === 'spa.html' || page === '404.html') continue;
    const html = await readFile(file, 'utf8');
    // Forwarding pages for old tour links: only need to point at a real page
    const forward = one(html, /<meta http-equiv="refresh" content="0; url=([^"]+)"/);
    if (forward) {
        if (!pagePaths.has(forward)) fail(page, `forwards to ${forward}, which has no page`);
        continue;
    }
    const pagePath = page === 'index.html' ? '/' : `/${page.replace(/\.html$/, '')}`;

    const titles = all(html, /<title>([^<]*)<\/title>/g);
    if (titles.length !== 1) fail(page, `${titles.length} <title> tags`);
    const title = titles[0] ?? '';
    const titleText = title.replace(/&amp;/g, '&').replace(/&quot;/g, '"');
    if (titleText.length > MAX_TITLE) fail(page, `title is ${titleText.length} characters (max ${MAX_TITLE}): ${titleText}`);
    if (title.includes('\u2014')) fail(page, 'em dash in the title');
    if (seenTitles.has(title)) fail(page, `same title as ${seenTitles.get(title)}`);
    seenTitles.set(title, page);

    const descs = all(html, /<meta name="description" content="([^"]*)"/g);
    if (descs.length !== 1 || descs[0].length < 50) fail(page, `description missing, repeated or too short`);
    else {
        if (seenDescriptions.has(descs[0])) fail(page, `same description as ${seenDescriptions.get(descs[0])}`);
        if (descs[0].includes('\u2014')) fail(page, 'em dash in the description');
        seenDescriptions.set(descs[0], page);
    }

    const noindex = /<meta name="robots" content="noindex/.test(html);
    const canonical = all(html, /<link rel="canonical" href="([^"]*)"/g);
    if (!noindex) {
        indexable += 1;
        const expected = `${origin}${pagePath === '/' ? '/' : pagePath}`;
        if (canonical.length !== 1 || canonical[0] !== expected) fail(page, `canonical ${canonical.join(', ') || 'missing'} (expected ${expected})`);
        if (!sitemapUrls.has(expected)) fail(page, 'indexable but not in sitemap.xml');
        if (!one(html, /<meta property="og:image" content="([^"]+)"/)) fail(page, 'no og:image');
    }

    const root = one(html, /<div id="root">([\s\S]*?)<!--\/root-->/) ?? '';
    const h1s = all(root, /<h1[^>]*>([\s\S]*?)<\/h1>/g);
    if (h1s.length !== 1) fail(page, `${h1s.length} <h1> in the prerendered content`);
    if (root.replace(/<[^>]+>/g, ' ').trim().length < 80) fail(page, 'almost no readable content');
    const dashes = (root.match(/\u2014/g) ?? []).length;
    if (dashes) fail(page, `${dashes} em dash(es) in the page text`);

    for (const ld of all(html, /<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) {
        try {
            const data = JSON.parse(ld);
            if (data['@context'] !== 'https://schema.org') fail(page, 'JSON-LD without schema.org context');
            if (/"(undefined|null|NaN)"|:null[,}]/.test(ld)) fail(page, 'JSON-LD contains empty values');
            // Links in structured data must be full URLs; a relative one means nothing to a crawler
            const relative = new Set<string>();
            const walk = (node: unknown, key = ''): void => {
                if (typeof node === 'string') {
                    if (['url', 'image', 'item', 'logo', '@id', 'mainEntityOfPage', 'urlTemplate'].includes(key) && !/^https?:\/\//.test(node)) relative.add(node);
                } else if (Array.isArray(node)) node.forEach((n) => walk(n, key));
                else if (node && typeof node === 'object') Object.entries(node).forEach(([k, v]) => walk(v, k));
            };
            walk(data);
            if (relative.size) fail(page, `JSON-LD has relative URLs: ${[...relative].slice(0, 3).join(', ')}`);
        } catch {
            fail(page, 'JSON-LD does not parse');
        }
    }

    for (const href of new Set(all(root, /<a href="(\/[^"#?]*)"/g))) {
        const target = href.length > 1 ? href.replace(/\/$/, '') : href;
        if (!pagePaths.has(target) && !servedByApp(target)) fail(page, `link to ${href} leads to a 404`);
    }
}

// Links written in the app's code (menus, footer, buttons) must reach a page, not the host's 404
for (const file of await sourceFiles(SRC, /\.tsx?$/)) {
    const code = await readFile(file, 'utf8');
    for (const href of new Set(all(code, /(?:to|href|path)[=:]\s*["'`](\/[a-z0-9\-/]*)["'`]/gi))) {
        const target = href.length > 1 ? href.replace(/\/$/, '') : href;
        if (!pagePaths.has(target) && !servedByApp(target)) {
            fail(path.relative(process.cwd(), file).replace(/\\/g, '/'), `link to ${href} is not served (no prerendered page, no rewrite in vercel.json)`);
        }
    }
}

// Hero photos are offered 960px wide to phones (Hero.tsx heroSrcSet); each needs its small copy
const HERO = path.resolve(process.cwd(), 'public/images/hero');
const heroFiles = (await readdir(HERO)).filter((f) => f.endsWith('.webp'));
for (const f of heroFiles.filter((f) => !f.endsWith('-960.webp'))) {
    if (!heroFiles.includes(f.replace(/\.webp$/, '-960.webp'))) fail(`public/images/hero/${f}`, 'no 960px copy (-960.webp) for phones');
}

// Permanent redirects in vercel.json must land on real pages
for (const r of (vercel as unknown as { redirects?: { source: string; destination: string }[] }).redirects ?? []) {
    if (r.destination.startsWith('/') && !pagePaths.has(r.destination) && !servedByApp(r.destination)) {
        fail('vercel.json', `redirect ${r.source} goes to ${r.destination}, which has no page`);
    }
}

for (const url of sitemapUrls) {
    const p = url.slice(origin.length) || '/';
    if (!pagePaths.has(p)) fail('sitemap.xml', `${url} has no page`);
}

console.log(`Checked ${files.length - 2} pages (${indexable} indexable, ${sitemapUrls.size} in sitemap) for ${origin}`);
if (problems.length) {
    console.error(problems.map((p) => `  ✗ ${p}`).join('\n'));
    process.exit(1);
}
console.log('  ✓ no problems found');
