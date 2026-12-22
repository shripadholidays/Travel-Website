import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { loaderHtml } from '@/components/brand/art';

// The live site only runs the inline scripts whose fingerprints are in vercel.json. If this fails after
// changing the theme script (index.html) or the loader, put the printed fingerprint in vercel.json and nginx.conf.
const read = (file: string) => readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
const html = read('index.html').replace('<!--brand-loader-->', loaderHtml().replace(/\r\n/g, '\n'));
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
const vercel = JSON.parse(read('vercel.json')) as { headers: { source: string; has?: unknown; headers: { key: string; value: string }[] }[] };
const site = Object.fromEntries(vercel.headers.filter((h) => h.source === '/(.*)' && !h.has).flatMap((h) => h.headers.map((x) => [x.key, x.value])));

describe('browser security rules', () => {
    it('allow our own inline scripts, by fingerprint', () => {
        expect(scripts).toHaveLength(2);
        for (const s of scripts) {
            const hash = `'sha256-${createHash('sha256').update(s).digest('base64')}'`;
            expect(site['Content-Security-Policy']).toContain(hash);
            expect(read('nginx.conf')).toContain(hash);
        }
    });
    it('block other inline scripts and other sites framing ours', () => {
        const scriptSrc = site['Content-Security-Policy'].split('; ').find((d) => d.startsWith('script-src '))!;
        expect(scriptSrc).not.toMatch(/unsafe-inline|unsafe-eval|\*(?!\.)/);
        expect(site['Content-Security-Policy']).toContain("frame-ancestors 'none'");
        expect(site['X-Frame-Options']).toBe('DENY');
        expect(site['X-Content-Type-Options']).toBe('nosniff');
    });
});
