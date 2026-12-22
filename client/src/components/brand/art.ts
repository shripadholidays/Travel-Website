/**
 * The Plan Your Tours brand art, as plain SVG strings: one source for the logo in the header,
 * the balloon mascot, the home page loader (injected into index.html by vite.config.ts) and the
 * app icons. No DOM or React here, so the Vite config can import it too.
 *
 * Logo: "plany" + a hot air balloon as the o + "urtours", with a dotted flight route that hops
 * from the top of the l to a plane coming down above the last s. Letters are Schibsted Grotesk 800
 * (loaded in index.html, only these letters). Letters, dot, plane, ropes and basket use
 * currentColor, so the parent's text colour sets them for light, dark and photo backgrounds.
 */

// ---------- Logo layout, in font units (font-size 100, letter-spacing -3.5) ----------
// Text widths measured with the loaded font. If the font or spacing changes, measure again.
const W_PLANY = 264.69, W_URTOURS = 351.58, W_P = 60.91, W_L = 27.75;
const O_X = W_PLANY + 3;                  // where the balloon o starts
const O_SIZE = 60;                         // the o's box: 100 balloon units drawn 60 font units wide
const X_URTOURS = O_X + O_SIZE + 3;
const WIDTH = X_URTOURS + W_URTOURS;
const DOT_X = W_P + W_L / 2;               // the route starts on top of the l
const END_X = WIDTH - 16;                  // the plane lands just above the last s
export const ROUTE = `M${DOT_X.toFixed(2)} -92Q${((DOT_X + END_X) / 2).toFixed(2)} -168 ${END_X.toFixed(2)} -86`;
const END_ANGLE = (Math.atan2(82, END_X - (DOT_X + END_X) / 2) * 180 / Math.PI).toFixed(1);
export const LOGO_VIEWBOX = '-10 -134 718 160'; // tight around the drawing: route top to letter tails
const PLANE = 'M14 0C14 -1.6 12 -2 10 -2H3L-4 -11H-7L-3 -2H-9L-12 -6H-14L-12.5 0L-14 6H-12L-9 2H-3L-7 11H-4L3 2H10C12 2 14 1.6 14 0Z';
// Letter shapes, traced from Schibsted Grotesk 800 at the browser's own letter positions, so no web font is
// needed: the page never waits for one, and speed tests no longer count the logo as page text.
const D_PLANY = 'M23.54 19.04L6.45 19.04L6.45-52.73L22.71-52.73L22.71-43.36Q25.63-48.93 29.93-51.46L29.93-51.46Q34.28-54.05 39.99-54.05L39.99-54.05Q46.73-54.05 51.59-50.78Q56.45-47.51 59.03-41.28Q61.62-35.06 61.62-26.22L61.62-26.22Q61.62-17.48 59.01-11.30Q56.40-5.13 51.46-1.90Q46.53 1.32 39.65 1.32L39.65 1.32Q33.54 1.32 29.20-1.46L29.20-1.46Q25.98-3.47 23.54-7.32L23.54-7.32L23.54 19.04ZM33.30-11.38L33.30-11.38Q38.09-11.38 40.84-15.45Q43.60-19.53 43.60-26.61L43.60-26.61Q43.60-33.59 40.92-37.50Q38.23-41.41 33.40-41.41L33.40-41.41Q30.32-41.41 27.91-39.72Q25.49-38.04 24.10-34.72Q22.71-31.40 22.71-26.42L22.71-26.42Q22.71-19.04 25.73-15.21Q28.76-11.38 33.30-11.38ZM90.30 0L81.02 0Q74.04 0 70.57-3.17Q67.11-6.35 67.11-12.60L67.11-12.60L67.11-73.24L84.24-73.24L84.24-14.94Q84.24-13.28 84.71-12.74Q85.17-12.21 86.69-12.21L86.69-12.21L90.30-12.21L90.30 0ZM111.35 1.27L111.35 1.27Q106.42 1.27 102.00-0.39Q97.58-2.05 94.84-5.57Q92.11-9.08 92.11-14.70L92.11-14.70Q92.11-20.75 95.60-24.68Q99.09-28.61 105.46-30.57Q111.84-32.52 120.63-32.52L120.63-32.52L126.58-32.52L126.58-34.08Q126.58-38.87 124.95-41.06Q123.31-43.26 119.55-43.26L119.55-43.26Q115.89-43.26 113.98-41.31Q112.08-39.36 111.49-35.60L111.49-35.60L94.40-38.38Q95.38-42.82 98.38-46.39Q101.39-49.95 106.83-52.05Q112.28-54.15 120.48-54.15L120.48-54.15Q127.71-54.15 132.86-52.00Q138.01-49.85 140.77-44.68Q143.53-39.50 143.53-30.37L143.53-30.37L143.53-14.94Q143.53-13.28 143.99-12.74Q144.45-12.21 145.97-12.21L145.97-12.21L148.12-12.21L148.12 0L140.50 0Q133.86 0 130.59-3.22L130.59-3.22Q128.88-4.88 128.05-7.37L128.05-7.37Q127.02-5.52 125.46-3.86L125.46-3.86Q123.36-1.61 119.92-0.17Q116.47 1.27 111.35 1.27ZM116.47-9.86L116.47-9.86Q119.65-9.86 121.94-11.28Q124.24-12.70 125.51-15.38Q126.78-18.07 126.78-21.88L126.78-21.88L126.78-23.29L121.46-23.29Q116.77-23.29 114.18-22.07Q111.59-20.85 110.59-19.09Q109.59-17.33 109.59-15.72L109.59-15.72Q109.59-14.65 110.13-13.28Q110.66-11.91 112.13-10.89Q113.59-9.86 116.47-9.86ZM170.90 0L153.76 0L153.76-52.73L170.41-52.73L170.41-43.46Q172.90-48.39 176.90-51.12L176.90-51.12Q181.20-54.05 187.35-54.05L187.35-54.05Q193.70-54.05 197.58-51.15Q201.46-48.24 203.22-43.19Q204.98-38.13 204.98-31.69L204.98-31.69L204.98 0L187.89 0L187.89-30.66Q187.89-35.94 186.35-38.67Q184.81-41.41 180.86-41.41L180.86-41.41Q175.93-41.41 173.41-36.89Q170.90-32.37 170.90-22.80L170.90-22.80L170.90 0ZM227.75 19.04L216.08 19.04L216.08 6.84L225.35 6.84Q226.43 6.84 226.96 6.45Q227.50 6.05 227.94 4.93L227.94 4.93L228.63 3.13L205.68-52.73L224.82-52.73L236.49-14.75L248.16-52.73L267.30-52.73L243.03 9.23Q240.78 14.99 236.95 17.02Q233.12 19.04 227.75 19.04L227.75 19.04Z';
const D_URTOURS = 'M23.10 1.32L23.10 1.32Q16.85 1.32 12.94-1.59Q9.03-4.49 7.25-9.55Q5.47-14.60 5.47-21.04L5.47-21.04L5.47-52.73L22.61-52.73L22.61-23.14Q22.61-16.85 24.71-14.09Q26.81-11.33 30.71-11.33L30.71-11.33Q32.67-11.33 34.72-12.38Q36.77-13.43 38.18-16.19Q39.60-18.95 39.60-24.12L39.60-24.12L39.60-52.73L56.69-52.73L56.69 0L40.09 0L40.09-9.33Q37.60-4.35 33.64-1.66L33.64-1.66Q29.30 1.32 23.10 1.32ZM82.58 0L65.45 0L65.45-52.73L82.10-52.73L82.10-43.80Q84.54-48.68 88.44-51.17L88.44-51.17Q92.89-54.05 98.45-54.05L98.45-54.05Q100.02-54.05 101.68-53.81Q103.34-53.56 105.00-52.98L105.00-52.98L103.87-38.67Q100.50-39.60 97.48-39.60L97.48-39.60Q94.74-39.60 92.11-38.70Q89.47-37.79 87.32-35.67Q85.17-33.54 83.88-29.83Q82.58-26.12 82.58-20.51L82.58-20.51L82.58 0ZM141.09 0L127.37 0Q120.39 0 116.92-3.17Q113.46-6.35 113.46-12.60L113.46-12.60L113.46-40.53L106.33-40.53L106.33-52.73L113.46-52.73L113.46-62.79L130.59-67.04L130.59-52.73L140.02-52.73L140.02-40.53L130.59-40.53L130.59-14.94Q130.59-13.28 131.06-12.74Q131.52-12.21 133.04-12.21L133.04-12.21L141.09-12.21L141.09 0ZM170.25 1.32L170.25 1.32Q162.04 1.32 155.79-2.20Q149.54-5.71 146.05-11.96Q142.56-18.21 142.56-26.37L142.56-26.37Q142.56-34.57 146.05-40.80Q149.54-47.02 155.79-50.54Q162.04-54.05 170.25-54.05L170.25-54.05Q178.45-54.05 184.70-50.54Q190.95-47.02 194.47-40.80Q197.98-34.57 197.98-26.37L197.98-26.37Q197.98-18.16 194.47-11.94Q190.95-5.71 184.68-2.20Q178.40 1.32 170.25 1.32ZM170.30-10.94L170.30-10.94Q174.89-10.94 177.57-15.09Q180.26-19.24 180.26-26.37L180.26-26.37Q180.26-33.50 177.57-37.65Q174.89-41.80 170.25-41.80L170.25-41.80Q165.66-41.80 162.97-37.65Q160.29-33.50 160.29-26.37L160.29-26.37Q160.29-19.24 162.97-15.09Q165.66-10.94 170.30-10.94ZM220.71 1.32L220.71 1.32Q214.46 1.32 210.55-1.59Q206.64-4.49 204.86-9.55Q203.08-14.60 203.08-21.04L203.08-21.04L203.08-52.73L220.22-52.73L220.22-23.14Q220.22-16.85 222.32-14.09Q224.42-11.33 228.32-11.33L228.32-11.33Q230.28-11.33 232.33-12.38Q234.38-13.43 235.79-16.19Q237.21-18.95 237.21-24.12L237.21-24.12L237.21-52.73L254.30-52.73L254.30 0L237.70 0L237.70-9.33Q235.21-4.35 231.25-1.66L231.25-1.66Q226.91 1.32 220.71 1.32ZM280.19 0L263.05 0L263.05-52.73L279.71-52.73L279.71-43.80Q282.15-48.68 286.05-51.17L286.05-51.17Q290.50-54.05 296.06-54.05L296.06-54.05Q297.63-54.05 299.29-53.81Q300.95-53.56 302.61-52.98L302.61-52.98L301.48-38.67Q298.11-39.60 295.09-39.60L295.09-39.60Q292.35-39.60 289.71-38.70Q287.08-37.79 284.93-35.67Q282.78-33.54 281.49-29.83Q280.19-26.12 280.19-20.51L280.19-20.51L280.19 0ZM327.53 1.32L327.53 1.32Q321.48 1.32 315.94-0.34Q310.39-2.00 306.59-5.62Q302.78-9.23 301.80-15.09L301.80-15.09L316.99-18.12Q317.38-14.36 319.72-12.40Q322.06-10.45 326.80-10.45L326.80-10.45Q331.34-10.45 333.34-12.01Q335.35-13.57 335.35-15.63L335.35-15.63Q335.35-17.43 333.69-18.97Q332.03-20.51 327.58-21.14L327.58-21.14L323.38-21.73Q320.50-22.12 317.13-22.85Q313.76-23.58 310.74-25.12Q307.71-26.66 305.80-29.44Q303.90-32.23 303.90-36.72L303.90-36.72Q303.90-41.99 306.73-45.87Q309.56-49.76 314.74-51.90Q319.92-54.05 326.85-54.05L326.85-54.05Q332.86-54.05 338.01-52.34Q343.16-50.63 346.70-47.24Q350.24-43.85 351.26-38.77L351.26-38.77L336.27-35.69Q335.93-37.30 335.10-38.89Q334.27-40.48 332.49-41.53Q330.71-42.58 327.53-42.58L327.53-42.58Q324.12-42.58 322.31-41.28Q320.50-39.99 320.50-37.99L320.50-37.99Q320.50-36.28 321.82-35.23Q323.14-34.18 325.29-33.57Q327.44-32.96 329.93-32.57L329.93-32.57L335.00-31.84Q339.20-31.25 343.11-29.54Q347.02-27.83 349.53-24.61Q352.04-21.39 352.04-16.16L352.04-16.16Q352.04-10.40 348.82-6.49Q345.60-2.59 340.03-0.63Q334.47 1.32 327.53 1.32Z';
const D_PYT = 'M-25.46 0L-31.46 0L-31.46-23.91L-19.42-23.91Q-15.09-23.91-12.93-22.08Q-10.77-20.25-10.77-16.60L-10.77-16.60Q-10.77-12.97-13.13-11.13Q-15.49-9.30-20.25-9.30L-20.25-9.30L-25.46-9.30L-25.46 0ZM-25.46-19.31L-25.46-13.90L-19.85-13.90Q-18.34-13.90-17.53-14.60Q-16.71-15.31-16.71-16.58L-16.71-16.58Q-16.71-17.83-17.52-18.57Q-18.32-19.31-19.98-19.31L-19.98-19.31L-25.46-19.31ZM2.97 0L-3.02 0L-3.02-8.60L-11.26-23.91L-4.95-23.91L-0.05-13.35L4.84-23.91L11.15-23.91L2.97-8.65L2.97 0ZM25.63 0L19.63 0L19.63-18.81L11.21-18.81L11.21-23.91L34.06-23.91L34.06-18.81L25.63-18.81L25.63 0Z';

// ---------- The balloon, in balloon units: envelope top -24, widest at y 22, neck 76, basket bottom 100 ----------
const ENV = 'M4 22A46 46 0 0 1 96 22C96 50.52 67.28 57.6 59 76L41 76C32.72 57.6 4 50.52 4 22Z';
// Our sun lines: solid round top, three gaps low down that get wider going down
const BANDS = [[-60, 44], [46.6, 54], [57.6, 63.5], [68.1, 120]]
    .map(([a, b]) => `<rect x="-10" y="${a}" width="120" height="${(b - a).toFixed(1)}"/>`).join('');
const seam = (f: number) => `M50 -24C${50 + f * 60} -12 ${50 + f * 58} 46 ${50 + f * 9} 76`;
const SEAMS = [0, -0.45, 0.45, -0.82, 0.82].map(seam).join('');
const LABEL = (fill: string, extra = '') => `<path transform="translate(50 35)" d="${D_PYT}" fill="${fill}"${extra}/>`;

/**
 * Balloon parts. The panel seams and the sun lines are real gaps (masked), so the balloon sits on
 * any background, photos included. With label, PYT is written across it in white and the seams
 * stop just short of the letters. navy: a navy balloon, for the orange app icon. mono: all in the
 * text colour, for use inside coloured buttons. solid: no panel seams and larger letters, so it
 * looks full and PYT stays readable at small sizes (header on phones, browser tab, app icons).
 */
export function balloonParts(id: string, label = false, navy = false, mono = false, solid = false) {
    const letters = (fill: string, extra = '') => solid
        ? `<g transform="translate(50 23) scale(1.15) translate(-50 -23)">${LABEL(fill, extra)}</g>` : LABEL(fill, extra);
    const [a, b, c] = mono ? ['currentColor', 'currentColor', 'currentColor'] : navy ? ['#0F172A', '#0F172A', '#0F172A'] : label ? ['#FB923C', '#F97316', '#EA580C'] : ['#FDBA74', '#F97316', '#EA580C'];
    const defs = `<linearGradient id="${id}g" gradientUnits="userSpaceOnUse" x1="0" y1="-24" x2="0" y2="76"><stop offset="0" stop-color="${a}"/><stop offset=".45" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`
        + `<clipPath id="${id}e"><path d="${ENV}"/></clipPath>`
        + `<mask id="${id}m" maskUnits="userSpaceOnUse" x="-10" y="-40" width="120" height="150"><rect x="-10" y="-40" width="120" height="150" fill="#fff"/>`
        + (solid ? '' : `<path d="${SEAMS}" fill="none" stroke="#000" stroke-width="1.6"/>${label ? LABEL('#fff', ' stroke="#fff" stroke-width="7" stroke-linejoin="round"') : ''}`) + '</mask>';
    const body = `<g mask="url(#${id}m)"><g clip-path="url(#${id}e)" fill="url(#${id}g)">${BANDS}</g></g>`
        + (label ? letters('#FFFFFF') : '')
        + `<path d="M41 76H59L56.5 82H43.5Z" fill="${mono ? 'currentColor' : '#C2410C'}"/>`
        + '<rect x="46.5" y="81.5" width="7" height="3.2" rx="1" fill="currentColor"/>'
        + '<path d="M43 82L40.5 88M47 82L46.5 88M53 82L53.5 88M57 82L59.5 88" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>'
        + '<rect x="37.5" y="87.4" width="25" height="3" rx="1.4" fill="currentColor"/>'
        + '<path d="M39 90H61L59.5 100H40.5Z" fill="currentColor"/>'
        + '<path d="M45.5 91.5V98.5M54.5 91.5V98.5M41 95H59" stroke="#000" stroke-opacity=".28" stroke-width="1.1"/>';
    return { defs, body };
}

/** The balloon on its own (the mascot). viewBox leaves room above and below for floating. */
export function balloonSvg(id: string, opts: { label?: boolean; mono?: boolean; solid?: boolean; className?: string } = {}) {
    const { defs, body } = balloonParts(id, opts.label, false, opts.mono, opts.solid);
    return `<svg viewBox="-2 -28 104 132" class="${opts.className ?? ''}" aria-hidden="true" focusable="false"><defs>${defs}</defs><g class="mascot-body">${body}</g></svg>`;
}

/**
 * The full logo, or one layer of it for the loader: 'base' (letters and the start dot), 'route'
 * (the dotted line) or 'balloon'. Layers share the viewBox, so stacked they form the logo.
 */
export function logoSvg(id: string, opts: { className?: string; title?: string; layer?: 'all' | 'base' | 'route' | 'balloon' } = {}) {
    const layer = opts.layer ?? 'all';
    const has = (l: string) => layer === 'all' || layer === l;
    const { defs, body } = balloonParts(id + 'b');
    const words = (fill: string, extra = '') => `<path d="${D_PLANY}" fill="${fill}"${extra}/>`
        + `<path transform="translate(${X_URTOURS.toFixed(2)} 0)" d="${D_URTOURS}" fill="${fill}"${extra}/>`;
    // The route stays clear of the letters (a gap around them, like ink skipping)
    const letterGap = `<mask id="${id}k" maskUnits="userSpaceOnUse" x="-40" y="-220" width="800" height="300"><rect x="-40" y="-220" width="800" height="300" fill="#fff"/>${words('#000', ' stroke="#000" stroke-width="13" stroke-linejoin="round"')}</mask>`;
    const line = `<g mask="url(#${id}k)"><path d="${ROUTE}" fill="none" stroke="#F97316" stroke-width="6" stroke-linecap="round" stroke-dasharray="0.1 17"/></g>`;
    const plane = `<path d="${PLANE}" fill="currentColor" transform="translate(${END_X.toFixed(2)} -86) rotate(${END_ANGLE}) scale(1.1)"/>`;
    const a11y = layer === 'all' ? `role="img" aria-label="${opts.title ?? 'Plan Your Tours'}"` : 'aria-hidden="true"';
    return `<svg viewBox="${LOGO_VIEWBOX}" class="${opts.className ?? ''}" ${a11y}>`
        + `<defs>${has('balloon') ? defs : ''}${has('route') ? letterGap : ''}</defs>`
        + (has('route') ? line : '')
        + (has('base') ? `<circle cx="${DOT_X.toFixed(2)}" cy="-92" r="7" fill="currentColor"/>` + words('currentColor') : '')
        + (layer === 'all' ? plane : '')
        + (has('balloon') ? `<g transform="translate(${O_X.toFixed(2)} -61) scale(${O_SIZE / 100}) translate(0 24)"><g class="bl-balloon">${body}</g></g>` : '')
        + '</svg>';
}

// ---------- Loader motion, worked out here so the browser only has to move layers ----------
const [VB_X, VB_Y, VB_W, VB_H] = LOGO_VIEWBOX.split(' ').map(Number);
const ROUTE_P0 = [DOT_X, -92], ROUTE_C = [(DOT_X + END_X) / 2, -168], ROUTE_P1 = [END_X, -86];
const quad = (t: number) => [0, 1].map((k) => (1 - t) ** 2 * ROUTE_P0[k] + 2 * (1 - t) * t * ROUTE_C[k] + t * t * ROUTE_P1[k]);
const quadAngle = (t: number) => {
    const d = [0, 1].map((k) => 2 * (1 - t) * (ROUTE_C[k] - ROUTE_P0[k]) + 2 * t * (ROUTE_P1[k] - ROUTE_C[k]));
    return Math.atan2(d[1], d[0]) * 180 / Math.PI;
};
// Even speed along the curve: a table from distance travelled to curve position
const LEN_TABLE = (() => {
    const out: [number, number][] = [[0, 0]];
    let len = 0, prev = quad(0);
    for (let i = 1; i <= 400; i++) { const t = i / 400, pt = quad(t); len += Math.hypot(pt[0] - prev[0], pt[1] - prev[1]); out.push([len, t]); prev = pt; }
    return out.map(([l, t]) => [l / len, t] as [number, number]);
})();
const tAtDistance = (f: number) => { const k = LEN_TABLE.findIndex(([l]) => l >= f); if (k <= 0) return 0; const [l0, t0] = LEN_TABLE[k - 1], [l1, t1] = LEN_TABLE[k]; return t0 + (t1 - t0) * ((f - l0) / (l1 - l0 || 1)); };
// The flight's ease (slow take-off, smooth landing), applied while working out the frames
const easeInOut = (x: number) => { const cb = (a: number, b: number, t: number) => 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t * t * b + t ** 3;
    let lo = 0, hi = 1; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (cb(.45, .2, m) < x) lo = m; else hi = m; } return cb(0, 1, (lo + hi) / 2); };
function flightKeyframes() {
    const plane: string[] = [], reveal: string[] = [], inner: string[] = [];
    const N = 48;
    for (let i = 0; i <= N; i++) {
        const t = tAtDistance(easeInOut(i / N)), [x, y] = quad(t), a = quadAngle(t), at = ((i / N) * 100).toFixed(2);
        plane.push(`${at}%{transform:translate(${((x - VB_X) / VB_W * 100).toFixed(3)}%,${((y - VB_Y) / VB_H * 100).toFixed(3)}%) rotate(${a.toFixed(1)}deg)${i === 0 ? ';opacity:0' : i === 2 || i === N ? ';opacity:1' : ''}}`);
        // The dotted line is shown up to just behind the plane (fully at the end)
        const edge = i === N ? VB_X + VB_W : x - 12, f = Math.min(1, Math.max(0, (edge - VB_X) / VB_W));
        reveal.push(`${at}%{transform:translateX(${(-(1 - f) * 100).toFixed(2)}%)}`);
        inner.push(`${at}%{transform:translateX(${((1 - f) * 100).toFixed(2)}%)}`);
    }
    return `@keyframes bl-fly{${plane.join('')}}@keyframes bl-wipe{${reveal.join('')}}@keyframes bl-wipe-in{${inner.join('')}}`;
}

/**
 * The home page loader, injected into index.html at build time. Hidden unless the page is the
 * home page; the inline script shows it, starts it on the first frame (the letters are shapes, so no font to wait for),
 * and main.tsx fades it out when the animation is done and the app is on screen.
 *
 * Built from stacked layers (letters, dotted route, balloon, plane) that only ever move or fade,
 * so the browser runs the animation off the main thread and it stays smooth while the site starts
 * up underneath. Timeline: the balloon rises 0.1-1.7 s; at its halfway point (0.9 s) the plane takes
 * off, drawing the route behind it, and lands at 2.8 s. It holds a moment, then the logo fades with a
 * slight lift and the background dissolves just after it, revealing the page.
 */
export function loaderHtml() {
    const start = (DOT_X - VB_X) / VB_W;
    const css = `#brand-loader{position:fixed;left:0;top:0;width:100vw;height:100vh;z-index:9999;display:flex;align-items:center;justify-content:center;color:#0F172A}
#brand-loader .bl-bg{position:absolute;inset:0;background:#fff;will-change:opacity}
html.dark #brand-loader{color:#FFFCF8}
html.dark #brand-loader .bl-bg{background:#14110F}
#brand-loader.end{pointer-events:none}
#brand-loader.end .bl-stage{opacity:0;transform:translateY(-10px) scale(.985);transition:opacity .6s ease,transform .8s cubic-bezier(.22,1,.36,1)}
#brand-loader.end .bl-bg{opacity:0;transition:opacity .7s ease .2s}
html.bl-lock,html.bl-lock body{overflow:hidden}
#brand-loader[hidden]{display:none}
#brand-loader .bl-stage{position:relative;width:min(80vw,560px);aspect-ratio:${VB_W}/${VB_H};will-change:transform}
#brand-loader .bl-stage svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
#brand-loader .bl-layer{position:absolute;inset:0;will-change:transform,opacity}
#brand-loader .bl-route{overflow:hidden;transform:translateX(${(-(1 - start) * 100).toFixed(2)}%)}
#brand-loader .bl-route>div{position:absolute;inset:0;transform:translateX(${((1 - start) * 100).toFixed(2)}%);will-change:transform}
#brand-loader .bl-rise{opacity:0;transform:translateY(22%)}
#brand-loader .bl-plane{position:absolute;inset:0;transform-origin:0 0;opacity:0;will-change:transform,opacity}
#brand-loader .bl-plane svg{position:absolute;left:-${(20 / VB_W * 100).toFixed(3)}%;top:-${(20 / VB_H * 100).toFixed(3)}%;width:${(40 / VB_W * 100).toFixed(3)}%;height:${(40 / VB_H * 100).toFixed(3)}%;right:auto;bottom:auto}
#brand-loader.go .bl-rise{animation:bl-rise 1.6s cubic-bezier(.22,1,.36,1) .1s both}
#brand-loader.go .bl-plane{animation:bl-fly 1.9s linear .9s both}
#brand-loader.go .bl-route{animation:bl-wipe 1.9s linear .9s both}
#brand-loader.go .bl-route>div{animation:bl-wipe-in 1.9s linear .9s both}
@keyframes bl-rise{from{opacity:0;transform:translateY(22%)}30%{opacity:1}to{opacity:1;transform:none}}
${flightKeyframes()}
@media (prefers-reduced-motion:reduce){#brand-loader.go .bl-rise,#brand-loader.go .bl-plane,#brand-loader.go .bl-route,#brand-loader.go .bl-route>div{animation-duration:1ms;animation-delay:0s}}`;
    const js = `(function(){var el=document.getElementById('brand-loader');if(!el)return;
var p=location.pathname;if(p!=='/'&&p!=='/index.html'){el.remove();return;}
var root=document.documentElement;el.hidden=false;root.classList.add('bl-lock');
var still=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
var done=false,hide=function(){if(done||!el.isConnected)return;done=true;root.classList.remove('bl-lock');
el.classList.add('end');setTimeout(function(){el.remove();},1000);};
window.__hideBrandLoader=hide;
var frame=new Promise(function(r){requestAnimationFrame(function(){r();});});
var wait=function(ms){return new Promise(function(r){setTimeout(r,ms);});};
window.__brandLoader=Promise.race([frame,wait(100)]).then(function(){el.classList.add('go');return wait(still?400:3400);});
setTimeout(hide,9000);})();`;
    const planeSvg = `<svg viewBox="-20 -20 40 40"><path d="${PLANE}" fill="currentColor" transform="scale(1.1)"/></svg>`;
    const html = `<div id="brand-loader" hidden aria-hidden="true"><div class="bl-bg"></div><div class="bl-stage">`
        + `<div class="bl-layer bl-route"><div>${logoSvg('blr', { layer: 'route' })}</div></div>`
        + `<div class="bl-layer">${logoSvg('blb', { layer: 'base' })}</div>`
        + `<div class="bl-layer bl-rise">${logoSvg('blo', { layer: 'balloon' })}</div>`
        + `<div class="bl-plane">${planeSvg}</div>`
        + `</div></div>`;
    return `<style>${css}</style>${html}<script>${js}</script>`;
}

/**
 * App icon: the balloon with PYT on a rounded tile (100 x 100).
 * tile: 'navy' (white rigging), 'light' (navy rigging), 'orange' (navy balloon, navy rigging),
 * or 'none' (no background: the balloon fills the icon; the basket turns white in dark mode).
 * fullBleed: square tile for iOS and Android masks, which round the corners themselves.
 */
export function appIconSvg(opts: { tile: 'navy' | 'light' | 'orange' | 'none'; fullBleed?: boolean; safeZone?: boolean }) {
    const { defs, body } = balloonParts('ai', true, opts.tile === 'orange', false, true);
    const rx = opts.fullBleed ? 0 : 23;
    const fill = { navy: '#0F172A', light: '#F6F4F1', orange: 'url(#aiT)', none: '' }[opts.tile];
    const rig = opts.tile === 'navy' ? '#FFFFFF' : '#0F172A';
    const style = opts.tile === 'none'
        ? '<style>.r{color:#0F172A}@media (prefers-color-scheme:dark){.r{color:#FFFFFF}}</style>' : '';
    const tileGrad = opts.tile === 'orange' ? '<linearGradient id="aiT" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FB923C"/><stop offset="1" stop-color="#EA580C"/></linearGradient>' : '';
    // Android masks can crop to a circle: keep the balloon inside the middle 80%
    const place = opts.tile === 'none' ? 'translate(10 19.7) scale(.8)' : opts.safeZone ? 'translate(24 30.2) scale(.52)' : 'translate(13 21.9) scale(.74)';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${style}<defs>${tileGrad}${defs}</defs>`
        + (opts.tile === 'none' ? '' : `<rect width="100" height="100" rx="${rx}" fill="${fill}"/>`)
        + `<g class="r" color="${rig}" transform="${place}">${body}</g></svg>`;
}
